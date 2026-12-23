// 把捏好的人画出来：校服花纹、脸上的五官、号码、描边、影子
import * as THREE from 'three';
import { U, GLSL } from './shade.js'; import { build, HEAD } from './body.js'; import { NB, Pose } from './rig.js';
const C = (h) => new THREE.Color().setHex(h, THREE.LinearSRGBColorSpace);
export const SKIN = [0xffd9bd, 0xf8c9a4, 0xecb48c, 0xdb9d74], HAIR = [0x2b2430, 0x3a2b2c, 0x231f2b, 0x4a342c];
// 三班蓝白校服，五班红白校服；守门员另穿一身
export const KIT = { a: [0x2f6fd6, 0xf7f7f2, 0xffc83a, 0x24519f, 0xf7f7f2], b: [0xe0483a, 0xf9f4ec, 0x2a2a3a, 0xa92f2c, 0xf9f4ec], ga: [0xffc21f, 0x2c2c3a, 0xffffff, 0x2f3346, 0xffc21f], gb: [0x39b56a, 0xf5f5ee, 0xffffff, 0x2f3346, 0x39b56a], t: [0xe9edf0, 0xe9edf0, 0x7e2b2b, 0x3d4353, 0x3d4353] };

// 号码用的字：0-9 画在一张小图上
let numTex; export function numbers() { if (numTex) return numTex; const c = document.createElement('canvas'); c.width = 640; c.height = 80; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 640, 80); g.fillStyle = '#fff'; g.font = '900 78px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 10; i++) g.fillText(String(i), i * 64 + 32, 43, 58); numTex = new THREE.CanvasTexture(c); numTex.anisotropy = 4; return numTex; }

