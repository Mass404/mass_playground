// 画法：平涂两三个色阶，加上细线。所有材质都先写进两张图（颜色+笔触、法线+编号），再统一勾线。
import * as THREE from 'three';

export const L = 8192; // 世界每 8192 米重复一次，飞不出去

const V = (h) => { const c = new THREE.Color(h); return new THREE.Vector3(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255, c); };
// 一天里的几个时辰。sand/rock 依次是：亮面、半亮、背光
export const DAY = [
  { name: '清晨', sun: [.62, .5, .5], sky: [0x5fb7b8, 0xa9d9cb, 0xf4ecd0], sand: [0xf2c6b4, 0xf0d3bd, 0xb98a9c], rock: [0xe88a56, 0xcf6646, 0x7a3f55], salt: 0xf9dccb, ink: 0x2a1a2c, cloud: 0xfdf6e6, orb: 0xf7e6c8, fog: 0xecd9c6, star: 0 },
  { name: '正午', sun: [-.42, .66, .6], sky: [0x1b8fae, 0x5cc0c6, 0xd8eed4], sand: [0xf4d596, 0xf3deac, 0xb99272], rock: [0xcb5f3c, 0xa8443a, 0x5c2a44], salt: 0xfae7b8, ink: 0x2c1a1c, cloud: 0xffffff, orb: 0xe6f3e2, fog: 0xdfe0b8, star: 0 },
  { name: '午后', sun: [-.5, .55, .55], sky: [0x7fb3a0, 0xb9d2ab, 0xf4e8b6], sand: [0xecd7a4, 0xf0dfb4, 0xb0987c], rock: [0xdc7f52, 0xc05c43, 0x71405a], salt: 0xf7e9c2, ink: 0x2b1d28, cloud: 0xfbf7dc, orb: 0xfaf0c6, fog: 0xe9dfb4, star: 0 },
  { name: '黄昏', sun: [-.8, .38, -.22], sky: [0xb03a4e, 0xdb6a5a, 0xf6b783], sand: [0xf0ab86, 0xf4b88f, 0x9a4a5e], rock: [0xbd4a39, 0x92333c, 0x4a1a38], salt: 0xf2b391, ink: 0x250f22, cloud: 0xf3a27e, orb: 0xfbd9a2, fog: 0xe99c78, star: 0 },
  { name: '暮色', sun: [.55, .4, -.6], sky: [0x3a3568, 0x85598f, 0xeaa2a0], sand: [0xdc93a6, 0xe3a5ac, 0x6d4581], rock: [0xa8578a, 0x81407c, 0x3b2359], salt: 0xecb3b8, ink: 0x1a0e2c, cloud: 0xc986a4, orb: 0xfbdcc0, fog: 0xc98aa4, star: .4 },
  { name: '入夜', sun: [.55, .56, .6], sky: [0x0c2273, 0x1d4aa6, 0x5e93cf], sand: [0xa9a2dc, 0xa6b1e2, 0x4b4796], rock: [0x8fa3ea, 0x5f6cc4, 0x2a2c78], salt: 0xc4c0ea, ink: 0x0a0b30, cloud: 0x3f6fc0, orb: 0xfaf4da, fog: 0x7f9ad6, star: 1 },
  { name: '拂晓', sun: [.45, .42, .6], sky: [0x54506e, 0xa08a92, 0xeccfa8], sand: [0xd9b56a, 0xdfc184, 0x836450], rock: [0xc98d55, 0xa66a4c, 0x573650], salt: 0xe8cc8e, ink: 0x21172a, cloud: 0xd8b7a0, orb: 0xfaeccb, fog: 0xd3b692, star: .3 },
];
const flat = (d) => ({ sun: new THREE.Vector3(...d.sun).normalize(), sky: d.sky.map(V), sand: d.sand.map(V), rock: d.rock.map(V), salt: V(d.salt), ink: V(d.ink), cloud: V(d.cloud), orb: V(d.orb), fog: V(d.fog), star: d.star });
const DF = DAY.map(flat);

