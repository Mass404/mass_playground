// 小红飞机、驾驶员、围巾、翼尖细线、鸟群、上升气流、风线、扬尘
import * as THREE from 'three';
import { U, GL, FRAG, mk } from './ink.js';
import { rng } from './world.js';

const { sin, cos, PI, pow, max, min, abs, hypot } = Math;
// 颜色编号：0 奶白 1 青绿 2 珊瑚红 3 赭黄 4 深色 5 皮肤 6 浅青
export class Mesh3 {
  constructor() { this.P = []; this.N = []; this.M = []; this.F = []; this.D = []; this.I = []; this.id = 0; }
  v(p, n, m, id, f = 0) { this.P.push(...p); this.N.push(...n); this.M.push(m); this.D.push(id); this.F.push(f); return this.P.length / 3 - 1; }
  // 曲面片：f(u,v)->点。每片自己的颜色和编号
  patch(f, nu, nv, m, id, flex = () => 0, u0 = 0, u1 = 1, v0 = 0, v1 = 1) {
    const b = this.P.length / 3, e = 1e-3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = u0 + (u1 - u0) * i / nu, v = v0 + (v1 - v0) * j / nv, p = f(u, v), a = f(u + e, v), a2 = f(u - e, v), c = f(u, min(1, v + e)), c2 = f(u, max(0, v - e)); const x = a.map((q, k) => q - a2[k]), y = c.map((q, k) => q - c2[k]); let n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; const l = hypot(...n) || 1; n = n.map((q) => q / l); this.v(p, n, m, id, flex(u, v)); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i; this.I.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); }
  }
  geo() { const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); f('position', this.P, 3); f('normal', this.N, 3); f('aMat', this.M, 1); f('aId', this.D, 1); f('aFlex', this.F, 1); g.setIndex(this.I); return g; }
}
const COL = `vec3 pal(float m){return m<.5?vec3(1.,.965,.89):m<1.5?vec3(.25,.66,.66):m<2.5?vec3(.93,.2,.12):m<3.5?vec3(.96,.73,.34):m<4.5?vec3(.2,.16,.28):m<5.5?vec3(.95,.74,.58):vec3(.62,.85,.82);}
vec3 tone(vec3 b,float s,float hf){vec3 lt=uSand[0]/max(max(uSand[0].r,uSand[0].g),uSand[0].b),dk=uSand[2]*1.12; return mix(b*mix(dk,vec3(.8,.62,.66),.65),b*mix(vec3(1.),lt,.45)*mix(.9,1.,hf),s);}`;
const VERT = `${GL} in float aMat,aId,aFlex; uniform vec4 uFlex; varying vec3 vP,vN; flat out vec3 vI;
void main(){ vec3 p=position; float f=aFlex*aFlex; p.y+=f*(uFlex.x+sign(p.x)*uFlex.y)+aFlex*sin(uTime*7.+p.z*.9+abs(p.x)*.5)*.05*uFlex.z; vI=vec3(aMat,aId,aFlex); vN=mat3(modelMatrix)*normal; vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const FR = `${FRAG} varying vec3 vN; flat in vec3 vI; ${COL}
void main(){ vec3 n=normalize(vN); vec3 V=normalize(uCam-vP); if(vI.z>0.||dot(n,V)<0.) { vec3 g=normalize(cross(dFdx(vP),dFdy(vP))); n=vI.z>0.?(dot(g,V)<0.?-g:g):-n; } float d=dot(n,uSun); float s=shade(vP,n)*step(.0,d),h=step(.45,d); vec3 b=pal(vI.x); vec3 c=tone(b,vI.z>0.?max(s,.45):s,h); float id,w; float k=hatch(vP.y+vP.x*.6+vP.z*.5,.35,7.,.7,id,w)*(1.-s)*.0; put(c,k,n,vI.y); }`;

// 小红飞机：短胖的机身、一对长翼、敞开的座舱，驾驶员戴一顶高高的白帽
const PR = [[0, 0], [.012, .2], [.04, .34], [.07, .66], [.13, .84], [.3, .92], [.46, .84], [.66, .56], [.86, .27], [1, .08]];
const hullR = (t) => { let i = 0; while (i < PR.length - 2 && t > PR[i + 1][0]) i++; const [a, x] = PR[i], [b, y] = PR[i + 1], k = min(1, max(0, (t - a) / (b - a))), e = i < 3 ? k : k * k * (3 - 2 * k) * .5 + k * .5; return x + (y - x) * e; }, hullZ = (t) => -4 + 8.4 * t, hullY = (t) => .5 * t * t;
function lathe(m, prof, seg, id, at, mat) { for (let i = 0; i < prof.length - 1; i++) { const [r0, y0] = prof[i], [r1, y1] = prof[i + 1]; m.patch((u, v) => { const a = -u * PI * 2, r = r0 + (r1 - r0) * v; return [at[0] + cos(a) * r, at[1] + y0 + (y1 - y0) * v, at[2] + sin(a) * r]; }, seg, 1, prof[i][2] ?? mat, id); } }
// 一片翼：截面是扁椭圆，根部宽、梢部圆
const blade = (at, dir, len, c0, th, sweep) => (u, v) => { const a = u * PI * 2, k = pow(max(0, 1 - pow(v, 2.6)), .5), c = c0 * k * (1 - .22 * v), z = at[2] + sweep * v + Math.cos(a) * c * .5, h = Math.sin(a) * th * k; return [at[0] + dir[0] * len * v - dir[1] * h, at[1] + dir[1] * len * v + Math.abs(dir[0]) * h + (dir[0] ? 0 : 0), z]; };

export function shipGeo() {
  const m = new Mesh3(); const body = (u, v) => { const a = u * PI * 2, r = hullR(v); return [cos(a) * r * .88, hullY(v) + sin(a) * r * 1.03, hullZ(v)]; };
  for (const [v0, v1, c, n] of [[0, .04, 0, 2], [.04, .072, 4, 1], [.072, .2, 2, 4], [.2, .235, 0, 1], [.235, .8, 2, 12], [.8, .845, 0, 1], [.845, 1, 2, 3]]) m.patch(body, 18, n, c, c === 4 ? 2.1 : 2, undefined, 0, 1, v0, v1);
  for (const S of [-1, 1]) {
    const w = blade([S * .35, -.32, -.75], [S * .985, .16], 5.6, 2.35, .13, .3); for (const [v0, v1, c, n] of [[0, .66, 2, 7], [.66, .76, 0, 1], [.76, 1, 2, 6]]) m.patch(w, 14, n, c, 2.4 + S * .05, undefined, 0, 1, v0, v1);
    m.patch(blade([S * .1, .55, 3.75], [S, .06], 1.9, 1.25, .07, .15), 10, 6, 2, 2.6 + S * .03);
    // 整流罩包着的小轮子
    m.patch((u, v) => { const a = u * PI * 2, t = (v - .5) * PI; return [S * 1.15 + cos(a) * cos(t) * .17, -1.28 + sin(a) * cos(t) * .3, -1.05 + sin(t) * .62 + .12 * cos(t)]; }, 10, 8, 2, 2.75 + S * .02); m.patch((u, v) => { const a = u * PI * 2; return [S * (.45 + .7 * v) + cos(a) * .05, -.62 - .5 * v, -1.05 + sin(a) * .16]; }, 6, 1, 4, 2.75 + S * .02);
  }
  m.patch((u, v) => { const a = u * PI * 2, k = pow(max(0, 1 - pow(v, 2.8)), .5), c = 1.5 * k * (1 - .25 * v); return [sin(a) * .07 * k, .5 + 1.75 * v, 3.75 + .55 * v + cos(a) * c * .5]; }, 10, 7, 2, 2.9);
  // 座舱
  const t = .47, cy = hullY(t) + hullR(t) * .98, cz = hullZ(t), id = 2;
  m.patch((u, v) => { const a = -u * PI * 2, r = 1 - v * .28; return [cos(a) * .5 * r, cy + .02 + .1 * sin(v * PI), cz + sin(a) * .72 * r]; }, 16, 2, 3, id); m.patch((u, v) => { const a = -u * PI * 2, r = .74 * (1 - v); return [cos(a) * .5 * r, cy + .03, cz + sin(a) * .72 * r]; }, 16, 1, 4, id);
  m.patch((u, v) => { const a = -PI / 2 + (u - .5) * 2.2; return [cos(a) * (.5 - v * .12), cy + .04 + v * .42, cz - .12 + sin(a) * (.68 - v * .26)]; }, 8, 2, 6, id);
  const pz = cz + .2; lathe(m, [[.34, 0], [.3, .3], [.13, .58]], 10, id, [0, cy, pz], 1); m.patch((u, v) => { const a = -u * PI * 2, q = (v - .5) * PI; return [cos(a) * cos(q) * .2, cy + .74 + sin(q) * .23, pz + sin(a) * cos(q) * .21]; }, 10, 6, 5, id);
  lathe(m, [[.34, .86, 0], [.23, .9, 0], [.21, 1.02, 3], [.2, 1.12, 0], [.1, 1.62, 0], [0, 2.02, 0]], 12, id, [0, cy, pz]);
  return m.geo();
}
function propGeo() { const m = new Mesh3(); for (const S of [-1, 1]) m.patch((u, v) => { const a = u * PI * 2, k = pow(max(0, 1 - pow(v, 4)), .5), c = (.1 + .16 * sin(v * PI)) * k; return [cos(a) * c, S * (.1 + 1.25 * v), sin(a) * .05 + cos(a) * c * .35 * S]; }, 8, 6, 4, 3.8); return m.geo(); }

export class Ship {
  constructor() {
    this.g = new THREE.Group(); const fx = this.flex = { value: new THREE.Vector4(0, 0, 0, 0) }; const un = { ...U, uFlex: fx };
    const mat = mk(VERT, FR, { side: THREE.DoubleSide, uniforms: un }); mat.userData.shadow.uniforms = un; this.body = new THREE.Mesh(shipGeo(), mat); this.prop = new THREE.Mesh(propGeo(), mat); this.prop.position.set(0, 0, -3.86); this.body.add(this.prop); for (const q of [this.body, this.prop]) q.frustumCulled = false; this.g.add(this.body);
    this.tails = [new Tail([0, 1.75, .35], 13, .24, .2, 0), new Trail([-5.85, .6, -.3]), new Trail([5.85, .6, -.3])]; for (const t of this.tails) this.g.add(t.mesh);
  }
  place(pos, q, vel, dt, t, cam, e) { this.body.position.copy(pos); this.body.quaternion.copy(q); this.prop.rotation.z = t * 31; this.body.updateMatrixWorld(true); for (const [i, r] of this.tails.entries()) r.step(this.body.matrixWorld, vel, dt, t, i, cam, e); }
}
class Trail { // 翼尖拉出来的一根细白线：飞过哪里，线就留在哪里
  constructor(a) { this.a = new THREE.Vector3(...a); const n = this.n = 110; this.p = [...Array(n)].map(() => Object.assign(new THREE.Vector3(), { e: 0 })); this.fresh = true; this.acc = 0; this.e = 0; const g = new THREE.BufferGeometry(); this.pos = new THREE.BufferAttribute(new Float32Array(n * 6), 3); this.pos.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.pos); const I = []; for (let i = 0; i < n - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); g.setIndex(I); this.mesh = free(g, `${GL} varying vec3 vP; varying float vK; void main(){ vK=0.; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`, plain('uCloud')); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(); this.d = new THREE.Vector3(); }
  step(M, vel, dt, t, k, cam, e = 0) { const { p, n, v, s, d } = this; this.e += (e - this.e) * (1 - Math.exp(-dt * 3)); v.copy(this.a).applyMatrix4(M); if (this.fresh || p[0].distanceTo(v) > 60) { for (const [i, q] of p.entries()) { q.copy(v).addScaledVector(vel, -i * .035); q.e = 0; } this.fresh = false; } this.acc += vel.length() * dt; if (this.acc > 1.6) { this.acc = 0; const e = p.pop(); e.copy(p[0]); p.unshift(e); } p[0].copy(v); p[0].e = this.e; const A = this.pos.array; for (let i = 0; i < n; i++) { const c = p[i]; d.copy(p[max(0, i - 1)]).sub(p[min(n - 1, i + 1)]); s.copy(cam).sub(c); const l = s.length(); s.cross(d).normalize(); const w = max(.05, l * .00075) * c.e * pow(1 - i / (n - 1), .7) * min(1, i / 3); A.set([c.x - s.x * w, c.y - s.y * w, c.z - s.z * w, c.x + s.x * w, c.y + s.y * w, c.z + s.z * w], i * 6); } this.pos.needsUpdate = true; }
}
const TV = `${GL} in float aMat; uniform float uId; varying vec3 vP,vN; flat out vec3 vI; void main(){ vP=position; vN=normal; vI=vec3(aMat,uId,1.); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
class Tail { // 飘带：一串点互相拉着
  constructor(a, n, seg, w, m) {
    this.a = new THREE.Vector3(...a); this.n = n; this.seg = seg; this.w = w; this.p = [...Array(n)].map(() => new THREE.Vector3()); this.fresh = true; const g = new THREE.BufferGeometry(); this.pos = new THREE.BufferAttribute(new Float32Array(n * 6), 3); this.pos.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.pos); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 6).fill(.577), 3)); g.setAttribute('aMat', new THREE.BufferAttribute(new Float32Array(n * 2).fill(m), 1)); const I = []; for (let i = 0; i < n - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); g.setIndex(I);
    const un = { ...U, uId: { value: 5 + Tail.k++ * .05 } }, mat = mk(TV, FR, { side: THREE.DoubleSide, uniforms: un }); mat.userData.shadow.uniforms = un; this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.v = new THREE.Vector3(); this.u = new THREE.Vector3();
  }
  static k = 0;
  step(M, vel, dt, t, k) {
    const { p, n, seg, v, u } = this; v.copy(this.a).applyMatrix4(M); if (this.fresh || p[0].distanceTo(v) > 60) { for (const [i, q] of p.entries()) q.copy(v).addScaledVector(vel, -i * .02); this.fresh = false; }
    p[0].copy(v); for (let i = 1; i < n; i++) { const q = p[i], s = i / n; q.y += (-1.6 * dt + sin(t * 9 - i * .62 + k * 2) * .02 * s) * 1; q.x += cos(t * 7.3 - i * .55 + k) * .02 * s; u.copy(q).sub(p[i - 1]); const l = u.length() || 1; q.copy(p[i - 1]).addScaledVector(u, seg / l); }
    const A = this.pos.array; for (let i = 0; i < n; i++) { const c = p[i], e = Math.min(1, i / 5), q = { x: c.x + sin(t * 4.6 - i * .5 + k * 2) * .16 * e, y: c.y + sin(t * 5.7 - i * .62 + k) * .2 * e, z: c.z + cos(t * 4.6 - i * .5 + k * 2) * .16 * e }, w = this.w * (1 - .55 * i / n) * .5, tw = sin(t * 5 - i * .4 + k) * .22; A.set([q.x, q.y - w * cos(tw), q.z - w * sin(tw), q.x + w * .3, q.y + w * cos(tw), q.z + w * sin(tw)], i * 6); } this.pos.needsUpdate = true;
  }
}

