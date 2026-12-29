import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ESTADOS, FORMATOS, pedir, type Idea, type Usuario } from '../../lib/panel-datos'

type Props = { idea: Idea | null; personas: Usuario[]; yo: Usuario; alGuardar: (i: Idea) => void; alBorrar: (id: string) => void; alCerrar: () => void }

/** Ficha para cargar una idea nueva (idea = null) o cambiar una que ya está. */
export default function FichaIdea({ idea, personas, yo, alGuardar, alBorrar, alCerrar }: Props) {
  const caja = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [seguro, setSeguro] = useState(false)
  useEffect(() => { if (!caja.current!.open) caja.current!.showModal() }, [])

  const hacer = async (tarea: () => Promise<void>) => {
    setOcupado(true); setError('')
    try { await tarea(); alCerrar() } catch (e) { setError((e as Error).message); setOcupado(false) }
  }
  const guardar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const datos = Object.fromEntries(new FormData(e.currentTarget))
    hacer(async () => alGuardar(await pedir<Idea>(idea ? `ideas/${idea.id}` : 'ideas', idea ? 'PATCH' : 'POST', datos)))
  }
  // Se puede elegir a quien tiene la cuenta activa, o dejar a quien ya la tenía.
  const elegibles = personas.filter((p) => p.activo || p.id === idea?.responsableId)
  return (
    <dialog ref={caja} className="ped" aria-labelledby="fi-t" onClose={alCerrar}>
      <form className="ped-in" onSubmit={guardar}>
        <header><h2 id="fi-t">{idea ? 'Idea' : 'Nueva idea'}</h2><button type="button" className="ped-x" aria-label="Cerrar" onClick={() => caja.current!.close()}>×</button></header>
        <label>De qué es<input name="titulo" required maxLength={90} defaultValue={idea?.titulo} autoFocus={!idea} /></label>
        <div className="pa-dos">
          <label>Formato<select name="formato" defaultValue={idea?.formato}>{FORMATOS.map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}</select></label>
          <label>Estado<select name="estado" defaultValue={idea?.estado}>{ESTADOS.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></label>
          <label>Quién la hace<select name="responsableId" defaultValue={idea?.responsableId}><option value="">Sin asignar</option>{elegibles.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></label>
          <label>Fecha<input name="fecha" type="date" min="2020-01-01" max="2099-12-31" defaultValue={idea?.fecha} /></label>
        </div>
        <label>Qué falta<input name="falta" maxLength={200} defaultValue={idea?.falta} /></label>
        <label>Texto de la publicación<textarea name="texto" rows={6} maxLength={2200} defaultValue={idea?.texto} /></label>
        <label>Enlace a las fotos, el video o la publicación<input name="enlace" type="url" maxLength={500} placeholder="https://" defaultValue={idea?.enlace} /></label>
        {error && <p className="pa-error" role="alert">{error}</p>}
        <div className="acc">
          <button className="boton" disabled={ocupado}>Guardar</button>
          {idea && (yo.admin || idea.autorId === yo.id) && (
            <button type="button" className="boton dos" disabled={ocupado}
              onClick={() => (seguro ? hacer(async () => { await pedir(`ideas/${idea.id}`, 'DELETE'); alBorrar(idea.id) }) : setSeguro(true))}>
              {seguro ? 'Sí, borrar para siempre' : 'Borrar'}
            </button>
          )}
        </div>
      </form>
    </dialog>
  )
}
