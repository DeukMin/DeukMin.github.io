// Directing by ear: finds tempo, beat, bar and energy in whatever is playing, and runs the show from it in real time.
import { FRAME, Ears } from './ears.js';

const R = 100, N = 1200;                                      // 100 frames a second, 12 s of memory
const fr = (x) => x - Math.floor(x), wrap = (x) => fr(x + 0.5) - 0.5, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mod = (a, n) => ((a % n) + n) % n;

export class BeatTracker {
  constructor() {
    this.x = new Float32Array(N); this.y = new Float32Array(N); this.i = -1; this.t = 0; this.h1 = new Float32Array(4); this.h2 = new Float32Array(4); this.g1 = new Float32Array(4); this.g2 = new Float32Array(4); this.pk = new Float32Array(4).fill(1e-5);
    this.conf = 0; this.restart();
    this.lvl = 0; this.fast = 0; this.nf = Infinity; this.top = 0; this.quiet = 0; this.heard = false; this.mem = []; this.energy = 0.45; this.bass = 0; this.bassLong = 0;
  }
  /** Music after silence is a new song: forget the old tempo. */
  restart() { this.i0 = this.i; this.bpm = 0; this.b0 = 0; this.tb = 0; this.I = 0; this.born = 0; this.votes = 0; this.miss = 0; this.cand = 0; this.chr = new Float32Array(12); this.chrN = 0; this.last = null; this.acc = new Float32Array(4); this.bar = 0; this.lb = null; this.hitMax = 0; this.hitAv = 1e-3; }
  get silent() { return !this.heard || this.quiet > 1.6; }
  /** One 10 ms frame from Ears: [time, sub, low, mid, high, chroma...]. */
  push(f) {
    const t = (this.t = f[0]), i = ++this.i, dt = 1 / R; let x = 0, y = 0; for (let b = 0; b < 4; b++) {
      const e = f[b + 1], pk = (this.pk[b] = Math.max(e, this.pk[b] * 0.9989, 1e-6)), l = Math.log(e + pk * 0.04); x += Math.max(0, l - this.h2[b]) * [0.7, 0.7, 0.9, 0.5][b]; y += Math.max(0, e - this.g2[b]) / pk * [0.9, 0.8, 1.7, 0][b]; this.h2[b] = this.h1[b]; this.h1[b] = l; this.g2[b] = this.g1[b]; this.g1[b] = e; }
    if (i < 3) x = y = 0; this.x[i % N] = x; this.y[i % N] = y;
    // loudness, silence and section energy
    const lev = f[1] + f[2] * 1.2 + f[3] * 1.6 + f[4] * 1.4; this.fast += (lev - this.fast) * 0.12; this.lvl += (lev - this.lvl) * 0.016; if (i > 80) this.nf = Math.min(this.nf * 1.00004, Math.max(this.lvl, 1e-6)); this.top = Math.max(this.lvl, this.top * 0.9995); const loud = this.lvl > this.nf * 2.4, steady = this.nf > this.top * 0.2 && this.conf > 3, on = this.lvl > 1.2e-4 && this.lvl > this.top * 0.05 && (loud || steady); /* steady: no quiet moment to compare with yet, so a firm pulse will do */ if (on) { if (!this.heard || this.quiet > 2.5) { if (loud && !steady) { this.restart(); this.i0 = i - 20; } this.heard = true; } this.quiet = 0; } else this.quiet += dt;
    const bass = f[1] + f[2]; this.bass += (bass - this.bass) * 0.10; this.bassLong += (bass - this.bassLong) * 0.0014;
    if (i % 10 === 0 && !this.silent) { const m = this.mem; m.push(this.lvl); if (m.length > 480) m.shift(); if (m.length > 20) { const s = [...m].sort((a, b) => a - b), p = s[Math.floor(s.length * 0.1)], P = s[Math.floor(s.length * 0.92)] + 1e-9, young = Math.min(1, m.length / 160), e = clamp((this.lvl - p) / Math.max(P - p, P * 0.28), 0, 1); this.energy += (e * young + 0.55 * (1 - young) - this.energy) * 0.2; } }
    // harmony changes and accents say which beat is the first of the bar
    for (let k = 0; k < 12; k++) this.chr[k] += f[5 + k]; this.chrN++; this.hitMax = Math.max(this.hitMax, y); if (this.bpm) { const b = Math.floor(this.at(t) - 0.12); if (b !== this.lb) { if (this.lb !== null) this.beat(b - 1); this.lb = b; } }
    if (i % 35 === 0 && i - this.i0 > R * 3.4 && this.lvl > 1.2e-4) this.fit();
  }
  beat(b) {
    let n = 0; const c = this.chr; for (let k = 0; k < 12; k++) n += c[k] * c[k]; n = Math.sqrt(n) || 1; const cur = new Float32Array(12); for (let k = 0; k < 12; k++) cur[k] = c[k] / n; if (this.last && this.chrN > 8) { let d = 0; for (let k = 0; k < 12; k++) d += cur[k] * this.last[k]; for (let k = 0; k < 4; k++) this.acc[k] *= 0.985; this.acc[mod(b, 4)] += Math.max(0, 1 - d) * 3 + 0.10 * Math.min(3, this.hitMax / this.hitAv); this.hitAv += (this.hitMax - this.hitAv) * 0.05; }
    this.last = cur; this.chr.fill(0); this.chrN = 0; this.hitMax = 0; let k = 0; for (let j = 1; j < 4; j++) if (this.acc[j] > this.acc[k]) k = j; if (k !== this.bar && this.acc[k] > this.acc[this.bar] * 1.15 + 0.08) this.bar = k;
  }
  /** Tempo and phase from the last 12 s. */
  fit() {
    const t = this.t, L = Math.min(this.i - this.i0, N), x = new Float32Array(L), y = new Float32Array(L), W = 45, m = new Float32Array(L); for (let k = 0; k < L; k++) { const j = mod(this.i - L + 1 + k, N); x[k] = this.x[j]; y[k] = this.y[j]; } let s = 0, c = 0; for (let k = 0; k < L + W; k++) { if (k < L) { s += x[k]; c++; } if (k > 2 * W) { s -= x[k - 2 * W - 1]; c--; } if (k >= W) m[k - W] = s / c; } for (let k = 0; k < L; k++) x[k] = Math.max(0, x[k] - m[k]);
    const mx = Math.min(560, Math.floor(L * 0.6)), A = new Float32Array(mx + 2); let my = 0, X0 = 1e-9, Y0 = 1e-9; for (let k = 0; k < L; k++) my += y[k] / L; const z = y.map((v) => v - my); for (let k = 0; k < L; k++) { X0 += x[k] * x[k]; Y0 += z[k] * z[k]; } for (let g = 28; g <= mx + 1 && g < L; g++) { let v = 0, w = 0; for (let k = g; k < L; k++) { v += x[k] * x[k - g]; w += z[k] * z[k - g]; } A[g] = Math.max(0, (v / X0 + w / Y0) * L / (L - g)); } const at = (g) => { if (g >= mx) return 0; const a = Math.floor(g); return A[a] + (A[a + 1] - A[a]) * (g - a); };
    // a pulse only counts if the bar built on it repeats too: this is what rejects 3:2 and 4:3 mix-ups
    const LV = [[1, 1], [2, 0.7], [4, 1], [8, 0.5]], score = (g) => { let v = 0, w = 0; for (const [k, q] of LV) { if (k * g >= mx) break; v += q * at(k * g); w += q; } return v / w; }; const cur = this.bpm; let best = 0, bs = 0; for (let b = 68; b <= 182; b += 0.5) { const g = 6000 / b, v = score(g) ** 3 * Math.exp(-0.5 * (Math.log2(b / 125) / 0.8) ** 2) * (cur ? 1 + 0.2 * Math.exp(-(((b - cur) / (cur * 0.03)) ** 2)) : 1); if (v > bs) { bs = v; best = b; } } if (!best) return;
    const comb = (z, b, ph) => { const g = 6000 / b; let v = 0, w = 1, n = 0; for (let p = L - 1 - ph; p > 1; p -= g) { const a = Math.floor(p), q = p - a; v += (z[a] * (1 - q) + (z[a + 1] || 0) * q + ((z[a + 2] || 0) + z[a - 1]) * 0.45) * w; n += w; w *= 0.965; } return v / n; };
    const scan = (b) => { const g = 6000 / b; let m0 = -1, p0 = 0, sum = 0; for (let k = 0; k < 36; k++) { const v = comb(x, b, k / 36 * g); sum += v; if (v > m0) { m0 = v; p0 = k / 36 * g; } } return [m0, p0, sum / 36]; }; let r = scan(best), bb = best; for (const d of [-0.4, -0.25, -0.12, 0.12, 0.25, 0.4]) { const q = scan(best + d); if (q[0] > r[0] * 1.004) { r = q; bb = best + d; } }
    const g = 6000 / bb; this.conf += (r[0] / (r[2] + 1e-9) - this.conf) * 0.3; const half = (p) => (p + g / 2) % g, even = (p) => { const m = [0, 0, 0, 0], n = [0, 0, 0, 0]; let q = 0; for (let k = L - 1 - p; k > 2; k -= g, q++) { const a = Math.round(k); m[q % 4] += Math.max(y[a - 2], y[a - 1], y[a], y[a + 1] || 0, y[a + 2] || 0); n[q % 4]++; } return m.reduce((s, v, j) => s + Math.sqrt(v / Math.max(1, n[j])), 0); }, ev = (p) => { const a = even(p), b = even(half(p)); return 2 * (a - b) / (a + b + 1e-6); };
    if (!cur) { this.bpm = bb; this.tb = t; this.b0 = 0; this.born = t; if (ev(r[1]) < 0) r[1] = half(r[1]); this.snap(r[1]); return; }
    const near = Math.abs(bb - cur) / cur; if (near < 0.035) { this.retime(cur + (bb - cur) * 0.22); this.votes = 0; } else if (this.cand && Math.abs(bb - this.cand) / bb < 0.03) { const oct = Math.abs(Math.abs(Math.log2(bb / cur)) - 1) < 0.05; if (++this.votes >= (t - this.born < 14 ? 3 : oct ? 45 : 7)) { this.retime(bb); this.votes = 0; if (ev(r[1]) < 0) r[1] = half(r[1]); this.snap(r[1]); this.I = 0; this.born = t; this.acc.fill(0); } return; } else { this.cand = bb; this.votes = 1; return; }
    // the strongest pulse may sit on the off-beat (open hats, pumping bass): trust kicks and snares over time instead
    const e = wrap(this.at(t) - r[1] / g), off = Math.abs(e) > 0.33, fine = off ? wrap(e - 0.5) : e, age = t - this.born; if (Math.abs(fine) > 0.17) { if (++this.miss > 5) { if (ev(r[1]) < 0) r[1] = half(r[1]); this.snap(r[1]); this.I = 0; } return; } this.miss = 0; this.b0 -= fine * (age < 8 ? 0.5 : 0.22);
    const ph = fr(this.at(t)) * g; this.I = clamp(this.I * 0.987 + ev(ph) * 0.35, -1.6, 1.6); if (this.I < -Math.min(0.75, 0.12 + age * 0.03)) { this.b0 += 0.5; this.I *= -0.6; }
  }
  at(t) { return this.b0 + (t - this.tb) * this.bpm / 60; }
  retime(bpm) { this.b0 = this.at(this.t); this.tb = this.t; this.bpm = bpm; }
  snap(ph) { this.b0 -= wrap(this.at(this.t - ph / R)); this.miss = 0; }
}

