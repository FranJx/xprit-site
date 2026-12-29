import { slugLibre } from '../../../../lib/cursos'
import { Aviso, ruta, texto } from '../../../../lib/panel'
import prisma from '../../../../lib/prisma'

export default ruta({
  POST: async (req) => {
    const titulo = texto(req.body.titulo, 90)
    if (!titulo) throw new Aviso(400, 'Escribí el título del curso.')
    const { id } = await prisma.panelCurso.create({ data: { titulo, slug: await slugLibre(titulo) } })
    return { id }
  },
}, { admin: true })
