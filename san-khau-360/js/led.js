// LED engine: one render target per screen zone, cross-fading visuals, text, uploaded media and live camera.
import * as THREE from 'three';
import { U, use, fsCam, fsGeo, Pass } from './gl.js';
import { HEAD, TAIL, VIS } from './visuals.js';
import { filmUniforms } from './film.js';

// w,h = pixels; a = aspect used by the artwork; seg = mirrored repeats around a loop; org = artwork centre
export const ZONES = {
  wall: { name: 'Tường chính', w: 1536, h: 432, a: 3.55 },
  side: { name: 'Hai màn lớn hai bên', w: 960, h: 540, a: 1.78 },
  imag: { name: 'Màn treo phía sau', w: 640, h: 360, a: 1.78 },
  halo: { name: 'Vòng halo', w: 2048, h: 128, a: 15.6, seg: 4 },
  floor: { name: 'Sàn LED', w: 1024, h: 1024, a: 1, org: [0, -0.049] },
  blade: { name: 'Cột LED', w: 512, h: 256, a: 2.6 },
  gate: { name: 'Cổng sao', w: 1024, h: 32, a: 24, seg: 6 },
  ribbon: { name: 'LED vành khán đài', w: 2048, h: 32, a: 96, seg: 24 },
};
const vert = 'out vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const blend = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor };
const mk = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vert, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...blend, ...extra });

const PICT = /* glsl */`precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D uMap;uniform float uA,uMa,uDim,uMix,uSeg,uFit,uPulse,uReact;
void main(){vec2 uv=vUv;float a=uA;if(uSeg>0.){float x=uv.x*uSeg*.5;uv.x=fract(x);a=uA/(uSeg*.5);}vec2 q=uv-.5;q*=1.-.03*uPulse*uReact;if(uFit>.5){if(a>uMa)q.x*=a/uMa;else q.y*=uMa/a;}else{if(a>uMa)q.y*=uMa/a;else q.x*=a/uMa;}q+=.5;
float in_=step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.);o=vec4(texture(uMap,q).rgb*in_*uDim,uMix);}`;

// A song's own video. Loops are folded like a mirror so a ring never shows a seam; fit: 0 mirror, 1 cover, 2 whole, 3 stretch
const FILM = /* glsl */`precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D uMap;uniform float uA,uMa,uDim,uMix,uSeg,uFit,uPulse,uReact,uZoom,uY;uniform vec4 uRect;
float fold(float x){x=mod(x,2.);return x>1.?2.-x:x;}
void main(){vec2 uv=vUv;float a=uA;if(uSeg>0.){uv.x=fold(uv.x*uSeg);a=uA/uSeg;}vec2 q=uv-.5;q*=(1.-.03*uPulse*uReact)/uZoom;vec2 p;
if(uFit>2.5)p=q;else{float k=uFit>1.5?min(1.,a/uMa):uFit>.5?max(1.,a/uMa):1.;p=vec2(q.x*a,q.y)/(k*vec2(uMa,1.));}
float room=uFit>2.5?.5-.5/uZoom:max(0.,.5-.5*(uFit>.5&&uFit<1.5?min(1.,uMa/a):1.)/uZoom);p.y+=uY*room;p+=.5;float in_=1.;if(uFit<.5)p.x=fold(p.x);else in_=step(0.,p.x)*step(p.x,1.)*step(0.,p.y)*step(p.y,1.);p.y=clamp(p.y,.002,.998);
vec2 d=min(fwidth(p),vec2(.05))*.25;vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 s=p+d*vec2(i<2?-1.:1.,(i&1)==0?-1.:1.);c+=texture(uMap,uRect.xy+clamp(s,.002,.998)*uRect.zw).rgb;}o=vec4(c*.25*in_*uDim,uMix);}`;

