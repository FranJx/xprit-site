import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crearApp } from '../src/app.js';
import { crearUsuario } from '../src/auth.js';

test('dentro de una carpeta de otro sitio, nada apunta afuera de ella', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'torneo-')), B = '/demos/CNE', cl = 'clave-de-prueba';
  const { app, ctx } = crearApp({ dataDir: dir, baseUrl: `https://www.sitio.test${B}`, silencio: true });
  const srv = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); }), host = `http://127.0.0.1:${srv.address().port}`;
  t.after(() => { srv.close(); srv.closeAllConnections(); ctx.cerrar(); rmSync(dir, { recursive: true, force: true }); });
  const d = ctx.d, i = Date.now(), H = 3600e3;
  const b = { email: 'a@x.com', dni: '30111222', first_name: 'Ana', last_name: 'Paz', birth_date: '1990-02-03', password: cl, password2: cl, acepto: '1' };
  await crearUsuario(d, b, { role: 'superadmin', verificado: true });
  d.run("INSERT INTO tournaments(slug,name,place,year,starts_at,ends_at,closes_at,enroll_until,status) VALUES('copa','Copa','Costa',2029,?,?,?,?,'publicado')", i - H, i + H, i + H, i - H);
  d.run("INSERT INTO sponsors(name,file,width,height,created_at) VALUES('S','nada.png',9,9,1)");

  const ir = (p, o) => fetch(host + p, { redirect: 'manual', ...o });
  // Next.js quita la barra final: si acá se agregara, los dos quedarían redirigiéndose sin fin.
  assert.equal((await ir(B)).status, 200);
  let r = await ir(`${B}/admin/usuarios?q=ana`);
  assert.equal(r.headers.get('location'), `${B}/ingresar?a=${encodeURIComponent('/admin/usuarios?q=ana')}`);
  r = await ir(`${B}/ingresar`, { method: 'POST', body: new URLSearchParams({ ...b, a: '/admin/usuarios?q=ana' }) });
  assert.equal(r.headers.get('location'), `${B}/admin/usuarios?q=ana`);
  const ck = r.headers.getSetCookie()[0]; assert.match(ck, /Path=\/demos\/CNE;/); assert.match(ck, /Secure/);
  const headers = { cookie: ck.split(';')[0] };

  // Recorre todo el sitio siguiendo sus propios enlaces, estilos, imágenes y scripts.
  const vistos = new Set(), cola = [B, `${B}/`];
  while (cola.length) {
    const p = cola.pop(); if (vistos.has(p)) continue; vistos.add(p);
    const x = await ir(p, { headers }), tipo = x.headers.get('content-type') ?? '';
    assert.ok(x.status < 400 || p.includes('/fotos/nada.png'), `${x.status} ${p}`);
    if (x.headers.get('location')) { assert.ok(x.headers.get('location').startsWith(B), p); cola.push(x.headers.get('location')); await x.arrayBuffer(); continue; }
    if (!tipo.includes('html') && !tipo.includes('css')) { await x.arrayBuffer(); continue; }
    const s = await x.text();
    for (const [, u] of s.matchAll(tipo.includes('css') ? /url\(["']?([^"')]+)/g : /(?:href|src|action|data-ruta|data-vivo)="([^"#]+)/g)) {
      if (/^(https?|mailto|tel|data):/.test(u)) continue;
      const a = new URL(u.replaceAll('&amp;', '&'), host + p);
      assert.ok(a.pathname === B || a.pathname.startsWith(`${B}/`), `${p} apunta a ${u}`);
      if (!/action="[^"]*$/.test(s.slice(0, s.indexOf(u))) && !/copia|respaldo|\.db/.test(u)) cola.push(a.pathname + a.search);
    }
  }
  assert.ok(vistos.size > 25, `solo ${vistos.size} direcciones`);
  r = await ir(`${B}/admin/especies`, { method: 'POST', headers: { ...headers, referer: `https://www.sitio.test${B}/admin/especies`, 'sec-fetch-site': 'same-origin' }, body: new URLSearchParams({ name: '', points: 'x' }) });
  assert.equal(r.headers.get('location'), `${B}/admin/especies`);
  assert.equal((await ir('/torneos')).status, 404);
});
