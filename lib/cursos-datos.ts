// Tipos de los cursos que comparten el navegador y el servidor.
export type Paso = {
  titulo: string
  texto: string // Markdown
  codigo: string
  video: string // código del video de YouTube, o vacío
  fotos: string[]
}
export type Curso = {
  id: string; slug: string; titulo: string; resumen: string; robot: string; materiales: string
  simulador: string; acceso: string; publicado: boolean; portada: string; pasos: Paso[]
  cambiado: string // sirve para notar si otra persona guardó antes
}
export const PASO_VACIO: Paso = { titulo: '', texto: '', codigo: '', video: '', fotos: [] }
export const ACCESOS = [
  { id: 'cuentas', nombre: 'Solo con cuenta' },
  { id: 'publico', nombre: 'Abierto a todos' },
]
export const foto = (id: string) => `/api/cursos/foto/${id}`

/** Saca el código de un enlace de YouTube. Devuelve null si no es de YouTube. */
export function codigoVideo(v: string) {
  const t = v.trim()
  if (!t || /^[\w-]{11}$/.test(t)) return t
  return t.match(/^https?:\/\/(?:(?:www\.|m\.)?youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})(?![\w-])/)?.[1] ?? null
}
