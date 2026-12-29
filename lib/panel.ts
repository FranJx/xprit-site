// Usuarios y sesiones del panel privado. Solo se usa en el servidor.
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import type { GetServerSideProps, GetServerSidePropsContext, NextApiRequest, NextApiResponse } from 'next'
import prisma from './prisma'
import type { Usuario, UsuarioAdmin } from './panel-datos'
import { SIMULADORES } from './simuladores'

const COOKIE = 'xprit_panel'
const DIAS = 30
export const LARGO_CLAVE = 8

/** Error con un mensaje pensado para mostrarle a la persona. */
export class Aviso extends Error {
  constructor(public estado: number, mensaje: string) { super(mensaje) }
}

const resumen = (v: string) => createHash('sha256').update(v).digest('hex')
const derivar = (clave: string, sal: Buffer) => new Promise<Buffer>((ok, mal) => scrypt(clave, sal, 64, (e, k) => (e ? mal(e) : ok(k))))

export async function cifrar(clave: string) {
  const sal = randomBytes(16)
  return `${sal.toString('hex')}:${(await derivar(clave, sal)).toString('hex')}`
}
export async function coincide(clave: string, guardada: string) {
  const [sal, k] = guardada.split(':').map((x) => Buffer.from(x, 'hex'))
  return timingSafeEqual(await derivar(clave, sal), k)
}
// Se compara contra esto cuando el usuario no existe, para que la respuesta tarde lo mismo.
const RELLENO = `${'00'.repeat(16)}:${'00'.repeat(64)}`

export const publico = (u: { id: string; usuario: string; nombre: string; rol: string; activo: boolean; cambiarClave: boolean; simuladores: string[]; pendiente: boolean }): Usuario =>
  ({ id: u.id, usuario: u.usuario, nombre: u.nombre, rol: u.rol, admin: u.rol === 'admin', activo: u.activo, cambiarClave: u.cambiarClave, simuladores: u.simuladores, pendiente: u.pendiente })
export const paraAdmin = (u: Parameters<typeof publico>[0] & { contacto: string }): UsuarioAdmin => ({ ...publico(u), contacto: u.contacto })

// ---------- intentos de entrada ----------
const VENTANA = 15 * 60_000
const intentos = new Map<string, { n: number; hasta: number }>()
function frenar(claves: [string, number][]) {
  const ahora = Date.now()
  if (intentos.size > 5000) intentos.forEach((v, k) => { if (v.hasta < ahora) intentos.delete(k) })
  for (const [k, max] of claves) {
    const v = intentos.get(k)
    if (v && v.hasta > ahora && v.n >= max) throw new Aviso(429, 'Demasiados intentos. Probá de nuevo en 15 minutos.')
  }
  // Se cuenta antes de comprobar la clave, para que varios intentos a la vez no se salteen el límite.
  for (const [k] of claves) {
    const v = intentos.get(k)
    if (v && v.hasta > ahora) v.n++
    else intentos.set(k, { n: 1, hasta: ahora + VENTANA })
  }
}

/** Cuentas del login anterior (TEAM_USERS_JSON). Cada una pasa al panel la primera vez que entra. */
function anteriores() {
  try { return JSON.parse(process.env.TEAM_USERS_JSON || '[]') as { username: string; password: string; isAdmin?: boolean }[] } catch { return [] }
}
function cuentaAnterior(usuario: string, clave: string) {
  try {
    return anteriores().find((u) => u.username?.toLowerCase() === usuario && !!u.password && timingSafeEqual(Buffer.from(resumen(u.password)), Buffer.from(resumen(clave))))
  } catch { return undefined }
}

const ipDe = (req: NextApiRequest) => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',').pop()!.trim()

