import type { GetServerSideProps } from 'next'
import Head from 'next/head'
import Link from 'next/link'
import { useEffect, useRef, useState, type ReactElement } from 'react'
import { Encabezado, Sitio } from '../../components/xprit/Sitio'
import { foto, type Paso } from '../../lib/cursos-datos'
import { aCurso, aHtml, puedeVer } from '../../lib/cursos'
import { quien } from '../../lib/panel'
import { puedeSimular } from '../../lib/panel-datos'
import prisma from '../../lib/prisma'
import { SIMULADORES } from '../../lib/simuladores'

type Props = {
  curso: { slug: string; titulo: string; resumen: string; robot: string; portada: string; publicado: boolean; titulos: string[] }
  materiales: string[]; pasos: Paso[] | null // null: no tiene acceso
  simulador: { slug: string; titulo: string } | null; conCuenta: boolean
}

export const getServerSideProps: GetServerSideProps = async ({ params, req, res }) => {
  res.setHeader('Cache-Control', 'private, no-store')
  const fila = await prisma.panelCurso.findUnique({ where: { slug: String(params?.slug) } })
  const yo = fila && (await quien(req))
  if (!fila || (!fila.publicado && yo?.rol !== 'admin')) return { notFound: true }
  const c = aCurso(fila), ve = puedeVer(yo, c)
  const sim = SIMULADORES.find((s) => s.slug === c.simulador)
  const props: Props = {
    curso: { slug: c.slug, titulo: c.titulo, resumen: c.resumen, robot: c.robot, portada: c.portada, publicado: c.publicado, titulos: c.pasos.map((p) => p.titulo) },
    // Sin acceso, el contenido no sale del servidor.
    materiales: ve ? c.materiales.split('\n').map((m) => m.trim()).filter(Boolean) : [],
    pasos: ve ? await Promise.all(c.pasos.map(async (p) => ({ ...p, texto: await aHtml(p.texto) }))) : null,
    simulador: ve && sim && yo && puedeSimular(yo, sim.slug) ? { slug: sim.slug, titulo: sim.titulo } : null,
    conCuenta: !!yo,
  }
  return { props }
}

function Codigo({ texto }: { texto: string }) {
  const [aviso, setAviso] = useState('Copiar')
  const copiar = async () => { try { await navigator.clipboard.writeText(texto); setAviso('Copiado') } catch { setAviso('No se pudo copiar') } }
  return <div className="tu-cod"><div><h3>Código</h3><button type="button" onClick={copiar}>{aviso}</button></div><pre tabIndex={0}><code>{texto}</code></pre></div>
}

