// Demo del torneo de pesca (carpeta demos/CNE): corre como un servicio aparte y acá solo se le reenvían las visitas.
// CNE_URL se lee al compilar. Si no está definida, el sitio funciona igual que siempre, sin la demo.
const cne = (process.env.CNE_URL || '').replace(/\/+$/, '')

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // La tienda nueva reemplaza a las páginas de placas anteriores.
  async redirects() {
    return [
      { source: '/boards', destination: '/tienda', permanent: false },
      { source: '/boards/:slug', destination: '/tienda', permanent: false },
      // Direcciones anteriores de las noticias.
      { source: '/noticias-new/:slug', destination: '/noticias/:slug', permanent: false },
      { source: '/noticias-dynamic/:slug', destination: '/noticias', permanent: false },
    ]
  },
  async rewrites() {
    // Los simuladores se entregan solo a quien entró con su cuenta.
    const simuladores = { source: '/simuladores/:archivo*', destination: '/api/simulador/:archivo*' }
    if (!cne) return [simuladores]
    return [
      simuladores,
      { source: '/demos/CNE', destination: `${cne}/demos/CNE` },
      { source: '/demos/CNE/:path*', destination: `${cne}/demos/CNE/:path*` },
    ]
  },
}
module.exports = nextConfig
