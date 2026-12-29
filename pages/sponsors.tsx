import Head from 'next/head'
import Link from 'next/link'
import type { ReactElement } from 'react'
import datos from '../content/sponsors/planes.json'
import Planes from '../components/xprit/Planes'
import { Encabezado, Sitio } from '../components/xprit/Sitio'

const LUGARES = [
  { foto: '/fotos/equipo/espaldas-m.webp', lugar: '50% 18%', titulo: 'En la remera', texto: 'La usa todo el equipo en cada torneo.' },
  { foto: '/fotos/speedy-bee/2.webp', lugar: '70% 50%', titulo: 'En los robots', texto: 'Van a la pista y salen en las fotos.' },
  { foto: '/fotos/equipo/copa-misiones.webp', lugar: '50% 50%', titulo: 'En el stand', texto: 'Junto a la bandera, los robots y los premios.' },
]
const USOS = ['Fabricar robots de competencia', 'Insumos y herramientas', 'Viajes y torneos', 'Contenido educativo']

export default function Sponsors() {
  const { planes, incluye } = datos
  return (
    <>
      <Head>
        <title>Sponsors | XpriT</title>
        <meta name="description" content="Acompañá a XpriT, equipo de robótica de competencia de Misiones, y llevá tu marca a los torneos." />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta property="og:image" content="https://xprit-robotics.com/fotos/equipo/robots.webp" />
      </Head>
      <div className="si-hero">
        <Encabezado />
        <div className="w eq-in">
          <h1 className="gang">Sponsors</h1>
          <div><p>Llevá tu marca a los torneos con un equipo de Misiones que compitió en cinco países.</p><div className="acc"><Link className="boton" href="/contacto?motivo=sponsor">Hablar con el equipo</Link></div></div>
        </div>
      </div>
      <main>
        <Planes planes={planes} />
        <section className="w sec">
          <h2>Qué incluye cada plan</h2>
          <div className="pl-caja" tabIndex={0} role="region" aria-label="Comparación de planes">
            <table className="pl-t">
              <thead><tr><td />{planes.map((p) => <th key={p.nombre} scope="col">{p.nombre}</th>)}</tr></thead>
              <tbody>
                {incluye.map(([que, ...v]) => (
                  <tr key={String(que)}><th scope="row">{que}</th>{v.map((x, i) => <td key={i} className={x ? 'si' : ''}>{x === true ? 'Sí' : x === false ? <span aria-label="No incluye">–</span> : x}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="lug" aria-label="Dónde se ve tu marca">
          {LUGARES.map((l) => <figure key={l.titulo}><img src={l.foto} alt="" loading="lazy" style={{ objectPosition: l.lugar }} /><figcaption><h2>{l.titulo}</h2><p>{l.texto}</p></figcaption></figure>)}
        </section>
        <section className="w sec usos">
          <div><h2>A dónde va tu aporte</h2><p>Todo se usa en el equipo. Nada va a gastos personales.</p></div>
          <ul>{USOS.map((u) => <li key={u}>{u}</li>)}</ul>
        </section>
        <section className="eq-sum"><div className="w"><h2>¿Hablamos?</h2><p>Si ningún plan te cierra, armamos uno a medida.</p><Link className="boton dos" href="/contacto?motivo=sponsor">Contacto</Link></div></section>
      </main>
    </>
  )
}

Sponsors.getLayout = (page: ReactElement) => <Sitio>{page}</Sitio>
