import { readFile } from 'node:fs/promises'
import path from 'node:path'
import type { NextApiRequest, NextApiResponse } from 'next'
import { quien } from '../../../lib/panel'
import { puedeSimular } from '../../../lib/panel-datos'
import { SIMULADORES } from '../../../lib/simuladores'

// Lo único que se entrega. Los archivos están en privado/simuladores, fuera de public, y next.config.js trae acá /simuladores/*.
const TIPOS: Record<string, string> = {
  ...Object.fromEntries(SIMULADORES.map((s) => [`${s.slug}.html`, 'text/html; charset=utf-8'])),
  'xprit.css': 'text/css; charset=utf-8',
  'xprit.js': 'text/javascript; charset=utf-8',
  'arduino/seguidor_pid.ino': 'text/plain; charset=utf-8',
  'arduino/robotracer_sin_encoders.ino': 'text/plain; charset=utf-8',
}

export default async function archivo(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('X-Robots-Tag', 'noindex, nofollow')
  res.setHeader('Content-Security-Policy', "frame-ancestors 'self'")
  if (req.method !== 'GET') return res.status(405).end()
  try {
    const yo = await quien(req)
    if (!yo || yo.cambiarClave) return res.status(401).send('Entrá con tu cuenta para usar el simulador.')
    const nombre = [req.query.archivo].flat().join('/')
    if (!Object.prototype.hasOwnProperty.call(TIPOS, nombre)) return res.status(404).send('No existe.')
    // Los programas de Arduino van con el seguidor; el estilo y el script son comunes a todos.
    const sim = nombre.startsWith('arduino/') ? 'seguidor' : nombre.endsWith('.html') ? nombre.slice(0, -5) : ''
    if (sim && !puedeSimular(yo, sim)) return res.status(403).send('Tu cuenta no tiene este simulador.')
    res.setHeader('Content-Type', TIPOS[nombre])
    res.status(200).send(await readFile(path.join(process.cwd(), 'privado', 'simuladores', nombre)))
  } catch (e) {
    console.error('simulador:', e)
    res.status(500).send('No se pudo abrir. Probá de nuevo en un momento.')
  }
}
