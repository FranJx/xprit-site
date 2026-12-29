import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readdirSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crearApp } from '../src/app.js';
import { crearUsuario } from '../src/auth.js';
import * as R from '../src/reglas.js';
import { aLocal } from '../src/util.js';

const dir = mkdtempSync(join(tmpdir(), 'torneo-')), CL = 'clave-de-prueba';
let srv, base, d, ctx, n = 0;
before(async () => {
  const x = crearApp({ dataDir: dir, baseUrl: 'http://sitio.test', silencio: true }); ctx = x.ctx; d = ctx.d;
  await new Promise((r) => { srv = x.app.listen(0, '127.0.0.1', r); }); base = `http://127.0.0.1:${srv.address().port}`;
});
after(() => { srv.close(); srv.closeAllConnections(); ctx.cerrar(); rmSync(dir, { recursive: true, force: true }); });

const datos = (o = {}) => { n++; return { email: `p${n}@x.com`, dni: String(30000000 + n), first_name: `N${n}`, last_name: 'Prueba', birth_date: '1990-02-03', password: CL, password2: CL, acepto: '1', ...o }; };
function cliente() {
  let ck = '';
  const ir = async (m, p, b, h = {}) => {
    const js = b && h['content-type'];
    const r = await fetch(base + p, { method: m, redirect: 'manual', headers: { ...(ck && { cookie: ck }), ...h }, body: b && (js ? b : new URLSearchParams(b)) });
    const s = r.headers.getSetCookie()[0]; if (s) ck = s.split(';')[0];
    return { st: r.status, a: r.headers.get('location'), h: r.headers, t: await r.text() };
  };
  return { get: (p, h) => ir('GET', p, null, h), post: (p, b = {}, h) => ir('POST', p, b, h), json: (p, b) => ir('POST', p, JSON.stringify(b), { 'content-type': 'application/json' }) };
}
async function como(role, o) { const b = datos(o), u = await crearUsuario(d, b, { role, verificado: true }), c = cliente(); assert.equal((await c.post('/ingresar', b)).st, 303); return Object.assign(c, { u }); }
const ultimoCorreo = () => { const c = join(dir, 'correos'); return readFileSync(join(c, readdirSync(c).sort((a, b) => a.split('-')[1].slice(0, -4) - b.split('-')[1].slice(0, -4)).at(-1)), 'utf8'); };

test('registro, confirmación de correo y duplicados', async () => {
  const c = cliente(), b = datos({ dni: '31.111.222' });
  assert.equal((await c.post('/registro', b)).a, '/verificar');
  assert.equal((await c.get('/equipo')).a, '/verificar');
  assert.equal((await c.post('/equipo', { name: 'Colados' })).st, 403);
  const enlace = /sitio\.test(\/verificar\/\S+)/.exec(ultimoCorreo())[1];
  await c.get(enlace); assert.equal((await c.get('/equipo')).a, '/verificar');
  assert.equal((await c.post(enlace)).a, '/panel'); assert.equal((await c.get('/equipo')).st, 200);
  assert.equal((await c.post(enlace)).st, 400);
  assert.match((await cliente().post('/registro', datos({ dni: '31111222' }))).t, /Ya existe una cuenta/);
  assert.match((await cliente().post('/registro', datos({ email: b.email.toUpperCase() }))).t, /Ya existe una cuenta/);
  for (const [o, re] of [[{ dni: '12' }, /DNI tiene/], [{ birth_date: '2020-02-31' }, /nacimiento/], [{ password2: 'otra' }, /no coinciden/], [{ password: 'corta', password2: 'corta' }, /10 caracteres/], [{ acepto: '' }, /aceptar/], [{ email: 'nada' }, /correo no/]])
    assert.match((await cliente().post('/registro', datos(o))).t, re);
  assert.ok(!d.get('SELECT password_hash h FROM users WHERE email=?', b.email).h.includes(CL));
});

test('ingreso: errores, redirección segura, tope de intentos y otro sitio', async () => {
  const b = datos(); await crearUsuario(d, b, { verificado: true });
  assert.equal((await cliente().post('/ingresar', { ...b, a: '//malo.com' })).a, '/panel');
  assert.equal((await cliente().post('/ingresar', { ...b, a: '/equipo?codigo=A' })).a, '/equipo?codigo=A');
  assert.equal((await cliente().post('/ingresar', b, { origin: 'https://malo.com' })).st, 403);
  assert.equal((await cliente().post('/ingresar', b, { 'sec-fetch-site': 'cross-site' })).st, 403);
  let r; for (let i = 0; i < 8; i++) r = await cliente().post('/ingresar', { ...b, password: 'mala' });
  assert.equal(r.st, 429);
});

