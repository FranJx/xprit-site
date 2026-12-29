import type { GetServerSideProps } from 'next'
import { useEffect, useState, type ChangeEvent, type ReactElement } from 'react'
import Marco from '../../../components/panel/Marco'
import { achicar } from '../../../lib/achicar'
import { aCurso } from '../../../lib/cursos'
import { ACCESOS, codigoVideo, foto, PASO_VACIO, type Curso, type Paso } from '../../../lib/cursos-datos'
import { pagina } from '../../../lib/panel'
import { pedir, type Yo } from '../../../lib/panel-datos'
import prisma from '../../../lib/prisma'
import { SIMULADORES } from '../../../lib/simuladores'

const conCuenta = pagina(async (_yo, { params }) => {
  const c = await prisma.panelCurso.findUnique({ where: { id: String(params?.id) } })
  return { inicial: c && aCurso(c) }
}, { admin: true })
export const getServerSideProps: GetServerSideProps = async (ctx) => {
  const r = await conCuenta(ctx)
  return 'props' in r && !(await r.props).inicial ? { notFound: true } : r
}

export default function Editor({ yo, inicial }: { yo: Yo; inicial: Curso }) {
  const [c, setC] = useState(inicial)
  const [abierto, setAbierto] = useState(0)
  const [cambios, setCambios] = useState(false)
  const [ocupado, setOcupado] = useState('')
  const [error, setError] = useState('')
  const [seguro, setSeguro] = useState(false)

  useEffect(() => {
    if (!cambios) return
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault()
    addEventListener('beforeunload', avisar)
    return () => removeEventListener('beforeunload', avisar)
  }, [cambios])

  const poner = (d: Partial<Curso>) => { setC((x) => ({ ...x, ...d })); setCambios(true) }
  const ponerPaso = (i: number, d: (p: Paso) => Partial<Paso>) => { setC((x) => ({ ...x, pasos: x.pasos.map((p, j) => (j === i ? { ...p, ...d(p) } : p)) })); setCambios(true) }
  const mover = (i: number, a: number) => { const p = [...c.pasos]; p.splice(a, 0, ...p.splice(i, 1)); poner({ pasos: p }); setAbierto(a) }

  // Mientras se guarda, el formulario queda quieto para no perder lo que se escriba en el medio.
  const hacer = async (que: string, tarea: () => Promise<void>) => {
    setOcupado(que); setError('')
    try { await tarea() } catch (e) { setError((e as Error).message) }
    setOcupado('')
  }
  const guardar = (publicado = c.publicado) => hacer('Guardando…', async () => { setC(await pedir<Curso>(`cursos/${c.id}`, 'PATCH', { ...c, publicado })); setCambios(false) })
  const subir = (e: ChangeEvent<HTMLInputElement>, usar: (ids: string[]) => void) => {
    const archivos = Array.from(e.target.files ?? [])
    e.target.value = ''
    hacer('Subiendo fotos…', async () => {
      for (const a of archivos) usar([(await pedir<{ id: string }>('fotos', 'POST', { cursoId: c.id, datos: await achicar(a) })).id])
    })
  }
  const borrar = () => hacer('Borrando…', async () => { await pedir(`cursos/${c.id}`, 'DELETE'); setCambios(false); setTimeout(() => { location.href = '/panel/cursos' }) })
  const quieto = !!ocupado

  return (
    <Marco yo={yo} titulo="Editar curso" recarga>
      <div className="pc-bar">
        <p role="status"><b className={c.publicado ? 'si' : ''}>{c.publicado ? 'Publicado' : 'Borrador'}</b>{ocupado || (cambios ? 'Hay cambios sin guardar' : 'Todo guardado')}</p>
        <div className="acc">
          <a className="boton dos" href={`/cursos/${c.slug}`} target="_blank" rel="noreferrer">Ver</a>
          <button type="button" className="boton dos" disabled={quieto} onClick={() => guardar(!c.publicado)}>{c.publicado ? 'Pasar a borrador' : 'Publicar'}</button>
          <button type="button" className="boton" disabled={quieto || !cambios} onClick={() => guardar()}>Guardar</button>
        </div>
        {error && <p className="pa-error" role="alert">{error}</p>}
      </div>
      <fieldset className="pc" disabled={quieto}>
        <section className="pc-d" aria-label="Datos del curso">
          <label>Título<input value={c.titulo} maxLength={90} onChange={(e) => poner({ titulo: e.target.value })} /></label>
          <label>Resumen<textarea rows={3} maxLength={240} value={c.resumen} onChange={(e) => poner({ resumen: e.target.value })} /></label>
          <div className="pa-dos">
            <label>Robot o categoría<input value={c.robot} maxLength={60} onChange={(e) => poner({ robot: e.target.value })} /></label>
            <label>Quién lo ve<select value={c.acceso} onChange={(e) => poner({ acceso: e.target.value })}>{ACCESOS.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></label>
          </div>
          <label>Simulador para practicar<select value={c.simulador} onChange={(e) => poner({ simulador: e.target.value })}><option value="">Ninguno</option>{SIMULADORES.map((s) => <option key={s.slug} value={s.slug}>{s.titulo}</option>)}</select></label>
          <label>Materiales, uno por renglón<textarea rows={5} maxLength={3000} value={c.materiales} onChange={(e) => poner({ materiales: e.target.value })} /></label>
          <div className="pc-por">
            {c.portada && <img src={foto(c.portada)} alt="Portada" />}
            <label className="boton dos pc-sub">{c.portada ? 'Cambiar portada' : 'Subir portada'}<input type="file" accept="image/*" onChange={(e) => subir(e, ([id]) => poner({ portada: id }))} /></label>
            <p className="pa-nota">La portada la ve cualquiera cuando el curso está publicado.</p>
          </div>
        </section>
        <section className="pc-ps" aria-label="Pasos">
          {c.pasos.map((p, i) => (
            <div key={i} className={`pc-p${i === abierto ? ' on' : ''}`}>
              <h2><button type="button" aria-expanded={i === abierto} onClick={() => setAbierto(i === abierto ? -1 : i)}><b>{i + 1}</b><span>{p.titulo || 'Paso sin título'}</span></button></h2>
              {i === abierto && (
                <div className="pc-in">
                  <label>Título del paso<input value={p.titulo} maxLength={90} onChange={(e) => ponerPaso(i, () => ({ titulo: e.target.value }))} /></label>
                  <label>Explicación<textarea rows={8} maxLength={8000} value={p.texto} aria-describedby={`ay-${i}`} onChange={(e) => ponerPaso(i, () => ({ texto: e.target.value }))} /></label>
                  <p id={`ay-${i}`} className="pa-nota">Para negrita, **así**. Para una lista, empezá cada renglón con un guion.</p>
                  <div className="pc-f">
                    {p.fotos.map((f, j) => <figure key={f}><img src={foto(f)} alt={`Foto ${j + 1} del paso ${i + 1}`} /><button type="button" aria-label={`Quitar foto ${j + 1}`} onClick={() => ponerPaso(i, (x) => ({ fotos: x.fotos.filter((y) => y !== f) }))}>Quitar</button></figure>)}
                    {p.fotos.length < 12 && <label className="boton dos pc-sub">Agregar fotos<input type="file" accept="image/*" multiple onChange={(e) => subir(e, (ids) => ponerPaso(i, (x) => ({ fotos: [...x.fotos, ...ids].slice(0, 12) })))} /></label>}
                  </div>
                  <label>Video de YouTube<input value={p.video} maxLength={300} placeholder="https://youtu.be/…" onChange={(e) => ponerPaso(i, () => ({ video: e.target.value }))} /></label>
                  {codigoVideo(p.video) === null && <p className="pc-mal">Tiene que ser un enlace de YouTube.</p>}
                  <label>Código<textarea className="pc-cod" rows={p.codigo ? 12 : 3} maxLength={30000} spellCheck={false} value={p.codigo} onChange={(e) => ponerPaso(i, () => ({ codigo: e.target.value }))} /></label>
                  <div className="pc-ac">
                    <button type="button" disabled={i === 0} onClick={() => mover(i, i - 1)}>Subir</button>
                    <button type="button" disabled={i === c.pasos.length - 1} onClick={() => mover(i, i + 1)}>Bajar</button>
                    <button type="button" onClick={() => { if (confirm(`¿Quitar el paso ${i + 1}?`)) { poner({ pasos: c.pasos.filter((_, j) => j !== i) }); setAbierto(-1) } }}>Quitar paso</button>
                  </div>
                </div>
              )}
            </div>
          ))}
          <button type="button" className="boton pc-mas" disabled={c.pasos.length >= 60} onClick={() => { poner({ pasos: [...c.pasos, PASO_VACIO] }); setAbierto(c.pasos.length) }}>Agregar paso</button>
        </section>
      </fieldset>
      <button type="button" className="pc-bor" disabled={quieto} onClick={() => (seguro ? borrar() : setSeguro(true))}>{seguro ? 'Sí, borrar el curso y sus fotos para siempre' : 'Borrar curso'}</button>
    </Marco>
  )
}

Editor.getLayout = (page: ReactElement) => <div className="xp">{page}</div>
