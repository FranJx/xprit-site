import { useEffect, useState, type CSSProperties, type ReactElement } from 'react'
import FichaIdea from '../../components/panel/FichaIdea'
import Marco from '../../components/panel/Marco'
import { pagina, publico } from '../../lib/panel'
import { ESTADOS, FORMATOS, pedir, type Idea, type Usuario, type Yo } from '../../lib/panel-datos'
import { listarIdeas } from '../../lib/panel-ideas'
import prisma from '../../lib/prisma'

export const getServerSideProps = pagina(async () => ({
  iniciales: await listarIdeas(),
  personas: (await prisma.panelUsuario.findMany({ where: { rol: { not: 'alumno' } }, orderBy: { nombre: 'asc' } })).map(publico),
}))

const HOY = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date())
const corta = (f: string) => f.split('-').reverse().join('/')

export default function Instagram({ yo, iniciales, personas }: { yo: Yo; iniciales: Idea[]; personas: Usuario[] }) {
  const [ideas, setIdeas] = useState(iniciales)
  const [abierta, setAbierta] = useState<Idea | 'nueva' | null>(null)
  const [persona, setPersona] = useState('')
  const [error, setError] = useState('')
  const [sobre, setSobre] = useState('')

  // Trae lo que cargaron los demás al volver a esta pestaña.
  useEffect(() => {
    const traer = () => { if (!document.hidden) pedir<Idea[]>('ideas').then(setIdeas).catch(() => {}) }
    document.addEventListener('visibilitychange', traer)
    return () => document.removeEventListener('visibilitychange', traer)
  }, [])

  const poner = (i: Idea) => setIdeas((l) => (l.some((x) => x.id === i.id) ? l.map((x) => (x.id === i.id ? i : x)) : [i, ...l]))
  const mover = async (id: string, estado: string) => {
    const antes = ideas.find((i) => i.id === id)
    if (!antes || antes.estado === estado) return
    setError(''); poner({ ...antes, estado })
    try { poner(await pedir<Idea>(`ideas/${id}`, 'PATCH', { estado })) } catch (e) { poner(antes); setError((e as Error).message) }
  }

  const hoy = HOY()
  const visibles = ideas.filter((i) => !persona || (persona === 'nadie' ? !i.responsableId : i.responsableId === persona))
    .sort((a, b) => (a.fecha || '9').localeCompare(b.fecha || '9'))
  const nombre = (id: string) => personas.find((p) => p.id === id)?.nombre ?? 'sin asignar'
  const conIdeas = personas.filter((p) => p.activo || ideas.some((i) => i.responsableId === p.id))

  return (
    <Marco yo={yo} titulo="Ideas para Instagram" accion={<button type="button" className="boton" onClick={() => setAbierta('nueva')}>Nueva idea</button>}>
      <div className="pa-filtro">
        <label>Mostrar<select value={persona} onChange={(e) => setPersona(e.target.value)}>
          <option value="">Todas</option>
          {conIdeas.map((p) => <option key={p.id} value={p.id}>{p.id === yo.id ? 'Las mías' : p.nombre}</option>)}
          <option value="nadie">Sin asignar</option>
        </select></label>
        {visibles.length > 0 && (
          <div className="pa-res" aria-hidden="true">
            {ESTADOS.map((s) => { const n = visibles.filter((i) => i.estado === s.id).length; return n > 0 && <span key={s.id} style={{ '--n': n, '--c': s.color } as CSSProperties}>{n}</span> })}
          </div>
        )}
      </div>
      {error && <p className="pa-error" role="alert">{error}</p>}
      <div className="pa-tab">
        {ESTADOS.map((s) => {
          const l = visibles.filter((i) => i.estado === s.id)
          return (
            <section key={s.id} className={`pa-col${sobre === s.id ? ' sobre' : ''}`} style={{ '--c': s.color } as CSSProperties} aria-label={s.nombre}
              onDragOver={(e) => { if (e.dataTransfer.types.includes('text/x-idea')) { e.preventDefault(); setSobre(s.id) } }}
              onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setSobre('') }}
              onDrop={(e) => { e.preventDefault(); setSobre(''); mover(e.dataTransfer.getData('text/x-idea'), s.id) }}>
              <h2>{s.nombre}<span>{l.length}</span></h2>
              {l.length === 0 && <p className="pa-vac">{s.id === 'idea' && !ideas.length ? 'Cargá la primera con el botón Nueva idea.' : 'Nada por ahora.'}</p>}
              {l.map((i) => (
                <article key={i.id} draggable onDragStart={(e) => { e.dataTransfer.setData('text/x-idea', i.id); e.dataTransfer.effectAllowed = 'move' }} onDragEnd={() => setSobre('')}>
                  <h3><button type="button" onClick={() => setAbierta(i)}>{i.titulo}</button></h3>
                  <p>{FORMATOS.find((f) => f.id === i.formato)?.nombre}, {nombre(i.responsableId)}</p>
                  {i.fecha && <p className={i.fecha < hoy && i.estado !== 'publicada' ? 'tarde' : ''}>{corta(i.fecha)}{i.fecha < hoy && i.estado !== 'publicada' ? ', atrasada' : ''}</p>}
                  {i.falta && i.estado !== 'publicada' && <p className="falta">Falta: {i.falta}</p>}
                  {i.enlace && <p><a href={i.enlace} target="_blank" rel="noreferrer">Abrir enlace</a></p>}
                  <select aria-label={`Estado de ${i.titulo}`} value={i.estado} onChange={(e) => mover(i.id, e.target.value)}>{ESTADOS.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>
                </article>
              ))}
            </section>
          )
        })}
      </div>
      {abierta && (
        <FichaIdea key={abierta === 'nueva' ? 'nueva' : abierta.id} idea={abierta === 'nueva' ? null : abierta} personas={personas} yo={yo}
          alGuardar={poner} alBorrar={(id) => setIdeas((l) => l.filter((x) => x.id !== id))} alCerrar={() => setAbierta(null)} />
      )}
    </Marco>
  )
}

Instagram.getLayout = (page: ReactElement) => <div className="xp">{page}</div>
