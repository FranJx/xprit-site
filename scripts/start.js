#!/usr/bin/env node

// Arranca el sitio y, al lado, la demo del torneo. Si la demo falla, el sitio sigue funcionando.
const { spawn } = require('child_process')
const { randomBytes } = require('crypto')
const fs = require('fs')
const os = require('os')
const path = require('path')

const raiz = path.join(__dirname, '..')
const cne = path.join(raiz, 'demos', 'CNE')
let demo = null
let saliendo = false
let espera = 2000

// Sin una DEMO_CLAVE de 12 caracteres o más, la demo se puede ver pero nadie puede ingresar con las cuentas de prueba.
const clave = (process.env.DEMO_CLAVE || '').length >= 12 ? process.env.DEMO_CLAVE : randomBytes(18).toString('base64url')

function levantarDemo() {
  if (!fs.existsSync(path.join(cne, 'node_modules', 'express'))) {
    console.warn('⚠️  Demo CNE: faltan sus dependencias, no se levanta')
    return
  }
  const inicio = Date.now()
  // Solo recibe lo que necesita: ni la base de datos ni las claves del sitio.
  demo = spawn(process.execPath, ['--experimental-sqlite', '--no-warnings', 'scripts/demo.js'], {
    cwd: cne,
    stdio: 'inherit',
    env: {
      PATH: process.env.PATH,
      NODE_ENV: 'production',
      HOST: '127.0.0.1',
      PORT: '3471',
      TRUST_PROXY: '1',
      BASE_URL: process.env.CNE_BASE_URL || 'https://xprit-robotics.com/demos/CNE',
      DATA_DIR: path.join(os.tmpdir(), 'demo-cne'),
      DEMO_CLAVE: clave,
    },
  })
  demo.on('error', (e) => console.error('⚠️  Demo CNE:', e.message))
  demo.on('exit', (codigo) => {
    demo = null
    if (saliendo) return
    espera = Date.now() - inicio > 60000 ? 2000 : Math.min(espera * 2, 300000)
    console.warn(`⚠️  Demo CNE terminó (${codigo}); reintento en ${espera / 1000} s`)
    setTimeout(levantarDemo, espera).unref()
  })
}

levantarDemo()

const sitio = spawn(process.execPath, [require.resolve('next/dist/bin/next'), 'start', ...process.argv.slice(2)], { cwd: raiz, stdio: 'inherit' })
for (const s of ['SIGINT', 'SIGTERM']) {
  process.on(s, () => {
    saliendo = true
    if (demo) demo.kill(s)
    sitio.kill(s)
  })
}
sitio.on('exit', (codigo) => {
  saliendo = true
  if (demo) demo.kill()
  process.exit(codigo ?? 0)
})
