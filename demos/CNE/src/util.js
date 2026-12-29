// Error pensado para mostrarse a la persona tal cual.
export class Aviso extends Error {
  constructor(msg, status = 400) { super(msg); this.status = status; }
}

class Html { constructor(s) { this.s = s; } toString() { return this.s; } }
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);
const poner = (x) => x == null || x === false || x === true ? '' : x instanceof Html ? x.s : Array.isArray(x) ? x.map(poner).join('') : esc(x);
// Todo lo interpolado se escapa, salvo lo que ya salió de html`` o crudo().
export const html = (t, ...p) => new Html(t.reduce((a, s, i) => a + poner(p[i - 1]) + s));
export const crudo = (s) => new Html(s);

const ZONA = 'America/Argentina/Buenos_Aires', DESFASE = '-03:00';
const fmt = (o) => { const f = new Intl.DateTimeFormat('es-AR', { timeZone: ZONA, ...o }); return (ms) => f.format(ms); };
export const fechaLarga = fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const fechaCorta = fmt({ day: '2-digit', month: '2-digit', year: 'numeric' });
const mesCorto = fmt({ month: 'short' });
export const dia = fmt({ day: 'numeric' }), semana = fmt({ weekday: 'long' }), mes = (ms) => mesCorto(ms).replace('.', '');
export const hora = fmt({ hour: '2-digit', minute: '2-digit', hour12: false });
export const fechaHora = (ms) => `${fechaCorta(ms)} ${hora(ms)}`;
export const aLocal = (ms) => new Date(ms - 3 * 3600e3).toISOString().slice(0, 16);
export const anioDe = (ms) => +aLocal(ms).slice(0, 4);
export function deLocal(fecha, hhmm, campo = 'La fecha') {
  if (!fechaReal(fecha) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(hhmm ?? '')) throw new Aviso(`${campo} no es válida.`);
  return Date.parse(`${fecha}T${hhmm}:00${DESFASE}`);
}
export function fechaReal(f) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f ?? '')) return false;
  const x = new Date(`${f}T00:00:00Z`);
  return !isNaN(x) && x.toISOString().slice(0, 10) === f;
}
export function edad(nac, ms = Date.now()) {
  const h = aLocal(ms).slice(0, 10);
  return +h.slice(0, 4) - +nac.slice(0, 4) - (h.slice(5) < nac.slice(5) ? 1 : 0);
}

const nf = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 });
export const num = (n) => nf.format(n ?? 0);
export const plural = (n, uno, varios) => `${num(n)} ${n === 1 ? uno : varios}`;

export function texto(v, campo, { min = 1, max = 100 } = {}) {
  const s = typeof v === 'string' ? v.trim().replace(/[^\S\n]+/g, ' ') : '';
  if (s.length < min) throw new Aviso(min <= 1 ? `Falta completar: ${campo}.` : `${campo}: hacen falta al menos ${min} caracteres.`);
  if (s.length > max) throw new Aviso(`${campo}: el máximo es ${max} caracteres.`);
  return s;
}
export function numero(v, campo, { min = 0, max = 1e6, entero = false, opcional = false } = {}) {
  let s = String(v ?? '').trim();
  if (!s && opcional) return null;
  // A la argentina: 1.250 es mil doscientos cincuenta y 12,5 es doce y medio. 12.5 también vale.
  if (/^\d{1,3}(\.\d{3})+$/.test(s) || s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(s)) throw new Aviso(`${campo}: tiene que ser un número.`);
  const n = Number(s);
  if (entero && !Number.isInteger(n)) throw new Aviso(`${campo}: tiene que ser un número entero.`);
  if (n < min || n > max) throw new Aviso(`${campo}: tiene que estar entre ${num(min)} y ${num(max)}.`);
  return n;
}
export const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'torneo';
