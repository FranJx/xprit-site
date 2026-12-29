import express from 'express';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { abrir } from './db.js';
import { crearCorreo } from './correo.js';
import { huella, limitador } from './auth.js';
import { finalizarVencidos } from './reglas.js';
import { Aviso, html } from './util.js';
import { pagina } from './vistas/base.js';
import publicas from './rutas/publicas.js';
import cuentas from './rutas/cuentas.js';
import equipo from './rutas/equipo.js';
import fiscal from './rutas/fiscal.js';
import admin from './rutas/admin.js';

const RAIZ = resolve(import.meta.dirname, '..');

export function crearApp(cfg) {
  mkdirSync(join(cfg.dataDir, 'fotos'), { recursive: true });
  const sitioUrl = new URL(cfg.baseUrl), base = sitioUrl.pathname.replace(/\/$/, ''); // '' en la raíz, '/demos/CNE' dentro de otro sitio
  const d = abrir(join(cfg.dataDir, 'torneo.db'));
  const oyentes = new Map(); // competencia -> respuestas SSE abiertas
  const ctx = {
    d, cfg, base, limite: limitador(), correo: crearCorreo(cfg), oyentes, segura: cfg.baseUrl.startsWith('https:'),
    avisar(tid) { for (const r of oyentes.get(Number(tid)) ?? []) r.write('data: cambio\n\n'); },
    revisarCierres() { for (const id of finalizarVencidos(d)) ctx.avisar(id); },
  };
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', cfg.trustProxy ?? 0);
  app.use((req, res, next) => {
    res.set({
      'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
      'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin',
    });
    if (ctx.segura) res.set('Strict-Transport-Security', 'max-age=31536000');
    next();
  });
  // Las rutas y plantillas se escriben como si el sitio estuviera en la raíz; la carpeta se agrega acá, al salir.
  if (base) app.use((req, res, next) => {
    const enviar = res.send, ubicar = res.location;
    res.send = function (c) {
      if (typeof c === 'string' && /html/.test(res.get('Content-Type') ?? '')) c = c.replace(/\b(href|action|src|data-ruta|data-vivo)="\/(?!\/)/g, `$1="${base}/`).replace('--foto:url(/', `--foto:url(${base}/`);
      return enviar.call(this, c);
    };
    res.location = function (u) { return ubicar.call(this, /^\/(?!\/)/.test(u) ? base + u : u); };
    next();
  });
  app.use('/fuente', express.static(join(RAIZ, 'node_modules/@fontsource-variable/archivo'), { maxAge: '30d' }));
  app.use('/fotos', express.static(join(cfg.dataDir, 'fotos'), { maxAge: '30d', immutable: true }));
  app.use(express.static(join(RAIZ, 'public'), { maxAge: 0, redirect: false }));

  // Un formulario de otro sitio no puede actuar con la sesión de nadie.
  app.use((req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const sitio = req.get('sec-fetch-site'), origen = req.get('origin');
    const ok = sitio ? sitio === 'same-origin' || sitio === 'none' : !origen || origen === sitioUrl.origin || URL.parse(origen)?.host === req.get('host');
    next(ok ? undefined : new Aviso('El pedido llegó desde otro sitio.', 403));
  });
  app.use(express.urlencoded({ extended: false, limit: '200kb' }), express.json({ limit: '20kb' }));

  app.use((req, res, next) => {
    ctx.revisarCierres();
    req.body ??= {};
    const c = /(?:^|;\s*)sesion=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1];
    if (c) {
      req.sesion = huella(c);
      const s = d.get('SELECT u.*,s.flash FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? AND u.active=1', req.sesion, Date.now());
      if (s) {
        const { flash, password_hash, ...u } = s;
        req.u = u;
        if (flash && req.method === 'GET' && req.accepts('html') && !req.get('x-parcial')) {
          req.flash = JSON.parse(flash);
          d.run('UPDATE sessions SET flash=NULL WHERE token_hash=?', req.sesion);
        }
      }
    }
    req.aj = d.ajustes();
    res.set('Cache-Control', 'no-store');
    res.pagina = (titulo, cuerpo, op) => res.type('html').send(String(pagina(req, titulo, cuerpo, op)));
    res.volver = (a, msg, tipo = 'ok') => {
      if (msg && req.u) d.run('UPDATE sessions SET flash=? WHERE token_hash=?', JSON.stringify({ msg, tipo }), req.sesion);
      res.redirect(303, a);
    };
    if (req.aj.maintenance === '1' && req.u?.role !== 'superadmin' && !['/ingresar', '/salir'].includes(req.path))
      return res.status(503).pagina('Mantenimiento', html`<section class="angosto"><h1>Estamos en mantenimiento</h1><p>El sitio vuelve en un rato. Los datos de la competencia están guardados.</p></section>`);
    next();
  });

  // Muestra pública: se recorre entera, pero no recibe datos de personas reales ni aparece en buscadores.
  if (cfg.muestra) app.use((req, res, next) => {
    res.set('X-Robots-Tag', 'noindex, nofollow');
    if (!/^\/(registro|recuperar|contacto)\/?$/i.test(req.path)) return next();
    res.status(req.method === 'GET' ? 200 : 403).pagina('Demostración', html`<section class="angosto"><h1>Esto es una demostración</h1><p>Los equipos, las personas y los resultados son inventados. Por eso acá no se crean cuentas ni se reciben mensajes.</p><p><a class="boton" href="/torneos">Ver las competencias</a></p></section>`);
  });

  publicas(app, ctx); cuentas(app, ctx); equipo(app, ctx); fiscal(app, ctx); admin(app, ctx);

  app.use((req, res, next) => next(new Aviso('No encontramos esa página.', 404)));
  app.use((e, req, res, next) => {
    if (res.headersSent) return next(e);
    const esperado = e instanceof Aviso, st = e.status >= 400 && e.status < 500 ? e.status : 500;
    if (st === 500) console.error(e);
    const msg = esperado ? e.message : st < 500 ? 'No pudimos leer lo que se envió.' : 'Algo falló de nuestro lado. Probá de nuevo en un momento.';
    if (req.is('json') || req.is('image/*') || req.get('x-parcial')) return res.status(st).json({ error: msg });
    if (!res.pagina) return res.status(st).type('text').send(msg);
    if (req.method === 'POST' && req.u && esperado && ![403, 404].includes(st)) {
      const r = URL.parse(req.get('referer') ?? '');
      if (r && [req.get('host'), sitioUrl.host].includes(r.host) && r.pathname.startsWith(`${base}/`)) return res.volver(r.pathname.slice(base.length) + r.search, msg, 'mal');
    }
    res.status(st).pagina(st === 404 ? 'No encontrada' : 'Aviso', html`<section class="angosto"><h1>${msg}</h1><p><a class="boton" href="/">Ir al inicio</a></p></section>`);
  });

  const reloj = setInterval(() => {
    try { ctx.revisarCierres(); } catch (e) { console.error(e); }
    for (const s of oyentes.values()) for (const r of s) r.write(': sigo\n\n');
  }, 20e3);
  reloj.unref();
  ctx.cerrar = () => { clearInterval(reloj); for (const s of oyentes.values()) for (const r of s) r.end(); d.raw.close(); };
  if (!base) return { app, ctx };
  const fuera = express();
  fuera.disable('x-powered-by');
  fuera.set('trust proxy', cfg.trustProxy ?? 0);
  fuera.use(base, app);
  fuera.get('/', (req, res) => res.redirect(`${base}/`));
  return { app: fuera, ctx };
}

// Exige sesión y rol. El rol se lee de la base en cada pedido.
export const exigir = (...roles) => (req, res, next) => {
  if (!req.u) {
    if (req.method !== 'GET' || req.get('x-parcial')) throw new Aviso('La sesión venció. Volvé a ingresar.', 401);
    return res.redirect(303, `/ingresar?a=${encodeURIComponent(req.url)}`);
  }
  if (!req.u.verified_at) return req.method === 'GET' ? res.redirect(303, '/verificar') : next(new Aviso('Primero confirmá tu correo.', 403));
  if (roles.length && !roles.includes(req.u.role)) throw new Aviso('Tu cuenta no tiene acceso a esta parte.', 403);
  next();
};
