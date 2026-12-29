import { html, dia, mes, num, plural, anioDe, fechaLarga, hora } from '../util.js';
import { fase, inscripcionAbierta } from '../reglas.js';

export const alerta = (m, tipo = 'mal') => m && html`<p class="alerta ${tipo}" role="${tipo === 'mal' ? 'alert' : 'status'}">${m}</p>`;
export const campo = (rotulo, name, { v = '', tipo = 'text', req, auto, ayuda, modo, min, max, paso } = {}) => html`<div class="campo"><label for="c-${name}">${rotulo}</label>
  <input id="c-${name}" name="${name}" type="${tipo}" value="${v ?? ''}" ${req && html`required`} ${auto && html`autocomplete="${auto}"`} ${modo && html`inputmode="${modo}"`} ${min != null && html`min="${min}"`} ${max != null && html`max="${max}"`} ${paso && html`step="${paso}"`} ${ayuda && html`aria-describedby="a-${name}"`}>${ayuda && html`<small id="a-${name}">${ayuda}</small>`}</div>`;

export const FASES = { borrador: 'Borrador', proximo: 'Próxima', en_curso: 'En curso', cierre: 'Últimas cargas', finalizado: 'Finalizada', cancelado: 'Cancelada' };
export const etiqueta = (t) => { const f = fase(t); return html`<span class="etiqueta ${f}">${f === 'proximo' && inscripcionAbierta(t) ? 'Inscripción abierta' : FASES[f]}</span>`; };
export const almanaque = (ms) => html`<time class="almanaque" datetime="${new Date(ms).toISOString()}"><b>${dia(ms)}</b><span>${mes(ms)} ${anioDe(ms)}</span></time>`;
// Los tres primeros, con el ganador al centro.
export const tarima = (f) => f.length > 2 && f[2].points > 0 && html`<ol class="tarima">${f.slice(0, 3).map((x) => html`<li class="t${x.pos}"><span>${x.team_name}</span><strong>${num(x.points)}</strong><small>puntos</small><b>${x.pos}</b></li>`)}</ol>`;
export const cuando = (t) => `${fechaLarga(t.starts_at)}, de ${hora(t.starts_at)} a ${hora(t.ends_at)}`;

// Datos públicos de quien hizo el sitio. Para sumar uno: ['Texto visible', 'enlace'], con https:, mailto: o tel:.
const AUTOR = [['xprit-robotics.com', 'https://xprit-robotics.com']];
const firma = html`<button class="firma" type="button" popovertarget="autor">Made by XpriT</button>
<div class="autor" id="autor" popover><strong>XpriT</strong>${AUTOR.map(([t, h]) => html`<a href="${h}" target="_blank" rel="noopener">${t}</a>`)}</div>`;

const tiraSponsors = ([titulo, l]) => l.length > 0 && html`<section class="sponsors" aria-label="${titulo}"><div class="marco"><h2>${titulo}</h2></div>
<div class="cinta-sp"><ul>${l.map((s) => html`<li><a href="${s.url || `/fotos/${s.file}`}" target="_blank" rel="sponsored noopener"><img src="/fotos/${s.file}" alt="${s.name}" width="${s.width}" height="${s.height}"></a></li>`)}</ul></div></section>`;

