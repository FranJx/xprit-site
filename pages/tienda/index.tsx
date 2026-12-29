import Head from 'next/head'
import Link from 'next/link'
import type { ReactElement } from 'react'
import { Agregar, Pedido } from '../../components/xprit/Pedido'
import Rubros from '../../components/xprit/Rubros'
import { Encabezado, Sitio } from '../../components/xprit/Sitio'
import { precioDe } from '../../lib/precio'
import { contacto, listarProductos, type Contacto, type Producto } from '../../lib/tienda'

export async function getStaticProps() {
  return { props: { productos: listarProductos(), contacto: contacto() } }
}

export default function Tienda({ productos, contacto }: { productos: Producto[]; contacto: Contacto }) {
  const pasos = [
    ['Elegí', 'Agregá al pedido lo que te interesa y contanos para qué robot es.'],
    ['Enviá', `Nos llega por ${contacto.whatsapp ? 'WhatsApp' : 'correo'} con todo lo que marcaste.`],
    ['Coordiná', 'Te respondemos con el precio, el pago y la entrega.'],
  ]
  return (
    <>
      <Head>
        <title>Tienda | XpriT</title>
        <meta name="description" content="Placas, kits, ruedas, gomas y robots de competencia de XpriT, en Misiones." />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta property="og:image" content="https://xprit-robotics.com/fotos/tienda/hives-xt/1.webp" />
      </Head>
      <div className="ti-hero">
        <Encabezado color="#fff" />
        <div className="w eq-in">
          <h1 className="gang">Tienda</h1>
          <div><p>Placas, kits, ruedas, gomas y robots de competencia, por Franco Aguirre Elizalde.</p></div>
          <img className="ti-placa" src="/fotos/recortes/hives-xt.webp" width={971} height={455} alt="Placa Hives XT" />
        </div>
      </div>
      <main>
        <Rubros conProductos={Array.from(new Set(productos.map((p) => p.rubro)))} />
        <section className="w sec" id="productos">
          <h2>Productos</h2>
          <div className="prods">
            {productos.map((p) => (
              <article key={p.slug} className="prod">
                <Link href={`/tienda/${p.slug}`} className="prod-f" tabIndex={-1} aria-hidden="true">{p.fotos[0] ? <img src={p.fotos[0]} alt="" loading="lazy" /> : <span className="gang">{p.nombre}</span>}</Link>
                <div className="prod-t">
                  <h3 className="gang"><Link href={`/tienda/${p.slug}`}>{p.nombre}</Link></h3>
                  <p>{p.resumen}</p>
                  <p className="precio">{precioDe(p)}</p>
                  <div className="acc"><Agregar id={p.slug} nombre={p.nombre} /><Link className="boton dos" href={`/tienda/${p.slug}`}>Ver ficha</Link></div>
                </div>
              </article>
            ))}
          </div>
        </section>
        <section className="pasos">
          <div className="w">
            <h2>Cómo comprar</h2>
            <ol>{pasos.map(([t, d], i) => <li key={t}><b>{i + 1}</b><h3>{t}</h3><p>{d}</p></li>)}</ol>
          </div>
        </section>
      </main>
      <Pedido contacto={contacto} />
    </>
  )
}

Tienda.getLayout = (page: ReactElement) => <Sitio>{page}</Sitio>
