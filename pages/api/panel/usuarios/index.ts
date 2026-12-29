import { randomBytes } from 'node:crypto'
import { Aviso, cifrar, leerSimuladores, leerUsuario, paraAdmin, ruta, texto } from '../../../../lib/panel'
import { ROLES } from '../../../../lib/panel-datos'
import prisma from '../../../../lib/prisma'

export default ruta({
  POST: async (req) => {
    const nombre = texto(req.body.nombre, 60)
    if (!nombre) throw new Aviso(400, 'Escribí el nombre.')
    const usuario = leerUsuario(req.body.usuario)
    const rol = ROLES.find((r) => r.id === req.body.rol)?.id
    if (!rol) throw new Aviso(400, 'Elegí el tipo de cuenta.')
    // La contraseña de entrada se muestra una sola vez y hay que cambiarla al entrar.
    const clave = randomBytes(6).toString('hex')
    const u = await prisma.panelUsuario.create({ data: { nombre, usuario, rol, simuladores: leerSimuladores(req.body.simuladores ?? []), clave: await cifrar(clave), cambiarClave: true } })
    return { usuario: paraAdmin(u), clave }
  },
}, { admin: true })
