import type { GetServerSideProps } from 'next'
import Head from 'next/head'
import Link from 'next/link'
import type { ReactElement } from 'react'
import { Pista } from '../../components/xprit/Dibujos'
import Modos from '../../components/xprit/Modos'
import { Encabezado, Sitio } from '../../components/xprit/Sitio'
import { foto } from '../../lib/cursos-datos'
import { quien } from '../../lib/panel'
import { puedeSimular } from '../../lib/panel-datos'
import prisma from '../../lib/prisma'
import { SIMULADORES } from '../../lib/simuladores'

type Tarjeta = { slug: string; titulo: string; resumen: string; robot: string; portada: string; pasos: number; abierto: boolean }

export const getServerSideProps: GetServerSideProps = async ({ req, res }) => {
  res.setHeader('Cache-Control', 'private, no-store')
  let cursos: Tarjeta[] = [], yo = null
  // Si la base no responde, la página igual se muestra.
  try {
    yo = await quien(req)
    cursos = (await prisma.panelCurso.findMany({ where: { publicado: true }, orderBy: { creado: 'desc' } })).map((c) =>
      ({ slug: c.slug, titulo: c.titulo, resumen: c.resumen, robot: c.robot, portada: c.portada, pasos: (c.pasos as unknown[]).length, abierto: c.acceso === 'publico' }))
  } catch (e) { console.error('cursos:', e) }
  return { props: { cursos, nombre: yo?.nombre ?? '', simuladores: yo ? SIMULADORES.map((s) => s.slug).filter((s) => puedeSimular(yo, s)) : [] } }
}

export default function Cursos({ cursos, nombre, simuladores }: { cursos: Tarjeta[]; nombre: string; simuladores: string[] }) {
  return (
    <>
      <Head>
        <title>Cursos | XpriT</title>
        <meta name="description" content="Tutoriales paso a paso para armar y programar robots de competencia, con simuladores propios para practicar." />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta property="og:image" content="https://xprit-robotics.com/fotos/simulador/laberinto.webp" />
      </Head>
      <div className="si-hero">
        <Encabezado />
        <div className="w eq-in">
          <h1 className="gang">Cursos</h1>
          <div>
            <p>{nombre ? `Hola, ${nombre}. ` : ''}Robots de competencia explicados paso a paso.</p>
            <div className="acc">{nombre ? <Link className="boton dos" href="/panel/cuenta">Mi cuenta</Link> : <Link className="boton" href="/panel/entrar?a=/cursos">Entrar con mi cuenta</Link>}</div>
          </div>
        </div>
      </div>
      <main>
        <section className="cu-g" aria-label="Tutoriales">
          {cursos.map((c) => (
            <Link key={c.slug} className="cu" href={`/cursos/${c.slug}`}>
              {c.portada ? <img src={foto(c.portada)} alt="" /> : <span className="cu-d"><Pista /></span>}
              <div className="cu-n"><b>{c.pasos}</b>{c.pasos === 1 ? 'paso' : 'pasos'}</div>
              <div className="cu-t"><h2>{c.titulo}</h2>{c.resumen && <p>{c.resumen}</p>}{!c.abierto && !nombre && <p className="cu-c">Necesitás una cuenta</p>}</div>
            </Link>
          ))}
          {!cursos.length && <div className="cu-v"><h2>Estamos armando los primeros cursos</h2><Link className="boton" href="/contacto?motivo=cursos">Avisame cuando estén</Link></div>}
        </section>
        <section className="w sec cu-s"><h2>Simuladores para practicar</h2><p>Se abren con una cuenta que habilita el equipo.</p></section>
        <Modos abiertos={simuladores} />
      </main>
    </>
  )
}

Cursos.getLayout = (page: ReactElement) => <Sitio>{page}</Sitio>
