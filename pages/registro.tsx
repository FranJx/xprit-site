import Head from 'next/head'
import Link from 'next/link'
import { useState, type FormEvent, type ReactElement } from 'react'
import { Marca } from '../components/xprit/Dibujos'
import { pedir } from '../lib/panel-datos'

/** No se enlaza desde ninguna página: el enlace lo pasa el equipo. */
export default function Registro() {
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [listo, setListo] = useState(false)
  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const d = Object.fromEntries(new FormData(e.currentTarget))
    setOcupado(true); setError('')
    try { await pedir('registro', 'POST', d); setListo(true) } catch (x) { setError((x as Error).message); setOcupado(false) }
  }
  return (
    <main className="pa-ent">
      <Head>
        <title>Crear cuenta | XpriT</title>
        <meta name="robots" content="noindex, nofollow" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      <Link className="pa-marca" href="/" aria-label="XpriT, ir a la web"><Marca /><span className="gang">XpriT</span></Link>
      {listo ? (
        <div className="pa-listo"><h1>Recibimos tu registro</h1><p role="status">Cuando el equipo habilite tu cuenta vas a poder entrar con el usuario y la contraseña que elegiste.</p><Link className="boton" href="/cursos">Ir a los cursos</Link></div>
      ) : (
        <form onSubmit={enviar} method="post">
          <h1>Crear cuenta</h1>
          <label>Nombre y apellido<input name="nombre" required maxLength={60} autoComplete="name" /></label>
          <label>Correo o WhatsApp<input name="contacto" required maxLength={120} /></label>
          <label>Usuario para entrar<input name="usuario" required minLength={3} maxLength={40} pattern="[A-Za-z0-9._\-]+" title="Letras sin acento, números, puntos o guiones" autoComplete="username" autoCapitalize="none" spellCheck={false} /></label>
          <label>Contraseña<input name="clave" type="password" required minLength={8} maxLength={200} autoComplete="new-password" aria-describedby="re-n" /></label>
          <p id="re-n" className="pa-nota">Al menos 8 caracteres.</p>
          {error && <p className="pa-error" role="alert">{error}</p>}
          <button className="boton" disabled={ocupado}>{ocupado ? 'Enviando…' : 'Registrarme'}</button>
        </form>
      )}
    </main>
  )
}

Registro.getLayout = (page: ReactElement) => <div className="xp">{page}</div>
