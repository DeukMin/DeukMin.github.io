// Keeps the picture smooth. Steps down only when drawing really is slow (a hidden or throttled pane is not), and climbs back when there is room.
const STEPS = [['ultra', 1], ['high', 1], ['high', 0.84], ['high', 0.7], ['mid', 0.92], ['mid', 0.76], ['low', 1], ['low', 0.8]];
export class Tuner {
  constructor(engine, lock) { this.e = engine; this.lock = lock; this.top = this.i = STEPS.findIndex((s) => s[0] === engine.level); this.gl = engine.r.getContext(); this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.gpu = 0; this.js = 0; this.reset(); this.skip = 1; this.good = 0; }
  reset() { this.n = 0; this.t = 0; this.worst = 0; }
  /** Someone picked a quality by hand: respect it. */
  hold() { this.lock = true; this.reset(); }
  /** Draw one frame, timing the graphics chip on every eighth. */
  draw(fn) {
    const { gl, ext } = this, a = performance.now(); let q = null; if (ext && !this.q && this.k++ % 8 === 0) { q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); } fn(); if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); this.q = q; } else if (this.q && gl.getQueryParameter(this.q, gl.QUERY_RESULT_AVAILABLE)) { if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(this.q, gl.QUERY_RESULT) / 1e6; this.gpu += (ms - this.gpu) * 0.3; } gl.deleteQuery(this.q); this.q = null; } this.js += (performance.now() - a - this.js) * 0.1;
  }
  k = 0;
  /** Once per frame with the time since the last one. Returns frames per second about every 1.5 s, else null. */
  frame(dt, apply) {
    this.n++; this.t += dt; this.worst = Math.max(this.worst, dt); if (this.t < 1.5) return null; const ms = this.t / this.n * 1000, held = this.worst > 0.24 || this.n < 9; this.reset(); const fps = Math.round(1000 / ms); if (held) { this.skip = 1; return fps; } if (this.skip) { this.skip--; return fps; } if (this.lock) return fps;
    const cost = this.gpu ? Math.max(this.gpu, this.js) : null; if (ms > 23 && (cost === null || cost > 13)) { this.good = 0; if (this.i < STEPS.length - 1) this.go(this.i + 1, apply); } else if (this.i > this.top && ms < 18 && (cost === null ? ms < 10 : cost < 6)) { if (++this.good > 4) { this.good = 0; this.go(this.i - 1, apply); } } else this.good = 0; return fps;
  }
  go(i, apply) { this.i = i; const [level, scale] = STEPS[i]; if (level !== this.e.level) this.e.setQuality(level); this.e.scale = scale; this.skip = 1; apply(); }
}
