// Carga un curso escrito en una carpeta como borrador del panel: node scripts/cargar-curso.mjs privado/cursos/seguidor-de-linea
// Usa la base de DATABASE_URL o, si no está, la de esta computadora (con npm run local andando). No publica ni pisa cursos.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { PrismaClient } from '@prisma/client'

const carpeta = process.argv[2]
if (!carpeta) throw new Error('Falta la carpeta del curso.')
const prisma = new PrismaClient({ datasourceUrl: process.env.DATABASE_URL || `postgresql://postgres:postgres@127.0.0.1:${process.env.PUERTO_BASE || 4000}/postgres?pgbouncer=true&connection_limit=1` })
const leer = (n) => readFileSync(path.join(carpeta, n))
const c = JSON.parse(leer('curso.json').toString('utf8'))
const slug = c.titulo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-+|-+$/g, '')

try {
  if (await prisma.panelCurso.findUnique({ where: { slug } })) throw new Error(`Ya hay un curso en /cursos/${slug}. No se cambió nada.`)
  // Todo junto: si algo falla, no queda un curso por la mitad.
  const id = await prisma.$transaction(async (tx) => {
    const { id } = await tx.panelCurso.create({ data: { slug, titulo: c.titulo, resumen: c.resumen, robot: c.robot, acceso: c.acceso, simulador: c.simulador, materiales: c.materiales.join('\n'), publicado: false } })
    const fotos = new Map()
    const subir = async (n) => {
      if (!fotos.has(n)) fotos.set(n, (await tx.panelFoto.create({ data: { cursoId: id, tipo: n.endsWith('.webp') ? 'image/webp' : 'image/jpeg', datos: leer(n) } })).id)
      return fotos.get(n)
    }
    const pasos = []
    for (const p of c.pasos) {
      const ids = []
      for (const f of p.fotos ?? []) ids.push(await subir(f))
      pasos.push({ titulo: p.titulo, texto: p.texto.join('\n'), codigo: p.codigo ? leer(p.codigo).toString('utf8').replace(/\r\n/g, '\n').trimEnd() : '', video: p.video ?? '', fotos: ids })
    }
    await tx.panelCurso.update({ where: { id }, data: { pasos, portada: c.portada ? await subir(c.portada) : '' } })
    return id
  }, { timeout: 60_000 })
  console.log(`Borrador cargado: /panel/cursos/${id}`)
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