const inst = (g, n, names) => { const a = {}; for (const k of names) { a[k] = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a[k]); } g.instanceCount = 0; return a; };
const free = (g, v, f, o = {}) => { const m = new THREE.Mesh(g, mk(v, f, { side: THREE.DoubleSide, ...o })); m.frustumCulled = false; m.userData.noShadow = true; return m; };
const plain = (c, id = '-1.') => `${FRAG} uniform vec3 uCloud,uInk,uSky[3],uFog; varying float vK; void main(){ put(${c},0.,vec3(0.,1.,0.),${id}); }`;

export class Birds { // 点亮一座灯塔就多一群，跟着飞艇
  constructor() { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -1, -.16, 0, .1, .16, 0, .1, 0, 0, .9, -.12, 0, -.35, -1.9, 0, .35, -.1, 0, .3, .12, 0, -.35, .1, 0, .3, 1.9, 0, .35], 3)); g.setIndex([0, 1, 2, 1, 3, 2, 4, 5, 6, 7, 8, 9]); this.a = inst(g, 72, ['iP', 'iR']); this.g = g; this.b = [];
    this.mesh = free(g, `${GL} in vec4 iP,iR; varying vec3 vP; varying float vK; void main(){ vec3 p=position*.62; float f=abs(p.x); p.y+=f*sin(uTime*iR.y+iR.z)*.75; vec3 z=-normalize(vec3(sin(iR.x),iR.w,-cos(iR.x))),x=normalize(cross(vec3(0.,1.,0.),z)),y=cross(z,x); vK=f; vP=iP.xyz+x*p.x+y*p.y+z*p.z; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`, plain('uInk')); }
  add(at, n = 8) { const R = Math.random; for (let i = 0; i < n && this.b.length < 72; i++) { const k = this.b.length, row = Math.floor(k / 2) % 12 + 1, s = k % 2 ? 1 : -1, L = Math.floor(k / 24); this.b.push({ p: at.clone().add(new THREE.Vector3((R() - .5) * 14, R() * 8, (R() - .5) * 14)), v: new THREE.Vector3((R() - .5) * 20, 10 + R() * 10, (R() - .5) * 20), o: new THREE.Vector3(s * (11 + row * 3.1 + L * 2), 3 + L * 5 + R() * 3, 2 + row * 2.6 + L * 5), f: 7 + R() * 4, s: R() * 6 }); } }
  step(M, vel, dt, t) { const q = new THREE.Vector3(); for (const [i, b] of this.b.entries()) { q.copy(b.o); q.x += sin(t * .7 + b.s) * 2.5; q.y += sin(t * .9 + b.s * 2) * 2; q.z += cos(t * .5 + b.s) * 3; q.applyMatrix4(M).sub(b.p); const d = q.length(); q.multiplyScalar(1.3).add(vel); const m = q.length(), c = 26 + vel.length() + min(d, 200) * .3; if (m > c) q.multiplyScalar(c / m); b.v.lerp(q, 1 - Math.exp(-dt * 1.8)); b.p.addScaledVector(b.v, dt); const h = hypot(b.v.x, b.v.z) || 1; this.a.iP.setXYZW(i, b.p.x, b.p.y, b.p.z, 1); this.a.iR.setXYZW(i, Math.atan2(b.v.x, -b.v.z), b.f, b.s, b.v.y / h); } this.g.instanceCount = this.b.length; this.a.iP.needsUpdate = this.a.iR.needsUpdate = true; }
}

