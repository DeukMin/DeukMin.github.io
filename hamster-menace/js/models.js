// Nhân vật và đồ vật 3D. Đơn vị: 1u ~ 5cm, hamster dài ~2u, nhìn về +z.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const dampV = (v, t, k, dt) => v.lerp(t, 1 - Math.exp(-k * dt));
const dampA = (a, b, k, dt) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * (1 - Math.exp(-k * dt)); };
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const PI = Math.PI;

const C = { sun: 0xffc629, coral: 0xff5a4d, teal: 0x1fa79a, ink: 0x2b1d14, cream: 0xfff3d6, pink: 0xff9fa6, skin: 0xf6c9a4, ginger: 0xe8953a, white: 0xffffff };

const matCache = {};
function mat(color, o = {}) {
  const k = color + JSON.stringify(o);
  return matCache[k] || (matCache[k] = new THREE.MeshStandardMaterial({ color, roughness: .75, ...o }));
}
function mesh(geo, m, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(geo, typeof m === 'number' ? mat(m) : m);
  o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; return o;
}
const G_ = {
  sph: (r, w = 24, h = 18) => new THREE.SphereGeometry(r, w, h),
  cyl: (a, b, h, s = 28, open = false) => new THREE.CylinderGeometry(a, b, h, s, 1, open),
  cap: (r, l, s = 14) => new THREE.CapsuleGeometry(r, l, 6, s),
  tor: (R, r, a = PI * 2, s = 40) => new THREE.TorusGeometry(R, r, 10, s, a),
  box(w, h, d, r = .15) {
    const g = new THREE.BoxGeometry(w, h, d, 6, 6, 6), p = g.attributes.position, n = g.attributes.normal, v = V(), c = V();
    r = Math.min(r, w / 2, h / 2, d / 2);
    // dồn các đỉnh về gần mép để bo góc mượt
    const snap = (x, s) => { const t = x / (s / 2); const a = Math.abs(t); return Math.sign(t) * (a > .99 ? s / 2 : a > .6 ? s / 2 - r * .3 : a > .3 ? s / 2 - r : 0); };
    for (let i = 0; i < p.count; i++) {
      v.set(snap(p.getX(i), w), snap(p.getY(i), h), snap(p.getZ(i), d));
      c.set(clamp(v.x, -w / 2 + r, w / 2 - r), clamp(v.y, -h / 2 + r, h / 2 - r), clamp(v.z, -d / 2 + r, d / 2 - r));
      const q = v.clone().sub(c); if (q.lengthSq() < 1e-9) q.set(n.getX(i), n.getY(i), n.getZ(i)); q.normalize();
      n.setXYZ(i, q.x, q.y, q.z); c.addScaledVector(q, r); p.setXYZ(i, c.x, c.y, c.z);
    }
    return g;
  }
};
function group(...kids) { const g = new THREE.Group(); kids.forEach(k => k && g.add(k)); return g; }
const fontTex = []; // vẽ lại chữ khi phông tải xong
function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const cx = c.getContext('2d'), ft = cx.fillText.bind(cx); cx.fillText = (s, ...a) => ft(Tr(s), ...a); draw(cx, w, h);
  const t = new THREE.CanvasTexture(c); if (/Baloo/.test(draw)) fontTex.push(() => { draw(cx, w, h); t.needsUpdate = true; }); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t;
}
const woodTex = (base, dark, rep, planks = 0) => canvasTex(512, 512, (c, w, h) => {
  c.fillStyle = base; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { c.strokeStyle = dark; c.globalAlpha = rand(.04, .16); c.lineWidth = rand(1, 5); c.beginPath(); const y = rand(h); c.moveTo(0, y); c.bezierCurveTo(w * .3, y + rand(-9, 9), w * .6, y + rand(-9, 9), w, y); c.stroke(); }
  if (planks) { c.globalAlpha = .55; c.fillStyle = dark; for (let i = 0; i < planks; i++) { const y = i * h / planks; c.fillRect(0, y, w, 3); c.fillRect(((i * 197) % 400) + 40, y, 3, h / planks); } }
  c.globalAlpha = 1;
}, rep);

/* ---- Lông: nhiều lớp vỏ mỏng vẽ bằng 1 InstancedMesh ---- */
const _m4 = new THREE.Matrix4(), LOW = matchMedia('(pointer:coarse)').matches; // điện thoại: bớt lớp lông cho nhẹ
function fur(geo, paint, { len = .1, dens = 24, shells = 18 } = {}) {
  if (LOW) shells = Math.ceil(shells * .65); const uS = { value: 1 / shells };
  const p = geo.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color(), v = V();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(paint(v)); col.set([c.r, c.g, c.b], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: true });
  const f = n => Number(n).toFixed(4);
  m.onBeforeCompile = s => {
    s.uniforms.uSh = uS; s.vertexShader = 'uniform float uSh; varying float vSh; varying vec3 vPo;\n' + s.vertexShader.replace('#include <begin_vertex>',
      `float sh=float(gl_InstanceID)*uSh; vSh=sh; vPo=position; vec3 transformed=position+normal*sh*${f(len)}; transformed.y-=sh*sh*${f(len * .45)};`);
    s.fragmentShader = 'varying float vSh; varying vec3 vPo;\nfloat hs(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}\n' + s.fragmentShader.replace('#include <color_fragment>',
      `#include <color_fragment>
       vec3 q=vPo*${f(dens)}; float r=hs(floor(q)); vec3 fq=fract(q)-.5;
       if(vSh>.001 && (r<vSh*.95 || dot(fq,fq)>.62*(1.-vSh*.75))) discard;
       diffuseColor.rgb*=mix(.7,1.08,vSh);`);
  };
  m.customProgramCacheKey = () => 'fur' + len + dens + shells;
  const im = new THREE.InstancedMesh(geo, m, shells);
  for (let i = 0; i < shells; i++) im.setMatrixAt(i, _m4.identity());
  im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true;
  const sh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); sh.castShadow = true;
  const g = group(im, sh); g.fur = im; g.lod = k => { const n = Math.max(4, Math.round(shells * k)); if (im.count !== n) { im.count = n; uS.value = 1 / n; } }; return g; // lod: đứng xa thì bớt lớp lông
}
const ell = (x, y, z, w = 36, h = 28) => { const g = new THREE.SphereGeometry(1, w, h); g.scale(x, y, z); g.computeVertexNormals(); const n = g.attributes.normal, p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = V(p.getX(i) / x / x, p.getY(i) / y / y, p.getZ(i) / z / z).normalize(); n.setXYZ(i, v.x, v.y, v.z); } return g; };
const seg = (a, b, r, m) => { const d = b.clone().sub(a), o = mesh(G_.cyl(r, r, d.length(), 6), m); o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return o; };

