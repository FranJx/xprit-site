import Head from 'next/head'
import Link from 'next/link'
import { useState, type CSSProperties, type ReactElement } from 'react'
import { Encabezado, Sitio } from '../../components/xprit/Sitio'
import TarjetaRobot from '../../components/xprit/TarjetaRobot'
import { fichaDe, listarRobots, type Ficha, type Robot } from '../../lib/robots'

export async function getStaticPaths() {
  const robots = await listarRobots()
  return { paths: robots.map((r) => ({ params: { slug: r.slug } })), fallback: 'blocking' }
}

export async function getStaticProps({ params }: { params: { slug: string } }) {
  const robot = await fichaDe(params.slug)
  if (!robot) return { notFound: true, revalidate: 60 }
  const otros = (await listarRobots()).filter((r) => r.slug !== robot.slug)
  // Primero los de la misma categoría.
  otros.sort((a, b) => Number(b.grupo === robot.grupo) - Number(a.grupo === robot.grupo))
  return { props: { robot, otros: otros.slice(0, 3) }, revalidate: 60 }
}

const LIMITE_MINISUMO = 500

export default function PaginaRobot({ robot, otros }: { robot: Ficha; otros: Robot[] }) {
  const [foto, setFoto] = useState(0)
  const peso = robot.categoria.toLowerCase().includes('minisumo') ? Number(robot.specs.find((s) => s.label === 'Peso')?.value.match(/^(\d+)\s*g/)?.[1] ?? 0) : 0
  return (
    <>
      <Head>
        <title>{`${robot.nombre} | XpriT`}</title>
        <meta name="description" content={robot.texto} />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {robot.foto && <meta property="og:image" content={robot.foto.startsWith('/') ? `https://xprit-robotics.com${robot.foto}` : robot.foto} />}
      </Head>
      <Encabezado />
      <main className="w rb">
        <nav className="miga" aria-label="Ubicación"><Link href="/quien-somos">Equipo</Link><Link href="/robots">Robots</Link><span aria-current="page">{robot.nombre}</span></nav>
        <div className={`fi${robot.fotos.length ? '' : ' sinfoto'}${robot.ancha ? ' ancha' : ''}`}>
          <div className="fi-t">
            <h1 className="gang">{robot.nombre}</h1>
            <p className="rol">{robot.categoria}{robot.anio ? `, ${robot.anio}` : ''}</p>
            <p className="fi-d">{robot.texto}</p>
            {robot.notaFoto && <p className="prov">{robot.notaFoto}</p>}
            {robot.abierto && <a className="boton" href={robot.abierto.repo}>Descargar en GitHub</a>}
          </div>
          {robot.fotos.length > 0 && (
            <div className="fi-f">
              <img src={robot.fotos[foto]} alt={robot.fotos.length > 1 ? `${robot.nombre}, foto ${foto + 1} de ${robot.fotos.length}` : robot.nombre} />
              {robot.fotos.length > 1 && (
                <div className="mini">{robot.fotos.map((f, i) => <button key={f} type="button" aria-label={`Ver foto ${i + 1}`} aria-pressed={i === foto} onClick={() => setFoto(i)}><img src={f} alt="" /></button>)}</div>
              )}
            </div>
          )}
        </div>
        <div className="fi-datos">
          {robot.specs.length > 0 && (
            <section>
              <h2>Ficha técnica</h2>
              <dl>{robot.specs.map((s) => <div key={s.label}><dt>{s.label}</dt><dd>{s.value}</dd></div>)}</dl>
              {peso > 0 && <div className="peso" role="img" aria-label={`Pesa ${peso} de los ${LIMITE_MINISUMO} gramos permitidos en minisumo`}><i style={{ '--v': `${Math.min(100, (peso / LIMITE_MINISUMO) * 100)}%` } as CSSProperties} /><p><b>{peso} g</b><span>Límite de minisumo: {LIMITE_MINISUMO} g</span></p></div>}
            </section>
          )}
          {robot.puntos.length > 0 && <section><h2>Cómo es</h2><ul className="puntos">{robot.puntos.map((p) => <li key={p}>{p}</li>)}</ul></section>}
        </div>
        {robot.abierto && (
          <section className="abi">
            <div>
              <h2>Armá el tuyo</h2>
              <p>El diseño es abierto. En GitHub están los archivos para fabricarlo.</p>
              <ul className="puntos">{robot.abierto.archivos.map((a) => <li key={a}>{a}</li>)}</ul>
              <p className="lic">Licencia: {robot.abierto.licencia}</p>
              <a className="boton" href={robot.abierto.repo}>Descargar en GitHub</a>
            </div>
            <div>
              <h3>Componentes</h3>
              <ul className="comp">{robot.abierto.componentes.map(([n, c]) => <li key={n}><b>{c}</b>{n}</li>)}</ul>
            </div>
          </section>
        )}
        <section className="fi-otros"><h2>Más robots</h2><div className="robs">{otros.map((r) => <TarjetaRobot key={r.slug} r={r} />)}</div></section>
      </main>
    </>
  )
}

PaginaRobot.getLayout = (page: ReactElement) => <Sitio>{page}</Sitio>
