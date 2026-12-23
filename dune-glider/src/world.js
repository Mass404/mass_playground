// 沙漠：显卡算好一整张高度图，画面和碰撞用同一份数据
import * as THREE from 'three';
import { L, U, GL, FRAG, mk, full, pass } from './ink.js';

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// 噪声贴图：256 格一循环，每格一个随机数，平滑在着色器里做
export function noiseTex() {
  const n = 256, R = rng(4), d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { d[i * 4] = 255 * R(); d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

const HGT = /* glsl */`precision highp float; varying vec2 vUv; out vec4 o; uniform vec4 uFlat[24];
float h(vec2 p,float s){vec3 q=fract(vec3(p.xyx)*.1031+s*.137);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 u,vec2 f,float s){vec2 p=u*f,i=floor(p),k=p-i;k=k*k*k*(k*(k*6.-15.)+10.);vec2 a=mod(i,f),b=mod(i+1.,f);return mix(mix(h(a,s),h(vec2(b.x,a.y),s),k.x),mix(h(vec2(a.x,b.y),s),h(b,s),k.x),k.y)*2.-1.;}
#define sm smoothstep
// 沙丘：迎风面缓缓上去，到顶一刀切下来
float dune(float p){float f=fract(p);const float c=.7;float u=f<c?pow(sin(f/c*1.5708),1.6):1.-sm(0.,1.,pow((f-c)/(1.-c),.75));return u;}
void main(){vec2 u=vUv;
 float big=n(u,vec2(5.),1.)*22.+n(u,vec2(11.),2.)*9.;
 float w1=n(u,vec2(9.),3.)*1.15+n(u,vec2(21.),4.)*.5,w2=n(u,vec2(17.),5.)*.9+n(u,vec2(43.),6.)*.35;
 float m=sm(.0,.6,n(u,vec2(7.),7.)+.25*n(u,vec2(19.),8.)),m2=sm(.1,.7,n(u,vec2(23.),9.))*m;
 float d=dune(u.x*19.+u.y*8.+w1)*m*(16.+17.*sm(-.5,.6,n(u,vec2(13.),10.)));
 d+=dune(u.x*61.-u.y*22.+w2*1.6)*m2*(1.2+2.6*m); d+=n(u,vec2(120.),11.)*.25;
 float H=big+d; float fl=1.; for(int i=0;i<24;i++){vec4 f=uFlat[i]; if(f.w<=0.) continue; vec2 q=abs(u*${L}.-f.xy); q=min(q,${L}.-q); float r=length(q)/f.w+n(u,vec2(47.),12.)*.3; float k=1.-sm(.15,1.7,r); H=mix(H,f.z+d*.12,k);} // 遗迹脚下压平
 o=vec4(H,0.,0.,1.);}`;
const NRM = /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D t; out vec4 o; float H(vec2 d){return textureLod(t,vUv+d/2048.,0.).r;}
void main(){float h=H(vec2(0)),k=${L}./2048.; vec2 g=vec2(H(vec2(1,0))-H(vec2(-1,0)),H(vec2(0,1))-H(vec2(0,-1)))/(2.*k); vec3 n=normalize(vec3(-g.x,1.,-g.y)); float cv=(H(vec2(1,0))+H(vec2(-1,0))+H(vec2(0,1))+H(vec2(0,-1))-4.*h)/k; o=vec4(h,n.x,n.z,cv);}`;

const N = 2048;
export class World {
  constructor(r, flats, mini) {
    U.tN.value = noiseTex();
    const full32 = !!r.getContext().getExtension('EXT_color_buffer_float'), opt = { type: full32 ? THREE.FloatType : THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping };
    const a = new THREE.WebGLRenderTarget(N, N, opt), b = new THREE.WebGLRenderTarget(N, N, { ...opt, type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true }); b.texture.anisotropy = 4;
    const F = [...Array(24)].map((_, i) => flats[i] ? new THREE.Vector4(...flats[i]) : new THREE.Vector4());
    pass(r, full(HGT, { uFlat: { value: F } }), a); pass(r, full(NRM, { t: { value: a.texture } }), b);
    this.h = new Float32Array(N * N); const S = 256, q = new (full32 ? Float32Array : Uint16Array)(N * S * 4); for (let y = 0; y < N; y += S) { r.readRenderTargetPixels(a, 0, y, N, S, q); for (let i = 0; i < N * S; i++) this.h[y * N + i] = full32 ? q[i * 4] : THREE.DataUtils.fromHalfFloat(q[i * 4]); }
    a.dispose(); U.tH.value = b.texture; this.mesh = this.grid(mini ? 64 : 96);
  }
  at(x, z) { const u = x / L * N - .5, v = z / L * N - .5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, m = N - 1, h = this.h, p = (j & m) * N, q = ((j + 1) & m) * N, i0 = i & m, i1 = (i + 1) & m; return (h[p + i0] * (1 - a) + h[p + i1] * a) * (1 - b) + (h[q + i0] * (1 - a) + h[q + i1] * a) * b; }
  normal(x, z, o) { const e = 5; return o.set(this.at(x - e, z) - this.at(x + e, z), 2 * e, this.at(x, z - e) - this.at(x, z + e)).normalize(); }
  // 一圈圈网格跟着镜头走，越远越稀
  grid(G) {
    const lv = G < 96 ? 7 : 6, p = [], id = [];
    for (let l = 0; l < lv; l++) { const b = p.length / 3, H = G / 4 - 2; for (let j = -G / 2; j <= G / 2; j++) for (let i = -G / 2; i <= G / 2; i++) p.push(i, l, j); const w = G + 1; for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const x = i - G / 2, z = j - G / 2; if (l && x >= -H && x + 1 <= H && z >= -H && z + 1 <= H) continue; const a = b + j * w + i; id.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id);
    const vert = `${GL} varying vec3 vP; void main(){ float s=4.*exp2(position.y); vec2 i=position.xz,c=floor(uCam.xz/(2.*s)+.5)*2.*s,q=c+i*s; vec2 d=abs(q-uCam.xz)/(${G / 2}.*s); float m=sm(.72,.92,max(d.x,d.y)); q-=mod(i,2.)*s*m; float h=textureLod(tH,q/L,max(position.y-1.+m,0.)).r; vP=vec3(q.x,h,q.y); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
    const frag = `${FRAG}
void main(){
  vec4 t=texture(tH,vP.xz/L); vec3 n=normalize(vec3(t.y,sqrt(max(0.,1.-t.y*t.y-t.z*t.z)),t.z)); float ds=distance(vP,uCam);
  float d=dot(n,uSun)/max(uSun.y,.2); float s=shade(vP,n)*step(.42,d+(nx(vP.xz*.05)-.5)*.06*exp(-ds/400.));
  // 一整片颜色，只有很慢的浓淡变化；背光坡和影子是另一种颜色
  float slow=nz(vP.xz*.0035+7.); vec3 c=mix(uSand[0],uSand[1],clamp(sm(150.,2200.,ds)*.8+(slow-.5)*.5,0.,1.)); c=mix(c,uSalt,sm(.62,.9,slow)*.45); c=mix(c,mix(uSand[0],uSand[2],.28),sm(.86,.6,d)*.8); c=mix(uSand[2],c,s);
  float k=0.; vec3 V=(vP-uCam)/ds; vec2 fw=normalize(V.xz+1e-5),rt=vec2(-fw.y,fw.x); float el=clamp(dot(-V,n)*1.5,.06,1.);
  // 一地的小石子：每隔一段距离换大一号的格子，所以能一直铺到地平线
  float wp=ds*uPx,lod=log2(max(wp*30./2.2,1.)),k0=floor(lod),fr=lod-k0; float area=sm(.34,.66,nz(vP.xz*.011+21.))*.75+.25;
  for(int j=0;j<2;j++){ float cs=2.2*exp2(k0+float(j)); vec2 g=vP.xz/cs,ci=floor(g),cf=fract(g)-.5; float h=h21(ci+(k0+float(j))*17.); float on=step(1.-.42*area,h)*(j==0?1.-sm(.35,.95,fr):sm(.0,.6,fr));
    vec2 of=(vec2(h11(h*91.+1.),h11(h*47.+2.))-.5)*.5,q=(cf-of)*cs; float hh=h11(h*313.); float rr=cs*(.022+.085*hh*hh*hh); vec2 e=vec2(dot(q,rt),dot(q,fw)*el*1.5); e.x*=.75+.5*h11(h*77.); float dd=length(e)+(nz(e/rr*1.3+h*60.)-.5)*rr*.5; float px=(dd-rr)/wp;
    if(rr>wp*1.6){ if(px<0.){ float sh=step(0.,dot(e,vec2(dot(uSun.xz,rt),dot(uSun.xz,fw)))+rr*.15); c=mix(c,mix(uSand[2],mix(uSalt,uRock[0],.25*step(.7,h11(h*19.))),sh*s+.25*(1.-s)),on); } k=max(k,(1.-sm(.4,1.3,abs(px)))*on*.85); } else k=max(k,(1.-sm(rr/wp*.5,rr/wp*.5+1.,dd/wp))*on*.6*sm(.25,.8,rr/wp)); }
  // 沙坡上零星几道顺坡的短线
  float id,w; vec2 wd=normalize(vec2(19.,8.)),cr=vec2(-wd.y,wd.x); float rx=dot(vP.xz,wd)*.7+vP.y*2.2+(nz(vP.xz*.012)-.5)*36.; float a=hatch(rx,4.,26.,.7,id,w); float br=nx(vec2(id*7.31,dot(vP.xz,cr)*.045/max(1.,w*2.))); k=max(k,a*sm(.68,.72,br)*sm(.985,.95,n.y)*.5);
  put(c,k,n,.01);
}`;
    const m = new THREE.Mesh(g, mk(vert, frag)); m.frustumCulled = false; return m;
  }
}
