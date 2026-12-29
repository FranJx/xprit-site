// Reglas del torneo. Nada de HTTP acá: recibe la base `d` y devuelve datos o lanza Aviso.
import { randomInt } from 'node:crypto';
import { Aviso, texto, numero, deLocal, anioDe, slug } from './util.js';

const esStaff = (u) => u?.role === 'admin' || u?.role === 'superadmin';

/* ---------- Competencias ---------- */

export function fase(t, ahora = Date.now()) {
  if (t.status !== 'publicado') return t.status;
  if (ahora < t.starts_at) return 'proximo';
  if (ahora < t.ends_at) return 'en_curso';
  return ahora < t.closes_at ? 'cierre' : 'finalizado';
}
export const inscripcionAbierta = (t, ahora = Date.now()) => t.status === 'publicado' && ahora < t.enroll_until;
export const cargaAbierta = (t, ahora = Date.now()) => ['en_curso', 'cierre'].includes(fase(t, ahora));
export function puedeVerTabla(t, u, ahora = Date.now()) {
  const f = fase(t, ahora);
  if (f === 'finalizado') return true;
  if (!['en_curso', 'cierre'].includes(f)) return false;
  return !!t.live_public || esStaff(u);
}

// El cierre es automático: al vencer la franja más la tolerancia, la competencia pasa al ranking.
export function finalizarVencidos(d, ahora = Date.now()) {
  const v = d.all("SELECT * FROM tournaments WHERE status='publicado' AND closes_at<=?", ahora);
  for (const t of v) d.tx(() => {
    d.run("UPDATE tournaments SET status='finalizado',finalized_at=? WHERE id=?", ahora, t.id);
    d.auditar(null, 'Competencia finalizada', t.name);
  });
  return v.map((t) => t.id);
}

export function torneo(d, id) {
  const t = d.get('SELECT * FROM tournaments WHERE id=?', Number(id) || 0);
  if (!t) throw new Aviso('No existe esa competencia.', 404);
  return t;
}

export function guardarTorneo(d, b, id = null) {
  const antes = id ? torneo(d, id) : null;
  if (antes && !['borrador', 'publicado'].includes(antes.status)) throw new Aviso('Para modificarla, primero hay que reabrirla.');
  const nombre = texto(b.name, 'Nombre', { min: 3, max: 90 });
  const ini = deLocal(b.date, b.from, 'La hora de inicio'), fin = deLocal(b.date, b.to, 'La hora de cierre');
  if (fin <= ini) throw new Aviso('La hora de cierre tiene que ser posterior a la de inicio.');
  const insc = deLocal(b.enroll_date, b.enroll_time, 'El cierre de inscripción');
  if (insc > ini) throw new Aviso('La inscripción tiene que cerrar antes de que empiece la competencia.');
  const min = numero(b.min_crew, 'Tripulación mínima', { min: 1, max: 20, entero: true });
  const max = numero(b.max_crew, 'Tripulación máxima', { min, max: 20, entero: true });
  const gracia = numero(b.grace_min, 'Tolerancia de carga', { max: 720, entero: true });
  const datos = [nombre, texto(b.place, 'Lugar', { max: 120 }), texto(b.description ?? '', 'Descripción', { min: 0, max: 2000 }),
    anioDe(ini), ini, fin, gracia, fin + gracia * 60e3, insc, min, max, b.live_public ? 1 : 0];
  return d.tx(() => {
    if (antes) {
      if (antes.status === 'publicado' && fin + gracia * 60e3 <= Date.now()) throw new Aviso('Con ese horario la competencia ya estaría terminada. Para cerrarla, usá «Finalizar ahora».');
      d.run('UPDATE tournaments SET name=?,place=?,description=?,year=?,starts_at=?,ends_at=?,grace_min=?,closes_at=?,enroll_until=?,min_crew=?,max_crew=?,live_public=? WHERE id=?', ...datos, id);
      return id;
    }
    const base = slug(`${nombre}-${anioDe(ini)}`);
    let s = base;
    for (let i = 2; d.get('SELECT 1 FROM tournaments WHERE slug=?', s); i++) s = `${base}-${i}`;
    const nuevo = Number(d.run('INSERT INTO tournaments(name,place,description,year,starts_at,ends_at,grace_min,closes_at,enroll_until,min_crew,max_crew,live_public,slug) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)', ...datos, s).lastInsertRowid);
    // Copia de los valores por defecto: cambiar el catálogo después no toca competencias ya creadas.
    d.run('INSERT INTO tournament_species(tournament_id,species_id,points,min_cm) SELECT ?,id,points,min_cm FROM species WHERE active=1', nuevo);
    return nuevo;
  });
}

