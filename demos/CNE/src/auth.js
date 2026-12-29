import { scrypt, randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { Aviso, texto, fechaReal, edad } from './util.js';

const kdf = promisify(scrypt), N = 2 ** 15, OPC = { N, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
export const DIA = 864e5;
export const azar = () => randomBytes(32).toString('base64url');
export const huella = (t) => createHash('sha256').update(String(t)).digest('hex');

export async function cifrar(clave) {
  const sal = randomBytes(16);
  return `${sal.toString('hex')}:${(await kdf(clave, sal, 32, OPC)).toString('hex')}`;
}
const SENUELO = `${'0'.repeat(32)}:${'0'.repeat(64)}`;
export async function coincide(clave, guardada) {
  const [sal, h] = (guardada ?? SENUELO).split(':');
  return timingSafeEqual(await kdf(String(clave ?? '').slice(0, 200), Buffer.from(sal, 'hex'), 32, OPC), Buffer.from(h, 'hex'));
}
export function validarClave(c, repetida) {
  if (typeof c !== 'string' || c.length < 10) throw new Aviso('La contraseña tiene que tener al menos 10 caracteres.');
  if (c.length > 200) throw new Aviso('La contraseña es demasiado larga.');
  if (c !== repetida) throw new Aviso('Las contraseñas no coinciden.');
  return c;
}
export function validarEmail(v) {
  const e = texto(v, 'Correo', { max: 200 }).toLowerCase();
  if (!/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/.test(e)) throw new Aviso('El correo no es válido.');
  return e;
}
export function validarDatos(b) {
  const dni = String(b.dni ?? '').replace(/[.\s]/g, '').replace(/^0+/, '');
  if (!/^\d{7,8}$/.test(dni)) throw new Aviso('El DNI tiene que tener 7 u 8 números.');
  const nac = b.birth_date;
  if (!fechaReal(nac) || edad(nac) < 5 || edad(nac) > 110) throw new Aviso('La fecha de nacimiento no es válida.');
  return { dni, birth_date: nac, first_name: texto(b.first_name, 'Nombre', { max: 60 }), last_name: texto(b.last_name, 'Apellido', { max: 60 }), phone: texto(b.phone ?? '', 'Teléfono', { min: 0, max: 30 }) || null };
}

export async function crearUsuario(d, b, { role = 'pescador', verificado = false } = {}) {
  const v = validarDatos(b), email = validarEmail(b.email);
  const h = await cifrar(validarClave(b.password, b.password2)), ahora = Date.now();
  return d.tx(() => {
    // Una cuenta que nunca confirmó el correo no bloquea para siempre ese DNI o correo.
    d.run("DELETE FROM users WHERE (email=? OR dni=?) AND verified_at IS NULL AND role='pescador' AND created_at<?", email, v.dni, ahora - 2 * DIA);
    if (d.get('SELECT 1 FROM users WHERE email=? OR dni=?', email, v.dni)) throw new Aviso('Ya existe una cuenta con ese correo o DNI. Probá ingresar o recuperar la contraseña. Si no la creaste vos, escribile a la organización.');
    const id = Number(d.run('INSERT INTO users(email,dni,first_name,last_name,birth_date,phone,password_hash,role,verified_at,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)',
      email, v.dni, v.first_name, v.last_name, v.birth_date, v.phone, h, role, verificado ? ahora : null, ahora).lastInsertRowid);
    return d.get('SELECT * FROM users WHERE id=?', id);
  });
}

export function emitirToken(d, uid, kind) {
  const t = azar();
  d.run('DELETE FROM email_tokens WHERE (user_id=? AND kind=?) OR expires_at<?', uid, kind, Date.now());
  d.run('INSERT INTO email_tokens VALUES(?,?,?,?)', huella(t), uid, kind, Date.now() + (kind === 'clave' ? 3600e3 : 2 * DIA));
  return t;
}
export const mirarToken = (d, t, kind) => d.get('SELECT u.* FROM email_tokens e JOIN users u ON u.id=e.user_id WHERE e.token_hash=? AND e.kind=? AND e.expires_at>?', huella(t), kind, Date.now());

const DURA = 14 * DIA;
export function abrirSesion(d, res, uid, { segura, base }) {
  const t = azar();
  d.run('DELETE FROM sessions WHERE expires_at<?', Date.now());
  d.run('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)', huella(t), uid, Date.now() + DURA);
  res.cookie('sesion', t, { httpOnly: true, sameSite: 'lax', secure: segura, maxAge: DURA, path: base || '/' });
}

// Tope de intentos en memoria: alcanza para un solo proceso.
export function limitador() {
  const m = new Map();
  setInterval(() => { const a = Date.now(); for (const [k, v] of m) if (v.fin < a) m.delete(k); }, 60e3).unref();
  return (clave, max, minutos) => {
    const a = Date.now();
    let v = m.get(clave);
    if (!v || v.fin < a) m.set(clave, v = { n: 0, fin: a + minutos * 60e3 });
    if (++v.n > max) throw new Aviso(`Demasiados intentos. Probá de nuevo en ${Math.ceil((v.fin - a) / 60e3)} minutos.`, 429);
  };
}
