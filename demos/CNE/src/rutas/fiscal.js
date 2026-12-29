import { html, Aviso, num, hora, plural } from '../util.js';
import * as R from '../reglas.js';
import { exigir } from '../app.js';
import { etiqueta, cuando } from '../vistas/base.js';

export default (app, ctx) => {
  const { d } = ctx, solo = exigir('fiscal', 'admin', 'superadmin');
  const acceso = (req) => {
    const t = R.torneo(d, req.params.id);
    if (!R.puedeFiscalizar(d, req.u, t.id)) throw new Aviso('No estás asignado como fiscal de esta competencia.', 403);
    return t;
  };
  app.get('/fiscal', solo, (req, res) => {
    const l = req.u.role === 'fiscal' ? d.all("SELECT t.* FROM tournaments t JOIN tournament_fiscals f ON f.tournament_id=t.id WHERE f.user_id=? AND t.status<>'borrador' ORDER BY starts_at DESC", req.u.id) : d.all("SELECT * FROM tournaments WHERE status IN('publicado','finalizado') ORDER BY starts_at DESC");
    res.pagina('Fiscalizar', html`<section class="ancho"><h1>Fiscalizar</h1>${l.length ? html`<ul class="lista">${l.map((t) => html`<li><a href="/fiscal/${t.id}"><span><strong>${t.name}</strong><small>${cuando(t)}. ${t.place}</small></span>${etiqueta(t)}</a></li>`)}</ul>` : html`<p class="vacio">Todavía no te asignaron a ninguna competencia.</p>`}</section>`);
  });
  const ultimas = (t, u) => {
    const l = R.cargas(d, t.id, { fiscal: u.id, limite: 30 }), abierta = R.cargaAbierta(t);
    return l.length ? html`<ul class="cargas">${l.map((c) => html`<li class="${c.voided_at ? 'anulada' : ''}"><span><strong>Nº ${c.number} ${c.team_name}</strong><small>${c.quantity} × ${c.species}${c.size_cm && ` de ${num(c.size_cm)} cm`}, ${hora(c.delivered_at)}${c.voided_at && `. Anulada: ${c.void_reason}`}</small></span><b>${c.voided_at ? '0' : `+${num(c.quantity * c.points)}`}</b>${!c.voided_at && abierta && html`<button type="button" class="plano" data-anular="${c.id}">Anular</button>`}</li>`)}</ul>` : html`<p class="vacio">Acá van a aparecer tus cargas.</p>`;
  };
  app.get('/fiscal/:id', solo, (req, res) => {
    const t = acceso(req), abierta = R.cargaAbierta(t);
    const eq = d.all("SELECT id,number,team_name,boat_name FROM registrations WHERE tournament_id=? AND status='aprobada' ORDER BY number", t.id);
    const esp = d.all('SELECT s.id,s.name,ts.points,ts.min_cm FROM tournament_species ts JOIN species s ON s.id=ts.species_id WHERE ts.tournament_id=? AND ts.active=1 ORDER BY s.name', t.id);
    res.pagina(`Cargar piezas, ${t.name}`, html`<section class="ancho fiscal" id="fiscal" data-torneo="${t.id}" data-usuario="${req.u.id}"><div class="linea"><h1>${t.name}</h1>${etiqueta(t)}</div>
      <div id="cola" hidden></div>
      ${!abierta ? html`<p class="alerta">${{ proximo: `La carga se habilita ${cuando(t)}.`, cancelado: 'La competencia se canceló.' }[R.fase(t)] ?? 'La carga está cerrada.'}</p>` : !eq.length ? html`<p class="vacio">No hay equipos habilitados.</p>` : html`<form id="carga" class="form" autocomplete="off">
      <fieldset><legend>Equipo</legend><input type="search" id="buscar" placeholder="Buscar por número, equipo o lancha" aria-label="Buscar equipo"><div class="opciones">${eq.map((e) => html`<label data-buscar="${`${e.number} ${e.team_name} ${e.boat_name}`}"><input type="radio" name="registration_id" value="${e.id}" required data-nombre="Nº ${e.number} ${e.team_name}"><span><b>${e.number}</b><i>${e.team_name}<small>${e.boat_name}</small></i></span></label>`)}</div></fieldset>
      <fieldset><legend>Especie</legend><div class="opciones especie">${esp.map((s) => html`<label><input type="radio" name="species_id" value="${s.id}" required data-nombre="${s.name}" data-puntos="${s.points}"><span><i>${s.name}<small>${num(s.points)} pts${s.min_cm && `, desde ${num(s.min_cm)} cm`}</small></i></span></label>`)}</div></fieldset>
      <div class="dos"><div class="campo"><label for="cant">Piezas vivas</label><div class="contador"><button type="button" data-suma="-1" aria-label="Una menos">−</button><input id="cant" name="quantity" type="number" inputmode="numeric" min="1" max="200" value="1" required><button type="button" data-suma="1" aria-label="Una más">+</button></div></div>
      <div class="campo"><label for="cm">Medida en cm (opcional)</label><input id="cm" name="size_cm" type="number" inputmode="decimal" min="1" max="500" step="0.5"><small>Solo cuando cargás una pieza.</small></div></div>
      <div class="confirmar"><button class="boton" id="enviar">Elegí equipo y especie</button></div></form>`}
      <h2>Mis últimas cargas</h2><div id="ultimas">${ultimas(t, req.u)}</div></section>`, { js: '/fiscal.js', clase: 'pant-fiscal' });
  });
  app.get('/fiscal/:id/ultimas', solo, (req, res) => res.type('html').send(String(ultimas(acceso(req), req.u))));
  app.post('/fiscal/:id/capturas', solo, (req, res) => {
    const t = acceso(req), c = R.cargar(d, req.u, t.id, req.body);
    ctx.avisar(t.id); res.json({ ok: true, id: c.id });
  });
  app.post('/fiscal/anular/:cid', solo, (req, res) => {
    const c = R.anular(d, req.u, req.params.cid, req.body.reason);
    d.auditar(req.u, 'Carga anulada', `#${c.id}: ${req.body.reason}`);
    ctx.avisar(c.tournament_id);
    req.is('json') ? res.json({ ok: true }) : res.volver(`/admin/torneos/${c.tournament_id}/cargas`, plural(c.quantity, 'pieza anulada.', 'piezas anuladas.'));
  });
};
