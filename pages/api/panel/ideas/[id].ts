import { Aviso, ruta } from '../../../../lib/panel'
import { aIdea, leerIdea } from '../../../../lib/panel-ideas'
import prisma from '../../../../lib/prisma'

export default ruta({
  PATCH: async (req) => aIdea(await prisma.panelIdea.update({ where: { id: String(req.query.id) }, data: await leerIdea(req.body) })),
  // Cada uno borra las suyas; los administradores, cualquiera.
  DELETE: async (req, _res, yo) => {
    const id = String(req.query.id)
    const { count } = await prisma.panelIdea.deleteMany({ where: { id, ...(yo.rol !== 'admin' && { autorId: yo.id }) } })
    if (!count) throw new Aviso(403, 'Solo puede borrarla quien la cargó o un administrador.')
  },
})