/* ================= HAMSTER ================= */
function makeHamster() {
  const root = group(), rig = group(), body = group(), head = group(); root.add(rig); rig.add(body, head);
  const white = '#fff6e6', ging = '#eb9738', dk = '#b4631c';
  const b = fur(ell(.66, .6, .86), v => v.y < -.12 ? white : (Math.abs(v.x) < .11 && v.y > .3 ? dk : (v.y < .02 ? '#f6cd92' : ging)), { len: .13, dens: 26 });
  b.position.y = .62; body.add(b);
  const h = fur(ell(.56, .5, .5), v => (Math.abs(v.x) < .13 + Math.max(0, -v.y) * .8 && v.z > .1) || v.y < -.2 ? white : (Math.abs(v.x) < .08 && v.z < .1 ? dk : ging), { len: .08, dens: 32 });
  head.add(h); head.position.set(0, .82, .74);
  const cheeks = [-1, 1].map(s => { const c = fur(ell(.27, .25, .29, 28, 20), v => v.y > .1 ? '#f4c383' : white, { len: .055, dens: 44, shells: 14 }); c.position.set(s * .33, -.16, .22); c.s = s; head.add(c); return c; });
  const ears = [-1, 1].map(s => { const e = group(mesh(ell(.19, .2, .07, 18, 12), 0xc97a3a), mesh(ell(.13, .14, .05, 16, 10), 0xffb0b0, 0, 0, .035)); e.position.set(s * .38, .46, -.02); e.rotation.z = -s * .45; head.add(e); return e; });
  const black = mat(0x120c0a, { roughness: .12 });
  const eo = group(), ec = group(), ex = group(); head.add(eo, ec, ex);
  const pupils = [];
  for (const s of [-1, 1]) {
    const e = mesh(G_.sph(.115), black, 0, 0, 0, false), hl = mesh(G_.sph(.036, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), .035, .05, .092, false), hl2 = mesh(G_.sph(.016, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), -.035, -.04, .1, false);
    const g = group(e, hl, hl2); g.position.set(s * .285, .14, .42); g.rotation.y = s * .45; eo.add(g); pupils.push(g);
    const a = mesh(G_.tor(.1, .022, PI, 16), black, s * .3, .1, .5, false); a.rotation.set(0, s * .5, 0); ec.add(a);
    for (const r of [-1, 1]) { const x = mesh(new THREE.BoxGeometry(.24, .045, .04), black, s * .3, .14, .51, false); x.rotation.set(0, s * .5, r * PI / 4); ex.add(x); }
  }
  const brows = group(); head.add(brows);
  for (const s of [-1, 1]) { const w = mesh(G_.cap(.024, .15), mat(0x5a3012), s * .27, .34, .5, false); w.rotation.set(0, s * .4, PI / 2 + s * .5); brows.add(w); } brows.visible = false;
  head.add(mesh(ell(.075, .055, .055, 14, 10), mat(0xff8791, { roughness: .4 }), 0, .02, .61, false));
  const teeth = mesh(G_.box(.11, .11, .04, .02), mat(0xfffdf2), 0, -.2, .56, false); head.add(teeth);
  const mouth = mesh(ell(.09, .06, .05, 14, 10), mat(0x7a2430), 0, -.17, .53, false); head.add(mouth);
  const tongue = mesh(ell(.07, .13, .03, 12, 10), mat(0xff7d8a), .05, -.28, .58, false); tongue.visible = false; head.add(tongue);
  const wm = new THREE.LineBasicMaterial({ color: 0x4d3423, transparent: true, opacity: .6 }), wp = [];
  for (const s of [-1, 1]) for (let i = -1; i < 2; i++) wp.push(V(s * .16, -.05 + i * .03, .54), V(s * .72, .02 + i * .13, .5));
  head.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wp), wm));
  const pm = mat(0xffb3a8), paws = [];
  for (const [x, z, f] of [[-.3, .55, 1], [.3, .55, 1], [-.36, -.4, 0], [.36, -.4, 0]]) { const p = group(mesh(ell(f ? .1 : .13, .08, f ? .15 : .22, 12, 10), pm)); p.position.set(x, .08, z); p.home = p.position.clone(); body.add(p); paws.push(p); }
  body.add(mesh(G_.sph(.09, 12, 10), pm, 0, .48, -.9));
  const held = makeSeed(); held.position.set(0, .52, .98); held.visible = false; body.add(held);
  const sweat = group(); for (const s of [-1, 1]) { const d = mesh(ell(.05, .09, .04, 10, 8), new THREE.MeshStandardMaterial({ color: 0x8fdcff, roughness: .05 }), s * .46, .3, .3, false); d.s = s; sweat.add(d); } sweat.visible = false; head.add(sweat);
  const furs = [b, h, ...cheeks].map(g => g.fur.material), cW = new THREE.Color(0xffffff), cG = new THREE.Color(0x8fce5a), cR = new THREE.Color(0xff9a80);
  const hatSlot = group(); hatSlot.position.set(0, .44, 0); head.add(hatSlot);
  const o = { root, rig, body, head, cheeks, hatSlot, held, tint: 0, tintTo: 0, red: 0, eatT: 0, t: rand(9), cheekV: 0, pose: 'idle', face: 'open', speed: 0, blink: 2, squash: 1, wig: 0 };
  o.lod = k => { for (const g of [b, h, ...cheeks]) g.lod(k); };
  o.update = dt => {
    o.t += dt; const t = o.t, run = clamp(o.speed / 7, 0, 1.4);
    o.blink -= dt; if (o.blink < -.13) o.blink = rand(1.5, 4.5);
    let f = o.face; if (f === 'open' && o.blink < 0) f = 'closed';
    if (o.eatT > 0) o.eatT -= dt; held.visible = o.eatT > 0; const sitUp = o.eatT > 0 && o.pose === 'idle' && o.speed < 1.5, sq = o.pose === 'squat', strain = f === 'strain'; o.tint = damp(o.tint, o.tintTo, 4, dt); o.red = damp(o.red, strain ? 1 : 0, 5, dt); furs.forEach(m => m.color.copy(cW).lerp(cG, o.tint * .85).lerp(cR, o.red * .7)); sweat.visible = strain || f === 'wide' && o.sweat; sweat.children.forEach((d, i) => { d.position.y = .34 - ((t * 1.6 + i * .5) % 1) * .4; });
    eo.visible = f === 'open' || f === 'angry' || f === 'wide' || f === 'gag'; ec.visible = f === 'closed' || strain; ex.visible = f === 'x'; brows.visible = f === 'angry' || strain;
    pupils.forEach(p => p.scale.setScalar(damp(p.scale.x, f === 'wide' ? 1.45 : 1, 14, dt))); tongue.visible = f === 'x' || f === 'gag';
    const big = Math.pow(clamp(o.cheeksN || 0, 0, 40), .62) * .235; o.cheekV = damp(o.cheekV, big, 9, dt);
    cheeks.forEach(c => { const s = .82 + o.cheekV; c.scale.set(s, s * .94, s); c.position.set(c.s * (.33 + o.cheekV * .23), -.16 - o.cheekV * .05, .22 - o.cheekV * .06); });
    const chew = o.chew > 0 ? (o.chew -= dt, Math.sin(t * 34)) : 0;
    mouth.scale.y = o.talk > 0 ? (o.talk -= dt, .6 + Math.abs(Math.sin(t * 22)) * 1.3) : .5 + Math.abs(chew) * .6; teeth.position.y = -.15 - Math.abs(chew) * .02;
    const dead = o.pose === 'dead'; const k = 9;
    rig.rotation.z = dampA(rig.rotation.z, dead ? PI : 0, k, dt); rig.position.y = damp(rig.position.y, dead ? 1.28 : 0, k, dt);
    const w = t * (8 + run * 14);
    if (!dead) {
      body.position.y = Math.abs(Math.sin(w)) * .09 * run + Math.sin(t * 5) * .012; o.sqv = ((o.sqv || 0) + (1 - (o.sq ?? 1)) * 420 * dt) * Math.exp(-15 * dt); o.sq = clamp((o.sq ?? 1) + o.sqv * dt, .55, 1.4); body.scale.set(1 / Math.sqrt(o.sq), o.sq, 1 / Math.sqrt(o.sq)); body.rotation.x = Math.sin(w * 2) * .05 * run;
      body.rotation.y = o.pose === 'wiggle' ? Math.sin(t * 24) * .34 : damp(body.rotation.y, 0, 9, dt);
      head.rotation.x = damp(head.rotation.x, o.pose === 'sleep' ? .4 : o.pose === 'beg' ? -.5 : sitUp ? -.25 + Math.sin(t * 30) * .05 : f === 'gag' ? .3 + Math.sin(t * 20) * .12 : (o.headX || 0), 8, dt); head.rotation.y = damp(head.rotation.y, o.headY || 0, 8, dt); head.rotation.z = Math.sin(t * 1.3) * .04;
      head.position.y = .82 + Math.sin(w + 1) * .05 * run + (o.pose === 'sleep' ? -.18 : 0);
      rig.rotation.x = damp(rig.rotation.x, o.pose === 'beg' ? -.75 : sitUp ? -.6 : sq ? -.3 : (o.tilt || 0), 8, dt); rig.position.x = strain ? Math.sin(t * 60) * .035 : 0; if (sq) body.position.y -= .1;
      paws.forEach((p, i) => { const ph = w + (i === 0 || i === 3 ? 0 : PI); p.position.z = p.home.z + Math.sin(ph) * .26 * run; p.position.y = p.home.y + Math.max(0, Math.cos(ph)) * .16 * run + ((o.pose === 'beg' || sitUp) && i < 2 ? .38 + Math.sin(t * 18) * .06 : 0); p.position.x = damp(p.position.x, sitUp && i < 2 ? p.home.x * .45 : p.home.x, 10, dt); });
    } else { rig.rotation.x = damp(rig.rotation.x, 0, k, dt); body.rotation.y = 0; paws.forEach((p, i) => { p.position.y = p.home.y - .1; p.position.z = p.home.z + (o.twitch > 0 ? Math.sin(t * 30 + i) * .06 : 0); }); if (o.twitch > 0) o.twitch -= dt; }
    ears.forEach((e, i) => e.rotation.x = Math.sin(t * 2.1 + i) * .06 - run * .3);
  };
  return o;
}

/* ================= XƯƠNG, TAY, MẮT dùng chung ================= */
const UP = V(0, 1, 0), _a = V(), _b = V(), _c3 = V(), _n = V();
// khúc hình trụ nối hai điểm; m là Mesh/Group cao 1 đơn vị, gốc ở đáy
const linkTo = (m, a, b, unit = 1) => { m.position.copy(a); _a.copy(b).sub(a); const l = _a.length() || 1e-3; m.scale.set(1, l / unit, 1); m.quaternion.setFromUnitVectors(UP, _a.divideScalar(l)); };
// khuỷu tay cho 2 khúc bằng nhau, tự dài thêm khi với xa
const elbow = (a, b, min, pole, out) => { _a.copy(b).sub(a); const d = _a.length() || 1e-3, l = Math.max(min, d * .57), h = Math.sqrt(Math.max(0, l * l - d * d / 4)); _a.divideScalar(d); _n.copy(pole).addScaledVector(_a, -pole.dot(_a)); if (_n.lengthSq() < 1e-6) _n.set(0, 1, 0); _n.normalize(); return out.copy(a).addScaledVector(_a, d / 2).addScaledVector(_n, h); };

function makeEye({ ball = 0xffffff, iris = 0x6b4226, lid, slit = false, sx = 1.32, sy = 1.5, sz = .72, glow = 0 }) {
  const g = group(), capG = (r, th) => { const q = new THREE.SphereGeometry(r, 28, 12, 0, PI * 2, 0, th); q.rotateX(PI / 2); return q; };
  g.add(mesh(G_.sph(1, 30, 22), mat(ball, { roughness: .22, emissive: glow || 0, emissiveIntensity: glow ? .3 : 1 }), 0, 0, 0, false)); const piv = group(); g.add(piv);
  const ir = mesh(capG(1.015, .56), mat(iris, { roughness: .2 }), 0, 0, 0, false), pu = mesh(capG(1.03, slit ? .62 : .4), mat(0x120b08, { roughness: .1 }), 0, 0, 0, false); if (!slit) piv.add(ir); piv.add(pu);
  const wh = new THREE.MeshBasicMaterial({ color: 0xffffff }), h1 = mesh(capG(1.045, .15), wh, 0, 0, 0, false), h2 = mesh(capG(1.045, .07), wh, 0, 0, 0, false); h1.rotation.set(-.26, .22, 0); h2.rotation.set(.2, -.2, 0); g.add(h1, h2);
  const up = mesh(new THREE.SphereGeometry(1.085, 30, 12, 0, PI * 2, 0, PI / 2), lid, 0, 0, 0, false), lo = mesh(new THREE.SphereGeometry(1.075, 30, 12, 0, PI * 2, PI / 2, PI / 2), lid, 0, 0, 0, false), lash = mesh(new THREE.TorusGeometry(1.085, .055, 8, 40), mat(0x1b120f, { roughness: .4 }), 0, 0, 0, false); lash.rotation.x = PI / 2; up.add(lash); g.add(up, lo); g.scale.set(sx, sy, sz);
  const o = { g, piv, pu, ir, open: 1, low: 0, gx: 0, gy: 0, ps: 1 };
  o.set = (open, low, gx, gy, ps, dt, k = 16) => { o.open = damp(o.open, open, k, dt); o.low = damp(o.low, low, k, dt); o.gx = damp(o.gx, gx, 9, dt); o.gy = damp(o.gy, gy, 9, dt); o.ps = damp(o.ps, ps, 10, dt); const c = .3 - o.low * .95; up.rotation.x = lerp(c, -.92, o.open); lo.rotation.x = lerp(c, 1.12, Math.min(1, o.open * 1.35)) - o.low * .45 * Math.min(1, o.open); piv.rotation.set(-o.gy, o.gx, 0); if (slit) pu.scale.set(.32 * o.ps, 1, 1); else { ir.scale.set(1, 1, 1); pu.scale.set(o.ps, o.ps, 1); ir.visible = o.ps > .3; } h1.visible = h2.visible = o.open > .45; };
  return o;
}

