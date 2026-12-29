import { html, Aviso, texto, num, plural, fechaLarga, semana, dia, mes, hora, fechaHora } from '../util.js';
import * as R from '../reglas.js';
import { validarEmail } from '../auth.js';
import { alerta, campo, etiqueta, cuando, barras, matriz, podio, masSacado, panel, tablaEspecies, almanaque, tarima } from '../vistas/base.js';
import { regla } from '../vistas/especies.js';

export default (app, ctx) => {
  const { d, limite, oyentes } = ctx;
  const parrafos = (s) => s.split(/\n+/).filter(Boolean);
  const porSlug = (req) => {
    const t = d.get('SELECT * FROM tournaments WHERE slug=?', req.params.slug);
    if (!t || (t.status === 'borrador' && !['admin', 'superadmin'].includes(req.u?.role))) throw new Aviso('No existe esa competencia.', 404);
    return t;
  };

  // Los generales van en todas las páginas públicas; los de una competencia, solo en la suya y primero.
  const generales = () => ['Sponsors', R.sponsors(d)];

  const resultados = (t) => {
    const f = R.tabla(d, t.id), esp = R.porEspecie(d, { tid: t.id }), fin = R.fase(t) === 'finalizado';
    if (!f.length) return panel('Resultados', html`<p class="vacio">No hay equipos habilitados en esta competencia.</p>`);
    return html`<div class="par tercio">${panel(fin ? 'Tabla final' : 'Tabla en vivo', html`${tarima(f)}${podio(f, (x) => `Nº ${x.number}, ${x.boat_name}`)}<p class="nota">${fin ? `Cerrada el ${fechaHora(t.finalized_at ?? t.closes_at)}.` : `Actualizada a las ${hora(Date.now())}. Los puestos pueden cambiar hasta el cierre.`}</p>`, { ras: 1 })}
      ${panel('Piezas por especie', esp.length ? html`${masSacado(esp, fin ? 'de la competencia' : 'hasta ahora')}${barras(esp)}` : html`<p class="vacio">${fin ? 'No se registraron piezas.' : 'Todavía no se cargó ninguna pieza.'}</p>`, { ras: 1 })}</div>
      ${esp.length > 0 && panel('Piezas de cada equipo', matriz(f, esp, R.porEquipoYEspecie(d, { tid: t.id })), { ras: 1 })}`;
  };
  const itemTorneo = (t) => html`<li><a href="/torneos/${t.slug}">${almanaque(t.starts_at)}<span><strong>${t.name}</strong><small>${t.place}</small></span>${etiqueta(t)}</a></li>`;

  const verInicio = (req, res, form = {}, error) => {
    const a = req.aj;
    const t = d.get("SELECT * FROM tournaments WHERE status='publicado' ORDER BY (starts_at<=?) DESC,starts_at LIMIT 1", Date.now()) ?? d.get("SELECT * FROM tournaments WHERE status='finalizado' ORDER BY starts_at DESC LIMIT 1");
    const ver = t && R.puedeVerTabla(t, req.u), top = ver ? R.tabla(d, t.id).slice(0, 3) : [], f = t && R.fase(t);
    const anio = R.anios(d)[0], anual = anio ? R.anualEquipos(d, anio).slice(0, 8) : [];
    const especies = d.all('SELECT * FROM species WHERE active=1 ORDER BY points DESC,name'), fotos = d.all('SELECT * FROM gallery ORDER BY id DESC LIMIT 12');
    const agenda = d.all("SELECT * FROM tournaments WHERE status IN('publicado','finalizado') ORDER BY starts_at DESC LIMIT 6");
    const foto = /^[\w-]+\.(jpg|png|webp)$/.test(a.cover) && a.cover;
    const vivo = ['en_curso', 'cierre'].includes(f), ab = t && R.inscripcionAbierta(t);
    res.pagina('', html`<section class="hero" ${foto && html`style="--foto:url(/fotos/${foto})"`}><div class="marco"><h1>${a.site_name}</h1><p>${a.tagline}</p>
      <div class="acciones">${req.u ? html`<a class="boton fuerte" href="/panel">Ir a mi panel</a>` : html`<a class="boton fuerte" href="/registro">Inscribirme</a>`}<a class="boton claro" href="#como">Cómo participar</a></div></div></section>
    <div class="marco"><section class="proxima ${vivo ? 'vivo' : ''}">${t ? html`<div class="fecha"><span>${semana(t.starts_at)}</span><b>${dia(t.starts_at)}</b><span>${mes(t.starts_at)}</span></div>
      <div class="que">${etiqueta(t)}<h2>${t.name}</h2><p>${t.place}, de ${hora(t.starts_at)} a ${hora(t.ends_at)}</p></div>
      ${top.length ? html`<ol class="top">${top.map((x) => html`<li><b>${x.pos}</b><span>${x.team_name}</span><strong>${num(x.points)}</strong></li>`)}</ol>` : html`<dl><div><dt>Equipos</dt><dd>${t.min_crew === t.max_crew ? t.min_crew : `${t.min_crew} a ${t.max_crew}`} personas</dd></div>${ab && html`<div><dt>Inscripción</dt><dd>hasta el ${dia(t.enroll_until)} de ${mes(t.enroll_until)}, ${hora(t.enroll_until)}</dd></div>`}</dl>`}
      <a class="boton" href="/torneos/${t.slug}">${vivo ? 'Ver en vivo' : f === 'finalizado' ? 'Ver resultados' : 'Ver competencia'}</a>`
      : html`<div class="que"><h2>Próxima fecha a confirmar</h2><p>Mientras tanto podés crear tu cuenta, armar el equipo y registrar la embarcación.</p></div>`}</section></div>

    <section class="franja" id="como"><div class="marco"><div class="entrada"><h2>Cómo participar</h2><p>${a.about}</p></div>
      <ol class="linea-pesca"><li><h3>Armá el equipo</h3><p>Una persona lo crea y comparte el código con el resto.</p></li><li><h3>Registrá la lancha</h3><p>El equipo entra a la competencia con una sola embarcación.</p></li><li><h3>Entregá las piezas vivas</h3><p>El fiscal las cuenta y las carga a tu equipo en el momento.</p></li><li><h3>Sumá al ranking</h3><p>Al cierre, los puntos pasan a la tabla del año.</p></li></ol></div></section>

    <section class="franja honda" id="especies"><div class="marco"><div class="entrada"><h2>Qué suma cada especie</h2><p>Siluetas a escala según la medida mínima. ${a.provisional === '1' ? 'Valores provisorios, hasta que se publique la planilla oficial.' : 'Cada competencia puede ajustar sus puntos.'}</p></div>${regla(especies)}</div></section>

    ${anual.length > 0 && html`<section class="franja blanca"><div class="marco"><div class="entrada"><h2>Ranking ${anio}</h2><p>Suma de todas las competencias finalizadas del año. <a href="/rankings">Ver rankings y estadísticas</a></p></div>
      <div class="${anual.length > 3 ? 'ranking' : ''}">${tarima(anual) || podio(anual.slice(0, 3), (x) => plural(x.events, 'competencia', 'competencias'))}${anual.length > 3 && html`<ol class="siguen">${anual.slice(3).map((x) => html`<li><b>${x.pos}</b><span>${x.team_name}<small>${plural(x.pieces, 'pieza', 'piezas')} en ${plural(x.events, 'competencia', 'competencias')}</small></span><strong>${num(x.points)}</strong></li>`)}</ol>`}</div></div></section>`}

    ${agenda.length > 0 && html`<section class="franja"><div class="marco"><div class="entrada"><h2>Competencias</h2><p><a href="/torneos">Ver el calendario completo</a></p></div><ul class="lista tarjetas">${agenda.map(itemTorneo)}</ul></div></section>`}
    ${fotos.length > 0 && html`<section class="franja blanca" id="muestras"><div class="marco"><div class="entrada"><h2>Muestras</h2><p>Fotos de otras fechas.</p></div><div class="fotos">${fotos.map((x) => html`<figure><img src="/fotos/${x.file}" alt="${x.caption}" loading="lazy"><figcaption>${x.caption}</figcaption></figure>`)}</div></div></section>`}

    <section class="franja contacto" id="contacto"><div class="marco"><div><h2>Contacto</h2><p>Escribinos por dudas sobre la inscripción, el reglamento o tu cuenta. Respondemos por correo.</p>
      ${a.contact_phone && html`<p>Teléfono: <a href="tel:${a.contact_phone.replace(/[^\d+]/g, '')}">${a.contact_phone}</a></p>`}${a.contact_email && html`<p>Correo: <a href="mailto:${a.contact_email}">${a.contact_email}</a></p>`}${a.contact_place && html`<p>${a.contact_place}</p>`}</div>
      <form method="post" action="/contacto#contacto" class="form">${alerta(error)}${form.ok && alerta('Recibimos tu mensaje. Te respondemos por correo.', 'ok')}
        <div class="dos">${campo('Nombre', 'name', { v: form.name, req: 1, auto: 'name' })}${campo('Correo', 'email', { v: form.email, tipo: 'email', req: 1, auto: 'email' })}</div>
        <div class="campo"><label for="c-body">Mensaje</label><textarea id="c-body" name="body" rows="5" required maxlength="3000">${form.body}</textarea></div>
        <div class="oculto" aria-hidden="true"><label>No completar <input name="web" tabindex="-1" autocomplete="off"></label></div><button class="boton fuerte">Enviar mensaje</button></form></div></section>`, { clase: 'inicio', sponsors: [generales()] });
  };
  app.get('/', (req, res) => verInicio(req, res));
  app.post('/contacto', (req, res) => {
    const b = req.body;
    try {
      if (!b.web) {
        limite(`con:${req.ip}`, 6, 60);
        const m = [texto(b.name, 'Nombre', { max: 80 }), validarEmail(b.email), texto(b.body, 'Mensaje', { min: 5, max: 3000 })];
        d.run('INSERT INTO messages(name,email,body,created_at) VALUES(?,?,?,?)', ...m, Date.now());
        if (req.aj.contact_email) ctx.correo(req.aj.contact_email, `Consulta de ${m[0]}`, `${m[0]} <${m[1]}>\n\n${m[2]}`).catch((e) => console.error('Aviso de contacto sin enviar:', e.message));
      }
      verInicio(req, res, { ok: true });
    } catch (e) { if (!(e instanceof Aviso)) throw e; res.status(e.status); verInicio(req, res, b, e.message); }
  });

  app.get('/torneos', (req, res) => {
    const l = d.all("SELECT * FROM tournaments WHERE status<>'borrador' ORDER BY starts_at DESC");
    const act = l.filter((t) => t.status === 'publicado').reverse(), ant = l.filter((t) => t.status !== 'publicado');
    res.pagina('Competencias', html`<div class="marco"><div class="titulo"><h1>Competencias</h1></div>${panel('Próximas y en curso', act.length ? html`<ul class="lista">${act.map(itemTorneo)}</ul>` : html`<p class="vacio">No hay fechas publicadas por ahora.</p>`, { ras: 1 })}${ant.length > 0 && panel('Anteriores', html`<ul class="lista">${ant.map(itemTorneo)}</ul>`, { ras: 1 })}</div>`, { sponsors: [generales()] });
  });
  app.get('/torneos/:slug', (req, res) => {
    const t = porSlug(req), f = R.fase(t), ver = R.puedeVerTabla(t, req.u), vivo = ver && ['en_curso', 'cierre'].includes(f);
    const esp = d.all('SELECT s.name,ts.points,ts.min_cm FROM tournament_species ts JOIN species s ON s.id=ts.species_id WHERE ts.tournament_id=? AND ts.active=1 ORDER BY ts.points DESC,s.name', t.id);
    const eq = d.all("SELECT number,team_name,boat_name FROM registrations WHERE tournament_id=? AND status='aprobada' ORDER BY number", t.id);
    const equipos = !ver && panel('Equipos habilitados', eq.length ? html`<table><thead><tr><th>Número</th><th>Equipo</th><th>Embarcación</th></tr></thead><tbody>${eq.map((e) => html`<tr><td><strong>${e.number}</strong></td><td>${e.team_name}</td><td>${e.boat_name}</td></tr>`)}</tbody></table>` : html`<p class="vacio">Todavía no hay equipos habilitados.</p>`, { ras: 1 });
    const puntos = panel('Puntos por especie', tablaEspecies(esp), { ras: 1 }), info = t.description && panel('Información', parrafos(t.description).map((p) => html`<p>${p}</p>`));
    res.pagina(t.name, html`<div class="marco"><div class="titulo">${etiqueta(t)}<h1>${t.name}</h1><p>${cuando(t)}</p><p>${t.place}</p>${R.inscripcionAbierta(t) && html`<p>Inscripción hasta el ${fechaHora(t.enroll_until)}, equipos de ${t.min_crew === t.max_crew ? t.min_crew : `${t.min_crew} a ${t.max_crew}`} personas.</p><a class="boton fuerte" href="${req.u ? '/equipo' : '/registro'}">Inscribir a mi equipo</a>`}</div>
      ${ver ? html`<div ${vivo && html`data-vivo="/torneos/${t.slug}"`}>${resultados(t)}</div>` : ['en_curso', 'cierre'].includes(f) && html`<p class="alerta">La organización publica la tabla al finalizar la competencia.</p>`}
      ${ver ? html`<div class="par">${puntos}${info}</div>` : html`<div class="par">${equipos}<div>${puntos}${info}</div></div>`}</div>`, { js: vivo && '/vivo.js', sponsors: [['Sponsors de la competencia', R.sponsors(d, t.id)], generales()] });
  });
  app.get('/torneos/:slug/tabla', (req, res) => {
    const t = porSlug(req);
    if (!R.puedeVerTabla(t, req.u)) throw new Aviso('La tabla no está publicada.', 403);
    res.set('X-Fase', R.fase(t)).type('html').send(String(resultados(t)));
  });
  app.get('/torneos/:slug/vivo', (req, res) => {
    const t = porSlug(req);
    if (!R.puedeVerTabla(t, req.u) || R.fase(t) === 'finalizado') return res.status(204).end();
    let s = oyentes.get(t.id);
    if (!s) oyentes.set(t.id, s = new Set());
    if (s.size >= 3000) return res.status(204).end(); // el navegador sigue consultando cada 30 segundos
    res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' });
    res.write('retry: 4000\n\n'); s.add(res);
    res.on('close', () => { s.delete(res); if (!s.size) oyentes.delete(t.id); });
  });

  app.get('/rankings', (req, res) => {
    const an = R.anios(d), anio = an.includes(+req.query.anio) ? +req.query.anio : an[0];
    if (!anio) return res.pagina('Rankings', html`<section class="ancho"><h1>Rankings</h1><p class="vacio">El ranking del año arranca cuando finaliza la primera competencia.</p></section>`);
    const eq = R.anualEquipos(d, anio), pe = R.anualPescadores(d, anio), esp = R.porEspecie(d, { anio });
    const comp = d.all("SELECT * FROM tournaments WHERE status='finalizado' AND year=? ORDER BY starts_at DESC", anio);
    const ext = (x) => plural(x.events, 'competencia', 'competencias');
    res.pagina(`Rankings ${anio}`, html`<div class="marco"><div class="titulo"><h1>Rankings ${anio}</h1><p>Suman los puntos de las competencias finalizadas del año.</p></div>${an.length > 1 && html`<nav class="solapas" aria-label="Año">${an.map((x) => html`<a href="?anio=${x}" ${x === anio && html`aria-current="page"`}>${x}</a>`)}</nav>`}
      <div class="par tercio">${panel('General de equipos', eq.length ? html`${tarima(eq)}${podio(eq, ext)}` : html`<p class="vacio">Sin equipos.</p>`, { ras: 1 })}${panel('Especies del año', esp.length ? html`${masSacado(esp, 'del año')}${barras(esp)}` : html`<p class="vacio">No se registraron piezas.</p>`, { ras: 1 })}</div>
      ${esp.length > 0 && panel('Piezas de cada equipo en el año', matriz(eq, esp, R.porEquipoYEspecie(d, { anio })), { ras: 1 })}
      <div class="par tercio">${panel('General de pescadores', html`${podio(pe, ext, 'Pescador')}<p class="nota">Cada integrante suma los puntos que hizo su equipo en las competencias donde participó.</p>`, { ras: 1 })}
      ${panel('Por competencia', html`<ul class="lista">${comp.map((t) => { const g = R.tabla(d, t.id)[0]; return html`<li><a href="/torneos/${t.slug}"><span><strong>${t.name}</strong><small>${fechaLarga(t.starts_at)}</small>${g?.points > 0 ? `Ganó ${g.team_name}, ${num(g.points)} puntos` : 'Sin piezas registradas'}</span></a></li>`; })}</ul>`, { ras: 1 })}</div></div>`, { sponsors: [generales()] });
  });

  app.get('/reglamento', (req, res) => res.pagina('Reglamento', html`<section class="angosto"><h1>Reglamento</h1><ol class="reglas">${parrafos(req.aj.rules).map((p) => html`<li>${p}</li>`)}</ol></section>`, { sponsors: [generales()] }));
  app.get('/privacidad', (req, res) => res.pagina('Uso de datos', html`<section class="angosto"><h1>Uso de tus datos</h1>
    <h2>Qué pedimos y para qué</h2><p>Nombre, apellido, DNI y fecha de nacimiento sirven para identificarte y evitar cuentas repetidas. El correo sirve para confirmar la cuenta y recuperar la contraseña. El teléfono es opcional, para que la organización te ubique.</p>
    <h2>Qué se publica</h2><p>Tu nombre y apellido en el ranking anual, el nombre de tu equipo y el de la embarcación. El DNI, la fecha de nacimiento, el correo y el teléfono solo los ve la administración del torneo.</p>
    <h2>Cookies</h2><p>Usamos una sola, para mantener tu sesión abierta. No hay seguimiento. Los sponsors son imágenes guardadas en este sitio: no reciben datos tuyos salvo que abras su enlace.</p>
    <h2>Corregir o borrar</h2><p>Escribinos desde el <a href="/#contacto">formulario de contacto</a> para ver, corregir o pedir la baja de tus datos.</p></section>`));
};
