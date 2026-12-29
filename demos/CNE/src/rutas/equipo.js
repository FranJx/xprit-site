import { html, plural, fechaHora } from '../util.js';
import * as R from '../reglas.js';
import { exigir } from '../app.js';
import { campo, etiqueta, cuando } from '../vistas/base.js';

export const ESTADOS = { pendiente: 'Esperando aprobación', aprobada: 'Habilitado', rechazada: 'Rechazada', baja: 'Dado de baja', descalificada: 'Descalificado' };

export default (app, { d, limite }) => {
  const solo = exigir('pescador');
  app.get('/equipo', solo, (req, res) => {
    const u = req.u, e = R.equipoDe(d, u.id), cap = e?.captain_id === u.id, b = e?.barco;
    const historial = d.all(`SELECT t.*,r.id rid,r.team_name,r.status rs,r.reason,r.number FROM registration_members m JOIN registrations r ON r.id=m.registration_id JOIN tournaments t ON t.id=r.tournament_id WHERE m.user_id=? ORDER BY t.starts_at DESC`, u.id);
    if (!e) return res.pagina('Mi equipo', html`<section class="ancho"><h1>Hola, ${u.first_name}</h1><p class="grande">Para competir necesitás un equipo. Creá uno o sumate con el código que te pasaron.</p>
      <div class="col2 cajas"><form method="post" action="/equipo" class="form caja"><h2>Crear un equipo</h2>${campo('Nombre del equipo', 'name', { req: 1 })}<button class="boton">Crear equipo</button></form>
      <form method="post" action="/equipo/unirme" class="form caja"><h2>Sumarme a uno</h2>${campo('Código del equipo', 'code', { v: typeof req.query.codigo === 'string' ? req.query.codigo.slice(0, 12) : '', req: 1, auto: 'off' })}<button class="boton">Sumarme</button></form></div>${misTorneos(historial)}</section>`);
    const abiertos = d.all("SELECT * FROM tournaments WHERE status='publicado' AND enroll_until>? ORDER BY starts_at", Date.now());
    res.pagina('Mi equipo', html`<section class="ancho"><h1>${e.name}</h1>
      <h2>Competencias abiertas</h2>${abiertos.length ? html`<ul class="lista">${abiertos.map((t) => {
        const r = d.get('SELECT * FROM registrations WHERE tournament_id=? AND team_id=? ORDER BY id DESC LIMIT 1', t.id, e.id), vig = r && ['pendiente', 'aprobada', 'descalificada'].includes(r.status);
        return html`<li class="insc"><div><a href="/torneos/${t.slug}"><strong>${t.name}</strong></a><small>${cuando(t)}</small><small>Inscripción hasta el ${fechaHora(t.enroll_until)}</small>${r && r.status !== 'baja' && html`<p><span class="etiqueta ${r.status}">${ESTADOS[r.status]}</span>${r.status === 'aprobada' && ` Número ${r.number}`}${r.reason && ` Motivo: ${r.reason}`}</p>`}</div>
        ${cap && (vig ? r.status !== 'descalificada' && html`<form method="post" action="/equipo/baja" data-confirma="¿Dar de baja la inscripción a ${t.name}?"><input type="hidden" name="id" value="${r.id}"><button class="boton sec">Dar de baja</button></form>` : html`<form method="post" action="/equipo/inscribir"><input type="hidden" name="id" value="${t.id}"><button class="boton" ${!b && html`disabled`}>Inscribir equipo</button></form>`)}</li>`; })}</ul>${!b && html`<p class="nota">Para inscribirse falta registrar la embarcación.</p>`}` : html`<p class="vacio">No hay inscripciones abiertas en este momento.</p>`}
      <div class="col2 cajas"><div class="caja"><h2>Integrantes</h2><ul class="gente">${e.miembros.map((m) => html`<li><span>${m.first_name} ${m.last_name}${m.id === e.captain_id && html` <small>Capitanea</small>`}</span>${cap && m.id !== u.id && html`<form method="post" action="/equipo/quitar" data-confirma="¿Sacar a ${m.first_name} del equipo?"><input type="hidden" name="id" value="${m.id}"><button class="plano">Sacar</button></form>`}</li>`)}</ul>
        <p>Código para sumarse</p><p class="codigo"><output id="codigo">${e.code}</output><button class="boton sec mini" type="button" data-copiar="#codigo">Copiar</button></p>
        ${cap && html`<form method="post" action="/equipo/codigo" data-confirma="El código actual deja de servir. ¿Generar otro?"><button class="plano">Generar otro código</button></form>`}
        <form method="post" action="/equipo/salir" data-confirma="¿Salir del equipo ${e.name}?"><button class="plano">Salir del equipo</button></form>
        <p class="nota">Los cambios de integrantes no modifican las inscripciones ya enviadas. Para actualizarlas, dalas de baja e inscribite otra vez.</p></div>
      <div class="caja"><h2>Embarcación</h2>${cap ? html`<form method="post" action="/equipo/barco" class="form"><div class="dos">${campo('Nombre', 'name', { v: b?.name, req: 1 })}${campo('Matrícula', 'plate', { v: b?.plate, req: 1 })}</div><div class="dos">${campo('Capacidad (personas)', 'capacity', { v: b?.capacity, req: 1, modo: 'numeric' })}${campo('Eslora en metros (opcional)', 'length_m', { v: b?.length_m, modo: 'decimal' })}</div>${campo('Motor en HP (opcional)', 'engine_hp', { v: b?.engine_hp, modo: 'decimal' })}<button class="boton">${b ? 'Guardar cambios' : 'Registrar embarcación'}</button></form>`
        : b ? html`<dl class="datos"><div><dt>Nombre</dt><dd>${b.name}</dd></div><div><dt>Matrícula</dt><dd>${b.plate}</dd></div><div><dt>Capacidad</dt><dd>${plural(b.capacity, 'persona', 'personas')}</dd></div></dl>` : html`<p class="vacio">Todavía no hay embarcación. La registra quien capitanea.</p>`}</div></div>${misTorneos(historial)}</section>`);
  });
  const misTorneos = (h) => h.length > 0 && html`<h2>Mis competencias</h2><ul class="lista">${h.map((t) => html`<li><a href="/torneos/${t.slug}"><span><strong>${t.name}</strong><small>Con ${t.team_name}. ${ESTADOS[t.rs]}${t.reason && `: ${t.reason}`}</small></span>${etiqueta(t)}</a></li>`)}</ul>`;
  const hacer = (ruta, fn) => app.post(ruta, solo, (req, res) => res.volver('/equipo', fn(req)));
  hacer('/equipo', (q) => { R.crearEquipo(d, q.u, q.body.name); return 'Equipo creado. Compartí el código con tus compañeros.'; });
  hacer('/equipo/unirme', (q) => { limite(`cod:${q.u.id}`, 10, 15); return `Te sumaste a ${R.unirse(d, q.u, q.body.code).name}.`; });
  hacer('/equipo/codigo', (q) => { R.renovarCodigo(d, q.u); return 'Código nuevo generado.'; });
  hacer('/equipo/salir', (q) => { R.salir(d, q.u); return 'Saliste del equipo.'; });
  hacer('/equipo/quitar', (q) => { R.salir(d, q.u, Number(q.body.id)); return 'Integrante quitado.'; });
  hacer('/equipo/barco', (q) => { R.guardarBarco(d, q.u, q.body); return 'Embarcación guardada.'; });
  hacer('/equipo/inscribir', (q) => { R.inscribir(d, q.u, q.body.id); return 'Inscripción enviada. La organización la revisa y te avisamos por correo.'; });
  hacer('/equipo/baja', (q) => { R.darDeBaja(d, q.u, q.body.id); return 'Inscripción dada de baja.'; });
};