export const U = { uPx: { value: .001 },
  uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, tH: { value: null }, tN: { value: null },
  uSun: { value: new THREE.Vector3(0, 1, 0) }, uSky: { value: [0, 0, 0].map(() => new THREE.Vector3()) }, uSand: { value: [0, 0, 0].map(() => new THREE.Vector3()) }, uRock: { value: [0, 0, 0].map(() => new THREE.Vector3()) },
  uSalt: { value: new THREE.Vector3() }, uInk: { value: new THREE.Vector3() }, uCloud: { value: new THREE.Vector3() }, uOrb: { value: new THREE.Vector3() }, uFog: { value: new THREE.Vector3() }, uStar: { value: 0 },
  tS0: { value: null }, tS1: { value: null }, uSM0: { value: new THREE.Matrix4() }, uSM1: { value: new THREE.Matrix4() }, uSR: { value: new THREE.Vector4() },
};
export function setDay(t) { // t 可以是小数，两个时辰之间平滑过渡
  const n = DF.length, i = (Math.floor(t) % n + n) % n, a = DF[i], b = DF[(i + 1) % n]; let k = t - Math.floor(t); k = k * k * (3 - 2 * k);
  U.uSun.value.copy(a.sun).lerp(b.sun, k).normalize();
  for (const [u, p] of [[U.uSky, 'sky'], [U.uSand, 'sand'], [U.uRock, 'rock']]) for (let j = 0; j < 3; j++) u.value[j].copy(a[p][j]).lerp(b[p][j], k);
  for (const [u, p] of [[U.uSalt, 'salt'], [U.uInk, 'ink'], [U.uCloud, 'cloud'], [U.uOrb, 'orb'], [U.uFog, 'fog']]) u.value.copy(a[p]).lerp(b[p], k);
  U.uStar.value = a.star + (b.star - a.star) * k;
}

export const GL = /* glsl */`
precision highp float; precision highp int;
#define L ${L}.
#define sm smoothstep
uniform float uTime,uPx; uniform vec3 uCam,uSun; uniform sampler2D tH,tN;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 nc(vec2 p){vec2 i=floor(p),f=p-i;return (i+f*f*f*(f*(f*6.-15.)+10.)+.5)/256.;}
float nz(vec2 p){return textureLod(tN,nc(p),0.).r;}   // 平滑噪声，格子边长 1，0..1
`;

// 材质片元共用：影子、色阶、笔触
export const FRAG = /* glsl */`
${GL}
uniform vec3 uSand[3],uRock[3],uSalt; uniform sampler2D tS0,tS1; uniform mat4 uSM0,uSM1; uniform vec4 uSR;
layout(location=0) out vec4 g0; layout(location=1) out vec4 g1;
varying vec3 vP;
float nx(vec2 p){return textureGrad(tN,nc(p),dFdx(p)/256.,dFdy(p)/256.).r;}
float smap(sampler2D t,vec3 q,float bias,float n){ vec2 p=q.xy*n-.5,f=fract(p); ivec2 b=ivec2(floor(p)); vec4 d=vec4(texelFetch(t,b,0).r,texelFetch(t,b+ivec2(1,0),0).r,texelFetch(t,b+ivec2(0,1),0).r,texelFetch(t,b+ivec2(1,1),0).r); vec4 s=step(vec4(q.z-bias),d); return mix(mix(s.x,s.y,f.x),mix(s.z,s.w,f.x),f.y); }
float soft(sampler2D t,vec3 q,float b,float n){ vec2 e=vec2(.8,.35)/n; return (smap(t,q+vec3(e,0.),b,n)+smap(t,q+vec3(-e.y,e.x,0.),b,n)+smap(t,q-vec3(e,0.),b,n)+smap(t,q+vec3(e.y,-e.x,0.),b,n))*.25; }
// 影子：近处一张细的，远处一张粗的，边缘切得很硬
float shade(vec3 p,vec3 n){
  vec3 o=p+n*(.4+.9*(1.-clamp(dot(n,uSun)*2.,0.,1.))); vec4 a=uSM0*vec4(o,1.); vec3 q=a.xyz*.5+.5; float e=max(abs(a.x),abs(a.y)),r=1.;
  if(e<.98) r=soft(tS0,q,uSR.z,uSR.x);
  else { a=uSM1*vec4(p+n*2.5,1.); q=a.xyz*.5+.5; e=max(abs(a.x),abs(a.y)); if(e<.98) r=mix(soft(tS1,q,uSR.w,uSR.y),1.,sm(.8,.98,e)); }
  float w=max(fwidth(r),.12); return sm(.5-w,.5+w,r);
}
// 一排平行的细线：x 是横过线的坐标（米），b 是最密时的间距，px 是屏幕上至少隔几个像素；离得远自动变稀
float hatch(float x,float b,float px,float wd,out float id,out float w){
  w=max(fwidth(x),1e-4); float o=log2(max(w*px/b,1.)),k=floor(o),s=b*exp2(k); float c=x/s,i=floor(c+.5); id=i*s/b; float d=abs(c-i)*s/w;
  float a=1.-sm(wd*.5,wd*.5+.9,d); if(mod(i,2.)>.5) a*=1.-sm(.35,.95,o-k); return a;
}
void put(vec3 c,float ink,vec3 n,float id){ g0=vec4(c,ink); g1=vec4(n,id); }
`;
export const SHADOWF = 'precision highp float; out vec4 o; void main(){o=vec4(1.);}';

