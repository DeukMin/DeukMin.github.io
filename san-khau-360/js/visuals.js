// LED content. Every entry is a GLSL function drawn onto a screen zone.
// p: centred coordinates, y in -.5...5, x in -aspect/2..aspect/2. T runs in beats x speed. uPulse decays after each beat.
import { NOISE } from './gl.js';

export const HEAD = /* glsl */`
precision highp float; in vec2 vUv; out vec4 o;
uniform float uT,uA,uScale,uReact,uDim,uMix,uSeg; uniform vec2 uOrg; uniform vec3 uP1,uP2,uP3;
uniform float uPulse,uBarPulse,uBass,uMid,uHigh,uLevel,uTime; uniform sampler2D uFFT;
#define T uT
#define TAU 6.2831853
#define K (uPulse*uReact)
${NOISE}
float vnp(vec2 p,float k){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float y=(i.y+f.y+.5)/256.;return mix(texture(uNoise,vec2((mod(i.x,k)+.5)/256.,y)).x,texture(uNoise,vec2((mod(i.x+1.,k)+.5)/256.,y)).x,f.x);}
vec3 pal(float t){t=fract(t)*3.;return t<1.?mix(uP1,uP2,t):t<2.?mix(uP2,uP3,t-1.):mix(uP3,uP1,t-2.);}
vec3 ramp(float t,vec3 a,vec3 b){t=clamp(t,0.,1.);return t<.45?a*t/.45:t<.8?mix(a,b,(t-.45)/.35):mix(b,vec3(1.),(t-.8)/.2);}
float ss(float a,float b,float x){return smoothstep(a,b,x);}
float star(vec2 p,float n,float d){vec2 g=p*n,i=floor(g),f=fract(g)-.5;vec2 h=h22(i);f+=(h-.5)*.7;float s=h21(i+7.);return s<d?ss(.16,0.,length(f))*(.35+.65*pow(.5+.5*sin(uTime*(1.+5.*h.x)+h.y*50.),2.)):0.;}
`;
export const TAIL = /* glsl */`
void main(){
  vec2 uv=vUv;float a=uA;
  if(uSeg>0.){float x=uv.x*uSeg;float f=fract(x);uv.x=mod(floor(x),2.)<1.?f:1.-f;a=uA/uSeg;}
  vec2 p=(uv-.5)*vec2(a,1.)-uOrg;p/=uScale;
  o=vec4(max(visual(p,uv),0.)*uDim,uMix);
}`;