/* Bàn tay: ngón hướng +z, lòng bàn tay hướng -y, cổ tay ở -z */
function handMesh(sk) {
  const root = group(), fingers = []; root.rotation.order = 'YXZ'; root.add(mesh(G_.box(4, 1.5, 4.2, .72), sk)); const w = mesh(ell(1.45, 1.1, 1.7, 18, 12), sk, 0, .05, -2.1); root.add(w);
  [-1.45, -.48, .5, 1.42].forEach((x, i) => {
    const len = [1.25, 1.65, 1.55, 1.1][i], j1 = group(), j2 = group(); j1.position.set(x, 0, 1.85);
    const a = mesh(G_.cap(.46, len), sk, 0, 0, len / 2 + .1); a.rotation.x = PI / 2; j1.add(a); j2.position.z = len + .35; const b = mesh(G_.cap(.43, len * .75), sk, 0, 0, len * .4); b.rotation.x = PI / 2; j2.add(b);
    j2.add(mesh(ell(.26, .1, .34, 12, 8), mat(0xffe3d3), 0, .38, len * .75, false)); j1.add(j2); root.add(j1); fingers.push([j1, j2]);
  });
  const th = group(), t1 = mesh(G_.cap(.52, 1.7), sk, 0, 0, 1); t1.rotation.x = PI / 2; th.add(t1); th.position.set(2, -.1, -.6); th.rotation.y = .75; root.add(th);
  const o = { root, fingers, th, c: [.15, .15, .15, .15] };
  o.curl = (c, dt, wob = 0, t = 0) => { fingers.forEach(([a, b], i) => { const q = Array.isArray(c) ? c[i] : c; o.c[i] = damp(o.c[i], q, 10, dt); const w = Math.sin(t * 6 + i * .7) * wob; a.rotation.x = o.c[i] + w; b.rotation.x = o.c[i] * 1.15 + w; }); th.rotation.x = o.c[1] * .7; };
  return o;
}

/* ================= NGƯỜI (con sen, mẹ sen, bác sĩ) ================= */
// open: mở mí, low: mí dưới, pup: đồng tử, s: cười, h: há, w: rộng miệng, bi/by: mày
const MOOD = {
  happy: { open: .95, s: .95, w: 1.25 }, love: { open: 1.02, low: .15, pup: 1.35, s: 1, h: .8, w: 1.35, by: .35 }, bliss: { open: 0, low: .62, s: 1.1, h: .12, w: 1.35, by: .4 }, sad: { open: .72, s: -.85, w: 1, bi: -.4, by: .1 }, cry: { open: .38, low: .35, s: -1, h: .75, w: 1.35, bi: -.48 },
  angry: { open: .62, low: .12, pup: .75, s: -.7, w: 1.1, bi: .45, by: -.55 }, shock: { open: 1.25, pup: .42, s: -.15, h: 2, w: .85, by: 1.15 }, stare: { open: 1.22, pup: .45, s: -.05, w: .7, by: .75 }, flat: { open: .7, s: 0, w: .9, by: -.1 }, tired: { open: .4, s: -.3, w: .9, bi: -.18, by: -.2 },
  asleep: { open: 0, s: -.1, h: .34, w: .62 }, twitch: { open: 0, s: -.25, w: .7, bi: .2, by: .35 }, kiss: { open: 0, low: .3, s: 0, w: .2, kiss: 1, by: .5 }, gag: { open: .3, low: .4, pup: .6, s: -1, h: 1.1, w: 1.25, bi: -.45, green: 1, tongue: 1 }, smug: { open: .5, low: .1, s: .85, w: .95, by: .1 }, chew: { open: .6, s: .3, w: .9, chew: 1 }, suspect: { open: .42, low: .3, s: -.2, w: .75, bi: .3, by: -.3 }
};
const MD = { open: .95, low: 0, pup: 1, s: 0, h: 0, w: 1, bi: 0, by: 0, kiss: 0, green: 0, tongue: 0, chew: 0 };