// ---- remembering a song: four band levels, 50 times a second, in half-decibel steps. No sound is kept.
export const FPS = 50;
const pack = (e) => clamp(Math.round((20 * Math.log10(e + 1e-6) + 110) * 2), 0, 255), level = (v) => 10 ** ((v / 2 - 110) / 20);
export class Tape {
  constructor() { this.d = []; this.half = null; this.t0 = null; }
  push(f) { if (this.t0 === null) this.t0 = f[0]; if (!this.half) { this.half = f.slice(1, 5); return; } for (let b = 0; b < 4; b++) this.d.push(pack(Math.sqrt((this.half[b] ** 2 + f[b + 1] ** 2) / 2))); this.half = null; }
  get n() { return this.d.length / 4; } get dur() { return this.n / FPS; }
}
/** Tempo, sections and a full lighting script from a tape. `analyse` and `script` are shared with uploaded files. */
export function learn(data, meta, { analyse, autoScript }) {
  const n = data.length / 4, lo = new Float32Array(n), hi = new Float32Array(n); for (let i = 0; i < n; i++) { lo[i] = Math.log(1e-5 + level(data[i * 4]) + level(data[i * 4 + 1]) * 0.6); hi[i] = Math.log(1e-5 + level(data[i * 4 + 2]) + level(data[i * 4 + 3])); } const r = analyse(lo, hi, FPS, n / FPS);
  return { ...meta, user: true, heard: true, bpm: r.bpm, offset: r.offset, bars: r.bars, env: data, dur: n / FPS, ...autoScript(r, meta.id) };
}
/** Waveform for the timeline: peak and loudness pairs, like peaks() makes from a buffer. */
export function tapePeaks(data, n = 900) { const N = data.length / 4, o = new Float32Array(n * 2); let top = 1e-6; for (let i = 0; i < n; i++) { let m = 0, s = 0, c = 0; for (let k = Math.floor(i * N / n); k < Math.max(Math.floor((i + 1) * N / n), Math.floor(i * N / n) + 1) && k < N; k++) { const v = level(data[k * 4]) + level(data[k * 4 + 1]) + level(data[k * 4 + 2]) * 1.5 + level(data[k * 4 + 3]); m = Math.max(m, v); s += v; c++; } o[i * 2] = m; o[i * 2 + 1] = s / Math.max(1, c); top = Math.max(top, m); } for (let i = 0; i < n * 2; i++) o[i] *= 0.55 / top; return o; }
/** 64 display bands for a song we only remember: interpolate the four stored levels. */
export function tapeBands(track, time, dt, out) {
  const d = track.env, i = clamp(Math.floor(time * FPS), 0, d.length / 4 - 1), top = (track.top ??= [0, 1, 2, 3].map((b) => { let m = 0; for (let k = b; k < d.length; k += 4) m = Math.max(m, d[k]); return m; })), v = [0, 1, 2, 3].map((b) => clamp(1 - (top[b] - d[i * 4 + b]) / 44, 0, 1) ** 2);
  for (let k = 0; k < 64; k++) { const x = k / 63 * 3, a = Math.min(2, Math.floor(x)), e = (v[a] + (v[a + 1] - v[a]) * (x - a)) * (0.72 + 0.28 * Math.sin(k * 2.3 + time * (3 + k % 5))); out[k] += (e - out[k]) * (1 - Math.exp(-dt * (e > out[k] ? 34 : 9))); } return true;
}

