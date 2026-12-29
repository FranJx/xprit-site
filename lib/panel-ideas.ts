// Lectura y validación de las ideas. Solo se usa en el servidor.
import type { PanelIdea } from '@prisma/client'
import { Aviso, texto } from './panel'
import { ESTADOS, FORMATOS, type Idea } from './panel-datos'
import prisma from './prisma'

export const aIdea = (i: PanelIdea): Idea => ({
  id: i.id, titulo: i.titulo, formato: i.formato, estado: i.estado, texto: i.texto, falta: i.falta, enlace: i.enlace,
  fecha: i.fecha ? i.fecha.toISOString().slice(0, 10) : '', responsableId: i.responsableId ?? '', autorId: i.autorId ?? '',
})
export const listarIdeas = async () => (await prisma.panelIdea.findMany({ orderBy: { creada: 'desc' } })).map(aIdea)

/** Toma solo los campos que vinieron, ya revisados. */
export async function leerIdea(b: Record<string, unknown>) {
  const d: Partial<Omit<PanelIdea, 'id' | 'creada' | 'cambiada' | 'autorId'>> = {}
  if ('titulo' in b) {
    d.titulo = texto(b.titulo, 90)
    if (!d.titulo) throw new Aviso(400, 'Escribí de qué es la idea.')
  }
  for (const [campo, lista] of [['formato', FORMATOS], ['estado', ESTADOS]] as const) {
    if (!(campo in b)) continue
    if (!lista.some((x) => x.id === b[campo])) throw new Aviso(400, `Ese ${campo} no existe.`)
    d[campo] = b[campo] as string
  }
  if ('texto' in b) d.texto = texto(b.texto, 2200)
  if ('falta' in b) d.falta = texto(b.falta, 200)
  if ('enlace' in b) {
    d.enlace = texto(b.enlace, 500)
    if (d.enlace && !/^https?:\/\/\S+$/i.test(d.enlace)) throw new Aviso(400, 'El enlace tiene que empezar con https://')
  }
  if ('fecha' in b) {
    const f = texto(b.fecha, 10)
    const dia = f ? new Date(`${f}T00:00:00Z`) : null
    if (dia && (isNaN(+dia) || !f.startsWith('20') || dia.toISOString().slice(0, 10) !== f)) throw new Aviso(400, 'Esa fecha no es válida.')
    d.fecha = dia
  }
  if ('responsableId' in b) {
    const id = texto(b.responsableId, 40)
    if (id && !(await prisma.panelUsuario.findFirst({ where: { id, rol: { not: 'alumno' } } }))) throw new Aviso(400, 'Esa persona no está en el panel.')
    d.responsableId = id || null
  }
  return d
}