test('recuperar contraseña cierra sesiones y el enlace sirve una vez', async () => {
  const c = await como('pescador'); await cliente().post('/recuperar', { email: c.u.email }); await new Promise((r) => setTimeout(r, 50));
  const e = /sitio\.test(\/clave\/\S+)/.exec(ultimoCorreo())[1], x = { password: 'otra-clave-larga', password2: 'otra-clave-larga' };
  assert.equal((await cliente().post(e, x)).st, 200); assert.equal((await cliente().post(e, x)).st, 400);
  assert.match((await c.get('/equipo')).a, /^\/ingresar/);
});

test('permisos por rol', async () => {
  const p = await como('pescador'), f = await como('fiscal'), a = await como('admin'), s = await como('superadmin');
  for (const r of ['/admin', '/admin/usuarios', '/admin/especies', '/admin/muestras', '/admin/mensajes']) { assert.equal((await p.get(r)).st, 403); assert.equal((await f.get(r)).st, 403); assert.equal((await a.get(r)).st, 200, r); assert.equal((await cliente().get(r)).st, 303); }
  for (const r of ['/admin/sitio', '/admin/registro']) { assert.equal((await a.get(r)).st, 403); assert.equal((await s.get(r)).st, 200); }
  assert.equal((await a.post(`/admin/usuarios/${p.u.id}/rol`, { role: 'superadmin' })).st, 403);
  assert.equal((await a.post(`/admin/usuarios/${s.u.id}/activo`)).st, 403);
  assert.equal((await s.post(`/admin/usuarios/${s.u.id}/rol`, { role: 'pescador' })).st, 403);
  assert.equal((await a.post('/admin/sitio/copia')).st, 403);
  await s.post(`/admin/usuarios/${a.u.id}/activo`); assert.equal((await a.get('/admin')).st, 303);
  const copia = await s.post('/admin/sitio/copia'); assert.match(copia.t.slice(0, 15), /SQLite format/);
  await s.post('/admin/sitio/mantenimiento'); assert.equal((await cliente().get('/')).st, 503); assert.equal((await s.get('/')).st, 200); assert.equal((await cliente().get('/ingresar')).st, 200);
  await s.post('/admin/sitio/mantenimiento'); assert.equal((await cliente().get('/')).st, 200);
});

test('circuito completo por la web, con tabla en vivo', async () => {
  const a = await como('admin'), f = await como('fiscal'), c = await como('pescador', { first_name: '<b>Eva' }), c2 = await como('pescador');
  const m = aLocal(Date.now() + 3 * 864e5).slice(0, 10);
  const alta = await a.post('/admin/torneos', { name: 'Copa Web', place: 'Río', date: m, from: '08:00', to: '14:00', enroll_date: m, enroll_time: '07:00', min_crew: 2, max_crew: 4, grace_min: 30, live_public: '1' });
  const id = +alta.a.split('/').pop(), t = () => R.torneo(d, id);
  assert.equal((await cliente().get(`/torneos/${t().slug}`)).st, 404);
  await a.post(`/admin/torneos/${id}/estado`, { paso: 'publicar' }); await a.post(`/admin/torneos/${id}/fiscales`, { fiscal: f.u.id });
  await c.post('/equipo', { name: 'Los Web' }); await c2.post('/equipo/unirme', { code: R.equipoDe(d, c.u.id).code });
  await c.post('/equipo/barco', { name: 'Rayo', plate: 'web-001', capacity: 4 }); await c.post('/equipo/inscribir', { id });
  const r = d.get('SELECT * FROM registrations WHERE tournament_id=?', id); assert.equal(r.status, 'pendiente');
  assert.match((await a.get(`/admin/torneos/${id}`)).t, /&lt;b&gt;Eva/);
  await a.post(`/admin/inscripciones/${r.id}`, { accion: 'aprobar' });
  const s = d.get("SELECT id FROM species WHERE name='Boga'").id, b = { uid: 'web'.repeat(8), registration_id: r.id, species_id: s, quantity: 3 };
  assert.match((await f.json(`/fiscal/${id}/capturas`, b)).t, /todavía no empezó/);
  d.run('UPDATE tournaments SET starts_at=?,ends_at=?,closes_at=?,enroll_until=? WHERE id=?', Date.now() - 1e6, Date.now() + 1e7, Date.now() + 2e7, Date.now() - 1e6, id);
  const url = `/torneos/${t().slug}`, corte = new AbortController(), vivo = await fetch(`${base}${url}/vivo`, { signal: corte.signal }), lee = vivo.body.getReader();
  await lee.read();
  assert.equal((await c.json(`/fiscal/${id}/capturas`, b)).st, 403); assert.equal((await f.json(`/fiscal/${id}/capturas`, b)).st, 200); assert.equal((await f.json(`/fiscal/${id}/capturas`, b)).st, 200);
  assert.match(new TextDecoder().decode((await lee.read()).value), /cambio/); corte.abort();
  assert.match((await cliente().get(`${url}/tabla`)).t, /class="n pts">120</);
  const pub = (await cliente().get(url)).t; assert.ok(!pub.includes(c.u.dni) && !pub.includes(c.u.email));
  for (const p of ['', '/puntos', '/fiscales', '/cargas', '/datos']) assert.equal((await a.get(`/admin/torneos/${id}${p}`)).st, 200, p);
  for (const p of [`/fiscal/${id}`, '/fiscal']) assert.equal((await f.get(p)).st, 200);
  await a.post(`/admin/torneos/${id}/estado`, { paso: 'finalizar' });
  assert.match((await cliente().get('/rankings')).t, /Los Web/); assert.match((await a.get(`/admin/torneos/${id}/resultados.csv`)).t, /"Los Web";"Rayo";3;3;120/);
  for (const p of ['/', '/torneos', '/reglamento', '/privacidad', '/registro', '/ingresar', '/recuperar']) assert.equal((await cliente().get(p)).st, 200, p);
});

