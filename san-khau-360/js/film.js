// The song's own video on the LED screens: runs on the music's clock, crops to the part you want, and lends its colours to the lights.
import * as THREE from 'three';
import { ZONES } from './led.js';

export const FITS = [['mirror', 'Gương hai bên'], ['cover', 'Phủ kín'], ['whole', 'Trọn khung'], ['stretch', 'Kéo giãn']];
/** What the video is decides where it goes: artist footage on the relay screens, stage visuals on the LED set. */
export const USES = [['artist', 'Nghệ sĩ biểu diễn', ['side', 'imag']], ['visual', 'Visual LED', ['wall', 'halo', 'floor', 'blade']], ['all', 'Mọi màn', ['wall', 'halo', 'floor', 'blade', 'side', 'imag']]];
export const guess = (name) => USES[/전광판|무대\s*영상|visual|\bvj\b|led\b|backdrop|background/i.test(name || '') ? 1 : 0][2];
const BASE = { on: true, zones: ['wall', 'halo', 'floor', 'blade'], fit: 'mirror', rect: [0, 0, 1, 1], zoom: 1, y: 0, dim: 1, tint: true, clear: true, trimmed: false };
export const isVideo = (f) => /^video\//.test(f.type) || /\.(mp4|m4v|mov|webm|mkv)$/i.test(f.name);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const hsv = (r, g, b) => { const v = Math.max(r, g, b), d = v - Math.min(r, g, b); let h = 0; if (d > 1e-5) h = v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h / 6, v ? d / v : 0, v]; };
const rgb = (h, s, v) => [5, 3, 1].map((n) => { const k = (n + h * 6) % 6; return v - v * s * clamp(Math.min(k, 4 - k), 0, 1); });
const HUES = 24, gap = (a, b) => { const d = Math.abs(a - b) % HUES; return Math.min(d, HUES - d); };

export class Film {
  constructor(engine, show, music) { this.e = engine; this.show = show; this.m = music; this.v = null; this.tex = null; this.o = { ...BASE }; this.texts = new Set(); this.cv = document.createElement('canvas'); this.cv.width = 40; this.cv.height = 24; this.cx = this.cv.getContext('2d', { willReadFrequently: true }); this.hist = new Float32Array(HUES * 3); this.wt = new Float32Array(HUES); this.main = -1; this.col = [[0.2, 0.3, 1], [0.6, 0.4, 1], [1, 1, 1]]; this.now = this.col.map((c) => [...c]); this.hex = null; engine.film = this; show.on('track', () => this.follow()); show.on('play', () => this.follow()); }
  /** Ready to show: a first frame has arrived (a jump keeps the last one on screen), it belongs to the song that is on, and no award is running. */
  get ready() { return !!this.tex && !this.show.award; }
  get live() { return this.ready && this.o.on; }
  covers(z) { return this.live && this.o.zones.includes(z); }
  get aspect() { return this.v?.videoWidth ? this.v.videoWidth / this.v.videoHeight : 1.78; }
  get cut() { const [, , w, h] = this.o.rect; return this.aspect * w / h; }
  set(o) { Object.assign(this.o, o); if (this.key) try { localStorage.setItem('byeol.film.' + this.key, JSON.stringify(this.o)); } catch {} this.onchange?.(); }

