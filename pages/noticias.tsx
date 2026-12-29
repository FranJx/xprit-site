import Head from 'next/head'
import Link from 'next/link'
import type { ReactElement } from 'react'
import { Encabezado, Sitio } from '../components/xprit/Sitio'
import { listarNovedades, type Novedad } from '../lib/novedades'

export async function getStaticProps() {
  return { props: { novedades: await listarNovedades() }, revalidate: 10 }
}

function Tarjeta({ n }: { n: Novedad }) {
  const dentro = (
    <>
      {n.foto && <div className="no-f"><img src={n.foto} alt="" loading="lazy" /></div>}
      <div className="no-t"><p className="no-d">{n.fecha}</p><h3>{n.titulo}</h3><p>{n.texto}</p>{n.ruta && <span className="no-l">Leer la nota</span>}</div>
    </>
  )
  const clase = `no-n${n.foto ? '' : ' sin'}`
  return n.ruta ? <Link className={clase} href={n.ruta}>{dentro}</Link> : <article className={clase}>{dentro}</article>
}

export default function Noticias({ novedades }: { novedades: Novedad[] }) {
  const anios = Array.from(new Set(novedades.map((n) => n.orden.slice(0, 4))))
  return (
    <>
      <Head>
        <title>Noticias | XpriT</title>
        <meta name="description" content="Torneos, resultados y novedades del equipo de robótica XpriT, de Misiones." />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta property="og:image" content="https://xprit-robotics.com/fotos/equipo/parana.webp" />
      </Head>
      <div className="eq-hero">
        <Encabezado color="#fff" />
        <div className="w eq-in"><h1 className="gang">Noticias</h1><div><p>Torneos, resultados y lo que va pasando en el equipo.</p></div></div>
      </div>
      <main className="no-a">
        {anios.map((a) => (
          <section key={a} aria-labelledby={`a${a}`}>
            <div className="w">
              <h2 id={`a${a}`}>{a}</h2>
              <div className="no-g">{novedades.filter((n) => n.orden.startsWith(a)).map((n) => <Tarjeta key={n.slug} n={n} />)}</div>
            </div>
          </section>
        ))}
      </main>
    </>
  )
}

Noticias.getLayout = (page: ReactElement) => <Sitio>{page}</Sitio>