function makeHuman({ hair = 0x2a1b18, hoodie = 0x1fa79a, skin = C.skin, glasses = true, style = 'boy' } = {}) {
  const root = group(), head = group(), torso = group(); root.add(torso, head);
  const sk = new THREE.MeshStandardMaterial({ color: skin, roughness: .6 }), skB = new THREE.Color(skin), skG = new THREE.Color(0x9ccf6a), hm = mat(hair, { roughness: .9 }), hd = mat(hoodie, { roughness: .95 });
  const kx = y => 1 + .15 * Math.sin(clamp(-y / 6.1, 0, 1) * PI), skull = ell(5.6, 6.1, 5.4, 48, 36), sp = skull.attributes.position; for (let i = 0; i < sp.count; i++) { const k = kx(sp.getY(i)); sp.setX(i, sp.getX(i) * k); sp.setZ(i, sp.getZ(i) * k); } skull.computeVertexNormals(); head.add(mesh(skull, sk));
  const surf = (x, y) => { const k = kx(y); return 5.4 * k * Math.sqrt(Math.max(.04, 1 - (y / 6.1) ** 2 - (x / (5.6 * k)) ** 2)); };
  const blush = mat(0xff8d78, { transparent: true, opacity: .5 }); for (const s of [-1, 1]) { const e = group(mesh(ell(.75, 1.5, 1.2, 18, 14), sk), mesh(ell(.4, .95, .8, 14, 10), mat(0xe8a57f), s * .42, 0, .25, false)); e.position.set(s * 5.5, -.4, .1); head.add(e); const bl = mesh(ell(1.05, .6, .2, 16, 10), blush, s * 3.35, -2.05, surf(3.35, -2.05) - .02, false); bl.rotation.y = s * .6; head.add(bl); }
  // tóc
  const cap = mesh(new THREE.SphereGeometry(1, 40, 24, 0, PI * 2, 0, PI * .53), hm, 0, .75, -.7); cap.scale.set(6.15, 6.3, 6); cap.rotation.x = -.38; head.add(cap); const hairs = [cap];
  const tuft = (x, y, z, r, l, rx, rz) => { const c = mesh(ell(r, l, r * .8, 14, 10), hm, x, y, z); c.rotation.set(rx, 0, rz); head.add(c); hairs.push(c); return c; };
  if (style !== 'mom') [[-4, 4.1, 3, 1.3, 2.3, -.5, .9], [-2, 5, 3.9, 1.3, 2.5, -.7, .5], [.4, 5.2, 4.1, 1.4, 2.4, -.8, -.2], [2.6, 4.9, 3.6, 1.3, 2.4, -.7, -.7], [4.4, 3.8, 2.4, 1.2, 2.2, -.3, -1], [0, 7.2, -.5, .9, 2, .2, .4], [1.3, 7.1, -.8, .8, 1.8, .1, -.5], [-5.6, 1.6, .4, .9, 2.2, 0, .05], [5.6, 1.6, .4, .9, 2.2, 0, -.05]].forEach(a => tuft(...a));
  else for (let r = 0; r < 3; r++) for (let i = -2; i < 3; i++) { const c = mesh(G_.cyl(.95, .95, 2.1, 14), mat(0xff7da0), i * 2.3, 5.6 - Math.abs(i) * .75 - r * .1, 3.2 - r * 2.6 - Math.abs(i) * .5); c.position.y += (r === 1 ? .9 : r === 2 ? .3 : 0); c.rotation.z = PI / 2; head.add(c); }
  // mắt, mày
  const eyes = [-1, 1].map(s => { const e = makeEye({ lid: sk, iris: style === 'mom' ? 0x3c2415 : 0x5f3a20 }); e.g.position.set(s * 2.15, .15, 4.72); e.g.rotation.y = s * .28; e.s = s; head.add(e.g); return e; });
  const bags = group(); head.add(bags); for (const s of [-1, 1]) for (const k of [0, 1]) { const b = mesh(G_.tor(1.15 + k * .3, .12, PI * .8, 18), mat(0x8a5c7e), s * 2.1, -.95 - k * .2, 5.05 - k * .06, false); b.rotation.set(0, s * .3, PI + PI * .1); bags.add(b); } bags.visible = false;
  const brows = [-1, 1].map(s => { const b = mesh(G_.cap(.25, 1.7), style === 'mom' ? mat(0x4a2c22) : hm, s * 2.2, 2.35, 5.2, false); b.s = s; b.rotation.set(0, s * .3, PI / 2); head.add(b); return b; });
  const nose = mesh(ell(.58, .52, .62, 18, 14), sk, 0, -1.35, 5.6, false); head.add(nose);
  const gl = group(); if (glasses) { const gm = mat(0x222222, { roughness: .35 }), gx = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .09, depthWrite: false }); for (const s of [-1, 1]) { const g = group(mesh(G_.tor(1.85, .16), gm, 0, 0, 0, false), mesh(new THREE.CircleGeometry(1.75, 24), gx, 0, 0, 0, false)); g.position.set(s * 2.18, 0, 5.85); g.rotation.y = s * .2; gl.add(g, seg(V(s * 3.95, .1, 5.5), V(s * 5.6, .3, .8), .12, gm)); } gl.add(seg(V(-.45, .2, 6.15), V(.45, .2, 6.15), .14, gm)); } head.add(gl);
  // miệng: các dải lưới tính lại theo nét mặt
  const NM = 23, strip = m => { const g = new THREE.BufferGeometry(), n = new Float32Array(NM * 6), id = []; for (let i = 0; i < NM * 2; i++) n[i * 3 + 2] = 1; for (let i = 0; i < NM - 1; i++) id.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NM * 6), 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setIndex(id); const o = mesh(g, m, 0, 0, 0, false); o.frustumCulled = false; o.receiveShadow = false; head.add(o); return o; };
  const DS = { side: THREE.DoubleSide, roughness: .8 }, mIn = strip(mat(0x5e1420, DS)), mTo = strip(mat(0xff7d8a, DS)), mTe = strip(mat(0xfffaf0, DS)), lU = strip(mat(0xa8433f, DS)), lL = strip(mat(0xa8433f, DS)), Q = { ...MD };
  const put = (o, i, x, y1, y2, d) => { const p = o.geometry.attributes.position; p.setXYZ(i * 2, x, y1, surf(x, y1) + d); p.setXYZ(i * 2 + 1, x, y2, surf(x, y2) + d); };
  const drawMouth = h => { for (let i = 0; i < NM; i++) { const u = i / (NM - 1) * 2 - 1, c = Math.sqrt(Math.max(0, 1 - u * u)), x = u * Q.w * 1.2, base = -3.45 + Q.s * .62 * (u * u - .45), top = base + h * .36 * c, bot = base - h * .8 * c; put(mIn, i, x, top, bot, .05); put(mTe, i, x, top, top - Math.min(.36, h * .42) * Math.sqrt(c), .08); put(mTo, i, x, bot + Math.min(.62, h * .5) * c, bot, .065); put(lU, i, x, top + .1, top - .06, .1); put(lL, i, x, bot + .06, bot - .1, .1); } for (const o of [mIn, mTe, mTo, lU, lL]) o.geometry.attributes.position.needsUpdate = true; mTe.visible = h > .3; };
  const kissL = mesh(G_.tor(.46, .3, PI * 2, 24), mat(0xe8596b), 0, -3.4, 5.65, false), tongue = mesh(ell(.6, 1.25, .22, 18, 14), mat(0xff7d8a), 0, -4.7, 5.2, false); tongue.rotation.x = -.35; head.add(kissL, tongue);
  const tearM = new THREE.MeshStandardMaterial({ color: 0x8fdcff, roughness: .05, transparent: true, opacity: .85 }), tears = [-1, 1].map(s => { const t = mesh(ell(.34, .5, .3, 12, 10), tearM, s * 2.4, -1, 5.6, false); t.visible = false; t.s = s; head.add(t); return t; });
  // bong bóng mũi, kẹp mũi, vết phím in lên má, bọt kem đánh răng
  const bub = mesh(G_.sph(1, 26, 20), new THREE.MeshStandardMaterial({ color: 0xd8f6ff, roughness: .03, transparent: true, opacity: .5, depthWrite: false }), .5, -1.75, 6.1, false); bub.add(mesh(G_.sph(.16, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), .35, .5, .7, false)); bub.visible = false; head.add(bub);
  const peg = group(mesh(G_.box(.32, 2.1, .5, .08), 0xf0c24b, -.42, -.2, 0), mesh(G_.box(.32, 2.1, .5, .08), 0xf0c24b, .42, -.2, 0), mesh(G_.cyl(.2, .2, .62, 12), mat(0xb9bcc2, { metalness: .8, roughness: .3 }), 0, -.35, 0)); peg.children[0].rotation.z = -.16; peg.children[1].rotation.z = .16; peg.position.set(0, -1.75, 6.25); peg.rotation.x = -.35; peg.visible = false; head.add(peg);
  const keysD = mesh(new THREE.PlaneGeometry(2.7, 1.9), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(180, 126, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = c.fillStyle = 'rgba(178,58,48,.85)'; c.lineWidth = 4; c.font = '700 34px "Baloo 2",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; ['NGU', 'ROI'].map(Tr).forEach((r, j) => [...r].forEach((l, i) => { const x = 8 + i * 56 + j * 6, y = 8 + j * 58; c.strokeRect(x, y, 46, 46); c.fillText(l, x + 23, y + 26); })); }) }), -3.5, -1.5, 4.75, false); keysD.rotation.set(.12, -.72, .12); keysD.visible = false; head.add(keysD);
  const foam = group(); for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2, x = Math.cos(a) * 1.5, y = -3.5 + Math.sin(a) * .95; foam.add(mesh(G_.sph(rand(.3, .55), 12, 10), mat(0xffffff, { roughness: .4 }), x, y, surf(x, y) + .15, false)); } foam.visible = false; head.add(foam);
  if (style === 'vet') head.add(mesh(ell(3.7, 2.6, 1.7, 26, 18), mat(0x9fdde0), 0, -3.4, 4, false));
  // thân áo
  const nk = mesh(G_.cyl(2.1, 2.5, 4.6, 22), sk, 0, 1.2, 0); torso.add(nk);
  const prof = new THREE.SplineCurve([[.01, .9], [2.6, .7], [5, -.9], [7.2, -2.8], [8.2, -6], ...(style === 'mom' ? [[8.2, -8]] : [[8.3, -11], [8.5, -18], [8.6, -30]])].map(a => new THREE.Vector2(...a))).getPoints(40), hex = '#' + new THREE.Color(style === 'vet' ? 0x7cc9dc : hoodie).getHexString();
  const shirt = canvasTex(1024, 1024, (c, w, h) => { c.fillStyle = hex; c.fillRect(0, 0, w, h); if (style === 'boy') { c.fillStyle = '#ffc629'; c.font = '800 62px "Baloo 2",sans-serif'; c.textAlign = 'center'; c.fillText('ĐANG CỐ', w / 2, 610); c.fillStyle = '#fff3d6'; c.font = '600 34px "Baloo 2",sans-serif'; c.fillText('(cố ngủ thêm)', w / 2, 660); c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 7; c.beginPath(); c.moveTo(w / 2 - 110, 900); c.lineTo(w / 2 - 80, 740); c.lineTo(w / 2 + 80, 740); c.lineTo(w / 2 + 110, 900); c.stroke(); } if (style === 'vet') { c.strokeStyle = '#4c9db2'; c.lineWidth = 5; c.fillStyle = '#fff'; c.font = '700 34px "Baloo 2",sans-serif'; c.textAlign = 'center'; c.fillText('BS. MÁ', w / 2 + 90, 560); c.beginPath(); c.moveTo(w / 2, 300); c.lineTo(w / 2, h); c.stroke(); } if (style === 'mom') for (let i = 0; i < 60; i++) { c.fillStyle = i % 2 ? '#ffb0c8' : '#ffd86b'; c.beginPath(); c.arc((i * 173) % w, (i * 311) % h, 17, 0, 7); c.fill(); } });
  shirt.flipY = false; shirt.wrapS = THREE.RepeatWrapping; shirt.offset.x = .5; const body = mesh(new THREE.LatheGeometry(prof, 56), new THREE.MeshStandardMaterial({ map: shirt, roughness: .95, side: THREE.DoubleSide })); body.scale.z = .62; torso.add(body);
  if (style === 'boy') { const hood = mesh(G_.tor(3.6, 1.3, PI * 2, 34), hd, 0, .5, -.6); hood.rotation.x = PI / 2 - .3; hood.scale.set(1.08, 1, 1); torso.add(hood); for (const s of [-1, 1]) { torso.add(mesh(G_.cap(.16, 3), mat(0xfff3d6), s * 1.3, -2.3, 5.05), mesh(G_.cyl(.2, .2, .5, 10), mat(0xc9ccd1, { metalness: .7, roughness: .3 }), s * 1.3, -4.1, 5.2)); } }
  // tay
  const sl = style === 'vet' ? mat(0x7cc9dc, { roughness: .95 }) : hd, uG = new THREE.CylinderGeometry(1.75, 2.35, 1, 22, 1), fG = new THREE.CylinderGeometry(1.5, 1.8, 1, 22, 1); uG.translate(0, .5, 0); fG.translate(0, .5, 0);
  const arms = [-1, 1].map(s => { const A = { s, hand: handMesh(sk), u: mesh(uG, sl), f: mesh(fG, sl), sh: mesh(G_.sph(2.4), sl), el: mesh(G_.sph(1.82), sl), cuff: mesh(G_.tor(1.45, .42, PI * 2, 22), sl), p: V(s * 6, -10, -14), c: .2, pole: V(s, 0, 0), live: false }; if (s < 0) A.hand.root.scale.x = -1; root.add(A.u, A.f, A.sh, A.el, A.cuff, A.hand.root); return A; });
  const POSE = {
    sit: { h: V(0, 16.5, -25), r: [.22, 0, 0], t: V(0, 8, -26), tr: [0, 0, 0] }, away: { h: V(0, -22, -38), r: [0, 0, 0], t: V(0, -30, -38), tr: [0, 0, 0] }, menu: { h: V(3.6, 9.4, -17), r: [.05, 0, -.03], t: V(3.6, .9, -21), tr: [0, 0, 0] },
    lean: { h: V(0, 12, -17.5), r: [.12, 0, 0], t: V(0, 3.7, -21.5), tr: [.18, 0, 0] }, face: { h: V(0, 12.8, -16.5), r: [0, 0, 0], t: V(0, 4.4, -20.5), tr: [.1, 0, 0] }, shock: { h: V(0, 18.5, -27), r: [.1, 0, .08], t: V(0, 10, -27.5), tr: [-.1, 0, 0] },
    work: { h: V(7.4, 14.6, -21), r: [.34, .95, 0], t: V(7.2, 6.3, -22.6), tr: [.08, .55, 0] }, drink: { h: V(-9, 15.4, -22), r: [.08, -.3, 0], t: V(-9, 7, -23.4), tr: [.04, -.25, 0] },
    sleep: { h: V(-.6, 6.7, -15.6), r: [.12, .1, .95], t: V(4.6, 7.4, -21.4), tr: [.95, -.12, -.22] }, wake: { h: V(-.2, 10.4, -16.4), r: [.12, .05, .34], t: V(3, 6.6, -22), tr: [.62, -.06, -.1] }
  };
  const ph = mesh(G_.box(4.4, 8, .55, .3), mat(0x22252b, { roughness: .3 })); ph.add(mesh(G_.box(1.5, 1.5, .2, .1), mat(0x3a3f48), -1.1, 2.8, -.3), mesh(ell(.6, .6, .1, 16, 8), 0xff9fa6, .2, -1, -.3)); ph.visible = false; root.add(ph);
  const o = { root, head, torso, hairs, gl, mood: 'happy', pose: 'away', act: null, talk: 0, look: V(), t: 0, POSE, bags, bub, peg, keysD, foam, gl, nod: 0, shake: 0, blink: 2, arms, hand: null, glMode: 'on', raise: 0, drool: 0, mugP: V(-22, -.6, -7), ph };
  // tư thế tay nghỉ: [x, y, z, rx, ry, rz, độ gập ngón] tính theo gốc người
  const HP = (s, H) => {
    const h = H, a = o.act, t = o.t; if (o.pose === 'away' || style === 'mom') return [s * 9.4, h.y - 27, h.z + 1, .2, 0, 0, .3];
    if (o.pose === 'sleep' || o.pose === 'wake') return s < 0 ? [2.2, .75, -12.4, 0, PI * .5, 0, .35] : [-5.6, .75, -14, 0, -PI * .5, 0, .35];
    const face = (x, y, z, rx, ry, rz, c) => [h.x + s * x, h.y + y, h.z + z, rx, s * ry, s * rz, c];
    if (a === 'nose' && s > 0) return face(1.1, -6.1 + Math.sin(t * 7) * .18, 6.6, -PI / 2 + .1, -.25 + Math.sin(t * 7) * .25, 0, [.05, 1.7, 1.7, 1.7]); if (a === 'phone') return face(3, -9.4, 7.6, -PI / 2 + .35, -.85, 0, .7);
    if (a === 'type') return s < 0 ? [12.8, 1.1 + Math.max(0, Math.sin(t * 17)) * .55, -15.2, .1, 1, 0, .5] : [15, 1.1 + Math.max(0, Math.sin(t * 17 + 2)) * .55, -11.4, .1, 1.1, 0, .5]; if (a === 'mug' && s < 0) return [o.mugP.x + 4, o.mugP.y + 2.7, o.mugP.z - 1.4, -.1, -.5, 0, 1.1];
    if (a === 'chin' && s > 0) return face(3.3, -7.4, 2.6, -PI / 2, -.7, 0, 1.35); if (a === 'point') return s > 0 ? face(4, -9, 9, .1, -.3, 0, [0, 1.6, 1.6, 1.6]) : [h.x - 6.3, .15, -14.3, 0, .2, 0, .2]; if (a === 'palm' && s > 0) return face(.8, -2.6, 7.6, -PI / 2, 0, 0, -.05); if (a === 'brush' && s > 0) return face(4.4, -4.4 + Math.sin(t * 22) * .35, 8, -.4, -1.2, 0, 1.4); if (a === 'pray') return face(1, -8, 7, -PI / 2 + .15, -PI / 2, 0, 0); if (a === 'mouth') return s > 0 ? face(1.4, -7.6, 8.2, -1.2, -.4, 0, .9) : [h.x - 6.3, .15, -14.3, 0, .2, 0, .2];
    if (o.mood === 'shock' && !a) return face(6.1, -4.8, 2.4, -PI / 2, -PI / 2, 0, .12); if (o.mood === 'cry' && !a) return face(2.7, -3.6 + Math.sin(t * 5 + s) * .3, 7.2, -PI / 2, -.35, 0, 1.45); if (o.mood === 'love' && !a && o.pose !== 'sit') return face(1.15, -8.2, 6.4, -PI / 2 + .1, -PI / 2, 0, .1);
    return [(o.pose === 'menu' ? h.x : h.x * .6) + s * 6.4, .15 + (o.pose === 'shock' ? 1 : 0), -14.2, 0, s * .22, 0, .16 + (o.talk > 0 ? Math.max(0, Math.sin(t * 5 + s * 2)) * .25 : Math.max(0, Math.sin(t * 9 + s)) * .12 * (Math.sin(t * .7) > .5 ? 1 : 0))];
  };
  if (style === 'mom') { torso.scale.x = .86; arms.forEach(A => [A.u, A.f, A.sh, A.el, A.cuff].forEach(m => m.visible = false)); }

  const S = V(), W_ = V(), E = V(), PL = V();
  o.snap = p => { o.pose = p; const P = POSE[p]; head.position.copy(P.h); torso.position.copy(P.t); head.rotation.set(...P.r); torso.rotation.set(...P.tr); arms.forEach(A => { const h = HP(A.s, head.position); A.p.set(h[0], h[1], h[2]); A.hand.root.rotation.set(h[3], h[4], h[5]); }); };
  o.snap('away');
  o.mouthW = out => head.localToWorld(out.set(0, -3.6, 5.6));
  o.update = dt => {
    o.t += dt; const P = POSE[o.pose], t = o.t, m = o.mood, T = MOOD[m] || MOOD.happy; o.talk = Math.max(0, o.talk - dt); o.nod = Math.max(0, o.nod - dt); o.shake = Math.max(0, o.shake - dt); o.blink -= dt; if (o.blink < -.13) o.blink = rand(2, 5);
    const act = o.hand && o.hand.active && o.hand.owner === o, zz = o.pose === 'sleep', br = Math.sin(t * (zz ? 1.35 : 1.9)); o.raise = damp(o.raise, act && o.hand.root.position.z > -10 && (o.pose === 'sit' || o.pose === 'lean') ? 5 : 0, 4, dt);
    _c3.copy(P.h); _c3.y += o.raise + br * (zz ? .28 : .09); _c3.z += o.raise * .5; dampV(head.position, _c3, 4, dt); _c3.copy(P.t); _c3.y += o.raise + br * (zz ? .42 : .07); _c3.z += o.raise * .2; dampV(torso.position, _c3, 4, dt); body.scale.set(1 + br * .012, 1, .62 * (1 + br * (zz ? .06 : .02)));
    ['x', 'y', 'z'].forEach((a, i) => { head.rotation[a] = damp(head.rotation[a], P.r[i] + (o.talk > 0 && !zz ? Math.sin(t * (5 + i * 2)) * .05 : 0) + (a === 'x' ? (o.nod > 0 ? Math.sin(t * 12) * .15 : 0) + o.raise * .06 + (o.act === 'phone' ? .22 : 0) : 0) + (a === 'z' && o.shake > 0 ? Math.sin(t * 18) * .13 : 0), 6, dt); torso.rotation[a] = damp(torso.rotation[a], P.tr[i], 4, dt); });
    for (const k in MD) Q[k] = damp(Q[k], T[k] ?? MD[k], k === 'green' ? 2 : 13, dt);
    // mắt nhìn theo hamster
    const lk = head.worldToLocal(_c3.copy(o.look)), gx = clamp(Math.atan2(lk.x, lk.z) * .75, -.5, .5), gy = clamp((Math.atan2(lk.y - .3, Math.hypot(lk.x, lk.z)) + .1) * .8, -.55, .4), bl = o.blink < 0 && T.open > .3 && m !== 'stare' && m !== 'shock' ? 0 : 1; eyes.forEach(e => { const one = m === 'twitch' && e.s > 0 ? .3 + Math.sin(t * 30) * .12 : 0; e.set(Math.max(one, T.open === undefined ? .95 : T.open) * bl, T.low || 0, gx - e.s * .04, gy, T.pup || 1, dt, bl ? 15 : 40); });
    brows.forEach(b => { b.rotation.z = PI / 2 + b.s * Q.bi; b.position.y = 2.45 + Q.by; b.position.z = 5.2 - Q.by * .18; });
    let h = Q.h; if (o.talk > 0) h = Math.max(.12, h * .35 + Math.abs(Math.sin(t * 15)) * 1.15 + .1); if (Q.chew > .5) h = .06 + Math.abs(Math.sin(t * 13)) * .28; if (zz) h = .28 + Math.max(0, -br) * .5; if (o.yawn > 0) { o.yawn -= dt; h = 2.3; } drawMouth(h); const ks = Q.kiss > .5; for (const s of [mIn, mTo, lU, lL]) s.visible = !ks; if (ks) mTe.visible = false; kissL.visible = ks; tongue.visible = Q.tongue > .4; tongue.scale.y = Q.tongue * (1 + Math.sin(t * 9) * .08); sk.color.copy(skB).lerp(skG, Q.green * .75);
    tears.forEach(q => { q.visible = m === 'cry'; const u = (t * .8 + (q.s > 0 ? .5 : 0)) % 1; q.position.y = -1 - u * 3.6; q.position.z = surf(2.4, q.position.y) + .1; });
    if (glasses) { const G1 = zz || o.pose === 'wake' ? [.5, -1.15, .28, .24] : o.glMode === 'off' ? [0, 40, 0, 0] : o.glMode === 'up' ? [0, 3.9, -.5, 0] : [0, .1, 0, 0]; gl.position.set(damp(gl.position.x, G1[0], 8, dt), damp(gl.position.y, G1[1], 8, dt), damp(gl.position.z, G1[2], 8, dt)); gl.rotation.z = damp(gl.rotation.z, G1[3], 8, dt); gl.visible = gl.position.y < 12; }
    if (zz && m === 'asleep') { bub.visible = true; const q = .18 + Math.max(0, br * .5 + .5) * 1.15; bub.scale.setScalar(q); bub.position.set(.55 + q * .5, -1.75 - q * .3, 6 + q * .55); } else bub.visible = false;
    ph.visible = o.act === 'phone' && arms[0].p.y > head.position.y - 11; if (ph.visible) { ph.position.set(head.position.x, head.position.y - 7.4, head.position.z + 9.2); ph.rotation.set(.35, 0, 0); }
    // tay
    root.updateMatrixWorld(true); arms.forEach(A => {
      const live = act && A.s > 0; A.hand.root.visible = !live && style !== 'mom'; S.set(A.s * 7.1, -3.3, 0).applyEuler(torso.rotation).add(torso.position);
      if (live) { const hr = o.hand.root; W_.set(0, .05, -2.7).applyEuler(hr.rotation).add(hr.position).sub(root.position); PL.set(.35, 1, .15); A.p.copy(hr.position).sub(root.position); }
      else { const H = HP(A.s, head.position); dampV(A.p, _c3.set(H[0], H[1], H[2]), zz ? 5 : 8, dt); const r = A.hand.root; r.position.copy(A.p); r.rotation.x = dampA(r.rotation.x, H[3], 9, dt); r.rotation.y = dampA(r.rotation.y, H[4], 9, dt); r.rotation.z = dampA(r.rotation.z, H[5], 9, dt); A.hand.curl(H[6], dt); W_.set(0, .05, -2.7).applyEuler(r.rotation).add(r.position); PL.set(A.s * 1, zz ? -.25 : -.45, zz ? .15 : -.25); }
      elbow(S, W_, 8, PL, E); if (!live && o.pose !== 'away' && style !== 'mom') E.y = Math.max(E.y, 1.2); linkTo(A.u, S, E); linkTo(A.f, E, W_); A.sh.position.copy(S); A.el.position.copy(E); A.cuff.position.copy(W_); A.cuff.quaternion.setFromUnitVectors(_n.set(0, 0, 1), _a.copy(W_).sub(E).normalize());
    });
  };
  return o;
}

