import Link from 'next/link'
import { useState, type CSSProperties } from 'react'

export type Plan = { nombre: string; usd: number; minimo: string; resumen: string }
const FONDOS = ['#5a5e63', '#3a3e43', '#1d1f22', '#e8171f']

/** Los planes de sponsor como cuadrados que crecen, con el aporte en grande. */
export default function Planes({ planes }: { planes: Plan[] }) {
  const [abierto, setAbierto] = useState(planes[1].nombre)
  return (
    <section className="marcos rubros planes" id="planes" aria-label="Planes">
      {planes.map((p, i) => {
        const on = p.nombre === abierto, id = `plan-${i}`
        return (
          <div key={p.nombre} className={`m${on ? ' on' : ''}`} style={{ '--c': FONDOS[i], '--k': '#fff' } as CSSProperties}
            onPointerEnter={(e) => { if (e.pointerType !== 'touch') setAbierto(p.nombre) }} onClick={() => setAbierto(p.nombre)}>
            <p className="pl-p"><b>{p.usd}</b><span>USD por mes</span></p>
            <div className="in">
              <h2 className="gang"><button type="button" aria-expanded={on} aria-controls={id} onFocus={() => setAbierto(p.nombre)}>{p.nombre}</button></h2>
              <div className="mas" id={id} inert={!on}>
                <div>
                  <p>{p.resumen} Mínimo {p.minimo}.</p>
                  <Link className={`boton${i === 3 ? ' dos' : ''}`} href={`/contacto?motivo=sponsor&plan=${p.nombre}`}>Consultar</Link>
                </div>
              </div>
            </div>
          </div>
        )
      })}
    </section>
  )
}
