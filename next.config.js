/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // La demo del torneo (demos/CNE) corre en este mismo servicio, en un puerto interno: la levanta scripts/start.js.
  async rewrites() {
    const cne = 'http://127.0.0.1:3471/demos/CNE'
    return [
      { source: '/demos/CNE', destination: cne },
      { source: '/demos/CNE/:path*', destination: `${cne}/:path*` },
    ]
  },
}
module.exports = nextConfig
