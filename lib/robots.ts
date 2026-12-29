import fs from 'fs'
import path from 'path'
import { getAllRobots, getAllRobotsFromDB, getRobotBySlug, getRobotBySlugFromDB } from './content'

export type Abierto = { repo: string; licencia: string; archivos: string[]; componentes: [string, number][] }
export type Robot = { slug: string; nombre: string; categoria: string; grupo: string; anio: number | null; texto: string; foto: string | null; abierto: boolean }
export type Ficha = Omit<Robot, 'abierto'> & { fotos: string[]; specs: { label: string; value: string }[]; puntos: string[]; abierto: Abierto | null; ancha: boolean; notaFoto: string | null }

export function grupoDe(categoria: string) {
  const c = categoria.toLowerCase()
  if (c.includes('sumo')) return 'Minisumo y sumo'
  if (/veloc|l[ií]nea/.test(c)) return 'Velocidad y línea'
  if (/wro|future|auto/.test(c)) return 'Autos autónomos'
  if (/vsss|f[uú]tbol/.test(c)) return 'Fútbol'
  return 'Otros'
}

type Extra = { fotos?: string[]; elegidas?: boolean; oculto?: boolean; ancha?: boolean; notaFoto?: string; abierto?: Abierto }
function extra(slug: string): Extra {
  const f = path.join(process.cwd(), 'content', 'robots', path.basename(slug), 'metadata.json')
  const x: Extra = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf-8')) : {}
  const propias = fotosDe(slug)
  return propias.length ? { ...x, fotos: propias, elegidas: true } : x
}
/** Fotos listas de public/fotos/<robot>: 1.webp es la principal y el resto sigue el orden de los números. */
function fotosDe(slug: string) {
  const dir = path.join(process.cwd(), 'public', 'fotos', path.basename(slug))
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir).filter((f) => /\.(webp|jpe?g|png)$/i.test(f))
    .sort((a, b) => a.localeCompare(b, 'es', { numeric: true })).map((f) => `/fotos/${path.basename(slug)}/${f}`)
}
// Solo sirven las fotos subidas desde el panel; el resto de las rutas viejas no existe.
const subida = (u?: string | null) => (u && /^https?:\/\//.test(u) ? u : null)

/** Robots de la carpeta content más los aprobados en el panel, que tienen prioridad. */
export async function listarRobots(): Promise<Robot[]> {
  const base = process.env.DATABASE_URL ? await getAllRobotsFromDB() : []
  const todos = [...base, ...getAllRobots().filter((r) => !base.some((b) => b.slug === r.slug))]
  return todos
    .map((r) => ({ r, x: extra(r.slug) }))
    .filter(({ x }) => !x.oculto)
    .map(({ r, x }) => ({
      slug: r.slug, nombre: r.name, categoria: r.category, grupo: grupoDe(r.category), anio: r.year ?? null,
      texto: r.description, foto: (x.elegidas ? null : subida(r.mainImage)) ?? x.fotos?.[0] ?? null, abierto: !!x.abierto,
    }))
    .sort((a, b) => Number(!!b.foto) - Number(!!a.foto) || (b.anio ?? 0) - (a.anio ?? 0) || a.nombre.localeCompare(b.nombre))
}

export async function fichaDe(slug: string): Promise<Ficha | null> {
  const r = (process.env.DATABASE_URL ? await getRobotBySlugFromDB(slug) : null) ?? getRobotBySlug(path.basename(slug))
  if (!r) return null
  const x = extra(slug)
  const subidas = x.elegidas ? [] : [r.mainImage, ...r.gallery].map(subida).filter((u): u is string => !!u)
  const fotos = subidas.length ? Array.from(new Set(subidas)) : x.fotos ?? []
  return {
    slug: r.slug, nombre: r.name, categoria: r.category, grupo: grupoDe(r.category), anio: r.year ?? null, texto: r.fullDescription || r.description,
    foto: fotos[0] ?? null, fotos, specs: r.specs.filter((s) => s.label !== 'Categoría'), puntos: r.features ?? [], abierto: x.abierto ?? null, ancha: !!x.ancha, notaFoto: x.notaFoto ?? null,
  }
}

export function porGrupo(robots: Robot[]) {
  const n = new Map<string, number>()
  robots.forEach((r) => n.set(r.grupo, (n.get(r.grupo) ?? 0) + 1))
  return Array.from(n, ([nombre, cantidad]) => ({ nombre, cantidad })).sort((a, b) => b.cantidad - a.cantidad)
}
