import Head from 'next/head'
import Link from 'next/link'
import { useState, type ReactElement } from 'react'
import { Agregar, Pedido } from '../../components/xprit/Pedido'
import { Encabezado, Sitio } from '../../components/xprit/Sitio'
import { precioDe } from '../../lib/precio'
import { contacto, listarProductos, type Contacto, type Producto } from '../../lib/tienda'

export async function getStaticPaths() {
  return { paths: listarProductos().map((p) => ({ params: { slug: p.slug } })), fallback: false }
}

export async function getStaticProps({ params }: { params: { slug: string } }) {
  return { props: { p: listarProductos().find((x) => x.slug === params.slug), contacto: contacto() } }
}

export default function PaginaProducto({ p, contacto }: { p: Producto; contacto: Contacto }) {
  const [foto, setFoto] = useState(0)
  return (
    <>
      <Head>
        <title>{`${p.nombre} | Tienda XpriT`}</title>
        <meta name="description" content={p.resumen} />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {p.fotos[0] && <meta property="og:image" content={`https://xprit-robotics.com${p.fotos[0]}`} />}
      </Head>
      <Encabezado />
      <main className="w rb">
        <nav className="miga" aria-label="Ubicación"><Link href="/tienda">Tienda</Link><span aria-current="page">{p.nombre}</span></nav>
        <div className={`fi pf${p.fotos.length ? '' : ' sinfoto'}`}>
          <div className="fi-t">
            <h1 className="gang">{p.nombre}</h1>
            <p className="fi-d">{p.resumen}</p>
            <p className="precio">{precioDe(p)}</p>
            <Agregar id={p.slug} nombre={p.nombre} />
          </div>
          {p.fotos.length > 0 && (
            <div className="fi-f">
              <img src={p.fotos[foto]} alt={`${p.nombre}, foto ${foto + 1} de ${p.fotos.length}`} />
              {p.fotos.length > 1 && <div className="mini">{p.fotos.map((f, i) => <button key={f} type="button" aria-label={`Ver foto ${i + 1}`} aria-pressed={i === foto} onClick={() => setFoto(i)}><img src={f} alt="" /></button>)}</div>}
            </div>
          )}
        </div>
        {p.specs.length > 0 && (
          <div className="fi-datos"><section>
            <h2>Ficha técnica</h2>
            <dl>{p.specs.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
            {p.notaFoto && <p className="prov">{p.notaFoto}</p>}
          </section></div>
        )}
      </main>
      <Pedido contacto={contacto} />
    </>
  )
}

PaginaProducto.getLayout = (page: ReactElement) => <Sitio>{page}</Sitio>