export async function entrar(req: NextApiRequest, res: NextApiResponse) {
  const usuario = texto(req.body.usuario, 40).toLowerCase()
  const clave = typeof req.body.clave === 'string' ? req.body.clave.slice(0, 200) : ''
  if (!usuario || !clave) throw new Aviso(400, 'Completá usuario y contraseña.')
  const llaves: [string, number][] = [[`${ipDe(req)} ${usuario}`, 8], [usuario, 40]]
  frenar(llaves)

  let u = await prisma.panelUsuario.findUnique({ where: { usuario } })
  const bien = await coincide(clave, u?.clave ?? RELLENO)
  if (!u) {
    const vieja = cuentaAnterior(usuario, clave)
    if (vieja) {
      const nombre = vieja.username.charAt(0).toUpperCase() + vieja.username.slice(1)
      u = await prisma.panelUsuario.create({ data: { usuario, nombre, clave: await cifrar(clave), rol: vieja.isAdmin ? 'admin' : 'miembro' } })
    }
  } else if (!bien) u = null
  if (u?.pendiente) throw new Aviso(403, 'Tu cuenta todavía no está habilitada. Lo hace un administrador del equipo.')
  if (!u || !u.activo) throw new Aviso(401, 'El usuario o la contraseña no son correctos.')

  llaves.forEach(([k]) => intentos.delete(k))
  await prisma.panelSesion.deleteMany({ where: { vence: { lt: new Date() } } })
  await abrirSesion(res, u.id)
}

// ---------- cuentas nuevas ----------
export function leerUsuario(v: unknown) {
  const usuario = texto(v, 41).toLowerCase()
  if (!/^[a-z0-9._-]{3,40}$/.test(usuario)) throw new Aviso(400, 'El usuario lleva entre 3 y 40 letras sin acento, números, puntos o guiones.')
  return usuario
}
export function leerSimuladores(v: unknown) {
  if (!Array.isArray(v)) throw new Aviso(400, 'La lista de simuladores no es válida.')
  return SIMULADORES.map((s) => s.slug).filter((s) => v.includes(s))
}

/** Registro desde /registro. La cuenta queda sin acceso hasta que un administrador la habilita. */
export async function registrar(req: NextApiRequest) {
  const { clave } = req.body
  const nombre = texto(req.body.nombre, 60), contacto = texto(req.body.contacto, 120), usuario = leerUsuario(req.body.usuario)
  if (!nombre) throw new Aviso(400, 'Escribí tu nombre.')
  if (!contacto) throw new Aviso(400, 'Dejanos un correo o un WhatsApp para avisarte.')
  if (typeof clave !== 'string' || clave.length < LARGO_CLAVE || clave.length > 200) throw new Aviso(400, `La contraseña necesita al menos ${LARGO_CLAVE} caracteres.`)
  // Los usuarios del equipo que todavía no entraron al panel no se pueden tomar.
  if (anteriores().some((u) => u.username?.toLowerCase() === usuario)) throw new Aviso(409, 'Ese usuario ya existe.')
  frenar([[`registro ${ipDe(req)}`, 40]]) // alcanza para un aula que comparte conexión
  if ((await prisma.panelUsuario.count({ where: { pendiente: true } })) >= 500) throw new Aviso(503, 'Ahora no podemos tomar más registros. Escribinos por la página de contacto.')
  await prisma.panelUsuario.create({ data: { usuario, nombre, contacto, clave: await cifrar(clave), rol: 'alumno', activo: false, pendiente: true } })
}

// ---------- sesiones ----------
const galleta = (valor: string, segundos: number) =>
  `${COOKIE}=${valor}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${segundos}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`

export async function abrirSesion(res: NextApiResponse, usuarioId: string) {
  const codigo = randomBytes(32).toString('hex')
  await prisma.panelSesion.create({ data: { id: resumen(codigo), usuarioId, vence: new Date(Date.now() + DIAS * 864e5) } })
  res.setHeader('Set-Cookie', galleta(codigo, DIAS * 86400))
}
export async function cerrarSesion(req: NextApiRequest, res: NextApiResponse) {
  const codigo = req.cookies[COOKIE]
  if (codigo) await prisma.panelSesion.deleteMany({ where: { id: resumen(codigo) } })
  res.setHeader('Set-Cookie', galleta('', 0))
}
export async function quien(req: { cookies: Partial<Record<string, string>> }) {
  const codigo = req.cookies[COOKIE]
  if (!codigo) return null
  const s = await prisma.panelSesion.findUnique({ where: { id: resumen(codigo) }, include: { usuario: true } })
  return s && s.vence > new Date() && s.usuario.activo ? s.usuario : null
}
type Cuenta = NonNullable<Awaited<ReturnType<typeof quien>>>

