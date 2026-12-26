// Playback, live analysis, one-shot effects and tempo detection for uploaded music.
const MUSIC = 'music/';
export class Music {
  constructor() { this.ctx = null; this.buf = null; this.run = false; this.ext = null; this.ears = null; this.muted = false; this.pos = 0; this.vol = 0.85; this.fxVol = 0.7; this.cache = new Map(); this.bands = new Float32Array(64); this.max = new Float32Array(64).fill(40); this.f = { bass: 0, mid: 0, high: 0, level: 0 }; this.sfx = {}; }
  async unlock() {
    if (!this.ctx) { const C = window.AudioContext || window.webkitAudioContext; this.ctx = new C({ latencyHint: 'playback' }); const c = this.ctx; this.master = c.createGain(); this.song = c.createGain(); this.fx = c.createGain(); this.crowd = c.createGain(); this.crowd.gain.value = 0; this.an = c.createAnalyser(); this.an.fftSize = 2048; this.an.smoothingTimeConstant = 0.55; this.bins = new Uint8Array(this.an.frequencyBinCount); this.song.connect(this.an); this.song.connect(this.master); this.fx.connect(this.master); this.crowd.connect(this.fx); this.master.connect(c.destination); this.apply(); this.loadSfx(); }
    if (this.ctx.state !== 'running') await this.ctx.resume();
  }
  apply() { if (!this.ctx) return; const t = this.ctx.currentTime; this.song.gain.setTargetAtTime(this.vol * this.vol, t, 0.02); this.fx.gain.setTargetAtTime(this.fxVol * this.fxVol, t, 0.02); this.master.gain.setTargetAtTime(this.muted ? 0 : 1, t, 0.02); this.ext?.volume?.(this.vol); }
  /** Silence the hall while a microphone is open, or the stage would hear itself. */
  mute(v) { this.muted = v; this.apply(); }
  get playing() { return this.ext ? this.ext.playing : this.run; }
  async bytes(url, onp) {
    const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status); if (!r.body?.getReader) return r.arrayBuffer(); const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onp?.(n); } const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out.buffer;
  }
  async load(id, onp) { if (this.cache.has(id)) return this.cache.get(id); const b = await this.ctx.decodeAudioData(await this.bytes(MUSIC + id + '.mp3', onp)); if (this.cache.size > 2) this.cache.delete(this.cache.keys().next().value); this.cache.set(id, b); return b; }
  async loadSfx() { for (const n of ['crowd', 'cheer', 'roar', 'flame', 'co2', 'spark', 'firework', 'confetti']) try { this.sfx[n] = await this.ctx.decodeAudioData(await this.bytes(MUSIC + 'sfx-' + n + '.mp3')); if (n === 'crowd') this.startCrowd(); } catch (e) { console.warn('sfx', n, e.message); } }
  startCrowd() { const s = this.ctx.createBufferSource(); s.buffer = this.sfx.crowd; s.loop = true; s.connect(this.crowd); s.start(); }
  crowdLevel(v) { if (this.ctx && v >= 0) this.crowd.gain.setTargetAtTime(v, this.ctx.currentTime, 0.6); }
  one(name, gain = 1, rate = 1) { const b = this.sfx[name]; if (!b || !this.ctx) return; const now = this.ctx.currentTime; if (now - (this['_' + name] || 0) < 0.09) return; this['_' + name] = now; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g).connect(this.fx); s.start(); }
  use(buffer) { this.stopSrc(); this.run = false; this.buf = buffer; this.pos = 0; }
  get dur() { return this.ext ? this.ext.dur : this.buf ? this.buf.duration : 0; }
  get time() { return this.ext ? this.ext.time : this.run ? Math.min(this.dur, Math.max(0, this.pos + this.ctx.currentTime - this.t0 - (this.ctx.outputLatency || this.ctx.baseLatency || 0))) : this.pos; }
  stopSrc() { if (this.src) { this.src.onended = null; try { this.src.stop(); } catch {} this.src.disconnect(); this.src = null; } }
  play(at = this.pos) { if (this.ext) return this.ext.play(); if (!this.buf) return; this.stopSrc(); const s = (this.src = this.ctx.createBufferSource()); s.buffer = this.buf; s.connect(this.song); this.pos = Math.min(Math.max(0, at), this.dur - 0.05); this.t0 = this.ctx.currentTime + 0.03; s.start(this.t0, this.pos); this.run = true; s.onended = () => { if (this.src === s) { this.run = false; this.pos = this.dur; this.src = null; this.onend?.(); } }; }
  pause() { if (this.ext) return this.ext.pause(); if (!this.run) return; this.pos = this.time; this.run = false; this.stopSrc(); }
  seek(t) { if (this.ext) return this.ext.seek(t); this.run ? this.play(t) : (this.pos = Math.min(Math.max(0, t), this.dur)); }
  /** 64 log bands into an RGBA byte texture plus smoothed bass / mid / high. */
  analyse(dt, tex, clock) {
    const N = 64, b = this.bands, an = this.ears || (this.run ? this.an : null); if (an) { an.getByteFrequencyData(this.bins); const hz = this.ctx.sampleRate / an.fftSize; for (let i = 0; i < N; i++) { const lo = Math.max(1, Math.floor(32 * Math.pow(2, i / N * 8.9) / hz)), hi = Math.max(lo + 1, Math.floor(32 * Math.pow(2, (i + 1) / N * 8.9) / hz)); let m = 0; for (let k = lo; k < hi && k < this.bins.length; k++) m = Math.max(m, this.bins[k]); this.max[i] = Math.max(this.max[i] * (1 - dt * 0.05), m, 60); const v = Math.pow(m / this.max[i], 2.2); b[i] += (v - b[i]) * (1 - Math.exp(-dt * (v > b[i] ? 38 : 9))); } }
    else if (this.ext?.bands?.(dt, b)) { /* a remembered song brings its own loudness */ }
    else { const fr = clock.beats - Math.floor(clock.beats); for (let i = 0; i < N; i++) { const v = (0.10 + 0.42 * clock.energy * Math.exp(-fr * 3) * Math.exp(-i / 26)) * (0.55 + 0.45 * Math.sin(i * 1.7 + clock.beats * 1.9)); b[i] += (Math.max(0.03, v) - b[i]) * (1 - Math.exp(-dt * 12)); } }
    for (let i = 0; i < N; i++) { const v = Math.min(255, b[i] * 255); tex[i * 4] = v; tex[i * 4 + 3] = 255; } const av = (p, q) => { let s = 0; for (let i = p; i < q; i++) s += b[i]; return s / (q - p); }; const f = this.f; f.bass = av(1, 15); f.mid = av(18, 42); f.high = av(44, 62); f.level = av(0, 64); return f;
  }
}

