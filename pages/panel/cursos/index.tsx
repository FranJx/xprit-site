import { useState, type FormEvent, type ReactElement } from 'react'
import Marco from '../../../components/panel/Marco'
import { foto } from '../../../lib/cursos-datos'
import { pagina } from '../../../lib/panel'
import { pedir, type Yo } from '../../../lib/panel-datos'
import prisma from '../../../lib/prisma'

type Fila = { id: string; titulo: string; portada: string; publicado: boolean; pasos: number; abierto: boolean }

export const getServerSideProps = pagina(async () => ({
  cursos: (await prisma.panelCurso.findMany({ orderBy: { creado: 'desc' } })).map((c): Fila =>
    ({ id: c.id, titulo: c.titulo, portada: c.portada, publicado: c.publicado, pasos: (c.pasos as unknown[]).length, abierto: c.acceso === 'publico' })),
}), { admin: true })

export default function Cursos({ yo, cursos }: { yo: Yo; cursos: Fila[] }) {
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const crear = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const titulo = new FormData(e.currentTarget).get('titulo')
    setOcupado(true); setError('')
    try { location.href = `/panel/cursos/${(await pedir<{ id: string }>('cursos', 'POST', { titulo })).id}` } catch (x) { setError((x as Error).message); setOcupado(false) }
  }
  return (
    <Marco yo={yo} titulo="Cursos">
      <form className="pa-alta pc-n" onSubmit={crear}>
        <label>Título del curso nuevo<input name="titulo" required maxLength={90} autoComplete="off" placeholder="Armá tu primer seguidor de línea" /></label>
        <button className="boton" disabled={ocupado}>Crear curso</button>
      </form>
      <p className="pa-nota">Empieza como borrador. Nadie más lo ve hasta que lo publiques.</p>
      {error && <p className="pa-error" role="alert">{error}</p>}
      {cursos.length > 0 && (
        <ul className="pc-l">
          {/* Enlace común: así el navegador avisa si se sale del editor sin guardar. */}
          {cursos.map((c) => <li key={c.id}><a href={`/panel/cursos/${c.id}`}>{c.portada ? <img src={foto(c.portada)} alt="" /> : <span />}<div><h2>{c.titulo}</h2><p>{c.pasos} {c.pasos === 1 ? 'paso' : 'pasos'}, {c.abierto ? 'abierto a todos' : 'solo con cuenta'}</p></div><b className={c.publicado ? 'si' : ''}>{c.publicado ? 'Publicado' : 'Borrador'}</b></a></li>)}
        </ul>
      )}
    </Marco>
  )
}

Cursos.getLayout = (page: ReactElement) => <div className="xp">{page}</div>