export function mk(vert, frag, o = {}) {
  const m = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: U, glslVersion: THREE.GLSL3, ...o });
  m.userData.shadow = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: SHADOWF, uniforms: U, glslVersion: THREE.GLSL3, side: THREE.DoubleSide, defines: { SHADOW: 1, ...(o.defines || {}) } });
  return m;
}

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; const qs = new THREE.Scene(); qs.add(quad); const qc = new THREE.Camera();
const QV = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
export const full = (frag, uniforms, o = {}) => new THREE.ShaderMaterial({ vertexShader: QV, fragmentShader: frag, uniforms, glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, ...o });
export function pass(r, m, dst) { quad.material = m; r.setRenderTarget(dst); r.render(qs, qc); }

// 勾线 + 天空 + 空气透视
const INK = /* glsl */`
${GL}
uniform sampler2D t0,t1,tD; uniform vec2 uRes; uniform mat4 uInvVP,uVP; uniform vec2 uNF; uniform float uLw;
uniform vec3 uSky[3],uInk,uCloud,uOrb,uFog,uSand[3],uRock[3]; uniform float uStar; uniform vec4 uBeam[7];
varying vec2 vUv; out vec4 o;
float lin(float d){return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}
float Z(vec2 u){return lin(textureLod(tD,u,0.).r);}
float fb(vec2 p){return nz(p)*.55+nz(p*2.1+7.)*.28+nz(p*4.3+3.)*.17;}
float ln(float v,float w){return 1.-sm(w*.35,w*.35+1.,abs(v)/max(fwidth(v),1e-5));}
vec3 sky(vec3 d,out float ink){
  ink=0.; float y=max(d.y,0.),az=atan(d.x,-d.z);
  vec3 c=mix(uSky[2],uSky[1],sm(.0,.2,y)); c=mix(c,uSky[0],sm(.14,.62,y));
  // 星
  if(uStar>.05){ vec3 a=d*70.; vec3 i=floor(a),f=fract(a)-.5; float h=h21(i.xy+i.z*17.3); float s=step(.9,h)*sm(.32*fract(h*57.),.0,length(f)); c=mix(c,vec3(1.,.97,.85),s*uStar*sm(.06,.3,y)); }
  // 一轮素净的月亮
  vec3 P=normalize(vec3(.34,.27,-1.)); float r=acos(clamp(dot(d,P),-1.,1.))/.105; if(r<1.03){ float e=1.-sm(.985,1.,r); c=mix(c,mix(uOrb,uSky[1],.12*step(.62,nz(vec2(d.x,d.y)*26.+5.))),e*.94); ink=max(ink,ln(r-1.,.9)*.7); }
  // 几道贴着地平线的长云
  vec2 rg=normalize(d.xz+1e-6); // 绕一圈取噪声，天空就没有接缝
  { vec2 sl=vec2(.6,.8)*d.y*44.; float m=nz(rg*1.9+sl+11.+uTime*.0015)*.72+nz(rg*5.3+sl*1.1+31.)*.22+nz(rg*19.+sl*1.6+3.)*.07-.735-.9*max(0.,d.y-.16); if(y>.035){ if(m>0.){ c=mix(c,uCloud,.92); ink=0.; } ink=max(ink,ln(m,.7)*.5); } }
  // 天边的远山，一层，很低，偶尔一根石柱
  { float b=nz(rg*9.),q=nz(rg*37.+8.),v=nz(rg*120.+4.); float hgt=.004+.026*sm(.45,.95,b)+.011*q*sm(.35,.7,b)+.003*v+.03*sm(.70,.93,nz(rg*23.+17.))*(.8+.4*v); float e=d.y-hgt; if(e<0.){ c=mix(uFog,mix(uRock[1],uSky[1],.62),.3); ink=0.; } ink=max(ink,ln(e,.6)*.32); }
  return c;
}
void main(){
  vec2 px=1./uRes; float asp=uRes.x/uRes.y; vec2 wob=(vec2(nz(vUv*vec2(asp,1.)*34.+floor(uTime*3.)*7.),nz(vUv*vec2(asp,1.)*34.+90.))-.5)*1.5*uLw; // 线条轻轻抖一点，像手画的
  vec2 u=vUv+wob*px; vec2 e=px*uLw;
  vec4 a=textureLod(t0,vUv,0.),n=textureLod(t1,u,0.); float z=Z(u),zc=Z(vUv); vec4 h=uInvVP*vec4(vUv*2.-1.,1.,1.); vec3 rd=normalize(h.xyz/h.w-uCam); vec4 hc=uInvVP*vec4(0.,0.,1.,1.); vec3 fw=normalize(hc.xyz/hc.w-uCam);
  bool bg=zc>uNF.y*.98; float ink=0.,dist=zc/max(dot(rd,fw),.05); vec3 c;
  if(bg) c=sky(rd,ink); else { c=a.rgb; ink=a.a; }
  // 轮廓：深度突变、法线突变、编号不同
  float ed=0.; vec4 nb[4]; float zb[4]; vec2 of[4]=vec2[4](vec2(1,0),vec2(-1,0),vec2(0,1),vec2(0,-1)); float mz=z; bool skip=n.w<-.5;
  for(int i=0;i<4;i++){ vec2 q=u+of[i]*e; nb[i]=textureLod(t1,q,0.); zb[i]=Z(q); mz=min(mz,zb[i]); if(nb[i].w<-.5) skip=true; }
  if(!skip){
    float iz=1./z; float dd=max(abs(1./zb[0]+1./zb[1]-2.*iz),abs(1./zb[2]+1./zb[3]-2.*iz))/max(iz,1./mz); ed=sm(.03,.09,dd);
    for(int i=0;i<4;i++){ bool far=zb[i]>uNF.y*.98||z>uNF.y*.98; if(abs(nb[i].w-n.w)>.002) ed=max(ed,far?1.:1.); else if(!far) ed=max(ed,sm(.25,.6,1.-dot(nb[i].xyz,n.xyz))*.85); }
  }
  if(n.w>1.9&&n.w<3.5&&!bg) ed*=.12; // 小飞机只勾外圈，翅膀侧着时才不会糊成一条黑线
  float ld=mz>uNF.y*.9?dist:mz; float fade=mix(.28,1.,exp(-ld/1500.));
  float fg=bg?0.:1.-exp(-pow(dist/2650.,1.7)); fg=bg?0.:max(fg,sm(3300.,3900.,dist)); vec3 fc=mix(uFog,uSky[2],sm(.0,.05,rd.y));
  c=mix(c,fc,fg);
  float k=bg&&ed<.01?ink*.8:max(ed*fade,ink*(bg?1.:exp(-dist/900.))); vec3 ic=mix(uInk,fc,min(.72,fg*.8)); c=mix(c,ic,clamp(k,0.,1.));
  // 灯塔的光：天地间一根直线
  for(int i=0;i<7;i++){ vec4 b=uBeam[i]; if(b.w<=0.) continue; vec4 p0=uVP*vec4(b.xyz,1.),p1=uVP*vec4(b.xyz+vec3(0.,60.,0.),1.); if(p0.w<1.) continue; vec2 s0=(p0.xy/p0.w*.5+.5)*uRes,s1=(p1.xy/max(p1.w,.1)*.5+.5)*uRes,g=normalize(s1-s0),f=vUv*uRes-s0; float al=dot(f,g),ac=abs(f.x*g.y-f.y*g.x); if(al<0.||dist<p0.w*.995&&!bg) continue; float lit=step(1.001,b.w),gw=clamp(b.w-1.,0.,1.); float wd=max(uLw*(lit>.5?1.:.6),(lit>.5?.5:.35)*uRes.y/p0.w); if(lit>.5&&gw<.999){ vec4 pe=uVP*vec4(b.xyz+vec3(0.,1.+500.*gw*gw,0.),1.); if(pe.w>1.){ float en=dot((pe.xy/pe.w*.5+.5)*uRes-s0,g); if(al>en) lit=0.; } wd*=.3+.7*gw; } float m=1.-sm(wd-.5,wd+.7,ac); float ds=lit>.5?1.:step(.45,fract(al/(9.*uLw)-uTime*.6)); vec3 bc=lit>.5?vec3(1.,.97,.8):uInk; c=mix(c,bc,m*ds*(lit>.5?.92:.7)*sm(5200.,3000.,p0.w)); if(lit>.5) c=mix(c,uInk,ln(ac-wd-1.,.5)*.35*sm(5200.,3000.,p0.w)); }
  float gr=h21(vUv*uRes+.5)-.5; c+=gr*.02; c*=1.+(nz(vUv*vec2(asp,1.)*7.+3.)-.5)*.035;
  o=vec4(c,1.);
}`;
const FXAA = /* glsl */`precision highp float; uniform sampler2D t; uniform vec2 px; varying vec2 vUv; out vec4 o; float Y(vec3 c){return dot(c,vec3(.299,.587,.114));} vec3 T(vec2 u){return textureLod(t,u,0.).rgb;}
void main(){vec3 m=T(vUv); float a=Y(T(vUv+vec2(-1.,-1.)*px)),b=Y(T(vUv+vec2(1.,-1.)*px)),c=Y(T(vUv+vec2(-1.,1.)*px)),d=Y(T(vUv+px)),e=Y(m);
 float lo=min(e,min(min(a,b),min(c,d))),hi=max(e,max(max(a,b),max(c,d))); vec2 v=vec2(-((a+b)-(c+d)),(a+c)-(b+d)); float k=1./(min(abs(v.x),abs(v.y))+max((a+b+c+d)*.03125,.0078)); v=clamp(v*k,-8.,8.)*px;
 vec3 A=.5*(T(vUv+v*(1./3.-.5))+T(vUv+v*(2./3.-.5))),B=A*.5+.25*(T(vUv-v*.5)+T(vUv+v*.5)); float l=Y(B); o=vec4(hi-lo<.04?m:(l<lo||l>hi)?A:B,1.);}`;

