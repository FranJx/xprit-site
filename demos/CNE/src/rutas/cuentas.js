import { html, Aviso, texto } from '../util.js';
import { crearUsuario, coincide, abrirSesion, emitirToken, mirarToken, validarEmail, validarClave, cifrar, huella } from '../auth.js';
import { exigir } from '../app.js';
import { campo, alerta } from '../vistas/base.js';

export default (app, ctx) => {
  const { d, limite, cfg } = ctx;
  const mandarVerificacion = (u, nombre) => ctx.correo(u.email, `Confirmá tu correo - ${nombre}`,
    `Hola, ${u.first_name}.\n\nPara activar tu cuenta entrá a este enlace (vale 48 horas):\n${cfg.baseUrl}/verificar/${emitirToken(d, u.id, 'verificar')}\n\nSi no creaste una cuenta, ignorá este mensaje.`);
  const intentar = (p) => p.catch((e) => { console.error('No se pudo enviar el correo:', e.message); return false; }).then((r) => r !== false);
  const destino = (a) => (typeof a === 'string' && /^\/(?![\/\\])[^\\\r\n\t]*$/.test(a) ? a : '/panel');

  const verRegistro = (res, b = {}, error) => res.pagina('Crear cuenta', html`<section class="angosto"><h1>Creá tu cuenta de pescador</h1>
    <p>Cada persona usa la suya. Después armás un equipo o te sumás a uno con su código.</p>${alerta(error)}
    <form method="post" action="/registro" class="form">
      <div class="dos">${campo('Nombre', 'first_name', { v: b.first_name, req: 1, auto: 'given-name' })}${campo('Apellido', 'last_name', { v: b.last_name, req: 1, auto: 'family-name' })}</div>
      <div class="dos">${campo('DNI', 'dni', { v: b.dni, req: 1, modo: 'numeric', ayuda: 'Solo lo ve la organización. Evita cuentas repetidas.' })}${campo('Fecha de nacimiento', 'birth_date', { v: b.birth_date, tipo: 'date', req: 1, auto: 'bday' })}</div>
      <div class="dos">${campo('Correo', 'email', { v: b.email, tipo: 'email', req: 1, auto: 'email', ayuda: 'Te mandamos un enlace para confirmarlo.' })}${campo('Teléfono (opcional)', 'phone', { v: b.phone, tipo: 'tel', auto: 'tel' })}</div>
      <div class="dos">${campo('Contraseña', 'password', { tipo: 'password', req: 1, auto: 'new-password', ayuda: 'Al menos 10 caracteres.' })}${campo('Repetir contraseña', 'password2', { tipo: 'password', req: 1, auto: 'new-password' })}</div>
      <label class="tilde"><input type="checkbox" name="acepto" value="1" required ${b.acepto ? 'checked' : ''}> <span>Leí el <a href="/reglamento">reglamento</a> y el <a href="/privacidad">uso de mis datos</a>, y los acepto.</span></label>
      <button class="boton">Crear cuenta</button></form><p>¿Ya tenés cuenta? <a href="/ingresar">Ingresá</a></p></section>`);
  app.get('/registro', (req, res) => (req.u ? res.redirect('/panel') : verRegistro(res)));
  app.post('/registro', async (req, res) => {
    try {
      limite(`reg:${req.ip}`, 20, 60);
      if (!req.body.acepto) throw new Aviso('Para crear la cuenta hay que aceptar el reglamento.');
      const u = await crearUsuario(d, req.body);
      const ok = await intentar(mandarVerificacion(u, req.aj.site_name));
      abrirSesion(d, res, u.id, ctx);
      res.redirect(303, ok ? '/verificar' : '/verificar?fallo=1');
    } catch (e) { if (!(e instanceof Aviso)) throw e; res.status(e.status); verRegistro(res, req.body, e.message); }
  });

  const verIngreso = (res, b = {}, error) => res.pagina('Ingresar', html`<section class="angosto chico"><h1>Ingresá a tu cuenta</h1>${alerta(error)}
    <form method="post" action="/ingresar" class="form"><input type="hidden" name="a" value="${b.a ?? ''}">
      ${campo('Correo', 'email', { v: b.email, tipo: 'email', req: 1, auto: 'username' })}${campo('Contraseña', 'password', { tipo: 'password', req: 1, auto: 'current-password' })}
      <button class="boton">Ingresar</button></form><p><a href="/recuperar">Olvidé mi contraseña</a> · <a href="/registro">Crear cuenta</a></p></section>`);
  app.get('/ingresar', (req, res) => (req.u ? res.redirect('/panel') : verIngreso(res, { a: req.query.a })));
  app.post('/ingresar', async (req, res) => {
    try {
      const email = String(req.body.email ?? '').trim().toLowerCase().slice(0, 200);
      limite(`ing:${req.ip}`, 60, 15); limite(`ing:${req.ip}:${email}`, 8, 15);
      const u = d.get('SELECT * FROM users WHERE email=?', email);
      if (!(await coincide(req.body.password, u?.password_hash)) || !u) throw new Aviso('El correo o la contraseña no coinciden.');
      if (!u.active) throw new Aviso('Esta cuenta está suspendida. Escribile a la organización.');
      abrirSesion(d, res, u.id, ctx);
      res.redirect(303, destino(req.body.a));
    } catch (e) { if (!(e instanceof Aviso)) throw e; res.status(e.status); verIngreso(res, req.body, e.message); }
  });
  app.post('/salir', (req, res) => { if (req.sesion) d.run('DELETE FROM sessions WHERE token_hash=?', req.sesion); res.clearCookie('sesion', { path: ctx.base || '/' }); res.redirect(303, '/'); });

  /* Confirmación de correo */
  const sinVerificar = (req, res, next) => (!req.u ? res.redirect(303, '/ingresar') : req.u.verified_at ? res.redirect(303, '/panel') : next());
  app.get('/verificar', sinVerificar, (req, res) => res.pagina('Confirmá tu correo', html`<section class="angosto"><h1>Confirmá tu correo</h1>
    ${req.query.fallo ? alerta('Tu cuenta se creó, pero no pudimos enviar el correo. Pedí que te lo mandemos otra vez.') : ''}
    <p>El enlace va a <strong>${req.u.email}</strong> y vale 48 horas. Fijate también en correo no deseado.</p>
    <form method="post" action="/verificar/reenviar"><button class="boton">Mandar otra vez</button></form>
    <h2>¿El correo está mal escrito?</h2><form method="post" action="/verificar/correo" class="form">${campo('Correo correcto', 'email', { tipo: 'email', req: 1 })}<button class="boton sec">Corregir y enviar</button></form></section>`));
  app.post('/verificar/reenviar', sinVerificar, async (req, res) => {
    limite(`ver:${req.u.id}`, 5, 60);
    const ok = await intentar(mandarVerificacion(req.u, req.aj.site_name));
    res.volver('/verificar', ok ? 'Listo, te mandamos un enlace nuevo.' : 'No pudimos enviar el correo. Probá más tarde.', ok ? 'ok' : 'mal');
  });
  app.post('/verificar/correo', sinVerificar, async (req, res) => {
    limite(`ver:${req.u.id}`, 5, 60);
    const email = validarEmail(req.body.email);
    if (d.get('SELECT 1 FROM users WHERE email=? AND id<>?', email, req.u.id)) throw new Aviso('Ese correo ya está en uso.');
    d.run('UPDATE users SET email=? WHERE id=?', email, req.u.id);
    const ok = await intentar(mandarVerificacion({ ...req.u, email }, req.aj.site_name));
    res.volver('/verificar', ok ? 'Correo corregido. Te mandamos el enlace.' : 'Correo corregido, pero no pudimos enviar el enlace.', ok ? 'ok' : 'mal');
  });
  // Los lectores de correo abren enlaces solos: el GET muestra el botón y recién el POST confirma.
  app.get('/verificar/:t', (req, res) => {
    const u = mirarToken(d, req.params.t, 'verificar');
    if (!u) throw new Aviso('El enlace venció o ya se usó. Ingresá y pedí uno nuevo.');
    res.pagina('Confirmar correo', html`<section class="angosto"><h1>Hola, ${u.first_name}</h1><p>Confirmá que ${u.email} es tu correo.</p><form method="post"><button class="boton">Confirmar mi correo</button></form></section>`);
  });
  app.post('/verificar/:t', (req, res) => {
    const u = mirarToken(d, req.params.t, 'verificar');
    if (!u) throw new Aviso('El enlace venció o ya se usó.');
    d.run('UPDATE users SET verified_at=? WHERE id=?', Date.now(), u.id);
    d.run('DELETE FROM email_tokens WHERE token_hash=?', huella(req.params.t));
    if (req.u?.id === u.id) return res.volver('/panel', 'Correo confirmado. Ya podés armar tu equipo.');
    res.pagina('Correo confirmado', html`<section class="angosto"><h1>Correo confirmado</h1><p><a class="boton" href="/ingresar">Ingresar</a></p></section>`);
  });

  /* Recuperar contraseña */
  app.get('/recuperar', (req, res) => res.pagina('Recuperar contraseña', html`<section class="angosto chico"><h1>Recuperá tu contraseña</h1><form method="post" class="form">${campo('Correo', 'email', { tipo: 'email', req: 1, auto: 'email' })}<button class="boton">Mandar enlace</button></form></section>`));
  app.post('/recuperar', (req, res) => {
    limite(`rec:${req.ip}`, 10, 60);
    const u = d.get('SELECT * FROM users WHERE email=? AND active=1', String(req.body.email ?? '').trim().toLowerCase());
    // Sin esperar el envío: el tiempo de respuesta no delata si la cuenta existe.
    if (u) intentar(ctx.correo(u.email, `Nueva contraseña - ${req.aj.site_name}`, `Hola, ${u.first_name}.\n\nElegí una contraseña nueva en este enlace (vale 1 hora):\n${cfg.baseUrl}/clave/${emitirToken(d, u.id, 'clave')}\n\nSi no lo pediste, ignorá este mensaje.`));
    res.pagina('Revisá tu correo', html`<section class="angosto chico"><h1>Revisá tu correo</h1><p>Si hay una cuenta con esa dirección, te llega un enlace que vale 1 hora.</p></section>`);
  });
  const verClave = (res, error) => res.pagina('Nueva contraseña', html`<section class="angosto chico"><h1>Elegí una contraseña nueva</h1>${alerta(error)}<form method="post" class="form">${campo('Contraseña nueva', 'password', { tipo: 'password', req: 1, auto: 'new-password', ayuda: 'Al menos 10 caracteres.' })}${campo('Repetir contraseña', 'password2', { tipo: 'password', req: 1, auto: 'new-password' })}<button class="boton">Guardar</button></form></section>`);
  const conToken = (req) => mirarToken(d, req.params.t, 'clave') ?? (() => { throw new Aviso('El enlace venció o ya se usó. Pedí uno nuevo.'); })();
  app.get('/clave/:t', (req, res) => { conToken(req); verClave(res); });
  app.post('/clave/:t', async (req, res) => {
    conToken(req);
    let h;
    try { h = await cifrar(validarClave(req.body.password, req.body.password2)); } catch (e) { if (!(e instanceof Aviso)) throw e; res.status(400); return verClave(res, e.message); }
    const u = conToken(req);
    d.tx(() => {
      d.run('UPDATE users SET password_hash=?,verified_at=COALESCE(verified_at,?) WHERE id=?', h, Date.now(), u.id);
      d.run("DELETE FROM email_tokens WHERE user_id=?", u.id); d.run('DELETE FROM sessions WHERE user_id=?', u.id);
    });
    res.pagina('Contraseña cambiada', html`<section class="angosto chico"><h1>Contraseña cambiada</h1><p>Cerramos las sesiones abiertas. <a class="boton" href="/ingresar">Ingresar</a></p></section>`);
  });

  /* Mi cuenta */
  app.get('/cuenta', exigir(), (req, res) => res.pagina('Mi cuenta', html`<section class="angosto"><h1>Mi cuenta</h1>
    <dl class="datos"><div><dt>Nombre</dt><dd>${req.u.first_name} ${req.u.last_name}</dd></div><div><dt>DNI</dt><dd>${req.u.dni}</dd></div><div><dt>Nacimiento</dt><dd>${req.u.birth_date.split('-').reverse().join('/')}</dd></div><div><dt>Correo</dt><dd>${req.u.email}</dd></div></dl>
    <p class="nota">Si hay un dato personal mal, lo corrige la organización.</p>
    <form method="post" action="/cuenta/telefono" class="form">${campo('Teléfono', 'phone', { v: req.u.phone, tipo: 'tel' })}<button class="boton sec">Guardar teléfono</button></form>
    <h2>Cambiar contraseña</h2><form method="post" action="/cuenta/clave" class="form">${campo('Contraseña actual', 'actual', { tipo: 'password', req: 1, auto: 'current-password' })}<div class="dos">${campo('Nueva', 'password', { tipo: 'password', req: 1, auto: 'new-password', ayuda: 'Al menos 10 caracteres.' })}${campo('Repetir nueva', 'password2', { tipo: 'password', req: 1, auto: 'new-password' })}</div><button class="boton">Cambiar contraseña</button></form></section>`));
  app.post('/cuenta/telefono', exigir(), (req, res) => { d.run('UPDATE users SET phone=? WHERE id=?', texto(req.body.phone, 'Teléfono', { min: 0, max: 30 }) || null, req.u.id); res.volver('/cuenta', 'Teléfono guardado.'); });
  app.post('/cuenta/clave', exigir(), async (req, res) => {
    limite(`cla:${req.u.id}`, 8, 15);
    if (!(await coincide(req.body.actual, d.get('SELECT password_hash h FROM users WHERE id=?', req.u.id).h))) throw new Aviso('La contraseña actual no coincide.');
    d.run('UPDATE users SET password_hash=? WHERE id=?', await cifrar(validarClave(req.body.password, req.body.password2)), req.u.id);
    d.run('DELETE FROM sessions WHERE user_id=? AND token_hash<>?', req.u.id, req.sesion);
    res.volver('/cuenta', 'Contraseña cambiada. Cerramos tus otras sesiones.');
  });
  app.get('/panel', exigir(), (req, res) => res.redirect(303, { pescador: '/equipo', fiscal: '/fiscal' }[req.u.role] ?? '/admin'));
};
