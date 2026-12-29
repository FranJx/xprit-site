import Head from 'next/head'
import Link from 'next/link'
import type { ReactElement } from 'react'
import { Encabezado, Sitio } from '../components/xprit/Sitio'

export default function NoEsta() {
  return (
    <div className="nf">
      <Head>
        <title>Página no encontrada | XpriT</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      <Encabezado />
      <div className="nf-p" aria-hidden="true">
        <svg viewBox="110 0 1200 600" preserveAspectRatio="xMidYMid slice"><path d="M-2000 320H560C740 320 800 400 800 520V2000" fill="none" stroke="#111214" strokeWidth="22" /><g className="nf-r"><image href="/fotos/recortes/speedy-bee.webp" x="-98" y="-131" width="196" height="262" /></g></svg>
      </div>
      <main className="w">
        <h1>Se salió de la línea</h1>
        <p>Esta página no existe o cambió de dirección.</p>
        <div className="acc"><Link className="boton" href="/">Ir al inicio</Link><Link className="boton dos" href="/contacto">Avisarnos</Link></div>
      </main>
    </div>
  )
}

NoEsta.getLayout = (page: ReactElement) => <Sitio>{page}</Sitio>
