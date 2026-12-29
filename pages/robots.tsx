import Head from 'next/head'
import Link from 'next/link'
import { useState, type CSSProperties, type ReactElement } from 'react'
import { Encabezado, Sitio } from '../components/xprit/Sitio'
import TarjetaRobot from '../components/xprit/TarjetaRobot'
import { listarRobots, porGrupo, type Robot } from '../lib/robots'

export async function getStaticProps() {
  const robots = await listarRobots()
  return { props: { robots, grupos: porGrupo(robots) }, revalidate: 60 }
}

export default function Robots({ robots, grupos }: { robots: Robot[]; grupos: { nombre: string; cantidad: number }[] }) {
  const [grupo, setGrupo] = useState<string | null>(null)
  const visibles = grupo ? robots.filter((r) => r.grupo === grupo) : robots
  const opciones = [{ nombre: 'Todos', cantidad: robots.length, valor: null as string | null }, ...grupos.map((g) => ({ ...g, valor: g.nombre as string | null }))]
  return (
    <>
      <Head>
        <title>Robots | XpriT</title>
        <meta name="description" content="Los robots de competencia de XpriT: minisumo, velocistas, autos autónomos y fútbol." />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      <Encabezado />
      <main className="w rb">
        <nav className="miga" aria-label="Ubicación"><Link href="/quien-somos">Equipo</Link><span aria-current="page">Robots</span></nav>
        <div className="rb-cab">
          <h1 className="gang">Robots</h1>
          <div className="filtro" role="group" aria-label="Filtrar por categoría">
            {opciones.map((o) => (
              <button key={o.nombre} type="button" aria-pressed={grupo === o.valor} onClick={() => setGrupo(o.valor)}>
                <span>{o.nombre}</span><i style={{ '--v': `${(o.cantidad / robots.length) * 100}%` } as CSSProperties} /><b>{o.cantidad}</b>
              </button>
            ))}
          </div>
        </div>
        <div className="robs">{visibles.map((r) => <TarjetaRobot key={r.slug} r={r} />)}</div>
      </main>
    </>
  )
}

Robots.getLayout = (page: ReactElement) => <Sitio>{page}</Sitio>
