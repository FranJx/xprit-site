import { useState, type FormEvent, type ReactElement } from 'react'
import Marco from '../../components/panel/Marco'
import { pagina, paraAdmin } from '../../lib/panel'
import { pedir, ROLES, type UsuarioAdmin, type Yo } from '../../lib/panel-datos'
import prisma from '../../lib/prisma'
import { SIMULADORES } from '../../lib/simuladores'

export const getServerSideProps = pagina(async () => ({
  iniciales: (await prisma.panelUsuario.findMany({ orderBy: [{ activo: 'desc' }, { nombre: 'asc' }] })).map(paraAdmin),
}), { admin: true })

type Respuesta = { usuario: UsuarioAdmin; clave?: string }

function Simuladores({ elegidos, alCambiar, trabado }: { elegidos: string[]; alCambiar: (s: string[]) => void; trabado?: boolean }) {
  return (
    <fieldset className="pa-sim" disabled={trabado}>
      <legend>Simuladores que puede abrir</legend>
      {SIMULADORES.map((s) => <label key={s.slug}><input type="checkbox" checked={elegidos.includes(s.slug)} onChange={(e) => alCambiar(e.target.checked ? [...elegidos, s.slug] : elegidos.filter((x) => x !== s.slug))} /><span>{s.nombre}</span></label>)}
    </fieldset>
  )
}

