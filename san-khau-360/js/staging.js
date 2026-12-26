// Who performs where. A plan splits the company over the whole set; routes keep everyone on the decks when they change places.
import { H, RC, MW, NOSE, ISLE, STAIR, TOWER, FLY, deckD, edgeZ } from './layout.js';

export const PLANS = [['auto', 'Tự đổi theo nhạc'], ['cross', 'Khắp sân khấu'], ['parade', 'Diễu hành vòng quanh'], ['solo', 'Mỗi người một khu'], ['center', 'Sân khấu 360°'], ['main', 'Sân khấu chính'], ['front', 'Mũi sân khấu'], ['wings', 'Hai cánh']];
// m: where each member goes, in order (the last ones repeat); d: shares of the dancers per area
const P = {
  cross: { m: 'C N L R C C N M L R C C M', d: { C: 12, L: 5, R: 5, N: 5, S: 10, TL: 4, TR: 4, FL: 3, FR: 3 } },
  gather: { m: 'C', d: { C: 12, N: 6, L: 5, R: 5, DL: 4, DR: 4, S: 8, TL: 3, TR: 3, FL: 3, FR: 3 } },
  main: { m: 'M', d: { M: 12, S: 14, TL: 4, TR: 4, DL: 4, DR: 4, L: 4, R: 4, FL: 2, FR: 2 } },
  front: { m: 'N N N RW N RW N RW C C C C C', d: { RW: 8, C: 12, L: 5, R: 5, S: 8, TL: 3, TR: 3, FL: 3, FR: 3 } },
  wings: { m: 'L R L R N L R L R C C C C', d: { L: 6, R: 6, DL: 7, DR: 7, C: 10, N: 5, S: 5, FL: 3, FR: 3 } },
  solo: { m: 'N L R C M TL TR N L R C M C', d: { S: 14, C: 12, DL: 5, DR: 5, L: 3, R: 3 } },
  parade: { m: 'P', d: { P: 36, S: 6, TL: 2, TR: 2, FL: 2, FR: 2 } },
  center: { m: 'C', d: { C: 1 } },
};
const AUTO = { calm: ['solo', 'front', 'wings', 'solo'], mid: ['cross', 'wings', 'parade', 'main', 'front'], hot: ['gather', 'cross', 'main', 'parade', 'cross', 'front'] };
export const AREA = { C: [0, 0, 11], N: [NOSE.x, NOSE.z, 9.5], RW: [0, 22, 9], L: [-ISLE.x, ISLE.z, 10], R: [ISLE.x, ISLE.z, 10], M: [0, -40, 24], S: [0, -46, 26], DL: [-ISLE.x, -25, 14], DR: [ISLE.x, -25, 14], TL: [-TOWER.x, TOWER.z, 7], TR: [TOWER.x, TOWER.z, 7], FL: [-FLY.x, FLY.z, 6], FR: [FLY.x, FLY.z, 6], P: [0, 0, 14] };
export const PERCH = { TL: 1, TR: 1, FL: 1, FR: 1 };

/** Pick the plan for this stretch of music; it holds for eight bars, or until the energy clearly changes. */
export class Director {
  constructor() { this.at = -99; this.cls = ''; this.plan = 'center'; }
  pick(bar, energy, calm) { const c = calm || energy < 0.36 ? 'calm' : energy < 0.72 ? 'mid' : 'hot', k = Math.floor(bar / 8); if (k !== this.k || (c !== this.cls && Math.abs(bar - this.at) >= 4)) { const set = AUTO[c]; let n = set[((k % set.length) + set.length) % set.length]; if (n === this.plan && k !== this.k) n = set[(((k + 1) % set.length) + set.length) % set.length]; this.k = k; this.cls = c; this.at = bar; this.plan = n; } return this.plan; }
}

/** Share n dancers over the areas of a plan, exactly. */
export function shares(plan, n, fly) {
  const d = Object.entries(P[plan].d).filter(([k]) => fly || (k !== 'FL' && k !== 'FR')), T = d.reduce((a, [, v]) => a + v, 0), cap = { TL: 6, TR: 6, FL: 4, FR: 4 }, out = d.map(([k, v]) => { const x = Math.min(n * v / T, cap[k] || 99); return [k, Math.floor(x), x % 1]; }); let left = n - out.reduce((a, q) => a + q[1], 0);
  for (const q of [...out].sort((a, b) => b[2] - a[2])) if (left > 0 && q[1] < (cap[q[0]] || 99)) { q[1]++; left--; } if (left > 0) out[0][1] += left; return out.map(([k, c]) => [k, c]);
}
export const seats = (plan, n) => { const m = P[plan].m.split(' '); return Array.from({ length: n }, (_, i) => m[Math.min(i, m.length - 1)] ); };

