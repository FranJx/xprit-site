import { Aviso, ruta } from '../../../../lib/panel'
import { aIdea, leerIdea, listarIdeas } from '../../../../lib/panel-ideas'
import prisma from '../../../../lib/prisma'

export default ruta({
  GET: listarIdeas,
  POST: async (req, _res, yo) => {
    const { titulo, ...resto } = await leerIdea(req.body)
    if (!titulo) throw new Aviso(400, 'Escribí de qué es la idea.')
    return aIdea(await prisma.panelIdea.create({ data: { ...resto, titulo, autorId: yo.id } }))
  },
})
