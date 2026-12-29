import Head from 'next/head'
import type { ReactElement } from 'react'
import Mensaje from '../components/xprit/Mensaje'
import { Encabezado, Sitio } from '../components/xprit/Sitio'
import { contacto, type Contacto as Datos } from '../lib/tienda'

export async function getStaticProps() {
  return { props: { contacto: contacto() } }
}

const REDES = [
  ['Instagram', '@xprit_robotics', 'https://www.instagram.com/xprit_robotics/'],
  ['YouTube', '@XpriT_Robotics', 'https://www.youtube.com/@XpriT_Robotics'],
  ['GitHub', 'XpriT-Robots-OS', 'https://github.com/FranJx/XpriT-Robots-OS'],
]

export default function Contacto({ contacto }: { contacto: Datos }) {
  return (
    <>
      <Head>
        <title>Contacto | XpriT</title>
        <meta name="description" content="Escribile a XpriT por la tienda, el equipo, sponsors o lo que necesites." />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      <div className="ti-hero">
        <Encabezado color="#fff" />
        <div className="w eq-in"><h1 className="gang">Contacto</h1><div><p>Contanos qué necesitás o qué robot tenés en mente.</p></div></div>
      </div>
      <main className="con">
        <Mensaje contacto={contacto} />
        <div className="con-r">
          <a href={`mailto:${contacto.correo}`}><h2>Correo</h2><span>{contacto.correo}</span></a>
          {REDES.map(([n, u, l]) => <a key={n} href={l}><h2>{n}</h2><span>{u}</span></a>)}
        </div>
      </main>
    </>
  )
}

Contacto.getLayout = (page: ReactElement) => <Sitio>{page}</Sitio>
