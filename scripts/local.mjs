// Levanta el sitio en tu computadora con una base propia, sin instalar Postgres: node scripts/local.mjs [puerto]
// Los datos quedan en .base-local/ y la clave de prueba en .env.local. Ninguno de los dos se sube a GitHub.
import { randomBytes } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { spawn, spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(raiz)
const puerto = process.argv[2] || '3000'
const puertoBase = Number(puerto) + 1000

const env = existsSync('.env.local') ? readFileSync('.env.local', 'utf8') : ''
if (!/^TEAM_USERS_JSON=/m.test(env)) {
  const usuarios = [{ username: 'fran', password: randomBytes(6).toString('hex'), isAdmin: true }]
  appendFileSync('.env.local', `${env && !env.endsWith('\n') ? '\n' : ''}# Usuario de prueba, solo para esta computadora\nTEAM_USERS_JSON=${JSON.stringify(usuarios)}\n`)
}
if (!/^JWT_SECRET=/m.test(env)) appendFileSync('.env.local', `JWT_SECRET=${randomBytes(32).toString('hex')}\n`)

mkdirSync('.base-local', { recursive: true })
const db = await PGlite.create('.base-local/pg')
await db.exec(readFileSync('prisma/panel.sql', 'utf8'))
await new PGLiteSocketServer({ db, port: puertoBase, host: '127.0.0.1', maxConnections: 10 }).start()

const entorno = { ...process.env, DATABASE_URL: `postgresql://postgres:postgres@127.0.0.1:${puertoBase}/postgres?pgbouncer=true&connection_limit=1` }
const correr = (args) => spawn(process.execPath, args, { stdio: 'inherit', env: entorno })
// Crea el resto de las tablas del sitio.
await new Promise((listo) => correr(['node_modules/prisma/build/index.js', 'db', 'push', '--skip-generate']).on('exit', listo))

const next = correr(['node_modules/next/dist/bin/next', 'dev', '-p', puerto])
let cerrando = false
const cerrar = async () => {
  if (cerrando) return
  cerrando = true
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(next.pid), '/t', '/f'])
  else next.kill()
  await db.close()
  process.exit()
}
next.on('exit', cerrar)
process.on('SIGINT', cerrar)
process.on('SIGTERM', cerrar)