/* ================= BÀN TAY ĐANG THÒ VÀO CHUỒNG (tay phải của sen hoặc bác sĩ) ================= */
function makeHand(skin = C.skin) {
  const H = handMesh(new THREE.MeshStandardMaterial({ color: skin, roughness: .6 })), root = H.root, hold = group(); hold.position.set(0, -1.6, 1.6); root.add(hold); root.visible = false;
  const o = { root, hold, target: V(), curl: .15, k: 5, home: V(0, 30, -24), pitch: 0, yaw: 0, roll: 0, wob: 0, t: 0, active: false, going: false, owner: null };
  o.on = () => { if (o.active) return; const A = o.owner.arms[1]; o.active = true; root.position.copy(A.p).add(o.owner.root.position); root.rotation.set(A.hand.root.rotation.x, A.hand.root.rotation.y, 0); root.visible = true; };
  o.snapTo = v => { o.on(); o.going = false; o.target.copy(v); }; o.put = v => { o.on(); o.going = false; root.position.copy(v); o.target.copy(v); }; o.off = () => { o.active = o.going = false; root.visible = false; root.rotation.set(0, 0, 0); };
  o.update = dt => {
    o.t += dt; if (!o.active) return; if (o.going) { const A = o.owner.arms[1]; o.target.set(6.4, .6, -14.2).add(o.owner.root.position); if (root.position.distanceTo(o.target) < 1.1) { A.p.copy(root.position).sub(o.owner.root.position); A.hand.root.rotation.copy(root.rotation); return o.off(); } }
    // vách kính cao 8.5 ở z = -8.3: tay phải vòng lên trên miệng chuồng
    const p = root.position, a = p.z < -9.2, b = o.target.z < -9.2; _b.copy(o.target); if (a !== b) { if (p.y < 10.4) { _b.set(lerp(p.x, o.target.x, .4), 13, a ? Math.min(p.z, -11.5) : Math.max(p.z, -5)); } else _b.y = Math.max(12, o.target.y); } dampV(p, _b, a !== b ? Math.max(9, o.k) : o.k, dt);
    H.curl(o.curl, dt, o.wob, o.t); root.rotation.x = dampA(root.rotation.x, o.pitch, 6, dt); root.rotation.y = dampA(root.rotation.y, o.yaw, 6, dt); root.rotation.z = dampA(root.rotation.z, o.roll, 6, dt);
  };
  return o;
}

