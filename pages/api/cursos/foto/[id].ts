import type { NextApiRequest, NextApiResponse } from 'next'
import { puedeVer } from '../../../../lib/cursos'
import { quien } from '../../../../lib/panel'
import prisma from '../../../../lib/prisma'

/** Entrega una foto de un curso a quien puede ver ese curso. La portada de los publicados la ve cualquiera. */
export default async function verFoto(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'GET') return res.status(405).end()
  try {
    const id = String(req.query.id)
    const curso = await prisma.panelCurso.findFirst({ where: { fotos: { some: { id } } }, select: { publicado: true, acceso: true, portada: true } })
    const abierta = !!curso && curso.publicado && curso.portada === id
    if (!curso || (!abierta && !puedeVer(await quien(req), curso))) return res.status(404).end()
    const f = await prisma.panelFoto.findUniqueOrThrow({ where: { id } })
    res.setHeader('Cache-Control', 'private, max-age=3600')
    res.setHeader('Content-Type', f.tipo)
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.status(200).send(Buffer.from(f.datos))
  } catch (e) {
    console.error('foto:', e)
    res.status(500).end()
  }
}
