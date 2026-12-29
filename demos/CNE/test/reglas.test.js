import test from 'node:test';
import assert from 'node:assert/strict';
import { abrir } from '../src/db.js';
import * as R from '../src/reglas.js';
import { aLocal, numero, html } from '../src/util.js';

const H = 3600e3, INI = Date.parse('2030-03-10T08:00:00-03:00');
function armar() {
  const d = abrir(':memory:'); let n = 0;
  const u = (role = 'pescador') => { n++; const id = Number(d.run('INSERT INTO users(email,dni,first_name,last_name,birth_date,password_hash,role,verified_at,created_at) VALUES(?,?,?,?,?,?,?,1,1)', `u${n}@x.com`, String(20000000 + n), `N${n}`, `A${n}`, '1990-01-01', 'x', role).lastInsertRowid); return d.get('SELECT * FROM users WHERE id=?', id); };
  const torneo = (ini = INI, o = {}) => { const [date, from] = aLocal(ini).split('T'); const id = R.guardarTorneo(d, { name: 'Copa', place: 'Río', date, from, to: aLocal(ini + 6 * H).slice(11), enroll_date: aLocal(ini - 24 * H).slice(0, 10), enroll_time: '20:00', min_crew: 2, max_crew: 3, grace_min: 30, live_public: 1, ...o }); R.cambiarEstado(d, id, 'publicar', ini - 100 * H); return id; };
  const equipo = (nombre, gente = 2) => { const c = u(); R.crearEquipo(d, c, nombre); const g = [c]; for (let i = 1; i < gente; i++) { const x = u(); R.unirse(d, x, R.equipoDe(d, c.id).code); g.push(x); } R.guardarBarco(d, c, { name: `B ${nombre}`, plate: `MAT ${n}`, capacity: 4 }); return g; };
  const anotar = (c, t) => { const r = R.inscribir(d, c, t, INI - 48 * H); R.resolver(d, r, 'aprobar'); return r; };
  const esp = (nombre) => d.get('SELECT id FROM species WHERE name=?', nombre).id;
  let k = 0; const pieza = (f, t, r, s, q, en, extra = {}) => R.cargar(d, f, t, { uid: `prueba-${String(++k).padStart(12, '0')}`, registration_id: r, species_id: esp(s), quantity: q, ...extra }, en);
  return { d, u, torneo, equipo, anotar, esp, pieza };
}
const falla = (fn, re) => assert.throws(fn, (e) => e.constructor.name === 'Aviso' && re.test(e.message));

test('puntaje, desempate, anulación y cierre automático', () => {
  const { d, u, torneo, equipo, anotar, pieza } = armar(), f = u('fiscal'), t = torneo();
  R.asignarFiscales(d, t, [f.id]);
  const [a] = equipo('Alfa'), [b] = equipo('Beta'), [c] = equipo('Gama');
  const ra = anotar(a, t), rb = anotar(b, t), rc = anotar(c, t);
  falla(() => pieza(f, t, ra, 'Boga', 1, INI - 1), /no empezó/);
  pieza(f, t, ra, 'Pacú', 1, INI + H);            // 80 en 1 pieza
  pieza(f, t, rb, 'Boga', 2, INI + 2 * H);        // 80 en 2 piezas
  pieza(f, t, rc, 'Boga', 2, INI + 3 * H);        // igual, pero después
  assert.deepEqual(R.tabla(d, t).map((x) => [x.team_name, x.points]), [['Beta', 80], ['Gama', 80], ['Alfa', 80]]);
  const mal = pieza(f, t, ra, 'Dorado', 3, INI + 3 * H);
  assert.equal(R.tabla(d, t)[0].team_name, 'Alfa');
  R.anular(d, f, mal.id, 'Era otro equipo', INI + 3 * H);
  assert.equal(R.tabla(d, t)[2].team_name, 'Alfa');
  falla(() => R.anular(d, f, mal.id, 'otra vez', INI + 3 * H), /ya estaba/);
  pieza(f, t, ra, 'Boga', 1, INI + 6 * H + 20 * 60e3); // dentro de la tolerancia
  falla(() => pieza(f, t, ra, 'Boga', 1, INI + 6 * H + 31 * 60e3), /cerrada/);
  assert.equal(R.anualEquipos(d, 2030).length, 0);
  assert.deepEqual(R.finalizarVencidos(d, INI + 7 * H), [t]);
  assert.equal(R.anualEquipos(d, 2030)[0].points, 120);
  assert.equal(R.anualPescadores(d, 2030).length, 6);
  assert.equal(R.porEspecie(d, { anio: 2030 })[0].name, 'Boga');
  assert.equal(R.porEspecie(d, { anio: 2030 })[0].pieces, 5);
  R.cambiarEstado(d, t, 'reabrir', INI + 8 * H);
  assert.equal(R.anualEquipos(d, 2030).length, 0);
  pieza(f, t, rb, 'Boga', 1, INI + 9 * H);
  assert.deepEqual(R.finalizarVencidos(d, INI + 10 * H + 1), [t]);
});