export const VS = /* glsl */`
attribute float part, ao; attribute vec4 si, sw; uniform mat4 B[${NB}]; varying vec3 vP,vN,vW; varying float vA; flat varying float vQ;
mat4 bone(){ return B[int(si.x)]*sw.x+B[int(si.y)]*sw.y+B[int(si.z)]*sw.z+B[int(si.w)]*sw.w; }`;
const FACE = /* glsl */`
float ov(vec2 p,vec2 r){ float k=length(p/r); return (k-1.)*min(r.x,r.y); }
float ln(vec2 p,vec2 a,vec2 b,float r){ vec2 q=p-a,d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r; }
vec3 face(vec3 c,vec3 p){
  if(p.z<.02) return c; float w=max(fwidth(p.x),fwidth(p.y))*.9+.0004, s=sign(p.x), ax=abs(p.x);
  #define M(d) (1.-smoothstep(-w,w,d))
  c=mix(c,c*vec3(1.05,.74,.70),.62*smoothstep(1.,.0,length((vec2(ax,p.y)-vec2(.098,-.077))/vec2(.036,.024))));
  float bl=uFace.w, hap=smoothstep(.45,.75,uFace.z); vec2 e=vec2(ax-.066,p.y+.034)/1.22; w/=1.22; vec3 dk=vec3(.16,.10,.13);
  float oy=.036*(1.-.9*bl)*(1.-.25*uFace.y*step(uFace.y,0.)*-1.*.5);
  if(hap<.5){ float ey=ov(e,vec2(.031,max(.004,oy))); vec3 k=vec3(.99,.985,.97); vec2 g=vec2(s*uEye.x*.017,uEye.y*.016); float ir=ov(e-g-vec2(-.002,-.001),vec2(.0205,.0275)); k=mix(k,mix(vec3(.30,.17,.13),dk*.6,smoothstep(-.004,.014,e.y-g.y)),M(ir)); k=mix(k,dk*.35,M(ov(e-g-vec2(-.002,.0),vec2(.0105,.015)))); vec2 hl=vec2(p.x-s*.066,p.y+.034)/1.22-vec2(uEye.x*.017,uEye.y*.016); k=mix(k,vec3(1.),M(ov(hl-vec2(-.007,.011),vec2(.0068,.0085)))); k=mix(k,vec3(.85,.9,1.),M(ov(hl-vec2(.007,-.011),vec2(.0035,.004)))*.8); k*=mix(vec3(.74,.76,.88),vec3(1.),smoothstep(.0,-.016,e.y-oy*.62)); c=mix(c,k,M(ey)); float lid=max(ov(e-vec2(.001,.002),vec2(.0355,max(.007,oy+.0045))),-ov(e+vec2(0.,.0045),vec2(.0315,max(.002,oy)))); c=mix(c,dk,M(max(lid,-(e.y+oy*.05)-.0))); c=mix(c,dk,M(ln(e,vec2(.027,oy*.42),vec2(.038,oy*.62),.0028))); }
  else { float y=e.y+.004-.022*(1.-pow(e.x/.031,2.)); c=mix(c,dk,M(max(abs(y)-.0042,abs(e.x)-.031))); }
  w*=1.22; float br=uFace.y; vec2 b0=vec2(.036,.046+min(br,0.)*-.0+br*.010-max(-br,0.)*.004), b1=vec2(.094,.047-br*.012+max(br,0.)*.010); c=mix(c,uHairC*.75,M(ln(vec2(ax,p.y),b0,b1,.0056-(ax-.034)*.035)));
  if(uGls>.5){ float r=abs(ov(vec2(ax-.066,p.y+.032),vec2(.046,.040)))-.0036; r=min(r,ln(vec2(ax,p.y),vec2(.0,-.026),vec2(.022,-.026),.003)); r=min(r,max(abs(p.y+.028)-.0036,.110-ax)); c=mix(c,c*.93+vec3(.07,.08,.1),M(ov(vec2(ax-.066,p.y+.032),vec2(.046,.040)))*.5); c=mix(c,vec3(.13,.12,.17),M(r)); }
  float op=uFace.x; vec2 m=vec2(p.x,p.y+.112); if(op>.12){ float h=.008+.026*op, wd=.024+.016*op; float top=m.y-.006-.22*m.x*m.x/.03; float d=max(ov(m+vec2(0.,h*.12),vec2(wd,h)),top); vec3 k=vec3(.50,.13,.16); k=mix(k,vec3(.93,.45,.43),M(ov(m+vec2(0.,h*1.0),vec2(wd*.7,h*.62)))); k=mix(k,vec3(1.,.99,.96),M(max(-top-.0085*min(1.,op*1.6)-.001,-1.))); c=mix(c,k,M(d)); c=mix(c,dk*1.3,M(abs(d)-.0018)); }
  else { float y=m.y-8.*m.x*m.x*(1.-max(0.,br)*1.5)+.004; c=mix(c,vec3(.46,.2,.2),M(max(abs(y)-.0031,abs(m.x)-.032))); }
  return c;
}`;
export const FS = /* glsl */`
uniform vec3 pal[11]; uniform vec4 uFace; uniform vec2 uEye; uniform vec3 uHairC; uniform float uGls,uStyle,uNum,uHot; uniform sampler2D uNumT; varying vec3 vP,vN,vW; varying float vA; flat varying float vQ;
${GLSL}${FACE}
float st(float d){ float w=fwidth(d)*.7+1e-5; return smoothstep(-w,w,d); }
void main(){
  float dc=length(vW-uCam); if(dc<4.2&&fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))>smoothstep(2.4,4.2,dc)) discard; // 贴到镜头跟前的人化开，不挡画面
  int q=int(vQ+.5); vec3 c=pal[0],n=normalize(vN),p=vP; float gl=0.; if(q==7||q==1) p=vec3(p.x,p.y-${(HEAD.c + HEAD.d).toFixed(4)},p.z)/${HEAD.k.toFixed(3)}+vec3(0.,${HEAD.c.toFixed(4)},0.);
  if(q==7) c=face(pal[0],p-vec3(0.,1.265,0.));
  else if(q==1){ c=pal[1]; gl=1.; }
  else if(q==2){ // 上衣
    float ax=abs(p.x);
    if(uStyle<.5){ float y=p.y-.865-ax*.35; c=mix(pal[3],pal[2],st(y)); c=mix(c,pal[4],st(y+.016)*(1.-st(y))); c=mix(c,pal[2],1.-st(p.y-.598)); if(p.z>0.){ c=mix(c,c*.72,(1.-st(ax-.0035))); } }
    else if(uStyle<1.5){ c=pal[3]; c=mix(c,pal[2],st(p.y-.985)); if(p.z>0.) c=mix(c,pal[2],(1.-st(abs(p.y-.845)-.016))); }
    else if(uStyle<2.5){ c=pal[2]; c=mix(c,pal[3],st(ax*.8+p.y-1.0)); if(p.z>0.) c=mix(c,pal[3],1.-st(abs(p.y-.80-ax*.25)-.012)); }
    else { c=pal[2]; if(p.z>0.){ c=mix(c,c*.86,1.-st(ax-.004)); c=mix(c,pal[4],1.-st(max(ax-.012-(.95-p.y)*.055,max(p.y-.965,.70-p.y)))); } }
    if(p.z<0.&&uNum>=0.&&uStyle<2.5){ vec2 u=vec2(-p.x/.13+.5,(p.y-.735)/.155); if(uStyle<.5) u.y=(p.y-.70)/.14; if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){ float d=texture2D(uNumT,vec2((uNum+u.x)/10.,u.y)).r; c=mix(c,uStyle>1.5?pal[4]:pal[2],smoothstep(.35,.65,d)); } }
  }
  else if(q==3){ // 袖子：沿手臂量，外侧两道杠
    float s=sign(p.x), t=(abs(p.x)-.135)*${Math.sin(.72).toFixed(4)}-(p.y-.95)*${Math.cos(.72).toFixed(4)}, o=(abs(p.x)-.135)*${Math.cos(.72).toFixed(4)}+(p.y-.95)*${Math.sin(.72).toFixed(4)}; c=pal[2];
    if(p.y>.985&&abs(p.x)<.09){ c=uStyle>1.5&&uStyle<2.5?pal[3]:pal[2]; }
    else if(uStyle<.5){ if(o>0.) c=mix(c,pal[3],1.-st(abs(abs(p.z)-.0135)-.0062)); c=mix(c,pal[3],st(t-.318)*step(.25,t)); }
    else if(uStyle<1.5) c=mix(pal[3],pal[2],st(t-.095)); else if(uStyle<2.5) c=mix(pal[2],pal[3],st(t-.30)); }
  else if(q==4){ c=pal[5]; float ax=abs(p.x); if(ax>.08) c=mix(c,pal[6],1.-st(abs(p.z+.002)-.0125)); }
  else if(q==5){ c=mix(pal[8],pal[7],st(p.y-.024)); if(p.z>.012&&p.z<.07&&p.y>.055) c=mix(c,pal[8],step(.5,fract(p.z*62.))*.9); if(p.y<.0245&&p.y>.012) c*=.93; }
  else if(q==6){ c=vec3(.97,.97,.95); c=mix(c,pal[2],1.-st(abs(p.y-.165)-.006)); }
  else if(q==8) c=pal[10]; else if(q==9) c=pal[9];
  float nl=dot(n,uSun), sh=shade(vW,n), k=smoothstep(-.03,.10,nl)*sh; vec3 v=normalize(uCam-vW); float fr=1.-max(0.,dot(n,v));
  if(q==7||q==0){ k=mix(k,smoothstep(-.25,.12,nl)*sh,.35); }
  vec3 o=cel(c,k,vA); o*=.93+.10*smoothstep(-.6,.9,n.y);
  if(q==7||q==0) o=mix(o,o*vec3(1.06,.90,.86),(1.-k)*.5);
  if(gl>0.){ float b=smoothstep(.10,.0,abs(p.y-1.375-.022*sin(p.x*70.)-.012*sin(p.x*173.))-.006)*smoothstep(-.1,.4,nl); o+=vec3(.20,.21,.29)*b*(.35+.65*sh); }
  o+=c*vec3(1.,.93,.78)*pow(fr,4.)*.34*smoothstep(-.15,.5,nl+.25)*mix(.35,1.,sh);
  o=mix(o,vec3(1.,.97,.8),uHot*(.25+.5*fr)); gl_FragColor=vec4(haze(o,vW),1.);
}`;
export const OVS = `${VS} uniform vec3 pal[11]; uniform float uPx,uW; varying vec3 vC; varying float vD; void main(){ mat4 m=bone(); vec4 w=m*vec4(position,1.); vec3 n=normalize(mat3(m)*normal); vec4 v=viewMatrix*w; float d=-v.z; vD=d; float k=clamp(d*uPx*uW,.0022,.02)*(part==7.?.72:1.); w.xyz+=n*k; int q=int(part+.5); vec3 c=q==0||q==7||q==10?vec3(.42,.20,.19):q==1?vec3(.10,.08,.13):q==2||q==3?pal[2]*.30:q==4?pal[5]*.34:vec3(.17,.12,.17); vC=c; gl_Position=projectionMatrix*viewMatrix*w; gl_Position.z+=.00012*gl_Position.w; }`;

