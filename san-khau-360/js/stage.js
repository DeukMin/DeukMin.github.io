// The set: dome, stands, 360 centre stage, runway, main stage, LED surfaces and everything that moves on motors.
import * as THREE from 'three';
import { U, use, LIGHT, LIGHT_U, NOISE, Builder, setMaterial, V } from './gl.js';

import { H, RC, MW, NOSE, ISLE, RW, BR, DG, LIFTS, STAIR, TOWER, FLY, SPEAKERS, RIG, edgeZ, deckD, stepAt } from './layout.js';

export { H, RC };
export const WALL = { R: 74, zc: 20, phi: 0.768, y0: 4, h: 32 };
export const wallPos = (u, y, out = V(), dr = 0) => { const a = (u - 0.5) * 2 * WALL.phi, R = WALL.R + dr; return out.set(R * Math.sin(a), y, WALL.zc - R * Math.cos(a)); };
export const LAYER_REFL = 1;                                  // objects mirrored in the stage floor
const TIERS = [[57, 2.4, 73.5, 11.4, 18], [75.4, 14, 87.6, 23, 13], [89.4, 26, 102.5, 39, 14]];
export { TIERS };

const SCREEN_V = /* glsl */`out vec2 vUv;out vec3 vP,vN;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`;
export function screenMaterial(tex, gain, { px = [1, 1], side = THREE.FrontSide, vs = SCREEN_V, uniforms = {}, back = null } = {}) {
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side, uniforms: { map: { value: tex }, uGain: { value: gain }, uPxn: { value: new THREE.Vector2(...px) }, ...use('uFlash', 'uProbe'), ...uniforms }, vertexShader: vs, defines: back ? { BACK: `vec2(${back.map((v) => v.toFixed(1)).join()})` } : {},
    fragmentShader: /* glsl */`precision highp float;in vec2 vUv;in vec3 vP,vN;out vec4 o;uniform sampler2D map,uProbe;uniform float uGain,uFlash;uniform vec2 uPxn;
    void main(){vec3 V=normalize(vP-cameraPosition),N=normalize(vN);float nv=abs(dot(N,V));
      #ifdef BACK
      if(dot(N,V)>0.){vec2 q=vUv*BACK,f=fract(q),e=min(f,1.-f);float w=max(fwidth(q.x),fwidth(q.y));float ed=smoothstep(.035+w,.02,min(e.x,e.y)),rib=smoothstep(.02+w,.0,abs(abs(f.x-.5)-.22));vec3 a=vec3(.030)+.05*ed+.03*rib;float box=step(max(abs(f.x-.5)-.13,abs(f.y-.42)-.17),0.);a=mix(a,vec3(.012),box);vec3 lit=texelFetch(uProbe,ivec2(4,0),0).rgb*.5+texelFetch(uProbe,ivec2(1,0),0).rgb*.10+vec3(.02)+uFlash*.12;vec3 c=a*lit;float d=length((f-vec2(.5,.52))*vec2(1.,1.));c+=vec3(.05,1.,.32)*smoothstep(.022+w,.008,d)*.9*step(.12,fract(sin(dot(floor(q),vec2(12.9,78.2)))*437.5));o=vec4(c,1.);return;}
      #endif
     vec3 c=texture(map,vUv).rgb;c*=c;vec2 q=vUv*uPxn;vec2 w=fwidth(q);float k=1.-smoothstep(.10,.30,max(w.x,w.y));
      if(k>.01){vec2 f=abs(fract(q)-.5);c*=mix(1.,(1.-smoothstep(.30,.48,max(f.x,f.y)))*1.75,k*.8);}
      o=vec4(c*uGain*mix(.5,1.,sqrt(nv))+vec3(.0035)+uFlash*.012,1.);}` });
}

function ringGeo(r, h, seg = 160, inward = false, a0 = 0, a1 = Math.PI * 2) {
  const p = [], n = [], uv = [], ix = [];
  for (let i = 0; i <= seg; i++) { const u = i / seg, a = a0 + (a1 - a0) * u, c = Math.cos(a), s = Math.sin(a), d = inward ? -1 : 1; for (let j = 0; j < 2; j++) { p.push(c * r, (j - 0.5) * h, s * r); n.push(c * d, 0, s * d); uv.push(inward ? u : 1 - u, j); } }
  for (let i = 0; i < seg; i++) { const k = i * 2; inward ? ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3) : ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
}

export class Stage {
  constructor(led) {
    this.led = led; this.group = new THREE.Group(); this.tex = Object.fromEntries(Object.entries(led.zones).map(([k, z]) => [k, z.rt.texture])); const set = (this.setMat = setMaterial());
    this.refl = { uRefl: { value: null }, uReflM: { value: new THREE.Matrix4() }, uReflOn: { value: 1 }, uReflY: { value: H } };
    this.k = { lift: 0, blades: 0, open: 0, turn: 0 };
    this.buildVenue(set); this.buildDecks(set); this.buildWall(set); this.buildGate(set); this.buildHalo(set); this.buildImag(set); this.buildBlades(); this.buildCubes(); this.buildRig(set); this.buildTrophy(); this.buildCrown(set); this.buildTowers(set); this.buildArches(set); this.buildSides(set); this.buildFly(set); this.buildTubes();
  }
  add(m, refl = false, order = 0) { m.frustumCulled = false; if (refl) m.layers.enable(LAYER_REFL); m.renderOrder = order; this.group.add(m); return m; }

