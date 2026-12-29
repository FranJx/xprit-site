// Carga del fiscal. Cada carga se guarda primero en el teléfono y después se envía:
// si no hay señal queda en cola, y el uid evita que un reintento sume dos veces.
{
  const raiz = document.getElementById('fiscal'), tid = raiz.dataset.torneo, clave = `cola-${raiz.dataset.usuario}-${tid}`;
  const f = document.getElementById('carga'), cola = document.getElementById('cola'), ult = document.getElementById('ultimas');
  const leer = () => JSON.parse(localStorage.getItem(clave) || '[]');
  const guardar = (l) => { localStorage.setItem(clave, JSON.stringify(l)); pintar(l); };
  const num = (n) => new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 }).format(n);
  let enviando = false, motivo = '';

  function pintar(l = leer()) {
    cola.hidden = !l.length; cola.replaceChildren();
    if (!l.length) return;
    const p = document.createElement('p'), pend = l.filter((c) => !c.error).length;
    p.className = 'alerta';
    p.textContent = pend ? `${pend} ${pend === 1 ? 'carga guardada' : 'cargas guardadas'} en este teléfono, sin enviar. ${motivo || 'Se envían solas cuando vuelva la señal.'}` : 'Hay cargas que el sistema no aceptó:';
    cola.append(p);
    for (const c of l.filter((x) => x.error)) {
      const d = document.createElement('p'), b = document.createElement('button');
      d.className = 'alerta mal'; d.textContent = `${c.texto}: ${c.error} `;
      b.type = 'button'; b.className = 'plano'; b.textContent = 'Descartar';
      b.onclick = () => { if (confirm(`¿Descartar ${c.texto}?`)) guardar(leer().filter((x) => x.uid !== c.uid)); };
      d.append(b); cola.append(d);
    }
  }
  const refrescar = async () => { try { const r = await fetch(`${document.documentElement.dataset.base}/fiscal/${tid}/ultimas`, { headers: { 'X-Parcial': '1' } }); if (r.ok) ult.innerHTML = await r.text(); } catch { /* sin señal */ } };

  async function enviar() {
    if (enviando) return;
    enviando = true; motivo = '';
    let hubo = false;
    try {
      for (let c; (c = leer().find((x) => !x.error));) {
        let r;
        try { r = await fetch(`${document.documentElement.dataset.base}/fiscal/${tid}/capturas`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c), signal: AbortSignal.timeout(15000) }); } catch { break; }
        if (r.ok) { hubo = true; guardar(leer().filter((x) => x.uid !== c.uid)); continue; }
        if (r.status === 401) { motivo = 'Tu sesión venció: volvé a ingresar y se envían solas.'; break; }
        if (r.status === 429 || r.status >= 500) { motivo = 'El servidor no responde. Se reintenta solo.'; break; }
        const error = (await r.json().catch(() => ({}))).error || 'No se pudo cargar.';
        guardar(leer().map((x) => (x.uid === c.uid ? { ...x, error } : x)));
      }
    } finally { enviando = false; pintar(); }
    if (hubo) refrescar();
  }

  if (f) {
    const boton = document.getElementById('enviar'), cant = f.elements.quantity, cm = f.elements.size_cm;
    const elegido = (n) => f.querySelector(`[name=${n}]:checked`);
    const resumen = () => {
      const e = elegido('registration_id'), s = elegido('species_id'), n = Number(cant.value) || 0;
      cm.disabled = n !== 1; if (cm.disabled) cm.value = '';
      boton.textContent = e && s && n ? `Cargar ${n} ${s.dataset.nombre} a ${e.dataset.nombre}: +${num(n * s.dataset.puntos)}` : 'Elegí equipo y especie';
    };
    f.addEventListener('input', resumen);
    f.addEventListener('click', (e) => { const s = e.target.dataset.suma; if (s) { cant.value = Math.min(200, Math.max(1, (Number(cant.value) || 1) + Number(s))); resumen(); } });
    const llano = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const buscar = document.getElementById('buscar');
    const filtrar = () => { for (const l of f.querySelectorAll('[data-buscar]')) l.hidden = !llano(l.dataset.buscar).includes(llano(buscar.value.trim())); };
    buscar.addEventListener('input', filtrar);
    buscar.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const eq = elegido('registration_id'), s = elegido('species_id'), n = Number(cant.value);
      const uid = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
      try { guardar([...leer(), { uid, registration_id: +eq.value, species_id: +s.value, quantity: n, size_cm: cm.value, delivered_at: Date.now(), texto: `${n} ${s.dataset.nombre} a ${eq.dataset.nombre}` }]); }
      catch { alert('El teléfono no dejó guardar la carga. Anotala en papel.'); return; }
      // El equipo queda elegido: suele entregar varias especies seguidas.
      s.checked = false; cant.value = 1; cm.value = ''; resumen(); enviar();
    });
    resumen();
  }
  ult.addEventListener('click', async (e) => {
    const id = e.target.dataset.anular;
    if (!id) return;
    const reason = prompt('¿Por qué se anula esta carga?');
    if (!reason) return;
    try {
      const r = await fetch(`${document.documentElement.dataset.base}/fiscal/anular/${id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason }) });
      if (!r.ok) alert((await r.json()).error);
    } catch { alert('No hay señal. La carga no se anuló.'); }
    refrescar();
  });
  addEventListener('online', enviar);
  setInterval(() => { if (leer().some((c) => !c.error)) enviar(); }, 15000);
  pintar(); enviar();
}