export function peaks(buf, n = 900) {
  const a = buf.getChannelData(0), b = buf.numberOfChannels > 1 ? buf.getChannelData(1) : a, w = Math.floor(a.length / n), o = new Float32Array(n * 2), st = Math.max(1, Math.floor(w / 160)); for (let i = 0; i < n; i++) { let m = 0, s = 0, c = 0; for (let k = i * w; k < (i + 1) * w; k += st) { const v = Math.abs(a[k] + b[k]) / 2; if (v > m) m = v; s += v * v; c++; } o[i * 2] = m; o[i * 2 + 1] = Math.sqrt(s / c); } return o;
}

/** Tempo, beat phase and energy per bar for any uploaded song. */
export async function detect(buf) {
  const sr = 11025, len = Math.ceil(Math.min(buf.duration, 420) * sr), render = async (type, f) => { const c = new OfflineAudioContext(1, len, sr), s = c.createBufferSource(), q = c.createBiquadFilter(); s.buffer = buf; q.type = type; q.frequency.value = f; s.connect(q).connect(c.destination); s.start(); return (await c.startRendering()).getChannelData(0); };
  const lo = await render('lowpass', 160), hi = await render('highpass', 1800), hop = 128, n = Math.floor(len / hop) - 2, env = (x) => { const e = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < hop * 2; k++) { const v = x[i * hop + k]; s += v * v; } e[i] = Math.log(1e-5 + Math.sqrt(s / hop / 2)); } return e; }; return analyse(env(lo), env(hi), sr / hop, buf.duration);
}