// ---------- datos que llegan ----------
export const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

// ---------- rutas ----------
type Metodo = (req: NextApiRequest, res: NextApiResponse, yo: Cuenta) => Promise<unknown>
// Sin `alumno`, la ruta o la página es solo para el equipo.
type Opciones = { libre?: boolean; admin?: boolean; alumno?: boolean; claveVencida?: boolean }

/** Arma una ruta de /api/panel: comprueba la sesión y el permiso, y convierte los errores en mensajes. */
export const ruta = (metodos: Record<string, Metodo>, op: Opciones = {}) => async (req: NextApiRequest, res: NextApiResponse) => {
  res.setHeader('Cache-Control', 'no-store')
  try {
    const metodo = Object.prototype.hasOwnProperty.call(metodos, req.method!) ? metodos[req.method!] : null
    if (!metodo) throw new Aviso(405, 'Método no permitido.')
    // Un formulario de otro sitio no puede mandar JSON sin permiso del navegador.
    if (req.method !== 'GET' && (!req.headers['content-type']?.startsWith('application/json') || !req.body || typeof req.body !== 'object')) throw new Aviso(415, 'Pedido no válido.')
    const yo = op.libre ? null : await quien(req)
    if (!op.libre) {
      if (!yo) throw new Aviso(401, 'Tu sesión se cerró. Volvé a entrar.')
      if (yo.cambiarClave && !op.claveVencida) throw new Aviso(403, 'Primero elegí tu contraseña.')
      if (!op.alumno && yo.rol === 'alumno') throw new Aviso(403, 'Esta parte es solo para el equipo.')
      if (op.admin && yo.rol !== 'admin') throw new Aviso(403, 'Solo los administradores pueden hacer esto.')
    }
    res.status(200).json((await metodo(req, res, yo as Cuenta)) ?? {})
  } catch (e) {
    if (e instanceof Aviso) return res.status(e.estado).json({ error: e.message })
    const codigo = (e as { code?: string }).code
    if (codigo === 'P2025') return res.status(404).json({ error: 'Eso ya no existe. Actualizá la página.' })
    if (codigo === 'P2002') return res.status(409).json({ error: 'Ese usuario ya existe.' })
    console.error('panel:', e)
    res.status(500).json({ error: 'No se pudo conectar con los datos. Probá de nuevo en un momento.' })
  }
}

/** Protege una página del panel y le pasa quién entró. */
export function pagina(datos?: (yo: Cuenta, ctx: GetServerSidePropsContext) => Promise<Record<string, unknown>>, op: Opciones = {}): GetServerSideProps {
  return async (ctx) => {
    ctx.res.setHeader('Cache-Control', 'no-store')
    ctx.res.setHeader('X-Robots-Tag', 'noindex, nofollow')
    const a = (destination: string) => ({ redirect: { destination, permanent: false } })
    const yo = await quien(ctx.req)
    if (!yo) return a(op.alumno && !ctx.resolvedUrl.startsWith('/panel') ? `/panel/entrar?a=${encodeURIComponent(ctx.resolvedUrl.split('?')[0])}` : '/panel/entrar')
    if (yo.cambiarClave && !op.claveVencida) return a('/panel/cuenta')
    if (!op.alumno && yo.rol === 'alumno') return a('/simulador')
    if (op.admin && yo.rol !== 'admin') return a('/panel/instagram')
    return { props: { yo: { ...publico(yo), pendientes: yo.rol === 'admin' ? await prisma.panelUsuario.count({ where: { pendiente: true } }) : 0 }, ...(await datos?.(yo, ctx)) } }
  }
}
