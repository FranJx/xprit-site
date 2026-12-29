import Head from 'next/head'
import type { ReactElement } from 'react'
import Modos from '../../components/xprit/Modos'
import { Encabezado, Sitio } from '../../components/xprit/Sitio'

const PASOS = [
  ['Armá', 'Elegí un robot de base y cambiale medidas, motores, ruedas y sensores.'],
  ['Programá', 'Usá un programa de ejemplo o escribí el tuyo en JavaScript.'],
  ['Corré', 'Mirá los sensores, los gráficos y los tiempos mientras el robot anda.'],
]

export default function Simulador() {
  return (
    <>
      <Head>
        <title>Simulador | XpriT</title>
        <meta name="description" content="Simuladores de robótica en el navegador: seguidor de línea, robotracer, micromouse, WRO RoboMission y WRO Future Engineers." />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta property="og:image" content="https://xprit-robotics.com/fotos/simulador/laberinto.webp" />
      </Head>
      <div className="si-hero">
        <Encabezado />
        <div className="w eq-in">
          <h1 className="gang">Simulador</h1>
          <div><p>Probá tu robot antes de armarlo. En el navegador y sin instalar nada.</p></div>
        </div>
      </div>
      <main>
        <Modos />
        <section className="pasos">
          <div className="w">
            <h2>Cómo se usa</h2>
            <ol>{PASOS.map(([t, d], i) => <li key={t}><b>{i + 1}</b><h3>{t}</h3><p>{d}</p></li>)}</ol>
          </div>
        </section>
        <section className="w sec">
          <h2>Del simulador al robot</h2>
          <div className="si-ard">
            <p>Programas de ejemplo para Arduino Nano o Uno, con driver TB6612FNG y sensores QTR analógicos. Revisá los pines antes de cargarlos.</p>
            <div className="acc">
              <a className="boton" href="/simuladores/arduino/seguidor_pid.ino" download>Seguidor PID (.ino)</a>
              <a className="boton dos" href="/simuladores/arduino/robotracer_sin_encoders.ino" download>Robotracer sin encoders (.ino)</a>
            </div>
          </div>
          <p className="prov">Los puntajes de WRO están simplificados a partir del reglamento. Tus ajustes se guardan en este navegador.</p>
        </section>
      </main>
    </>
  )
}

Simulador.getLayout = (page: ReactElement) => <Sitio>{page}</Sitio>