/** Same analysis from log envelopes of the low and high band (used for songs learned by ear). */
export function analyse(el, eh, fps, dur) {
  const n = el.length, on = new Float32Array(n), onl = new Float32Array(n), onh = new Float32Array(n);
  for (let i = 2; i < n; i++) { onl[i] = Math.max(0, el[i] - el[i - 2]); onh[i] = Math.max(0, eh[i] - eh[i - 2]); on[i] = onl[i] + 0.9 * onh[i]; } const W = Math.round(fps * 0.8); let acc = 0; const loc = new Float32Array(n); for (let i = 0; i < n; i++) { acc += on[i]; if (i >= W) acc -= on[i - W]; loc[i] = acc / Math.min(W, i + 1); } for (let i = 0; i < n; i++) on[i] = Math.max(0, on[i] - loc[Math.min(n - 1, i + (W >> 1))]);
  const ac = (lag) => { let s = 0; const a = Math.floor(lag), f = lag - a; for (let i = 0; i + a + 1 < n; i += 1) s += on[i] * (on[i + a] * (1 - f) + on[i + a + 1] * f); return s; }; let best = 120, bs = -1; for (let bpm = 70; bpm <= 178; bpm += 0.5) { const L = 60 / bpm * fps, s = (ac(L) + 0.6 * ac(L * 2) + 0.4 * ac(L * 4)) * Math.exp(-0.5 * (Math.log2(bpm / 122) / 0.55) ** 2); if (s > bs) { bs = s; best = bpm; } }
  const comb = (bpm, ph, src = on) => { const L = 60 / bpm * fps; let s = 0, c = 0; for (let t = ph; t < n - 2; t += L) { const i = Math.floor(t), f = t - i; s += src[i] * (1 - f) + src[i + 1] * f + 0.5 * (src[Math.max(0, i - 1)] + src[i + 2]); c++; } return s / c; }; let r = { s: -1, bpm: best, ph: 0 }; for (const [span, st] of [[1.2, 0.06], [0.08, 0.008]]) { const c0 = r.s < 0 ? best : r.bpm; for (let bpm = c0 - span; bpm <= c0 + span; bpm += st) { const L = 60 / bpm * fps; for (let k = 0; k < 28; k++) { const s = comb(bpm, k / 28 * L); if (s > r.s) r = { s, bpm, ph: k / 28 * L }; } } } { const L = 60 / r.bpm * fps, hit = new Float32Array(n); for (let i = 2; i < n; i++) hit[i] = onh[i] * Math.exp(eh[i]) * 3.2 + onl[i] * Math.exp(el[i]); const a = comb(r.bpm, r.ph, hit), b = comb(r.bpm, (r.ph + L / 2) % L, hit); if (b > a * 1.04) r.ph = (r.ph + L / 2) % L; } const near = Math.round(r.bpm); if (Math.abs(near - r.bpm) < 0.06) r.bpm = near;
  const L = 60 / r.bpm * fps; let dk = 0, ds = -1; for (let k = 0; k < 4; k++) { let s = 0; for (let t = r.ph + k * L; t < n - 1; t += L * 4) s += onl[Math.round(t)] + 0.4 * Math.exp(el[Math.round(t)]) * 6; if (s > ds) { ds = s; dk = k; } } let off = (r.ph + dk * L) / fps; const bar = 240 / r.bpm; while (off - bar >= -0.02) off -= bar; if (off < 0) off += bar * (off < -0.05 ? 1 : 0);
  const bars = Math.max(1, Math.floor((dur - off) / bar)), en = []; for (let b = 0; b < bars; b++) { let s = 0, c = 0; for (let i = Math.max(0, Math.floor((off + b * bar) * fps)); i < (off + (b + 1) * bar) * fps && i < n; i++) { s += Math.exp(el[i]) * 1.6 + Math.exp(eh[i]) * 2.2; c++; } en.push(s / Math.max(1, c)); } const srt = [...en].sort((a, b) => a - b), p10 = srt[Math.floor(bars * 0.08)], p92 = srt[Math.floor(bars * 0.92)] || 1, energy = en.map((v) => Math.min(1, Math.max(0, (v - p10) / (p92 - p10 + 1e-6))));
  return { bpm: Math.round(r.bpm * 100) / 100, offset: Math.max(0, off), bars, energy };
}

