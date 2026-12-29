// Encuadra la pista cuando el marco ya tiene tamaño y cada vez que cambia el ancho (por ejemplo, al girar el celular).
{
  let ancho = 0
  new ResizeObserver(([e]) => {
    const w = Math.round(e.contentRect.width)
    if (!w || w === ancho) return
    ancho = w
    if (!document.querySelector('#follow.on')) requestAnimationFrame(() => document.getElementById('fit').click())
  }).observe(document.getElementById('cv'))
}
