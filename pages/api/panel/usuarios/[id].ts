import { randomBytes } from 'node:crypto'
import { Aviso, cifrar, leerSimuladores, paraAdmin, ruta } from '../../../../lib/panel'
import { ROLES } from '../../../../lib/panel-datos'
import prisma from '../../../../lib/prisma'

export default ruta({
  // Cambia el permiso, activa o desactiva una cuenta, o le da una contraseña nueva.
  PATCH: async (req, _res, yo) => {
    const id = String(req.query.id)
    // Así siempre queda al menos un administrador activo: el que está haciendo el cambio.
    if (id === yo.id) throw new Aviso(400, 'Tu propia cuenta la tiene que cambiar otro administrador.')
    const { rol, activo, claveNueva, simuladores } = req.body
    if (rol !== undefined && !ROLES.some((r) => r.id === rol)) throw new Aviso(400, 'Ese tipo de cuenta no existe.')
    const clave = claveNueva === true ? randomBytes(6).toString('hex') : undefined
    const u = await prisma.panelUsuario.update({
      where: { id },
      data: {
        ...(rol && { rol }),
        ...(typeof activo === 'boolean' && { activo }),
        ...(activo === true && { pendiente: false }),
        ...(simuladores !== undefined && { simuladores: leerSimuladores(simuladores) }),
        ...(clave && { clave: await cifrar(clave), cambiarClave: true }),
      },
    })
    if (clave || activo === false) await prisma.panelSesion.deleteMany({ where: { usuarioId: id } })
    return { usuario: paraAdmin(u), ...(clave && { clave }) }
  },
  // Rechaza un registro. Las cuentas que ya se habilitaron se desactivan, no se borran.
  DELETE: async (req) => {
    const { count } = await prisma.panelUsuario.deleteMany({ where: { id: String(req.query.id), pendiente: true } })
    if (!count) throw new Aviso(404, 'Ese registro ya no está pendiente. Actualizá la página.')
  },
}, { admin: true })
