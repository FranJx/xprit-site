import { useEffect, useRef, useState } from 'react'

/** Video corto sin sonido: se reproduce cuando está a la vista y se detiene o sigue con un clic. */
export default function Clip({ src, poster, titulo }: { src: string; poster: string; titulo: string }) {
  const v = useRef<HTMLVideoElement>(null)
  const detenido = useRef(false)
  const [activo, setActivo] = useState(false)
  useEffect(() => {
    detenido.current = matchMedia('(prefers-reduced-motion: reduce)').matches
    const o = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !detenido.current) v.current?.play().catch(() => {})
      else v.current?.pause()
    }, { threshold: 0.3 })
    if (v.current) o.observe(v.current)
    return () => o.disconnect()
  }, [])
  const alternar = () => {
    if (!v.current) return
    detenido.current = !v.current.paused
    if (v.current.paused) v.current.play().catch(() => {})
    else v.current.pause()
  }
  return (
    <button type="button" className="clip" onClick={alternar} aria-label={`${activo ? 'Detener' : 'Reproducir'} video: ${titulo}`}>
      <video ref={v} src={src} poster={poster} muted loop playsInline preload="none" onPlay={() => setActivo(true)} onPause={() => setActivo(false)} />
    </button>
  )
}
