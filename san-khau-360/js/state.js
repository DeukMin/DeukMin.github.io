// Everything the console controls lives here as flat keys ("halo.dim", "led.wall.vis"...).
// Cues and scenes fade values in; whatever the operator touches is held until released.
const beam = (o = {}) => ({ dim: 0.6, src: 'c1', own: '#ffffff', pat: 'fan', tilt: 30, size: 20, speed: 1, waves: 2, fx: 'solid', rate: 1, width: 1.3, pan: 0, ...o });
const led = (vis, o = {}) => ({ vis, dim: 1, speed: 1, scale: 1, react: 1, text: false, fit: false, ...o });
export const DEFAULTS = {
  master: { dim: 1, led: 1, haze: 0.6, bloom: 0.5, exposure: 1 },
  color: { a: '#2a49ff', b: '#8f5bff', c: '#ffffff' },
  halo: beam({ pat: 'twist', tilt: 28, src: 'c2' }), truss: beam({ dim: 0.35, pat: 'wave' }), stage: beam({ dim: 0.4, tilt: 18, size: 14 }), gate: beam({ dim: 0.7, tilt: 62, size: 10, src: 'grad' }), tower: beam({ dim: 0.2, tilt: 20 }), dome: beam({ dim: 0.25, tilt: 8, size: 16, src: 'c2' }),
  spot: { dim: 0.7, src: 'white', own: '#ffffff', width: 2.6 }, wash: { dim: 0.25, src: 'c1', own: '#ffffff' }, house: { dim: 0 }, gobo: { mix: 0 }, strobe: { dim: 0, rate: 8 }, blinder: { dim: 0 },
  laser: { dim: 0, mode: 'fan', src: 'c2', own: '#36ff7a', tilt: 14, spread: 38, speed: 1, which: 'back' },
  led: { wall: led('wormhole'), side: led('cam'), imag: led('cam'), halo: led('galaxy'), floor: led('wormhole', { dim: 0.8 }), blade: led('galaxy'), gate: led('stripes'), ribbon: led('stripes', { dim: 0.7 }) },
  text: { value: 'BYEOL MUSIC AWARDS', style: 0, size: 1, font: 'wide' },
  motor: { haloY: 21, haloTilt: 0, haloWob: 0.3, haloSplit: 0, open: 0, matrix: 1, gateTilt: 12, gateSpin: 0.4, lift: 0.5, turn: 0, blades: 0, bladeSpin: 0, cubes: 0.6, cubeForm: 'sphere', cubeY: 15, cubeAmp: 0.5, cubeSpeed: 1, trophy: 0, stars: 0.6, fog: 0.2, fly: 0.0, tubes: 0.5 },
  crowd: { mode: 'wave', dim: 1, src: 'c1', own: '#ffffff', sway: 1, half: false, scroll: false, text: 'BYEOL' },
  perf: { members: 7, dancers: 48, form: 'v', dance: 'pop', zone: 'auto', energy: 1, canon: false, outfit: 0 },
};
export const flat = (o, p = '', out = {}) => { for (const k in o) { const v = o[k]; v && typeof v === 'object' ? flat(v, p + k + '.', out) : (out[p + k] = v); } return out; };
export const groupOf = (k) => { const a = k.split('.'); return a[0] === 'led' ? 'led.' + a[1] : a[0]; };

export class State {
  constructor() { this.v = flat(DEFAULTS); this.tw = new Map(); this.held = new Set(); this.subs = []; this.holdOn = true; }
  on(fn) { this.subs.push(fn); }
  emit(keys, by) { for (const f of this.subs) f(keys, by); }
  get(k) { return this.v[k]; }
  /** The value a control should show: where a fade is heading. */
  aim(k) { return this.tw.get(k)?.b ?? this.v[k]; }
  set(k, x, { fade = 0, by = 'user' } = {}) { this.apply({ [k]: x }, { fade, by }); }
  apply(obj, { fade = 0, by = 'cue' } = {}) {
    const f = flat(obj), done = []; for (const k in f) {
      if (!(k in this.v)) continue; const g = groupOf(k); if (by === 'cue' && this.held.has(g)) continue; if (by === 'user' && this.holdOn) this.held.add(g); const a = this.v[k], b = f[k]; done.push(k);
      if (fade > 0.02 && (typeof b === 'number' || k.startsWith('color.')) && a !== b) this.tw.set(k, { a, b, t: 0, d: fade }); else { this.tw.delete(k); this.v[k] = b; }
    } if (done.length) this.emit(done, by);
  }
  release(g) { g ? this.held.delete(g) : this.held.clear(); this.emit([], 'release'); }
  tick(dt) {
    for (const [k, w] of this.tw) { w.t += dt / w.d; if (w.t >= 1) { this.v[k] = w.b; this.tw.delete(k); continue; } const e = w.t * w.t * (3 - 2 * w.t); this.v[k] = typeof w.b === 'number' ? w.a + (w.b - w.a) * e : hexMix(w.a, w.b, e); }
  }
  snapshot(keys) { const o = {}; for (const k in this.v) if (!keys || keys.includes(groupOf(k))) o[k] = this.aim(k); return o; }
  /** Nested view of one group for the renderers. */
  view(g) { const p = g + '.', o = (this.cache ??= {})[g] ?? (this.cache[g] = {}); for (const k in this.v) if (k.startsWith(p)) o[k.slice(p.length)] = this.v[k]; return o; }
}
const h2 = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const hexMix = (a, b, t) => { const x = h2(a), y = h2(b); return '#' + x.map((v, i) => Math.round(Math.sqrt((v * v) * (1 - t) + y[i] * y[i] * t)).toString(16).padStart(2, '0')).join(''); };
