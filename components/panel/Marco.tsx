import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import type { ReactNode } from 'react'
import { pedir, type Yo } from '../../lib/panel-datos'
import { Marca } from '../xprit/Dibujos'

/** Barra lateral y título de cada parte del panel. */
export default function Marco({ yo, titulo, accion, recarga = false, children }: { yo: Yo; titulo: string; accion?: ReactNode; recarga?: boolean; children: ReactNode }) {
  const { pathname } = useRouter()
  // Con cambios sin guardar conviene salir con una carga completa: así el navegador avisa.
  const Ir = recarga ? 'a' : Link
  const partes = [
    ...(yo.cambiarClave ? [] : [...(yo.rol === 'alumno' ? [] : [['/panel/instagram', 'Instagram']]), ...(yo.admin ? [['/panel/cursos', 'Cursos'], ['/panel/usuarios', 'Usuarios']] : [['/cursos', 'Cursos']]), ['/simulador', 'Simuladores']]),
    ['/panel/cuenta', 'Mi cuenta'],
  ]
  const salir = async () => {
    try { await pedir('salir', 'POST'); location.href = '/panel/entrar' } catch (e) { alert((e as Error).message) }
  }
  return (
    <div className="pa">
      <Head>
        <title>{`${titulo} | Panel XpriT`}</title>
        <meta name="robots" content="noindex, nofollow" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      <aside className="pa-lat">
        <Ir className="logo gang" href="/" aria-label="XpriT, ir a la web"><Marca />XpriT</Ir>
        <nav aria-label="Panel">
          {partes.map(([r, n]) => <Ir key={r} href={r} aria-current={pathname.startsWith(r) ? 'page' : undefined}>{n}{r === '/panel/usuarios' && yo.pendientes > 0 && <em aria-label={`, ${yo.pendientes} para habilitar`}>{yo.pendientes}</em>}</Ir>)}
        </nav>
        <div className="pa-yo"><span>{yo.nombre}</span><button type="button" onClick={salir}>Salir</button></div>
      </aside>
      <main className="pa-c">
        <div className="pa-cab"><h1>{titulo}</h1>{accion}</div>
        {children}
      </main>
    </div>
  )
}
