import Head from 'next/head'
import Link from 'next/link'
import type { ReactElement } from 'react'
import { Encabezado, Sitio } from '../components/xprit/Sitio'
import Clip from '../components/xprit/Clip'
import TarjetaRobot from '../components/xprit/TarjetaRobot'
import { listarRobots, type Robot } from '../lib/robots'

// Cada resultado es un bloque; la columna crece con la cantidad de resultados del año.
const TRAYECTORIA: { anio: number; resultados: { titulo: string; lugar: string; oro?: boolean }[] }[] = [
  { anio: 2020, resultados: [{ titulo: 'Campeones de Sumo RC', lugar: 'Robotic People Fest', oro: true }] },
  { anio: 2023, resultados: [{ titulo: 'Campeones de la WRO Argentina', lugar: 'Future Engineers', oro: true }, { titulo: 'WRO Internacional', lugar: 'Panamá' }, { titulo: 'Tercer puesto en Minisumo Pro', lugar: 'Liga Nacional de Robótica' }] },
  { anio: 2024, resultados: [{ titulo: 'Subcampeones de la WRO Argentina', lugar: 'Future Engineers' }, { titulo: 'Top 30 en RoboChallenge', lugar: 'Rumania' }] },
  { anio: 2025, resultados: [{ titulo: 'Campeones de la WRO Argentina', lugar: 'Future Engineers', oro: true }, { titulo: 'WRO Internacional', lugar: 'Singapur' }, { titulo: 'RSM Challenge', lugar: 'Brasil' }, { titulo: 'Nueve podios en la Copa Robótica Misiones', lugar: 'Jardín América' }] },
  { anio: 2026, resultados: [{ titulo: 'Siete podios en MakerTech', lugar: 'Encuentro tecnológico' }, { titulo: 'Seis podios en la Competencia Nacional', lugar: 'Paraná' }, { titulo: 'Podios en la Copa Robótica', lugar: 'Misiones' }] },
]

// Tomado de los diplomas y las placas que aparecen en cada foto.
const PODIOS: { torneo: string; lugar: string; foto: string; alt: string; puestos: [1 | 2 | 3, string][] }[] = [
  { torneo: 'Encuentro MakerTech', lugar: 'Octubre de 2026', foto: 'maker-tech', alt: 'Dos integrantes del equipo con seis trofeos y siete diplomas sobre un dohyo', puestos: [[1, 'Laberinto'], [1, 'Fútbol'], [1, 'Minisumo'], [1, 'Carrera'], [2, 'Carrera'], [2, 'Minisumo'], [2, 'Laberinto']] },
  { torneo: 'Competencia Nacional de Robótica', lugar: 'Paraná, agosto de 2026', foto: 'parana', alt: 'Seis trofeos: uno dorado, dos plateados y tres de bronce', puestos: [[1, 'Minisumo Pro'], [2, 'Minisumo Pro'], [2, 'Segundo puesto'], [3, 'Minisumo'], [3, 'Microsumo'], [3, 'Carreras']] },
  { torneo: 'Copa Robótica Misiones', lugar: 'Final en Jardín América, 2025', foto: 'copa-misiones', alt: 'Robots, medallas y nueve diplomas sobre la bandera de XpriT', puestos: [[1, 'Minisumo Autónomo Pro'], [1, 'Minisumo RC'], [2, 'Minisumo Autónomo Pro'], [2, 'Fútbol Amateur'], [3, 'Minisumo Autónomo Pro'], [3, 'Minisumo RC'], [3, 'Sumo Pro RC'], [3, 'Sumo Amateur RC'], [3, 'Fútbol Pro']] },
]

export async function getStaticProps() {
  const robots = await listarRobots()
  return { props: { robots: robots.slice(0, 3), total: robots.length }, revalidate: 60 }
}

