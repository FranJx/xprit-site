// Lectura y validación de los cursos. Solo se usa en el servidor.
import type { PanelCurso } from '@prisma/client'
import { remark } from 'remark'
import html from 'remark-html'
import { ACCESOS, codigoVideo, type Curso, type Paso } from './cursos-datos'
import { Aviso, texto } from './panel'
import prisma from './prisma'
import { SIMULADORES } from './simuladores'

export const aCurso = (c: PanelCurso): Curso => ({
  id: c.id, slug: c.slug, titulo: c.titulo, resumen: c.resumen, robot: c.robot, materiales: c.materiales, simulador: c.simulador,
  acceso: c.acceso, publicado: c.publicado, portada: c.portada, pasos: c.pasos as Paso[], cambiado: c.cambiado.toISOString(),
})

type Quien = { rol: string; cambiarClave: boolean } | null
/** Los borradores los ven solo los administradores. */
export function puedeVer(yo: Quien, c: { publicado: boolean; acceso: string }) {
  if (yo?.cambiarClave) yo = null
  if (yo?.rol === 'admin') return true
  return c.publicado && (c.acceso === 'publico' || !!yo)
}

/** remark-html limpia cualquier HTML que venga en el texto. Los renglones se respetan como se escribieron. */
export const aHtml = async (t: string) => String(await remark().use(html).process(t.replace(/([^\n])\n(?!\n)/g, '$1  \n')))

/** Dirección a partir del título, sin repetir la de otro curso. */
export async function slugLibre(titulo: string, id = '') {
  const base = titulo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-+|-+$/g, '') || 'curso'
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`
    const otro = await prisma.panelCurso.findUnique({ where: { slug }, select: { id: true } })
    if (!otro || otro.id === id) return slug
  }
}

/** Revisa todo lo que manda el editor. Las fotos tienen que ser de este mismo curso. */
export async function leerCurso(b: Record<string, unknown>, id: string) {
  const titulo = texto(b.titulo, 90)
  if (!titulo) throw new Aviso(400, 'Escribí el título del curso.')
  if (!ACCESOS.some((a) => a.id === b.acceso)) throw new Aviso(400, 'Elegí quién puede ver el curso.')
  const simulador = texto(b.simulador, 40)
  if (simulador && !SIMULADORES.some((s) => s.slug === simulador)) throw new Aviso(400, 'Ese simulador no existe.')
  if (!Array.isArray(b.pasos) || b.pasos.length > 60) throw new Aviso(400, 'Un curso puede tener hasta 60 pasos.')

  const propias = new Set((await prisma.panelFoto.findMany({ where: { cursoId: id }, select: { id: true } })).map((f) => f.id))
  const pasos = b.pasos.map((x, i): Paso => {
    const p = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>
    const video = codigoVideo(texto(p.video, 300))
    if (video === null) throw new Aviso(400, `El video del paso ${i + 1} tiene que ser un enlace de YouTube.`)
    return {
      titulo: texto(p.titulo, 90), texto: texto(p.texto, 8000), video,
      codigo: typeof p.codigo === 'string' ? p.codigo.replace(/\r\n/g, '\n').slice(0, 30000).trimEnd() : '',
      fotos: (Array.isArray(p.fotos) ? p.fotos : []).filter((f): f is string => propias.has(f as string)).slice(0, 12),
    }
  })
  const publicado = b.publicado === true
  if (publicado) {
    if (!pasos.length) throw new Aviso(400, 'Para publicarlo, cargá al menos un paso.')
    pasos.forEach((p, i) => {
      if (!p.titulo) throw new Aviso(400, `Para publicarlo, ponele título al paso ${i + 1}.`)
      if (!p.texto && !p.codigo && !p.video && !p.fotos.length) throw new Aviso(400, `Para publicarlo, completá el paso ${i + 1}: está vacío.`)
    })
  }
  return {
    titulo, simulador, pasos, publicado, acceso: b.acceso as string,
    resumen: texto(b.resumen, 240), robot: texto(b.robot, 60), materiales: texto(b.materiales, 3000),
    portada: propias.has(b.portada as string) ? (b.portada as string) : '',
  }
}