const cache = {}; export function geom(o, cell) { const k = JSON.stringify([o.hair, o.top, o.legs, o.fat, o.glove, o.roll, o.tied, o.adult, cell]); if (cache[k]) return cache[k]; const m = build(o, cell), g = new THREE.BufferGeometry(), A = (n, a, s, T = Float32Array, nm) => g.setAttribute(n, new THREE.BufferAttribute(new T(a), s, nm)); A('position', m.p, 3); A('normal', m.n, 3); A('part', m.q, 1); A('ao', m.a, 1); A('si', m.i, 4, Uint8Array); A('sw', m.w, 4); g.setIndex(m.f); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1e4); return cache[k] = g; }
export const palette = (o) => { const k = KIT[o.kit]; return [C(SKIN[o.skin ?? 1]), C(HAIR[o.hc ?? 0]), C(k[0]), C(k[1]), C(k[2]), C(k[3]), C(k[4]), C(o.shoe ?? 0xf2f2f0), C(0xfafaf6), C(o.ext ?? k[0]), C(0xf4f4f0)]; };

export class Kid {
  constructor(o, cell = .018) {
    this.o = o; this.sc = o.sc || 1; this.pose = new Pose({ seed: o.seed || 0, tilt: o.tilt || 0 }); const g = geom(o, cell), pal = palette(o), B = Array.from({ length: NB }, () => new THREE.Matrix4()); this.B = B; this.bl = 0; this.nb = 1 + (o.seed || 0);
    const u = this.u = { ...U, B: { value: B }, pal: { value: pal }, uFace: { value: new THREE.Vector4() }, uEye: { value: new THREE.Vector2() }, uHairC: { value: pal[1] }, uGls: { value: o.glasses ? 1 : 0 }, uStyle: { value: o.adult ? 3 : o.glove ? 2 : o.top === 'tee' ? 1 : 0 }, uNum: { value: o.num ?? -1 }, uNumT: { value: numbers() }, uHot: { value: 0 }, uW: { value: 1.5 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: `${VS} void main(){ mat4 m=bone(); vec4 w=m*vec4(position,1.); vP=position; vN=normalize(mat3(m)*normal); vW=w.xyz; vA=ao; vQ=part; gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: FS })); this.line = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: OVS, fragmentShader: 'varying vec3 vC; varying float vD; void main(){ if(vD<4.2&&fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))>smoothstep(2.4,4.2,vD)) discard; gl_FragColor=vec4(vC,1.); }', side: THREE.BackSide })); this.cast = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { B: u.B }, vertexShader: `${VS} void main(){ gl_Position=projectionMatrix*viewMatrix*(bone()*vec4(position,1.)); }`, fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }', side: THREE.BackSide, colorWrite: false }));
    for (const m of [this.mesh, this.line, this.cast]) m.frustumCulled = false;
  }
  add(scene, shadow) { scene.add(this.mesh, this.line); shadow.add(this.cast); return this; }
  show(v) { this.mesh.visible = this.line.visible = this.cast.visible = v; }
  // q 见 Pose.step；x,y,z 是脚底位置；look 是世界里的点
  update(q, x, y, z, look, t, dt) {
    const c = Math.cos(q.yaw), s = Math.sin(q.yaw), k = 1 / this.sc; let l = null; if (look) { const dx = (look[0] - x) * k, dz = (look[2] - z) * k; l = [dx * c - dz * s, (look[1] - y) * k, dx * s + dz * c]; } const P = this.pose.step({ ...q, vx: q.vx * k, vz: q.vz * k }, l, t, dt), m = P.write(x, y, z, q.yaw, this.sc); for (let i = 0; i < NB; i++) this.B[i].fromArray(m, i * 16); this.x = x; this.y = y; this.z = z; this.yaw = q.yaw;
    this.nb -= dt; if (this.nb < 0) { this.bl = 1; this.nb = 1.4 + ((this.o.seed || 0) * 1.7 + t * 3.1) % 2.8; } this.bl = Math.max(0, this.bl - dt * 7); this.u.uFace.value.set(P.ex[0], P.ex[1], P.ex[2], Math.sin(Math.min(1, this.bl) * Math.PI)); this.u.uEye.value.set(P.eye[0] / .6, P.eye[1] / .4);
  }
  at(b, v) { return this.pose.at(b, v, this.x, this.y, this.z, this.yaw, this.sc); }
}
// 八个球员：三班在前，五班在后；每班第一个守门
export const SQUAD = [
  { kit: 'ga', hair: 'buzz', top: 'coat', legs: 'long', glove: 1, fat: 1, skin: 1, num: 1, sc: 1.0, seed: 1 },
  { kit: 'a', hair: 'bowl', top: 'coat', legs: 'long', fat: .2, skin: 0, glasses: 1, num: 5, sc: .97, seed: 2 },
  { kit: 'a', hair: 'pony', top: 'tee', legs: 'long', tied: 1, skin: 0, hc: 1, num: 7, sc: 1.0, seed: 3, shoe: 0xffd23e },
  { kit: 'a', hair: 'spike', top: 'coat', legs: 'short', roll: 1, skin: 1, num: 9, sc: 1.03, seed: 4, shoe: 0xff7a2e },
  { kit: 'gb', hair: 'side', top: 'coat', legs: 'long', glove: 1, skin: 0, num: 1, sc: 1.1, seed: 5 },
  { kit: 'b', hair: 'curly', top: 'coat', legs: 'long', fat: .5, skin: 2, hc: 1, num: 4, sc: 1.02, seed: 6 },
  { kit: 'b', hair: 'bob', top: 'coat', legs: 'short', roll: 1, skin: 0, hc: 3, num: 8, sc: .98, seed: 7, shoe: 0x46c3e8 },
  { kit: 'b', hair: 'messy', top: 'tee', legs: 'short', tied: 1, skin: 3, num: 6, sc: 1.04, seed: 8, shoe: 0x2c2c38 },
];
export const TEACHER = { kit: 't', hair: 'bald', top: 'coat', legs: 'long', fat: 1, skin: 1, adult: 1, glasses: 1, sc: 1.3, seed: 9, shoe: 0x2a2630 };
