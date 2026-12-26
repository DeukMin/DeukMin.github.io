// Broadcast director: camera shots with slow moves, beat-synced cutting, an orbit camera, and walking or flying (roam.js).
import * as THREE from 'three';
import { V } from './gl.js';
import { Roam } from './roam.js';

const mix = (a, b, t) => a + (b - a) * t, sm = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
// each shot: (seconds since cut, seed, env, p, l) => fov ; writes position p and look-at l
export const SHOTS = {
  foh: { name: 'Toàn cảnh', f: (k, s, e, p, l) => { p.set(Math.sin(k * 0.10 + s * 6) * 6, 13.4 - k * 0.05, 72 - Math.min(k, 20) * 0.6); l.set(0, 14.6, -16); return 53; } },
  high: { name: 'Toàn cảnh cao', f: (k, s, e, p, l) => { const d = s > 0.5 ? 1 : -1; p.set(d * (27 - k * 0.7), 35 + k * 0.12, 68); l.set(0, 8, -12); return 52; } },
  drone: { name: 'Flycam', f: (k, s, e, p, l) => { const a = (s - 0.5) * 2.2 + k * 0.13 * (s > 0.5 ? -1 : 1), R = 58 - Math.min(k, 16) * 0.9; p.set(Math.sin(a) * R, 19 + 6 * Math.sin(k * 0.16 + s * 5), Math.cos(a) * R); l.set(0, 9.5, -10); return 54; } },
  crane: { name: 'Cẩu máy quay', f: (k, s, e, p, l) => { const t = sm(k / 9), d = s > 0.5 ? 1 : -1; p.set(d * mix(10.5, -7, t), mix(3.4, 21, t), mix(50, 40, t)); l.set(0, mix(7.5, 6, t), mix(-6, -6, t)); return mix(54, 48, t); } },
  close: { name: 'Cận cảnh', f: (k, s, e, p, l) => { const a = (e.lead.yaw || 0) * 0.7 + (s - 0.5) * 1.3 + k * 0.07 * (s > 0.5 ? -1 : 1), c = e.lead; p.set(c.x + Math.sin(a) * 6.6, c.y + 1.15 + 0.25 * Math.sin(k * 0.3), c.z + Math.cos(a) * 6.6); l.set(c.x, c.y + 1.18, c.z); return 33; } },
  group: { name: 'Trung cảnh nhóm', f: (k, s, e, p, l) => { const a = (s - 0.5) * 1.2 + k * 0.05 * (s > 0.5 ? -1 : 1) + e.zone.x * 0.012, R = Math.hypot(e.zone.x, e.zone.z) < 6 ? 19 : 15; p.set(e.zone.x + Math.sin(a) * R, e.zone.y + 2.4 + k * 0.06, e.zone.z + Math.cos(a) * R); l.set(e.zone.x, e.zone.y + 2.7, e.zone.z - 4); return 44; } },
  low: { name: 'Góc thấp', f: (k, s, e, p, l) => { const d = s > 0.5 ? 1 : -1; p.set(d * (9.5 - k * 0.35), 2.1, 21); l.set(-d * 0.8, 9.6, -16); return 66; } },
  wing: { name: 'Đảo hai cánh', f: (k, s, e, p, l) => { const d = s > 0.5 ? 1 : -1; p.set(d * (47 - k * 0.3), 3.4 + k * 0.16, 14.5 - k * 0.3); l.set(d * 22, 7.5, -22); return 62; } },
  walkway: { name: 'Dọc cổng vòm', f: (k, s, e, p, l) => { const d = s > 0.5 ? 1 : -1, t = sm(k / 10); p.set(d * 36, 3.1 + t, mix(1, -11, t)); l.set(d * mix(35, 31, t), 5.2, -46); return 58; } },
  nose: { name: 'Mũi sân khấu', f: (k, s, e, p, l) => { const d = s > 0.5 ? 1 : -1; p.set(d * (11 - k * 0.5), 3.4 + k * 0.1, 50.5); l.set(-d * 1.5, 8.4, -8); return 58; } },
  crowd: { name: 'Giữa khán giả', f: (k, s, e, p, l) => { const d = s > 0.5 ? 1 : -1; p.set(d * 13.5 + Math.sin(k * 0.7) * 0.12, 2.42 + Math.sin(k * 1.1) * 0.05, 45.5); l.set(-d * 1.2, 9.8, -14); return 60; } },
  stands: { name: 'Từ khán đài rìa', f: (k, s, e, p, l) => { const d = s > 0.5 ? 1 : -1; p.set(d * 88, 27, 14 + k * 0.4); l.set(-d * 12, 13.5, -20); return 50; } },
  back: { name: 'Nhìn ra khán giả', f: (k, s, e, p, l) => { const d = s > 0.5 ? 1 : -1; p.set(e.zone.x * 0.9 + d * (5.2 - k * 0.22), 5 + k * 0.07, e.zone.z - 10.5); l.set(e.zone.x * 0.5 - d * 1.6, 9.6, 44); return 62; } },
  top: { name: 'Từ nóc dome', f: (k, s, e, p, l) => { const a = k * 0.05 + s * 6; p.set(Math.sin(a) * 8, 60 - k * 0.2, 6 + Math.cos(a) * 4); l.set(0, 0, -7); return 72; } },
  rail: { name: 'Trượt runway', f: (k, s, e, p, l) => { const t = sm(k / 10), d = s > 0.5 ? 1 : -1; p.set(d * 5.8, 3.3, mix(-32, -14, t)); l.set(0, 5, mix(-2, 30, t)); return 58; } },
  gate: { name: 'Ngước cổng sao', f: (k, s, e, p, l) => { p.set(Math.sin(k * 0.1 + s * 5) * 4, 3.8 + k * 0.12, -17 - k * 0.45); l.set(0, 19, -49); return 68; } },
  trophy: { name: 'Cúp', hide: true, f: (k, s, e, p, l) => { const a = -0.5 + k * 0.16; p.set(Math.sin(a) * 9, 7.4, Math.cos(a) * 9); l.set(0, 7.3, 0); return 40; } },
  side: { name: 'Cánh gà', f: (k, s, e, p, l) => { const d = s > 0.5 ? 1 : -1; p.set(d * (55 - k * 0.6), 12, -8 + k * 0.7); l.set(-d * 2, 9, -12); return 56; } },
};
const NEXT = { calm: ['foh', 'drone', 'crane', 'close', 'back', 'group', 'stands', 'close', 'nose', 'crowd'], hot: ['foh', 'group', 'low', 'close', 'drone', 'nose', 'group', 'high', 'wing', 'back', 'rail', 'stands', 'close', 'top', 'walkway', 'crane', 'group', 'gate', 'side', 'crowd'] };

