import { useState, type CSSProperties } from 'react'
import { Agregar } from './Pedido'

const RUBROS = [
  { id: 'placas', titulo: 'Placas', texto: 'Placas de control diseñadas por XpriT.', foto: '/fotos/tienda/hives-xt/1.webp', lugar: '45% 50%', pedido: 'Placa' },
  { id: 'kits', titulo: 'Kits', texto: 'Las piezas y la electrónica para que armes tu robot.', foto: '/fotos/tienda/kits.webp', lugar: '40% 50%', pedido: 'Kit de robot' },
  { id: 'robots', titulo: 'Robots', texto: 'Robots armados, listos para programar y competir.', foto: '/fotos/predator-xt/1.webp', lugar: '50% 50%', pedido: 'Robot armado' },
  { id: 'ruedas', titulo: 'Ruedas', texto: 'Ruedas y gomas para minisumo y velocistas.', foto: '/fotos/tienda/ruedas.webp', lugar: '22% 60%', pedido: 'Ruedas y gomas' },
  { id: 'armado', titulo: 'Armado', texto: 'Traé tus piezas y ensamblamos tu robot.', foto: '/fotos/tienda/armado.webp', lugar: '22% 50%', pedido: 'Armado de robot' },
]

export default function Rubros({ conProductos }: { conProductos: string[] }) {
  const [abierto, setAbierto] = useState('placas')
  return (
    <section className="marcos rubros" aria-label="Qué vendemos">
      {RUBROS.map((r) => {
        const on = r.id === abierto
        return (
          <div key={r.id} className={`m${on ? ' on' : ''}`} style={{ '--c': '#24272b', '--k': '#fff' } as CSSProperties}
            onPointerEnter={(e) => { if (e.pointerType !== 'touch') setAbierto(r.id) }} onClick={() => setAbierto(r.id)}>
            <img className="fondo" src={r.foto} alt="" style={{ objectPosition: r.lugar }} />
            <div className="in">
              <h2 className="gang"><button type="button" aria-expanded={on} aria-controls={`${r.id}-mas`} onFocus={() => setAbierto(r.id)}>{r.titulo}</button></h2>
              <div className="mas" id={`${r.id}-mas`} inert={!on}>
                <div>
                  <p>{r.texto}</p>
                  {conProductos.includes(r.id) ? <a className="boton" href="#productos">Ver {r.titulo.toLowerCase()}</a> : <Agregar id={`rubro-${r.id}`} nombre={r.pedido} />}
                </div>
              </div>
            </div>
          </div>
        )
      })}
    </section>
  )
}