const TEXT = /* glsl */`precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D uMap;uniform float uA,uMa,uDim,uTime,uBeats,uPulse,uSeg,uStyle,uSize;uniform vec3 uP1,uP2,uP3;uniform vec2 uOrg;
float h(float p){p=fract(p*.1031);p*=p+33.33;return fract(p*(p+p));}
vec4 tx(vec2 q){if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)return vec4(0.);return texture(uMap,q);}
void main(){vec2 uv=vUv;float a=uA;if(uSeg>0.){uv.x=fract(uv.x*uSeg*.5);a=uA/(uSeg*.5);}vec2 p=(uv-.5)*vec2(a,1.)-uOrg;
  float fill=.88*uSize;float s=min(a*fill/uMa,.86*uSize);vec4 m=vec4(0.);vec3 col=vec3(1.);float bg=0.;
  if(uStyle<.5){s*=1.+.045*uPulse;m=tx(p/vec2(uMa*s,s)+.5);col=mix(vec3(1.),uP3,m.g*.0);bg=.45;}
  else if(uStyle<1.5){float t=floor(uTime*14.);float r=floor(p.y*22.);float j=step(.82-.4*uPulse,h(r+t*7.));float dx=(h(r*3.+t)-.5)*.16*j;vec2 q=p;q.x+=dx;float k=.012+.03*uPulse;m=tx(q/vec2(uMa*s,s)+.5);float R=tx((q+vec2(k,0.))/vec2(uMa*s,s)+.5).r,B=tx((q-vec2(k,0.))/vec2(uMa*s,s)+.5).r;col=(vec3(m.r)*.6+uP1*R*.8+uP2*B*.8);o=vec4(col*uDim,max(max(m.r,R),B));if(o.a<.01)discard;return;}
  else if(uStyle<2.5){float hh=uSize*.92;float w=uMa*hh+.45;float x=p.x+a*.5+uTime*.55;m=tx(vec2(mod(x,w)/(uMa*hh),p.y/hh+.5));bg=.55;}
  else if(uStyle<3.5){float n=max(1.,floor(2.6/uSize));float y=(p.y+.5)*n;float r=floor(y);float hh=1./n*.94;float w=uMa*hh+.18*hh;float x=p.x+uTime*.22*(mod(r,2.)<1.?1.:-1.)+r*.37;m=tx(vec2(mod(x,w)/(uMa*hh),(fract(y)-.5)/.94+.5));float mid=floor(n*.5);col=r==mid?vec3(1.):mix(uP1,uP2,.5+.5*sin(r*2.+uBeats*.4))*.9;m.r=mix(m.g,m.r,r==mid?1.:.0+.0*uPulse);bg=.6;}
  else{m=tx(p/vec2(uMa*s,s)+.5);float sw=pow(.5+.5*sin((p.x+p.y*.4)*3.-uTime*2.2),6.);col=mix(mix(uP1,uP2,clamp(p.y*1.4/s+.5,0.,1.)),vec3(1.),.35+sw*.65);bg=.55;}
  float glow=m.b;o=vec4(col*m.r*uDim,m.r);o.rgb+=col*glow*.35*(1.-m.r)*uDim;o.a=max(m.r,max(glow*.35,bg*glow));if(o.a<.004)discard;}`;
export const TEXT_STYLES = [['solid', 'Chữ khối'], ['glitch', 'Nhiễu'], ['marquee', 'Chạy ngang'], ['repeat', 'Lặp hàng'], ['shine', 'Lướt sáng']];

// Text textures: r = fill, g = outline, b = soft glow
export function drawText(cv, text, font) {
  const H = 256, c = cv.getContext('2d', { willReadFrequently: false }), lines = (text || ' ').split('\n').slice(0, 3), px = Math.floor(H * 0.74 / lines.length);
  const f = `${font || '900 @px Archivo'}`.replace('@px', px + 'px') + ", 'Black Han Sans', 'Be Vietnam Pro', sans-serif";
  c.font = f; if ('fontStretch' in c) c.fontStretch = 'expanded'; const w = Math.min(4096, Math.ceil(Math.max(...lines.map((l) => c.measureText(l).width)) + H * 0.36));
  cv.width = Math.max(64, w); cv.height = H; c.font = f; if ('fontStretch' in c) c.fontStretch = 'expanded'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, H); c.globalCompositeOperation = 'lighter';
  const each = (fn) => lines.forEach((l, i) => fn(l, cv.width / 2, H / 2 + (i - (lines.length - 1) / 2) * px * 1.12 + px * 0.04));
  c.filter = 'blur(12px)'; c.fillStyle = '#00f'; each((l, x, y) => { c.fillText(l, x, y); c.fillText(l, x, y); }); c.filter = 'none';
  c.strokeStyle = '#0f0'; c.lineWidth = Math.max(3, px * 0.03); each((l, x, y) => c.strokeText(l, x, y));
  c.fillStyle = '#f00'; each((l, x, y) => c.fillText(l, x, y)); c.globalCompositeOperation = 'source-over';
  return cv.width / H;
}