export class Lift { // 上升气流：几圈细飘带绕着往上转
  constructor() { const S = 28, K = 6, P = [], I = []; for (let k = 0; k < K; k++) for (let i = 0; i <= S; i++) { P.push(i / S, 0, k, i / S, 1, k); if (i < S) { const a = (k * (S + 1) + i) * 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } } const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); this.g = g; this.a = inst(g, 6, ['iP']);
    this.mesh = free(g, `${GL} in vec4 iP; varying vec3 vP; varying float vK; vec3 at(float t,float k){ float u=fract(uTime*(.045+.012*h11(k))+h11(k*3.1+1.)); float y=u*1.05+t*.035; float a=k*2.4+u*9.+t*3.6+uTime*.35; float r=iP.w*(.3+.5*u+.18*h11(k*7.))*(1.-.12*t); return iP.xyz+vec3(cos(a)*r,y*320.-4.,sin(a)*r); } void main(){ float t=position.x,k=position.z; vec3 a=at(t,k),b=at(t+.02,k); vec3 T=normalize(b-a),V=normalize(uCam-a); vec3 s=normalize(cross(T,V)); float ds=distance(a,uCam); float u=fract(uTime*(.045+.012*h11(k))+h11(k*3.1+1.)); float w=pow(sin(t*3.1416),.7)*max(.2,ds*.0009)*sm(110.,240.,ds)*sm(0.,.1,u)*sm(1.,.8,u); vK=t; vP=a+s*(position.y-.5)*w*2.; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`, plain('mix(uCloud,uSand[0],.15)')); }
  set(list) { list.forEach((t, i) => this.a.iP.setXYZW(i, t.wx, t.y, t.wz, t.r)); this.g.instanceCount = list.length; this.a.iP.needsUpdate = true; }
}