test('fotos y contacto', async () => {
  const a = await como('admin'), jpg = Buffer.concat([Buffer.from([255, 216, 255, 224]), Buffer.alloc(50)]);
  assert.equal((await a.post('/admin/muestras?caption=x', Buffer.from('<svg/>'), { 'content-type': 'image/jpeg' })).st, 400);
  assert.equal((await a.post('/admin/muestras?caption=Dorado', jpg, { 'content-type': 'image/jpeg' })).st, 200);
  const g = d.get('SELECT * FROM gallery'); assert.ok(existsSync(join(dir, 'fotos', g.file)));
  await a.post(`/admin/muestras/${g.id}/borrar`); assert.ok(!existsSync(join(dir, 'fotos', g.file)));
  assert.match((await cliente().post('/contacto', { name: 'Ana', email: 'ana@x.com', body: '<script>hola</script>' })).t, /Recibimos/);
  assert.match((await a.get('/admin/mensajes')).t, /&lt;script&gt;hola/);
});

test('sponsors: generales en todo el sitio y propios en cada competencia', async () => {
  const a = await como('admin'), p = await como('pescador'), H = 3600e3, jpg = Buffer.concat([Buffer.from([255, 216, 255, 224]), Buffer.alloc(50)]), img = { 'content-type': 'image/jpeg' };
  const alta = (n) => { const i = Date.now() + 900 * 24 * H; return Number(d.run("INSERT INTO tournaments(slug,name,place,year,starts_at,ends_at,closes_at,enroll_until,status) VALUES(?,?,'Costa',2029,?,?,?,?,'publicado')", n, n, i, i + H, i + H, i).lastInsertRowid); };
  const uno = alta('con-sponsor'), dos = alta('sin-sponsor'), r = `/admin/torneos/${uno}/sponsors`, ok = `${r}?w=400&h=600`;
  assert.equal((await p.get(r)).st, 403); assert.equal((await p.post(`${ok}&name=X`, jpg, img)).st, 403);
  assert.equal((await a.post(`${ok}&name=X&url=${encodeURIComponent('javascript:alert(1)')}`, jpg, img)).st, 400);
  assert.equal((await a.post(`${ok}&name=X`, Buffer.from('<svg/>'), img)).st, 400);
  assert.equal((await a.post(`${r}?name=X`, jpg, img)).st, 400);
  assert.equal((await a.post(`${ok}&name=${encodeURIComponent('Náutica <b>Sur</b>')}&url=instagram.com/sur`, jpg, img)).st, 200);
  const pub = (await cliente().get('/torneos/con-sponsor')).t;
  assert.match(pub, /href="https:\/\/instagram\.com\/sur"/); assert.match(pub, /Náutica &lt;b&gt;Sur/);
  assert.doesNotMatch((await cliente().get('/torneos/sin-sponsor')).t, /class="sponsors"/);
  assert.equal((await a.get(`/admin/torneos/${dos}/sponsors`)).st, 200);
  assert.doesNotMatch((await cliente().get('/')).t, /class="sponsors"/);
  assert.equal((await p.get('/admin/sponsors')).st, 403); assert.equal((await p.post('/admin/sponsors?name=G&w=9&h=9', jpg, img)).st, 403);
  assert.equal((await a.post('/admin/sponsors?name=Generalote&w=400&h=300', jpg, img)).st, 200); assert.match((await a.get('/admin/sponsors')).t, /Generalote/);
  for (const x of ['/', '/torneos', '/reglamento', '/torneos/sin-sponsor']) { const h = (await cliente().get(x)).t; assert.match(h, /Generalote/, x); assert.doesNotMatch(h, /instagram\.com\/sur/, x); }
  assert.match((await cliente().get('/torneos/con-sponsor')).t, /Sponsors de la competencia[\s\S]*Sur[\s\S]*Generalote/);
  const g = d.get('SELECT * FROM sponsors WHERE tournament_id IS NULL'); assert.equal((await a.post(`/admin/sponsors/${g.id}/borrar`)).a, '/admin/sponsors');
  const s = d.get('SELECT * FROM sponsors'); await a.post(`/admin/sponsors/${s.id}/borrar`);
  assert.ok(!existsSync(join(dir, 'fotos', s.file))); assert.doesNotMatch((await cliente().get('/torneos/con-sponsor')).t, /class="sponsors"/);
});
