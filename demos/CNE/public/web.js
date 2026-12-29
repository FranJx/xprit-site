document.addEventListener('submit', (e) => { const m = e.target.dataset.confirma; if (m && !confirm(m)) e.preventDefault(); });
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-copiar]');
  if (!b) return;
  const el = document.querySelector(b.dataset.copiar);
  try { await navigator.clipboard.writeText(el.textContent); b.textContent = 'Copiado'; } catch { getSelection().selectAllChildren(el); b.textContent = 'Copialo a mano'; }
  setTimeout(() => { b.textContent = 'Copiar'; }, 2000);
});

/* Sponsors: cada lista se repite hasta llenar el ancho y gira sin cortes; se detiene con el mouse encima. Sin este código queda una fila que se desliza con el dedo. */
if (!matchMedia('(prefers-reduced-motion:reduce)').matches) for (const cinta of document.querySelectorAll('.cinta-sp')) {
  const lista = cinta.querySelector('ul');
  if (lista.children.length < 2) continue;
  const armar = () => {
    const ancho = lista.offsetWidth;
    if (!ancho) return;
    while (cinta.children.length > 1) cinta.lastChild.remove();
    for (let i = Math.ceil(cinta.clientWidth / ancho); i > 0; i--) {
      const c = lista.cloneNode(true);
      c.setAttribute('aria-hidden', 'true');
      c.querySelectorAll('a').forEach((a) => { a.tabIndex = -1; });
      c.querySelectorAll('img').forEach((x) => { x.alt = ''; });
      cinta.append(c);
    }
    cinta.style.setProperty('--tiempo', `${Math.round(ancho / 45)}s`);
  };
  cinta.classList.add('gira');
  armar();
  let ultimo = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== ultimo) { ultimo = innerWidth; armar(); } });
}
