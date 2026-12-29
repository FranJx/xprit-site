import { randomBytes } from 'node:crypto'
import { Aviso, cifrar, publico, ruta, texto } from '../../../../lib/panel'
import prisma from '../../../../lib/prisma'

export default ruta({
  POST: async (req) => {
    const nombre = texto(req.body.nombre, 60)
    const usuario = texto(req.body.usuario, 41).toLowerCase()
    if (!nombre) throw new Aviso(400, 'Escribí el nombre.')
    if (!/^[a-z0-9._-]{3,40}$/.test(usuario)) throw new Aviso(400, 'El usuario lleva entre 3 y 40 letras sin acento, números, puntos o guiones.')
    // La contraseña de entrada se muestra una sola vez y hay que cambiarla al entrar.
    const clave = randomBytes(6).toString('hex')
    const u = await prisma.panelUsuario.create({ data: { nombre, usuario, rol: req.body.admin === true ? 'admin' : 'miembro', clave: await cifrar(clave), cambiarClave: true } })
    return { usuario: publico(u), clave }
  },
}, { admin: true })