  buildVenue(set) {
    // arena floor + stands + dome share one dark material that only shows what light reaches it
    const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...LIGHT_U(), ...use('uNoise', 'uTime', 'uC1', 'uC2'), uStars: { value: 0 } }, vertexShader: 'out vec3 vP,vN;out vec2 vUv;void main(){vP=position;vN=normal;vUv=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader: /* glsl */`precision highp float;in vec3 vP,vN;in vec2 vUv;out vec4 o;${NOISE}${LIGHT}uniform float uTime,uStars;uniform vec3 uC1,uC2;
      void main(){vec3 N=normalize(vN),V=normalize(vP-cameraPosition);if(dot(N,V)>0.)N=-N;float r=length(vP.xz);vec3 alb=vec3(.022);vec3 e=vec3(0.);
        if(vUv.y>=1.&&vUv.y<2.){float row=fract((vUv.y-1.)*vUv.x);alb=mix(vec3(.012),vec3(.05),step(.35,row));}
        else if(vUv.y>=2.){float a=atan(vP.z,vP.x)/6.2831853+.5;float t=vUv.y-2.;float rib=smoothstep(.06,.02,abs(fract(a*48.)-.5)*(1.-t*.8));float ring=smoothstep(.05,.015,abs(fract(t*9.)-.5));alb=vec3(.020)+.055*max(rib,ring);
          float bd=floor(t*44.);float ct=max(cos((bd+.5)/44.*1.5708),.04);vec2 g=vec2(a*floor(176.*ct+4.),t*44.);vec2 id=vec2(floor(g.x),bd);vec2 h=h22(id+bd*3.);vec2 dd=(fract(g)-.5+(h-.5)*.6);float d=length(dd);float tw=.4+.6*sin(uTime*(1.+3.*h.x)+h.y*40.);e+=mix(vec3(1.),mix(uC1,uC2,h.y)*2.,.5)*smoothstep(.10,0.,d)*step(.45,h.x)*uStars*max(tw,0.)*3.2;
          e+=(probe(6)*.050+probe(4)*.05)*(.35+.65*(1.-t))*(.4+rib+ring);}
        vec3 c=shade(vP,N,V,alb,0.,0.);o=vec4(c+e+vec3(.0006,.0007,.0011),1.);}` });
    this.venueMat = mat; const lathe = (pts, tag, seg = 128) => { const g = new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) { const j = i % pts.length; uv.setXY(i, tag[j][0], tag[j][1]); } return g; };
    this.add(new THREE.Mesh(lathe([[0.01, 0], [57, 0], [57, 2.4]], [[0, 0], [0, 0], [0, 0]]), mat));
    for (const [r0, y0, r1, y1, n] of TIERS) { this.add(new THREE.Mesh(lathe([[r0, y0], [r1, y1]], [[n, 1], [n, 1.9999]]), mat)); this.add(new THREE.Mesh(lathe([[r0, y0], [r0, y0 - 2.6], [r0 + 2, y0 - 2.6]], [[0, 0], [0, 0], [0, 0]]), mat)); }
    this.add(new THREE.Mesh(lathe([[73.5, 11.4], [77.4, 11.4]], [[0, 0], [0, 0]]), mat)); this.add(new THREE.Mesh(lathe([[87.6, 23], [91, 23.4]], [[0, 0], [0, 0]]), mat));
    const dome = []; const tag = []; for (let i = 0; i <= 24; i++) { const t = i / 24, a = t * Math.PI / 2; dome.push([Math.max(0.01, 105 * Math.cos(a) ** 0.8), 39 + 27 * Math.sin(a)]); tag.push([0, 2 + t]); } this.add(new THREE.Mesh(lathe([[102.5, 39], [105, 39]], [[0, 0], [0, 0]]), mat)); this.add(new THREE.Mesh(lathe(dome, tag, 144), mat));
    // ribbon boards on the balcony fronts
    this.ribbonMat = screenMaterial(this.tex.ribbon, 1.5, { side: THREE.DoubleSide }); for (const [r, y] of [[75.2, 13], [89.2, 25]]) { const m = new THREE.Mesh(ringGeo(r, 1.15, 200, true), this.ribbonMat); m.position.y = y; this.add(m); }
  }

  floorMaterial() {
    return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...LIGHT_U(), ...use('uNoise', 'uTime'), map: { value: this.tex.floor }, ...this.refl, uGain: { value: 0.55 } }, vertexShader: 'out vec3 vP,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: /* glsl */`precision highp float;in vec3 vP,vN;out vec4 o;${NOISE}${LIGHT}uniform sampler2D map,uRefl;uniform mat4 uReflM;uniform float uGain,uReflOn,uTime,uReflY;
      void main(){vec3 N=normalize(vN),V=normalize(vP-cameraPosition);vec2 uv=vec2(vP.x+51.,46.-vP.z)/102.;vec3 c=texture(map,uv).rgb;c*=c;vec2 q=vP.xz*2.;vec2 w=fwidth(q);float k=1.-smoothstep(.15,.5,max(w.x,w.y));vec2 f=abs(fract(q)-.5);c*=mix(1.,1.-.75*smoothstep(.46,.495,max(f.x,f.y)),k);
        vec2 q2=vP.xz*26.;vec2 w2=fwidth(q2);float k2=1.-smoothstep(.2,.6,max(w2.x,w2.y));if(k2>.01){vec2 g=fract(q2)-.5;c*=mix(1.,smoothstep(.46,.20,length(g))*2.2,k2*.8);}
        float nv=max(-V.y,.02);float fr=.05+.95*pow(clamp(1.-nv,0.,1.),4.);vec3 col=c*uGain*(1.-.55*fr)+shade(vP,N,V,vec3(.012),.10,0.);
        if(uReflOn>.5){vec3 rp=vP;if(abs(vP.y-uReflY)>.03)rp+=vec3(V.x,-V.y,V.z)*38.;vec4 s=uReflM*vec4(rp,1.);vec2 ru=s.xy/s.w;float rough=vn(vP.xz*1.7)*.5+vn(vP.xz*9.)*.5;ru+=(vn2(vP.xz*3.)-.5)*.0035;vec3 r=textureLod(uRefl,ru,.4+rough*1.3).rgb*.68+textureLod(uRefl,ru,3.).rgb*.32;col+=min(r,vec3(6.))*(.10+.52*fr)*(.70+.45*rough);}
        o=vec4(col,1.);}` });
  }

  buildDecks(set) {
    const top = (this.floorMat = this.floorMaterial()), rib = (this.fasciaMat = screenMaterial(this.tex.ribbon, 1.25, { side: THREE.DoubleSide })), b = new Builder();
    const flat = (g, y) => { g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, top); m.position.y = y; return this.add(m); };
    const put = (x, z, w, d) => { flat(new THREE.PlaneGeometry(w, d), H).position.set(x, H, z); b.box(x, H / 2 - 0.38, z, w - 0.5, H - 0.76, d - 0.5, 0x08080a, 0.1); };
    // LED fascia, a metal lip and floor-level light line along any edge
    const edge = (pts, closed) => { const p = [], n = [], u = [], ix = []; let s = 0; const m = closed ? pts.length + 1 : pts.length; for (let i = 0; i < m; i++) { const [x, z] = pts[i % pts.length], [x2, z2] = pts[(i + 1) % pts.length]; for (const y of [0, 1]) { p.push(x, H - 0.75 + y * 0.66, z); n.push(0, 0, 1); u.push(s / 90, y); } if (i < m - 1) { const L = Math.hypot(x2 - x, z2 - z), k = i * 2; s += L; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); b.bar(V(x, H, z), V(x2, H, z2), 0.075, 0x55555c, 0.9); } } const nn = []; for (let i = 0; i < m; i++) { const [x, z] = pts[Math.min(i, m - 2) % pts.length], [x2, z2] = pts[(Math.min(i, m - 2) + 1) % pts.length], L = Math.hypot(x2 - x, z2 - z) || 1; for (let k = 0; k < 2; k++) nn.push((z2 - z) / L, 0, -(x2 - x) / L); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); this.add(new THREE.Mesh(g, rib)); };
    const arc = (cx, cz, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.sin(a) * r, cz + Math.cos(a) * r]; }), gap = (r, w) => Math.asin(w / r);
    // centre stage: outer deck + three lifting discs
    flat(new THREE.RingGeometry(LIFTS[0][0], RC, 96, 1), H); b.geo(new THREE.CylinderGeometry(RC - 0.3, RC - 0.3, H - 0.76, 96, 1, true), new THREE.Matrix4().makeTranslation(0, (H - 0.76) / 2, 0), 0x08080a, 0.1);
    const gr = gap(RC, RW), gb = gap(RC, BR), T = Math.PI, q0 = T / 2 + Math.asin(2 / RC); for (const s of [1, -1]) { edge(arc(0, 0, RC, s * gr, s * (q0 - gb), 26)); edge(arc(0, 0, RC, s * (q0 + gb), s * (T - gr), 26)); }
    this.lifts = LIFTS.map(([r, max]) => { const g = new THREE.Group(), t = new THREE.Mesh(new THREE.CircleGeometry(r, 72).rotateX(-Math.PI / 2), top), s = new THREE.Mesh(ringGeo(r, 4, 96), rib); s.position.y = -2.02; g.add(t, s); this.lipMat ??= screenMaterial(this.tex.gate, 1.6, { side: THREE.DoubleSide }); const lip = new THREE.Mesh(ringGeo(r + 0.015, 0.16, 96), this.lipMat); lip.position.y = -0.09; lip.frustumCulled = false; lip.layers.enable(LAYER_REFL); g.add(lip); g.position.y = H; for (const m of [t, s]) m.frustumCulled = false; this.group.add(g); return { g, r, max, s }; });
    // runway from the main stage through the centre to the nose, a round stage deep in the audience
    const z1 = RC * Math.cos(gr), z2 = NOSE.z - NOSE.r * Math.cos(gap(NOSE.r, RW)), z3 = edgeZ(RW); put(0, (z1 + z2) / 2, RW * 2, z2 - z1); put(0, (-z1 + z3) / 2, RW * 2, -z1 - z3); for (const s of [-1, 1]) { edge([[s * RW, z1], [s * RW, z2]]); edge([[s * RW, -z1], [s * RW, z3]]); }
    const disc = (cx, cz, r) => { const m = flat(new THREE.CircleGeometry(r, 72), H + 0.002); m.position.x = cx; m.position.z = cz; b.geo(new THREE.CylinderGeometry(r - 0.3, r - 0.3, H - 0.76, 64, 1, true), new THREE.Matrix4().makeTranslation(cx, (H - 0.76) / 2, cz), 0x08080a, 0.1); }; disc(0, NOSE.z, NOSE.r); const gn = gap(NOSE.r, RW); edge(arc(0, NOSE.z, NOSE.r, -(T - gn), T - gn, 44));
    // side islands, joined to the centre by bridges and to the main stage by long runways
    for (const s of [-1, 1]) { const ix = s * ISLE.x, iz = ISLE.z, r = ISLE.r; disc(ix, iz, r); const xa = Math.sqrt(RC * RC - (2 + 0) ** 2), xb = ISLE.x - r * Math.cos(gap(r, BR)); put(s * (xa + xb) / 2, iz, xb - xa + 0.3, BR * 2); for (const k of [-1, 1]) edge([[s * xa, iz + k * BR], [s * xb, iz + k * BR]]);
      const za = iz - r * Math.cos(gap(r, DG)), zb = edgeZ(ISLE.x); put(ix, (za + zb) / 2, DG * 2, za - zb + 0.6); for (const k of [-1, 1]) edge([[ix + k * DG, za], [ix + k * DG, edgeZ(ISLE.x + s * k * DG)]]);
      const e = gap(r, BR), d = gap(r, DG), A = s > 0 ? 1 : -1; edge(arc(ix, iz, r, A * -(T / 2 - e), A * (T - d), 40)); edge(arc(ix, iz, r, A * -(T / 2 + e), A * -(T - d), 12)); }
    // main stage deck, front edge bowed toward the audience
    const pts = []; for (let i = 0; i <= 48; i++) { const x = -MW + 2 * MW * i / 48; pts.push([x, edgeZ(x)]); } const sh = new THREE.Shape(); sh.moveTo(-MW, 52); pts.forEach(([x, z]) => sh.lineTo(x, -z)); sh.lineTo(MW, 52); sh.closePath(); flat(new THREE.ShapeGeometry(sh), H);
    let run = []; const flush = () => { if (run.length > 1) edge(run); run = []; }; for (let i = 0; i <= 312; i++) { const x = -MW + 2 * MW * i / 312, open = Math.abs(x) < RW || Math.abs(Math.abs(x) - ISLE.x) < DG; if (open) flush(); else if (!run.length || i % 6 === 0 || Math.abs(Math.abs(x) - RW) < 0.26 || Math.abs(Math.abs(Math.abs(x) - ISLE.x) - DG) < 0.26) run.push([x, edgeZ(x)]); } flush();
    pts.forEach(([x, z], i) => { if (i < 48) { const [x2, z2] = pts[i + 1]; b.box((x + x2) / 2, 0.35, (z + z2) / 2 - 0.4, 1.9, 0.7, 0.3, 0x07070a, 0.1, Math.atan2(-(z2 - z), x2 - x)); } });
    // grand LED stair in front of the wall, with a lit nosing on every step and stepped side plinths
    const riser = (this.riserMat = this.floorMaterial()); riser.uniforms = { ...top.uniforms, uGain: { value: 1.3 } };
    for (let i = 0; i < STAIR.n; i++) { const w = STAIR.w - i * STAIR.dw, z = STAIR.z - i * STAIR.d, y = H + (i + 1) * STAIR.h, D = i === STAIR.n - 1 ? 52 + z : STAIR.d; const t = new THREE.Mesh(new THREE.PlaneGeometry(w, D).rotateX(-Math.PI / 2), top); t.position.set(0, y, z - D / 2); this.add(t); const r = new THREE.Mesh(new THREE.PlaneGeometry(w, STAIR.h), riser); r.position.set(0, y - STAIR.h / 2, z); this.add(r); b.box(0, y, z, w, 0.03, 0.05, 0xbfc4d0, 0, 0, 0.55); for (const s of [-1, 1]) { b.box(s * w / 2, y - STAIR.h / 2, z - D / 2, 0.05, STAIR.h, D, 0x101014, 0.3); b.box(s * (w / 2 + 0.5), (y + 0.5) / 2 + 0.5, z - D / 2, 0.8, y - 0.4, D * 0.8, 0x15151a, 0.5); b.box(s * (w / 2 + 0.5), y + 0.56, z - D / 2, 0.5, 0.06, D * 0.5, 0xd8dcf0, 0, 0, 0.5); } }
    this.decks = this.add(b.mesh(set));
  }
  /** Height of whatever deck is under (x, z). */
  height(x, z) { const r = Math.hypot(x, z); if (r < RC) { let y = H; for (const l of this.lifts) if (r <= l.r) y = l.g.position.y; return y; } return H + stepAt(x, z) * STAIR.h; }
  on(x, z) { return deckD(x, z) < 0; }

  buildWall(set) {
    // 8 LED panels on one arc; centre pair slides open, the others can stagger
    const P = [[0, 0.1, 20], [0.1, 0.22, 24.5], [0.22, 0.36, 28.5], [0.36, 0.5, 32], [0.5, 0.64, 32], [0.64, 0.78, 28.5], [0.78, 0.9, 24.5], [0.9, 1, 20]], pos = [], uv = [], id = [], ix = []; this.panels = P;
    P.forEach(([a, b, h], k) => { const n = 10, g = 0.00035, base = pos.length / 3; for (let i = 0; i <= n; i++) { const ga = a === 0.5 ? 0 : g, gb = b === 0.5 ? 0 : g, u = a + ga + (b - a - ga - gb) * i / n; for (const y of [0, 1]) { pos.push(u, y * h, 0); uv.push(u, y * h / WALL.h); id.push(k); } if (i < n) { const q = base + i * 2; ix.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3)); g.setAttribute('pid', new THREE.Float32BufferAttribute(id, 1)); g.setIndex(ix);
    this.shift = { value: P.map(() => V()) };
    const vs = /* glsl */`in float pid;uniform vec3 uShift[8];out vec2 vUv;out vec3 vP,vN;void main(){vec3 s=uShift[int(pid+.5)];vUv=uv;float a=(position.x+s.x-.5)*2.*${WALL.phi};float R=${WALL.R}.+s.z;vP=vec3(R*sin(a),position.y+${WALL.y0}.+s.y,${WALL.zc}.-R*cos(a));vN=vec3(-sin(a),0.,cos(a));gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
    this.wallMat = screenMaterial(this.tex.wall, 3.0, { px: [113.6 / 0.18, 32 / 0.18], vs, uniforms: { uShift: this.shift }, side: THREE.DoubleSide, back: [114, 32] }); this.wall = this.add(new THREE.Mesh(g, this.wallMat), true);
    // blinder matrix behind the wall, revealed when it opens
    const bp = [], n = 11, m = 11, off = V(); for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { wallPos(0.5 + (i - (m - 1) / 2) * 0.0225, 6 + j * 2.6, off, 2.6); bp.push(off.x, off.y, off.z); }
    const lamp = new THREE.InstancedBufferGeometry(); lamp.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); lamp.setIndex([0, 1, 2, 0, 2, 3]); lamp.setAttribute('ip', new THREE.InstancedBufferAttribute(new Float32Array(bp), 3)); lamp.instanceCount = n * m;
    this.matrix = { uOn: { value: 0 }, uMode: { value: 0 } }; const lm = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...this.matrix, ...use('uBeats', 'uPulse', 'uC1', 'uTime') }, vertexShader: 'in vec3 ip;out vec2 q;out vec3 w;void main(){q=position.xy;w=ip;gl_Position=projectionMatrix*viewMatrix*vec4(ip+vec3(position.xy*.95,0.),1.);}',
      fragmentShader: 'precision highp float;in vec2 q;in vec3 w;out vec4 o;uniform float uOn,uBeats,uPulse,uTime;uniform vec3 uC1;void main(){float r=length(q);if(r>1.)discard;float s=smoothstep(1.,.86,r);float k=.35+.65*pow(.5+.5*sin(length(w.xy-vec2(0.,17.))*.45-uBeats*3.1416),2.)+uPulse*.6;vec3 c=mix(vec3(1.,.78,.5),uC1,.0)*(.25+exp(-r*r*3.)*3.)*k*uOn*2.4*s+vec3(.012)*s;o=vec4(c,1.);}' });
    this.add(new THREE.Mesh(lamp, lm)); const b = new Builder(); for (let i = 0; i <= 14; i++) { const u = i / 14, h = [20, 24.5, 28.5, 32][Math.min(3, Math.floor((0.5 - Math.abs(u - 0.5)) * 9.0))] ?? 20; b.truss(wallPos(u, 0, V(), 1.8), wallPos(u, WALL.y0 + h - 1, V(), 1.8), 0.7, 2.2, 0.08, 0x16161a); }
    this.add(b.mesh(set));
  }

  buildGate(set) {
    // the "star gate": three LED rings that tilt like an armillary, carrying a sunburst of beams
    this.gate = new THREE.Group(); this.gate.position.set(0, 21, -48.8); this.gate.scale.setScalar(1.12); this.group.add(this.gate); const mat = (this.gateMat = screenMaterial(this.tex.gate, 3.4, { side: THREE.DoubleSide }));
    this.gateRings = [[11.8, 0.62], [10.4, 0.34], [13.3, 0.30]].map(([r, w]) => { const g = new THREE.Group(), t = new THREE.TorusGeometry(r, w, 10, 128), uv = t.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), 0.5); const m = new THREE.Mesh(t, mat); m.frustumCulled = false; m.layers.enable(LAYER_REFL); g.add(m); this.gate.add(g); return g; });
    const b = new Builder(); for (const s of [-1, 1]) { b.truss(V(s * 16.2, 0.5, -51), V(s * 16.2, 37, -51), 0.9, 2, 0.08, 0x141418); } this.add(b.mesh(set));
  }

  buildHalo(set) {
    this.halo = new THREE.Group(); this.halo.scale.setScalar(1.2); this.group.add(this.halo); const out = (this.haloMat = screenMaterial(this.tex.halo, 2.3, { px: [81.7 / 0.16, 4.6 / 0.16] }));
    const mk = (r, h, y) => { const g = new THREE.Group(); for (const inw of [false, true]) { const m = new THREE.Mesh(ringGeo(inw ? r - 0.45 : r, h, 180, inw), out); m.frustumCulled = false; m.layers.enable(LAYER_REFL); g.add(m); } const b = new Builder(); for (const s of [-1, 1]) { b.geo(new THREE.RingGeometry(r - 0.62, r + 0.14, 120).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(0, s * (h / 2 + 0.05), 0), 0x1b1b20, 0.6); b.geo(new THREE.TorusGeometry(r - 0.24, 0.16, 6, 120).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(0, s * (h / 2 + 0.14), 0), 0x24242a, 0.7); } const m = b.mesh(set); m.material = this.setMat2 || (this.setMat2 = setMaterial({ side: THREE.DoubleSide })); m.frustumCulled = false; g.add(m); g.position.y = y; this.halo.add(g); return g; };
    this.haloOuter = mk(13, 4.6, 0); this.haloInner = mk(8.2, 1.9, 2.6);
    // rigging lines from halo to roof
    const lg = new THREE.BufferGeometry(); this.wireN = 12; lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.wireN * 6), 3)); this.wires = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x08090c })); this.add(this.wires);
  }

  buildImag(set) {
    const b = new Builder(), mat = (this.imagMat = screenMaterial(this.tex.imag, 1.7, { px: [16 / 0.12, 9 / 0.12] }));
    for (const [x, z, ry] of [[-39, 33, 2.4], [39, 33, -2.4]]) { const y = 28; for (const back of [0, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(16.4, 9.2), mat); m.position.set(x, y, z); m.rotation.y = ry + back * Math.PI; m.translateZ(0.28); this.add(m); }
      b.box(x, y, z, 17, 9.8, 0.44, 0x0c0c0f, 0.4, ry); const c = Math.cos(ry), s = Math.sin(ry); for (const k of [-6, 6]) b.bar(V(x + k * c, y + 4.9, z - k * s), V(x + k * c, 56, z - k * s), 0.06, 0x101014); b.truss(V(x - 8.5 * c, y + 5.4, z + 8.5 * s), V(x + 8.5 * c, y + 5.4, z - 8.5 * s), 0.7, 1.7, 0.08); }
    this.add(b.mesh(set));
  }

  buildBlades() {
    const g = new THREE.PlaneGeometry(1.5, 10, 1, 1); this.blades = []; const mat = (this.bladeMat = screenMaterial(this.tex.blade, 1.7, { side: THREE.DoubleSide, px: [150, 100] }));
    for (let i = 0; i < 10; i++) { const s = i < 5 ? -1 : 1, k = i < 5 ? 4 - i : i - 5, x = s * (9 + k * 5.2), m = new THREE.Mesh(g.clone(), mat), uv = m.geometry.attributes.uv; for (let j = 0; j < 4; j++) uv.setX(j, (i + uv.getX(j)) / 10); m.position.set(x, 0, edgeZ(x) - 1.6); this.add(m, true); this.blades.push(m); }
  }

  buildCubes() {
    const n = (this.cubeN = 132), g = new THREE.InstancedBufferGeometry(), box = new THREE.BoxGeometry(1, 1, 1); for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, box.attributes[k]); g.setIndex(box.index); g.instanceCount = n;
    this.cPos = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.cCol = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('ip', this.cPos); g.setAttribute('ic', this.cCol);
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...use('uProbe', 'uFlash') }, vertexShader: /* glsl */`in vec4 ip,ic;out vec2 q;out vec3 vP,vN;out vec4 vC;void main(){float s=ip.w,a=ic.w;mat3 R=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a));mat3 X=mat3(1.,0.,0.,0.,cos(a*.7),sin(a*.7),0.,-sin(a*.7),cos(a*.7));vec3 p=R*X*(position*s)+ip.xyz;q=uv;vP=p;vN=R*X*normal;vC=ic;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: /* glsl */`precision highp float;in vec2 q;in vec3 vP,vN;in vec4 vC;out vec4 o;uniform sampler2D uProbe;uniform float uFlash;void main(){vec3 V=normalize(vP-cameraPosition),N=normalize(vN);if(dot(N,V)>0.)N=-N;float nv=-dot(N,V);vec2 e=min(q,1.-q);float ed=smoothstep(.085,.045,min(e.x,e.y));float gl=exp(-dot(q-.5,q-.5)*7.);vec3 c=vC.rgb*(gl*.85+.22+ed*1.6)+mix(vC.rgb,vec3(1.),.6)*ed*dot(vC.rgb,vec3(.3))*.8;c+=(texelFetch(uProbe,ivec2(6,0),0).rgb*.25+texelFetch(uProbe,ivec2(4,0),0).rgb*.35+uFlash*.1)*(pow(clamp(1.-nv,0.,1.),3.)+ed*.35)+vec3(.004);o=vec4(c,1.);}` });
    this.cubes = this.add(new THREE.Mesh(g, m), true); const lg = new THREE.BufferGeometry(); this.cLine = new THREE.BufferAttribute(new Float32Array(n * 6), 3); lg.setAttribute('position', this.cLine); this.cubeWires = this.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x0b0c10 })));
    this.cCur = Array.from({ length: n }, () => V(0, 34, 0)); this.cVel = Array.from({ length: n }, () => V());
  }

  buildRig(set) {
    // circular mother grid, radial trusses, delay towers with line arrays, front-of-house position
    const b = new Builder(), y = RIG.y, R = RIG.R, at = (r, a, h) => V(r * Math.cos(a), h, r * Math.sin(a)); this.rigR = R; this.rigY = y;
    for (let i = 0; i < 40; i++) b.truss(at(R, i / 40 * 6.2832, y), at(R, (i + 1) / 40 * 6.2832, y), 0.9, 2.2, 0.09, 0x222228);
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * 6.2832; b.truss(at(19.5, a, y + 1), at(R, a, y), 0.8, 1.9, 0.08); b.truss(at(R, a, y), at(70, a, y + 8), 0.8, 2.4, 0.08); b.bar(at(R, a, y), at(R, a, 62), 0.05, 0x0c0c10); }
    this.towers = []; for (const [tx, tz] of SPEAKERS) { const p = V(tx, 0, tz), a = Math.atan2(tz, tx); this.towers.push([p, a]); b.truss(p, V(p.x, 15.5, p.z), 1.1, 1.8, 0.1); b.box(p.x, 0.5, p.z, 2.6, 1, 2.6, 0x0a0a0c, 0.2, -a); const o = V(Math.cos(a), 0, Math.sin(a)); for (let k = 0; k < 8; k++) { const t = 0.02 * k * k; b.box(p.x + o.x * (1.3 - t * 0.35), 14.6 - k * 0.62, p.z + o.z * (1.3 - t * 0.35), 1.5, 0.56, 0.75, 0x111114, 0.25, Math.PI / 2 - a); } }
    for (const s of [-1, 1]) for (let k = 0; k < 14; k++) b.box(s * 42.5, 34 - k * 0.8, -35 + 0.012 * k * k, 1.9, 0.72, 1, 0x0f0f12, 0.25);
    for (let i = 0; i < 20; i++) { const a = i / 20 * 6.2832 + 0.16; if (Math.abs(Math.sin(a)) > 0.94 || Math.abs(Math.cos(a)) > 0.94) continue; const p = at(RC - 0.9, a, H + 0.16); b.box(p.x, p.y, p.z, 0.9, 0.34, 0.55, 0x0b0b0e, 0.3, Math.PI / 2 - a); }
    this.add(b.mesh(set));
  }

  /** Crown of LED fins rising behind the wall: a skyline that spreads the stage to the roof. */
  buildCrown(set) {
    const p = [], n = [], u = [], ix = [], b = new Builder(), N = 46; for (let i = 0; i < N; i++) { const t = (i + 0.5) / N, P = this.panels.find((q) => t < q[1]), y0 = WALL.y0 + P[2] - 2, c = Math.abs(Math.cos(t * Math.PI * 5)), h = 4 + 10.5 * c ** 3 * (0.45 + 0.55 * Math.sin(t * Math.PI)) + 1.6 * (i % 2), w = 0.0052, k = p.length / 3, y1 = y0 + h; for (const [du, y, v] of [[-w, y0, 0], [w, y0, 0], [w, y1 - 1.6, 0.86], [-w, y1 - 1.6, 0.86], [0, y1, 1]]) { const q = wallPos(t + du, y, V(), 1.1), a = (t - 0.5) * 2 * WALL.phi; p.push(q.x, q.y, q.z); n.push(-Math.sin(a), 0, Math.cos(a)); u.push((i % 10 + 0.5 + du / w * 0.42) / 10, v); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3, k + 3, k + 2, k + 4); b.bar(wallPos(t, y0 - 2, V(), 1.5), wallPos(t, y1 - 1.2, V(), 1.5), 0.18, 0x1a1a20); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); this.crownMat = screenMaterial(this.tex.blade, 2.3, { side: THREE.DoubleSide, px: [90, 90] }); this.add(new THREE.Mesh(g, this.crownMat), true); this.add(b.mesh(set));
  }

  /** Two open scenic towers on the main stage, three floors each, with LED fronts and railings. */
  buildTowers(set) {
    const b = new Builder(), T = TOWER; this.edgeMat = screenMaterial(this.tex.gate, 2.2, { side: THREE.DoubleSide }); const strip = (w, hh, x, y, z, u0 = 0, u1 = 0.2, rot = 0) => { const g = new THREE.PlaneGeometry(w, hh), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, u0 + (u1 - u0) * (rot ? uv.getY(i) : uv.getX(i)), 0.5); const m = new THREE.Mesh(g, this.edgeMat); m.position.set(x, y, z); return this.add(m, true); }; this.strip = strip;
    for (const s of [-1, 1]) { const x = s * T.x, zf = T.z + T.d / 2, top = T.y[2] + 4.6; for (const i of [-1, 1]) for (const k of [-1, 1]) b.truss(V(x + i * (T.w / 2 + 0.35), H, T.z + k * (T.d / 2 - 0.2)), V(x + i * (T.w / 2 + 0.35), top, T.z + k * (T.d / 2 - 0.2)), 0.55, 1.5, 0.08, 0x24242b);
      T.y.forEach((y, j) => { b.box(x, y - 0.16, T.z, T.w, 0.32, T.d, 0x121216, 0.35); strip(T.w, 0.34, x, y - 0.16, zf + 0.02, j * 0.2, j * 0.2 + 0.2); for (let k = 0; k <= 4; k++) b.bar(V(x + (k / 4 - 0.5) * T.w, y, T.z - T.d / 2 + 0.1), V(x + (k / 4 - 0.5) * T.w, y + 1.1, T.z - T.d / 2 + 0.1), 0.05, 0x33333a); b.bar(V(x - T.w / 2, y + 1.1, T.z - T.d / 2 + 0.1), V(x + T.w / 2, y + 1.1, T.z - T.d / 2 + 0.1), 0.06, 0x3a3a42); for (const k of [-1, 1]) b.bar(V(x + k * T.w / 2, y - 0.3, T.z), V(x - k * T.w / 2, (j ? T.y[j - 1] : H) + 0.1, T.z - T.d / 2 + 0.2), 0.07, 0x26262e); });
      b.truss(V(x - T.w / 2, top, zf - 0.3), V(x + T.w / 2, top, zf - 0.3), 0.6, 1.4, 0.07, 0x24242b); for (const k of [-1, 1]) strip(0.3, top - H - 0.4, x + k * (T.w / 2 + 0.35), (top + H) / 2, zf + 0.12, 0, 0.5, 1); }
    // sculpted wings: fans of LED blades sweeping out from both ends of the main stage
    const p = [], n = [], u = [], ix = []; for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const a = 0.34 + i * 0.145, L = 17 - Math.abs(i - 3) * 1.1, bx = s * 40.6, by = 1, bz = -39.4 + i * 0.16, dx = s * Math.cos(a), dy = Math.sin(a), k = p.length / 3, w = 0.52; for (const [l, q, v] of [[2.2, -0.35, 0], [2.2, 0.35, 0], [L * 0.62, 1, 0.6], [L * 0.62, -1, 0.6], [L, 0.1, 1]]) { p.push(bx + dx * l - dy * s * q * w, by + dy * l + Math.abs(dx) * q * w, bz); n.push(-s * 0.3, 0, 0.95); u.push(((s > 0 ? i : 8 - i) + 0.5 + q * 0.4) / 10, v); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3, k + 3, k + 2, k + 4); b.bar(V(bx, by, bz - 0.25), V(bx + dx * (L - 1), by + dy * (L - 1), bz - 0.25), 0.16, 0x1c1c22); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); this.add(new THREE.Mesh(g, this.crownMat), true); this.add(b.mesh(set));
  }

  /** Light arches over both long side runways. */
  buildArches(set) {
    const b = new Builder(); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const z = -14.5 - k * 6, W = 4.1, Hh = 8.4 + k * 0.7, at = (t) => V(s * ISLE.x + Math.cos(t) * W, H - 1 + Math.sin(t) ** 0.72 * Hh, z), n = 40, p = [], nn = [], u = [], ix = []; for (let i = 0; i <= n; i++) { const t = i / n * Math.PI, c = at(t), o = V(Math.cos(t), Math.sin(t) * 0.8, 0).normalize(); for (const q of [0, 1]) { p.push(c.x + o.x * q * 0.36, c.y + o.y * q * 0.36, z); nn.push(0, 0, 1); u.push(i / n * 0.5, 0.5); } if (i < n) { const j = i * 2; ix.push(j, j + 2, j + 1, j + 1, j + 2, j + 3); const e = at((i + 1) / n * Math.PI); b.bar(V(c.x + o.x * 0.18, c.y + o.y * 0.18, z - 0.22), V(e.x + o.x * 0.18, e.y + o.y * 0.18, z - 0.22), 0.34, 0x17171c); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); this.add(new THREE.Mesh(g, this.edgeMat)); }
    this.add(b.mesh(set));
  }

  /** Two giant relay screens past the ends of the wall, so the side and far seats can follow the artists. */
  buildSides(set) {
    const b = new Builder(), W = 26, Hh = 14.6; this.sideMat = screenMaterial(this.tex.side, 1.75, { px: [W / 0.14, Hh / 0.14] }); this.sides = [];
    for (const s of [-1, 1]) { const x = s * 63.5, y = 24.5, z = -27, ry = -s * 0.467, c = Math.cos(ry), n = Math.sin(ry), at = (u, v, d) => V(x + u * c + d * n, y + v, z - u * n + d * c); const m = new THREE.Mesh(new THREE.PlaneGeometry(W, Hh), this.sideMat); m.position.copy(at(0, 0, 0.4)); m.rotation.y = ry; this.add(m); this.sides.push(m); b.box(x, y, z, W + 1.2, Hh + 1.2, 0.7, 0x0c0c10, 0.4, ry);
      for (const [w, h, u, v] of [[W + 1, 0.28, 0, Hh / 2 + 0.32], [W + 1, 0.28, 0, -Hh / 2 - 0.32], [0.28, Hh + 0.9, W / 2 + 0.36, 0], [0.28, Hh + 0.9, -W / 2 - 0.36, 0]]) { const e = this.strip(w, h, 0, 0, 0, 0, h > 1 ? 0.3 : 0.5, h > 1 ? 1 : 0); e.position.copy(at(u, v, 0.42)); e.rotation.y = ry; }
      for (const u of [-W / 2 - 1.4, W / 2 + 1.4]) b.truss(at(u, -y + 2, -0.6), at(u, Hh / 2 + 5, -0.6), 1.3, 2.2, 0.11, 0x1c1c22); b.truss(at(-W / 2 - 1.4, Hh / 2 + 2.2, -0.6), at(W / 2 + 1.4, Hh / 2 + 2.2, -0.6), 1.2, 2.2, 0.1, 0x1c1c22); b.truss(at(-W / 2 - 1.4, -Hh / 2 - 1.6, -0.6), at(W / 2 + 1.4, -Hh / 2 - 1.6, -0.6), 1, 2.2, 0.09, 0x1c1c22); for (const u of [-9, 0, 9]) b.bar(at(u, Hh / 2 + 2.6, -0.6), V(at(u, 0, 0).x * 0.94, 57, at(u, 0, 0).z * 0.94), 0.07, 0x0e0e12); }
    this.add(b.mesh(set));
  }

  /** Flown platforms: they come down from the roof carrying dancers over the audience. */
  buildFly(set) {
    this.fly = [-1, 1].map((s) => { const g = new THREE.Group(), b = new Builder(), F = FLY; b.box(0, -0.2, 0, F.w, 0.4, F.d, 0x101014, 0.4); b.truss(V(-F.w / 2, -0.75, 0), V(F.w / 2, -0.75, 0), 0.7, 1.4, 0.07, 0x222229); for (const x of [-1, 1]) for (const z of [-1, 1]) { b.bar(V(x * F.w / 2, 0, z * F.d / 2), V(x * F.w / 2, 60, z * F.d / 2), 0.05, 0x17171b); b.bar(V(x * F.w / 2, 0, z * F.d / 2), V(x * F.w / 2, 1.1, z * F.d / 2), 0.09, 0x33333a); } for (const z of [-1]) b.bar(V(-F.w / 2, 1.1, z * F.d / 2), V(F.w / 2, 1.1, z * F.d / 2), 0.06, 0x3a3a42); const m = b.mesh(set); m.frustumCulled = false; g.add(m); for (const [w, z] of [[F.w, F.d / 2 + 0.02], [F.w, -F.d / 2 - 0.02]]) { const e = this.strip(w, 0.4, 0, 0, 0, 0, 0.3); this.group.remove(e); e.position.set(0, -0.2, z); g.add(e); } const under = this.strip(F.w - 0.6, F.d - 0.6, 0, 0, 0, 0, 0.3); this.group.remove(under); under.rotation.x = Math.PI / 2; under.position.y = -0.42; g.add(under); g.position.set(s * F.x, F.y[0], F.z); this.group.add(g); return g; });
  }

  /** A sky of hanging light tubes over the floor audience; they ripple with the beat. */
  buildTubes() {
    const at = []; for (let i = 0; i < 1400 && at.length < 260; i++) { const r = 21 + 27 * Math.sqrt((i * 0.61803) % 1), a = i * 2.39996, x = Math.sin(a) * r, z = Math.cos(a) * r; if (z < -26 || Math.hypot(Math.abs(x) - FLY.x, z - FLY.z) < 6.5 || Math.hypot(Math.abs(x) - 39, z - 33) < 10 || Math.abs(Math.hypot(x, z) - RIG.R) < 1.6 || at.some((q) => Math.hypot(q[0] - x, q[1] - z) < 2.3)) continue; at.push([x, z, (i * 0.7548) % 1]); }
    const g = new THREE.InstancedBufferGeometry(), c = new THREE.CylinderGeometry(0.055, 0.055, 1, 6, 1); for (const k of ['position', 'normal']) g.setAttribute(k, c.attributes[k]); g.setIndex(c.index); g.setAttribute('ip', new THREE.InstancedBufferAttribute(new Float32Array(at.flat()), 3)); g.instanceCount = at.length; this.tubeU = { uOn: { value: 0 }, uY: { value: 30 } };
    this.tubes = this.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...this.tubeU, ...use('uBeats', 'uPulse', 'uC1', 'uC2') }, vertexShader: 'in vec3 ip;out vec3 vC;uniform float uBeats,uPulse,uOn,uY;uniform vec3 uC1,uC2;void main(){float r=length(ip.xy);float w=.5+.5*sin(r*.32-uBeats*1.5708);float L=2.4+1.6*ip.z;vec3 p=vec3(position.x+ip.x,uY+(ip.z-.5)*4.+w*2.2+position.y*L,position.z+ip.y);vC=mix(uC1,uC2,w)*(.12+pow(w,4.)*2.6)*(.75+.5*uPulse)*uOn;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'precision highp float;in vec3 vC;out vec4 o;void main(){o=vec4(vC+dot(vC,vec3(.3))*.25+vec3(.004),1.);}' })));
  }

  buildTrophy() {
    // original award: a faceted eight-point star held in a tilted ring
    this.trophy = new THREE.Group(); this.trophy.visible = false; this.group.add(this.trophy);
    const p = [], pt = (i) => { const a = i / 16 * Math.PI * 2 + Math.PI / 2, r = i % 4 === 0 ? 1 : i % 2 === 0 ? 0.62 : 0.27; return [Math.cos(a) * r, Math.sin(a) * r, 0]; }; for (let i = 0; i < 16; i++) for (const z of [0.2, -0.2]) { const a = pt(i), b = pt((i + 1) % 16); z > 0 ? p.push(0, 0, z, ...a, ...b) : p.push(0, 0, z, ...b, ...a); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
    const gold = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...LIGHT_U(), ...use('uTime') }, vertexShader: 'out vec3 vP,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `precision highp float;in vec3 vP,vN;out vec4 o;${LIGHT}uniform float uTime;void main(){vec3 N=normalize(vN),V=normalize(vP-cameraPosition);if(dot(N,V)>0.)N=-N;vec3 R=reflect(V,N);float s=.5+.5*sin(R.y*9.+R.x*6.+uTime*.6);vec3 g=mix(vec3(.55,.30,.07),vec3(1.7,1.25,.62),smoothstep(.35,.95,s));o=vec4(g*(.16+.62*max(R.y*.6+.5,0.))+pow(max(dot(R,normalize(vec3(.2,.7,.8))),0.),18.)*vec3(3.,2.5,1.7)+shade(vP,N,V,vec3(.20,.13,.05),.6,.5),1.);}` });
    this.star = new THREE.Mesh(g, gold); this.star.scale.setScalar(0.95); this.star.position.y = 2.55; const ring = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.055, 10, 72), gold); ring.position.y = 2.55; this.tring = ring;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.5, 1.0, 8), gold); base.position.y = 0.95; const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.85, 0.5, 48), gold); ped.position.y = 0.25; this.trophy.add(this.star, ring, base, ped); this.trophy.traverse((m) => { m.frustumCulled = false; m.layers.enable(LAYER_REFL); });
  }

  /** s: motor targets 0..1 or metres/degrees; everything eases like real winches. */
  update(dt, s, beats, time, colors) {
    const k = this.k, ease = (n, v, sp) => (k[n] = k[n] === undefined ? v : k[n] + (v - k[n]) * (1 - Math.exp(-dt * sp)));
    const lift = ease('lift', s.lift, 1.4); this.lifts.forEach((l) => { l.g.position.y = H + 0.02 + lift * l.max; l.s.scale.y = 1; }); k.turn += dt * s.turn * 0.5; this.turnA = k.turn;
    const hy = ease('haloY', s.haloY * 1.2 + 6, 0.9), ht = ease('haloTilt', s.haloTilt, 0.9), hw = ease('haloWob', s.haloWob, 0.8), ph = (k.hph = (k.hph || 0) + dt * 0.55), hs = ease('haloSplit', s.haloSplit, 0.8);
    U.uHaloY.value = hy; this.halo.position.y = hy; const wob = hw * 0.36; this.haloOuter.rotation.set(ht * Math.PI / 180 + Math.sin(ph) * wob, 0, Math.cos(ph) * wob); this.haloInner.rotation.set(-ht * Math.PI / 180 - Math.sin(ph * 1.3) * wob * 1.3 + hs * 0.5, 0, Math.cos(ph * 1.3) * wob * 1.3); this.haloOuter.position.y = -hs * 1.4; this.haloInner.position.y = 2.6 + hs * 3.6; this.halo.updateMatrixWorld(true);
    const w = this.wires.geometry.attributes.position, p = V(); for (let i = 0; i < this.wireN; i++) { const a = i / this.wireN * 6.2832; p.set(12.8 * Math.cos(a), 2.4, 12.8 * Math.sin(a)); this.haloOuter.localToWorld(p); w.setXYZ(i * 2, p.x, p.y, p.z); w.setXYZ(i * 2 + 1, 19 * Math.cos(a), 60, 19 * Math.sin(a)); } w.needsUpdate = true;
    const op = ease('open', s.open, 0.9); this.shift.value.forEach((v, i) => { const side = i < 4 ? -1 : 1, c = i === 3 || i === 4; v.set(c ? side * op * 0.137 : 0, c ? 0 : op * (i % 2 ? 1.6 : -1.2), c ? op * 1.0 : 0); }); this.matrix.uOn.value = s.matrix * Math.min(1, op * 2);
    const gt = ease('gateTilt', s.gateTilt, 0.8); k.gs = (k.gs || 0) + dt * s.gateSpin * 0.8; const D = Math.PI / 180; this.gateRings[0].rotation.set(gt * D * 0.25, 0, k.gs * 0.3); this.gateRings[1].rotation.set(Math.sin(k.gs) * gt * D, Math.cos(k.gs * 0.8) * gt * D, 0); this.gateRings[2].rotation.set(-Math.cos(k.gs * 0.7) * gt * D, Math.sin(k.gs * 0.9) * gt * D, 0); this.gate.updateMatrixWorld(true);
    const bl = ease('blades', s.blades, 1.1); k.bs = (k.bs || 0) + dt * s.bladeSpin * 1.6; this.blades.forEach((m, i) => { m.position.y = H - 5.1 + bl * 10.1; m.visible = bl > 0.02; const sgn = i < 5 ? 1 : -1; m.rotation.y = sgn * 0.28 + (s.bladeSpin > 0.01 ? k.bs + i * 0.35 : 0); });
    const fy = ease('fly', s.fly ?? 0, 0.55); this.fly.forEach((g, i) => { g.position.y = FLY.y[0] + (FLY.y[1] - FLY.y[0]) * fy + Math.sin(time * 0.5 + i * 2) * 0.12 * fy; }); this.tubeU.uOn.value = ease('tubes', s.tubes ?? 0, 2); this.tubes.visible = k.tubes > 0.01;
    this.cubesUpdate(dt, s, beats, colors);
    const tr = ease('trophy', s.trophy, 1.6); this.trophy.visible = tr > 0.02; this.trophy.position.y = this.lifts[2].g.position.y - 3.6 * (1 - tr); this.trophy.rotation.y = time * 0.5; this.tring.rotation.x = 0.42 + Math.sin(time * 0.7) * 0.2;
  }
  cubesUpdate(dt, s, beats, col) {
    const n = this.cubeN, t = beats * 0.25 * s.cubeSpeed, A = s.cubeAmp, Y = s.cubeY, p = this.cPos.array, c = this.cCol.array, l = this.cLine.array, tgt = V(), show = s.cubes; let form = s.cubeForm;
    for (let i = 0; i < n; i++) {
      const u = i / n; let x, y, z, rotA = t * 1.2 + i;
      if (form === 'wave' || form === 'grid' || form === 'flat') { const cols = 12, cx = i % cols, cz = Math.floor(i / cols); x = (cx - 5.5) * 1.75; z = (cz - 5) * 1.75; y = Y + (form === 'wave' ? Math.sin(x * 0.34 + z * 0.22 + t * 3.1) * A * 2.6 : form === 'grid' ? ((cx + cz) % 2 ? 1 : -1) * A * 1.6 * Math.sin(t * 1.57) : 0); rotA = form === 'flat' ? 0.785 : t; }
      else if (form === 'sphere') { const ph = Math.acos(1 - 2 * (u + 0.5 / n)), th = i * 2.39996 + t; const R = 5.4 * (0.75 + A * 0.4 + 0.08 * Math.sin(beats * 3.1416)); x = R * Math.sin(ph) * Math.cos(th); z = R * Math.sin(ph) * Math.sin(th); y = Y + R * Math.cos(ph); }
      else if (form === 'helix') { const a = u * 6.2832 * 3 + (i % 2) * Math.PI + t * 1.6; x = Math.cos(a) * 5.2; z = Math.sin(a) * 5.2; y = Y + (u - 0.5) * 13 * (0.4 + A * 0.8); }
      else if (form === 'ring') { const k = i % 3, a = Math.floor(i / 3) / 44 * 6.2832 + t * (k === 1 ? -1 : 1); const R = 5 + k * 1.6; x = Math.cos(a) * R; z = Math.sin(a) * R; y = Y + Math.sin(a * 2 + t * 2 + k) * A * 1.8 + (k - 1) * 1.2; }
      else if (form === 'runway') { const row = Math.floor(i / 4), k = i % 4; x = (k - 1.5) * 2.1; z = -6 - row * 1.12; y = Y - 3 + Math.sin(row * 0.36 - t * 4) * A * 2.4 + Math.abs(k - 1.5) * 0.8; rotA = t; }
      else { const h = (q) => { const v = Math.sin(i * q) * 43758.5453; return v - Math.floor(v); }; x = (h(12.98) - 0.5) * 24; z = (h(78.23) - 0.5) * 24; y = Y + (h(37.7) - 0.5) * 9 + Math.sin(t * 1.3 + i) * A; }
      tgt.set(x * 1.12, show > 0.02 ? y + (form === 'runway' ? 5 : 8.5) : 52, z * (form === 'runway' ? 1 : 1.12)); const q = this.cCur[i], v = this.cVel[i], sp = 2.4; for (const ax of ['x', 'y', 'z']) { const a = (tgt[ax] - q[ax]) * sp * sp - 2 * sp * v[ax]; v[ax] += a * Math.min(dt, 0.05); q[ax] += v[ax] * Math.min(dt, 0.05); }
      const j = i * 4; p[j] = q.x; p[j + 1] = q.y; p[j + 2] = q.z; p[j + 3] = 0.72 * Math.min(1, show * 3) + 0.001; const w = 0.5 + 0.5 * Math.sin(q.x * 0.32 + q.z * 0.27 + q.y * 0.5 - beats * 1.57), br = show * (0.25 + 1.5 * w * w), a = col[0], b = col[1]; c[j] = (a.r + (b.r - a.r) * w) * br; c[j + 1] = (a.g + (b.g - a.g) * w) * br; c[j + 2] = (a.b + (b.b - a.b) * w) * br; c[j + 3] = rotA;
      const o = i * 6; l[o] = q.x; l[o + 1] = q.y; l[o + 2] = q.z; l[o + 3] = q.x; l[o + 4] = Math.max(q.y, this.halo.position.y + 2); l[o + 5] = q.z;
    }
    this.cPos.needsUpdate = this.cCol.needsUpdate = this.cLine.needsUpdate = true; this.cubes.visible = this.cubeWires.visible = show > 0.01 || this.cCur[0].y < 50;
  }
}