  // ---- sources
  element(src) { const v = document.createElement('video'); v.muted = v.playsInline = true; v.preload = 'auto'; if (typeof src === 'string') v.src = src; else v.srcObject = src; return v; }
  /** Read a video file: resolves once a frame can be shown. */
  probe(url) { return new Promise((ok, no) => { const v = this.element(url); v.onloadeddata = () => (v.videoWidth ? ok(v) : no(new Error('no picture'))); v.onerror = () => no(new Error('codec')); }); }
  follow() {
    const t = this.show.track, want = this.show.picture || t.film || null; if (want === this.src) return; this.close(); if (!want) return; this.src = want; this.stream = typeof want !== 'string'; this.key = t.id; this.o = { ...BASE, zones: [...guess(t.name)], ...(get('byeol.film.' + t.id) || t.filmFirst || {}) }; const v = (this.v = this.element(want)); v.onloadeddata = () => { if (this.v !== v) return; const x = (this.tex = new THREE.VideoTexture(v)); x.generateMipmaps = false; x.minFilter = THREE.LinearFilter; this.onchange?.(); }; if (this.stream) v.play().catch(() => {}); this.main = -1; this.wt.fill(0); this.hist.fill(0);
  }
  close() { if (this.v) { this.v.pause(); this.v.onloadeddata = null; this.v.srcObject = null; this.v.removeAttribute('src'); this.v.load(); } this.tex?.dispose(); this.v = this.tex = this.src = null; this.key = null; this.hex = null; this.texts.clear(); this.onchange?.(); }