function Pasos({ pasos, simulador }: { pasos: Paso[]; simulador: Props['simulador'] }) {
  const [n, setN] = useState(0)
  const tira = useRef<HTMLElement>(null)
  // El paso va en la dirección (#paso-3): se puede compartir y el botón Atrás vuelve al anterior.
  useEffect(() => {
    const leer = () => { const i = Number(location.hash.match(/^#paso-(\d+)$/)?.[1]); setN(i >= 1 && i <= pasos.length ? i - 1 : 0) }
    leer()
    addEventListener('hashchange', leer)
    return () => removeEventListener('hashchange', leer)
  }, [pasos.length])
  const primera = useRef(true)
  useEffect(() => {
    // Cada paso cerrado mide 62 px cuando la tira no entra: se deja a la vista el anterior.
    const nav = tira.current!
    nav.scrollTo({ left: (n - 1) * 62, behavior: 'smooth' })
    if (primera.current) { primera.current = false; if (!location.hash) return }
    nav.parentElement!.scrollIntoView({ block: 'start' })
  }, [n])
  const p = pasos[n]
  return (
    <section className="tu" aria-label="Paso a paso">
      <nav ref={tira} className="tu-n" aria-label="Pasos">
        {pasos.map((x, i) => <a key={i} href={`#paso-${i + 1}`} className={i < n ? 'ya' : ''} aria-current={i === n ? 'step' : undefined} aria-label={`Paso ${i + 1}: ${x.titulo}`}><b>{i + 1}</b><span>{x.titulo}</span></a>)}
      </nav>
      <article className="w tu-p" key={n}>
        <div className="tu-t"><b aria-hidden="true">{n + 1}</b><h2>{p.titulo}</h2></div>
        <div className="tu-c">
          {p.fotos.length > 0 && <div className={`tu-f${p.fotos.length > 1 ? ' v' : ''}`}>{p.fotos.map((f, i) => <a key={f} href={foto(f)} target="_blank" rel="noreferrer"><img src={foto(f)} alt={`Paso ${n + 1}, foto ${i + 1}`} /></a>)}</div>}
          {p.texto && <div className="nota-c" dangerouslySetInnerHTML={{ __html: p.texto }} />}
          {p.video && <iframe src={`https://www.youtube-nocookie.com/embed/${p.video}`} title={`Video del paso ${n + 1}`} allow="fullscreen; picture-in-picture; encrypted-media" allowFullScreen loading="lazy" />}
          {p.codigo && <Codigo texto={p.codigo} />}
          <div className="tu-b">
            {n > 0 && <a className="boton dos" href={`#paso-${n}`}>Anterior</a>}
            {n < pasos.length - 1 ? <a className="boton" href={`#paso-${n + 2}`}>Siguiente: {pasos[n + 1].titulo}</a> : simulador ? <Link className="boton" href={`/simulador/${simulador.slug}`}>Practicar en el simulador</Link> : <Link className="boton" href="/cursos">Ver más cursos</Link>}
          </div>
        </div>
      </article>
    </section>
  )
}

export default function VerCurso({ curso, materiales, pasos, simulador, conCuenta }: Props) {
  return (
    <>
      <Head>
        <title>{`${curso.titulo} | Cursos XpriT`}</title>
        <meta name="description" content={curso.resumen || `Tutorial paso a paso: ${curso.titulo}.`} />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {!curso.publicado && <meta name="robots" content="noindex" />}
        {curso.portada && <meta property="og:image" content={`https://xprit-robotics.com${foto(curso.portada)}`} />}
      </Head>
      {!curso.publicado && <p className="tu-bor">Borrador: por ahora lo ven solo los administradores.</p>}
      <div className={`tu-h${curso.portada ? '' : ' sin'}`}>
        <Encabezado color="#fff" />
        {curso.portada && <img src={foto(curso.portada)} alt="" fetchPriority="high" />}
        <div className="w"><p className="no-d"><Link href="/cursos">Cursos</Link>{curso.robot && `, ${curso.robot}`}</p><h1>{curso.titulo}</h1>{curso.resumen && <p>{curso.resumen}</p>}</div>
      </div>
      <main>
        {materiales.length > 0 && <section className="w sec tu-m"><h2>Qué necesitás</h2><ul>{materiales.map((m, i) => <li key={i}>{m}</li>)}</ul></section>}
        {pasos ? (pasos.length > 0 ? <Pasos pasos={pasos} simulador={simulador} /> : <p className="w sec">Este curso todavía no tiene pasos.</p>) : (
          <section className="w sec tu-x">
            <div><h2>Para verlo necesitás una cuenta</h2><p>{conCuenta ? 'Primero elegí tu contraseña.' : 'Si todavía no tenés, escribinos y te la habilitamos.'}</p>
              <div className="acc"><Link className="boton" href={conCuenta ? '/panel/cuenta' : `/panel/entrar?a=/cursos/${curso.slug}`}>{conCuenta ? 'Elegir contraseña' : 'Entrar'}</Link>{!conCuenta && <Link className="boton dos" href={`/contacto?motivo=cursos&curso=${encodeURIComponent(curso.titulo)}`}>Pedir acceso</Link>}</div></div>
            <ol>{curso.titulos.map((t, i) => <li key={i}><b>{i + 1}</b>{t}</li>)}</ol>
          </section>
        )}
      </main>
    </>
  )
}

VerCurso.getLayout = (page: ReactElement) => <Sitio>{page}</Sitio>