const PASOS = {
  publicar: { de: ['borrador'], a: 'publicado' },
  despublicar: { de: ['publicado'], a: 'borrador' },
  cancelar: { de: ['borrador', 'publicado'], a: 'cancelado' },
  finalizar: { de: ['publicado'], a: 'finalizado' },
  reabrir: { de: ['finalizado'], a: 'publicado' },
};
export function cambiarEstado(d, id, paso, ahora = Date.now()) {
  const t = torneo(d, id), p = Object.hasOwn(PASOS, paso) ? PASOS[paso] : null;
  if (!p || !p.de.includes(t.status)) throw new Aviso('Ese cambio de estado no corresponde.');
  if (paso === 'publicar') {
    if (t.closes_at <= ahora) throw new Aviso('La fecha ya pasó. Corregila antes de publicar.');
    if (!d.get('SELECT 1 FROM tournament_species WHERE tournament_id=? AND active=1', id)) throw new Aviso('Hace falta al menos una especie habilitada.');
  }
  if (paso === 'despublicar' && d.get('SELECT 1 FROM registrations WHERE tournament_id=?', id)) throw new Aviso('Ya tiene inscripciones: se puede cancelar, pero no volver a borrador.');
  if (paso === 'finalizar' && ahora < t.starts_at) throw new Aviso('Todavía no empezó. Si no se va a hacer, cancelala.');
  if (paso === 'reabrir') // Dos horas para corregir; después vuelve a cerrarse sola.
    d.run('UPDATE tournaments SET status=?,finalized_at=NULL,closes_at=? WHERE id=?', p.a, Math.max(t.closes_at, ahora + 2 * 3600e3), id);
  else d.run('UPDATE tournaments SET status=?,finalized_at=? WHERE id=?', p.a, paso === 'finalizar' ? ahora : null, id);
  return t;
}

export function guardarPuntajes(d, id, filas) {
  const t = torneo(d, id);
  if (!['borrador', 'publicado'].includes(t.status)) throw new Aviso('La competencia está cerrada: los puntajes no se pueden cambiar.');
  d.tx(() => {
    for (const s of d.all('SELECT id,name FROM species WHERE active=1 OR id IN(SELECT species_id FROM tournament_species WHERE tournament_id=?)', id)) {
      const activa = !!filas[`on_${s.id}`];
      const existe = d.get('SELECT 1 FROM tournament_species WHERE tournament_id=? AND species_id=?', id, s.id);
      if (!activa && !existe) continue;
      if (!activa && d.get('SELECT 1 FROM catches WHERE tournament_id=? AND species_id=? AND voided_at IS NULL', id, s.id)) throw new Aviso(`${s.name} ya tiene piezas cargadas: no se puede deshabilitar.`);
      const pts = numero(filas[`pts_${s.id}`], `Puntos de ${s.name}`, { max: 100000 });
      const cm = numero(filas[`cm_${s.id}`], `Medida mínima de ${s.name}`, { max: 500, opcional: true }) || null;
      d.run(`INSERT INTO tournament_species VALUES(?,?,?,?,?) ON CONFLICT DO UPDATE SET points=excluded.points,min_cm=excluded.min_cm,active=excluded.active`, id, s.id, pts, cm, activa);
    }
  });
}

export function asignarFiscales(d, id, ids) {
  torneo(d, id);
  d.tx(() => {
    d.run('DELETE FROM tournament_fiscals WHERE tournament_id=?', id);
    for (const uid of new Set(ids.map(Number))) {
      const u = d.get("SELECT * FROM users WHERE id=? AND role='fiscal' AND active=1", uid || 0);
      if (!u) throw new Aviso('Una de las personas elegidas no es fiscal.');
      if (d.get('SELECT 1 FROM registration_members WHERE tournament_id=? AND user_id=?', id, uid)) throw new Aviso(`${u.first_name} ${u.last_name} está inscripto en un equipo de esta competencia: no puede ser fiscal.`);
      d.run('INSERT INTO tournament_fiscals VALUES(?,?)', id, uid);
    }
  });
}

