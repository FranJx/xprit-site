export const precioDe = (p: { precio: number | null }) =>
  p.precio === null ? 'Precio a consultar' : p.precio.toLocaleString('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 })
