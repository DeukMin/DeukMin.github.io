// The YouTube player box: sits in the desk so it never covers the stage, or floats where you drag it.
const $ = (q) => document.querySelector(q);
import { EASY } from './host.js';
const WIDTHS = EASY ? [356, 480] : [240, 356, 480], KEY = 'byeol.box';

export class Box {
  constructor() {
    this.el = $('#yt'); this.app = $('#app'); this.o = { float: false, w: WIDTHS[0], x: 0, y: 1 }; try { Object.assign(this.o, JSON.parse(localStorage.getItem(KEY))); } catch {}
    $('#yt .pin').onclick = () => { this.o.float = !this.o.float; this.save(); }; $('#yt .size').onclick = () => { this.o.w = WIDTHS[(WIDTHS.indexOf(this.o.w) + 1) % WIDTHS.length]; this.save(); };
    const bar = $('#yt .bar'); bar.addEventListener('pointerdown', (e) => {
      if (this.docked || e.button || e.target.closest('button')) return; e.preventDefault(); bar.setPointerCapture(e.pointerId); this.el.classList.add('held'); const a = this.el.getBoundingClientRect(), dx = e.clientX - a.left, dy = e.clientY - a.top;
      const move = (q) => { const r = this.room(); this.o.x = Math.min(1, Math.max(0, (q.clientX - dx - r.x) / r.w)); this.o.y = Math.min(1, Math.max(0, (q.clientY - dy - r.y) / r.h)); this.lay(); }, end = () => { this.el.classList.remove('held'); bar.removeEventListener('pointermove', move); bar.removeEventListener('pointerup', end); bar.removeEventListener('pointercancel', end); this.save(); };
      bar.addEventListener('pointermove', move); bar.addEventListener('pointerup', end); bar.addEventListener('pointercancel', end);
    });
    new ResizeObserver(() => this.lay()).observe($('#view')); new MutationObserver(() => this.lay()).observe(this.el, { attributeFilter: ['hidden'] }); new MutationObserver(() => this.lay()).observe(this.app, { attributeFilter: ['class'] }); this.lay();
  }
  get docked() { return !this.o.float && !this.app.classList.contains('solo') && innerWidth > 960 && innerHeight > 560; }
  /** Free travel for the top left corner, in page pixels, 12 px clear of the stage's edges. */
  room() { const v = $('#view').getBoundingClientRect(); return { x: v.left + 12, y: v.top + 12, w: Math.max(1, v.width - this.el.offsetWidth - 24), h: Math.max(1, v.height - this.el.offsetHeight - 24) }; }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.o)); } catch {} this.lay(); }
  lay() {
    const on = !this.el.hidden, d = this.docked, s = this.el.style; if (this.app.classList.contains('cast') !== (on && d)) this.app.classList.toggle('cast', on && d); this.el.classList.toggle('in', d); if (!on) return;
    const pin = $('#yt .pin'), say = d ? 'Tách khung video ra ngoài' : 'Gắn khung video vào bàn điều khiển'; pin.title = say; pin.setAttribute('aria-label', say); pin.hidden = this.app.classList.contains('solo');
    if (d) { s.cssText = ''; return; } s.width = this.o.w + 'px'; const r = this.room(), a = this.app.getBoundingClientRect(); s.bottom = 'auto'; s.left = Math.round(r.x - a.left + r.w * this.o.x) + 'px'; s.top = Math.round(r.y - a.top + r.h * this.o.y) + 'px';
  }
}
