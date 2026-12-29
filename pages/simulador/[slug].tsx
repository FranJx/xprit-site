import type { GetServerSideProps } from 'next'
import Head from 'next/head'
import Link from 'next/link'
import type { ReactElement } from 'react'
import { Marca } from '../../components/xprit/Dibujos'
import { pagina } from '../../lib/panel'
import { puedeSimular, type Yo } from '../../lib/panel-datos'
import { SIMULADORES, type Simulador } from '../../lib/simuladores'

const buscar = (slug: unknown) => SIMULADORES.find((s) => s.slug === slug)
const conCuenta = pagina(async (_yo, { params }) => ({ sim: buscar(params?.slug) }), { alumno: true })
export const getServerSideProps: GetServerSideProps = async (ctx) => {
  const sim = buscar(ctx.params?.slug)
  if (!sim) return { notFound: true }
  const r = await conCuenta(ctx)
  return 'props' in r && !puedeSimular((await r.props).yo as Yo, sim.slug) ? { redirect: { destination: '/simulador', permanent: false } } : r
}

export default function VerSimulador({ yo, sim }: { yo: Yo; sim: Simulador }) {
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
          {SIMULADORES.filter((s) => puedeSimular(yo, s.slug)).map((s) => <Link key={s.slug} href={`/simulador/${s.slug}`} aria-current={s.slug === sim.slug ? 'page' : undefined}>{s.nombre}</Link>)}
        </nav>
      </header>
      {/* key: al cambiar de simulador se crea un marco nuevo y el botón Atrás del navegador sigue funcionando. */}
      <iframe key={sim.slug} src={`/simuladores/${sim.slug}.html`} title={sim.titulo} />
    </div>
  )
}

VerSimulador.getLayout = (page: ReactElement) => <div className="xp">{page}</div>
