import type { Contacto } from './tienda'

/** Enlace que abre WhatsApp, si hay número cargado, o el correo, con el texto ya escrito. */
export function enlaceMensaje(contacto: Contacto, asunto: string, texto: string) {
  const numero = contacto.whatsapp.replace(/\D/g, '')
  return {
    whatsapp: !!numero,
    href: numero
      ? `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`
      : `mailto:${contacto.correo}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(texto.replace(/\n/g, '\r\n'))}`,
  }
}
