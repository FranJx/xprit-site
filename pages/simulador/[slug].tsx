import Head from 'next/head'
import Link from 'next/link'
import type { ReactElement } from 'react'
import { Marca } from '../../components/xprit/Dibujos'
import { SIMULADORES, type Simulador } from '../../lib/simuladores'

export const getStaticPaths = () => ({ paths: SIMULADORES.map((s) => ({ params: { slug: s.slug } })), fallback: false })
export const getStaticProps = ({ params }: { params: { slug: string } }) => ({ props: { sim: SIMULADORES.find((s) => s.slug === params.slug) } })

export default function VerSimulador({ sim }: { sim: Simulador }) {
  return (
    <div className="si-marco">
      <Head>
        <title>{`${sim.titulo} | XpriT`}</title>
        <meta name="description" content={sim.texto} />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta property="og:image" content={`https://xprit-robotics.com/fotos/simulador/${sim.slug}.webp`} />
      </Head>
      <header className="si-barra">
        <Link className="logo gang" href="/" aria-label="XpriT, inicio"><Marca />XpriT</Link>
        <h1>{sim.titulo}</h1>
        <nav aria-label="Simuladores">
          <Link href="/simulador">Todos</Link>
          {SIMULADORES.map((s) => <Link key={s.slug} href={`/simulador/${s.slug}`} aria-current={s.slug === sim.slug ? 'page' : undefined}>{s.nombre}</Link>)}
        </nav>
      </header>
      {/* key: al cambiar de simulador se crea un marco nuevo y el botón Atrás del navegador sigue funcionando. */}
      <iframe key={sim.slug} src={`/simuladores/${sim.slug}.html`} title={sim.titulo} />
    </div>
  )
}

VerSimulador.getLayout = (page: ReactElement) => <div className="xp">{page}</div>