export default function Equipo({ robots, total }: { robots: Robot[]; total: number }) {
  return (
    <>
      <Head>
        <title>Equipo | XpriT</title>
        <meta name="description" content="El equipo de robótica de XpriT, de Misiones: Franco Aguirre Elizalde, Marcelo Benítez y sus alumnos." />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta property="og:title" content="El equipo de XpriT" />
        <meta property="og:image" content="https://xprit-robotics.com/fotos/equipo/espaldas.webp" />
      </Head>
      <div className="eq-hero">
        <Encabezado color="#fff" />
        <div className="w eq-in">
          <h1 className="gang">Equipo</h1>
          <div>
            <p>Diseñamos, armamos y programamos nuestros robots en Misiones, y salimos a competir con ellos desde 2020.</p>
            <div className="acc"><Link className="boton" href="/robots">Ver los robots</Link><a className="boton dos" href="#podios">Ver los podios</a></div>
          </div>
        </div>
        <img src="/fotos/equipo/espaldas.webp" srcSet="/fotos/equipo/espaldas-m.webp 1280w, /fotos/equipo/espaldas.webp 2560w" sizes="100vw" fetchPriority="high" alt="Nueve integrantes del equipo, de espaldas, señalan el logo de XpriT en sus remeras. Adelante, sus robots y diplomas sobre un dohyo." />
      </div>
      <main>
        <section className="w eq-gente" aria-label="Integrantes">
          <article className="p1"><h2>Franco <span>Aguirre Elizalde</span></h2><p className="rol">Fundador y líder técnico</p><p>Compite, diseña las placas y desarrolla los robots de XpriT.</p></article>
          <article className="p2"><h2>Marcelo <span>Benítez</span></h2><p className="rol">Colíder y diseñador</p><p>Trabaja en robótica educativa y de competencia. Diseñó el <Link href="/robots/predator-xt">Predator</Link>.</p></article>
          <article className="p3"><h2>Los alumnos</h2><p className="rol">Construyen y compiten</p><p>Arman, programan y llevan sus robots a la pista junto a Franco y Marcelo.</p></article>
        </section>
        <section className="w sec" id="podios">
          <h2>{PODIOS.reduce((n, p) => n + p.puestos.length, 0)} podios en tres torneos</h2>
          <div className="med">
            {PODIOS.map((p) => (
              <article key={p.torneo}>
                <img src={`/fotos/equipo/${p.foto}.webp`} alt={p.alt} loading="lazy" />
                <h3>{p.torneo}</h3><p>{p.lugar}</p>
                <ol>{p.puestos.map(([n, c], k) => <li key={k} className={`l${n}`}><b>{n}°</b>{c}</li>)}</ol>
              </article>
            ))}
          </div>
        </section>
        <section className="mos" aria-label="Robots en competencia">
          <Clip src="/fotos/equipo/pista.mp4" poster="/fotos/equipo/pista.webp" titulo="carrera de dos seguidores de línea" />
          <img src="/fotos/equipo/robots.webp" alt="Minisumos y un seguidor de línea de XpriT sobre un dohyo" loading="lazy" />
          <img src="/fotos/marlboro/1.webp" alt="Marlboro, minisumo con dos cuchillas verticales levantadas" loading="lazy" />
        </section>
        <section className="mos mos-4" aria-label="Más robots del equipo">
          <img src="/fotos/equipo/trofeos.webp" alt="Cuatro robots delante de sus trofeos de la Competencia Nacional de Robótica en Paraná" loading="lazy" />
          <img src="/fotos/equipo/minisumo-alas.webp" alt="Minisumo con dos alas metálicas desplegadas" loading="lazy" />
          <img src="/fotos/equipo/microsumo.webp" alt="Microsumo sostenido en la palma de una mano" loading="lazy" />
          <img src="/fotos/equipo/minisumo-verde.webp" alt="Minisumo negro con un dibujo verde en la tapa" loading="lazy" />
          <img src="/fotos/equipo/futbol.webp" alt="Dos robots negros impresos en 3D junto a una pelota" loading="lazy" />
        </section>
        <section className="eq-tray" id="trayectoria">
          <div className="w sec">
            <h2>Trayectoria</h2>
            <ol>
              {TRAYECTORIA.map((t) => (
                <li key={t.anio}>
                  <ul>{t.resultados.map((r) => <li key={r.titulo} className={r.oro ? 'oro' : ''}><strong>{r.titulo}</strong><span>{r.lugar}</span></li>)}</ul>
                  <h3>{t.anio}</h3>
                </li>
              ))}
            </ol>
            <p className="eq-ref"><i />Campeones</p>
          </div>
        </section>
        <section className="w sec">
          <div className="eq-cab"><h2>Los robots</h2><Link className="boton dos" href="/robots">Ver los {total}</Link></div>
          <div className="robs">{robots.map((r) => <TarjetaRobot key={r.slug} r={r} />)}</div>
        </section>
        <section className="eq-sum"><div className="w"><h2>¿Querés sumarte?</h2><p>Escribinos y contanos qué te gustaría construir.</p><Link className="boton dos" href="/contacto">Contacto</Link></div></section>
      </main>
    </>
  )
}

Equipo.getLayout = (page: ReactElement) => <Sitio>{page}</Sitio>