  // ---- every frame
  tick(dt) {
    const v = this.v; if (!v) return; if (!this.tex) { /* a shared tab sometimes sends no first picture: ask again */ if (this.stream && !document.hidden) { this.dry = (this.dry || 0) + dt; if (this.dry > 2) { this.dry = 0; this.onstall?.(); const s = v.srcObject; v.srcObject = null; v.srcObject = s; v.play().catch(() => {}); } } return; } this.dry = 0; if (this.stream && v.paused && !this.asking) { this.asking = true; v.play().catch(() => {}).finally(() => (this.asking = false)); } if (!this.stream) this.sync(v); this.t = (this.t || 0) + dt; if (this.live && this.o.tint && this.t > 0.16 && !document.hidden && v.readyState >= 2) { this.t = 0; this.sample(); }
    if (this.live && this.o.tint && this.main >= 0) { const k = 1 - Math.exp(-dt * 4.5); this.hex = this.now.map((c, i) => { for (let j = 0; j < 3; j++) c[j] += (this.col[i][j] - c[j]) * k; return '#' + c.map((x) => Math.round(clamp(x, 0, 1) * 255).toString(16).padStart(2, '0')).join(''); }); } else this.hex = null;
  }
  /** The music leads. Small errors are ironed out by speed, big ones by a jump. */
  sync(v) {
    const t = this.m.time, run = this.m.playing && !this.show.award && this.o.on, end = (v.duration || 1e9) - 0.05, now = performance.now(); if (v.seeking) return; if (!run || t >= end) { if (!v.paused) v.pause(); if (Math.abs(v.currentTime - Math.min(t, end)) > 0.05 && !this.show.award && this.o.on) v.currentTime = Math.min(t, end); return; }
    if (v.paused) { if (Math.abs(v.currentTime - t) > 0.25) v.currentTime = t; if (!this.asking) { this.asking = true; v.play().catch(() => {}).finally(() => (this.asking = false)); } return; } const d = t - v.currentTime; this.drift = d; if (Math.abs(d) > 0.28 && now - (this.jumped || 0) > 700) { this.jumped = now; v.currentTime = t + 0.06; v.playbackRate = 1; } else v.playbackRate = Math.abs(d) < 0.012 ? 1 : 1 + clamp(d * 0.9, -0.08, 0.08);
  }
  /** Two leading hues and a highlight, held steady so the rig does not flicker with every cut. */
  sample() {
    const v = this.v, [x, y, w, h] = this.o.rect, W = v.videoWidth, H = v.videoHeight, c = this.cx; try { c.drawImage(v, x * W, y * H, w * W, h * H, 0, 0, 40, 24); } catch { return; } const d = c.getImageData(0, 0, 40, 24).data, K = 0.72, B = this.wt, S = this.hist; for (let i = 0; i < HUES; i++) { B[i] *= K; S[i * 3] *= K; S[i * 3 + 1] *= K; S[i * 3 + 2] *= K; } let lit = 0, colour = 0;
    for (let i = 0; i < d.length; i += 4) { const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, [hh, s, l] = hsv(r, g, b); lit += l; const q = s * s * l; colour += q; if (q < 0.02) continue; const j = Math.floor(hh * HUES) % HUES; B[j] += q; S[j * 3] += r * q; S[j * 3 + 1] += g * q; S[j * 3 + 2] += b * q; } if (lit / 960 < 0.015) return;                            // a black frame keeps the last colours
    const near = (j) => B[j] + 0.6 * (B[(j + 1) % HUES] + B[(j + HUES - 1) % HUES]), top = (ok) => { let m = -1; for (let j = 0; j < HUES; j++) if (ok(j) && (m < 0 || near(j) > near(m))) m = j; return m; };
    if (colour / Math.max(lit, 1e-3) < 0.035) { this.col = [[0.82, 0.88, 1], [0.55, 0.66, 0.95], [1, 1, 1]]; this.main = Math.max(0, this.main); return; }
    let a = top(() => true); if (this.main >= 0 && near(a) < near(this.main) * 1.3) a = this.main; this.main = a; const b = top((j) => gap(j, a) >= 3), pick = (j, lift = 0) => { let r = 0, g = 0, u = 0; for (const q of [j, (j + 1) % HUES, (j + HUES - 1) % HUES]) { r += S[q * 3]; g += S[q * 3 + 1]; u += S[q * 3 + 2]; } const [hh, s] = hsv(r, g, u); return rgb((hh + lift + 1) % 1, clamp(s * 1.12, 0.5, 0.94), 1); }; const c1 = pick(a), c2 = b >= 0 && near(b) > near(a) * 0.14 ? pick(b) : pick(a, 0.07); this.col = [c1, c2, c1.map((q, i) => 0.62 + 0.38 * (q * 0.6 + c2[i] * 0.4))];
  }
  /** Find black bars from frames spread over the whole video. Returns a crop, or null when there are none. */
  async trim(url) {
    const v = await this.probe(url), w = 160, h = 90, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }), row = new Float32Array(h), col = new Float32Array(w), until = performance.now() + 6000; let n = 0;
    for (let i = 0; i < 14 && performance.now() < until; i++) { await new Promise((ok) => { const f = setTimeout(ok, 1500); v.onseeked = () => { clearTimeout(f); ok(); }; v.currentTime = v.duration * (0.06 + 0.88 * i / 13); }); x.drawImage(v, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data; n++; for (let j = 0; j < h; j++) for (let k = 0; k < w; k++) { const p = (j * w + k) * 4, l = Math.max(d[p], d[p + 1], d[p + 2]); if (l > row[j]) row[j] = l; if (l > col[k]) col[k] = l; } } v.removeAttribute('src'); v.load(); if (n < 5) return null;
    const edge = (a) => { let i = 0, j = a.length - 1; while (i < a.length && a[i] < 26) i++; while (j > i && a[j] < 26) j--; return [i, a.length - 1 - j]; }, bars = (a) => { const [p, q] = edge(a), N = a.length; return Math.abs(p - q) <= Math.max(1, N * 0.025) && p > N * 0.02 && p + q < N * 0.7 ? [(p + 0.6) / N, 1 - (p + q + 1.2) / N] : [0, 1]; }, [y, hh] = bars(row), [xx, ww] = bars(col); return hh < 1 || ww < 1 ? [xx, y, ww, hh] : null;
  }
}
/** What the LED engine needs to draw the film on one zone. */
export const filmUniforms = (f, u, z) => { const [x, y, w, h] = f.o.rect; u.uMap.value = f.tex; u.uMa.value = f.cut; u.uRect.value.set(x, 1 - y - h, w, h); u.uFit.value = FITS.findIndex((q) => q[0] === (ZONES[z].seg ? 'cover' : f.o.fit)); u.uZoom.value = f.o.zoom; u.uY.value = f.o.y; };
