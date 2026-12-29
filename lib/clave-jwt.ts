import { randomBytes } from 'crypto'

const g = globalThis as { claveJwt?: string }
/** Firma del login anterior. Sin JWT_SECRET se usa una al azar, que cambia en cada arranque: nunca una fija, porque cualquiera podría falsificar una sesión. */
export const JWT_SECRET = process.env.JWT_SECRET || (g.claveJwt ??= randomBytes(32).toString('hex'))
