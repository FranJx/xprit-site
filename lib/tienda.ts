import fs from 'fs'
import path from 'path'

export type Producto = { slug: string; nombre: string; rubro: string; resumen: string; precio: number | null; specs: [string, string][]; notaFoto: string | null; fotos: string[] }
export type Contacto = { whatsapp: string; correo: string }

const DIR = path.join(process.cwd(), 'content', 'tienda')

export const contacto = (): Contacto => JSON.parse(fs.readFileSync(path.join(DIR, 'config.json'), 'utf-8'))

/** Fotos de public/fotos/tienda/<producto>: 1.webp es la principal. */
function fotosDe(slug: string) {
  const dir = path.join(process.cwd(), 'public', 'fotos', 'tienda', slug)
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir).filter((f) => /\.(webp|jpe?g|png)$/i.test(f))
    .sort((a, b) => a.localeCompare(b, 'es', { numeric: true })).map((f) => `/fotos/tienda/${slug}/${f}`)
}

/** Cada archivo de content/tienda/productos es un producto. */
export function listarProductos(): Producto[] {
  const dir = path.join(DIR, 'productos')
  return fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => {
    const slug = f.slice(0, -5)
    const p = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf-8'))
    return { slug, nombre: p.nombre, rubro: p.rubro, resumen: p.resumen, precio: p.precio ?? null, specs: p.specs ?? [], notaFoto: p.notaFoto ?? null, fotos: fotosDe(slug) }
  })
}