const onsets = (d, from, n) => { const o = new Float32Array(n), w = [1, 0.9, 1.1, 0.7]; for (let i = Math.max(0, 1 - from); i < n; i++) { const p = (from + i) * 4; let s = 0; for (let b = 0; b < 4; b++) s += Math.min(24, Math.max(0, d[p + b] - d[p + b - 4])) * w[b]; o[i] = s; } const q = new Float32Array(n); for (let i = 0; i < n; i++) q[i] = 0.5 * o[i] + 0.25 * ((o[i - 1] || 0) + (o[i + 1] || 0)); return q; };
/** Finds our place in a remembered song by sliding the last nine seconds of onsets along it. */
export class Follower {
  constructor(data) { this.n = data.length / 4; this.o = onsets(data, 0, this.n); const n = this.n; this.s1 = new Float64Array(n + 1); this.s2 = new Float64Array(n + 1); for (let i = 0; i < n; i++) { this.s1[i + 1] = this.s1[i] + this.o[i]; this.s2[i + 1] = this.s2[i] + this.o[i] ** 2; } }
  /** tape: what was just heard. expect: likely position in seconds, or null. Returns {pos, c} for the newest frame. */
  find(tape, { from = 0, to = Infinity, expect = null, W = 450 } = {}) {
    const m = tape.n; W = Math.min(W, m - 1, this.n - 1); if (W < 200) return null; const q = onsets(tape.d, m - W, W); let a = 0, v = 0; for (const x of q) a += x / W; for (let i = 0; i < W; i++) { q[i] -= a; v += q[i] * q[i]; } if (v < 1e-3) return null;
    const lo = Math.max(0, Math.floor(from)), hi = Math.min(this.n - W, Math.ceil(to)), c = []; let best = -1; for (let j = lo; j <= hi; j++) { const s = this.s1[j + W] - this.s1[j], e = this.s2[j + W] - this.s2[j] - s * s / W; if (e < 1e-3) { c.push(0); continue; } let p = 0; for (let k = 0; k < W; k++) p += q[k] * this.o[j + k]; const r = p / Math.sqrt(v * e); c.push(r); if (r > best) best = r; }
    let pick = -1, near = Infinity; for (let i = 0; i < c.length; i++) { if (c[i] < best - 0.07 || c[i] < (c[i - 1] ?? -1) || c[i] < (c[i + 1] ?? -1)) continue; const d = expect === null ? i : Math.abs((lo + i + W) / FPS - expect); if (d < near) { near = d; pick = i; } } if (pick < 0) return null; const l = c[pick - 1] ?? c[pick], r = c[pick + 1] ?? c[pick], den = l - 2 * c[pick] + r; return { pos: (lo + pick + W + (den ? clamp(0.5 * (l - r) / den, -0.5, 0.5) : 0)) / FPS, c: c[pick] };
  }
}

