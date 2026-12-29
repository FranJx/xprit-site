import Link from 'next/link'
import type { ReactNode } from 'react'
import { Marca } from './Dibujos'

/** Encabezado de las páginas con el diseño nuevo. */
export function Encabezado({ color = '#111214' }: { color?: string }) {
  return (
    <header className="top">
      <Link className="logo" href="/"><Marca color={color} />XpriT</Link>
      <nav aria-label="Principal">
        <Link href="/quien-somos">Equipo</Link>
        <Link href="/tienda">Tienda</Link>
        <Link href="/simulador">Simulador</Link>
        <Link href="/contacto">Contacto</Link>
      </nav>
    </header>
  )
}

export function Sitio({ children }: { children: ReactNode }) {
  return (
    <div className="xp">
      {children}
      <div className="fin">
        <div className="gang" aria-hidden="true">XpriT</div>
        <footer className="pie">
          <p>Misiones, Argentina</p>
          <nav aria-label="Más secciones">
            <Link href="/noticias">Noticias</Link>
            <Link href="/sponsors">Sponsors</Link>
            <Link href="/XTH">XTH</Link>
            <a href="mailto:info@xprit-robotics.com">info@xprit-robotics.com</a>
            <a href="https://www.instagram.com/xprit_robotics/">Instagram</a>
            <a href="https://www.youtube.com/@XpriT_Robotics">YouTube</a>
            <a href="https://github.com/FranJx/XpriT-Robots-OS">GitHub</a>
          </nav>
        </footer>
      </div>
    </div>
  )
}
