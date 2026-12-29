import { getAllNoticiasFromDB } from './content'

export type Novedad = {
  slug: string
  orden: string // AAAA, AAAA-MM o AAAA-MM-DD, para ordenar y agrupar por año
  fecha: string
  titulo: string
  texto: string
  foto?: string
  ruta?: string // solo si tiene nota completa
}

// Resultados del equipo que se muestran aunque no tengan una nota cargada desde el panel.
const HITOS: Novedad[] = [
  { slug: 'makertech-2026', orden: '2026-10', fecha: 'Octubre 2026', titulo: 'Siete podios en MakerTech', texto: 'Primer puesto en Laberinto, Fútbol, Minisumo y Carrera, y tres segundos puestos.', foto: '/fotos/equipo/maker-tech.webp' },
  { slug: 'nacional-parana-2026', orden: '2026-08', fecha: 'Agosto 2026', titulo: 'Seis podios en la Competencia Nacional', texto: 'En Paraná, con el primero y el segundo puesto en Minisumo Pro.', foto: '/fotos/equipo/parana.webp' },
  { slug: 'copa-misiones-2026', orden: '2026', fecha: '2026', titulo: 'Podios en la Copa Robótica Misiones', texto: 'Winner XT, en Minisumo Pro y Minisumo RC.' },
  { slug: 'ganadores-de-la-wro2025', orden: '2025-11', fecha: 'Noviembre 2025', titulo: 'Campeones de la WRO Argentina 2025', texto: 'Kmioncito ganó Future Engineers y viajó a Singapur.', foto: '/xt/wro-2025.webp' },
  { slug: 'copa-misiones-2025', orden: '2025', fecha: '2025', titulo: 'Nueve podios en la Copa Robótica Misiones', texto: 'La final se corrió en Jardín América. Primeros en Minisumo Autónomo Pro y Minisumo RC.', foto: '/fotos/equipo/copa-misiones.webp' },
  { slug: 'robochallenge-2024', orden: '2024', fecha: '2024', titulo: 'Top 30 en RoboChallenge, Rumania', texto: 'Speedy Bee, en seguidores de línea.' },
  { slug: 'wro-2023', orden: '2023', fecha: '2023', titulo: 'Campeones de la WRO Argentina 2023', texto: 'Primer título en Future Engineers y viaje a la final internacional, en Panamá.' },
]

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']

/** La imagen por defecto del panel viejo no existe: se toma como que no hay foto. */
export const fotoDe = (imagen?: string) => (imagen && imagen !== '/images/default.jpg' ? imagen : undefined)

/** Notas publicadas desde el panel más los resultados fijos, de lo más nuevo a lo más viejo. */
export async function listarNovedades(): Promise<Novedad[]> {
  const publicadas = process.env.DATABASE_URL ? await getAllNoticiasFromDB() : []
  const notas = publicadas.map((n): Novedad => {
    const hito = HITOS.find((h) => h.slug === n.slug)
    const foto = fotoDe(n.mainImage) ?? hito?.foto
    const [d, m, a] = n.date.split('/').map(Number)
    return {
      slug: n.slug, ruta: `/noticias/${n.slug}`, ...(foto && { foto }),
      orden: hito?.orden ?? `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      fecha: hito?.fecha ?? `${MESES[m - 1]} ${a}`,
      titulo: hito?.titulo ?? n.title, texto: hito?.texto ?? n.excerpt,
    }
  })
  return [...notas, ...HITOS.filter((h) => !notas.some((n) => n.slug === h.slug))].sort((a, b) => b.orden.localeCompare(a.orden))
}
