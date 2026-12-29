import Link from 'next/link'
import type { Robot } from '../../lib/robots'

export default function TarjetaRobot({ r }: { r: Robot }) {
  return (
    <Link className="rob" href={`/robots/${r.slug}`}>
      <div className={`rob-f${r.foto ? '' : ' sin'}`}>
        {r.foto ? <img src={r.foto} alt="" loading="lazy" /> : <span className="gang" aria-hidden="true">{r.nombre}</span>}
        {r.abierto && <em>Diseño abierto</em>}
      </div>
      <div className="rob-t"><h3>{r.nombre}</h3><p>{r.categoria}{r.anio ? `, ${r.anio}` : ''}</p></div>
    </Link>
  )
}
