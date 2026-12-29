// Tipos y listas del panel que comparten el navegador y el servidor.
export type Usuario = { id: string; usuario: string; nombre: string; rol: string; admin: boolean; activo: boolean; cambiarClave: boolean; simuladores: string[]; pendiente: boolean }
/** Quien entró. `pendientes` son los registros sin habilitar, solo para administradores. */
export type Yo = Usuario & { pendientes: number }
export type UsuarioAdmin = Usuario & { contacto: string }

/** El equipo abre todos los simuladores; un alumno, los que le habilitaron. */
export const puedeSimular = (u: { rol: string; simuladores: string[] }, slug: string) => u.rol !== 'alumno' || u.simuladores.includes(slug)

export const ROLES = [
  { id: 'alumno', nombre: 'Alumno' },
  { id: 'miembro', nombre: 'Miembro del equipo' },
  { id: 'admin', nombre: 'Administrador' },
]
export const ESTADOS = [
  { id: 'idea', nombre: 'Ideas', color: '#5a5e63' },
  { id: 'preparando', nombre: 'Preparando', color: '#111214' },
  { id: 'lista', nombre: 'Lista', color: '#a80f16' },
  { id: 'publicada', nombre: 'Publicada', color: '#e8171f' },
]
export const FORMATOS = [
  { id: 'reel', nombre: 'Reel' },
  { id: 'carrusel', nombre: 'Carrusel' },
  { id: 'historia', nombre: 'Historia' },
  { id: 'foto', nombre: 'Foto' },
]
export type Idea = {
  id: string; titulo: string; formato: string; estado: string
  fecha: string // AAAA-MM-DD o vacío
  texto: string; falta: string; enlace: string
  responsableId: string // vacío si no tiene
  autorId: string
}

/** Llama a /api/panel y devuelve la respuesta, o tira un error con el mensaje para mostrar. */
export async function pedir<T = unknown>(ruta: string, metodo = 'GET', datos: object = {}): Promise<T> {
  let r: Response
  try {
    r = await fetch(`/api/panel/${ruta}`, { method: metodo, ...(metodo !== 'GET' && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos) }) })
  } catch { throw new Error('No hay conexión. Lo que hiciste no se guardó.') }
  const cuerpo = await r.json().catch(() => ({}))
  if (r.status === 401 && ruta !== 'entrar') location.href = '/panel/entrar'
  if (!r.ok) throw new Error(cuerpo.error || 'Algo falló. Probá de nuevo.')
  return cuerpo as T
}
