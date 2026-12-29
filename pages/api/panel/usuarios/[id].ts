import { randomBytes } from 'node:crypto'
import { Aviso, cifrar, publico, ruta } from '../../../../lib/panel'
import prisma from '../../../../lib/prisma'

export default ruta({
  // Cambia el permiso, activa o desactiva una cuenta, o le da una contraseña nueva.
  PATCH: async (req, _res, yo) => {
    const id = String(req.query.id)
    // Así siempre queda al menos un administrador activo: el que está haciendo el cambio.
    if (id === yo.id) throw new Aviso(400, 'Tu propia cuenta la tiene que cambiar otro administrador.')
    const { admin, activo, claveNueva } = req.body
    const clave = claveNueva === true ? randomBytes(6).toString('hex') : undefined
    const u = await prisma.panelUsuario.update({
      where: { id },
      data: {
        ...(typeof admin === 'boolean' && { rol: admin ? 'admin' : 'miembro' }),
        ...(typeof activo === 'boolean' && { activo }),
        ...(clave && { clave: await cifrar(clave), cambiarClave: true }),
      },
    })
    if (clave || activo === false) await prisma.panelSesion.deleteMany({ where: { usuarioId: id } })
    return { usuario: publico(u), ...(clave && { clave }) }
  },
}, { admin: true })