/* ================= MÈO ================= */
function makeCat() {
  const root = group(), neck = group(), head = group(), g1 = '#8b919e', g2 = '#565b68', w = '#f4f1ea', F = { len: .5, dens: 6.2, shells: 13 }, gm = mat(0x7b818e, { roughness: 1 });
  const body = group(fur(ell(5.9, 7, 6, 40, 30), v => Math.abs(v.x) < 2.6 && v.z > 1.5 ? w : Math.sin(v.y * 1.9) > .6 ? g2 : g1, F)); body.position.set(0, 4.6, -5.6); root.add(body, neck, head); neck.add(fur(ell(3.9, 3.7, 3.6, 28, 20), v => v.z > 1.2 && v.y < 1.6 ? w : g1, F));
  for (const s of [-1, 1]) { const h = group(fur(ell(2.9, 3.6, 4, 24, 18), v => Math.sin(v.y * 1.9 + 1) > .6 ? g2 : g1, F)); h.position.set(s * 4.9, 2.4, -4.6); root.add(h); }
  head.add(fur(ell(5.6, 4.9, 4.8, 44, 32), v => (v.y < -.9 && Math.abs(v.x) < 3.5 && v.z > 0) ? w : ((Math.sin(v.x * 2.1) > .5 && v.y > 1.4) || (Math.abs(v.x) > 4 && Math.sin(v.y * 3) > .4)) ? g2 : g1, F));
  const ears = [-1, 1].map(s => { const e = group(mesh(new THREE.ConeGeometry(1.9, 3.9, 22), gm, 0, 1.7, 0), mesh(new THREE.ConeGeometry(1.15, 2.8, 18), mat(0xffb0b0), 0, 1.4, .72, false)); e.position.set(s * 3.3, 3.2, 0); e.s = s; head.add(e); return e; });
  for (const s of [-1, 1]) { head.add(mesh(ell(1.55, 1.2, 1.15, 22, 16), mat(0xf7f4ee, { roughness: 1 }), s * 1.08, -1.75, 4.75, false)); for (let i = -1; i < 2; i++) { head.add(seg(V(s * 1.6, -1.5 + i * .3, 5.4), V(s * 7, -1 + i * 1.1, 5), .045, mat(0xffffff)), mesh(G_.sph(.09, 8, 6), 0x565b68, s * (1.3 + .3 * i), -1.6 - .25 * Math.abs(i), 5.85, false)); } }
  const lidM = mat(0x767c89, { roughness: 1 }), eyes = [-1, 1].map(s => { const e = makeEye({ ball: 0xd2ec44, lid: lidM, slit: true, glow: 0x6d8a00, sx: 1.45, sy: 1.45, sz: .85 }); e.g.position.set(s * 2.25, .7, 4.25); e.g.rotation.y = s * .36; e.s = s; head.add(e.g); return e; });
  head.add(mesh(ell(.6, .42, .38, 16, 12), mat(0xff8791, { roughness: .4 }), 0, -.85, 5.8, false)); const mouth = mesh(ell(1.05, .95, .4, 20, 14), mat(0x6b1825), 0, -2.85, 5.05, false), fangs = group(); for (const s of [-1, 1]) { const f = mesh(new THREE.ConeGeometry(.17, .75, 10), 0xffffff, s * .62, -2.75, 5.5, false); f.rotation.x = PI; fangs.add(f); } head.add(mouth, fangs);
  const legG = r => { const g = new THREE.CylinderGeometry(r * .88, r, 7, 20, 6); g.translate(0, 3.5, 0); return g; };
  const legs = [-1, 1].map(s => {
    const u = fur(legG(1.75), v => Math.sin(v.y * 2.2) > .55 ? g2 : g1, F), f = fur(legG(1.5), v => v.y > 3.6 ? w : Math.sin(v.y * 2.2) > .55 ? g2 : g1, F), sh = fur(ell(1.9, 1.9, 1.9, 18, 14), () => g1, F), el = fur(ell(1.55, 1.55, 1.55, 16, 12), () => g1, F), paw = group(), pf = fur(ell(1.95, 1.25, 2.1, 26, 18), () => w, { len: .16, dens: 9, shells: 9 }), pk = mat(0xff9fa6, { roughness: .6 }); paw.add(pf); paw.rotation.order = 'YXZ';
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .95, z = 1.55 - Math.abs(i - 1.5) * .28, t = fur(ell(.62, .62, .72, 14, 10), () => w, { len: .12, dens: 11, shells: 7 }); t.position.set(x, -.05, z); paw.add(t, mesh(ell(.42, .24, .46, 14, 10), pk, x, -.7, z + .05, false)); const c = mesh(new THREE.ConeGeometry(.1, .7, 8), mat(0xfffdf0), x, -.2, z + .85, false); c.rotation.x = PI / 2 + .35; c.claw = 1; paw.add(c); } paw.add(mesh(ell(1.05, .32, .8, 20, 12), pk, 0, -1.22, -.15, false));
    root.add(u, f, sh, el, paw); return { s, u, f, sh, el, paw, p: V(s * 2.9, .7, 1.4), r: 0, flat: 0 };
  });
  const tail = Array.from({ length: 11 }, (_, i) => { const t = fur(ell(1.25 - i * .06, 1.25 - i * .06, 1.25 - i * .06, 14, 10), () => i % 3 === 2 ? g2 : g1, { len: .4, dens: 6.5, shells: 8 }); root.add(t); return t; });
  const o = { root, head, legs, t: 0, x: 0, y: -26, rage: 0, look: V(), mode: 'idle', mt: 0, tx: 0, tz: 0, act: 1, press: 0, stand: 0, lid: .62, talk: 0 };
  root.position.set(0, -26, -16); root.visible = false; o.set = (m, x, z) => { o.mode = m; o.mt = 0; if (x !== undefined) { o.tx = x; if (m === 'wind' || m === 'over' || m === 'push') o.act = x >= root.position.x ? 1 : 0; } if (z !== undefined) o.tz = z; };
  const S = V(), E = V(), PT = V(), PL = V(), WR = V();
  o.update = dt => {
    o.t += dt; o.mt += dt; o.talk = Math.max(0, o.talk - dt); const t = o.t, M = o.mode, up = M === 'over' || M === 'slam' ? 1 : 0; root.position.y = damp(root.position.y, o.y, 4, dt); root.position.x = damp(root.position.x, o.x, 3, dt); root.visible = root.position.y > -24; if (!root.visible) return; o.stand = damp(o.stand, up, 5, dt); const st = o.stand * 5.5, wig = M === 'wind' ? Math.sin(t * 22) * .5 : 0, lean = M === 'hit' || M === 'slide' ? 1 : 0;
    body.position.set(wig, 4.6 + st * .7 + Math.sin(t * 2) * .08, -5.6 + st * .15); body.rotation.x = damp(body.rotation.x, .12 + o.stand * -.15 + lean * .12, 6, dt); head.position.x = damp(head.position.x, (M === 'wind' ? (o.act ? -1.2 : 1.2) : 0) + wig * .3, 8, dt); head.position.y = damp(head.position.y, 10 + st - lean * .6 + Math.sin(t * 2 + 1) * .1, 8, dt); head.position.z = damp(head.position.z, .3 + o.press * 2.2 + lean * 1.2 - (M === 'wind' ? 1.6 : 0) + o.stand * 1.6, 8, dt); neck.position.set(head.position.x * .5 + body.position.x * .5, lerp(body.position.y, head.position.y, .62), lerp(-3.4, head.position.z, .5) - .6);
    _c3.copy(o.look).sub(root.position).sub(head.position); head.rotation.set(damp(head.rotation.x, clamp(-Math.atan2(_c3.y, Math.max(3, _c3.z)) * .6, -.2, .55), 6, dt), damp(head.rotation.y, clamp(Math.atan2(_c3.x, Math.max(4, _c3.z)) * .7, -.6, .6), 6, dt), Math.sin(t * 1.3) * .06 + wig * .06); head.scale.set(1 + o.press * .05, 1, 1 - o.press * .09);
    const ag = clamp(o.rage + (M !== 'idle' ? .3 : 0), 0, 1); ears.forEach(e => { e.rotation.z = -e.s * (.3 + ag * .65); e.rotation.x = -ag * .35 + Math.sin(t * 3 + e.s) * .04; }); const bk = Math.sin(t * .9) > .997 ? 0 : 1; eyes.forEach(e => e.set((M === 'idle' ? lerp(o.lid, 1, ag) : 1.08) * bk, .05, clamp(_c3.x * .03, -.4, .4), clamp(_c3.y * .02, -.4, .3), 1 + ag * 2.1, dt)); const mo = Math.max(o.talk > 0 ? .35 + Math.abs(Math.sin(t * 13)) * .8 : 0, ag * .75); mouth.scale.y = damp(mouth.scale.y, .12 + mo, 14, dt); fangs.visible = mouth.scale.y > .45;
    legs.forEach((L, i) => {
      const far = Math.abs(root.position.x + L.p.x) > 13.5, on = i === o.act && M !== 'idle'; S.set(L.s * 3.5 + body.position.x * .4, 6 + st, -1.8 + o.stand); let k = 9, r = 0, fl = 0; PT.set(L.s * 2.9, .75, 1.3); if (o.stand > .3 && !on) PT.set(L.s * 3.6, 9.4, 7.2); PL.set(L.s * .35, .1, -1);
      if (on) { const lx = o.tx - root.position.x, lz = o.tz - root.position.z, ly = -root.position.y; PL.set(L.s * .9, .5, -.2);
        if (M === 'wind') { PT.set(lerp(L.s * 5.5, lx, .4), 13.2, 1 + wig * .4); r = -2.35; k = 10; } else if (M === 'hit') { PT.set(lx, 4.6 + ly, 7.05); r = -PI / 2; k = 42; fl = 1; } else if (M === 'slide') { PT.set(lx, Math.max(1.7, 4.6 - o.mt * 3.2) + ly, 7.05); r = -PI / 2; k = 30; fl = .8; } else if (M === 'over') { PT.set(lx, 13.5 + ly, lz - 1.5); r = -.5; k = 7; PL.set(L.s * .3, 1, -.1); } else if (M === 'push') { PT.set(lx, 3.4 + ly, lz); r = -.9; k = 7; PL.set(L.s * .4, .8, -.2); } else if (M === 'slam') { PT.set(lx, 1.15 + ly, lz); r = .05; k = 34; fl = o.mt < .3 ? .5 : 0; PL.set(L.s * .3, 1, -.1); } }
      // chân cũng phải vòng qua miệng kính
      const gz = L.p.z + root.position.z > -8.6, tz = PT.z + root.position.z > -8.6; if (!far && gz !== tz && L.p.y < 10.5) { PT.set(L.p.x, 14, L.p.z); k = 14; }
      dampV(L.p, PT, k, dt); L.r = dampA(L.r, r, k * 1.2, dt); L.flat = damp(L.flat, fl, 26, dt); L.paw.position.copy(L.p); L.paw.rotation.x = L.r; L.paw.scale.set(1 + L.flat * .28, 1 - L.flat * .42, 1 + L.flat * .16); L.paw.children.forEach(c => { if (c.claw) c.visible = ag > .55 && L.flat < .3; }); WR.set(0, .2, -1.2).applyEuler(L.paw.rotation).add(L.p); elbow(S, WR, 4.6, PL, E); linkTo(L.u, S, E, 7); linkTo(L.f, E, WR, 7); L.sh.position.copy(S); L.el.position.copy(E);
    });
    tail.forEach((q, i) => { const u = i / 10, sw = Math.sin(t * (1.6 + ag * 5) - i * .38) * (.6 + ag) * u * 3; q.position.set(-5 - Math.sin(u * 2.4) * 4 + sw, 1.4 + u * 13 - Math.sin(u * 3) * 1, -9.5 - u * 1.5); });
  };
  return o;
}

