// The ground plan, in metres: every deck, stair, tower and flown platform. One place, used by the set, lights, effects, crowd, walking and dancers.
export const H = 1.5, RC = 15, MW = 39;                          // deck height, centre stage radius, half width of the main stage
export const NOSE = { x: 0, z: 36, r: 8 }, ISLE = { x: 36, z: -2, r: 8.5 };
export const RW = 4, BR = 2.6, DG = 2.7;                          // half widths: runway, bridges to the islands, long side runways
export const LIFTS = [[9.6, 1.1], [6.7, 2.3], [3.8, 3.6]];
export const STAIR = { n: 8, z: -41.2, d: 1.22, h: 0.58, w: 52, dw: 2.6 };
export const TOWER = { x: 30.5, z: -45, w: 6.4, d: 3, y: [6, 10.4, 14.8] };
export const FLY = { x: 19.5, z: 18, w: 8, d: 3.6, y: [39, 10.5] };
export const SPEAKERS = [[34, 25], [18.5, 39.5], [47.5, 11], [47.5, -17]].flatMap(([x, z]) => [[x, z], [-x, z]]);
export const RIG = { R: 34, y: 41 };
export const edgeZ = (x) => -34 - 5.5 * (x / 34) ** 2;

/** Signed distance to the nearest deck edge (negative on a deck). */
export function deckD(px, z) {
  const x = Math.abs(px), box = (a, b, w, d) => Math.max(Math.abs(a) - w, Math.abs(b) - d); let d = Math.hypot(x, z) - RC; d = Math.min(d, Math.hypot(x, z - NOSE.z) - NOSE.r, Math.hypot(x - ISLE.x, z - ISLE.z) - ISLE.r);
  return Math.min(d, box(x, z + 4, RW, 34), box(x - 22, z - ISLE.z, 10, BR), box(x - ISLE.x, z + 24, DG, 18), Math.max(x - MW, z - edgeZ(x), -52 - z));
}
export const DECK = /* glsl */`float deckD(vec2 p){float x=abs(p.x),z=p.y;float d=min(length(p)-${RC}.,min(length(p-vec2(0.,${NOSE.z}.))-${NOSE.r}.,length(vec2(x-${ISLE.x}.,z+${-ISLE.z}.))-${ISLE.r}));
d=min(d,max(x-${RW}.,abs(z+4.)-34.));d=min(d,max(abs(x-22.)-10.,abs(z+${-ISLE.z}.)-${BR}));d=min(d,max(abs(x-${ISLE.x}.)-${DG},abs(z+24.)-18.));return min(d,max(x-${MW}.,max(z+34.+5.5*(x/34.)*(x/34.),-52.-z)));}`;
/** Which step of the grand stair is under (x, z): 0 = none, 1..n. */
export const stepAt = (x, z) => { if (z > STAIR.z) return 0; for (let i = Math.min(STAIR.n, Math.floor((STAIR.z - z) / STAIR.d) + 1); i > 0; i--) if (Math.abs(x) < (STAIR.w - (i - 1) * STAIR.dw) / 2) return i; return 0; };
