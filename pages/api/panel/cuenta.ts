import { abrirSesion, Aviso, cifrar, coincide, LARGO_CLAVE, ruta } from '../../../lib/panel'
import prisma from '../../../lib/prisma'

export default ruta({
  // Cambia la contraseña propia y cierra las demás sesiones.
  POST: async (req, res, yo) => {
    const { actual, nueva } = req.body
    if (typeof actual !== 'string' || typeof nueva !== 'string') throw new Aviso(400, 'Completá las dos contraseñas.')
    if (nueva.length < LARGO_CLAVE || nueva.length > 200) throw new Aviso(400, `La contraseña nueva necesita al menos ${LARGO_CLAVE} caracteres.`)
    if (!(await coincide(actual.slice(0, 200), yo.clave))) throw new Aviso(400, 'La contraseña actual no es correcta.')
    if (actual === nueva) throw new Aviso(400, 'Elegí una contraseña distinta de la actual.')
    await prisma.panelUsuario.update({ where: { id: yo.id }, data: { clave: await cifrar(nueva), cambiarClave: false } })
    await prisma.panelSesion.deleteMany({ where: { usuarioId: yo.id } })
    await abrirSesion(res, yo.id)
  },
}, { claveVencida: true, alumno: true })