/** Split a detected song into parts and write a default lighting script for it. */
export function autoScript(d, id = 'user') {
  const E = d.energy, sm = E.map((_, i) => { let s = 0, c = 0; for (let k = i - 1; k <= i + 2; k++) if (E[k] !== undefined) { s += E[k]; c++; } return s / c; }), parts = []; let last = -9; for (let b = 0; b < d.bars; b++) { if (b % 4) continue; const cur = avg(sm, b, b + 4), prev = avg(sm, b - 4, b); if (b === 0 || (b - last >= 8 && Math.abs(cur - prev) > 0.10) || b - last >= 16 || (b - last >= 4 && Math.abs(cur - prev) > 0.24)) { parts.push([b, '', cur]); last = b; } }
  const lo = ['space', 'ocean', 'petal', 'city'], md = ['synth', 'crystal', 'chrome', 'pop', 'ink', 'city'], hot = ['drop', 'rave', 'fire', 'epic', 'gold', 'drop']; let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; let i0 = h % 4, i1 = h % 6, i2 = 0; const cues = [], fx = [], cam = [[0, 'foh']]; const forms = ['v', 'line', 'circle', 'tri', 'diamond', 'split'];
  parts.forEach(([b, , e], i) => { const T = e > 0.68 ? 'hot' : e > 0.36 ? 'md' : 'lo', s = T === 'hot' ? hot[i2++ % 6] : T === 'md' ? md[i1++ % 6] : lo[i0++ % 4], up = i && e - parts[i - 1][2] > 0.2; parts[i][1] = T === 'hot' ? 'Cao trào' : T === 'md' ? 'Vừa' : 'Lắng'; cues.push([b, s, T === 'hot' ? 0 : 4, { perf: { form: forms[i % 6], dance: T === 'lo' ? 'slow' : i % 3 === 1 ? 'hip' : 'pop', dancers: T === 'lo' ? 30 : T === 'md' ? 42 : 52, members: 7, zone: 'auto' } }]); const end = parts[i + 1]?.[0] ?? d.bars; if (T === 'hot') { fx.push([b, 0, 'co2'], [b, 0, 'pyro', { n: 8 }]); if (up) { fx.push([b, 0, 'confetti', { kind: s === 'gold' ? 0 : 2 }]); cam.push([b, 'foh']); if (b > 1) cues.push([b - 0.25, 'dark', 0.2, {}]); } for (let k = b + 4; k < end; k += 4) fx.push([k, 0, k % 8 ? 'flame' : 'co2']); if (end - b >= 12) cues.push([b + 8, hot[i2++ % 6], 0, {}]); } else if (T === 'md' && end - b >= 12) cues.push([b + 8, md[i1++ % 6], 4, {}]); if (T === 'lo' && i) fx.push([b, 0, 'spark', { dur: 3 }]); });
  cues.sort((a, b) => a[0] - b[0]); return { parts, cues, fx, cam };
}
const avg = (a, p, q) => { let s = 0, c = 0; for (let i = p; i < q; i++) if (a[i] !== undefined) { s += a[i]; c++; } return c ? s / c : 0; };
