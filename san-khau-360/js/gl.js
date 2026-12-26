// Shared WebGL pieces: global uniforms, noise, the light model every surface uses.
import * as THREE from 'three';
import { DECK } from './layout.js';

// Uniform objects shared by reference: change .value once and every material sees it.
export const U = {
  uTime: { value: 0 }, uBeats: { value: 0 }, uPulse: { value: 0 }, uBarPulse: { value: 0 },
  uBass: { value: 0 }, uMid: { value: 0 }, uHigh: { value: 0 }, uLevel: { value: 0 },
  uC1: { value: new THREE.Color(0.2, 0.4, 1) }, uC2: { value: new THREE.Color(1, 0.2, 0.7) }, uC3: { value: new THREE.Color(1, 1, 1) },
  uNoise: { value: null }, uProbe: { value: null }, uFFT: { value: null },
  uKey: { value: new THREE.Vector3() }, uKeyPos: { value: new THREE.Vector3(0, 34, 62) }, uKeyAt: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0)) },
  uWash: { value: new THREE.Vector3() }, uHouse: { value: new THREE.Vector3() }, uFlash: { value: 0 }, uFire: { value: new THREE.Vector3() },
  uHaloY: { value: 20 }, uHaze: { value: 0.6 }, uPx: { value: 1 / 1080 },
};
export const use = (...names) => Object.fromEntries(names.map((n) => [n, U[n]]));

export function makeNoiseTexture(size = 256) {
  let s = 1234567; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const d = new Uint16Array(size * size * 4), h = THREE.DataUtils.toHalfFloat;
  for (let i = 0; i < d.length; i++) d[i] = h(rnd());
  const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat, THREE.HalfFloatType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

export const NOISE = /* glsl */`
uniform sampler2D uNoise;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec3 h23(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return texture(uNoise,(i+f+.5)/256.).x;}
vec2 vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture(uNoise,(i+f+.5)/256.).yz;}
const mat2 ROT=mat2(1.6,1.2,-1.2,1.6);
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=ROT*p;a*=.5;}return s;}
float fbm3(vec2 p){float a=.5,s=0.;for(int i=0;i<3;i++){s+=a*vn(p);p=ROT*p;a*=.5;}return s*1.14;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
`;

// The light model: LED screens act as big area lights (their average colour comes from a tiny probe
// texture), plus key light, wash, strobe and flame. Used by set pieces, performers and the crowd.
export const LIGHT = /* glsl */`${DECK}
uniform sampler2D uProbe; uniform vec3 uKey,uKeyPos,uWash,uHouse,uFire; uniform vec4 uKeyAt[8]; uniform float uFlash,uHaloY;
vec3 probe(int i){return texelFetch(uProbe,ivec2(i,0),0).rgb;}
vec3 wallLight(float x){float t=clamp(x/46.*.5+.5,0.,1.)*3.;int i=int(min(t,2.));return mix(probe(i),probe(i+1),t-float(i));}
vec3 shade(vec3 P,vec3 N,vec3 V,vec3 alb,float gloss,float rim){
  vec3 c=vec3(0.);
  vec3 Lw=vec3(clamp(P.x,-34.,34.),15.,-54.)-P;float d=length(Lw);Lw/=d;
  float aw=1./(1.+d*d*.00095);vec3 wc=wallLight(P.x);
  c+=alb*wc*(max(dot(N,Lw)*.75+.25,0.))*aw*1.5;
  float back=max(dot(Lw,V),0.);float fr=pow(clamp(1.-dot(N,-V),0.,1.),2.5);
  c+=wc*fr*back*aw*rim*1.6;
  vec3 hp=vec3(P.x,0.,P.z);float hl=length(hp);vec3 Lh=vec3(hp/max(hl,.01)*min(hl,12.))+vec3(0.,uHaloY,0.)-P;d=length(Lh);Lh/=d;
  float ah=1./(1.+d*d*.004);c+=probe(4)*(alb*max(dot(N,Lh)*.8+.2,0.)+fr*rim*.4*max(N.y,0.))*ah*2.4;
  float under=smoothstep(3.6,.2,P.y-1.5)*smoothstep(1.,-3.,deckD(P.xz));
  c+=probe(5)*alb*max(.45-N.y*.55,0.)*under*1.1;
  vec3 Lk=uKeyPos-P;d=length(Lk);Lk/=d;float dk=deckD(P.xz),sp=0.;for(int i=0;i<8;i++){float w=uKeyAt[i].w;if(w>0.)sp=max(sp,uKeyAt[i].z*smoothstep(w*1.35,w*.75,length(vec2(abs(P.x),P.z)-uKeyAt[i].xy)));}sp*=mix(.3,1.,smoothstep(1.6,-.2,dk));
  vec3 H=normalize(Lk-V);
  c+=uKey*(alb*max(dot(N,Lk)*.9+.1,0.)+gloss*pow(max(dot(N,H),0.),40.)*1.2)*sp;
  vec3 Lt=normalize(vec3(-P.x*.4,30.,-P.z*.4-14.));
  c+=uWash*(alb*max(dot(N,Lt)*.7+.3,0.)+rim*fr*.5*max(dot(Lt,V)+.4,0.));
  c+=uHouse*alb*(.5+.5*N.y);
  c+=vec3(uFlash)*alb*(.35+.65*max(dot(N,normalize(vec3(P.x*.02,.6,1.))),0.));
  vec3 Lf=normalize(vec3(P.x*.5,3.,-36.)-P);c+=uFire*(alb*max(dot(N,Lf)*.7+.3,0.)+rim*fr*.6)*(1./(1.+dot(P-vec3(0.,4.,-26.),P-vec3(0.,4.,-26.))*.0012));
  return c;
}
`;

export const LIGHT_U = () => use('uProbe', 'uKey', 'uKeyPos', 'uKeyAt', 'uWash', 'uHouse', 'uFire', 'uFlash', 'uHaloY');

// Static set pieces: many boxes / cylinders merged into one mesh, colour + gloss baked per vertex.
export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.m = new THREE.Matrix4(); }
  geo(g, matrix, color = 0x15151a, gloss = 0.2, glow = 0) {
    const base = this.p.length / 3, pos = g.attributes.position, nor = g.attributes.normal, v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(matrix), col = new THREE.Color(color);
    for (let k = 0; k < pos.count; k++) {
      v.fromBufferAttribute(pos, k).applyMatrix4(matrix); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(nor, k).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(col.r, col.g, col.b, glow ? 1 + glow : gloss);
    }
    if (g.index) for (let k = 0; k < g.index.count; k++) this.i.push(base + g.index.getX(k)); else for (let k = 0; k < pos.count; k++) this.i.push(base + k);
    return this;
  }
  box(x, y, z, w, h, d, color, gloss, ry = 0, glow = 0) { return this.geo(BOX, this.m.makeRotationY(ry).scale(V(w, h, d)).setPosition(x, y, z), color, gloss, glow); }
  bar(a, b, t, color = 0x202026, gloss = 0.5) {
    const d = b.clone().sub(a), l = d.length(), q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
    return this.geo(BOX, this.m.compose(a.clone().add(b).multiplyScalar(0.5), q, V(t, l, t)), color, gloss);
  }
  truss(a, b, size = 0.7, step = 1.6, t = 0.07, color = 0x26262c) {
    const d = b.clone().sub(a), L = d.length(); d.normalize();
    const s = Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V().crossVectors(d, UP).normalize(), u = V().crossVectors(s, d).normalize(), h = size / 2;
    const at = (k, i) => a.clone().addScaledVector(d, k).addScaledVector(s, i === 0 || i === 3 ? -h : h).addScaledVector(u, i < 2 ? -h : h);
    for (let i = 0; i < 4; i++) this.bar(at(0, i), at(L, i), t, color);
    const n = Math.max(1, Math.round(L / step));
    for (let k = 0; k < n; k++) for (let i = 0; i < 4; i++) this.bar(at(k * L / n, i), at((k + 1) * L / n, (i + 1) % 4), t * 0.6, color);
    return this;
  }
  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('mat', new THREE.Float32BufferAttribute(this.c, 4)); g.setIndex(this.i);
    return new THREE.Mesh(g, material);
  }
}
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0), BOX = new THREE.BoxGeometry(1, 1, 1);

