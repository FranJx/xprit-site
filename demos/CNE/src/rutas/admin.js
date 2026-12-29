import express from 'express';
import { writeFileSync, unlinkSync, rmSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { html, Aviso, texto, num, plural, edad, aLocal, fechaCorta, fechaHora, hora } from '../util.js';
import * as R from '../reglas.js';
import { validarDatos, validarEmail } from '../auth.js';
import { exigir } from '../app.js';
import { campo, etiqueta, cuando } from '../vistas/base.js';
import { ESTADOS } from './equipo.js';

const ROLES = { pescador: 'Pescador', fiscal: 'Fiscal', admin: 'Administrador', superadmin: 'Superadmin' };

export default (app, ctx) => {
  const { d, cfg } = ctx;
  const staff = exigir('admin', 'superadmin'), sup = exigir('superadmin');
  const ver = (req, res, titulo, cuerpo, op) => {
    const n = d.get('SELECT COUNT(*) n FROM messages WHERE done=0').n;
    const l = [['/admin', 'Competencias'], ['/admin/especies', 'Especies'], ['/admin/usuarios', 'Usuarios'], ['/admin/mensajes', n ? `Mensajes (${n})` : 'Mensajes'], ['/admin/muestras', 'Muestras'], ['/admin/sponsors', 'Sponsors'], ...(req.u.role === 'superadmin' ? [['/admin/sitio', 'Sitio'], ['/admin/registro', 'Actividad']] : [])];
    res.pagina(titulo, html`<nav class="solapas admin" aria-label="Administración">${l.map(([h, t]) => html`<a href="${h}" ${(req.path === h || (h === '/admin' && req.path.startsWith('/admin/torneos'))) && html`aria-current="page"`}>${t}</a>`)}</nav><section class="ancho">${cuerpo}</section>`, op);
  };
  const boton = (accion, t, { clase = 'sec', conf, campos = {} } = {}) => html`<form method="post" action="${accion}" ${conf && html`data-confirma="${conf}"`}>${Object.entries(campos).map(([k, v]) => html`<input type="hidden" name="${k}" value="${v}">`)}<button class="boton mini ${clase}">${t}</button></form>`;
  const aud = (req, a, det) => d.auditar(req.u, a, det);

  // Guarda una imagen mirando el contenido, no lo que declara el navegador.
  const imagen = express.raw({ type: 'image/*', limit: '6mb' });
  const guardarImagen = (b) => {
    const ext = !Buffer.isBuffer(b) ? null : b.subarray(0, 3).equals(Buffer.from([255, 216, 255])) ? 'jpg' : b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ? 'png' : b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' ? 'webp' : null;
    if (!ext) throw new Aviso('El archivo tiene que ser una imagen JPG, PNG o WebP.');
    const file = `${randomUUID()}.${ext}`;
    writeFileSync(join(cfg.dataDir, 'fotos', file), b);
    return file;
  };

  /* ---------- Competencias ---------- */
  app.get('/admin', staff, (req, res) => {
    const l = d.all("SELECT t.*,(SELECT COUNT(*) FROM registrations r WHERE r.tournament_id=t.id AND r.status='pendiente') pend FROM tournaments t ORDER BY starts_at DESC");
    ver(req, res, 'Administración', html`<div class="linea"><h1>Competencias</h1><a class="boton" href="/admin/torneos/nuevo">Nueva competencia</a></div>
      ${l.length ? html`<ul class="lista">${l.map((t) => html`<li><a href="/admin/torneos/${t.id}"><time>${fechaCorta(t.starts_at)}</time><span><strong>${t.name}</strong><small>${t.place}${t.pend > 0 && `. ${plural(t.pend, 'inscripción por revisar', 'inscripciones por revisar')}`}</small></span>${etiqueta(t)}</a></li>`)}</ul>` : html`<p class="vacio">Creá la primera competencia: definís el día, la franja horaria y los puntos.</p>`}`);
  });
  const formTorneo = (t = {}) => {
    const p = (ms) => (ms ? aLocal(ms).split('T') : ['', '']), [f, de] = p(t.starts_at), [, a] = p(t.ends_at), [fi, hi] = p(t.enroll_until);
    return html`${campo('Nombre', 'name', { v: t.name, req: 1 })}${campo('Lugar', 'place', { v: t.place, req: 1 })}
      <div class="tres">${campo('Día', 'date', { v: f, tipo: 'date', req: 1 })}${campo('Desde', 'from', { v: de, tipo: 'time', req: 1 })}${campo('Hasta', 'to', { v: a, tipo: 'time', req: 1 })}</div>
      <div class="dos">${campo('Cierre de inscripción', 'enroll_date', { v: fi, tipo: 'date', req: 1 })}${campo('Hora de ese cierre', 'enroll_time', { v: hi || '20:00', tipo: 'time', req: 1 })}</div>
      <div class="tres">${campo('Mínimo por equipo', 'min_crew', { v: t.min_crew ?? 2, req: 1, tipo: 'number', min: 1, max: 20 })}${campo('Máximo por equipo', 'max_crew', { v: t.max_crew ?? 4, req: 1, tipo: 'number', min: 1, max: 20 })}${campo('Minutos extra de carga', 'grace_min', { v: t.grace_min ?? 30, req: 1, tipo: 'number', min: 0, max: 720 })}</div>
      <p class="nota">Los minutos extra son para que el fiscal termine de cargar lo que llegó a horario. Después, la competencia se cierra sola y pasa al ranking.</p>
      <div class="campo"><label for="c-desc">Descripción</label><textarea id="c-desc" name="description" rows="4">${t.description}</textarea></div>
      <label class="tilde"><input type="checkbox" name="live_public" value="1" ${(t.live_public ?? 1) ? html`checked` : ''}> <span>Mostrar la tabla en vivo a todo el público</span></label>`;
  };
  app.get('/admin/torneos/nuevo', staff, (req, res) => ver(req, res, 'Nueva competencia', html`<h1>Nueva competencia</h1><form method="post" action="/admin/torneos" class="form medio">${formTorneo()}<button class="boton">Crear borrador</button></form>`));
  app.post('/admin/torneos', staff, (req, res) => { const id = R.guardarTorneo(d, req.body); aud(req, 'Competencia creada', req.body.name); res.volver(`/admin/torneos/${id}`, 'Borrador creado. Revisá puntos y fiscales, y publicalo.'); });

  const pestanas = (t, req) => html`<div class="linea"><h1>${t.name}</h1>${etiqueta(t)}</div><p>${cuando(t)}. ${t.place}</p><nav class="solapas" aria-label="Competencia">${[['', 'Inscripciones'], ['/puntos', 'Puntos'], ['/fiscales', 'Fiscales'], ['/cargas', 'Cargas'], ['/sponsors', 'Sponsors'], ['/datos', 'Datos']].map(([h, n]) => html`<a href="/admin/torneos/${t.id}${h}" ${req.path === `/admin/torneos/${t.id}${h}` && html`aria-current="page"`}>${n}</a>`)}<a href="/torneos/${t.slug}">Ver página</a></nav>`;
  app.get('/admin/torneos/:id', staff, (req, res) => {
    const t = R.torneo(d, req.params.id), b = `/admin/torneos/${t.id}/estado`;
    const l = d.all("SELECT * FROM registrations WHERE tournament_id=? ORDER BY CASE status WHEN 'pendiente' THEN 0 WHEN 'aprobada' THEN 1 ELSE 2 END,number,id", t.id);
    const est = (p, n, o) => boton(b, n, { ...o, campos: { paso: p } });
    ver(req, res, t.name, html`${pestanas(t, req)}<div class="acciones">${{
      borrador: [est('publicar', 'Publicar y abrir inscripción', { clase: '' }), est('cancelar', 'Cancelar competencia', { conf: '¿Cancelar esta competencia?' })],
      publicado: [Date.now() >= t.starts_at && est('finalizar', 'Finalizar ahora', { clase: '', conf: 'Se cierra la carga y los puntos pasan al ranking. ¿Finalizar?' }), html`<a class="boton mini sec" href="/fiscal/${t.id}">Cargar piezas</a>`, !l.length && est('despublicar', 'Volver a borrador'), est('cancelar', 'Cancelar competencia', { conf: '¿Cancelar esta competencia? No va a sumar al ranking.' })],
      finalizado: [est('reabrir', 'Reabrir por 2 horas para corregir', { conf: 'Sale del ranking hasta que vuelva a cerrarse. ¿Reabrir?' }), html`<a class="boton mini sec" href="/admin/torneos/${t.id}/resultados.csv">Descargar resultados</a>`],
      cancelado: [] }[t.status]}</div>
      <h2>Inscripciones</h2>${l.length ? html`<ul class="fichas">${l.map((r) => {
        const g = d.all('SELECT u.* FROM registration_members m JOIN users u ON u.id=m.user_id WHERE m.registration_id=?', r.id), a = `/admin/inscripciones/${r.id}`;
        const conMotivo = (acc, n) => html`<form method="post" action="${a}" class="motivo"><input type="hidden" name="accion" value="${acc}"><input name="reason" placeholder="Motivo" aria-label="Motivo" required minlength="3"><button class="boton mini sec">${n}</button></form>`;
        return html`<li><div><h3>${r.number && `Nº ${r.number} `}${r.team_name}</h3><span class="etiqueta ${r.status}">${ESTADOS[r.status]}</span><p>${r.boat_name}, matrícula ${r.boat_plate}</p>${r.reason && html`<p>Motivo: ${r.reason}</p>`}<ul>${g.map((m) => html`<li>${m.first_name} ${m.last_name}, DNI ${m.dni}, ${edad(m.birth_date, t.starts_at)} años${edad(m.birth_date, t.starts_at) < 18 && html` <strong class="menor">Menor de edad</strong>`}</li>`)}</ul></div>
        ${t.status === 'publicado' && html`<div class="acciones">${{ pendiente: [boton(a, 'Aprobar', { clase: '', campos: { accion: 'aprobar' } }), conMotivo('rechazar', 'Rechazar')], aprobada: conMotivo('descalificar', 'Descalificar'), descalificada: boton(a, 'Rehabilitar', { campos: { accion: 'rehabilitar' } }) }[r.status]}</div>`}</li>`; })}</ul>` : html`<p class="vacio">Todavía no se inscribió ningún equipo.</p>`}`);
  });
  app.post('/admin/torneos/:id/estado', staff, (req, res) => {
    const t = R.cambiarEstado(d, +req.params.id, req.body.paso);
    aud(req, `Competencia: ${req.body.paso}`, t.name); ctx.avisar(t.id);
    res.volver(`/admin/torneos/${t.id}`, { publicar: 'Publicada. La inscripción está abierta.', finalizar: 'Finalizada. Los puntos ya están en el ranking.', reabrir: 'Reabierta. Se vuelve a cerrar sola.', cancelar: 'Competencia cancelada.', despublicar: 'Volvió a borrador.' }[req.body.paso]);
  });
  app.post('/admin/inscripciones/:id', staff, (req, res) => {
    const acc = req.body.accion, r = R.resolver(d, req.params.id, acc, req.body.reason), t = R.torneo(d, r.tournament_id);
    aud(req, `Inscripción: ${acc}`, `${r.team_name} en ${t.name}${req.body.reason ? `. ${req.body.reason}` : ''}`); ctx.avisar(t.id);
    const cap = d.get('SELECT u.email,u.first_name FROM teams e JOIN users u ON u.id=e.captain_id WHERE e.id=?', r.team_id);
    const que = { aprobar: `quedó habilitado con el número ${r.number}`, rechazar: `no fue aceptado. Motivo: ${req.body.reason}`, descalificar: `fue descalificado. Motivo: ${req.body.reason}`, rehabilitar: 'fue rehabilitado' }[acc];
    if (cap) ctx.correo(cap.email, `${r.team_name} en ${t.name}`, `Hola, ${cap.first_name}.\n\nTu equipo ${r.team_name} ${que}.\n\n${t.name}: ${cuando(t)}, ${t.place}.\n${cfg.baseUrl}/torneos/${t.slug}`).catch((e) => console.error('Aviso de inscripción sin enviar:', e.message));
    res.volver(`/admin/torneos/${t.id}`, `${r.team_name}: ${{ aprobar: 'aprobado', rechazar: 'rechazado', descalificar: 'descalificado', rehabilitar: 'rehabilitado' }[acc]}.`);
  });
  app.get('/admin/torneos/:id/datos', staff, (req, res) => {
    const t = R.torneo(d, req.params.id), ed = ['borrador', 'publicado'].includes(t.status);
    ver(req, res, t.name, html`${pestanas(t, req)}${!ed && html`<p class="alerta">Para modificarla, primero hay que reabrirla.</p>`}<form method="post" class="form medio"><fieldset class="limpio" ${!ed && html`disabled`}>${formTorneo(t)}<button class="boton">Guardar</button></fieldset></form>`);
  });
  app.post('/admin/torneos/:id/datos', staff, (req, res) => { R.guardarTorneo(d, req.body, +req.params.id); aud(req, 'Competencia modificada', req.body.name); ctx.avisar(req.params.id); res.volver(`/admin/torneos/${+req.params.id}/datos`, 'Cambios guardados.'); });
  app.get('/admin/torneos/:id/puntos', staff, (req, res) => {
    const t = R.torneo(d, req.params.id), ed = ['borrador', 'publicado'].includes(t.status);
    const l = d.all('SELECT s.id,s.name,s.points dp,s.min_cm dm,ts.points,ts.min_cm,ts.active FROM species s LEFT JOIN tournament_species ts ON ts.species_id=s.id AND ts.tournament_id=? WHERE s.active=1 OR ts.species_id IS NOT NULL ORDER BY s.name', t.id);
    ver(req, res, t.name, html`${pestanas(t, req)}<p class="nota">Valen solo para esta competencia. Si ya hay piezas cargadas, la tabla se recalcula con los valores nuevos.</p><form method="post" class="form"><fieldset class="limpio" ${!ed && html`disabled`}><div class="scroll"><table class="edita"><thead><tr><th>Suma</th><th>Especie</th><th>Puntos</th><th>Mínimo (cm)</th><th class="n">Por defecto</th></tr></thead><tbody>${l.map((s) => html`<tr><td><input type="checkbox" name="on_${s.id}" value="1" aria-label="${s.name} suma puntos" ${s.active ? html`checked` : ''}></td><td><strong>${s.name}</strong></td><td><input name="pts_${s.id}" value="${num(s.points ?? s.dp)}" inputmode="decimal" aria-label="Puntos de ${s.name}"></td><td><input name="cm_${s.id}" value="${(s.active == null ? s.dm : s.min_cm) ?? ''}" inputmode="decimal" aria-label="Medida mínima de ${s.name}"></td><td class="n">${num(s.dp)}</td></tr>`)}</tbody></table></div><button class="boton">Guardar puntos</button></fieldset></form>`);
  });
  app.post('/admin/torneos/:id/puntos', staff, (req, res) => { const id = +req.params.id; R.guardarPuntajes(d, id, req.body); aud(req, 'Puntos modificados', R.torneo(d, id).name); ctx.avisar(id); res.volver(`/admin/torneos/${id}/puntos`, 'Puntos guardados.'); });
  app.get('/admin/torneos/:id/fiscales', staff, (req, res) => {
    const t = R.torneo(d, req.params.id), l = d.all("SELECT u.*,f.user_id asignado FROM users u LEFT JOIN tournament_fiscals f ON f.user_id=u.id AND f.tournament_id=? WHERE u.role='fiscal' AND u.active=1 ORDER BY last_name", t.id);
    ver(req, res, t.name, html`${pestanas(t, req)}${l.length ? html`<form method="post" class="form medio">${l.map((u) => html`<label class="tilde"><input type="checkbox" name="fiscal" value="${u.id}" ${u.asignado && html`checked`}> <span>${u.first_name} ${u.last_name}</span></label>`)}<button class="boton">Guardar fiscales</button></form>` : html`<p class="vacio">No hay cuentas de fiscal. La persona crea su cuenta y desde <a href="/admin/usuarios">Usuarios</a> le cambiás el rol.</p>`}`);
  });
  app.post('/admin/torneos/:id/fiscales', staff, (req, res) => { const id = +req.params.id; R.asignarFiscales(d, id, [].concat(req.body.fiscal ?? [])); aud(req, 'Fiscales asignados', R.torneo(d, id).name); res.volver(`/admin/torneos/${id}/fiscales`, 'Fiscales guardados.'); });
  app.get('/admin/torneos/:id/cargas', staff, (req, res) => {
    const t = R.torneo(d, req.params.id), l = R.cargas(d, t.id, { limite: 2000 }), ab = R.cargaAbierta(t);
    ver(req, res, t.name, html`${pestanas(t, req)}${l.length ? html`<ul class="cargas">${l.map((c) => html`<li class="${c.voided_at ? 'anulada' : ''}"><span><strong>Nº ${c.number} ${c.team_name}</strong><small>${c.quantity} × ${c.species}${c.size_cm && ` de ${num(c.size_cm)} cm`}, ${hora(c.delivered_at)}, cargó ${c.fiscal}${c.voided_at && `. Anulada: ${c.void_reason}`}</small></span><b>${c.voided_at ? 0 : `+${num(c.quantity * c.points)}`}</b>${ab && !c.voided_at && html`<form method="post" action="/fiscal/anular/${c.id}" class="motivo"><input name="reason" placeholder="Motivo" aria-label="Motivo" required minlength="3"><button class="boton mini sec">Anular</button></form>`}</li>`)}</ul>` : html`<p class="vacio">No hay piezas cargadas.</p>`}`);
  });
  /* Sponsors: generales (sin competencia) o de una competencia */
  const verSponsors = (l, ruta, vacio) => html`<form id="subir" class="form medio" data-ruta="${ruta}" data-alfa="1"><div class="campo"><label for="foto">Flyer o logo</label><input id="foto" type="file" accept="image/jpeg,image/png,image/webp" required></div>${campo('Nombre del sponsor', 'name', { req: 1 })}${campo('Enlace', 'url', { ayuda: 'Opcional: su página, Instagram o WhatsApp. Sin enlace, al tocarlo se abre la imagen completa.' })}<button class="boton">Agregar sponsor</button><p id="subir-estado" role="status"></p></form>
    ${l.length ? html`<div class="fotos enteras">${l.map((x) => html`<figure><img src="/fotos/${x.file}" alt="${x.name}" loading="lazy"><figcaption><span><strong>${x.name}</strong>${x.url && html`<small>${x.url}</small>`}</span>${boton(`/admin/sponsors/${x.id}/borrar`, 'Quitar', { conf: `¿Quitar a ${x.name}? La imagen se borra.` })}</figcaption></figure>`)}</div>` : html`<p class="vacio">${vacio}</p>`}`;
  app.get('/admin/sponsors', staff, (req, res) => ver(req, res, 'Sponsors', html`<h1>Sponsors generales</h1><p>Se ven al pie de todo el sitio público, también en cada competencia. Los que acompañan una sola fecha se cargan dentro de esa competencia, en su pestaña Sponsors.</p>${verSponsors(R.sponsors(d), '/admin/sponsors', 'Todavía no hay sponsors generales.')}`, { js: '/muestras.js' }));
  app.get('/admin/torneos/:id/sponsors', staff, (req, res) => {
    const t = R.torneo(d, req.params.id);
    ver(req, res, t.name, html`${pestanas(t, req)}<p>Se ven solo en la página de esta competencia, arriba de los generales. Los que acompañan todo el año van en <a href="/admin/sponsors">Sponsors generales</a>.</p>${verSponsors(R.sponsors(d, t.id), `/admin/torneos/${t.id}/sponsors`, 'Esta competencia no tiene sponsors propios.')}`, { js: '/muestras.js' });
  });
  app.post(['/admin/sponsors', '/admin/torneos/:id/sponsors'], staff, imagen, (req, res) => {
    const t = req.params.id === undefined ? null : R.torneo(d, req.params.id), q = req.query, name = texto(q.name, 'Nombre del sponsor', { max: 80 });
    let url = String(q.url ?? '').trim();
    if (url) {
      const u = URL.parse(/^[a-z][a-z\d+.-]*:/i.test(url) ? url : `https://${url}`);
      if (!u || !['http:', 'https:'].includes(u.protocol) || !u.hostname.includes('.') || u.href.length > 500) throw new Aviso('El enlace no es válido. Tiene que ser una dirección web.');
      url = u.href;
    }
    const w = +q.w, h = +q.h;
    if (![w, h].every((n) => Number.isInteger(n) && n > 0 && n <= 5000)) throw new Aviso('No pudimos leer el tamaño de la imagen.');
    if (R.sponsors(d, t?.id).length >= 40) throw new Aviso('Hay un máximo de 40 sponsors por lista.');
    d.run('INSERT INTO sponsors(tournament_id,name,url,file,width,height,created_at) VALUES(?,?,?,?,?,?,?)', t?.id, name, url, guardarImagen(req.body), w, h, Date.now());
    aud(req, 'Sponsor agregado', t ? `${name} en ${t.name}` : `${name}, general`); res.json({ ok: true });
  });
  app.post('/admin/sponsors/:id/borrar', staff, (req, res) => {
    const x = d.get('SELECT * FROM sponsors WHERE id=?', +req.params.id || 0); if (!x) throw new Aviso('Ese sponsor ya no está.', 404);
    d.run('DELETE FROM sponsors WHERE id=?', x.id); rmSync(join(cfg.dataDir, 'fotos', x.file), { force: true });
    aud(req, 'Sponsor quitado', x.name); res.volver(x.tournament_id ? `/admin/torneos/${x.tournament_id}/sponsors` : '/admin/sponsors', 'Sponsor quitado.');
  });
  app.get('/admin/torneos/:id/resultados.csv', staff, (req, res) => {
    const t = R.torneo(d, req.params.id), esp = R.porEspecie(d, { tid: t.id }), m = R.porEquipoYEspecie(d, { tid: t.id });
    // El apóstrofo evita que Excel ejecute como fórmula un nombre que empieza con =, +, - o @.
    const c = (v) => (typeof v === 'number' ? String(v).replace('.', ',') : `"${String(v).replace(/^([=+\-@\t])/, "'$1").replace(/"/g, '""')}"`);
    const f = [['Puesto', 'Número', 'Equipo', 'Embarcación', ...esp.map((e) => e.name), 'Piezas', 'Puntos'], ...R.tabla(d, t.id).map((x) => [x.pos, x.number, x.team_name, x.boat_name, ...esp.map((e) => m[x.team_id]?.[e.id] ?? 0), x.pieces, x.points])];
    res.attachment(`${t.slug}.csv`).type('text/csv').send(`\ufeff${f.map((r) => r.map(c).join(';')).join('\r\n')}`);
  });

  /* ---------- Especies ---------- */
  const formEsp = (e = {}) => html`<td><input name="name" value="${e.name}" required aria-label="Nombre" form="e${e.id ?? 0}"></td><td><input name="points" value="${e.points == null ? '' : num(e.points)}" inputmode="decimal" required aria-label="Puntos" form="e${e.id ?? 0}"></td><td><input name="min_cm" value="${e.min_cm}" inputmode="decimal" aria-label="Medida mínima" form="e${e.id ?? 0}"></td><td>${e.id ? html`<input type="checkbox" name="active" value="1" aria-label="Activa" form="e${e.id}" ${e.active ? html`checked` : ''}>` : ''}</td><td><form method="post" id="e${e.id ?? 0}" action="/admin/especies${e.id ? `/${e.id}` : ''}"><button class="boton mini ${e.id ? 'sec' : ''}">${e.id ? 'Guardar' : 'Agregar'}</button></form></td>`;
  app.get('/admin/especies', staff, (req, res) => ver(req, res, 'Especies', html`<h1>Especies y puntos por defecto</h1>${req.aj.provisional === '1' && html`<p class="alerta">Estos valores son provisorios. Importá la planilla oficial cuando la tengas.</p>`}
    <p>Cada competencia nueva copia estos valores. Cambiarlos acá no modifica las competencias ya creadas.</p>
    <div class="scroll"><table class="edita"><thead><tr><th>Especie</th><th>Puntos</th><th>Mínimo (cm)</th><th>Activa</th><th></th></tr></thead><tbody>${d.all('SELECT * FROM species ORDER BY active DESC,name').map((e) => html`<tr>${formEsp(e)}</tr>`)}<tr>${formEsp()}</tr></tbody></table></div>
    <h2>Importar planilla</h2><form method="post" action="/admin/especies/importar" class="form medio"><div class="campo"><label for="c-plan">Pegá las filas desde Excel</label><textarea id="c-plan" name="planilla" rows="7" required placeholder="Dorado&#9;100&#9;65"></textarea><small>Tres columnas en este orden: especie, puntos y medida mínima en cm (opcional). También acepta CSV. Las que ya existen se actualizan y las nuevas se agregan.</small></div><button class="boton">Importar</button></form>`));
  app.post('/admin/especies/importar', staff, (req, res) => { const n = R.importarEspecies(d, req.body.planilla); aud(req, 'Planilla importada', plural(n, 'especie', 'especies')); res.volver('/admin/especies', `Planilla importada: ${plural(n, 'especie', 'especies')}.`); });
  app.post(['/admin/especies', '/admin/especies/:id'], staff, (req, res) => { R.guardarEspecie(d, req.body, +req.params.id || null); aud(req, 'Especie guardada', `${req.body.name}: ${req.body.points} puntos`); res.volver('/admin/especies', 'Especie guardada.'); });

  /* ---------- Usuarios ---------- */
  const manda = (yo, u) => yo.id !== u.id && (yo.role === 'superadmin' || ['pescador', 'fiscal'].includes(u.role));
  app.get('/admin/usuarios', staff, (req, res) => {
    const q = String(req.query.q ?? '').trim().slice(0, 80), rol = Object.hasOwn(ROLES, req.query.rol) ? req.query.rol : null, k = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
    const l = d.all("SELECT u.*,t.name equipo FROM users u LEFT JOIN team_members m ON m.user_id=u.id LEFT JOIN teams t ON t.id=m.team_id WHERE (? IS NULL OR u.role=?) AND (u.first_name||' '||u.last_name LIKE ? ESCAPE '\\' OR u.email LIKE ? ESCAPE '\\' OR u.dni LIKE ? ESCAPE '\\') ORDER BY u.last_name,u.first_name LIMIT 200", rol, rol, k, k, k);
    ver(req, res, 'Usuarios', html`<h1>Usuarios</h1><form class="filtro"><input type="search" name="q" value="${q}" placeholder="Nombre, correo o DNI" aria-label="Buscar"><select name="rol" aria-label="Rol"><option value="">Todos los roles</option>${Object.entries(ROLES).map(([v, n]) => html`<option value="${v}" ${v === rol && html`selected`}>${n}</option>`)}</select><button class="boton sec">Buscar</button></form>
      ${l.length ? html`<ul class="lista">${l.map((u) => html`<li><a href="/admin/usuarios/${u.id}"><span><strong>${u.last_name}, ${u.first_name}</strong><small>DNI ${u.dni}. ${u.email}${u.equipo && `. Equipo ${u.equipo}`}</small></span><span class="etiqueta">${!u.active ? 'Suspendido' : !u.verified_at ? 'Sin confirmar' : ROLES[u.role]}</span></a></li>`)}</ul>${l.length === 200 && html`<p class="nota">Se muestran los primeros 200. Usá la búsqueda.</p>`}` : html`<p class="vacio">No hay resultados.</p>`}`);
  });
  const usuario = (req) => { const u = d.get('SELECT * FROM users WHERE id=?', Number(req.params.id) || 0); if (!u) throw new Aviso('No existe esa cuenta.', 404); return u; };
  const conPermiso = (req) => { const u = usuario(req); if (!manda(req.u, u)) throw new Aviso('No podés modificar esa cuenta.', 403); return u; };
  app.get('/admin/usuarios/:id', staff, (req, res) => {
    const u = usuario(req), p = manda(req.u, u), b = `/admin/usuarios/${u.id}`;
    const roles = req.u.role === 'superadmin' ? Object.keys(ROLES) : ['pescador', 'fiscal'];
    ver(req, res, 'Usuario', html`<h1>${u.first_name} ${u.last_name}</h1><p>${ROLES[u.role]}${!u.active && ', suspendido'}. Cuenta creada el ${fechaCorta(u.created_at)}. ${u.verified_at ? 'Correo confirmado.' : 'Correo sin confirmar.'}</p>
      ${p ? html`<div class="acciones"><form method="post" action="${b}/rol" class="motivo"><select name="role" aria-label="Rol">${roles.map((r) => html`<option value="${r}" ${r === u.role && html`selected`}>${ROLES[r]}</option>`)}</select><button class="boton mini sec">Cambiar rol</button></form>${boton(`${b}/activo`, u.active ? 'Suspender cuenta' : 'Reactivar cuenta', { conf: u.active ? '¿Suspender esta cuenta? Se cierran sus sesiones.' : null })}</div>
      <h2>Corregir datos</h2><form method="post" action="${b}" class="form medio"><div class="dos">${campo('Nombre', 'first_name', { v: u.first_name, req: 1 })}${campo('Apellido', 'last_name', { v: u.last_name, req: 1 })}</div><div class="dos">${campo('DNI', 'dni', { v: u.dni, req: 1 })}${campo('Nacimiento', 'birth_date', { v: u.birth_date, tipo: 'date', req: 1 })}</div><div class="dos">${campo('Correo', 'email', { v: u.email, tipo: 'email', req: 1 })}${campo('Teléfono', 'phone', { v: u.phone })}</div><button class="boton">Guardar</button></form>` : html`<p class="nota">${u.id === req.u.id ? 'Es tu propia cuenta.' : 'Solo un superadmin puede modificar esta cuenta.'}</p>`}`);
  });
  app.post('/admin/usuarios/:id', staff, (req, res) => {
    const u = conPermiso(req), v = validarDatos(req.body), email = validarEmail(req.body.email);
    if (d.get('SELECT 1 FROM users WHERE (dni=? OR email=?) AND id<>?', v.dni, email, u.id)) throw new Aviso('Otra cuenta ya usa ese DNI o correo.');
    d.run('UPDATE users SET first_name=?,last_name=?,dni=?,birth_date=?,email=?,phone=? WHERE id=?', v.first_name, v.last_name, v.dni, v.birth_date, email, v.phone, u.id);
    if (email !== u.email) d.run('DELETE FROM email_tokens WHERE user_id=?', u.id);
    aud(req, 'Datos de usuario corregidos', `${v.first_name} ${v.last_name}`); res.volver(`/admin/usuarios/${u.id}`, 'Datos guardados.');
  });
  app.post('/admin/usuarios/:id/rol', staff, (req, res) => {
    const u = conPermiso(req), r = req.body.role;
    if (!Object.hasOwn(ROLES, r) || (req.u.role !== 'superadmin' && !['pescador', 'fiscal'].includes(r))) throw new Aviso('No podés asignar ese rol.', 403);
    if (r !== 'pescador' && R.equipoDe(d, u.id)) throw new Aviso('Está en un equipo. Tiene que salir antes de cambiar de rol.');
    d.tx(() => { d.run('UPDATE users SET role=? WHERE id=?', r, u.id); if (r !== 'fiscal') d.run("DELETE FROM tournament_fiscals WHERE user_id=? AND tournament_id IN(SELECT id FROM tournaments WHERE status IN('borrador','publicado'))", u.id); });
    aud(req, 'Rol cambiado', `${u.first_name} ${u.last_name}: ${ROLES[u.role]} a ${ROLES[r]}`); res.volver(`/admin/usuarios/${u.id}`, `Ahora es ${ROLES[r].toLowerCase()}.`);
  });
  app.post('/admin/usuarios/:id/activo', staff, (req, res) => {
    const u = conPermiso(req);
    d.run('UPDATE users SET active=? WHERE id=?', !u.active, u.id); if (u.active) d.run('DELETE FROM sessions WHERE user_id=?', u.id);
    aud(req, u.active ? 'Cuenta suspendida' : 'Cuenta reactivada', `${u.first_name} ${u.last_name}`); res.volver(`/admin/usuarios/${u.id}`, u.active ? 'Cuenta suspendida.' : 'Cuenta reactivada.');
  });

  /* ---------- Mensajes y muestras ---------- */
  app.get('/admin/mensajes', staff, (req, res) => { const l = d.all('SELECT * FROM messages ORDER BY done,id DESC LIMIT 200'); ver(req, res, 'Mensajes', html`<h1>Mensajes</h1>${l.length ? html`<ul class="fichas">${l.map((m) => html`<li><div><h3>${m.name}</h3><small><a href="mailto:${m.email}">${m.email}</a>, ${fechaHora(m.created_at)}</small><p class="previo">${m.body}</p></div><div class="acciones">${boton(`/admin/mensajes/${m.id}`, m.done ? 'Marcar pendiente' : 'Marcar resuelto')}</div></li>`)}</ul>` : html`<p class="vacio">No hay mensajes.</p>`}`); });
  app.post('/admin/mensajes/:id', staff, (req, res) => { d.run('UPDATE messages SET done=1-done WHERE id=?', +req.params.id || 0); res.volver('/admin/mensajes'); });
  app.get('/admin/muestras', staff, (req, res) => ver(req, res, 'Muestras', html`<h1>Muestras</h1><p>Fotos para la portada. Se muestran las 12 más nuevas. La que elijas como portada va de fondo arriba de todo: conviene una horizontal. Publicá solo fotos de personas que dieron su permiso.</p>
    <form id="subir" class="form medio"><div class="campo"><label for="foto">Foto</label><input id="foto" type="file" accept="image/jpeg,image/png,image/webp" required></div>${campo('Descripción', 'caption', { req: 1 })}<button class="boton">Subir foto</button><p id="subir-estado" role="status"></p></form>
    <div class="fotos">${d.all('SELECT * FROM gallery ORDER BY id DESC').map((x) => html`<figure><img src="/fotos/${x.file}" alt="${x.caption}" loading="lazy"><figcaption><span>${x.caption}</span>${boton('/admin/muestras/portada', req.aj.cover === x.file ? 'Quitar de portada' : 'Usar de portada', { campos: { id: x.id } })}${boton(`/admin/muestras/${x.id}/borrar`, 'Borrar', { conf: '¿Borrar esta foto? No se puede deshacer.' })}</figcaption></figure>`)}</div>`, { js: '/muestras.js' }));
  app.post('/admin/muestras', staff, imagen, (req, res) => {
    const b = req.body, cap = texto(req.query.caption, 'Descripción', { max: 120 });
    const file = guardarImagen(b);
    d.run('INSERT INTO gallery(file,caption,created_at) VALUES(?,?,?)', file, cap, Date.now()); aud(req, 'Foto subida', cap); res.json({ ok: true });
  });
  app.post('/admin/muestras/portada', staff, (req, res) => {
    const x = d.get('SELECT * FROM gallery WHERE id=?', +req.body.id || 0); if (!x) throw new Aviso('Esa foto ya no está.', 404);
    const quitar = req.aj.cover === x.file; d.ajustar('cover', quitar ? '' : x.file); aud(req, quitar ? 'Portada sin foto' : 'Foto de portada', x.caption); res.volver('/admin/muestras', quitar ? 'La portada quedó sin foto.' : 'Foto de portada cambiada.');
  });
  app.post('/admin/muestras/:id/borrar', staff, (req, res) => {
    const x = d.get('SELECT * FROM gallery WHERE id=?', +req.params.id || 0); if (!x) throw new Aviso('Esa foto ya no está.', 404);
    d.run('DELETE FROM gallery WHERE id=?', x.id); if (req.aj.cover === x.file) d.ajustar('cover', ''); rmSync(join(cfg.dataDir, 'fotos', x.file), { force: true }); aud(req, 'Foto borrada', x.caption); res.volver('/admin/muestras', 'Foto borrada.');
  });

  /* ---------- Superadmin ---------- */
  const TXT = { site_name: ['Nombre del torneo', 80], tagline: ['Frase de portada', 160], contact_email: ['Correo de contacto', 200], contact_phone: ['Teléfono de contacto', 40], contact_place: ['Dirección u organizador', 160], about: ['Presentación', 1500], rules: ['Reglamento (un punto por línea)', 20000] };
  app.get('/admin/sitio', sup, (req, res) => ver(req, res, 'Sitio', html`<h1>Sitio</h1><form method="post" class="form medio">${Object.entries(TXT).map(([k, [n]]) => ['about', 'rules'].includes(k) ? html`<div class="campo"><label for="c-${k}">${n}</label><textarea id="c-${k}" name="${k}" rows="${k === 'rules' ? 12 : 4}">${req.aj[k]}</textarea></div>` : campo(n, k, { v: req.aj[k] }))}<button class="boton">Guardar textos</button></form>
    <h2>Mantenimiento</h2><p>Con el modo mantenimiento solo entra el superadmin. Los fiscales tampoco pueden cargar, así que no lo actives durante una competencia.</p>${boton('/admin/sitio/mantenimiento', req.aj.maintenance === '1' ? 'Desactivar mantenimiento' : 'Activar mantenimiento', { conf: req.aj.maintenance === '1' ? null : '¿Cerrar el sitio al público?' })}
    <h2>Copia de seguridad</h2><p>Descarga la base completa. Incluye datos personales: guardala en un lugar seguro. Las fotos van aparte, en la carpeta de datos del servidor.</p>${boton('/admin/sitio/copia', 'Descargar copia')}`));
  app.post('/admin/sitio', sup, (req, res) => {
    const v = Object.entries(TXT).map(([k, [n, max]]) => [k, texto(req.body[k] ?? '', n, { min: ['site_name', 'rules'].includes(k) ? 1 : 0, max })]);
    if (req.body.contact_email) validarEmail(req.body.contact_email);
    d.tx(() => v.forEach(([k, x]) => d.ajustar(k, x))); aud(req, 'Textos del sitio modificados'); res.volver('/admin/sitio', 'Textos guardados.');
  });
  app.post('/admin/sitio/mantenimiento', sup, (req, res) => { const x = req.aj.maintenance === '1' ? '0' : '1'; d.ajustar('maintenance', x); aud(req, x === '1' ? 'Mantenimiento activado' : 'Mantenimiento desactivado'); res.volver('/admin/sitio', x === '1' ? 'El sitio quedó en mantenimiento.' : 'El sitio está abierto.'); });
  app.post('/admin/sitio/copia', sup, (req, res, next) => {
    const f = join(cfg.dataDir, `copia-${randomUUID()}.db`);
    d.run('VACUUM INTO ?', f); aud(req, 'Copia descargada');
    res.download(f, `torneo-${aLocal(Date.now()).slice(0, 10)}.db`, (e) => { try { unlinkSync(f); } catch (x) { console.error(x); } if (e && !res.headersSent) next(e); });
  });
  app.get('/admin/registro', sup, (req, res) => ver(req, res, 'Actividad', html`<h1>Actividad</h1><ul class="cargas">${d.all('SELECT * FROM audit ORDER BY id DESC LIMIT 300').map((a) => html`<li><span><strong>${a.action}</strong><small>${a.who}${a.detail && `. ${a.detail}`}</small></span><time>${fechaHora(a.at)}</time></li>`)}</ul>`));
};
