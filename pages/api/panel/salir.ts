import { cerrarSesion, ruta } from '../../../lib/panel'

export default ruta({ POST: cerrarSesion }, { libre: true })