export class Ink {
  constructor(r) {
    this.r = r; const v = (x) => ({ value: x });
    this.u = { ...U, t0: v(null), t1: v(null), tD: v(null), uRes: v(new THREE.Vector2()), uInvVP: v(new THREE.Matrix4()), uVP: v(new THREE.Matrix4()), uNF: v(new THREE.Vector2()), uLw: v(1), uBeam: v([...Array(7)].map(() => new THREE.Vector4())) };
    this.ink = full(INK, this.u); this.aa = full(FXAA, { t: v(null), px: v(new THREE.Vector2()) });
  }
  resize(w, h) {
    this.g?.dispose(); this.g?.depthTexture?.dispose(); this.c?.dispose();
    const D = new THREE.DepthTexture(w, h, THREE.FloatType), o = { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter };
    this.g = new THREE.WebGLRenderTarget(w, h, { count: 2, depthTexture: D, ...o }); this.g.textures[1].type = THREE.HalfFloatType;
    this.c = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
    const u = this.u; u.t0.value = this.g.textures[0]; u.t1.value = this.g.textures[1]; u.tD.value = D; u.uRes.value.set(w, h); u.uLw.value = Math.max(.8, Math.min(w, h) / 1000); this.aa.uniforms.t.value = this.c.texture; this.aa.uniforms.px.value.set(1 / w, 1 / h);
  }
  finish(cam, dst) { const u = this.u; u.uNF.value.set(cam.near, cam.far); u.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); u.uInvVP.value.copy(u.uVP.value).invert(); pass(this.r, this.ink, this.c); pass(this.r, this.aa, dst); }
}

