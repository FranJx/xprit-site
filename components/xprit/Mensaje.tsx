import { useRouter } from 'next/router'
import { useEffect, useState, type FormEvent } from 'react'
import { enlaceMensaje } from '../../lib/mensaje'
import type { Contacto } from '../../lib/tienda'

const MOTIVOS = [
  { id: 'tienda', nombre: 'La tienda', ayuda: 'Qué placa, kit o robot buscás y para qué categoría.' },
  { id: 'cursos', nombre: 'Los cursos', ayuda: 'Qué categoría querés aprender y si ya programaste algún robot.' },
  { id: 'equipo', nombre: 'Sumarme', ayuda: 'Qué te gustaría construir y si ya armaste algún robot.' },
  { id: 'sponsor', nombre: 'Ser sponsor', ayuda: 'El nombre de tu empresa y el plan que te interesa.' },
  { id: 'otro', nombre: 'Otra cosa', ayuda: '' },
]

/** Arma el mensaje y lo abre en el correo o en WhatsApp de quien escribe. */
export default function Mensaje({ contacto }: { contacto: Contacto }) {
  const { query, isReady } = useRouter()
  const [motivo, setMotivo] = useState('tienda')
  const [nombre, setNombre] = useState('')
  const [texto, setTexto] = useState('')
  const [aviso, setAviso] = useState('')
  // Otras páginas mandan acá con el motivo elegido: /contacto?motivo=sponsor&plan=Gold
  useEffect(() => {
    if (!isReady) return
    if (MOTIVOS.some((m) => m.id === query.motivo)) setMotivo(String(query.motivo))
    if (typeof query.curso === 'string') setTexto((t) => t || `Me interesa el curso de ${String(query.curso).slice(0, 40)}. `)
    if (typeof query.simulador === 'string') setTexto((t) => t || `Quiero usar el simulador ${String(query.simulador).slice(0, 40)}. `)
    if (typeof query.plan === 'string') setTexto((t) => t || `Me interesa el plan ${String(query.plan).slice(0, 30)}. `)
  }, [isReady, query.motivo, query.plan, query.curso, query.simulador])

  const elegido = MOTIVOS.find((m) => m.id === motivo)!
  const completo = `Hola, soy ${nombre.trim()}.\n\n${texto.trim()}`
  const { whatsapp, href } = enlaceMensaje(contacto, `Contacto desde la web: ${elegido.nombre}`, completo)
  const enviar = (e: FormEvent) => {
    e.preventDefault()
    if (whatsapp) window.open(href, '_blank', 'noopener')
    else location.href = href
    setAviso(whatsapp ? 'Se abrió WhatsApp con tu mensaje. Falta que lo envíes ahí.' : `Se abrió tu correo con el mensaje. Falta que lo envíes ahí. Si no se abrió, copialo y mandalo a ${contacto.correo}.`)
  }
  const copiar = async () => {
    try { await navigator.clipboard.writeText(completo); setAviso('Mensaje copiado.') } catch { setAviso('No se pudo copiar.') }
  }
  return (
    <form className="con-f" onSubmit={enviar}>
      <fieldset>
        <legend>¿Por qué nos escribís?</legend>
        {MOTIVOS.map((m) => <label key={m.id}><input type="radio" name="motivo" value={m.id} checked={motivo === m.id} onChange={() => setMotivo(m.id)} /><span>{m.nombre}</span></label>)}
      </fieldset>
      <label>Tu nombre<input name="nombre" required maxLength={80} autoComplete="name" value={nombre} onChange={(e) => setNombre(e.target.value)} /></label>
      <label>Mensaje<textarea name="mensaje" required rows={6} maxLength={1500} placeholder={elegido.ayuda} value={texto} onChange={(e) => setTexto(e.target.value)} /></label>
      <div className="acc"><button className="boton">{whatsapp ? 'Enviar por WhatsApp' : 'Enviar por correo'}</button><button type="button" className="boton dos" disabled={!nombre.trim() || !texto.trim()} onClick={copiar}>Copiar mensaje</button></div>
      <p className="prov" role="status">{aviso || (whatsapp ? 'Se abre WhatsApp con el mensaje escrito.' : 'Se abre tu correo con el mensaje escrito.')}</p>
    </form>
  )
}