test('reintento no duplica y la carga controla fiscal, medida y equipo', () => {
  const { d, u, torneo, equipo, anotar, esp, pieza } = armar(), f = u('fiscal'), otro = u('fiscal'), t = torneo(), [a, a2] = equipo('Alfa'), ra = anotar(a, t);
  R.asignarFiscales(d, t, [f.id]);
  const b = { uid: 'x'.repeat(20), registration_id: ra, species_id: esp('Boga'), quantity: 1 };
  assert.equal(R.cargar(d, f, t, b, INI + H).id, R.cargar(d, f, t, b, INI + H).id);
  assert.equal(R.tabla(d, t)[0].pieces, 1);
  for (const q of [0, -1, 1.5, 201, 'x']) falla(() => pieza(f, t, ra, 'Boga', q, INI + H), /Cantidad/);
  falla(() => pieza(f, t, ra, 'Dorado', 1, INI + H, { size_cm: '50' }), /mínima/);
  falla(() => pieza(otro, t, ra, 'Boga', 1, INI + H), /asignado/);
  falla(() => pieza(a, t, ra, 'Boga', 1, INI + H), /asignado/);
  d.run("UPDATE users SET role='admin' WHERE id=?", a2.id);
  falla(() => pieza({ ...a2, role: 'admin' }, t, ra, 'Boga', 1, INI + H), /propio equipo/);
  falla(() => pieza(f, t + 99, ra, 'Boga', 1, INI + H), /asignado/);
  const c = pieza(f, t, ra, 'Boga', 1, INI + 2 * H, { delivered_at: INI + 9 * H });
  assert.equal(c.delivered_at, INI + 2 * H);
  R.resolver(d, ra, 'descalificar', 'Motor no declarado');
  assert.equal(R.tabla(d, t).length, 0); assert.equal(R.porEspecie(d, { tid: t }).length, 0);
});

test('nadie ni ninguna lancha se repite en una competencia', () => {
  const { d, u, torneo, equipo } = armar(), t = torneo(), en = INI - 48 * H, [a, a2] = equipo('Alfa'), [b] = equipo('Beta', 1);
  falla(() => R.inscribir(d, a2, t, en), /capitanea/);
  falla(() => R.inscribir(d, b, t, en), /de 2 a 3/);
  const r = R.inscribir(d, a, t, en);
  falla(() => R.inscribir(d, a, t, en), /ya está inscripto/);
  R.salir(d, a2); R.unirse(d, a2, R.equipoDe(d, b.id).code);
  falla(() => R.inscribir(d, b, t, en), /ya figura/);
  assert.equal(d.get('SELECT COUNT(*) n FROM registrations').n, 1);
  falla(() => R.guardarBarco(d, b, { name: 'X', plate: R.equipoDe(d, a.id).barco.plate, capacity: 3 }), /ya está registrada/);
  falla(() => R.salir(d, a), /inscripción vigente/);
  R.darDeBaja(d, a, r, en); R.inscribir(d, b, t, en);
  falla(() => R.inscribir(d, b, t, INI), /no está abierta/);
  const f = u('fiscal'); d.run('INSERT INTO registration_members VALUES(1,?,?)', t, f.id);
  falla(() => R.asignarFiscales(d, t, [f.id]), /no puede ser fiscal/);
});

test('puntajes por competencia y planilla', () => {
  const { d, u, torneo, equipo, anotar, esp, pieza } = armar(), t = torneo(), f = u('admin'), r = anotar(equipo('Alfa')[0], t);
  pieza(f, t, r, 'Boga', 2, INI + H);
  assert.equal(R.importarEspecies(d, 'Especie\tPuntos\tMínimo\r\nboga\t1.250\t\r\nÑandú de río\t12,5\t30'), 2);
  assert.equal(d.get('SELECT points FROM species WHERE id=?', esp('Boga')).points, 1250);
  assert.equal(d.get('SELECT min_cm FROM species WHERE id=?', esp('Boga')).min_cm, 35);
  assert.equal(R.tabla(d, t)[0].points, 80);
  falla(() => R.importarEspecies(d, 'Dorado;5\nPacú;mucho'), /Fila 2.*No se importó/);
  assert.equal(d.get('SELECT points FROM species WHERE id=?', esp('Dorado')).points, 100);
  const filas = {}; for (const s of d.all('SELECT * FROM species')) Object.assign(filas, { [`on_${s.id}`]: '1', [`pts_${s.id}`]: '7,5' });
  R.guardarPuntajes(d, t, filas); assert.equal(R.tabla(d, t)[0].points, 15);
  delete filas[`on_${esp('Boga')}`]; falla(() => R.guardarPuntajes(d, t, filas), /ya tiene piezas/);
  assert.equal(numero('12.5', 'x'), 12.5);
  assert.equal(String(html`<b title="${'"><script>'}">${['<i>', html`<u></u>`]}</b>`), '<b title="&quot;&gt;&lt;script&gt;">&lt;i&gt;<u></u></b>');
});

test('tabla privada solo se ve al finalizar', () => {
  const { d, torneo } = armar(), id = torneo(INI, { live_public: '' }), t = R.torneo(d, id);
  assert.equal(R.puedeVerTabla(t, null, INI + H), false); assert.equal(R.puedeVerTabla(t, { role: 'admin' }, INI + H), true); assert.equal(R.puedeVerTabla(t, null, INI + 9 * H), true);
});