/* ---------- Catálogo de especies ---------- */

export function guardarEspecie(d, b, id = null) {
  const nombre = texto(b.name, 'Nombre', { max: 60 });
  const otra = d.get('SELECT id FROM species WHERE name=? AND id<>?', nombre, id ?? 0);
  if (otra) throw new Aviso(`Ya existe la especie ${nombre}.`);
  const v = [nombre, numero(b.points, 'Puntos', { max: 100000 }), numero(b.min_cm, 'Medida mínima', { max: 500, opcional: true }) || null];
  if (id) d.run('UPDATE species SET name=?,points=?,min_cm=?,active=? WHERE id=?', ...v, !!b.active, id);
  else d.run('INSERT INTO species(name,points,min_cm) VALUES(?,?,?)', ...v);
}

// Acepta lo pegado desde Excel (tabulaciones) o un CSV: especie, puntos, medida mínima opcional.
export function importarEspecies(d, txt) {
  texto(txt, 'Planilla', { max: 50000 });
  const lineas = String(txt).trim().split(/\r?\n/);
  const sep = lineas.some((l) => l.includes('\t')) ? '\t' : lineas.some((l) => l.includes(';')) ? ';' : ',';
  let n = 0;
  const vistas = new Set();
  d.tx(() => lineas.forEach((l, i) => {
    if (!l.trim()) return;
    const [nom, pts, cm] = l.split(sep).map((c) => c.trim().replace(/^"(.*)"$/, '$1'));
    if (i === 0 && !/\d/.test(pts ?? '')) return; // encabezado
    try {
      const nombre = texto(nom, 'Especie', { max: 60 }), p = numero(pts, 'Puntos', { max: 100000 }), c = numero(cm, 'Medida mínima', { max: 500, opcional: true }) || null;
      const k = nombre.toLowerCase();
      if (vistas.has(k)) throw new Aviso(`${nombre} está repetida.`);
      vistas.add(k);
      // La colación de SQLite no iguala Ñ/ñ ni acentos en mayúscula: se compara acá.
      const ya = d.all('SELECT id,name FROM species').find((s) => s.name.toLowerCase() === k);
      if (ya) d.run('UPDATE species SET points=?,min_cm=COALESCE(?,min_cm),active=1 WHERE id=?', p, c, ya.id);
      else d.run('INSERT INTO species(name,points,min_cm) VALUES(?,?,?)', nombre, p, c);
      n++;
    } catch (e) { throw e instanceof Aviso ? new Aviso(`Fila ${i + 1}: ${e.message} No se importó nada.`) : e; }
  }));
  if (!n) throw new Aviso('No se encontró ninguna especie en la planilla.');
  d.ajustar('provisional', '0');
  return n;
}

/* ---------- Equipos ---------- */

const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const codigo = () => Array.from({ length: 8 }, () => ALFABETO[randomInt(ALFABETO.length)]).join('');
const soloPescador = (u) => { if (u.role !== 'pescador') throw new Aviso('Solo las cuentas de pescador integran equipos.', 403); };