export const VISUALS = [
  { id: 'wormhole', name: 'Hố sâu', g: /* glsl */`
vec3 visual(vec2 p,vec2 uv){float r=length(p*vec2(.82,1.))+1e-3,a=atan(p.y,p.x)/TAU+.5;float z=.30/r+T*.16;float s=a+.16/r+T*.012;
  float w=vnp(vec2(s*6.,z*.9),6.)-.5;s+=w*.05;
  float b1=vnp(vec2(s*46.,z*1.3),46.),b2=vnp(vec2(s*110.+7.,z*2.1),110.),b3=vnp(vec2(s*260.+3.,z*3.2),260.);
  float big=vnp(vec2(s*9.,z*.7+4.),9.);float d=b1*.5+b2*.32+b3*.24;float ink=ss(.42,.72,d+big*.35-.12);
  vec3 c=mix(uP1*.55,uP2,ss(.45,.75,big));c=mix(c,vec3(1.),ss(.60,.80,b2*.6+b3*.5)*.85);c=mix(c,uP3,ss(.74,.80,b1)*.8);c*=ink*(.75+.7*K);
  float hole=ss(.17,.30,r);c*=hole*ss(3.2,.6,r)*(.55+.45*ss(.2,.5,r));
  float rim=exp(-pow((r-.215)*22.,2.))*(.6+.8*b1);c+=mix(uP2,vec3(1.),.65)*rim*(.8+K);
  vec3 sp=vec3(star(p+T*.003,42.,.4)+star(p*1.7+3.,60.,.35)*.7);sp+=vec3(1.,.96,.9)*(.0035/(r*r+.0018))*(1.+K*1.4);sp+=uP2*.10*ss(.22,0.,r);c+=sp*(1.-hole);
  return c;}` },
  { id: 'galaxy', name: 'Thiên hà', g: /* glsl */`
vec3 visual(vec2 p,vec2 uv){vec2 q=p*1.5;float t=T*.045;q*=rot(.35);vec2 w=vec2(fbm3(q*1.3+t),fbm3(q*1.3-t+9.));float n=fbm(q*1.7+w*1.9+t*.6),m=fbm(q*3.1-w*1.4+21.);
  float band=exp(-pow((q.y*.80+(w.x-.5)*.6)*1.45,2.));vec3 c=uP1*.95*ss(.36,.92,n)*band*1.7+uP2*ss(.44,.95,m)*band*1.35;c+=mix(uP2,vec3(1.),.6)*pow(ss(.52,1.,n*m*2.3),2.)*band*1.7;c*=1.-.72*ss(.52,.75,fbm3(q*2.6+w*2.+40.))*band;
  float r=length(p),a=atan(p.y,p.x);float arm=pow(.5+.5*cos(2.*a-7.*log(r+.04)-T*.22),3.)*exp(-r*4.2);c+=mix(uP3,vec3(1.),.5)*(arm*1.1+.012/(r*r+.012))*(.7+.6*K);
  c+=vec3(star(p+vec2(t*.2,0.),30.,.55)+star(p*1.3+4.,52.,.5)*.8+star(p*.8+9.,16.,.22)*1.5)*(.8+.6*uHigh);return c;}` },
  { id: 'hyper', name: 'Siêu tốc', g: /* glsl */`
vec3 visual(vec2 p,vec2 uv){float r=length(p),a=atan(p.y,p.x)/TAU+.5;vec3 c=vec3(0.);
  for(int i=0;i<4;i++){float fi=float(i),n=70.+fi*46.;float id=floor(a*n),f=fract(a*n)-.5;float h=h11(id+fi*91.),h2=h11(id*1.7+fi*17.);float z=fract(h-T*(.22+.18*h2));float rr=.03/(z*z+.012)-.04;float len=.10+rr*.6;
    float l=ss(len,0.,abs(r-rr-len*.5)*1.6)*ss(.5,.05,abs(f))*ss(0.,.25,rr);c+=mix(pal(h2*1.2),vec3(1.),.45*h)*l*(.75+.9*K)*(1.-z*.6);}
  c+=mix(uP1,vec3(1.),.5)*.012/(r*r+.008)*(1.+K);return c*ss(2.8,.4,r);}` },
  { id: 'rays', name: 'Tia hào quang', g: /* glsl */`
vec3 visual(vec2 p,vec2 uv){float r=length(p),a=atan(p.y,p.x);float s=floor(T)+ss(0.,.4,fract(T));
  float x=pow(.5+.5*sin(a*14.+s*.55),5.),y=pow(.5+.5*sin(a*22.-s*.8+1.),9.),z=pow(.5+.5*sin(a*46.+T*.3),14.);
  vec3 c=uP1*x*1.0+uP2*y*.9+vec3(1.)*z*.35;c*=(.30+.9*exp(-r*1.4))*(.75+.55*K);
  float w=fract(T*.5);c+=mix(uP2,vec3(1.),.4)*exp(-pow((r-w*2.4)*9.,2.))*(1.-w)*1.1;
  c+=mix(uP3,vec3(1.),.7)*(.022/(r*r+.012))*(.8+.9*K);return c;}` },
  { id: 'rings', name: 'Vòng neon', g: /* glsl */`
vec3 visual(vec2 p,vec2 uv){float a=atan(p.y,p.x),r=length(p);float k=mix(1.,cos(TAU/12.)/cos(mod(a+T*.06,TAU/6.)-TAU/12.),.5+.5*sin(T*.1));r/=k;vec3 c=vec3(0.);
  float x=r*5.5-T*.5;float id=floor(x),f=abs(fract(x)-.5);float l=exp(-f*f*260.)+exp(-f*9.)*.26;vec3 col=mod(id,3.)<1.?uP1:mod(id,3.)<2.?uP2:uP3;c+=col*l*1.2;c+=vec3(1.)*exp(-f*f*1600.)*.7;
  float g=ss(.55,1.,sin(a*3.+id*1.7+T*.35)*.5+.5);c*=.25+g*1.05+.5*K*step(.5,h11(id));return c*ss(3.4,.2,r)*(.35+.65*ss(.0,.3,r));}` },
  { id: 'kaleido', name: 'Kính vạn hoa', g: /* glsl */`
vec3 visual(vec2 p,vec2 uv){p.x=mod(p.x+.92,1.84)-.92;float r=length(p),a=atan(p.y,p.x);float s=TAU/12.;a=abs(mod(a+T*.03,s)-s*.5);vec2 q=r*vec2(cos(a),sin(a))*1.9;vec3 c=vec3(0.);
  for(int i=0;i<5;i++){float fi=float(i);q=abs(q)-vec2(.42+.1*sin(T*.11+fi),.20);q*=rot(.62+T*.035+fi*.25);float d=abs(length(q)-.26-.06*sin(T*.4+fi));float l=.009/(d+.006);float e=.0045/(abs(q.x)+.006);c+=pal(fi*.23+T*.03)*l*.62+pal(fi*.31+.5)*e*.42;}
  c*=.62+.7*K;c+=mix(uP3,vec3(1.),.5)*.010/(r*r+.012);return c*ss(2.6,.5,r);}` },
  { id: 'chrome', name: 'Kim loại lỏng', g: /* glsl */`
float hh(vec2 q){vec2 w=vec2(vn(q*.8+T*.06),vn(q*.8+7.-T*.05));return vn(q*.7+w*2.3)*.75+vn(q*1.5-w*1.6+4.)*.25;}
vec3 visual(vec2 p,vec2 uv){vec2 q=p*2.0;float e=.012,h=hh(q);vec2 g=vec2(hh(q+vec2(e,0.))-h,hh(q+vec2(0.,e))-h)/e;vec3 n=normalize(vec3(-g*1.05,.50));vec3 R=reflect(vec3(0.,0.,-1.),n);
  float y=R.y*.5+.5+R.x*.18;float b=ss(.40,.52,y)-ss(.60,.66,y)*.72+ss(.74,.92,y)*.85+ss(.24,.10,y)*.5;vec3 c=mix(uP1*.10,mix(vec3(.90,.93,1.),uP2,.18),b);
  c+=pal(y*1.3+h*1.2+T*.02)*pow(1.-n.z,1.6)*1.15;c+=vec3(1.)*pow(max(R.z*.5+R.y*.62,0.),22.)*1.5;return c*(.78+.45*K);}` },
  { id: 'crystal', name: 'Pha lê', g: /* glsl */`
vec3 visual(vec2 p,vec2 uv){vec3 c=vec3(0.);for(int L=0;L<2;L++){float fl=float(L);vec2 q=p*(3.2+fl*3.4)+fl*7.;q.x+=T*.05*(fl+1.);vec2 g=floor(q),f=fract(q);float d1=9.,d2=9.;vec2 id=g,v=f;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 b=vec2(i,j);vec2 h=h22(g+b);vec2 r=b+.5+.42*sin(T*.12+TAU*h)-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;id=g+b;v=r;}else if(d<d2)d2=d;}
    float ed=sqrt(d2)-sqrt(d1);float h=h21(id+3.);float ang=atan(v.y,v.x);float fac=.5+.5*sin(ang*floor(3.+h*3.)+h*TAU+T*.25);float fl2=pow(.5+.5*sin(T*.9+h*40.),10.);
    vec3 k=mix(uP1,uP2,h)*(.10+.62*fac*fac)+vec3(1.)*pow(fac,14.)*.55;k+=mix(uP3,vec3(1.),.5)*fl2*(.35+1.2*K);k+=mix(uP2,vec3(1.),.6)*exp(-ed*26.)*.75;c+=k*(L==0?.95:.35);}return c*(.8+.25*K);}` },
  { id: 'cubes', name: 'Khối lập phương', g: /* glsl */`
vec3 visual(vec2 p,vec2 uv){vec2 q=p*5.6;q.y+=T*.10;const vec2 s=vec2(1.,1.7320508);vec2 h=q;vec4 hc=floor(vec4(h,h-vec2(.5,.8660254))/s.xyxy)+.5;vec4 r=vec4(h-hc.xy*s,h-(hc.zw+.5)*s);bool A=dot(r.xy,r.xy)<dot(r.zw,r.zw);vec2 l=A?r.xy:r.zw,id=A?hc.xy:hc.zw+.5;l*=1.0;
  float a=atan(l.x,l.y);int f=a>-1.0472&&a<1.0472?0:(a<0.?1:2);vec2 e;if(f==0)e=vec2(abs(l.x)*.57735+l.y,0.);
  float w=.5+.5*sin(id.x*.9+id.y*1.3-T*1.25);float w2=vn(id*.45+T*.12);float lum=f==0?1.:f==1?.44:.18;vec3 c=mix(uP1,uP2,ss(.35,.65,w2))*lum*(.18+1.05*pow(w,3.));
  float hit=step(.86,h21(id+floor(T)));c+=mix(uP3,vec3(1.),.4)*hit*lum*(.25+1.1*K);float len=max(abs(l.x),dot(abs(l),vec2(.5,.8660254)));
  float edge=ss(.035,.0,.5-len);c+=mix(uP1,vec3(1.),.35)*edge*(.22+.5*w);return c;}` },
  { id: 'tiles', name: 'Mảng nhảy', g: /* glsl */`
vec3 visual(vec2 p,vec2 uv){vec2 q=p*vec2(5.,5.)+vec2(0.,.5);vec2 i=floor(q),f=fract(q)-.5;float t=T,b=floor(t),k=ss(0.,.35,fract(t));float h0=h21(i+(b-1.)*3.7),h1=h21(i+b*3.7);
  float a0=step(.52,h0),a1=step(.52,h1);float sz=mix(a0,a1,k)*.46;vec3 c0=h1<.7?uP1:h1<.88?uP2:uP3;float d=max(abs(f.x),abs(f.y));vec3 c=c0*ss(sz,sz-.03,d)*(.65+.55*K);
  c+=uP1*.10*ss(.47,.45,d);c+=vec3(1.)*ss(.03,.0,abs(d-sz))*step(.05,sz)*.4;return c;}` },
  { id: 'stripes', name: 'Sọc tốc độ', g: /* glsl */`
vec3 visual(vec2 p,vec2 uv){float m=floor(T)+1.-pow(1.-fract(T),4.);float s=p.x*.92+p.y*.55;float x=s*1.35-m*.5;float id=floor(x),f=fract(x);vec3 c=mod(id,2.)<1.?uP1*(.35+.8*f):uP2*(1.-f)*.55;
  float y=s*7.-m*3.1;float g=step(.72,fract(y))*step(.5,h11(floor(y)));c=mix(c,uP3,g*.85);float z=s*24.+T*2.;c*=.82+.18*step(.5,fract(z));c+=vec3(1.)*ss(.05,0.,f)*1.0;return c*(.65+.6*K);}` },
  { id: 'dots', name: 'Chấm sóng', g: /* glsl */`
vec3 visual(vec2 p,vec2 uv){vec2 q=p*24.;vec2 i=floor(q),f=fract(q)-.5;vec2 c0=(i+.5)/24.;float r=length(c0);float w=.5+.5*sin(r*15.-T*1.7)+.55*(fbm3(c0*2.5+T*.08)-.5);w=w*.55+.45*(.5+.5*sin(c0.x*4.+c0.y*6.+T*.7));
  float s=clamp(w,0.,1.)*(.38+.12*K);float d=length(f);vec3 c=mix(uP1,uP2,ss(.3,.8,w))*ss(s,s-.12,d);c+=vec3(1.)*ss(s*.5,s*.5-.12,d)*ss(.75,1.,w);return c*1.1;}` },
  { id: 'spectrum', name: 'Cột phổ nhạc', g: /* glsl */`
vec3 visual(vec2 p,vec2 uv){float n=26.;float x=abs(p.x)*13.;float id=floor(x);float f=abs(fract(x)-.5);float v=texture(uFFT,vec2((id+.5)/ (n+4.),.5)).r;v=max(v,.03);float y=abs(p.y)*2.;float seg=fract(y*13.);
  float on=step(floor(y*13.)/13.,v*.95)*step(f,.38)*step(.16,seg);vec3 c=mix(uP1,uP2,clamp(y*1.25,0.,1.));c=mix(c,vec3(1.),ss(.8,1.,y));c*=on*1.15;
  c+=mix(uP1,uP2,y)*exp(-max(y-v,0.)*5.)*.16*ss(.6,.2,f);c+=uP3*exp(-abs(p.y)*70.)*.8;return c;}` },
  { id: 'ribbons', name: 'Dải lụa', g: /* glsl */`
vec3 visual(vec2 p,vec2 uv){vec3 c=vec3(0.);for(int i=0;i<30;i++){float f=float(i)/29.;float a=f*2.4;float y=.24*sin(p.x*1.15+T*.16+a)+.13*sin(p.x*2.7-T*.23+a*1.6)+.05*sin(p.x*5.+T*.31+a*2.)*(.6+K);y*=.72+.55*sin(p.x*.6+f*2.+T*.09);float d=abs(p.y-y);float l=.0019/(d+.0024);c+=mix(uP1,uP2,f)*l*.62;c+=vec3(1.)*exp(-d*d*90000.)*.10;}
  return c*(.75+.45*K)+uP1*.05*exp(-p.y*p.y*6.);}` },
  { id: 'smoke', name: 'Khói màu', g: /* glsl */`
vec3 visual(vec2 p,vec2 uv){vec2 q=p*1.35;float t=T*.05;vec2 a=vec2(fbm(q+t),fbm(q+vec2(5.2,1.3)-t));vec2 b=vec2(fbm(q+3.2*a+vec2(1.7,9.2)+t*1.3),fbm(q+3.2*a+vec2(8.3,2.8)-t));float f=fbm(q+2.6*b);
  vec3 c=mix(uP1*.18,uP1,ss(.25,.85,f));c=mix(c,uP2,ss(.45,.95,b.x)*.9);c=mix(c,uP3,ss(.55,.95,a.y*b.y*2.2)*.55);c*=.25+1.5*pow(f,1.6);return c*(.85+.35*K);}` },
  { id: 'aurora', name: 'Cực quang', g: /* glsl */`
vec3 visual(vec2 p,vec2 uv){vec3 c=vec3(0.);for(int i=0;i<4;i++){float f=float(i);float x=p.x*.8+f*3.1;float w=fbm3(vec2(x*.9+T*.03*(1.+f*.3),f*5.+T*.02));float base=-.56+.46*w+f*.075;float h=p.y-base;float ray=.45+.55*vn(vec2((x+w*1.4)*22.,f*9.+T*.08));ray*=.5+.7*vn(vec2(x*3.+T*.1,f+2.));
    float e=ss(-.015,.03,h)*exp(-max(h,0.)*(3.6+f*.8));vec3 k=mix(uP1,uP2,clamp(h*2.3+w*.25,0.,1.));c+=k*e*ray*1.15+vec3(1.)*exp(-h*h*4200.)*ray*.35;}
  c+=vec3(star(p,34.,.4))*.7*ss(-.3,.4,p.y);return c*(.9+.35*uBarPulse);}` },
  { id: 'fire', name: 'Lửa', g: /* glsl */`
vec3 visual(vec2 p,vec2 uv){vec2 q=vec2(p.x*2.3,uv.y*1.7-T*.42);vec2 w=vec2(fbm3(q*1.4+3.),fbm3(q*1.4-vec2(0.,T*.2)));float f=fbm(q*1.6+w*1.5);float y=uv.y;float h=.62+.38*vn(vec2(p.x*1.6,T*.3))+.22*K;float v=f*1.75-y/h*.95+.12;
  vec3 c=ramp(v*.86,uP1,uP2);c+=uP1*.25*ss(1.,0.,y);float em=0.;for(int i=0;i<2;i++){float n=16.+float(i)*13.;vec2 g=vec2(p.x*n+sin(uv.y*7.+T*.3)*1.2,(uv.y-T*.10*(1.+float(i)*.4))*n);vec2 id=floor(g);vec2 h2=h22(id);em+=step(.86,h2.x)*ss(.13,0.,length(fract(g)-.5+(h2-.5)*.6));}
  return c+mix(uP2,vec3(1.),.3)*em*ss(0.,.3,y);}` },
  { id: 'ocean', name: 'Đại dương', g: /* glsl */`
vec3 visual(vec2 p,vec2 uv){float t=T*.22;vec2 q=mod(p*5.2,TAU)-250.;vec2 i=q;float c=1.;for(int n=0;n<4;n++){float k=t*(1.-3.5/float(n+1));i=q+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x));c+=1./length(vec2(q.x/(sin(i.x+k)/.0052),q.y/(cos(i.y+k)/.0052)));}
  c=1.17-pow(c/4.,1.4);float ca=pow(abs(c),8.);float y=uv.y;vec3 col=mix(uP1*.10,uP1*.75,y*y);col+=mix(uP2,vec3(1.),.45)*ca*(.30+.9*y)*(.8+.5*K);
  float r=0.;for(int n=0;n<3;n++){float f=float(n);r+=pow(vn(vec2((p.x+p.y*.35)*(3.+f*2.4)+f*8.,T*.05+f)),3.)*.6;}col+=mix(uP2,vec3(1.),.3)*r*y*.8;return col;}` },
  { id: 'petals', name: 'Cánh hoa rơi', g: /* glsl */`
vec3 visual(vec2 p,vec2 uv){vec3 c=mix(uP1*.12,uP2*.30,uv.y)*(.7+.5*fbm3(p*1.4+T*.02));c+=uP1*.22*exp(-dot(p-vec2(.3,.35),p-vec2(.3,.35))*2.2);
  for(int L=0;L<5;L++){float f=float(L),n=3.0+f*1.25;vec2 q=p*n;q.y+=T*(.16+.05*f)*n*.35;q.x+=sin(T*.13+f*2.+p.y*2.)*.45+T*.05*n*.3;vec2 id=floor(q),g=fract(q)-.5;vec2 h=h22(id+f*17.);if(h.x>.62)continue;g+=(h-.5)*.55;float a=h.y*TAU+T*(.22+.4*h.x);g*=rot(a);float fl=.30+.70*abs(sin(T*.28+h.x*30.));g.y/=fl;
    float s=.17+.10*h.y;vec2 e=g/s;float d=length(vec2(e.x*(1.35+.35*e.y),e.y))-1.+.42*exp(-pow((e.x)*5.,2.))*ss(.3,1.1,e.y);float bl=abs(f-1.5)*.10+.03;float m=ss(bl,-bl,d);vec3 k=mix(mix(uP1,vec3(1.),.55),vec3(1.),ss(-.9,.9,e.y)*.7+.15*h.x);c=mix(c,k*(1.05-f*.12),m*(.95-f*.13));}
  return c*(.95+.15*uBarPulse);}` },
  { id: 'gold', name: 'Bụi vàng', g: /* glsl */`
vec3 visual(vec2 p,vec2 uv){float cu=0.;for(int i=0;i<3;i++){float f=float(i);cu+=pow(vn(vec2(p.x*(7.+f*9.)+sin(T*.07+f)*1.4,T*.06+f*4.)),3.);}vec3 c=uP1*(.10+.50*cu)*ss(-.1,1.1,uv.y)+uP1*.14*exp(-p.x*p.x*1.2);
  for(int L=0;L<5;L++){float f=float(L),n=4.+f*3.6;vec2 q=p*n;q.y-=T*(.07+.03*f)*n*.5;q.x+=sin(q.y*.7+T*.1+f)*.35;vec2 id=floor(q),g=fract(q)-.5;vec2 h=h22(id+f*31.);g+=(h-.5)*.62;float tw=pow(.5+.5*sin(T*(.6+1.6*h.x)+h.y*60.),3.);float s=(L<2?.17:.10)*(.5+h.y);float d=length(g);
    float bk=L<2?(ss(s,s*.82,d)*.34+ss(s*.10,0.,abs(d-s*.9))*.25):exp(-d*d/(s*s)*5.)*1.5;c+=mix(uP1,mix(uP2,vec3(1.),.55),h.x)*bk*step(h.x,.62)*(.25+tw*1.25)*(.8+.5*K);}
  float sw=exp(-pow((p.x-p.y*.4-mod(T*.35,9.)+4.5)*2.2,2.));c+=mix(uP2,vec3(1.),.5)*sw*.35;return c;}` },
  { id: 'synth', name: 'Hoàng hôn neon', g: /* glsl */`
vec3 visual(vec2 p,vec2 uv){float hz=-.13;vec3 c;if(p.y>hz){float y=(p.y-hz)/.63;c=mix(uP2*.62,uP1*.12,ss(0.,.75,y));c+=vec3(star(p,30.,.35))*ss(.2,.8,y);vec2 s=p-vec2(0.,.12);float d=length(s);float cut=step(.0,sin((s.y+T*.006)*92.)+1.6*(s.y+.10)*5.+.35);float m=ss(.262,.256,d)*max(cut,step(.05,s.y));
      c=mix(c,mix(uP2,uP3,ss(-.25,.25,s.y))*1.25,m);c+=uP2*exp(-max(d-.25,0.)*5.)*.5*(.8+.5*K);float mt=0.;float x=p.x*2.2;float h=.02+.22*ss(.25,1.4,abs(p.x))*(fbm3(vec2(x*2.2,3.))+.25*abs(fract(x*1.5)-.5));float dy=p.y-hz-h;if(dy<0.){c=uP1*.07;}c+=mix(uP1,vec3(1.),.3)*exp(-abs(dy)*130.)*.9*ss(.2,.5,abs(p.x));}
    else{float z=.16/(hz-p.y+.012);float x=p.x*z*2.6;float fw=clamp(z*.05,.02,.5);float gx=ss(fw,0.,abs(fract(x)-.5)*1.0-.0),gz=ss(fw*1.2,0.,abs(fract(z*1.6+T*.5)-.5));float l=max(gx,gz);c=uP2*.10*exp((p.y-hz)*7.)+mix(uP1,uP2,ss(.2,2.,z))*l*(.95+.7*K)*ss(9.,1.,z);c+=uP2*exp((p.y-hz)*32.)*.8;}
  return c;}` },
  { id: 'city', name: 'Đêm Seoul', g: /* glsl */`
vec3 visual(vec2 p,vec2 uv){float y=uv.y;vec3 c=mix(uP2*.42,uP1*.08,ss(.1,.95,y));c+=vec3(star(p,26.,.25))*ss(.5,1.,y)*.7;c+=uP2*.35*exp(-pow((y-.18)*4.5,2.));
  for(int L=0;L<4;L++){float f=float(L);float sc=5.2-f*1.05;float x=(p.x+T*(.004+.010*f))*sc*1.5+f*31.;float id=floor(x),g=fract(x);float h=(.20+.52*pow(h11(id+f*7.),1.4))*(1.12-f*.19);float sp=step(.8,h11(id*3.1+f));h+=sp*.13*ss(.10,.0,abs(g-.5));float w=step(.05,g)*step(g,.95);if(y<h*w){vec2 q=vec2(g*floor(5.+h11(id)*4.),y*sc*9.);vec2 wi=floor(q),wf=fract(q);float r=h21(wi+id*13.+f*51.);float on=step(.52,r);float tw=step(.94,h21(wi+id+floor(T*1.)))*K*2.;float m=step(.22,wf.x)*step(wf.x,.78)*step(.28,wf.y)*step(wf.y,.74);vec3 k=mix(uP1,mix(uP3,vec3(1.),.35),h11(id*1.3+r));c=uP1*(.030+.02*f)+k*m*on*(.30+.24*f+tw)*(.55+.45*sin(r*90.+T*.2));c+=mix(uP2,vec3(1.),.4)*step(h-.012,y)*.55*step(.55,h11(id+4.));}}
  float ln=0.;for(int i=0;i<3;i++){float f=float(i);float yy=.035+.022*f;ln+=exp(-pow((y-yy)*260.,2.))*pow(vn(vec2(p.x*3.-T*(1.3+f*.7)*(mod(f,2.)<1.?1.:-1.),f*7.)),4.)*3.5;}c+=mix(uP3,vec3(1.),.4)*ln;return c;}` },
  { id: 'pop', name: 'Tim & sao', g: /* glsl */`
float heart(vec2 p){p.x=abs(p.x);p.y+=.25;if(p.y+p.x>1.)return sqrt(dot(p-vec2(.25,.75),p-vec2(.25,.75)))-.35355;return sqrt(min(dot(p-vec2(0.,1.),p-vec2(0.,1.)),dot(p-.5*max(p.x+p.y,0.),p-.5*max(p.x+p.y,0.))))*sign(p.x-p.y);}
float star5(vec2 p,float r){const vec2 k1=vec2(.809016994,-.587785252),k2=vec2(-k1.x,k1.y);p.x=abs(p.x);p-=2.*max(dot(k1,p),0.)*k1;p-=2.*max(dot(k2,p),0.)*k2;p.x=abs(p.x);p.y-=r;vec2 ba=.45*vec2(-k1.y,k1.x)-vec2(0.,1.);float h=clamp(dot(p,ba)/dot(ba,ba),0.,r);return length(p-ba*h)*sign(p.y*ba.x-p.x*ba.y);}
vec3 visual(vec2 p,vec2 uv){vec2 q=p*rot(.12);vec2 d=q*30.;d*=rot(.785);float g=length(fract(d)-.5);float sh=.16+.34*(uv.y*.6+.4*sin(p.x*1.5+T*.3)*.5+.2);vec3 c=mix(uP1*.80,uP2*.95,ss(sh,sh-.06,g));
  vec2 r=q*2.6;float row=floor(r.y);r.x+=T*.22*(mod(row,2.)<1.?1.:-1.)+row*.5;vec2 id=vec2(floor(r.x),row),f=fract(r)-.5;float h=h21(id);float bo=1.+.20*K*(mod(id.x+id.y,2.)<1.?1.:-.5);f*=rot(.18*sin(T*.8+h*9.));f/=bo;float D=mod(id.x+id.y,2.)<1.?heart(f*2.5+vec2(0.,.28))/2.5:star5(f,.34);
  vec3 k=mod(id.x+row*2.,3.)<1.?vec3(1.):uP3;c=mix(c,vec3(.04,.02,.08),ss(.045,.03,D));c=mix(c,k,ss(.008,-.008,D));float hl=ss(.05,.03,length(f-vec2(-.1,.12)));c=mix(c,vec3(1.),hl*step(D,-.02)*.9);return c*.92;}` },
  { id: 'glitch', name: 'Nhiễu số', g: /* glsl */`
vec3 visual(vec2 p,vec2 uv){float t=floor(T*4.);float row=floor(uv.y*26.);float j=step(.80-.25*K,h21(vec2(row,t)));p.x+=(h21(vec2(row,t+3.))-.5)*j*1.1;vec3 c=vec3(0.);vec2 q=p*vec2(17.,17.);vec2 i=floor(q);float sp=1.+3.*h11(i.x);float y=floor(q.y+T*sp);float h=h21(vec2(i.x,y));float tr=fract(h11(i.x*7.)+(q.y+T*sp)/22.);
  float ch=step(.42,h21(floor(fract(vec2(q.x,q.y+T*sp))*vec2(4.,5.))+vec2(i.x,y)*9.+floor(T*2.*h)));c+=mix(uP1,uP2,h11(i.x+2.))*ch*pow(tr,3.)*.95;c+=vec3(1.)*ch*ss(.96,1.,tr);
  vec2 b=floor(p*vec2(3.,9.)+vec2(t*.37,0.));float bk=step(.90,h21(b+t));c=mix(c,mod(b.x,2.)<1.?uP2:uP3,bk*(.5+.5*K));float ln=step(.985,h21(vec2(floor(uv.y*90.),t)));c+=vec3(1.)*ln*.8;c*=.86+.14*step(.5,fract(uv.y*120.));return c*(.85+.5*K);}` },
  { id: 'ink', name: 'Mực tàu', g: /* glsl */`
vec3 visual(vec2 p,vec2 uv){float t=T*.035;vec2 q=p*rot(-.22);vec2 w=vec2(fbm3(q*.9+t),fbm3(q*.9+8.-t));q+=(w-.5)*vec2(.5,1.15);float a=vn(vec2(q.x*1.3-t*4.,q.y*17.)),b=vn(vec2(q.x*2.4-t*7.+9.,q.y*48.)),d=vn(vec2(q.x*4.-t*9.,q.y*130.+4.));float big=fbm3(vec2(q.x*.8-t*2.,q.y*2.7+3.));
  float ink=ss(.44,.60,big*.72+a*.26+b*.12)*ss(.18,.42,b*.6+d*.5+big*.35);vec3 pa=vec3(.86,.87,.90)*(.94+.06*vn(p*90.));vec3 c=mix(pa,vec3(.012,.014,.022),ink);c=mix(c,uP1,ss(.62,.70,vn(vec2(q.x*1.1+4.-t*3.,q.y*9.+30.))*.8+b*.2)*.88);c=mix(c,vec3(1.),ss(.80,.88,b)*ink*.55);
  vec2 g=p*20.;vec2 h=h22(floor(g));c=mix(c,vec3(.02),ss(.16*h.x,.0,length(fract(g)-.5+(h-.5)*.6))*step(.80,h.y));return c*(.62+.22*K);}` },
  { id: 'solid', name: 'Màu tràn', g: /* glsl */`
vec3 visual(vec2 p,vec2 uv){float b=floor(T*.25),k=ss(0.,.5,fract(T*.25));vec3 a=mod(b,2.)<1.?uP1:uP2,d=mod(b,2.)<1.?uP2:uP1;float e=ss(-.25,.25,(p.y+.5)-(1.-k)*1.5+.25);vec3 c=mix(a,d,1.-e);c=mix(a,c,ss(.0,.01,k));c*=.62+.38*uv.y+.10*vn(p*2.+T*.1);return c*(.72+.42*K);}` },
];
export const VIS = Object.fromEntries(VISUALS.map((v) => [v.id, v]));