// ---- the parade circuit, one lane out and one back along the front runway
const LOOP = (() => { const p = [[0, -37.6], [16, -38], [33, -41.6], [36, -38]]; for (let z = -32; z <= -8; z += 6) p.push([36, z]); p.push([36, -2], [28, -2], [14, -2]); for (let i = 1; i <= 4; i++) { const a = 1.72 - i * 0.38; p.push([Math.sin(a) * 12.4, Math.cos(a) * 12.4]); } p.push([2.2, 15], [2.2, 28]); for (let i = 0; i <= 8; i++) { const a = 2.6 - i * 0.65; p.push([Math.sin(a) * 6, NOSE.z + Math.cos(a) * 6]); } const back = p.slice(1).filter((q) => q[1] < 29).map(([x, z]) => [-x, z]).reverse(); return [...p, ...back]; })();
const LEN = LOOP.map((q, i) => { const n = LOOP[(i + 1) % LOOP.length]; return Math.hypot(n[0] - q[0], n[1] - q[1]); }), TOTAL = LEN.reduce((a, b) => a + b, 0);
export function onLoop(s) { s = ((s % TOTAL) + TOTAL) % TOTAL; for (let i = 0; i < LOOP.length; i++) { if (s <= LEN[i]) { const a = LOOP[i], b = LOOP[(i + 1) % LOOP.length], t = s / LEN[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], b[1] - a[1])]; } s -= LEN[i]; } return [0, -37.6, 0]; }
export const LOOP_LEN = TOTAL;

/** Formation shapes, centred on the area and facing +z. */
export function form(i, n, f, k = 1) {
  const c = (n - 1) / 2; switch (f) { case 'line': return [(i - c) * 1.45 * k, 1.2 * k]; case 'v': { const q = Math.ceil(i / 2), s = i % 2 ? 1 : -1; return [s * q * 1.25 * k, (2.4 - q * 1.05) * k]; } case 'tri': { let r = 0, q = i; while (q > r) { q -= r + 1; r++; } return [(q - r / 2) * 1.6 * k, (2.4 - r * 1.5) * k]; } case 'circle': { const a = i / n * 6.2832, r = Math.max(1.6, n * 0.42) * k; return [Math.sin(a) * r, Math.cos(a) * r, a]; } case 'diamond': { const a = i / n * 6.2832, r = Math.max(1.7, n * 0.38) * k / (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a))); return [Math.sin(a) * r * 1.2, Math.cos(a) * r * 1.2]; } case 'split': { const s = i % 2 ? 1 : -1, q = Math.floor(i / 2); return [s * (1.8 + (q % 2) * 1.3) * k, (2 - q * 1.1) * k]; } case 'runway': return [(i % 2 ? 1 : -1) * 1.1 * (n > 1 ? 1 : 0), 3 - Math.floor(i / 2) * 1.9]; } return [0, 0];
}
/** Spot i of n in an area: [x, z, facing, height or null when the deck decides]. `team` = dancers, who work around the members. */
export function spot(z, i, n, team, f, turn, members, stage) {
  const s = z.endsWith('L') ? -1 : 1; switch (z) {
    case 'C': { if (!team) { const [x, q, a = 0] = form(i, n, f === 'runway' ? 'line' : f), c = Math.cos(turn), g = Math.sin(turn); return [x * c + q * g, -x * g + q * c, a + turn, null]; } const ring = Math.floor(i / 14), cnt = Math.min(14, n - ring * 14), r = Math.min(13.7, members ? 7.9 + ring * 2.2 : 5 + ring * 2.8), a = (i % 14 + (ring % 2) * 0.5) / cnt * 6.2832 - turn * 0.6; return [Math.sin(a) * r, Math.cos(a) * r, f === 'circle' ? a : 0, null]; }
    case 'N': { if (!team) { const [x, q, a = 0] = form(i, n, n > 6 ? 'tri' : f === 'runway' ? 'v' : f, 1); return [x, NOSE.z + 1 + q * 0.8, a, null]; } const a = (i - (n - 1) / 2) / Math.max(n, 7) * 5.6 + (members ? 0 : 0), r = members ? 5.9 : 4.2; return [Math.sin(a) * r, NOSE.z + Math.cos(a) * r, a * 0.7, null]; }
    case 'L': case 'R': { const face = s * 0.62; let x, q, a = 0; if (!team) [x, q, a = 0] = form(i, n, f === 'runway' ? 'v' : f); else { const g = (i + 0.5) / n * 6.2832, r = members ? 5.6 : 3.8; x = Math.sin(g) * r; q = Math.cos(g) * r; } const c = Math.cos(face), g = Math.sin(face); return [s * ISLE.x + x * c + q * g, ISLE.z - x * g + q * c, face + a, null]; }
    case 'RW': { const q = Math.floor(i / 2); return team ? [(i % 2 ? 1 : -1) * 2.7, 17.6 + q * 2.7, (i % 2 ? 1 : -1) * 0.7, null] : [0, 24 - i * 3.6, 0, null]; }
    case 'M': { if (!team) return [(i - (n - 1) / 2) * 3.1, -35.6 - (i % 2) * 1.1 - Math.abs(i - (n - 1) / 2) * 0.18, 0, null]; const half = Math.ceil(n / 2), r = i >= half ? 1 : 0, c = r ? i - half : i, m = r ? n - half : half; return [(c - (m - 1) / 2) * 3.9, -38.2 - r * 1.7, 0, null]; }
    case 'S': { const rows = n > 9 ? 3 : n > 4 ? 2 : 1, r = i % rows, c = Math.floor(i / rows), m = Math.ceil((n - r) / rows), st = [2, 5, 7][r], w = (STAIR.w - st * STAIR.dw) * 0.86; return [m > 1 ? (c / (m - 1) - 0.5) * w : 0, STAIR.z - (st - 0.5) * STAIR.d, 0, null]; }
    case 'DL': case 'DR': return [s * ISLE.x + (i % 2 ? 1 : -1) * 1.2, -13.4 - i * (22 / Math.max(6, n)), s * 1.05, null];
    case 'TL': case 'TR': { const j = i % 3, k = Math.floor(i / 3), y = TOWER.y[2 - j]; const two = n > 3; return [s * TOWER.x + (two ? (k ? 1.5 : -1.5) : 0), TOWER.z + 0.5, s * -0.12, y]; }
    case 'FL': case 'FR': return [s * FLY.x + (i - (n - 1) / 2) * 2.3, FLY.z, s * 0.35, stage.fly[s < 0 ? 0 : 1].position.y + 0.02];
  } return [0, 0, 0, null];
}

