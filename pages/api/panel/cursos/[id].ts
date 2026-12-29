import { aCurso, leerCurso, slugLibre } from '../../../../lib/cursos'
import { Aviso, ruta } from '../../../../lib/panel'
import prisma from '../../../../lib/prisma'

export const config = { api: { bodyParser: { sizeLimit: '4mb' } } }

export default ruta({
  // Guarda el curso entero.
  PATCH: async (req) => {
    const id = String(req.query.id)
    const antes = await prisma.panelCurso.findUniqueOrThrow({ where: { id } })
    const datos = await leerCurso(req.body, id)
    // En un borrador la dirección sigue al título. Publicado queda fija, para no romper enlaces.
    const slug = antes.publicado || antes.titulo === datos.titulo ? antes.slug : await slugLibre(datos.titulo, id)
    const version = new Date(String(req.body.cambiado))
    const { count } = isNaN(+version) ? { count: 0 } : await prisma.panelCurso.updateMany({ where: { id, cambiado: version }, data: { ...datos, slug } })
    if (!count) throw new Aviso(409, 'Otra persona guardó este curso mientras lo editabas. Copiá lo que escribiste y recargá la página.')
    // Fotos que ya no usa nadie. Se espera un día por si alguien las subió y todavía no guardó.
    const usadas = [datos.portada, ...datos.pasos.flatMap((p) => p.fotos)]
    await prisma.panelFoto.deleteMany({ where: { cursoId: id, id: { notIn: usadas }, creada: { lt: new Date(Date.now() - 864e5) } } })
    return aCurso(await prisma.panelCurso.findUniqueOrThrow({ where: { id } }))
  },
  DELETE: async (req) => { await prisma.panelCurso.delete({ where: { id: String(req.query.id) } }) },
}, { admin: true })
