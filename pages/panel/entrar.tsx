import type { GetServerSideProps } from 'next'
import Head from 'next/head'
import Link from 'next/link'
import { useState, type FormEvent, type ReactElement } from 'react'
import { Marca } from '../../components/xprit/Dibujos'
import { quien } from '../../lib/panel'
import { pedir } from '../../lib/panel-datos'

export const getServerSideProps: GetServerSideProps = async ({ req, res, query }) => {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow')
  // Si la base no responde, igual se muestra la entrada; el aviso sale al intentar entrar.
  const yo = await quien(req).catch(() => null)
  // Solo se vuelve a páginas propias conocidas; un alumno que cae en el panel pasa a los simuladores.
  const destino = typeof query.a === 'string' && /^\/(simulador|cursos)(\/[a-z0-9-]+)?$/.test(query.a) ? query.a : '/panel/instagram'
  return yo ? { redirect: { destination: destino, permanent: false } } : { props: { destino } }
}

export default function Entrar({ destino }: { destino: string }) {
  const alumno = !destino.startsWith('/panel')
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const entrar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    setOcupado(true); setError('')
    try { await pedir('entrar', 'POST', { usuario: d.get('usuario'), clave: d.get('clave') }); location.href = destino }
    catch (x) { setError((x as Error).message); setOcupado(false) }
  }
  return (
    <main className="pa-ent">
      <Head>
        <title>Entrar | XpriT</title>
        <meta name="robots" content="noindex, nofollow" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      <Link className="pa-marca" href="/" aria-label="XpriT, ir a la web"><Marca /><span className="gang">XpriT</span></Link>
      <form onSubmit={entrar} method="post">
        <h1>{alumno ? 'Entrar a los cursos' : 'Panel del equipo'}</h1>
        <label>Usuario<input name="usuario" required autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus /></label>
        <label>Contraseña<input name="clave" type="password" required autoComplete="current-password" /></label>
        {error && <p className="pa-error" role="alert">{error}</p>}
        <button className="boton" disabled={ocupado}>{ocupado ? 'Entrando…' : 'Entrar'}</button>
        <p className="pa-nota">{alumno ? <>¿No tenés cuenta? <Link href="/contacto?motivo=cursos">Escribinos</Link></> : 'Si te olvidaste la contraseña, pedile una nueva a un administrador.'}</p>
      </form>
    </main>
  )
}

Entrar.getLayout = (page: ReactElement) => <div className="xp">{page}</div>
