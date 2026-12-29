import { resolve } from 'node:path';
import { crearApp } from './app.js';

const e = process.env, port = Number(e.PORT) || 3000;
const cfg = {
  dataDir: resolve(e.DATA_DIR || './data'), baseUrl: (e.BASE_URL || `http://localhost:${port}`).replace(/\/$/, ''),
  trustProxy: Number(e.TRUST_PROXY) || 0, from: e.MAIL_FROM || 'Torneo Provincial de Pesca <no-responder@localhost>',
  smtp: e.SMTP_HOST ? { host: e.SMTP_HOST, port: Number(e.SMTP_PORT) || 587, user: e.SMTP_USER, pass: e.SMTP_PASS } : null,
};
if (e.NODE_ENV === 'production' && !cfg.smtp) { console.error('Falta configurar SMTP_HOST: sin correo nadie puede confirmar su cuenta.'); process.exit(1); }
const { app, ctx } = crearApp(cfg);
const srv = app.listen(port, e.HOST || '127.0.0.1', (err) => {
  if (err) { console.error(err.message); process.exit(1); }
  console.log(`Torneo de pesca en ${cfg.baseUrl}`);
  if (!ctx.d.get("SELECT 1 FROM users WHERE role='superadmin'")) console.log('Todavía no hay superadmin. Crealo con: npm run superadmin');
});
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { srv.close(); srv.closeAllConnections(); ctx.cerrar(); process.exit(0); });