export class Wind { // 风线：身边一闪而过的细线
  constructor() { const n = 26, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); const R = rng(8); this.a = inst(g, n, ['iP']); this.a.iP.array.set(new Float32Array(n * 4).map(() => R())); g.instanceCount = n; this.u = { value: new THREE.Vector4() }; const un = { ...U, uVel: this.u };
    this.mesh = free(g, `${GL} in vec4 iP; uniform vec4 uVel; varying vec3 vP; varying float vK; void main(){ vec3 B=vec3(150.,70.,150.); vec3 c=mod(iP.xyz*B+vec3(uTime*5.,0.,uTime*2.)-uCam,B)-B*.5+uCam; vec3 D=uVel.xyz; float l=(1.5+4.*iP.w)*uVel.w; vec3 a=c+D*l*position.x; vec3 V=normalize(uCam-a),s=normalize(cross(D,V)); float ds=distance(a,uCam); float w=max(.018,ds*.0006)*step(6.,ds)*sm(75.,50.,ds)*sm(.12,.4,uVel.w)*(1.-position.x*.9); vK=0.; vP=a+s*position.y*w; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`, plain('uCloud'), { uniforms: un }); }
  set(v) { const s = v.length() || 1; this.u.value.set(v.x / s, v.y / s, v.z / s, min(1.6, max(0, (s - 26) / 40))); }
}