export function equipoDe(d, uid) {
  const e = d.get('SELECT t.* FROM teams t JOIN team_members m ON m.team_id=t.id WHERE m.user_id=?', uid);
  if (!e) return null;
  e.miembros = d.all('SELECT u.id,u.first_name,u.last_name FROM team_members m JOIN users u ON u.id=m.user_id WHERE m.team_id=? ORDER BY m.joined_at,u.id', e.id);
  e.barco = d.get('SELECT * FROM boats WHERE team_id=?', e.id);
  return e;
}
function comoCapitan(d, u) {
  soloPescador(u);
  const e = equipoDe(d, u.id);
  if (!e) throw new Aviso('Todavía no tenés equipo.');
  if (e.captain_id !== u.id) throw new Aviso('Eso lo hace quien capitanea el equipo.', 403);
  return e;
}
export function crearEquipo(d, u, nombre) {
  soloPescador(u);
  const n = texto(nombre, 'Nombre del equipo', { min: 3, max: 40 });
  return d.tx(() => {
    if (equipoDe(d, u.id)) throw new Aviso('Ya estás en un equipo.');
    if (d.all('SELECT name FROM teams').some((t) => t.name.toLowerCase() === n.toLowerCase())) throw new Aviso('Ya hay un equipo con ese nombre.');
    const id = Number(d.run('INSERT INTO teams(name,captain_id,code,created_at) VALUES(?,?,?,?)', n, u.id, codigo(), Date.now()).lastInsertRowid);
    d.run('INSERT INTO team_members VALUES(?,?,?)', u.id, id, Date.now());
    return id;
  });
}
export function unirse(d, u, cod) {
  soloPescador(u);
  return d.tx(() => {
    if (equipoDe(d, u.id)) throw new Aviso('Ya estás en un equipo. Para sumarte a otro, primero salí del actual.');
    const e = d.get('SELECT * FROM teams WHERE code=? AND captain_id IS NOT NULL', String(cod ?? '').toUpperCase().replace(/[^A-Z0-9]/g, ''));
    if (!e) throw new Aviso('Ese código no corresponde a ningún equipo.');
    if (d.get('SELECT COUNT(*) n FROM team_members WHERE team_id=?', e.id).n >= 20) throw new Aviso('El equipo está completo.');
    d.run('INSERT INTO team_members VALUES(?,?,?)', u.id, e.id, Date.now());
    return e;
  });
}
export const renovarCodigo = (d, u) => d.run('UPDATE teams SET code=? WHERE id=?', codigo(), comoCapitan(d, u).id);

// Sale una persona. Si era capitán, sigue la más antigua; sin gente ni historial, el equipo se borra.
export function salir(d, u, quien = u.id) {
  d.tx(() => {
    const e = quien === u.id ? equipoDe(d, u.id) : comoCapitan(d, u);
    if (!e?.miembros.some((m) => m.id === quien)) throw new Aviso('Esa persona no está en el equipo.');
    const queda = e.miembros.filter((m) => m.id !== quien);
    if (!queda.length && d.get("SELECT 1 FROM registrations r JOIN tournaments t ON t.id=r.tournament_id WHERE r.team_id=? AND r.status IN('pendiente','aprobada') AND t.status='publicado'", e.id))
      throw new Aviso('El equipo tiene una inscripción vigente. Dala de baja antes de salir.');
    d.run('DELETE FROM team_members WHERE user_id=?', quien);
    if (!queda.length) {
      d.run('DELETE FROM boats WHERE team_id=?', e.id);
      if (d.get('SELECT 1 FROM registrations WHERE team_id=?', e.id)) d.run('UPDATE teams SET captain_id=NULL WHERE id=?', e.id);
      else d.run('DELETE FROM teams WHERE id=?', e.id);
    } else if (e.captain_id === quien) d.run('UPDATE teams SET captain_id=? WHERE id=?', queda[0].id, e.id);
  });
}
export function guardarBarco(d, u, b) {
  const e = comoCapitan(d, u);
  const mat = texto(b.plate, 'Matrícula', { min: 3, max: 20 }).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (mat.length < 3) throw new Aviso('La matrícula no es válida.');
  const v = [texto(b.name, 'Nombre de la embarcación', { max: 40 }), mat, numero(b.length_m, 'Eslora', { min: 1, max: 60, opcional: true }),
    numero(b.engine_hp, 'Motor', { max: 5000, opcional: true }), numero(b.capacity, 'Capacidad', { min: 1, max: 50, entero: true })];
  if (d.get('SELECT 1 FROM boats WHERE plate=? AND team_id<>?', mat, e.id)) throw new Aviso('Esa matrícula ya está registrada por otro equipo. Si es un error, escribile a la organización.');
  d.run('INSERT INTO boats VALUES(?,?,?,?,?,?) ON CONFLICT(team_id) DO UPDATE SET name=excluded.name,plate=excluded.plate,length_m=excluded.length_m,engine_hp=excluded.engine_hp,capacity=excluded.capacity', e.id, ...v);
}

/* ---------- Inscripciones ---------- */

