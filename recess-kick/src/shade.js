// 全场共用的光：上午十点的太阳、两张影子图、卡通明暗、远处的雾
import * as THREE from 'three';
export const SUN = new THREE.Vector3(-.46, .74, .5).normalize();
export const U = { uSun: { value: SUN }, uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uMD: { value: new THREE.Matrix4() }, uMS: { value: new THREE.Matrix4() }, uSD: { value: null }, uSS: { value: null }, uPx: { value: .001 }, uSoft: { value: 1 }, uSpot: { value: new THREE.Vector4() }, uNz: { value: null } };
export const GLSL = /* glsl */`
uniform vec3 uSun, uCam; uniform float uT, uSoft; uniform vec4 uSpot; uniform sampler2D uNz; uniform mat4 uMD, uMS; uniform highp sampler2DShadow uSD, uSS;
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+17.1; a*=.5; } return s; }
float tap(highp sampler2DShadow m, vec3 q, float r){ float s=0.; vec2 d=vec2(r); s+=texture(m,q)*2.; s+=texture(m,q+vec3(d.x,d.y*.4,0.)); s+=texture(m,q+vec3(-d.x*.4,d.y,0.)); s+=texture(m,q+vec3(-d.x,-d.y*.4,0.)); s+=texture(m,q+vec3(d.x*.4,-d.y,0.)); return s/6.; }
float nz(vec2 p){ return texture2D(uNz,p*.015625).r; } // 和 fbm 一样的花纹，提前算好的
// 影子：近处一张每帧画（人和球），全场一张只画一次（楼、树），树影会轻轻晃
float shade(vec3 w, vec3 n){
  float s=1.; vec3 b=w+n*.018; vec3 q=(uMD*vec4(b,1.)).xyz*.5+.5; if(q.x>.002&&q.x<.998&&q.y>.002&&q.y<.998&&q.z<1.) s=tap(uSD,q-vec3(0,0,.0006),.00085*uSoft);
  b=w+n*.09; q=(uMS*vec4(b,1.)).xyz*.5+.5; if(q.x>.0&&q.x<1.&&q.y>.0&&q.y<1.&&q.z<1.){ vec2 k=vec2(sin(uT*1.1+w.x*.7+w.z*.4),cos(uT*.9+w.z*.8))*.00035; float lt=uSpot.z*(1.-smoothstep(uSpot.w*.55,uSpot.w,length(w.xz-uSpot.xy))); s=min(s,max(lt,tap(uSS,q+vec3(k,-.0010),.0012*uSoft))); } // uSpot：进球的人站的地方，树影让开，阳光正好照下来
  float cl=smoothstep(.50,.72,texture2D(uNz,(w.xz*.042+vec2(uT*.030,uT*.010)+3.7)*.015625).g); return s*(1.-.28*cl*(1.-uSpot.z)); // 云从头顶飘过去
}
const vec3 LIT=vec3(1.07,1.02,.93), DIM=vec3(.57,.63,.86);
vec3 sat(vec3 c,float k){ return max(vec3(0.),mix(vec3(dot(c,vec3(.3,.59,.11))),c,k)); }
// k：受光多少；ao：缝隙
vec3 cel(vec3 c,float k,float ao){ vec3 d=sat(c,1.16)*mix(DIM*.72,DIM,ao); vec3 l=c*LIT*mix(.86,1.,ao); return mix(d,l,k); }
vec3 haze(vec3 c,vec3 w){ float d=length(w-uCam); float f=1.-exp(-max(0.,d-34.)*.0062); return mix(c,vec3(.72,.86,.97),f*.8); }
`;
// 噪声图：r 细花纹，g 云的形状。64 个单位一循环
export function noise(r) {
  const t = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false }), s = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `varying vec2 vU; float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float v(vec2 p,float P){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 j=mod(i+1.,P); i=mod(i,P); return mix(mix(h(i),h(vec2(j.x,i.y)),f.x),mix(h(vec2(i.x,j.y)),h(j),f.x),f.y); } void main(){ vec2 p=vU*64.; float a=.5,s=0.,P=64.; for(int i=0;i<4;i++){ s+=a*v(p+float(i)*.37,P); p*=2.; P*=2.; a*=.5; } vec2 q=vU*64.; gl_FragColor=vec4(s,v(q,64.)*.72+v(q*3.+.4,192.)*.28,0.,1.); }` })); q.frustumCulled = false; s.add(q); r.setRenderTarget(t); r.render(s, new THREE.Camera()); r.setRenderTarget(null); U.uNz.value = t.texture;
}
// 影子图：dyn 每帧，sta 一次
export class Shadows {
  constructor(r, dyn, sta) {
    const mk = (n) => { const t = new THREE.WebGLRenderTarget(n, n, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); t.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); t.depthTexture.compareFunction = THREE.LessEqualCompare; t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.LinearFilter; return t; };
    this.r = r; this.d = mk(dyn); this.s = mk(sta); U.uSD.value = this.d.depthTexture; U.uSS.value = this.s.depthTexture; this.cd = new THREE.OrthographicCamera(-12, 12, 12, -12, 1, 90); this.cs = new THREE.OrthographicCamera(-46, 46, 40, -40, 1, 190); this.n = dyn;
  }
  aim(c, x, y, z, far) { c.position.set(x, y, z).addScaledVector(SUN, far); c.up.set(0, 1, 0); c.lookAt(x, y, z); c.updateMatrixWorld(); c.updateProjectionMatrix(); }
  static_(scene) { this.aim(this.cs, 0, 2, -8, 90); this.pass(scene, this.cs, this.s, U.uMS); }
  dyn(scene, x, z, w) { const c = this.cd; if (c.right !== w) { c.left = c.bottom = -w; c.right = c.top = w; } const q = w * 2 / this.n * 8; x = Math.round(x / q) * q; z = Math.round(z / q) * q; this.aim(c, x, 0, z, 45); this.pass(scene, c, this.d, U.uMD); }
  pass(scene, cam, rt, u) { const r = this.r; r.setRenderTarget(rt); r.clear(true, true, false); r.render(scene, cam); r.setRenderTarget(null); u.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); }
}
export const depthMat = (o = {}) => new THREE.ShaderMaterial({ vertexShader: o.vs || 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: o.fs || 'void main(){ gl_FragColor=vec4(1.); }', uniforms: o.uniforms || {}, side: o.side ?? THREE.DoubleSide, colorWrite: false });