/** Tight-cropped condensed lettering for the stands, where every lightstick is one pixel. */
export function drawCrowdText(cv, text) {
  const H = 200, c = cv.getContext('2d'), t = (text || ' ').replace(/\n/g, ' '), f = `900 ${H}px "Big Shoulders Display", "Black Han Sans", "Be Vietnam Pro", sans-serif`; c.font = f; const m = c.measureText(t), up = Math.max(H * 0.5, m.actualBoundingBoxAscent), dn = Math.max(0, m.actualBoundingBoxDescent), w = Math.min(4000, Math.ceil(m.width)) + 24, h = Math.ceil(up + dn) + 8;
  cv.width = w; cv.height = h; c.font = f; c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = c.strokeStyle = '#fff'; c.lineWidth = 7; c.lineJoin = 'round'; c.fillText(t, 12, up + 4); c.strokeText(t, 12, up + 4); return w / h;
}

export class Led {
  constructor(renderer, quality = 1) {
    this.r = renderer; this.zones = {}; this.media = null; this.mediaAspect = 1.78; this.cam = { value: null }; this.cam2 = { value: null };
    this.p = [new THREE.Color(), new THREE.Color(), new THREE.Color()]; this.P = { uP1: { value: this.p[0] }, uP2: { value: this.p[1] }, uP3: { value: this.p[2] } };
    this.textCv = document.createElement('canvas'); this.textCv.width = this.textCv.height = 4; this.textTex = new THREE.CanvasTexture(this.textCv); this.textTex.generateMipmaps = true; this.textTex.minFilter = THREE.LinearMipmapLinearFilter; this.textTex.anisotropy = 4; this.textA = { value: 1 };
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;
    for (const [id, z] of Object.entries(ZONES)) {
      const rt = new THREE.WebGLRenderTarget(Math.round(z.w * (z.w > 600 ? quality : 1)), Math.round(z.h * (z.w > 600 ? quality : 1)), { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
      rt.texture.anisotropy = 8; rt.texture.wrapS = z.seg ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
      const scene = new THREE.Scene(), quads = [0, 1, 2].map((i) => { const m = new THREE.Mesh(fsGeo); m.frustumCulled = false; m.renderOrder = i; scene.add(m); return m; });
      this.zones[id] = { ...z, id, rt, scene, quads, mats: {}, cur: null, prev: null, mix: 1, t: Math.random() * 40, fade: 0.6, text: false };
      quads[2].material = mk(TEXT, { uMap: { value: this.textTex }, uMa: this.textA, uA: { value: z.a }, uDim: { value: 1 }, uSeg: { value: z.seg ? Math.max(2, z.seg) : 0 }, uStyle: { value: 0 }, uSize: { value: 1 }, uOrg: { value: new THREE.Vector2(...(z.org || [0, 0])) }, ...this.P, ...use('uTime', 'uBeats', 'uPulse') });
    }
    this.probeRT = new THREE.WebGLRenderTarget(8, 1, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
    const Z = this.zones, s2 = (n) => ({ value: Z[n].rt.texture });
    this.probe = new Pass(/* glsl */`uniform sampler2D wall,halo,flr,gate,blade;uniform vec4 uG;
      vec3 a(sampler2D t,vec2 c,vec2 d,float l){vec3 s=vec3(0.);for(int i=-1;i<=1;i++)for(int j=0;j<2;j++)s+=pow(textureLod(t,c+vec2(float(i)*d.x,(float(j)-.5)*d.y),l).rgb,vec3(2.));return s/6.;}
      void main(){int i=int(gl_FragCoord.x);vec3 c=vec3(0.);if(i<4)c=a(wall,vec2((float(i)+.5)/4.,.5),vec2(.07,.5),6.)*uG.x+a(gate,vec2(.5),vec2(.3,.2),4.)*uG.w*.25+a(blade,vec2((float(i)+.5)/4.,.5),vec2(.08,.4),5.)*uG.z*.2;
      else if(i==4)c=a(halo,vec2(.5),vec2(.3,.4),5.)*uG.y;else if(i==5)c=a(flr,vec2(.5,.52),vec2(.22,.3),6.)*uG.z;else if(i==6)c=a(wall,vec2(.5),vec2(.3,.4),7.)*uG.x;o=vec4(c,1.);}`,
      { wall: s2('wall'), halo: s2('halo'), flr: s2('floor'), gate: s2('gate'), blade: s2('blade'), uG: { value: new THREE.Vector4(1, 1, 1, 1) } });
    U.uProbe.value = this.probeRT.texture;
  }
  material(zone, id) {
    const z = typeof zone === 'string' ? this.zones[zone] : zone; if (z.mats[id]) return z.mats[id];
    const base = { uA: { value: z.a }, uDim: { value: 1 }, uMix: { value: 1 }, uSeg: { value: z.seg || 0 }, uReact: { value: 1 } }; let m;
    if (id === 'media' || id === 'cam') m = mk(PICT, { ...base, uMap: { value: this.black }, uMa: { value: 1.78 }, uFit: { value: 0 }, ...use('uPulse') });
    else if (id === 'film') m = mk(FILM, { ...base, uMap: { value: this.black }, uMa: { value: 1.78 }, uFit: { value: 0 }, uZoom: { value: 1 }, uY: { value: 0 }, uRect: { value: new THREE.Vector4(0, 0, 1, 1) }, ...use('uPulse') });
    else if (id === 'off' || !VIS[id]) m = mk('precision highp float;out vec4 o;uniform float uMix;void main(){o=vec4(0.,0.,0.,uMix);}', base);
    else m = mk(HEAD + VIS[id].g + TAIL, { ...base, uT: { value: 0 }, uScale: { value: 1 }, uOrg: { value: new THREE.Vector2(...(z.org || [0, 0])) }, ...this.P, ...use('uPulse', 'uBarPulse', 'uBass', 'uMid', 'uHigh', 'uLevel', 'uTime', 'uFFT', 'uNoise') });
    return (z.mats[id] = m);
  }
  setText(text, font) { this.textA.value = drawText(this.textCv, text, font); this.textTex.dispose(); this.textTex.needsUpdate = true; }
  setMedia(tex, aspect) { this.media = tex; this.mediaAspect = aspect; }
  show(zone, vis, fade = 0.6) { const z = this.zones[zone]; if (z.cur === vis) return; z.prev = z.cur; z.cur = vis; z.mix = z.prev == null ? 1 : 0; z.fade = Math.max(0.01, fade); }
  // cfg: per zone {vis, dim, speed, scale, react, text}; tempo in beats/s keeps the art on the music
  update(dt, cfg, tempo, textCfg) {
    for (const z of Object.values(this.zones)) {
      const c = cfg[z.id]; this.show(z.id, c.vis, c.fade); z.t += dt * tempo * c.speed; z.mix = Math.min(1, z.mix + dt / z.fade); const e = z.mix * z.mix * (3 - 2 * z.mix);
      const put = (q, id, mix) => {
        if (id == null) { q.visible = false; return; } const m = this.material(z, id), u = m.uniforms; q.material = m; q.visible = true; u.uMix.value = mix; u.uDim.value = c.dim; u.uReact.value = c.react;
        if (u.uT) { u.uT.value = z.t; u.uScale.value = c.scale; }
        if (id === 'film') { if (this.film?.tex) filmUniforms(this.film, u, z.id); else u.uMap.value = this.black; }
        if (id === 'media') { u.uMap.value = this.media || this.black; u.uMa.value = this.mediaAspect; u.uFit.value = c.fit ? 1 : 0; } if (id === 'cam') { u.uMap.value = (z.id === 'imag' ? this.cam2 : this.cam).value || this.black; u.uMa.value = 1.78; }
      };
      if (z.mix < 1 && z.prev === z.cur) z.mix = 1; put(z.quads[0], z.mix < 1 ? z.prev : z.cur, 1); z.mix < 1 ? put(z.quads[1], z.cur, e) : (z.quads[1].visible = false);
      const t = z.quads[2]; t.visible = !!c.text && c.dim > 0.01; const tu = t.material.uniforms; tu.uDim.value = Math.min(1.2, c.dim * 1.15); tu.uStyle.value = textCfg.style; tu.uSize.value = textCfg.size;
    }
  }
  render() {
    const r = this.r, ac = r.autoClear; r.autoClear = false;
    for (const z of Object.values(this.zones)) { r.setRenderTarget(z.rt); r.render(z.scene, fsCam); }
    this.probe.render(r, this.probeRT); r.autoClear = ac;
  }
}
