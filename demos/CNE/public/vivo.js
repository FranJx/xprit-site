{
  const caja = document.querySelector('[data-vivo]'), url = caja.dataset.vivo;
  let espera = null, fin = false;
  const traer = async () => {
    espera = null;
    try {
      const r = await fetch(`${url}/tabla`, { headers: { 'X-Parcial': '1' } });
      if (!r.ok) return;
      const x = caja.querySelector('.matriz')?.parentElement.scrollLeft;
      caja.innerHTML = await r.text();
      if (x) caja.querySelector('.matriz').parentElement.scrollLeft = x;
      if (r.headers.get('X-Fase') === 'finalizado') { fin = true; es.close(); clearInterval(reloj); }
    } catch { /* sin señal: lo vuelve a intentar el reloj */ }
  };
  // La demora al azar reparte los pedidos cuando hay mucha gente mirando.
  const pedir = () => { if (!fin) espera ??= setTimeout(traer, 200 + Math.random() * 1000); };
  const es = new EventSource(`${url}/vivo`);
  es.onmessage = pedir;
  const reloj = setInterval(() => { if (!document.hidden) pedir(); }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pedir(); });
}
