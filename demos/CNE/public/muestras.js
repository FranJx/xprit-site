document.getElementById('subir').addEventListener('submit', async (e) => {
  e.preventDefault();
  const est = document.getElementById('subir-estado'), b = e.target.querySelector('button');
  b.disabled = true; est.textContent = 'Subiendo...';
  try {
    // Volver a dibujar la foto la achica y le saca los datos ocultos, como la ubicación.
    const img = await createImageBitmap(document.getElementById('foto').files[0]);
    const k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    // Los logos pueden tener fondo transparente, y JPG no lo guarda.
    const alfa = e.target.dataset.alfa, f = await new Promise((r) => c.toBlob(r, alfa ? 'image/webp' : 'image/jpeg', alfa ? 0.9 : 0.85));
    const q = new URLSearchParams(new FormData(e.target)); q.set('w', c.width); q.set('h', c.height);
    const r = await fetch(`${e.target.dataset.ruta ?? `${document.documentElement.dataset.base}/admin/muestras`}?${q}`, { method: 'POST', headers: { 'Content-Type': f.type }, body: f });
    if (!r.ok) throw new Error((await r.json()).error);
    location.reload();
  } catch (x) { est.textContent = x.message || 'No se pudo subir la imagen.'; b.disabled = false; }
});
