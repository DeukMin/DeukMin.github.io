// The stage's ears: turns raw sound into four band envelopes and a chroma vector, one frame every 10 ms.
// Runs inside an AudioWorklet so the picture's frame rate never affects the timing; the class also works on its own.
export const FRAME = 17;                                      // [time, sub, low, mid, high, chroma x 12]

class Biquad {
  constructor(type, f, sr) { const w = 2 * Math.PI * Math.min(f, sr * 0.45) / sr, c = Math.cos(w), a = Math.sin(w) / 1.414, n = 1 + a, k = type === 'lp' ? (1 - c) / 2 : (1 + c) / 2; this.b0 = k / n; this.b1 = (type === 'lp' ? 2 * k : -2 * k) / n; this.a1 = -2 * c / n; this.a2 = (1 - a) / n; this.z1 = this.z2 = 0; }
  run(x) { const y = this.b0 * x + this.z1; this.z1 = this.b1 * x - this.a1 * y + this.z2; this.z2 = this.b0 * x - this.a2 * y; return y; }
}

export class Ears {
  constructor(sr) {
    const f = (...a) => a.map(([t, hz]) => new Biquad(t, hz, sr)); this.sr = sr; this.hop = Math.round(sr / 100); this.n = 0; this.k = 0;
    // sub and low are kept apart: laptop speakers have no sub, so the kick has to be found in its overtones
    this.bands = [f(['lp', 120], ['lp', 120]), f(['hp', 120], ['lp', 400]), f(['hp', 1200], ['lp', 5000]), f(['hp', 6000])]; this.win = [4, 3, 2, 2]; this.sum = [0, 0, 0, 0]; this.past = this.win.map((w) => new Float64Array(w));
    this.D = Math.max(1, Math.round(sr / 4000)); this.pre = f(['lp', 1500], ['lp', 1500]); const r = sr / this.D, t = Math.exp(-1 / (0.09 * r)); this.note = Array.from({ length: 36 }, (_, i) => { const w = 2 * Math.PI * 110 * 2 ** (i / 12) / r; return { c: Math.cos(w) * t, s: Math.sin(w) * t, x: 0, y: 0 }; });
  }
  /** Feed mono samples; `out(frame, sampleIndex)` is called for each finished 10 ms hop. The frame array is reused. */
  feed(x, out) {
    const F = (this.frame ??= new Float32Array(FRAME)), B = this.bands, S = this.sum; for (let i = 0; i < x.length; i++) {
      const v = x[i]; for (let b = 0; b < 4; b++) { let q = v; for (const f of B[b]) q = f.run(q); S[b] += q * q; }
      let p = v; for (const f of this.pre) p = f.run(p); if (this.k++ % this.D === 0) for (const n of this.note) { const a = n.x * n.c - n.y * n.s + p; n.y = n.x * n.s + n.y * n.c; n.x = a; }
      if (++this.n === this.hop) { this.n = 0; for (let b = 0; b < 4; b++) { const h = this.past[b]; h.copyWithin(1, 0); h[0] = S[b]; S[b] = 0; let s = 0; for (const q of h) s += q; F[b + 1] = Math.sqrt(s / h.length / this.hop); } F.fill(0, 5); this.note.forEach((n, j) => (F[5 + j % 12] += Math.sqrt(n.x * n.x + n.y * n.y))); out(F, i); }
    }
  }
}

if (typeof registerProcessor === 'function') registerProcessor('ears', class extends AudioWorkletProcessor {
  constructor() { super(); this.ears = new Ears(sampleRate); this.buf = []; this.port.onmessage = () => (this.dead = true); }
  process([input]) {
    if (this.dead) return false; const a = input[0]; if (!a) return true; let x = a; if (input.length > 1) { x = new Float32Array(a.length); for (const c of input) for (let i = 0; i < x.length; i++) x[i] += c[i] / input.length; }
    this.ears.feed(x, (f, i) => { f[0] = (currentFrame + i) / sampleRate; this.buf.push(...f); }); if (this.buf.length >= FRAME * 2) { this.port.postMessage(new Float32Array(this.buf)); this.buf = []; } return true;
  }
});
