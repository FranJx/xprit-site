import Head from 'next/head'
import Link from 'next/link'
import type { CSSProperties, ReactElement } from 'react'
import { getAllNoticiasFromDB } from '../lib/content'
import { listarRobots, porGrupo } from '../lib/robots'
import { Encabezado, Sitio } from '../components/xprit/Sitio'
import Logros from '../components/xprit/Logros'
import Puertas from '../components/xprit/Puertas'

type Novedad = { slug: string; fecha: string; titulo: string; texto: string; foto?: string; ruta?: string }

// Se muestran cuando no hay noticias suficientes cargadas desde el panel.
const HITOS: Novedad[] = [
  { slug: 'ganadores-de-la-wro2025', fecha: 'Noviembre 2025', titulo: 'Campeones de la WRO Argentina 2025', texto: 'Kmioncito ganó Future Engineers y viajó a Singapur.', foto: '/xt/wro-2025.webp' },
  { slug: 'copa-misiones-2026', fecha: '2026', titulo: 'Podios en la Copa Robótica Misiones', texto: 'Winner XT, en Minisumo Pro y Minisumo RC.' },
  { slug: 'robochallenge-2024', fecha: '2024', titulo: 'Top 30 en RoboChallenge, Rumania', texto: 'Speedy Bee, en seguidores de línea.' },
]
const WRO = [{ anio: 2023, puesto: 1, titulo: 'Campeón' }, { anio: 2024, puesto: 2, titulo: 'Subcampeón' }, { anio: 2025, puesto: 1, titulo: 'Campeón' }]

export async function getStaticProps() {
  const publicadas = process.env.DATABASE_URL ? await getAllNoticiasFromDB() : []
  const recientes: Novedad[] = publicadas.slice(0, 3).map((n) => {
    const hito = HITOS.find((h) => h.slug === n.slug)
    const foto = n.mainImage && n.mainImage !== '/images/default.jpg' ? n.mainImage : hito?.foto
    return { slug: n.slug, fecha: hito?.fecha ?? n.date, titulo: hito?.titulo ?? n.title, texto: hito?.texto ?? n.excerpt, ruta: `/noticias-new/${n.slug}`, ...(foto && { foto }) }
  })
  const novedades = [...recientes, ...HITOS.filter((h) => !recientes.some((r) => r.slug === h.slug))].slice(0, 3)
  // La principal es la más reciente que tenga foto.
  const principal = Math.max(0, novedades.findIndex((n) => n.foto))
  novedades.unshift(...novedades.splice(principal, 1))
  return { props: { novedades, categorias: porGrupo(await listarRobots()) }, revalidate: 60 }
}

function Panel({ n, grande }: { n: Novedad; grande: boolean }) {
  const dentro = (
    <>
      <header>{n.fecha}</header>
      {grande && n.foto && <div className="ft"><img src={n.foto} alt="" loading="lazy" /></div>}
      <div className="x"><h3>{n.titulo}</h3><p>{n.texto}</p></div>
    </>
  )
  const clase = `n${grande ? ' g' : ''}`
  return n.ruta ? <Link className={clase} href={n.ruta}>{dentro}</Link> : <article className={clase}>{dentro}</article>
}

export default function Inicio({ novedades, categorias }: { novedades: Novedad[]; categorias: { nombre: string; cantidad: number }[] }) {
  const mayor = Math.max(...categorias.map((c) => c.cantidad))
  return (
    <>
      <Head>
        <title>XpriT: robótica desde Misiones</title>
        <meta name="description" content="XpriT es un equipo de robótica de competición, una tienda de placas y kits y un simulador, hechos en Misiones, Argentina." />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta property="og:title" content="XpriT: compite, fabrica, desarrolla" />
        <meta property="og:description" content="Equipo de robótica, tienda y simulador, hechos en Misiones." />
        <meta property="og:type" content="website" />
        <meta property="og:image" content="https://xprit-robotics.com/xt/tokio-portada.webp" />
      </Head>
      <div className="hero">
        <img src="/xt/tokio-portada.webp" alt="Tokio XT, robot de minisumo de XpriT" fetchPriority="high" />
        <Encabezado />
        <div className="txt">
          <h1>Compite.<br />Fabrica.<br />Desarrolla.</h1>
          <p>XpriT es un equipo de robótica, una tienda y un simulador, hechos en Misiones.</p>
          <div className="acc"><Link className="boton" href="/quien-somos">Conocer el equipo</Link><Link className="boton dos" href="/tienda">Ver la tienda</Link></div>
        </div>
      </div>
      <div className="w"><Logros /></div>
      <main>
        <Puertas />
        <section className="w sec">
          <h2>Novedades</h2>
          <div className="not">{novedades.map((n, i) => <Panel key={n.slug} n={n} grande={i === 0} />)}</div>
        </section>
        <section className="datos">
          <div className="w sec">
            <div>
              <h2>Tres años arriba en la WRO Argentina</h2>
              <div className="podio">
                {WRO.map((w) => <div key={w.anio} className={w.puesto === 1 ? 'uno' : ''}><strong>{w.titulo}</strong><span>{w.anio}</span><b style={{ '--h': w.puesto === 1 ? '130px' : '92px' } as CSSProperties}>{w.puesto}</b></div>)}
              </div>
            </div>
            <div>
              <h2>El minisumo es lo nuestro</h2>
              <ul className="barras">
                {categorias.map((c) => <li key={c.nombre}><span>{c.nombre}</span><i style={{ '--v': `${(c.cantidad / mayor) * 100}%`, ...(c.cantidad === mayor && { '--c': 'var(--rojo)' }) } as CSSProperties} /><b>{c.cantidad}</b></li>)}
              </ul>
              <p style={{ marginTop: 18 }}>Robots con ficha propia, por categoría.</p>
            </div>
          </div>
        </section>
      </main>
    </>
  )
}

Inicio.getLayout = (page: ReactElement) => <Sitio>{page}</Sitio>