// ---- the director
const CALM = ['space', 'ocean', 'petal', 'ink'], MID = ['city', 'synth', 'crystal', 'chrome', 'pop'], HOT = ['drop', 'fire', 'epic', 'rave', 'gold', 'drop'], FORMS = ['v', 'line', 'circle', 'tri', 'diamond', 'split'];
const RAW = { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, oops = (n) => Object.assign(new Error(n), { name: n });
const LEAD = 0.065;                                           // hearing, analysis and screen delay, made up for by looking ahead

export class Live {
  constructor(show, music) { this.show = show; this.m = music; this.on = false; }
  static can(kind) { const d = navigator.mediaDevices; return kind !== 'mic' ? !!d?.getDisplayMedia : !!d?.getUserMedia; }
  /** Ask for a source: 'mic', 'tab' (this tab) or 'other' (another tab, with its picture). */
  static async grab(kind, silent) {
    if (!Live.can(kind)) throw oops('NotSupportedError'); const d = navigator.mediaDevices; if (kind === 'mic') return d.getUserMedia({ audio: RAW }); const audio = { ...RAW, suppressLocalAudioPlayback: false }, st = await d.getDisplayMedia(kind === 'tab' ? { video: true, audio, preferCurrentTab: true, selfBrowserSurface: 'include', systemAudio: 'include' } : { video: { frameRate: { ideal: 30 }, width: { ideal: 1920 } }, audio, selfBrowserSurface: 'exclude', systemAudio: 'include' });
    if (!silent && !st.getAudioTracks().length) { st.getTracks().forEach((t) => t.stop()); throw oops('NoTabAudio'); } return st;
  }
  /** kind: 'mic', 'tab' (sound of this tab) or 'other' (sound and picture of another tab). track: the song being heard; it is remembered under its id. */
  async start(kind, track, given) {
    const m = this.m; await m.unlock(); const st = given || (await Live.grab(kind));
    this.stop(); const c = m.ctx; if (c.state !== 'running') await c.resume(); this.kind = kind; this.stream = st; const src = (this.src = c.createMediaStreamSource(st)), an = (this.an = c.createAnalyser()); an.fftSize = 2048; an.smoothingTimeConstant = 0.55; an.minDecibels = -100; an.maxDecibels = -25; src.connect(an); this.zero = c.createGain(); this.zero.gain.value = 0; this.zero.connect(c.destination); await this.wire(c, src);
    this.on = true; m.ears = an; m.mute(true); this.fresh(track); st.getAudioTracks()[0].addEventListener('ended', () => this.on && this.stream === st && this.onlost?.()); return true;
  }
  async wire(c, src) {
    try { await (Live.mod ??= c.audioWorklet.addModule(new URL('ears.js', import.meta.url).href)); const n = (this.node = new AudioWorkletNode(c, 'ears')); n.port.onmessage = (e) => { const d = e.data; for (let i = 0; i < d.length; i += FRAME) this.hear(d.subarray(i, i + FRAME)); }; src.connect(n).connect(this.zero); }
    catch (e) { console.warn('worklet', e.message); Live.mod = null; const E = new Ears(c.sampleRate), n = (this.node = c.createScriptProcessor(1024, 1, 1)); n.onaudioprocess = (e) => { const x = e.inputBuffer.getChannelData(0), t = c.currentTime - x.length / c.sampleRate; E.feed(x, (f, i) => { f[0] = t + i / c.sampleRate; this.hear(f); }); }; src.connect(n).connect(this.zero); }
  }
  fresh(track) {
    this.track = track; this.tr = new BeatTracker(); this.tape = new Tape(); this.done = !!track.env && !track.partial; this.follower = track.env ? new Follower(track.env) : null; this.locked = false; this.D = 0; this.fails = 0; this.nextFind = 0; this.beats = 0; this.bpm = 120; this.t = 0; this.hist = []; this.marks = []; this.drops = 0; this.lastDrop = -20; this.armed = 0; this.low = 0; this.fastBass = 0; this.cls = null; this.since = -99; this.lastBar = null; this.state = 'wait';
    let h = 7; for (const ch of String(track.id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; this.k = { CALM: h % 4, MID: (h >> 3) % 5, HOT: (h >> 6) % 6, fx: 0, form: (h >> 9) % 6 };
  }
  stop() {
    if (!this.on) return; this.on = false; this.locked = false; const kept = this.show.picture?.getVideoTracks()[0]; this.stream.getTracks().filter((t) => t !== kept).forEach((t) => t.stop()); try { this.src.disconnect(); this.node.port?.postMessage(0); this.node.disconnect(); this.zero.disconnect(); } catch {} this.m.ears = null; this.m.mute(false); this.finish(!this.tr.silent); }
  /** Audio thread to here, also while the page is hidden. */
  hear(f) {
    if (!this.on) return; const T = this.tr, t = f[0]; T.push(f); this.now = t; const quiet = T.silent; if (quiet) { if (this.tape.n && T.quiet > 1.5 && this.tape.dur < 45 && !this.done) this.tape = new Tape(); if (T.quiet > 3.5 && this.tape.n) this.finish(); if (this.locked && T.quiet > 3.5) this.unlock(); } if (T.heard && T.quiet < 1.5) this.tape.push(f);
    if (this.follower && t > this.nextFind) this.locate(t);
    // a drop: the low end drops out, then slams back in
    this.fastBass += (f[1] + f[2] - this.fastBass) * 0.25; const r = this.fastBass / (T.bassLong + 1e-6); if (r < 0.5) this.low += 0.01; else this.low = Math.max(0, this.low - 0.03); if (this.low > 0.7) this.armed = t; if (r > 1.05 && this.armed && t - this.armed < 1.5 && t - this.lastDrop > 8 && T.bpm && !quiet) { this.armed = 0; this.low = 0; this.lastDrop = t; this.drops++; const b = T.at(t - 0.03); if (Math.abs(wrap(b)) < 0.22) { const k = mod(Math.round(b), 4); T.acc[k] += Math.max(...T.acc) * 0.6 + 0.5; T.bar = k; } }
  }
  /** Song over (or stopped): keep it if we heard enough of it. */
  finish(cut = false) { const p = this.tape, t = this.track; this.tape = new Tape(); if (this.done || p.dur < 50 || (t.env && p.dur < t.dur + 3)) return; this.done = !cut; t.partial = cut; this.onlearn?.(t, Uint8Array.from(p.d)); }
  remember(track) { this.follower = new Follower(track.env); this.nextFind = 0; }
  locate(t) {
    const p = this.tape; if (this.locked) { this.nextFind = t + 1.5; const g = t - this.D, r = this.follower.find(p, { from: (g - 0.24) * FPS - 450, to: (g + 0.24) * FPS - 450 }); if (r && r.c > 0.32) { this.fails = 0; this.D += clamp(g - r.pos, -0.2, 0.2) * 0.3; } else if (++this.fails > 3) { const w = this.follower.find(p, { expect: g }); if (w && w.c > 0.5) { this.D = t - w.pos; this.fails = 0; } else if (this.fails > 6 || g > this.track.dur + 1) this.unlock(); } return; }
    this.nextFind = t + 0.7; if (p.dur < 5) return; const r = this.follower.find(p, { expect: p.dur }); if (r && r.c > 0.5) { if (this.cand && Math.abs(this.cand - (t - r.pos)) < 0.06) { this.D = t - r.pos; this.locked = true; this.fails = 0; this.cand = null; this.onlock?.(true); } else this.cand = t - r.pos; } else this.cand = null;
  }
  /** The operator taps the tempo or halves it: believe them. */
  tap(bpm, now) { const T = this.tr; if (!T.bpm) { T.bpm = bpm; T.tb = T.t; T.b0 = 0; } T.retime(bpm); if (now) T.b0 = Math.round(T.b0); T.votes = 0; T.I = 1.6; T.born = T.t - 60; }
  unlock() { this.locked = false; this.cand = null; this.cls = null; this.onlock?.(false); }
  /** Transport for a remembered song followed by ear: the video keeps the time, we read it. */
  transport() { const L = this; return { by: 'ear', get playing() { return L.on && L.locked; }, get time() { return L.locked ? clamp(L.m.ctx.currentTime - L.D + LEAD, 0, L.track.dur) : L.last || 0; }, get dur() { return L.track.dur; }, play() {}, pause() {}, seek() {}, bands: () => false }; }
  get energy() { const T = this.tr, a = this.tape.dur; return this.t - this.dropT < 9 ? 1 : Math.min(T.energy, a < 28 ? 0.62 : 0.62 + (a - 28) / 40); }
  tick(dt) {
    const T = this.tr, t = this.m.ctx.currentTime; this.t += dt; if (this.locked) this.last = t - this.D; this.state = this.locked ? 'follow' : !T.heard ? 'wait' : T.silent ? 'quiet' : T.bpm ? 'on' : 'lock';
    if (T.bpm) { const b = T.at(t + LEAD) - T.bar, s = T.bpm / 60; this.bpm = T.bpm; this.beats = Math.abs(b - this.beats) > 0.6 ? b : this.beats + dt * s + (b - this.beats - dt * s) * (1 - Math.exp(-dt * 14)); } else this.beats += dt * 2;
    if (this.drops !== this.seen) { if (this.seen !== undefined) { this.dropT = this.t; if (!this.locked) this.drop(); } this.seen = this.drops; }
    if (!this.hAt || this.t - this.hAt > 0.12) { this.hAt = this.t; this.hist.push([this.t, T.silent ? 0 : this.energy, clamp(T.fast / (T.top + 1e-6) * 0.8, 0, 1)]); while (this.t - this.hist[0][0] > 42) this.hist.shift(); while (this.marks[1] && this.t - this.marks[1][0] > 42) this.marks.shift(); }
  }
  pick(set, name) { let s; do s = set[this.k[name]++ % set.length]; while (s === this.show.scene && set.length > 1); return s; }
  go(scene, fade, perf) { this.show.runScene({ scene, fade, set: { perf: { zone: 'auto', members: 7, ...perf } } }, fade); this.since = this.lastBar; this.marks.push([this.t, scene]); }
  drop() {
    const s = this.show, F = s.e.fx; if (s.auto.scene) { this.cls = 'HOT'; this.go(this.pick(HOT, 'HOT'), 0, { dance: 'pop', dancers: 52, form: FORMS[this.k.form++ % 6] }); } if (s.auto.fx) { F.fire('co2'); F.fire('pyro', { n: 8 }); this.k.fx++ % 2 ? F.fire('flame') : F.fire('confetti', { kind: s.scene === 'gold' ? 0 : 2 }); } if (s.auto.cam && s.e.camera.mode === 'auto') s.e.camera.cut('foh', Math.random()); }
  /** Called on every bar line while no remembered script is in charge. */
  bar(b) {
    const T = this.tr, s = this.show, F = s.e.fx, was = this.cls; this.lastBar = b; if (T.silent) { if (was !== 'QUIET') { this.cls = 'QUIET'; if (s.auto.scene && T.heard) this.go('dark', 2, { dance: 'idle', dancers: 0 }); } return; } if (!T.bpm) return;
    const e = this.energy, since = b - this.since, next = e > (was === 'HOT' ? 0.54 : 0.7) ? 'HOT' : e > (was === 'CALM' ? 0.36 : 0.24) ? 'MID' : 'CALM', moved = next !== was; if (!was || was === 'QUIET' || (moved && since >= 2) || since >= (next === 'CALM' ? 12 : 8)) {
      this.cls = next; if (s.auto.scene) this.go(this.pick({ CALM, MID, HOT }[next], next), next === 'HOT' ? 0.05 : 1.4, { dance: next === 'CALM' ? 'slow' : this.k.form % 3 === 2 ? 'hip' : 'pop', dancers: next === 'CALM' ? 30 : next === 'MID' ? 42 : 52, form: FORMS[this.k.form++ % 6] }); if (s.auto.fx && next === 'HOT' && was !== 'HOT') { F.fire('co2'); F.fire('flame'); } }
    else if (s.auto.fx && next === 'HOT' && b % 4 === 0) [() => F.fire('flame'), () => F.fire('co2'), () => F.fire('spark', { dur: 3 }), () => F.fire('flame', { dur: 0.9 })][this.k.fx++ % 4](); else if (s.auto.fx && next === 'MID' && b % 8 === 0) F.fire('spark', { dur: 2 });
  }
}
