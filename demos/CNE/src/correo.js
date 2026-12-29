import nodemailer from 'nodemailer';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function crearCorreo(cfg) {
  if (cfg.smtp) {
    const tr = nodemailer.createTransport({ host: cfg.smtp.host, port: cfg.smtp.port, secure: cfg.smtp.port === 465, requireTLS: cfg.smtp.port !== 465, auth: cfg.smtp.user ? { user: cfg.smtp.user, pass: cfg.smtp.pass } : undefined });
    return (to, subject, text) => tr.sendMail({ from: cfg.from, to, subject, text });
  }
  const dir = join(cfg.dataDir, 'correos');
  let n = 0;
  return async (to, subject, text) => {
    mkdirSync(dir, { recursive: true });
    const f = join(dir, `${Date.now()}-${++n}.txt`);
    writeFileSync(f, `Para: ${to}\nAsunto: ${subject}\n\n${text}\n`);
    if (!cfg.silencio) console.log(`Correo sin enviar (falta configurar SMTP), guardado en ${f}`);
  };
}
