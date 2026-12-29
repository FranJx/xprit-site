import Link from 'next/link'
import { useState, type CSSProperties } from 'react'
import { SIMULADORES } from '../../lib/simuladores'

/** Los simuladores como cuadrados que crecen. `abiertos` son los que puede usar quien mira. */
export default function Modos({ abiertos }: { abiertos: string[] }) {
  const [abierto, setAbierto] = useState('seguidor')
  return (
    <section className="marcos rubros modos" aria-label="Simuladores">
      {SIMULADORES.map((s) => {
        const on = s.slug === abierto
        return (
          <div key={s.slug} className={`m${on ? ' on' : ''}`} style={{ '--c': '#1d1d1d', '--k': '#fff' } as CSSProperties}
            onPointerEnter={(e) => { if (e.pointerType !== 'touch') setAbierto(s.slug) }} onClick={() => setAbierto(s.slug)}>
            <img className="fondo" src={`/fotos/simulador/${s.slug}.webp`} alt="" style={{ objectPosition: s.lugar }} />
            <div className="in">
              <h2 className="gang"><button type="button" aria-expanded={on} aria-controls={`${s.slug}-mas`} onFocus={() => setAbierto(s.slug)}>{s.nombre}</button></h2>
              <div className="mas" id={`${s.slug}-mas`} inert={!on}>
                <div>
                  <p>{s.texto}</p>
                  {abiertos.includes(s.slug) ? <Link className="boton" href={`/simulador/${s.slug}`}>Abrir simulador</Link> : <Link className="boton dos" href={`/contacto?motivo=cursos&simulador=${encodeURIComponent(s.titulo)}`}>Pedir acceso</Link>}
                </div>
              </div>
            </div>
          </div>
        )
      })}
    </section>
  )
}