export function inscribir(d, u, tid, ahora = Date.now()) {
  return d.tx(() => {
    const e = comoCapitan(d, u), t = torneo(d, tid);
    if (!inscripcionAbierta(t, ahora)) throw new Aviso('La inscripción no está abierta.');
    if (!e.barco) throw new Aviso('Primero registrá la embarcación del equipo.');
    const n = e.miembros.length;
    if (n < t.min_crew || n > t.max_crew) throw new Aviso(`Esta competencia admite equipos de ${t.min_crew} a ${t.max_crew} personas y el tuyo tiene ${n}.`);
    if (n > e.barco.capacity) throw new Aviso(`La embarcación admite ${e.barco.capacity} personas y el equipo tiene ${n}.`);
    const vigente = "status IN('pendiente','aprobada','descalificada')";
    if (d.get(`SELECT 1 FROM registrations WHERE tournament_id=? AND team_id=? AND ${vigente}`, tid, e.id)) throw new Aviso('El equipo ya está inscripto.');
    if (d.get(`SELECT 1 FROM registrations WHERE tournament_id=? AND boat_plate=? AND ${vigente}`, tid, e.barco.plate)) throw new Aviso('Esa embarcación ya está inscripta con otro equipo.');
    const id = Number(d.run('INSERT INTO registrations(tournament_id,team_id,team_name,boat_name,boat_plate,created_at) VALUES(?,?,?,?,?,?)', tid, e.id, e.name, e.barco.name, e.barco.plate, ahora).lastInsertRowid);
    for (const m of e.miembros) {
      if (d.get('SELECT 1 FROM registration_members WHERE tournament_id=? AND user_id=?', tid, m.id)) throw new Aviso(`${m.first_name} ${m.last_name} ya figura en otro equipo de esta competencia.`);
      if (d.get('SELECT 1 FROM tournament_fiscals WHERE tournament_id=? AND user_id=?', tid, m.id)) throw new Aviso(`${m.first_name} ${m.last_name} es fiscal de esta competencia.`);
      d.run('INSERT INTO registration_members VALUES(?,?,?)', id, tid, m.id);
    }
    return id;
  });
}
export function darDeBaja(d, u, rid, ahora = Date.now()) {
  d.tx(() => {
    const e = comoCapitan(d, u), r = d.get('SELECT * FROM registrations WHERE id=? AND team_id=?', Number(rid) || 0, e.id);
    if (!r || !['pendiente', 'aprobada'].includes(r.status)) throw new Aviso('Esa inscripción no está vigente.');
    if (ahora >= torneo(d, r.tournament_id).starts_at) throw new Aviso('La competencia ya empezó. Avisale a la organización.');
    d.run("UPDATE registrations SET status='baja' WHERE id=?", r.id);
    d.run('DELETE FROM registration_members WHERE registration_id=?', r.id);
  });
}
const RESOLVER = { aprobar: [['pendiente'], 'aprobada'], rechazar: [['pendiente'], 'rechazada'], descalificar: [['aprobada'], 'descalificada'], rehabilitar: [['descalificada'], 'aprobada'] };
export function resolver(d, rid, accion, motivo) {
  return d.tx(() => {
    const r = d.get('SELECT * FROM registrations WHERE id=?', Number(rid) || 0), p = Object.hasOwn(RESOLVER, accion) ? RESOLVER[accion] : null;
    if (!r) throw new Aviso('No existe esa inscripción.', 404);
    if (!p || !p[0].includes(r.status)) throw new Aviso('La inscripción cambió de estado. Revisala de nuevo.');
    if (torneo(d, r.tournament_id).status !== 'publicado') throw new Aviso('La competencia no está abierta. Para corregirla hay que reabrirla.');
    const m = ['rechazar', 'descalificar'].includes(accion) ? texto(motivo, 'Motivo', { min: 3, max: 300 }) : null;
    const n = r.number ?? (accion === 'aprobar' ? d.get('SELECT COALESCE(MAX(number),0)+1 n FROM registrations WHERE tournament_id=?', r.tournament_id).n : null);
    d.run('UPDATE registrations SET status=?,reason=?,number=? WHERE id=?', p[1], m, n, r.id);
    if (accion === 'rechazar') d.run('DELETE FROM registration_members WHERE registration_id=?', r.id);
    return { ...r, number: n };
  });
}

/* ---------- Capturas ---------- */

