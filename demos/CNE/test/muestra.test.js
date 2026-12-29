import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const correr = (env) => spawn(process.execPath, ['src/inicio.js'], { env: { ...process.env, ...env } });
test('la demo publicada exige clave propia y no recibe datos personales', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'torneo-')), env = { PORT: '3461', DATA_DIR: dir, BASE_URL: 'https://www.sitio.test/demos/CNE', DEMO_CLAVE: 'corta' };
  assert.equal(await new Promise((r) => correr(env).on('exit', r)), 1);
  const p = correr({ ...env, DEMO_CLAVE: 'otra-clave-larga' }), u = 'http://127.0.0.1:3461/demos/CNE';
  t.after(async () => { const fin = new Promise((r) => p.on('exit', r)); p.kill(); await fin; rmSync(dir, { recursive: true, force: true }); });
  await new Promise((r) => p.stdout.once('data', r));
  const ir = (x, b) => fetch(u + x, { redirect: 'manual', ...(b && { method: 'POST', body: new URLSearchParams(b) }) });
  let r = await ir('/registro'); assert.match(await r.text(), /demostración/); assert.match(r.headers.get('x-robots-tag'), /noindex/);
  for (const x of ['/registro', '/recuperar', '/contacto', '/Registro/']) assert.equal((await ir(x, { email: 'a@x.com' })).status, 403, x);
  const entra = async (password) => (await ir('/ingresar', { email: 'super@example.com', password })).status;
  assert.equal(await entra('otra-clave-larga'), 303); assert.notEqual(await entra('pesca-demo-2026'), 303);
  r = await (await ir('/torneos/torneo-provincial-de-pesca-embarcada-' + new Date(Date.now() - 2 * 864e5 - 3 * 3600e3).getUTCFullYear())).text();
  assert.equal(r.match(/<td class="pos">/g).length, 50);
});
