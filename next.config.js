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
    // La demo del torneo (demos/CNE) corre en este mismo servicio, en un puerto interno: la levanta scripts/start.js.
    const cne = 'http://127.0.0.1:3471/demos/CNE'
    return [
      // Los simuladores se entregan solo a quien entró con su cuenta.
      { source: '/simuladores/:archivo*', destination: '/api/simulador/:archivo*' },
      { source: '/demos/CNE', destination: cne },
      { source: '/demos/CNE/:path*', destination: `${cne}/:path*` },
    ]
  },
}

module.exports = nextConfig