export function puedeFiscalizar(d, u, tid) {
  if (!u) return false;
  return esStaff(u) || (u.role === 'fiscal' && !!d.get('SELECT 1 FROM tournament_fiscals WHERE tournament_id=? AND user_id=?', tid, u.id));
}
export function cargar(d, u, tid, b, ahora = Date.now()) {
  if (!puedeFiscalizar(d, u, tid)) throw new Aviso('No estás asignado como fiscal de esta competencia.', 403);
  if (!/^[\w-]{16,64}$/.test(b.uid ?? '')) throw new Aviso('La carga llegó incompleta.');
  return d.tx(() => {
    // Mismo uid = reintento por mala señal: se responde bien sin sumar dos veces.
    const ya = d.get('SELECT * FROM catches WHERE uid=?', b.uid);
    if (ya) { if (ya.fiscal_id !== u.id) throw new Aviso('Identificador en uso.', 409); return ya; }
    const t = torneo(d, tid);
    if (!cargaAbierta(t, ahora)) throw new Aviso(ahora < t.starts_at ? 'La competencia todavía no empezó.' : 'La carga de la competencia está cerrada.');
    const r = d.get("SELECT * FROM registrations WHERE id=? AND tournament_id=? AND status='aprobada'", Number(b.registration_id) || 0, tid);
    if (!r) throw new Aviso('Ese equipo no está habilitado en esta competencia.');
    if (d.get('SELECT 1 FROM registration_members WHERE registration_id=? AND user_id=?', r.id, u.id)) throw new Aviso('No podés cargar piezas de tu propio equipo.', 403);
    const s = d.get('SELECT ts.*,s.name FROM tournament_species ts JOIN species s ON s.id=ts.species_id WHERE ts.tournament_id=? AND ts.species_id=? AND ts.active=1', tid, Number(b.species_id) || 0);
    if (!s) throw new Aviso('Esa especie no suma en esta competencia.');
    const q = numero(b.quantity, 'Cantidad', { min: 1, max: 200, entero: true });
    const cm = numero(b.size_cm, 'Medida', { min: 1, max: 500, opcional: true });
    if (cm != null && q > 1) throw new Aviso('La medida se anota de a una pieza.');
    if (cm != null && s.min_cm && cm < s.min_cm) throw new Aviso(`${s.name}: la medida mínima es ${s.min_cm} cm.`);
    // La hora del teléfono sirve para el desempate si se cargó sin señal, siempre dentro de lo posible.
    const hora = Number.isFinite(b.delivered_at) ? Math.trunc(Math.min(Math.max(b.delivered_at, t.starts_at), ahora)) : ahora;
    const id = d.run('INSERT INTO catches(uid,tournament_id,registration_id,species_id,quantity,size_cm,fiscal_id,delivered_at,created_at) VALUES(?,?,?,?,?,?,?,?,?)', b.uid, tid, r.id, s.species_id, q, cm, u.id, hora, ahora).lastInsertRowid;
    return d.get('SELECT * FROM catches WHERE id=?', id);
  });
}
export function anular(d, u, cid, motivo, ahora = Date.now()) {
  return d.tx(() => {
    const c = d.get('SELECT * FROM catches WHERE id=?', Number(cid) || 0);
    if (!c || !puedeFiscalizar(d, u, c.tournament_id)) throw new Aviso('No existe esa carga.', 404);
    if (u.role === 'fiscal' && c.fiscal_id !== u.id) throw new Aviso('Solo podés anular tus propias cargas. Las demás las corrige la organización.', 403);
    if (c.voided_at) throw new Aviso('Esa carga ya estaba anulada.');
    if (!cargaAbierta(torneo(d, c.tournament_id), ahora)) throw new Aviso('La competencia está cerrada. Para corregirla hay que reabrirla.');
    d.run('UPDATE catches SET voided_at=?,voided_by=?,void_reason=? WHERE id=?', ahora, u.id, texto(motivo, 'Motivo', { min: 3, max: 200 }), c.id);
    return c;
  });
}
export const cargas = (d, tid, { fiscal = null, limite = 500 } = {}) => d.all(`SELECT c.*,r.number,r.team_name,s.name species,ts.points,u.first_name||' '||u.last_name fiscal
  FROM catches c JOIN registrations r ON r.id=c.registration_id JOIN species s ON s.id=c.species_id
  JOIN tournament_species ts ON ts.tournament_id=c.tournament_id AND ts.species_id=c.species_id JOIN users u ON u.id=c.fiscal_id
  WHERE c.tournament_id=? AND (? IS NULL OR c.fiscal_id=?) ORDER BY c.id DESC LIMIT ?`, tid, fiscal, fiscal, limite);

