// The desk section for the video on the LED screens: crop on a live preview, choose screens and fit.
import { h } from './dom.js';
import { ZONES } from './led.js';
import { FITS, USES } from './film.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), MIN = 0.06, pct = (v) => Math.round(v * 100) + '%';
const HANDLES = [['nw', 0, 0, 'trên trái'], ['ne', 1, 0, 'trên phải'], ['sw', 0, 1, 'dưới trái'], ['se', 1, 1, 'dưới phải']];

/** Move or resize a crop, always inside the picture. `edge` is null to move, else [right?, bottom?]. */
export function cropBy([x, y, w, k], dx, dy, edge) {
  if (!edge) return [clamp(x + dx, 0, 1 - w), clamp(y + dy, 0, 1 - k), w, k];
  let l = x, t = y, r = x + w, b = y + k; if (edge[0]) r = clamp(r + dx, l + MIN, 1); else l = clamp(l + dx, 0, r - MIN); if (edge[1]) b = clamp(b + dy, t + MIN, 1); else t = clamp(t + dy, 0, b - MIN); return [l, t, r - l, b - t];
}

export function filmSection(ui) {
  const F = ui.film; if (!F.v) return []; const cv = h('canvas', { width: 480, height: 270 }), box = h('div', { class: 'cut', tabindex: 0, role: 'group', 'aria-label': 'Khung cắt. Phím mũi tên để dời, giữ Shift để đổi cỡ.' }), wrap = h('div', { class: 'crop' }, cv, box);
  const place = () => { const [x, y, w, k] = F.o.rect; Object.assign(box.style, { left: x * 100 + '%', top: y * 100 + '%', width: w * 100 + '%', height: k * 100 + '%' }); };
  const grab = (el, edge) => el.addEventListener('pointerdown', (e) => {
    if (e.button) return; e.preventDefault(); e.stopPropagation(); box.focus({ preventScroll: true }); el.setPointerCapture(e.pointerId); const from = F.o.rect, R = wrap.getBoundingClientRect(), X = e.clientX, Y = e.clientY, move = (q) => { F.o.rect = cropBy(from, (q.clientX - X) / R.width, (q.clientY - Y) / R.height, edge); place(); }, end = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', end); el.removeEventListener('pointercancel', end); F.set({ rect: F.o.rect }); };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  });
  for (const [n, x, y] of HANDLES) { const b = h('i', { class: n }); grab(b, [x, y]); box.append(b); } grab(box, null);
  box.addEventListener('keydown', (e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); F.set({ rect: cropBy(F.o.rect, d[0] * 0.01, d[1] * 0.01, e.shiftKey ? [1, 1] : null) }); });
  ui.bind(place); ui.filmView = () => { const v = F.v; if (!v?.videoWidth || !cv.isConnected) return; const k = Math.round(480 / F.aspect); if (cv.height !== k) cv.height = k; try { cv.getContext('2d').drawImage(v, 0, 0, 480, k); } catch {} }; ui.filmView();
  const many = (opts, on, click, label) => { const b = opts.map(([v, n]) => h('button', { type: 'button', onclick: () => { click(v); ui.sync(); } }, n)); ui.bind(() => b.forEach((e, i) => e.setAttribute('aria-pressed', on(opts[i][0])))); return h('div', { class: 'chips', role: 'group', 'aria-label': label }, ...b); };
  const slide = (label, k, min, max, id, fmt = pct) => { const out = h('output', { for: id }), inp = h('input', { type: 'range', min, max, step: 0.01, id, oninput: () => { F.set({ [k]: +inp.value }); draw(); } }), draw = () => { out.textContent = fmt(+inp.value); inp.style.setProperty('--p', (inp.value - min) / (max - min) * 100 + '%'); inp.setAttribute('aria-valuetext', out.textContent); }; ui.bind(() => { if (inp.matches(':active')) return; inp.value = F.o[k]; draw(); }); return h('div', { class: 'row' }, h('label', { for: id }, label), inp, out); };
  const name = (z) => ZONES[z].name.replace(/^LED /i, '').replace(/^./, (c) => c.toUpperCase());
  const same = (a) => a.length === F.o.zones.length && a.every((z) => F.o.zones.includes(z)), wallOnly = [h('h3', {}, 'Cách phủ tường LED'), many(FITS, (f) => F.o.fit === f, (f) => F.set({ fit: f }), 'Cách phủ tường LED')]; ui.bind(() => wallOnly.forEach((e) => (e.hidden = !F.o.zones.includes('wall'))));
  return [ui.h2('Hình từ video', ui.toggle('Đang chiếu', () => F.o.on, (v) => F.set({ on: v }))), wrap,
    h('div', { class: 'under' }, h('p', { class: 'hint' }, 'Kéo khung để chọn phần hình muốn chiếu.'), h('button', { type: 'button', class: 'link', onclick: () => { F.set({ rect: [0, 0, 1, 1], zoom: 1, y: 0 }); ui.sync(); } }, 'Lấy trọn khung')),
    h('h3', {}, 'Video này là'), many(USES.map(([k, n]) => [k, n]), (k) => same(USES.find((u) => u[0] === k)[2]), (k) => F.set({ on: true, zones: [...USES.find((u) => u[0] === k)[2]] }), 'Video này là'), h('p', { class: 'hint', style: { margin: '6px 0 0' } }, 'Video nghệ sĩ lên các màn hình, tường LED vẫn chạy visual của cảnh.'),
    h('h3', {}, 'Chọn từng màn'), many(Object.keys(ZONES).map((z) => [z, name(z)]), (z) => F.o.zones.includes(z), (z) => F.set({ zones: F.o.zones.includes(z) ? F.o.zones.filter((q) => q !== z) : [...F.o.zones, z] }), 'Chiếu lên màn nào'),
    ...wallOnly,
    slide('Độ sáng', 'dim', 0, 1.5, 'film-dim'), slide('Phóng to', 'zoom', 1, 3, 'film-zoom'), slide('Lên, xuống', 'y', -1, 1, 'film-y', (v) => (Math.abs(v) < 0.02 ? 'Giữa' : pct(v))),
    h('div', { class: 'btns' }, ui.toggle('Đèn theo màu video', () => F.o.tint, (v) => F.set({ tint: v })), ui.toggle('Dọn đường nhìn tới tường', () => F.o.clear, (v) => F.set({ clear: v })))];
}
