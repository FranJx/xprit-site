import { useEffect, useRef, useState } from 'react'

const LOGROS = [
  { numero: '1°', pie: 'WRO 2025', titulo: 'Campeones de la WRO Argentina', texto: 'Kmioncito, un auto autónomo que después compitió en Singapur.' },
  { numero: '30', pie: 'mejores', titulo: 'RoboChallenge, Rumania 2024', texto: 'Speedy Bee terminó en el Top 30 internacional.' },
  { numero: '1°', pie: 'WRO 2023', titulo: 'Campeones de la WRO Argentina', texto: 'Y representantes del país en Panamá.' },
  { numero: '3°', pie: 'Liga Nacional', titulo: 'Podio nacional en Minisumo Pro', texto: 'Liga Nacional de Robótica 2023.' },
]

export default function Logros() {
  const [i, setI] = useState(0)
  const marco = useRef<HTMLElement>(null)
  const l = LOGROS[i]

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // Rota solo; se detiene con el mouse encima o al usarlo con el teclado.
    const t = setTimeout(function pasar() {
      if (document.hidden || marco.current?.matches(':hover, :focus-within')) { espera = setTimeout(pasar, 1500); return }
      setI((n) => (n + 1) % LOGROS.length)
    }, 6000)
    let espera: ReturnType<typeof setTimeout> | undefined
    return () => { clearTimeout(t); clearTimeout(espera) }
  }, [i])

  return (
    <section className="nov sale" ref={marco} aria-label="Logros">
      <div className="f" key={`f${i}`}><b>{l.numero}</b><span>{l.pie}</span></div>
      <div className="d" key={`d${i}`}><h2>{l.titulo}</h2><p>{l.texto}</p></div>
      <div className="pts">
        {LOGROS.map((x, n) => (
          <button key={n} type="button" className={n === i ? 'on' : ''} aria-current={n === i} aria-label={`Logro ${n + 1}: ${x.titulo}, ${x.pie}`} onClick={() => setI(n)} />
        ))}
      </div>
    </section>
  )
}