/* ---------- Tablas y rankings ---------- */

const red = (n) => Math.round(n * 100) / 100;
const conPuesto = (f) => f.map((x, i) => ({ ...x, points: red(x.points), pos: i + 1 }));
const VALIDAS = `FROM catches c JOIN registrations r ON r.id=c.registration_id AND r.status='aprobada'
  JOIN tournament_species ts ON ts.tournament_id=c.tournament_id AND ts.species_id=c.species_id
  JOIN tournaments t ON t.id=c.tournament_id JOIN species s ON s.id=c.species_id WHERE c.voided_at IS NULL`;

// En ORDER BY el alias va solo: dentro de una expresión SQLite lo confunde con ts.points.
export const tabla = (d, tid) => conPuesto(d.all(`SELECT r.id,r.team_id,r.number,r.team_name,r.boat_name,
    ROUND(COALESCE(SUM(c.quantity*ts.points),0),2) points, COALESCE(SUM(c.quantity),0) pieces, MAX(c.delivered_at) last
  FROM registrations r LEFT JOIN catches c ON c.registration_id=r.id AND c.voided_at IS NULL
  LEFT JOIN tournament_species ts ON ts.tournament_id=c.tournament_id AND ts.species_id=c.species_id
  WHERE r.tournament_id=? AND r.status='aprobada' GROUP BY r.id
  ORDER BY points DESC,pieces DESC,last IS NULL,last,r.number`, tid));

// Piezas por especie: de una competencia o de todas las finalizadas del año.
export const porEspecie = (d, { tid = null, anio = null }) => d.all(`SELECT s.id,s.name,SUM(c.quantity) pieces,SUM(c.quantity*ts.points) points ${VALIDAS}
  AND ${tid ? 't.id=?' : "t.year=? AND t.status='finalizado'"} GROUP BY s.id ORDER BY pieces DESC,points DESC,s.name`, tid ?? anio);

// Matriz equipo x especie, como { equipo: { especie: piezas } }.
export function porEquipoYEspecie(d, { tid = null, anio = null }) {
  const m = {};
  for (const f of d.all(`SELECT r.team_id,c.species_id,SUM(c.quantity) n ${VALIDAS} AND ${tid ? 't.id=?' : "t.year=? AND t.status='finalizado'"} GROUP BY r.team_id,c.species_id`, tid ?? anio))
    (m[f.team_id] ??= {})[f.species_id] = f.n;
  return m;
}
const ANUAL = `FROM registrations r JOIN tournaments t ON t.id=r.tournament_id AND t.status='finalizado' AND t.year=?
  LEFT JOIN (SELECT c.registration_id,SUM(c.quantity*ts.points) p,SUM(c.quantity) n,MAX(c.delivered_at) u FROM catches c
    JOIN tournament_species ts ON ts.tournament_id=c.tournament_id AND ts.species_id=c.species_id WHERE c.voided_at IS NULL GROUP BY c.registration_id) x ON x.registration_id=r.id`;
const SUMAS = 'COUNT(*) events,ROUND(COALESCE(SUM(x.p),0),2) points,COALESCE(SUM(x.n),0) pieces,MAX(x.u) last';
const ORDEN = 'ORDER BY points DESC,pieces DESC,last IS NULL,last';
export const anualEquipos = (d, anio) => conPuesto(d.all(`SELECT e.id team_id,e.name team_name,${SUMAS} ${ANUAL} JOIN teams e ON e.id=r.team_id WHERE r.status='aprobada' GROUP BY e.id ${ORDEN},e.name`, anio));
export const anualPescadores = (d, anio) => conPuesto(d.all(`SELECT u.first_name||' '||u.last_name name,${SUMAS} ${ANUAL}
  JOIN registration_members m ON m.registration_id=r.id JOIN users u ON u.id=m.user_id WHERE r.status='aprobada' GROUP BY u.id ${ORDEN},u.last_name`, anio));
export const anios = (d) => d.all("SELECT DISTINCT year FROM tournaments WHERE status='finalizado' ORDER BY year DESC").map((x) => x.year);

/* ---------- Sponsors ---------- */
// Sin competencia devuelve los generales, que se ven en todo el sitio.
export const sponsors = (d, tid = null) => d.all('SELECT * FROM sponsors WHERE tournament_id IS ? ORDER BY id', tid);
