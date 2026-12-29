/** Achica una foto en el navegador antes de subirla. Al redibujarla también se pierde la ubicación que guarda el celular. */
export async function achicar(archivo: File, lado = 1800): Promise<string> {
  const img = await createImageBitmap(archivo).catch(() => { throw new Error(`No se pudo abrir ${archivo.name}. Probá con una foto JPG o PNG.`) })
  const k = Math.min(1, lado / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k))
  const x = c.getContext('2d')!
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height)
  x.drawImage(img, 0, 0, c.width, c.height)
  img.close()
  for (const calidad of [0.82, 0.65, 0.45]) {
    let url = c.toDataURL('image/webp', calidad)
    if (!url.startsWith('data:image/webp')) url = c.toDataURL('image/jpeg', calidad) // navegadores que no escriben webp
    const datos = url.slice(url.indexOf(',') + 1)
    if (datos.length < 2_500_000) return datos
  }
  throw new Error(`${archivo.name} es demasiado pesada.`)
}
