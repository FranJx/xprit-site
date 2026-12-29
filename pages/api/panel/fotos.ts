import { Aviso, ruta, texto } from '../../../lib/panel'
import prisma from '../../../lib/prisma'

export const config = { api: { bodyParser: { sizeLimit: '3mb' } } }

/** El tipo sale del contenido, no de lo que diga quien la manda. */
function tipoDe(b: Buffer) {
  if (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg'
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp'
  return null
}

export default ruta({
  // El navegador ya la mandó achicada y sin la ubicación.
  POST: async (req) => {
    const cursoId = texto(req.body.cursoId, 40)
    const datos = Buffer.from(typeof req.body.datos === 'string' ? req.body.datos : '', 'base64')
    const tipo = tipoDe(datos)
    if (!tipo) throw new Aviso(400, 'Ese archivo no es una foto que se pueda usar.')
    await prisma.panelCurso.findUniqueOrThrow({ where: { id: cursoId }, select: { id: true } })
    if ((await prisma.panelFoto.count({ where: { cursoId } })) >= 300) throw new Aviso(400, 'Este curso ya tiene demasiadas fotos.')
    const { id } = await prisma.panelFoto.create({ data: { cursoId, tipo, datos } })
    return { id }
  },
}, { admin: true })