export function pagina(req, titulo, cuerpo, { clase = '', js, desc, sponsors } = {}) {
  const u = req.u, a = req.aj, n = a.site_name;
  const act = (h) => (h === '/' ? req.path === h : req.path === h || req.path.startsWith(`${h}/`)) && html`aria-current="page"`;
  const link = (h, t) => html`<a href="${h}" ${act(h)}>${t}</a>`;
  const panel = u && { pescador: ['/equipo', 'Mi equipo'], fiscal: ['/fiscal', 'Fiscalizar'] }[u.role] || ['/admin', 'Administrar'];
  return html`<!DOCTYPE html><html lang="es-AR" data-base="${req.baseUrl}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${titulo ? `${titulo} · ${n}` : n}</title><meta name="description" content="${desc ?? a.tagline}"><meta name="theme-color" content="#0b1d26">
<link rel="icon" href="/icono.svg" type="image/svg+xml"><link rel="stylesheet" href="/fuente/wdth.css"><link rel="stylesheet" href="/estilo.css">
<script src="/web.js" defer></script>${js && html`<script src="${js}" defer></script>`}</head>
<body class="${clase}"><a class="saltar" href="#contenido">Ir al contenido</a>
${a.maintenance === '1' && html`<p class="cinta">Modo mantenimiento activo: solo entra el superadmin.</p>`}
<header class="tope"><div class="marco"><a class="marca" href="/"><img src="/logo.svg" alt="Club Náutico Eldorado, inicio" width="245" height="83"></a>
<nav aria-label="Principal">${link('/torneos', 'Competencias')}${link('/rankings', 'Rankings')}${link('/reglamento', 'Reglamento')}
${u ? html`${link(panel[0], panel[1])}${link('/cuenta', 'Mi cuenta')}<form method="post" action="/salir"><button class="plano">Salir</button></form>` : html`${link('/ingresar', 'Ingresar')}<a class="boton mini" href="/registro">Crear cuenta</a>`}</nav></div></header>
<main id="contenido">${req.flash && html`<div class="aviso">${alerta(req.flash.msg, req.flash.tipo)}</div>`}${cuerpo}</main>
${sponsors?.map(tiraSponsors)}<footer class="pie"><div class="marco"><div><strong>${n}</strong><p>${a.contact_place}</p></div><nav aria-label="Pie"><a href="/torneos">Competencias</a><a href="/rankings">Rankings</a><a href="/reglamento">Reglamento</a><a href="/privacidad">Uso de datos</a><a href="/#contacto">Contacto</a></nav></div></footer>${firma}</body></html>`;
}

export const panel = (titulo, cuerpo, { link, id, ras } = {}) => html`<section class="panel" ${id && html`id="${id}"`}><header><h2>${titulo}</h2>${link && html`<a href="${link[0]}">${link[1]}</a>`}</header><div class="cuerpo ${ras ? 'ras' : ''}">${cuerpo}</div></section>`;
export const tablaEspecies = (l) => html`<table><thead><tr><th scope="col">Especie</th><th scope="col" class="n">Medida mínima</th><th scope="col" class="n">Puntos por pieza</th></tr></thead><tbody>${l.map((e) => html`<tr><td><strong>${e.name}</strong></td><td class="n">${e.min_cm ? `${num(e.min_cm)} cm` : 'Sin mínimo'}</td><td class="n"><strong>${num(e.points)}</strong></td></tr>`)}</tbody></table>`;

/* Piezas compartidas entre la competencia y el ranking anual */
export const barras = (esp) => {
  const max = Math.max(1, ...esp.map((e) => e.pieces));
  return html`<ol class="barras">${esp.map((e) => html`<li><span>${e.name}</span><i><b style="width:${(e.pieces / max) * 100}%"></b></i><strong>${num(e.pieces)}</strong></li>`)}</ol>`;
};
export const matriz = (filas, esp, m) => html`<div class="scroll" tabindex="0" role="region" aria-label="Piezas por equipo y especie"><table class="matriz"><thead><tr><th scope="col">Equipo</th>${esp.map((e) => html`<th scope="col" class="n">${e.name}</th>`)}<th scope="col" class="n">Total</th></tr></thead>
<tbody>${filas.map((f) => html`<tr><th scope="row">${f.team_name}</th>${esp.map((e) => { const x = m[f.team_id]?.[e.id]; return html`<td class="n ${x ? '' : 'cero'}">${x ?? 0}</td>`; })}<td class="n"><strong>${num(f.pieces)}</strong></td></tr>`)}</tbody></table></div>`;
export const podio = (filas, extra, quien = 'Equipo') => html`<div class="scroll"><table class="puestos"><thead><tr><th scope="col">Puesto</th><th scope="col">${quien}</th><th scope="col" class="n">Piezas</th><th scope="col" class="n">Puntos</th></tr></thead>
<tbody>${filas.map((f) => html`<tr class="${f.points > 0 && f.pos <= 3 ? `p${f.pos}` : ''}"><td class="pos">${f.pos}</td><td><strong>${f.team_name ?? f.name}</strong><small>${extra(f)}</small></td><td class="n">${num(f.pieces)}</td><td class="n pts">${num(f.points)}</td></tr>`)}</tbody></table></div>`;
export const masSacado = (esp, donde) => esp[0] && html`<p class="hallazgo">${esp[1]?.pieces === esp[0].pieces ? html`<strong>${esp.filter((e) => e.pieces === esp[0].pieces).map((e) => e.name).join(' y ')}</strong> comparten el primer lugar ${donde}, con ${plural(esp[0].pieces, 'pieza', 'piezas')} cada especie.` : html`<strong>${esp[0].name}</strong> es la especie más sacada ${donde}, con ${plural(esp[0].pieces, 'pieza', 'piezas')}.`}</p>`;