export class Camera {
  constructor(dom, stage) {
    this.roam = new Roam(stage); this.cam = new THREE.PerspectiveCamera(47, 1.78, 0.1, 420); this.relay = [0, 1].map(() => new THREE.PerspectiveCamera(26, 16 / 9, 0.1, 300)); this.rel = [{ t: 9, i: 0, k: 0 }, { t: 9, i: 2, k: 1 }]; this.focus = 0; this.shot = 'foh'; this.k = 0; this.seed = 0.3; this.mode = 'auto'; this.bars = 2; this.p = V(0, 10, 56); this.l = V(0, 11, -16); this.idx = 0; this.shake = 0; this.fovMul = 1;
    this.o = { th: 0, ph: 1.42, r: 58, t: V(0, 8, -6), vth: 0, vph: 0 }; this.dom = dom; this.bind(dom);
  }
  bind(el) {
    const pt = new Map(); let last = null; const o = this.o;
    el.addEventListener('pointerdown', (e) => { if (e.target !== el) return; pt.set(e.pointerId, [e.clientX, e.clientY]); el.setPointerCapture(e.pointerId); last = null; this.moved = 0; this.down = [e.clientX, e.clientY, e.button]; });
    el.addEventListener('pointermove', (e) => { const q = pt.get(e.pointerId); if (!q) return; const dx = e.clientX - q[0], dy = e.clientY - q[1]; pt.set(e.pointerId, [e.clientX, e.clientY]); this.moved += Math.abs(dx) + Math.abs(dy); if (this.moved < 6) return; const s = 2.6 / el.clientHeight; if (this.roaming) { if (pt.size === 1) this.roam.look(-dx * s * 0.62, dy * s * 0.62); return; } if (this.mode !== 'free') this.goFree(); if (pt.size === 1) { if (e.buttons & 2 || e.shiftKey) this.pan(dx, dy); else { o.th -= dx * s; o.ph -= dy * s; o.vth = -dx * s; o.vph = -dy * s; } } else { const v = [...pt.values()], d = Math.hypot(v[0][0] - v[1][0], v[0][1] - v[1][1]); if (last) { o.r *= last.d / Math.max(20, d); this.pan((v[0][0] + v[1][0]) / 2 - last.x, (v[0][1] + v[1][1]) / 2 - last.y); } last = { d, x: (v[0][0] + v[1][0]) / 2, y: (v[0][1] + v[1][1]) / 2 }; } });
    const up = (e) => { if (!pt.delete(e.pointerId)) return; last = null; if (this.moved < 6 && this.ontap && this.down) this.ontap(e, this.down[2]); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', (e) => { pt.delete(e.pointerId); last = null; });
    addEventListener('mousemove', (e) => { if (document.pointerLockElement === el && this.roaming) this.roam.look(e.movementX * 0.0021, -e.movementY * 0.0021); });
    el.addEventListener('wheel', (e) => { e.preventDefault(); if (this.roaming) { const R = this.roam, k = -Math.max(-60, Math.min(60, e.deltaY)) * 0.16; R.v.x += Math.sin(R.yaw) * k; R.v.z -= Math.cos(R.yaw) * k; return; } if (this.mode !== 'free') this.goFree(); o.r *= Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.0022); }, { passive: false }); el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  pan(dx, dy) { const o = this.o, s = o.r * 0.0014; o.t.x += (-dx * Math.cos(o.th)) * s; o.t.z += (dx * Math.sin(o.th)) * s; o.t.y = Math.min(45, Math.max(0.5, o.t.y + dy * s)); }
  get roaming() { return this.mode === 'fly' || this.mode === 'walk'; }
  /** Step into the hall from the current view. */
  goRoam(walk = this.lastWalk ?? false) { if (this.roaming) this.roam.setWalk(walk); else this.roam.begin(this.cam.position, this.l, walk); this.lastWalk = walk; this.mode = walk ? 'walk' : 'fly'; this.onmode?.(this.mode); }
  goFree() { const c = this.cam.position, o = this.o, d = V().subVectors(this.l, c), L = Math.min(48, Math.max(8, d.length() * 0.85)); o.t.copy(c).addScaledVector(d.normalize(), L); o.r = L; o.th = Math.atan2(c.x - o.t.x, c.z - o.t.z); o.ph = Math.acos(Math.min(1, Math.max(-1, (c.y - o.t.y) / L))); this.mode = 'free'; this.onmode?.('free'); }
  cut(id, seed = Math.random()) { this.shot = id; this.k = 0; this.seed = seed; this.focus = Math.floor(Math.random() * 13); if (this.mode !== 'auto') this.mode = 'hold'; this.oncut?.(id); }
  /** Auto-direct: called on every bar line with the section's energy. */
  bar(n, energy) { if (this.mode !== 'auto') return; if (this.lobby) { if (n && n % 6 === 0) this.cut(['foh', 'drone', 'high'][(this.idx = (this.idx + 1) % 3)], 0.3 + 0.4 * Math.random()); return; } const every = energy > 0.75 ? 1 : energy > 0.4 ? 2 : 4; if (n % every) return; const set = energy > 0.55 ? NEXT.hot : NEXT.calm; let id; do { id = set[(this.idx = (this.idx + 1 + Math.floor(Math.random() * 3)) % set.length)]; } while (id === this.shot); this.cut(id); }
  update(dt, env, aspect) {
    this.k += dt; const c = this.cam, o = this.o; let fov = 47; if (this.roaming) { this.roam.update(dt, this.p, this.l, env.calm); fov = this.mode === 'walk' ? 62 : 56; } else if (this.mode === 'free') { o.th += o.vth * 0.0; o.ph = Math.min(3.0, Math.max(0.05, o.ph)); o.r = Math.min(110, Math.max(1.5, o.r)); const s = Math.sin(o.ph); this.p.set(o.t.x + o.r * s * Math.sin(o.th), Math.max(0.6, o.t.y + o.r * Math.cos(o.ph)), o.t.z + o.r * s * Math.cos(o.th)); const R = Math.hypot(this.p.x, this.p.z); if (R > 100) { this.p.x *= 100 / R; this.p.z *= 100 / R; } this.l.copy(o.t); fov = 50; } else fov = (SHOTS[this.shot] || SHOTS.foh).f(this.k, this.seed, env, this.p, this.l);
    const sh = env.shake * 0.05, t = env.time; c.position.set(this.p.x + Math.sin(t * 31) * sh, this.p.y + Math.sin(t * 37 + 1) * sh, this.p.z); c.up.set(0, 1, 0); c.lookAt(this.l.x + Math.sin(t * 27) * sh * 1.5, this.l.y + Math.cos(t * 33) * sh * 1.5, this.l.z);
    if (aspect < 1.5) { const h = 2 * Math.atan(Math.tan(fov * Math.PI / 360) * 1.6), k = 0.72; fov = Math.min(78, 2 * Math.atan(Math.tan(h / 2) / aspect) * 180 / Math.PI * k + fov * (1 - k)); } c.fov = fov * this.fovMul; c.aspect = aspect; c.updateProjectionMatrix(); c.updateMatrixWorld();
    // two relay crews: one stays close on a member for the giant side screens, the other shows full figures and groups
    this.rel.forEach((R, n) => {
      const N = env.nM || 1, m = this.relay[n]; R.t += dt; if (R.t > (n ? 7.5 : 5.5)) { R.t = 0; R.i = (R.i + 1 + n) % N; R.k++; R.s = 0.5 + 0.5 * Math.sin(R.k * 12.9); } const D = env.cast[R.i % N], l = env.nM ? D : env.lead, kind = n ? [1, 2, 0][R.k % 3] : [0, 1, 0, 2, 1][R.k % 5], d = [3.6, 6.4, 13][kind], h = [1.45, 1.05, 2.4][kind], a = (l.yaw || 0) + (R.s - 0.5) * 1.1 + (R.t - 3) * 0.05, y = l.y + h + (kind === 2 ? 0.6 : 0); const P = (R.p ??= V(l.x, y, l.z)), f = R.t === 0 ? 1 : 1 - Math.exp(-dt * 7); P.lerp(V(l.x, l.y + [1.46, 1.02, 1.3][kind], l.z), f); m.position.set(P.x + Math.sin(a) * d, Math.max(y, 2.2), P.z + Math.cos(a) * d); m.lookAt(P); m.fov = [24, 23, 27][kind]; m.updateProjectionMatrix(); m.updateMatrixWorld();
    });
  }
}
