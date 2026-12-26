// Puts the show together: reads State + clock, drives every subsystem, renders the frame.
import * as THREE from 'three';
import { U, makeNoiseTexture, V } from './gl.js';
import { Led } from './led.js';
import { Stage, H } from './stage.js';
import { AREA } from './staging.js';
import { Lights, GROUPS } from './lights.js';
import { Crowd, CROWD_MODES } from './crowd.js';
import { Performers } from './performers.js';
import { Effects } from './fx.js';
import { Post } from './post.js';
import { Camera } from './camera.js';
import { drawCrowdText } from './led.js';

export const QUALITY = { low: { name: 'Nhẹ', ratio: 0.62, px: 0.7e6, msaa: 0, vol: 0.4, refl: 0, crowd: 0.5, cam: 12, cam2: 6 }, mid: { name: 'Vừa', ratio: 0.85, px: 1.6e6, msaa: 0, vol: 0.5, refl: 0.33, crowd: 0.8, cam: 24, cam2: 12 }, high: { name: 'Cao', ratio: 1, px: 3.7e6, msaa: 4, vol: 0.5, refl: 0.5, crowd: 1, cam: 32, cam2: 20 }, ultra: { name: 'Tối đa', ratio: 1.3, px: 8.3e6, msaa: 4, vol: 0.6, refl: 0.6, crowd: 1, cam: 60, cam2: 30 } };
export const FONTS = { wide: ['Rộng đậm', "900 @px Archivo"], han: ['Hàn đậm', "400 @px 'Black Han Sans'"], tall: ['Cao gọn', "700 @px 'Big Shoulders Display'"], soft: ['Mềm', "800 @px 'Be Vietnam Pro'"] };