// 两张影子图
export class Shadows {
  constructor(n0, n1) { const mkT = (n) => { const d = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.magFilter = d.minFilter = THREE.NearestFilter; return new THREE.WebGLRenderTarget(n, n, { depthTexture: d, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter }); }; this.rt = [mkT(n0), mkT(n1)]; this.R = [260, 1900]; this.cam = [0, 1].map(() => new THREE.OrthographicCamera()); U.tS0.value = this.rt[0].depthTexture; U.tS1.value = this.rt[1].depthTexture; U.uSR.value.set(n0, n1, .0006, .0012); }
  render(r, scene, i, at, fwd, meshes) {
    const R = this.R[i], c = this.cam[i], n = this.rt[i].width, S = U.uSun.value, p = at.clone().addScaledVector(fwd, R * .72); c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = 5200;
    c.up.set(0, 1, 0); c.position.copy(S).multiplyScalar(2600); c.lookAt(0, 0, 0); c.updateMatrixWorld(); // 先定方向，再按像素对齐，免得影子边闪
    const x = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 0), y = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 1), t = R * 2 / n, a = Math.round(p.dot(x) / t) * t, b = Math.round(p.dot(y) / t) * t, d = p.dot(S);
    c.position.set(0, 0, 0).addScaledVector(x, a).addScaledVector(y, b).addScaledVector(S, d + 2600); c.updateMatrixWorld(); c.updateProjectionMatrix();
    (i ? U.uSM1 : U.uSM0).value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    for (const m of meshes) { m.userData.mat = m.material; m.material = m.material.userData.shadow; m.userData.vis = m.visible; if (m.userData.noShadow || (m.userData.only !== undefined && m.userData.only !== i)) m.visible = false; }
    r.setRenderTarget(this.rt[i]); r.clear(); r.render(scene, c);
    for (const m of meshes) { m.material = m.userData.mat; m.visible = m.userData.vis; }
  }
}
