import { useState, type FormEvent, type ReactElement } from 'react'
import Marco from '../../components/panel/Marco'
import { pagina } from '../../lib/panel'
import { pedir, type Yo } from '../../lib/panel-datos'

export const getServerSideProps = pagina(undefined, { claveVencida: true, alumno: true })

export default function Cuenta({ yo }: { yo: Yo }) {
  const [error, setError] = useState('')
  const [lista, setLista] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const cambiar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = e.currentTarget, d = new FormData(f)
    setError(''); setLista(false)
    if (d.get('nueva') !== d.get('otra')) return setError('Las dos contraseñas nuevas no son iguales.')
    setOcupado(true)
    try {
      await pedir('cuenta', 'POST', { actual: d.get('actual'), nueva: d.get('nueva') })
      if (yo.cambiarClave) { location.href = '/panel/instagram'; return }
      f.reset(); setLista(true)
    } catch (x) { setError((x as Error).message) }
    setOcupado(false)
  }
  return (
    <Marco yo={yo} titulo={yo.cambiarClave ? 'Elegí tu contraseña' : 'Mi cuenta'}>
      <form className="pa-cuenta" onSubmit={cambiar}>
        <p>{yo.cambiarClave ? `Hola, ${yo.nombre}. Cambiá la contraseña que te pasaron para empezar.` : `Entraste como ${yo.usuario}. Al cambiar la contraseña se cierra tu sesión en los demás dispositivos.`}</p>
        <input type="text" name="username" value={yo.usuario} autoComplete="username" readOnly hidden />
        <label>Contraseña actual<input name="actual" type="password" required autoComplete="current-password" /></label>
        <label>Contraseña nueva<input name="nueva" type="password" required minLength={8} maxLength={200} autoComplete="new-password" aria-describedby="cu-n" /></label>
        <p id="cu-n" className="pa-nota">Al menos 8 caracteres.</p>
        <label>Repetir la nueva<input name="otra" type="password" required autoComplete="new-password" /></label>
        {error && <p className="pa-error" role="alert">{error}</p>}
        {lista && <p role="status"><b>Contraseña cambiada.</b></p>}
        <button className="boton" disabled={ocupado}>Cambiar contraseña</button>
      </form>
    </Marco>
  )
}

Cuenta.getLayout = (page: ReactElement) => <div className="xp">{page}</div>
