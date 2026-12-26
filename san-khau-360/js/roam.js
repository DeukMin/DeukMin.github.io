// Moving through the hall in person: fly or walk with WASD, drag (or a captured mouse) to look, a thumb stick on touch screens.
import { V } from './gl.js';
import { H, RC, WALL, TIERS } from './stage.js';
import { SPEAKERS, TOWER } from './layout.js';

const EYE = 1.68, TOWERS = SPEAKERS, ease = (k, dt) => 1 - Math.exp(-dt * k), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const MOVE = { KeyW: [0, 1, 0], KeyS: [0, -1, 0], KeyA: [-1, 0, 0], KeyD: [1, 0, 0], KeyE: [0, 0, 1], KeyQ: [0, 0, -1] };
// a Vietnamese input method may turn a held W into ư, D into đ and so on, and drop the key code
const TYPED = { w: 'KeyW', 'ư': 'KeyW', a: 'KeyA', 'â': 'KeyA', 'ă': 'KeyA', s: 'KeyS', d: 'KeyD', 'đ': 'KeyD', q: 'KeyQ', e: 'KeyE', 'ê': 'KeyE' };
export const moveCode = (e) => (e.code in MOVE ? e.code : !e.code || e.code === 'Unidentified' ? TYPED[e.key?.toLowerCase()] : undefined);

export class Roam {
  constructor(stage) { this.stage = stage; this.keys = new Map(); this.fast = false; this.stick = [0, 0]; this.lift = 0; this.speed = 1; this.p = V(); this.v = V(); this.yaw = this.toYaw = 0; this.pitch = this.toPitch = 0; this.walk = false; this.fall = 0; this.stride = 0; this.landing = false; }
  /** Take over from wherever the camera is now. */
  begin(pos, look, walk) { this.p.copy(pos); const d = V().subVectors(look, pos).normalize(); this.yaw = this.toYaw = Math.atan2(d.x, -d.z); this.pitch = this.toPitch = Math.asin(clamp(d.y, -1, 1)); this.v.set(0, 0, 0); this.setWalk(walk); }
  setWalk(on) { this.walk = on; this.fall = 0; this.landing = on; if (on) { this.toPitch = clamp(this.toPitch, -0.35, 0.5); const r = Math.hypot(this.p.x, this.p.z); if (r > 100) this.p.multiplyScalar(100 / r); } }
  press(code, down, typed) { if (down) this.keys.set(code, typed ? performance.now() : Infinity); else this.keys.delete(code); }
  clear() { this.keys.clear(); this.fast = false; this.stick = [0, 0]; this.lift = 0; }
  get busy() { return this.keys.size > 0 || this.stick[0] || this.stick[1] || this.lift; }
  look(dx, dy) { this.toYaw += dx; this.toPitch = clamp(this.toPitch + dy, -1.5, 1.5); }
  /** What you would stand on at (x, z): floor, decks, stairs, runway or stands. */
  ground(x, z) {
    const r = Math.hypot(x, z); if (this.stage.on(x, z)) return this.stage.height(x, z);
    for (const [r0, y0, r1, y1] of TIERS) if (r >= r0 && r <= r1) return y0 + (y1 - y0) * (r - r0) / (r1 - r0); return r > 102.5 ? 39 : r > 87.6 ? 23 : r > 73.5 ? 11.4 : 0;
  }
  /** Walking stops at big drops, LED panels at head height and the speaker towers. */
  free(x0, z0, x, z) {
    if (Math.hypot(x, z) > 101.5) return false; const g = this.ground(x, z); if (Math.abs(g - this.ground(x0, z0)) > 3.3) return false; for (const [tx, tz] of [[TOWER.x - 3.6, TOWER.z], [TOWER.x + 3.6, TOWER.z]]) if (Math.hypot(Math.abs(x) - tx, z - tz) < 0.9 && Math.hypot(Math.abs(x0) - tx, z0 - tz) >= 0.9) return false; for (const [tx, tz] of TOWERS) if (Math.hypot(x - tx, z - tz) < 1.7 && Math.hypot(x0 - tx, z0 - tz) >= 1.7) return false;
    const w = (px, pz) => Math.hypot(px, pz - WALL.zc) - WALL.R, a = Math.atan2(x, WALL.zc - z); return !(Math.abs(a) < WALL.phi && w(x0, z0) * w(x, z) <= 0 && g + EYE + 0.25 > WALL.y0); }
  update(dt, pos, at, calm) {
    const now = performance.now(); for (const [k, t] of this.keys) if (now - t > 650) this.keys.delete(k); let sx = this.stick[0], fw = this.stick[1], up = this.lift; for (const k of this.keys.keys()) { const m = MOVE[k]; sx += m[0]; fw += m[1]; up += m[2]; }
    this.yaw += (this.toYaw - this.yaw) * ease(26, dt); this.pitch += (this.toPitch - this.pitch) * ease(26, dt); const s = Math.sin(this.yaw), c = Math.cos(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), p = this.p, v = this.v, w = V();
    if (this.walk) w.set(s * fw + c * sx, 0, -c * fw + s * sx); else w.set(s * cp * fw + c * sx, sp * fw + up, -c * cp * fw + s * sx); if (w.lengthSq() > 1) w.normalize(); w.multiplyScalar((this.walk ? 5 : 13) * this.speed * (this.fast ? (this.walk ? 2.4 : 3) : 1)); v.lerp(w, ease(this.busy ? 8 : 5.5, dt));
    if (this.walk) {
      let x = p.x + v.x * dt, z = p.z + v.z * dt; if (!this.free(p.x, p.z, x, z)) { if (this.free(p.x, p.z, x, p.z)) z = p.z; else if (this.free(p.x, p.z, p.x, z)) x = p.x; else { x = p.x; z = p.z; } } const go = Math.hypot(x - p.x, z - p.z); p.x = x; p.z = z; const y = this.ground(x, z) + EYE;
      if (this.landing) { p.y += (y - p.y) * ease(5, dt); if (Math.abs(y - p.y) < 0.06) this.landing = false; } else if (p.y > y + 0.03) { this.fall += 17 * dt; p.y = Math.max(y, p.y - this.fall * dt); } else { this.fall = 0; p.y += (y - p.y) * ease(13, dt); } this.stride += go * 0.62;
    } else { p.addScaledVector(v, dt); const r = Math.hypot(p.x, p.z), R = 103; if (r > R) { p.x *= R / r; p.z *= R / r; } const q = Math.min(1, (Math.min(r, R) + 1.5) / 105) ** 1.25, top = 39 + 27 * Math.sqrt(1 - q * q) - 1.2; p.y = clamp(p.y, this.ground(p.x, p.z) + 0.45, Math.max(top, this.ground(p.x, p.z) + 0.5)); }
    const bob = this.walk && !calm ? Math.sin(this.stride * 6.2832) * 0.028 * Math.min(1, v.length() / 3) : 0; pos.set(p.x, p.y + bob, p.z); at.set(p.x + s * cp * 10, p.y + bob + sp * 10, p.z - c * cp * 10);
  }
}