export class Engine {
  constructor(canvas, state, level = 'high') {
    this.canvas = canvas; this.state = state; this.level = level; const q = (this.q = { ...QUALITY[level] }); this.scale = 1;
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false })); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false;
    U.uNoise.value = makeNoiseTexture(); this.fft = new Uint8Array(64 * 4).fill(0); this.fftTex = new THREE.DataTexture(this.fft, 64, 1); this.fftTex.magFilter = THREE.NearestFilter; this.fftTex.needsUpdate = true; U.uFFT.value = this.fftTex;
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = true; this.led = new Led(r, level === 'low' ? 0.6 : level === 'mid' ? 0.8 : 1); this.stage = new Stage(this.led); this.lights = new Lights(this.stage); this.crowd = new Crowd(q.crowd); this.perf = new Performers(); this.fx = new Effects(this.lights.soft); this.camera = new Camera(canvas, this.stage); this.post = new Post(r, q);
    this.scene.add(this.stage.group, this.lights.group, this.crowd.group, this.perf.group, this.fx.group); const camRT = (w, h) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false }); this.camRT = [camRT(960, 540), camRT(640, 360)]; for (const t of this.camRT) t.texture.anisotropy = 8; this.camOut = new THREE.WebGLRenderTarget(640, 360, { depthBuffer: false });
    this.led.cam.value = this.camRT[0].texture; this.led.cam2.value = this.camRT[1].texture; this.cvText = document.createElement('canvas'); this.crowdTex = new THREE.CanvasTexture(this.cvText); this.crowdTex.generateMipmaps = true; this.crowdTex.minFilter = THREE.LinearMipmapLinearFilter; this.crowd.u.uText.value = this.crowdTex;
    this.col = [new THREE.Color(), new THREE.Color(), new THREE.Color()]; this.frame = 0; this.flash = { strobe: 0, blinder: 0, black: 0, white: 0 }; this.strobeV = 0; this.time = 0; this.env = {}; this.setTexts(true);
    r.compileAsync && (this.warm = []);
  }
  setTexts(force) {
    const s = this.state, k = [s.get('text.value'), s.get('text.font')].join('|'), k2 = s.get('crowd.text'); if (force || k !== this.tk) { this.tk = k; this.led.setText(s.get('text.value'), (FONTS[s.get('text.font')] || FONTS.wide)[1]); } if (force || k2 !== this.tk2) { this.tk2 = k2; this.crowd.u.uMa.value = drawCrowdText(this.cvText, k2); this.crowdTex.dispose(); this.crowdTex.needsUpdate = true; }
  }
  /** Compile LED art ahead of time so cueing a new visual never stutters. */
  async precompile(ids, tick) {
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); let n = 0; for (const id of ids) { const sc = new THREE.Scene(); const m = this.led.material('wall', id), mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); mesh.frustumCulled = false; sc.add(mesh); this.r.setRenderTarget(this.led.zones.wall.rt); try { await this.r.compileAsync(sc, cam); } catch (e) { console.warn(e); } this.r.setRenderTarget(null); tick?.(++n / ids.length); }
  }
  async warmScene(tick) { const r = this.r, c = this.camera.cam; this.update(0.016, { beats: 0, tempo: 2, pulse: 0, barPulse: 0, bass: 0, mid: 0, high: 0, level: 0, energy: 0.4 }); const all = []; this.scene.traverse((o) => o.isMesh || o.isPoints || o.isLineSegments ? all.push(o) : 0); const vis = all.map((o) => o.visible); all.forEach((o) => (o.visible = true)); r.setRenderTarget(this.post.scene || null); try { await r.compileAsync(this.scene, c); } catch (e) { console.warn(e); } all.forEach((o, i) => (o.visible = vis[i])); r.setRenderTarget(null); tick?.(1); }
  setQuality(level) { this.level = level; Object.assign(this.q, QUALITY[level]); this.scale = 1; const old = this.crowd; this.crowd = new Crowd(this.q.crowd); this.crowd.u.uText.value = this.crowdTex; this.crowd.u.uMa.value = old.u.uMa.value; this.crowd.setMode(old.u.uMode.value, true); this.crowd.u.uA.value.copy(old.u.uA.value); this.crowd.u.uB.value.copy(old.u.uB.value); this.scene.remove(old.group); this.scene.add(this.crowd.group); old.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); this.camHDR?.forEach((t) => t?.dispose()); this.camHDR = undefined; this.W = 0; if (this.lastSize) this.resize(...this.lastSize); }
  /** Live preview of one visual for the console, read back without stalling the GPU. */
  async thumb(id, canvas) {
    const T = (this.th ??= { z: { id: 'thumb', a: 2.32, seg: 0, mats: {} }, rt: new THREE.WebGLRenderTarget(116, 50, { depthBuffer: false }), sc: new THREE.Scene(), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), px: new Uint8Array(116 * 50 * 4), ok: new Set() }); if (!T.q) { T.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); T.q.frustumCulled = false; T.sc.add(T.q); }
    const m = this.led.material(T.z, id); T.q.material = m; m.uniforms.uT.value = U.uBeats.value + 20; const r = this.r, ac = r.autoClear; if (!T.ok.has(id)) { r.setRenderTarget(T.rt); await r.compileAsync(T.sc, T.cam); T.ok.add(id); T.q.material = m; } r.autoClear = true; r.setRenderTarget(T.rt); r.render(T.sc, T.cam); r.autoClear = ac; await r.readRenderTargetPixelsAsync(T.rt, 0, 0, 116, 50, T.px); r.setRenderTarget(null); const c = canvas.getContext('2d'), im = c.createImageData(116, 50); for (let y = 0; y < 50; y++) for (let x = 0; x < 116; x++) { const a = ((49 - y) * 116 + x) * 4, b = (y * 116 + x) * 4; im.data[b] = T.px[a]; im.data[b + 1] = T.px[a + 1]; im.data[b + 2] = T.px[a + 2]; im.data[b + 3] = 255; } c.putImageData(im, 0, 0);
  }
  resize(w, h, dpr) { this.lastSize = [w, h, dpr]; const k0 = this.q.ratio * Math.min(dpr, 2), k = Math.min(k0, Math.sqrt(this.q.px / Math.max(1, w * h))) * this.scale, W = Math.max(320, Math.round(w * k)), Hh = Math.max(180, Math.round(h * k)); if (W !== this.W || Hh !== this.Hh) { this.W = W; this.Hh = Hh; this.r.setPixelRatio(1); this.r.setSize(W, Hh, false); this.post.resize(W, Hh); } this.aspect = w / h; }
  /** clock: {beats, tempo (beats/s), pulse, barPulse, bass, mid, high, level, energy} */
  update(dt, clock) {
    const s = this.state, u = U; dt = Math.min(dt, 0.1); this.time += dt; s.tick(dt); this.setTexts(); u.uTime.value = this.time; u.uBeats.value = clock.beats; u.uPulse.value = clock.pulse; u.uBarPulse.value = clock.barPulse; u.uBass.value = clock.bass; u.uMid.value = clock.mid; u.uHigh.value = clock.high; u.uLevel.value = clock.level; this.fftTex.needsUpdate = true;
    const film = this.film, hex = (!s.held.has('color') && film?.hex) || ['color.a', 'color.b', 'color.c'].map((k) => s.get(k)); this.hex = hex; hex.forEach((h, i) => { this.col[i].set(h); this.lights.c[i].copy(this.col[i]); this.led.p[i].copy(this.col[i]).convertLinearToSRGB(); }); u.uC1.value.copy(this.col[0]); u.uC2.value.copy(this.col[1]); u.uC3.value.copy(this.col[2]);
    const f = this.flash, k = (n, v, a, b) => (f[n + 'V'] = (f[n + 'V'] || 0) + (v - (f[n + 'V'] || 0)) * (1 - Math.exp(-dt * (v > (f[n + 'V'] || 0) ? a : b)))), black = k('black', f.black, 40, 9), blind = Math.max(k('blinder', f.blinder, 30, 5), s.get('blinder.dim')), white = k('white', f.white, 40, 3) * (this.safe ? 0.25 : 1);
    const sf = this.safe, rate = sf ? Math.min(2, s.get('strobe.rate')) : f.strobe ? Math.max(9, s.get('strobe.rate')) : s.get('strobe.rate'), sd = Math.max(s.get('strobe.dim') * (sf ? 0.25 : 1), f.strobe), on = sd > 0.01 && ((this.time * rate * 1.0) % 1) < 0.45 ? sd : 0; this.strobeV = on > this.strobeV ? on : this.strobeV * Math.exp(-dt * 26); const st = this.strobeV * (1 - black), M = s.get('master.dim') * (1 - black), ML = s.get('master.led') * (1 - black);
    const motor = { ...s.view('motor') }; if (film?.covers('wall') && !(s.holdOn && s.held.has('motor'))) { motor.open = 0; if (film.o.clear) { motor.haloY = Math.max(motor.haloY, 25); motor.haloTilt *= 0.3; motor.cubes = 0; } }   // keep the wall whole while it carries a picture
    this.stage.update(dt, { ...motor, matrix: motor.matrix * M * (0.4 + blind) }, clock.beats, this.time, this.col); this.stage.venueMat.uniforms.uStars.value = motor.stars * (1 - black); this.stage.matrix.uOn.value *= 1;
    const ledCfg = {}; for (const z in this.led.zones) { const c = s.view('led.' + z); ledCfg[z] = { ...c, dim: c.dim * ML, fade: this.ledFade ?? 0.6 }; if (film?.covers(z)) Object.assign(ledCfg[z], { vis: 'film', dim: film.o.dim * (z === 'side' || z === 'imag' ? 1 : 0.65) * ML, fade: 0.35, text: c.text && film.texts.has(z) }); } this.led.update(dt, ledCfg, clock.tempo, { style: s.get('text.style'), size: s.get('text.size') });
    const perf = s.view('perf'); this.perf.update(dt, perf, { beats: clock.beats, time: this.time, energy: clock.energy, fly: motor.fly, hex }, this.stage); const cm = this.camera, F = cm.focus || 0; const nM = perf.members | 0, L = this.perf.d[nM ? F % nM : 0], A = AREA[nM ? L.as?.z || 'C' : 'C'], zone = V(A[0], nM ? Math.max(H, L.y - 0.3) : H, A[1]); if (L.as?.z === 'P' || L.path?.length) zone.set(L.x, Math.max(H, L.y - 0.3), L.z); if (!nM) { L.x = L.z = 0; L.y = H + 1.5; }
    const ka = u.uKeyAt.value; for (let i = 0; i < 8; i++) { const q = this.perf.areas[i], a = q && AREA[q.z], w = q?.z === 'P' ? 60 : a?.[2] || 0; ka[i].x = a?.[0] || 0; ka[i].y = a?.[1] || 0; ka[i].w = w; ka[i].z += ((q ? (q.lead ? 1 : 0.62) : 0) - ka[i].z) * (1 - Math.exp(-dt * 3)); }
    const sp = (this.spots ??= Array.from({ length: 10 }, () => V(0, 3, 0))); this.spotN = Math.max(1, Math.min(10, nM)); for (let i = 0; i < this.spotN; i++) { const D = this.perf.d[i], t = nM ? V(D.x, D.y + 1.1, D.z) : V(0, this.stage.height(0, 0) + 1.2, 0); sp[i].lerp(t, 1 - Math.exp(-dt * 6)); }
    this.stage.refl.uReflY.value = this.perf.plan === 'gather' || this.perf.plan === 'center' ? this.stage.lifts[2].g.position.y : H; const lz = s.view('laser'); if (f.laser) lz.dim = Math.max(lz.dim, f.laser); const cfg = { laser: lz, gobo: s.get('gobo.mix'), spot: { ...s.view('spot'), pat: 'focus', fx: 'solid' } }; for (const g in GROUPS) cfg[g] = s.view(g);
    this.lights.update(cfg, { beats: clock.beats, dt, pulse: clock.pulse, master: M, time: this.time, strobe: st, safe: this.safe, blinder: blind * (1 - black), spots: sp.slice(0, this.spotN) });
    const c = new THREE.Color(), vec = (dst, src, own, g) => { this.lights.colorOf(src, own, 0, 0, clock.beats, c); const l = 0.4 + 0.6 * Math.sqrt(0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b); dst.value.set(c.r, c.g, c.b).multiplyScalar(g / l); };
    vec(u.uKey, s.get('spot.src'), s.get('spot.own'), s.get('spot.dim') * M * 2.6); vec(u.uWash, s.get('wash.src'), s.get('wash.own'), s.get('wash.dim') * M * 1.5); u.uHouse.value.setScalar(s.get('house.dim') * 0.9 * (1 - black)); u.uFlash.value = st * 1.6 + blind * (1 - black) * 0.9 + (this.fx.boom || 0) * 0.5; u.uHaze.value = 0.12 + s.get('master.haze') * 1.15;
    const cr = s.view('crowd'); this.crowd.setMode(CROWD_MODES.findIndex((m) => m[0] === cr.mode)); this.crowd.update(dt, { ...cr, dim: cr.dim * (1 - black * 0.6) }, clock.beats); const cc = this.crowd.u; this.lights.colorOf(cr.src, cr.own, 0, 0, clock.beats, c); cc.uA.value.lerp(c, 1 - Math.exp(-dt * 5)); this.lights.colorOf(cr.src === 'c1' ? 'c2' : 'c1', cr.own, 0, 0, clock.beats, c); cc.uB.value.lerp(c, 1 - Math.exp(-dt * 5));
    this.fx.update(dt, this.env, motor); this.camera.update(dt, this.camEnv = { lead: L, zone, cast: this.perf.d, nM, time: this.time, calm: this.safe, shake: (this.shakeOn === false ? 0 : 1) * (clock.bass * clock.energy * 0.45 + (this.fx.boom || 0) * 1.4 + this.fx.fl.uA.value * 0.4) }, this.aspect || 1.78);
    u.uPx.value = 2 * Math.tan(this.camera.cam.fov * Math.PI / 360) / (this.Hh || 720); const p = this.post.final.u; p.uBloom.value = 0.03 + s.get('master.bloom') * 0.17; p.uExp.value = s.get('master.exposure') * 1.0; p.uWhite.value = white; p.uCA.value = 0.0035 + 0.010 * clock.pulse * clock.energy; p.uStreak.value = 0.16 + s.get('master.bloom') * 0.4; this.black = black;
  }
  render() {
    this.r.info.reset(); this.frame++; const now = this.time, Z = Object.values(this.led.zones), uses = (k) => Z.some((z) => (z.cur === 'cam' || z.prev === 'cam') && (z.id === 'imag') === (k === 1)); this.camT ??= [-9, -9];
    for (const k of [0, 1]) if (uses(k) && (now - this.camT[k] >= 1 / (k ? this.q.cam2 : this.q.cam) - 0.004 || now < this.camT[k])) { this.camT[k] = now; this.liveCam(k); break; }
    this.led.render(); this.post.render(this.scene, this.camera.cam, this.lights, this.stage, this.fx);
  }
  /** Relay cameras: 0 feeds the two giant side screens, 1 the hung screens. */
  liveCam(k) {
    const c = this.camera.relay[k], r = this.r, px = U.uPx.value, S = this.stage, out = this.camRT[k], hide = [S.imagMat, S.sideMat], was = hide.map((m) => m.uniforms.map.value); U.uPx.value = 2 * Math.tan(c.fov * Math.PI / 360) / out.height; this.lights.soft.uSoft.value = 0; c.layers.set(0); r.setClearColor(0, 1); r.autoClear = true; S.refl.uReflOn.value = 0; hide.forEach((m) => (m.uniforms.map.value = this.led.black));
    const hdr = ((this.camHDR ??= [])[k] ??= new THREE.WebGLRenderTarget(out.width, out.height, { type: THREE.HalfFloatType, samples: this.q.msaa ? 4 : 0, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })); r.setRenderTarget(hdr); r.render(this.scene, c); r.autoClear = false; c.layers.set(2); r.render(this.scene, c); hide.forEach((m, i) => (m.uniforms.map.value = was[i]));
    if (!this.camPass) this.camPass = this.makeCamPass(); this.camPass.u.t.value = hdr.texture; this.camPass.render(r, out); U.uPx.value = px;
  }
}
import { Pass } from './gl.js';
Engine.prototype.makeCamPass = function () { return new Pass('uniform sampler2D t;void main(){vec3 c=texture(t,vUv).rgb;if(!(c.r+c.g+c.b<1e5))c=vec3(0.);vec3 av=textureLod(t,vec2(.5),6.).rgb*.4+textureLod(t,vec2(.35,.45),5.).rgb*.3+textureLod(t,vec2(.65,.45),5.).rgb*.3;float l=dot(av,vec3(.3,.5,.2));c*=clamp(.30/pow(l+.12,.85),.08,.62);c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,1.12);vec2 d=vUv-.5;c*=1.-dot(d,d)*.6;o=vec4(c,1.);}', { t: { value: null } }); };
