import Link from 'next/link'
import { useState, type CSSProperties, type ReactNode } from 'react'

type Puerta = { id: string; titulo: string; texto: string; fondo: string; tinta: string; dibujo: ReactNode; foto?: string; boton?: string; ruta?: string; claseBoton?: string }

const PUERTAS: Puerta[] = [
  { id: 'equipo', titulo: 'Equipo', texto: 'Franco Aguirre Elizalde, Marcelo Benítez y sus alumnos. Robots propios y torneos en Argentina, Rumania, Panamá y Singapur.', fondo: '#24272b', tinta: '#fff', dibujo: null, foto: '/fotos/equipo/espaldas.webp', boton: 'Conocer el equipo', ruta: '/quien-somos' },
  { id: 'tienda', titulo: 'Tienda', texto: 'Placas, kits, ruedas, gomas y robots armados.', fondo: '#e8171f', tinta: '#fff', dibujo: <img className="hives" src="/fotos/recortes/hives-xt.webp" width={971} height={455} alt="Placa Hives XT" />, boton: 'Ver la tienda', ruta: '/tienda', claseBoton: 'dos' },
  { id: 'cursos', titulo: 'Cursos', texto: 'Seguidor de línea, laberinto y WRO, con simuladores propios para practicar.', fondo: '#fff', tinta: '#111214', dibujo: <span className="seg"><i /><img src="/fotos/recortes/speedy-bee.webp" width={822} height={1100} alt="Speedy Bee, seguidor de línea de XpriT" /></span>, boton: 'Ver los cursos', ruta: '/cursos' },
]

export default function Puertas() {
  const [abierta, setAbierta] = useState('equipo')
  return (
    <section className="marcos" aria-label="Partes de XpriT">
      {PUERTAS.map((p) => {
        const on = p.id === abierta
        return (
          <div
            key={p.id}
            id={p.id}
            className={`m${on ? ' on' : ''}`}
            style={{ '--c': p.fondo, '--k': p.tinta } as CSSProperties}
            onPointerEnter={(e) => { if (e.pointerType !== 'touch') setAbierta(p.id) }}
            onClick={() => setAbierta(p.id)}
          >
            {p.foto ? <img className="fondo" src={p.foto} alt="" /> : <span className="bg"><span className="dib">{p.dibujo}</span></span>}
            <div className="in">
              <h2 className="gang"><button type="button" aria-expanded={on} aria-controls={`${p.id}-mas`} onFocus={() => setAbierta(p.id)}>{p.titulo}</button></h2>
              <div className="mas" id={`${p.id}-mas`} inert={!on}>
                <div>
                  <p>{p.texto}</p>
                  {p.ruta ? <Link className={`boton ${p.claseBoton ?? ''}`} href={p.ruta}>{p.boton}</Link> : null}
                </div>
              </div>
            </div>
          </div>
        )
      })}
    </section>
  )
}