export class Dust { // 贴地飞时扬起的一团团沙
  constructor() { const o = new THREE.IcosahedronGeometry(1, 2), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', o.attributes.position); g.setAttribute('normal', o.attributes.position); this.n = 60; this.a = inst(g, this.n, ['iP']); this.g = g; g.instanceCount = this.n; this.d = [...Array(this.n)].map(() => ({ t: 9, p: new THREE.Vector3(), v: new THREE.Vector3(), r: 1 })); this.i = 0; this.acc = 0;
    this.mesh = new THREE.Mesh(g, mk(`${GL} in vec4 iP; varying vec3 vP,vN; flat out float vI; void main(){ vN=normal; vI=float(gl_InstanceID); vP=iP.xyz+position*iP.w*(1.+.18*sin(position.x*5.+vI)*sin(position.y*4.+vI*2.)); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`, `${FRAG} varying vec3 vN; flat in float vI; uniform vec3 uCloud; void main(){ vec3 n=normalize(vN); float h=step(.1,dot(n,uSun)); put(mix(mix(uSand[1],uSand[2],.35),mix(uSand[0],uCloud,.45),h),0.,n,6.+vI*.01); }`)); this.mesh.frustumCulled = false; this.mesh.userData.noShadow = true; }
  emit(p, vel, r) { const d = this.d[this.i = (this.i + 1) % this.n]; d.t = 0; d.p.copy(p); d.v.copy(vel).multiplyScalar(.22); d.v.y = 2 + Math.random() * 3; d.v.x += (Math.random() - .5) * 7; d.v.z += (Math.random() - .5) * 7; d.r = r; }
  step(dt) { for (const [i, d] of this.d.entries()) { d.t += dt / 1.7; const k = d.t; d.v.multiplyScalar(Math.exp(-dt * 1.4)); d.p.addScaledVector(d.v, dt); this.a.iP.setXYZW(i, d.p.x, d.p.y, d.p.z, k < 1 ? d.r * (.3 + 1.5 * k) * pow(1 - k, .6) : 0); } this.a.iP.needsUpdate = true; }
}