export function setMaterial(extra = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: { ...LIGHT_U(), ...(extra.uniforms || {}) }, side: extra.side ?? THREE.FrontSide,
    vertexShader: /* glsl */`in vec4 mat;out vec4 vM;out vec3 vP,vN;void main(){vM=mat;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: /* glsl */`precision highp float;in vec4 vM;in vec3 vP,vN;out vec4 o;${LIGHT}
      void main(){vec3 N=normalize(vN),V=normalize(vP-cameraPosition);if(!gl_FrontFacing)N=-N;
      vec3 c=vM.a>1.?vM.rgb*(vM.a-1.):shade(vP,N,V,vM.rgb,vM.a,vM.a);o=vec4(c,1.);}`,
  });
}

// Fullscreen pass helper
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsGeo = new THREE.BufferGeometry();
fsGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
export class Pass {
  constructor(fragment, uniforms = {}, opts = {}) {
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, depthTest: false, depthWrite: false, ...opts,
      vertexShader: 'out vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'precision highp float;in vec2 vUv;out vec4 o;' + fragment });
    this.scene = new THREE.Scene(); this.mesh = new THREE.Mesh(fsGeo, this.mat); this.mesh.frustumCulled = false; this.scene.add(this.mesh); this.u = uniforms;
  }
  render(r, target) { r.setRenderTarget(target); r.render(this.scene, fsCam); }
}
export { fsCam, fsGeo };