export default function Usuarios({ yo, iniciales }: { yo: Yo; iniciales: UsuarioAdmin[] }) {
  const [lista, setLista] = useState(iniciales)
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [entrega, setEntrega] = useState<Respuesta | null>(null)
  const [rol, setRol] = useState('alumno')
  const [sims, setSims] = useState<string[]>([])
  const [copiado, setCopiado] = useState('Copiar enlace de registro')
  const pendientes = lista.filter((u) => u.pendiente)

  const intentar = async (tarea: () => Promise<void>) => {
    setOcupado(true); setError('')
    try { await tarea(); return true } catch (e) { setError((e as Error).message); return false } finally { setOcupado(false) }
  }
  const hacer = (ruta: string, metodo: string, datos: object) => intentar(async () => {
    const r = await pedir<Respuesta>(ruta, metodo, datos)
    setLista((l) => (l.some((u) => u.id === r.usuario.id) ? l.map((u) => (u.id === r.usuario.id ? r.usuario : u)) : [...l, r.usuario]))
    if (r.clave) setEntrega(r)
  })
  const rechazar = (u: UsuarioAdmin) => {
    if (confirm(`¿Rechazar el registro de ${u.nombre}? Se borran sus datos.`)) intentar(async () => { await pedir(`usuarios/${u.id}`, 'DELETE'); setLista((l) => l.filter((x) => x.id !== u.id)) })
  }
  const crear = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = e.currentTarget, d = new FormData(f)
    if (await hacer('usuarios', 'POST', { nombre: d.get('nombre'), usuario: d.get('usuario'), rol, simuladores: rol === 'alumno' ? sims : [] })) { f.reset(); setSims([]) }
  }
  const copiar = async () => { const url = `${location.origin}/registro`; try { await navigator.clipboard.writeText(url); setCopiado('Enlace copiado') } catch { setCopiado(url) } }
  return (
    <Marco yo={{ ...yo, pendientes: pendientes.length }} titulo="Usuarios" accion={<button type="button" className="boton dos" onClick={copiar}>{copiado}</button>}>
      {error && <p className="pa-error" role="alert">{error}</p>}
      {pendientes.length > 0 && (
        <section className="pa-pen">
          <h2>Para habilitar</h2>
          <p>Marcá los simuladores que correspondan y habilitá la cuenta.</p>
          <ul>{pendientes.map((u) => <Pendiente key={u.id} u={u} ocupado={ocupado} habilitar={(simuladores) => hacer(`usuarios/${u.id}`, 'PATCH', { activo: true, simuladores })} rechazar={() => rechazar(u)} />)}</ul>
        </section>
      )}
      <form className="pa-alta" onSubmit={crear}>
        <label>Nombre<input name="nombre" required maxLength={60} autoComplete="off" /></label>
        <label>Usuario para entrar<input name="usuario" required minLength={3} maxLength={40} autoComplete="off" autoCapitalize="none" spellCheck={false} /></label>
        <label>Tipo de cuenta<select value={rol} onChange={(e) => setRol(e.target.value)}>{ROLES.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}</select></label>
        <button className="boton" disabled={ocupado}>Crear usuario</button>
        {rol === 'alumno' && <Simuladores elegidos={sims} alCambiar={setSims} />}
      </form>
      <p className="pa-nota">Los alumnos ven los cursos y los simuladores que les marques. Los miembros, además, cargan ideas y abren todos los simuladores. Los administradores también manejan cursos y usuarios.</p>
      {entrega && (
        <div className="pa-clave" role="status">
          <p>Pasale estos datos a {entrega.usuario.nombre}. La contraseña no se vuelve a mostrar y va a tener que cambiarla al entrar.</p>
          <dl><dt>Usuario</dt><dd>{entrega.usuario.usuario}</dd><dt>Contraseña</dt><dd>{entrega.clave}</dd></dl>
          <button type="button" className="boton dos" onClick={() => setEntrega(null)}>Ya la anoté</button>
        </div>
      )}
      <ul className="pa-us">
        {lista.filter((u) => !u.pendiente).map((u) => (
          <li key={u.id} className={u.activo ? '' : 'no'}>
            <div><h2>{u.nombre}</h2><p>{u.usuario}{u.contacto && `, ${u.contacto}`}{u.id === yo.id ? ', sos vos' : !u.activo ? ', desactivado' : u.cambiarClave ? ', todavía no eligió su contraseña' : ''}</p></div>
            {u.id === yo.id ? <b>Administrador</b> : (
              <>
                <select aria-label={`Tipo de cuenta de ${u.nombre}`} value={u.rol} disabled={ocupado || !u.activo} onChange={(e) => hacer(`usuarios/${u.id}`, 'PATCH', { rol: e.target.value })}>{ROLES.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}</select>
                <button type="button" disabled={ocupado || !u.activo} onClick={() => { if (confirm(`¿Darle una contraseña nueva a ${u.nombre}? La actual deja de servir.`)) hacer(`usuarios/${u.id}`, 'PATCH', { claveNueva: true }) }}>Contraseña nueva</button>
                <button type="button" disabled={ocupado} onClick={() => hacer(`usuarios/${u.id}`, 'PATCH', { activo: !u.activo })}>{u.activo ? 'Desactivar' : 'Activar'}</button>
                {u.rol === 'alumno' && <Simuladores elegidos={u.simuladores} trabado={ocupado || !u.activo} alCambiar={(simuladores) => hacer(`usuarios/${u.id}`, 'PATCH', { simuladores })} />}
              </>
            )}
          </li>
        ))}
      </ul>
    </Marco>
  )
}

function Pendiente({ u, ocupado, habilitar, rechazar }: { u: UsuarioAdmin; ocupado: boolean; habilitar: (s: string[]) => void; rechazar: () => void }) {
  const [sims, setSims] = useState<string[]>([])
  return (
    <li>
      <div><h3>{u.nombre}</h3><p>{u.usuario}, {u.contacto}</p></div>
      <Simuladores elegidos={sims} alCambiar={setSims} trabado={ocupado} />
      <div className="acc"><button type="button" className="boton" disabled={ocupado} onClick={() => habilitar(sims)}>Habilitar</button><button type="button" className="boton dos" disabled={ocupado} onClick={rechazar}>Rechazar</button></div>
    </li>
  )
}

Usuarios.getLayout = (page: ReactElement) => <div className="xp">{page}</div>
