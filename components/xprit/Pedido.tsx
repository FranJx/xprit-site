import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Contacto } from '../../lib/tienda'

type Linea = { id: string; nombre: string; cantidad: number }

// El pedido se guarda en el navegador de quien compra hasta que lo envía.
const CLAVE = 'xprit-pedido'
const MAXIMO = 99
const VACIO: Linea[] = []
let lineas: Linea[] | null = null
const oyentes = new Set<() => void>()

function leer(): Linea[] {
  if (lineas) return lineas
  try {
    const x = JSON.parse(localStorage.getItem(CLAVE) ?? '[]')
    lineas = Array.isArray(x) ? x.filter((l) => l && typeof l.id === 'string' && typeof l.nombre === 'string' && Number.isInteger(l.cantidad) && l.cantidad > 0 && l.cantidad <= MAXIMO) : []
  } catch { lineas = [] }
  return lineas
}
function guardar(n: Linea[]) {
  lineas = n
  try { localStorage.setItem(CLAVE, JSON.stringify(n)) } catch { /* sin almacenamiento, dura lo que dure la visita */ }
  oyentes.forEach((f) => f())
}
function suscribir(f: () => void) {
  const otra = (e: StorageEvent) => { if (e.key === CLAVE) { lineas = null; f() } }
  oyentes.add(f)
  window.addEventListener('storage', otra)
  return () => { oyentes.delete(f); window.removeEventListener('storage', otra) }
}
const usePedido = () => useSyncExternalStore(suscribir, leer, () => VACIO)
const cambiar = (id: string, cantidad: number) => guardar(cantidad < 1 ? leer().filter((l) => l.id !== id) : leer().map((l) => (l.id === id ? { ...l, cantidad: Math.min(MAXIMO, cantidad) } : l)))
const abrir = () => window.dispatchEvent(new Event('xprit-ver-pedido'))

export function Agregar({ id, nombre, clase = '' }: { id: string; nombre: string; clase?: string }) {
  const esta = usePedido().some((l) => l.id === id)
  return (
    <button type="button" className={`boton ${clase}`} onClick={() => (esta ? abrir() : guardar([...leer(), { id, nombre, cantidad: 1 }]))}>
      {esta ? 'Ver mi pedido' : 'Agregar al pedido'}
    </button>
  )
}

export function Pedido({ contacto }: { contacto: Contacto }) {
  const pedido = usePedido()
  const total = pedido.reduce((n, l) => n + l.cantidad, 0)
  const ventana = useRef<HTMLDialogElement>(null)
  const [nombre, setNombre] = useState('')
  const [nota, setNota] = useState('')
  const [copia, setCopia] = useState('')

  useEffect(() => {
    const ver = () => { setCopia(''); if (!ventana.current?.open) ventana.current?.showModal() }
    window.addEventListener('xprit-ver-pedido', ver)
    return () => window.removeEventListener('xprit-ver-pedido', ver)
  }, [])

  const texto = [
    `Hola${nombre.trim() ? `, soy ${nombre.trim()}` : ''}. Quiero consultar por:`,
    ...pedido.map((l) => `- ${l.cantidad} x ${l.nombre}`),
    ...(nota.trim() ? ['', nota.trim()] : []),
  ].join('\n')
  const porWhatsapp = contacto.whatsapp.replace(/\D/g, '')
  const destino = porWhatsapp
    ? `https://wa.me/${porWhatsapp}?text=${encodeURIComponent(texto)}`
    : `mailto:${contacto.correo}?subject=${encodeURIComponent('Pedido desde la tienda')}&body=${encodeURIComponent(texto.replace(/\n/g, '\r\n'))}`
  const copiar = async () => {
    try { await navigator.clipboard.writeText(texto); setCopia('Copiado') } catch { setCopia('No se pudo copiar') }
  }

  return (
    <>
      {total > 0 && <button type="button" className="ped-b" onClick={abrir}>Mi pedido <b>{total}</b></button>}
      <dialog ref={ventana} className="ped" aria-labelledby="ped-t" onClick={(e) => { if (e.target === ventana.current) ventana.current.close() }}>
        <div className="ped-in">
          <header><h2 id="ped-t">Mi pedido</h2><button type="button" className="ped-x" aria-label="Cerrar" onClick={() => ventana.current?.close()}>×</button></header>
          {pedido.length === 0 ? <p>Todavía no agregaste nada.</p> : (
            <>
              <ul>
                {pedido.map((l) => (
                  <li key={l.id}>
                    <span>{l.nombre}</span>
                    <button type="button" aria-label={l.cantidad === 1 ? `Quitar ${l.nombre}` : `Uno menos de ${l.nombre}`} onClick={() => cambiar(l.id, l.cantidad - 1)}>−</button>
                    <b aria-live="polite">{l.cantidad}</b>
                    <button type="button" aria-label={`Uno más de ${l.nombre}`} disabled={l.cantidad >= MAXIMO} onClick={() => cambiar(l.id, l.cantidad + 1)}>+</button>
                  </li>
                ))}
              </ul>
              <label>Tu nombre<input value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" maxLength={80} /></label>
              <label>Contanos qué necesitás<textarea value={nota} onChange={(e) => setNota(e.target.value)} rows={3} maxLength={600} placeholder="Medida de la rueda, categoría del robot, ciudad de envío" /></label>
              <div className="acc">
                <a className="boton" href={destino} {...(porWhatsapp ? { target: '_blank', rel: 'noreferrer' } : {})}>{porWhatsapp ? 'Enviar por WhatsApp' : 'Enviar por correo'}</a>
                <button type="button" className="boton dos" onClick={copiar}>Copiar pedido</button>
              </div>
              <p className="prov" role="status">{copia || (porWhatsapp ? 'Se abre WhatsApp con el pedido escrito.' : `Se abre tu correo con el pedido escrito. También podés copiarlo y mandarlo a ${contacto.correo}.`)}</p>
            </>
          )}
        </div>
      </dialog>
    </>
  )
}