// ---- walking routes: a small graph of points on the decks
const G = (() => { const n = [[0, 31], [0, 22], [-29, -2], [29, -2], [-21, -2], [21, -2], [-36, -9], [36, -9], [-36, -24], [36, -24], [-36, -40.6], [36, -40.6], [-31, -41], [31, -41], [-16, -37.4], [16, -37.4], [0, -37.4], [0, -26], [0, -17], [-36, -2], [36, -2], [0, 36]], r0 = n.length; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832; n.push([Math.sin(a) * 12.3, Math.cos(a) * 12.3]); } const e = n.map(() => []), link = (a, b) => { const d = Math.hypot(n[a][0] - n[b][0], n[a][1] - n[b][1]); e[a].push([b, d]); e[b].push([a, d]); };
  for (const [a, b] of [[21, 0], [0, 1], [2, 4], [3, 5], [2, 19], [3, 20], [19, 6], [20, 7], [6, 8], [7, 9], [8, 10], [9, 11], [10, 12], [11, 13], [12, 14], [13, 15], [14, 16], [15, 16], [16, 17], [17, 18]]) link(a, b); for (let i = 0; i < 12; i++) link(r0 + i, r0 + (i + 1) % 12); link(1, r0); link(18, r0 + 6); link(5, r0 + 3); link(4, r0 + 9); return { n, e }; })();
const near = (x, z) => { let b = 0, m = 1e9; G.n.forEach(([a, c], i) => { const d = Math.hypot(a - x, c - z); if (d < m) { m = d; b = i; } }); return b; };
const inC = (x, z) => Math.hypot(x, z) < 9.8;
/** A straight run that stays on the decks and does not climb over the lifts. */
export function clear(x0, z0, x1, z1) { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / 0.8), c = inC(x0, z0) || inC(x1, z1); for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; if (deckD(x, z) > -0.35 || (!c && inC(x, z))) return false; } return true; }
export function route(x0, z0, x1, z1, lane = 0) {
  if (clear(x0, z0, x1, z1)) return []; const a = near(x0, z0), b = near(x1, z1), D = G.n.map(() => 1e9), from = [], todo = new Set([a]); D[a] = 0; while (todo.size) { let u = -1; for (const q of todo) if (u < 0 || D[q] < D[u]) u = q; todo.delete(u); if (u === b) break; for (const [v, d] of G.e[u]) if (D[u] + d < D[v]) { D[v] = D[u] + d; from[v] = u; todo.add(v); } }
  let p = []; for (let u = b; u !== undefined; u = from[u]) { p.unshift(G.n[u]); if (u === a) break; } const out = []; let x = x0, z = z0; while (p.length) { let k = 0; for (let i = p.length - 1; i > 0; i--) if (clear(x, z, p[i][0], p[i][1])) { k = i; break; } const q = p[k]; p = p.slice(k + 1); out.push(q); [x, z] = q; if (clear(x, z, x1, z1)) break; }
  return out.map(([px, pz], i) => { const n = out[i + 1] || [x1, z1], m = out[i - 1] || [x0, z0], dx = n[0] - m[0], dz = n[1] - m[1], l = Math.hypot(dx, dz) || 1, X = px + dz / l * lane, Z = pz - dx / l * lane; return i < out.length - 1 && deckD(X, Z) < -0.4 && clear(X, Z, n[0], n[1]) ? [X, Z] : [px, pz]; });
}