/* ================= LẶT VẶT ================= */
const seedGeo = (() => { const g = ell(.13, .09, .25, 10, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setX(i, p.getX(i) * (1 - Math.max(0, z) * 2)); } return g; })();
const seedTex = canvasTex(64, 64, (c, w, h) => { c.fillStyle = '#26201c'; c.fillRect(0, 0, w, h); c.fillStyle = '#efe6d3'; for (let i = 0; i < 5; i++) c.fillRect(i * 13 + 3, 0, 4, h); });
const seedMat = new THREE.MeshStandardMaterial({ map: seedTex, roughness: .5 });
const makeSeed = () => { const m = mesh(seedGeo, seedMat); m.scale.setScalar(1.35); return m; };
const pelG = (() => { const g = ell(.15, .13, .25, 14, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.cos(p.getZ(i) * 6) * .03); return g; })(), pooM = mat(0x5a3418, { roughness: .55 });
const makePellet = () => { const m = mesh(pelG, pooM); m.scale.setScalar(rand(1.15, 1.5)); return m; };
function makeSwirl(k = 1) { const g = group(); [[.62, .3, .28], [.46, .27, .72], [.28, .22, 1.08]].forEach(([R, r, y]) => { const t = mesh(G_.tor(R, r, PI * 2, 30), pooM, 0, y, 0); t.rotation.x = PI / 2; g.add(t, mesh(ell(R, r, R, 18, 10), pooM, 0, y, 0)); }); const tip = mesh(new THREE.ConeGeometry(.2, .55, 14), pooM, .04, 1.45, 0); tip.rotation.z = -.25; g.add(tip); g.scale.setScalar(k); return g; }
function makeRaisin() { const g = ell(.2, .15, .27, 16, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + Math.sin(p.getX(i) * 34) * .06 + Math.sin(p.getZ(i) * 27) * .07; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return mesh(g, mat(0x4a2338, { roughness: .4 })); }
function makeClock() { const g = group(), r = mat(C.coral, { roughness: .35 }), me = mat(0xd9b04a, { metalness: .7, roughness: .3 }), b = mesh(G_.cyl(2.3, 2.3, 1.3, 36), r); b.rotation.x = PI / 2; const f = mesh(new THREE.CircleGeometry(1.95, 36), new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2b1d14'; c.lineCap = 'round'; for (let i = 0; i < 12; i++) { const a = i * PI / 6; c.lineWidth = i % 3 ? 4 : 8; c.beginPath(); c.moveTo(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50); c.lineTo(64 + Math.cos(a) * 57, 64 + Math.sin(a) * 57); c.stroke(); } c.lineWidth = 8; c.beginPath(); c.moveTo(38, 48); c.lineTo(64, 64); c.lineTo(64, 24); c.stroke(); }) }), 0, 0, .67, false); g.add(b, f); for (const s of [-1, 1]) { const q = mesh(new THREE.SphereGeometry(.95, 20, 12, 0, PI * 2, 0, PI / 2), me, s * 1.35, 2.05, 0); q.rotation.z = -s * .5; const l = mesh(G_.cyl(.18, .14, 1, 10), me, s * 1.4, -2.35, 0); l.rotation.z = s * .45; g.add(q, l); } g.add(mesh(G_.cyl(.1, .1, .9, 8), me, 0, 2.6, 0)); return g; }
const HATS = {
  nonla: () => { const c = mesh(new THREE.ConeGeometry(.95, .55, 32, 1, true), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .9, map: canvasTex(64, 64, (x, w, h) => { x.fillStyle = '#efdca6'; x.fillRect(0, 0, w, h); x.strokeStyle = '#c9a85f'; x.lineWidth = 2; for (let i = 4; i < 64; i += 8) { x.beginPath(); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); } }) }), 0, .22, 0); return c; },
  party: () => { const c = mesh(new THREE.ConeGeometry(.34, .85, 24), new THREE.MeshStandardMaterial({ roughness: .7, map: canvasTex(64, 64, (x, w, h) => { x.fillStyle = '#1fa79a'; x.fillRect(0, 0, w, h); x.fillStyle = '#ffc629'; for (let i = 0; i < 12; i++) { x.beginPath(); x.arc((i % 4) * 16 + 8, Math.floor(i / 4) * 21 + 10, 5, 0, 7); x.fill(); } }) }), 0, .42, 0); return group(c, mesh(G_.sph(.12, 12, 10), C.coral, 0, .88, 0)); },
  poo: () => { const s = makeSwirl(.52); s.position.y = -.08; return s; },
  chef: () => { const w = mat(0xffffff, { roughness: 1 }), g = group(mesh(G_.cyl(.36, .34, .42, 24), w, 0, .16, 0)); for (let i = 0; i < 6; i++) g.add(mesh(G_.sph(.24, 14, 12), w, Math.cos(i * PI / 3) * .24, .5, Math.sin(i * PI / 3) * .24)); g.add(mesh(G_.sph(.28, 14, 12), w, 0, .6, 0)); return g; },
  cone: () => { const o = mat(0xff7a1f, { roughness: .6 }), w = mat(0xffffff), g = group(mesh(G_.cyl(.07, .3, .85, 24), o, 0, .45, 0), mesh(G_.box(.85, .08, .85, .03), o, 0, .02, 0), mesh(G_.cyl(.165, .235, .2, 24), w, 0, .42, 0)); return g; },
  crown: () => { const m = mat(0xffc629, { metalness: .65, roughness: .25, side: THREE.DoubleSide }), g = group(mesh(G_.cyl(.42, .38, .26, 30, true), m, 0, .14, 0)); for (let i = 0; i < 6; i++) { const a = i * PI / 3, s = mesh(new THREE.ConeGeometry(.12, .32, 10), m, Math.cos(a) * .41, .4, Math.sin(a) * .41); g.add(s, mesh(G_.sph(.055, 10, 8), i % 2 ? C.coral : C.teal, Math.cos(a) * .43, .6, Math.sin(a) * .43)); } return g; }
};
function makeCandle() { const t = canvasTex(64, 64, (c, w, h) => { c.fillStyle = '#ff9fc0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 9; for (let i = -64; i < 128; i += 26) { c.beginPath(); c.moveTo(i, 64); c.lineTo(i + 64, 0); c.stroke(); } }, [1, 3]); const g = group(mesh(G_.cyl(.17, .17, 1.9, 16), new THREE.MeshStandardMaterial({ map: t }), 0, .95, 0)); g.flame = mesh(ell(.14, .3, .14, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffd23f }), 0, 2.2, 0, false); g.add(g.flame); return g; }
function makeToilet() {
  const wm = mat(0xffffff, { roughness: .18 }), g = group(), bowl = mesh(new THREE.LatheGeometry([[0, .05], [.62, .05], [.55, .3], [.5, .55], [.8, .85], [.98, 1.1], [.86, 1.12], [.62, .8], [0, .62]].map(a => new THREE.Vector2(...a)), 34), wm); bowl.scale.z = 1.15; g.add(bowl); const wt = mesh(new THREE.CircleGeometry(.6, 26), mat(0x6fcdf2, { roughness: .05 }), 0, .82, 0, false); wt.rotation.x = -PI / 2; g.add(wt);
  const seat = mesh(G_.tor(.85, .13, PI * 2, 34), mat(C.sun, { roughness: .35 }), 0, 1.15, 0); seat.rotation.x = PI / 2; seat.scale.y = 1.15; g.add(seat, mesh(G_.box(1.9, 1.5, .7, .16), wm, 0, 1.75, -1.35), mesh(G_.box(2.05, .2, .82, .08), wm, 0, 2.55, -1.35), mesh(G_.cyl(.13, .13, .12, 14), mat(0xc9ccd1, { metalness: .8, roughness: .2 }), .45, 2.7, -1.35)); const lid = mesh(ell(.95, .09, 1.1, 26, 12), mat(C.sun, { roughness: .35 }), 0, 2.1, -.88); lid.rotation.x = -PI / 2 + .12; g.add(lid);
  const rl = group(mesh(G_.cyl(.34, .34, .6, 24), 0xffffff), mesh(G_.cyl(.12, .12, .62, 14), 0xb98a5a)); rl.rotation.z = PI / 2; rl.position.set(1.75, 1, -.6); g.add(rl, mesh(new THREE.PlaneGeometry(.58, .9), mat(0xffffff, { side: THREE.DoubleSide }), 1.75, .55, -.27), seg(V(1.75, 0, -1), V(1.75, 1, -.75), .07, mat(0x9a6a3a)));
  g.paper = mesh(new THREE.PlaneGeometry(1.7, 1.15), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1, map: canvasTex(340, 230, (c, w, h) => { c.fillStyle = '#f7f1e1'; c.fillRect(0, 0, w, h); c.fillStyle = '#2b1d14'; c.textAlign = 'center'; c.font = '800 40px "Baloo 2",serif'; c.fillText('CHUỘT NHẬT BÁO', w / 2, 44, w - 16); c.fillRect(12, 56, w - 24, 4); c.font = '700 27px "Baloo 2",serif'; c.fillText('Hạt tăng giá, sen giảm cân', w / 2, 90, w - 20); for (let i = 0; i < 7; i++) for (let j = 0; j < 2; j++) c.fillRect(16 + j * 162, 108 + i * 16, 146 - (i % 3) * 18, 6); }) }), 0, 1.45, 1.35, false); g.paper.rotation.x = -.45; g.paper.visible = false; g.add(g.paper); return g;
}
function makePeanut() { const m = mat(0xd9a766, { roughness: .95 }); const g = group(mesh(ell(.42, .42, .5), m, 0, 0, -.38), mesh(ell(.38, .38, .46), m, 0, 0, .4), mesh(G_.cyl(.3, .3, .5, 14), m)); g.children[2].rotation.x = PI / 2; return g; }
function makeStrawberryHat() { const m = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#ff4b52'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffe08a'; for (let i = 0; i < 40; i++) c.fillRect((i % 8) * 16 + (Math.floor(i / 8) % 2) * 8, Math.floor(i / 8) * 26, 4, 7); }); const g = group(mesh(new THREE.SphereGeometry(.52, 28, 16, 0, PI * 2, 0, PI / 2), new THREE.MeshStandardMaterial({ map: m, roughness: .9 }), 0, -.06, 0)); g.children[0].scale.y = 1.25; for (let i = 0; i < 6; i++) { const l = mesh(ell(.07, .03, .2, 10, 8), 0x3fa34d, Math.sin(i) * .15, .6, Math.cos(i) * .15); l.rotation.set(.3, i, 0); g.add(l); } g.add(mesh(G_.cyl(.03, .03, .25, 8), 0x3fa34d, 0, .7, 0)); return g; }
function makePompom() {
  const g = group(fur(ell(1, 1, 1), () => '#ff8fb8', { len: .42, dens: 11, shells: 20 })); g.children[0].position.y = 1;
  const met = mat(0xd9b04a, { metalness: .8, roughness: .3 }), r = mesh(G_.tor(.42, .06), met, 0, 2.55, 0); g.add(r, mesh(G_.cyl(.08, .08, .35, 10), met, 0, 2.05, 0));
  const key = group(mesh(G_.tor(.3, .09), met), mesh(G_.box(.14, .95, .08, .03), met, 0, -.75, 0), mesh(G_.box(.3, .12, .08, .03), met, .15, -1, 0), mesh(G_.box(.22, .12, .08, .03), met, .12, -.78, 0)); key.position.set(.75, 2.5, 0); key.rotation.z = .6; g.add(key);
  for (const s of [-1, 1]) g.add(mesh(G_.sph(.1, 12, 10), mat(0x111111, { roughness: .1 }), s * .35, 1.15, 1.22)); return g;
}
function makeVacuum() {
  const g = group(mesh(G_.cyl(3.1, 3.1, 1, 44), mat(0xf4f4f2, { roughness: .35 }), 0, .75, 0), mesh(G_.cyl(2.7, 2.9, .2, 44), mat(0x23262b, { roughness: .3 }), 0, 1.3, 0), mesh(G_.cyl(.8, .8, .5, 24), mat(0xf4f4f2), 0, 1.55, -.6)); const red = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  for (const s of [-1, 1]) { const e = mesh(G_.box(.75, .26, .12, .05), red, s * .8, .95, 3.05, false); e.rotation.set(0, s * .25, -s * .35); g.add(e); } const brush = group(); for (let i = 0; i < 3; i++) { const b = mesh(G_.box(.12, .06, 1.6, .02), 0x333333, 0, 0, .8); const h = group(b); h.rotation.y = i * PI * 2 / 3; brush.add(h); } brush.position.set(2, .2, 2.2); g.add(brush); g.brush = brush; return g;
}
