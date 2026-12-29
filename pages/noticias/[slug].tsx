import Head from 'next/head'
import Link from 'next/link'
import { useRef, useState, type ReactElement } from 'react'
import { remark } from 'remark'
import html from 'remark-html'
import { Encabezado, Sitio } from '../../components/xprit/Sitio'
import { getNoticiaBySlugFromDB } from '../../lib/content'
import { fotoDe, listarNovedades, type Novedad } from '../../lib/novedades'

type Nota = { slug: string; titulo: string; fecha: string; resumen: string; foto: string | null; cuerpo: string; fotos: string[] }

export async function getStaticPaths() {
  const notas = (await listarNovedades()).filter((n) => n.ruta)
  return { paths: notas.map((n) => ({ params: { slug: n.slug } })), fallback: 'blocking' }
}

export async function getStaticProps({ params }: { params: { slug: string } }) {
  const n = process.env.DATABASE_URL ? await getNoticiaBySlugFromDB(params.slug) : null
  if (!n) return { notFound: true, revalidate: 10 }
  const [d, m, a] = n.date.split('/').map(Number)
  // El título ya está arriba: si el texto empieza repitiéndolo, se saca. remark-html limpia el HTML que venga en el texto.
  const cuerpo = String(await remark().use(html).process(n.content.replace(/^\s*# .*\n/, '')))
  const nota: Nota = {
    slug: n.slug, titulo: n.title, resumen: n.excerpt, foto: fotoDe(n.mainImage) ?? null, cuerpo, fotos: n.photos ?? [],
    fecha: new Date(Date.UTC(a, m - 1, d)).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }),
  }
  const otras = (await listarNovedades()).filter((x) => x.ruta && x.slug !== n.slug).slice(0, 2)
  return { props: { nota, otras }, revalidate: 10 }
}

export default function VerNota({ nota, otras }: { nota: Nota; otras: Novedad[] }) {
  const visor = useRef<HTMLDialogElement>(null)
  const [cual, setCual] = useState(0)
  const total = nota.fotos.length
  const pasar = (n: number) => setCual((c) => (c + n + total) % total)
  return (
    <>
      <Head>
        <title>{`${nota.titulo} | XpriT`}</title>
        <meta name="description" content={nota.resumen} />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta property="og:title" content={nota.titulo} />
        <meta property="og:type" content="article" />
        {nota.foto && <meta property="og:image" content={nota.foto} />}
      </Head>
      <Encabezado />
      <main>
        <article className="w nota">
          <p className="no-d"><Link href="/noticias">Noticias</Link>, {nota.fecha}</p>
          <h1>{nota.titulo}</h1>
          {nota.foto && <img className="nota-f" src={nota.foto} alt="" fetchPriority="high" />}
          <div className="nota-c" dangerouslySetInnerHTML={{ __html: nota.cuerpo }} />
          {total > 0 && (
            <section aria-label="Fotos" className="nota-g">
              {nota.fotos.map((f, i) => <button key={f} type="button" aria-label={`Ampliar foto ${i + 1} de ${total}`} onClick={() => { setCual(i); visor.current?.showModal() }}><img src={f} alt="" loading="lazy" /></button>)}
            </section>
          )}
        </article>
        {otras.length > 0 && (
          <section className="w sec"><h2>Más noticias</h2><div className="nota-o">{otras.map((o) => <Link key={o.slug} href={o.ruta!}><span className="no-d">{o.fecha}</span><h3>{o.titulo}</h3></Link>)}</div></section>
        )}
      </main>
      {total > 0 && (
        <dialog ref={visor} className="visor" aria-label={`Foto ${cual + 1} de ${total}`} onClick={(e) => { if (e.target === visor.current) visor.current.close() }}
          onKeyDown={(e) => { if (e.key === 'ArrowRight') pasar(1); if (e.key === 'ArrowLeft') pasar(-1) }}>
          <img src={nota.fotos[cual]} alt={`Foto ${cual + 1} de ${total}`} />
          <div>{total > 1 && <><button type="button" onClick={() => pasar(-1)}>Anterior</button><span>{cual + 1} de {total}</span><button type="button" onClick={() => pasar(1)}>Siguiente</button></>}<button type="button" onClick={() => visor.current?.close()}>Cerrar</button></div>
        </dialog>
      )}
    </>
  )
}

VerNota.getLayout = (page: ReactElement) => <Sitio>{page}</Sitio>
