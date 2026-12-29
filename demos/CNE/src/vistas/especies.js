import { html, crudo, num, slug } from '../util.js';

// Siluetas dibujadas con el hocico en x=0, como se apoya la pieza en la regla de medir.
const COLA = (y) => `C352 ${y - 14} 374 ${y - 38} 397 ${y - 52}C386 ${y - 28} 381 ${y - 12} 381 ${y}C381 ${y + 14} 386 ${y + 30} 397 ${y + 54}C374 ${y + 40} 352 ${y + 20} 334 ${y + 11}`;
const F = {
  dorado: { alto: 132, y: 66, cuerpo: `M2 67C20 50 46 35 80 27C108 19 138 14 166 15C204 17 250 34 292 48C310 53 322 56 334 56${COLA(66)}C318 81 300 87 284 93C242 109 202 119 162 119C110 118 58 105 26 86C14 79 6 73 2 67Z`, aletas: 'M150 20C156 3 176-5 198 0C200 12 208 22 220 29ZM272 45C276 33 288 31 294 36L292 51ZM232 105C240 121 262 128 280 122C274 110 276 100 284 90ZM156 115C164 128 182 133 196 128L194 111Z', marcas: '<path d="M96 32C108 54 108 82 92 108M108 60H330M112 72H326M112 48H300M112 84H300" />' },
  bagre: { alto: 124, y: 62, cuerpo: `M2 64C8 52 30 44 62 38C94 32 132 28 172 28C222 30 274 43 334 53${COLA(62)}C272 84 212 95 160 95C108 95 58 88 24 77C12 73 5 69 2 64Z`, aletas: 'M116 34C116 12 130 1 146 0C148 14 160 25 174 31ZM246 40C262 30 284 32 296 48ZM92 90C100 108 124 116 140 110C132 102 132 96 134 90ZM236 86C246 102 266 106 280 100L276 78Z', marcas: '<path d="M96 36C104 52 104 72 94 90M132 40V56M152 38V58M172 38V60M192 40V60M212 42V62M232 45V64M252 49V65M272 52V66"/>', barbas: '<path d="M18 74C34 98 76 116 124 112M12 70C20 92 44 108 66 110"/>' },
  redondo: { alto: 216, y: 106, cuerpo: `M2 112C16 84 44 50 86 28C120 12 160 8 194 16C244 30 290 72 334 95${COLA(106)}C296 144 250 184 196 198C150 208 98 196 60 172C30 154 10 132 2 112Z`, aletas: 'M160 14C176-4 212-4 232 8C236 22 246 34 262 46ZM214 192C236 206 262 204 280 192C280 172 290 152 306 136ZM140 200C148 214 168 218 182 212L180 198Z', marcas: '<path d="M98 34C116 72 114 140 92 182M116 108C190 96 270 98 332 105"/>' },
  largo: { alto: 108, y: 54, cuerpo: `M2 56C18 40 50 28 90 22C130 17 176 17 214 22C260 29 300 42 334 45${COLA(54)}C296 76 250 88 206 92C160 95 100 92 58 82C32 75 12 66 2 56Z`, aletas: 'M160 20C166 2 186-4 206 2C208 12 214 20 226 27ZM240 84C250 98 268 100 282 94L280 74ZM150 91C158 104 174 107 186 102L184 90Z', marcas: '<path d="M86 24C98 42 98 68 84 88M100 54C180 48 260 50 332 54"/>' },
};
const CUAL = [[/dorado|salmon|trucha|salmonete/, 'dorado'], [/surubi|pati|bagre|armado|manduv|mandub|moncholo/, 'bagre'], [/pacu|palometa|carpa|sabalo|mojarra/, 'redondo']];

// Regla de medidas mínimas: el largo de cada silueta está a escala con las demás.
export function regla(l) {
  const max = Math.ceil((Math.max(30, ...l.map((e) => e.min_cm ?? 0)) + 1) / 10) * 10;
  return html`<div class="regla" style="--paso:${1000 / max}%"><div class="marcas" aria-hidden="true"><i></i>${Array.from({ length: max / 10 }, (_, i) => html`<span style="left:${(i * 1000) / max}%">${i * 10}</span>`)}<b>cm</b></div>
  <ul>${l.map((e) => { const f = F[CUAL.find(([r]) => r.test(slug(e.name)))?.[1] ?? 'largo'];
    return html`<li><div class="nom"><h3>${e.name}</h3><small>${e.min_cm ? `Mínimo ${num(e.min_cm)} cm` : 'Sin medida mínima'}</small></div><div class="pista">${e.min_cm && crudo(`<svg viewBox="0 -6 400 ${f.alto + 8}" style="width:${(e.min_cm / max) * 100}%" aria-hidden="true"><g fill="currentColor"><path d="${f.aletas}" opacity=".72"/><path d="${f.cuerpo}"/></g><g class="trazo">${f.marcas}<circle cx="38" cy="${f.y - 12}" r="4.5"/></g>${f.barbas ? `<g class="barba">${f.barbas}</g>` : ''}</svg>`)}</div><p><strong>${num(e.points)}</strong> ${e.points === 1 ? 'punto' : 'puntos'}</p></li>`; })}</ul></div>`;
}
