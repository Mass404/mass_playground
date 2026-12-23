// 沙漠里的活物和小东西：沙鲸、商队、朝拜的人、坠毁的火箭、旗子、怪植物
import * as THREE from 'three';
import { L, U, GL, mk } from './ink.js';
import { rng } from './world.js';
import { Mesh3, FR } from './ship.js';
import { CITY } from './rocks.js';

const { sin, cos, PI, pow, max, min, abs, hypot, floor } = Math, wrap = (d) => d - L * Math.round(d / L), clamp = (x, a, b) => min(b, max(a, x));
// iP：位置和大小；iR：朝向、相位、动作幅度、编号
const vert = (move) => `${GL} in vec4 iP,iR; in float aMat,aId,aFlex; uniform float uStar; varying vec3 vP,vN; flat out vec3 vI;
void main(){ vec3 p=position,n=normal; float f=aFlex,cloth=0.,t=uTime,m=aMat; ${move} float c=cos(iR.x),s=sin(iR.x); mat3 R=mat3(c,0.,s,0.,1.,0.,-s,0.,c); vI=vec3(m,iR.w+aId,cloth); vN=R*n; vP=iP.xyz+R*p*iP.w; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const WALK = `float w=sin(t*2.6+iR.y*6.28)*iR.z; p.z+=f*w; p.y+=abs(f)<.001?abs(w)*.05:0.;`;
const SWIM = `float w=t*.95+iR.y*6.28,k=p.z/45.; p.y+=sin(w-k*2.3)*(1.2+4.2*sm(-.1,1.1,k)); p.y+=sin(w-.7)*pow(abs(f),1.6)*9.; p.x*=1.-.12*abs(f)*(.5+.5*sin(w-.7));`;
const FLAG = `cloth=step(.001,f); p.z+=sin(t*5.5-f*5.+iR.y*6.28)*f*.42; p.y-=f*f*(.35+.15*sin(t*2.3+iR.y*9.));`;
const GROW = `p.x+=sin(t*1.1+iR.y*6.28+p.y*.3)*f*.28; p.z+=cos(t*.9+iR.y*6.28)*f*.18; if(m>2.5&&m<3.5) cloth=uStar*.9;`;

const ring = (m, prof, seg, id, at = [0, 0, 0], sx = 1, sz = 1, flex = () => 0) => { for (let i = 0; i < prof.length - 1; i++) { const [r0, y0, c] = prof[i], [r1, y1] = prof[i + 1]; m.patch((u, v) => { const a = -u * PI * 2, r = r0 + (r1 - r0) * v; return [at[0] + cos(a) * r * sx, at[1] + y0 + (y1 - y0) * v, at[2] + sin(a) * r * sz]; }, seg, 1, c, id, flex); } };
const fin = (at, dir, len, c0, th, sweep) => (u, v) => { const a = u * PI * 2, k = pow(max(0, 1 - pow(v, 2.4)), .5), c = c0 * k * (1 - .35 * v); return [at[0] + dir[0] * len * v, at[1] + dir[1] * len * v + sin(a) * th * k, at[2] + sweep * v * v + cos(a) * c * .5]; };

// 穿长袍的人：hat 0 尖帽 1 圆斗笠 2 兜帽
function person(robe, hat) {
  const m = new Mesh3(); for (const S of [-1, 1]) m.patch((u, v) => { const a = u * PI * 2; return [S * .16 + cos(a) * .09, .55 * v, sin(a) * .1]; }, 5, 1, 4, .01, (u, v) => S * .34 * (1 - v)); ring(m, [[.44, .42, robe], [.34, 1.05, robe], [.24, 1.55, robe], [.1, 1.72, robe]], 9, .02); ring(m, [[.36, 1.0, 0], [.35, 1.12, 0]], 9, .02);
  ring(m, [[.08, 1.68, 5], [.17, 1.8, 5], [.17, 1.98, 5], [.05, 2.1, 5]], 7, .03); if (hat === 0) ring(m, [[.36, 1.98, 0], [.2, 2.04, 0], [.1, 2.6, 0], [0, 3.05, 0]], 8, .04); else if (hat === 1) ring(m, [[.62, 1.94, 3], [.1, 2.24, 3], [0, 2.28, 3]], 9, .04); else ring(m, [[.24, 1.66, robe], [.25, 1.95, robe], [.12, 2.18, robe], [0, 2.3, robe]], 8, .02);
  m.patch((u, v) => [.42 + cos(u * 6.28) * .025, 2.7 * v, -.12 + sin(u * 6.28) * .025], 4, 1, 4, .05); return m.geo();
}
// 长腿的驮兽，背上一座小轿子
function beast() {
  const m = new Mesh3(); for (const [x, z, g] of [[-.8, -1.5, 1], [.8, -1.5, -1], [-.8, 1.5, -1], [.8, 1.5, 1]]) m.patch((u, v) => { const a = u * PI * 2, r = .13 + .13 * v * v + .1 * Math.exp(-pow((v - .52) * 9, 2)); return [x * (1 - .25 * v) + cos(a) * r, 5.2 * v, z * (1 - .1 * v) + sin(a) * r]; }, 7, 8, 3, .01, (u, v) => g * 1.05 * (1 - v));
  m.patch((u, v) => { const a = u * PI * 2, q = (v - .5) * PI; return [cos(a) * cos(q) * 1.15, 5.7 + sin(a) * cos(q) * 1.05 + .25 * sin(q * 2), sin(q) * 2.5]; }, 14, 10, 3, .02);
  m.patch((u, v) => { const a = u * PI * 2, r = .42 - .22 * v; return [cos(a) * r, 5.9 + 2.9 * v * v + .5 * v + sin(a) * r * .6, -2 - 2.3 * v + sin(a) * r * .6]; }, 8, 7, 3, .03); m.patch((u, v) => { const a = u * PI * 2, q = (v - .5) * PI; return [cos(a) * cos(q) * .28, 9.35 - .22 * sin(q) + sin(a) * cos(q) * .3, -4.75 - sin(q) * .8]; }, 8, 6, 3, .04); m.patch((u, v) => { const a = u * PI * 2; return [cos(a) * .08, 5.6 - 1.8 * v, 2.5 + .5 * v + sin(a) * .08]; }, 4, 2, 4, .05);
  m.patch((u, v) => { const a = -.15 + (u) * (PI + .3); return [cos(a) * 1.24, 5.72 + sin(a) * 1.16, -1.2 + 2.4 * v]; }, 10, 2, 2, .06); ring(m, [[1.0, 6.75, 0], [1.0, 7.0, 0], [.82, 7.1, 1], [.82, 8.2, 1], [1.15, 8.25, 2], [.75, 8.9, 2], [.1, 9.5, 2], [0, 10.3, 0]], 10, .07); return m.geo();
}
// 沙鲸：九十米长，背青腹白，慢慢扇着两片大鳍
function whale(hut) {
  const m = new Mesh3(), R = (v) => pow(sin(PI * pow(v, .62)), .8) * (1 - .25 * v) + .02, body = (u, v) => { const a = u * PI * 2, r = R(v); return [cos(a) * r * 11.5, sin(a) * r * (sin(a) > 0 ? 8 : 9.5) + 3 * v * v, -45 + 84 * v]; };
  m.patch(body, 16, 26, 1, .01, undefined, 0, .5, 0, 1); m.patch(body, 16, 26, 0, .02, undefined, .5, 1, 0, 1); for (let k = 0; k < 7; k++) { const a = .56 + k * .055; m.patch((u, v) => { const p = body(a + (u - .5) * .008, .07 + v * .4); return [p[0] * 1.012, p[1] * 1.012, p[2]]; }, 1, 12, 6, .02); }
  for (const S of [-1, 1]) { m.patch(fin([S * 8, -3, -14], [S, .08], 36, 17, .8, 17), 12, 12, 1, .05 + S * .01, (u, v) => S * v); m.patch(fin([S * .6, 3, 37], [S, .1], 17, 11, .5, 9), 10, 7, 1, .08 + S * .01, (u, v) => S * v * .35); m.patch((u, v) => { const a = u * PI * 2, r = 1.05 * v; return [S * (9.1 + .35 * (1 - v)), .6 + sin(a) * r, -34.5 + cos(a) * r]; }, 9, 1, 4, .1); }
  m.patch((u, v) => { const a = u * PI * 2, k = pow(max(0, 1 - pow(v, 2.5)), .5); return [sin(a) * .5 * k, 6.4 + 6 * v, 8 + 6 * v + cos(a) * 4.5 * k * (1 - .3 * v)]; }, 10, 6, 1, .11);
  if (hut) for (const [z, r, h, c] of [[-13, 3, 5, 2], [-6.5, 2.2, 3.4, 1], [-19, 1.9, 3, 1]]) ring(m, [[r * 1.15, 6.2, 0], [r, 7.6, 0], [r, 7.6 + h, 0], [r * 1.25, 7.7 + h, 3], [r * 1.05, 8.2 + h, c], [r * .95, 8.2 + h + r * .7, c], [r * .45, 8.2 + h + r * 1.4, c], [.12, 8.2 + h + r * 1.7, c], [0, 8.2 + h + r * 2.8, 4]], 12, .13, [0, 0, z]); return m.geo();
}
// 坠毁的火箭，头朝下斜插在沙里
function rocket() {
  const m = new Mesh3(), a0 = -.62, T = (p) => [p[0] * cos(a0) - p[1] * sin(a0), p[0] * sin(a0) + p[1] * cos(a0), p[2]], raw = m.patch.bind(m); m.patch = (f, ...r) => raw((u, v) => T(f(u, v)), ...r);
  ring(m, [[13, -40, 0], [15.5, -8, 0], [16, 6, 1], [16, 15, 0], [15.6, 32, 1], [15.4, 36, 0], [14.4, 58, 1], [13.8, 65, 0], [11.4, 86, 4], [10.6, 88, 3], [7.4, 90, 4], [6, 90, 4], [9.4, 102, 4]], 26, .01); ring(m, [[16.7, 20, 3], [16.7, 22.5, 3]], 26, .02); ring(m, [[15.3, 50, 3], [15.2, 52, 3]], 26, .02);
  for (let k = 0; k < 4; k++) { const a = k * PI / 2 + .5, c = cos(a), s = sin(a); m.patch((u, v) => { const w = u * 2 - 1, z = 62 + 26 * abs(w) * (w > 0 ? 1 : -.1) + v * 20, q = 11.6 + 21 * v; return [c * q - s * .5 * (u < .5 ? 1 : -1), z + (1 - v) * 10 * (w > 0 ? .2 : -1), s * q + c * .5 * (u < .5 ? 1 : -1)]; }, 6, 6, 1, .04 + k * .005); }
  for (let k = 0; k < 6; k++) { const a = k * PI / 3 + .3; m.patch((u, v) => { const b = u * PI * 2, r = 2.1 * v, q = 15.35; return [cos(a + cos(b) * r / q) * (q + .25), 43 + sin(b) * r, sin(a + cos(b) * r / q) * (q + .25)]; }, 12, 1, 4, .06); } return m.geo();
}
const flagGeo = () => { const m = new Mesh3(); m.patch((u, v) => [u, (v - .5) * .5 * (1 - u * .75), 0], 12, 2, 3, .01, (u) => max(.002, u)); return m.geo(); };
// 怪植物：0 鼓着泡的高杆 1 一丛尖叶子 2 顶着圆盘的
function plant(k) {
  const m = new Mesh3(), R = rng(40 + k); if (k === 0) for (let i = 0; i < 4; i++) { const a = R() * 6.28, d = i ? 1 : 0, h = 3.2 + R() * 3.4, x = cos(a) * d, z = sin(a) * d; m.patch((u, v) => { const b = u * PI * 2, r = .17 * (1 - .4 * v); return [x * (1 + v * .8) + cos(b) * r, h * v, z * (1 + v * .8) + sin(b) * r]; }, 6, 4, 1, .01, (u, v) => v * v); m.patch((u, v) => { const b = u * PI * 2, q = (v - .5) * PI, r = .62 + .2 * (i % 2); return [x * 1.8 + cos(b) * cos(q) * r, h + r * .8 + sin(q) * r * 1.15, z * 1.8 + sin(b) * cos(q) * r]; }, 9, 7, 3, .02 + i * .004, () => 1); }
  if (k === 1) for (let i = 0; i < 9; i++) { const a = i * .7 + R(), h = 2.2 + R() * 2.4, l = 1 + R() * 1.6; m.patch((u, v) => { const w = (u - .5) * .55 * (1 - v) * (.4 + v * 1.8), q = l * v * v + .15; return [cos(a) * q - sin(a) * w, h * v * (1.15 - .25 * v), sin(a) * q + cos(a) * w]; }, 2, 6, i % 3 ? 1 : 6, .01 + i * .004, (u, v) => v * v); }
  if (k === 2) for (let i = 0; i < 3; i++) { const a = R() * 6.28, d = i * 1.3, h = 2.4 + R() * 3.6, x = cos(a) * d, z = sin(a) * d; ring(m, [[.34, -.3, 0], [.2, h * .5, 0], [.26, h, 0], [1.7 - i * .3, h + .15, 0], [1.3 - i * .25, h + .62, 6], [.4, h + .85, 6], [0, h + .9, 6]], 11, .01 + i * .01, [x, 0, z], 1, 1, () => .3); } return m.geo();
}

export class Life {
  constructor(world, rocks, { route, face, rocket: rk, lamps, city, isles, seg }) {
    this.group = new THREE.Group(); this.world = world; this.sets = [];
    const add = (geo, n, move, far, id) => { const g = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'aMat', 'aId', 'aFlex']) g.setAttribute(k, geo.getAttribute(k)); g.setIndex(geo.index); const a = {}; for (const k of ['iP', 'iR']) { a[k] = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a[k]); } g.instanceCount = 0; const me = new THREE.Mesh(g, mk(vert(move), FR, { side: THREE.DoubleSide })); me.frustumCulled = false; this.group.add(me); const s = { g, a, me, n, far, id, list: [] }; this.sets.push(s); return s; };
    const R = rng(91), low = (x, z) => world.at(x, z);
    // 商队：沿着航线，走在飞机前头的沙地上
    const P = [[0, 0], [2, 1], [1, 2], [3, 1], [0, 2], [6, 0]].map(([c, h], i) => add(person(c, h), 26, WALK, 1100, 3.02 + i * .06)), B = add(beast(), 8, WALK, 1900, 3.4); this.walk = [];
    for (const [at, dir, n] of [[.475, 1, 20], [.655, -1, 15], [.955, 1, 13]]) for (let i = 0, d = 0; i < n; i++) { const b = i % 5 === 2; d += b ? 15 : 6.4 + R() * 2.4; const o = { u: at - dir * d / route.len, dir, off: 44 + (R() - .5) * 2.6, s: b ? 1.55 : 2 + R() * .35, yaw: 0, ph: R(), amp: 1, x: 0, z: 0, y: 0 }; (b ? B : P[floor(R() * 6)]).list.push(o); this.walk.push(o); } this.route = route;
    // 石像前朝拜的人
    for (let i = 0; i < 34; i++) { const a = face.r + PI / 2 + (R() - .5) * 1.5, d = face.s * (.62 + .5 * R()), x = face.x + cos(a) * d, z = face.z + sin(a) * d; if (rocks.probe(x, low(x, z) + 2, z) < 6) continue; P[floor(R() * 6)].list.push({ x, z, y: low(x, z), s: 2 + R() * .5, yaw: Math.atan2(face.x - x, -(face.z - z)), ph: R(), amp: .0 }); }
    // 坠毁的火箭
    const K = add(rocket(), 1, '', 4200, 5.5); K.list.push({ x: rk[0], z: rk[1], y: low(rk[0], rk[1]) - 3, s: rk[3], yaw: rk[2], ph: 0, amp: 0 }); this.rk = { x: rk[0], z: rk[1], y: low(rk[0], rk[1]), s: rk[3], yaw: rk[2] };
    // 旗子：灯塔、小城、火箭旁
    const F = add(flagGeo(), 40, FLAG, 1500, 3.45); for (const t of lamps) F.list.push({ x: t.x, z: t.z, y: t.y + 153, s: 13, yaw: .5, ph: R(), amp: 1 }); { const c = cos(city.r), s = sin(city.r), k = city.m; for (const [x, z, r, h] of CITY) F.list.push({ x: city.x + (x * c + z * s) * k, z: city.z + (-x * s + z * c) * k, y: city.y + (h + 2 + r * .82 * 1.35 + 1.5 + 3) * k, s: 11 + r * .5, yaw: .5, ph: R(), amp: 1, pole: 1 }); }
    // 植物：长在石头脚下和航线边上
    const G = [0, 1, 2].map((k) => add(plant(k), 110, GROW, 900, 3.1 + k * .08)); for (let i = 0; i < 900 && G[0].list.length + G[1].list.length + G[2].list.length < 190; i++) { const u = R(), p = route.at(u), a = R() * 6.28, d = 20 + R() * R() * 230, x = p.x + cos(a) * d, z = p.z + sin(a) * d, q = rocks.probe(x, low(x, z) + 2, z); if (q < 3 || q > 60 && R() < .85 || seg(x, z) < 16) continue; const k = floor(R() * 3), c = 1 + floor(R() * 4); for (let j = 0; j < c; j++) { const X = x + (R() - .5) * 22, Z = z + (R() - .5) * 22; if (rocks.probe(X, low(X, Z) + 2, Z) > 2) G[k].list.push({ x: X, z: Z, y: low(X, Z) - .3, s: 1 + R() * 1.5, yaw: R() * 6.28, ph: R(), amp: 1 }); } }
    // 沙鲸：在浮空石头上面兜大圈
    const W = [add(whale(true), 1, SWIM, 5200, 6.1), add(whale(false), 3, SWIM, 5200, 6.4)]; this.wh = [[1.5, 3.36, 620, 192, W[0]], [.95, 3.08, 690, 252, W[1]], [.7, 3.42, 560, 262, W[1]], [.8, .9, 640, 330, W[1]]].map(([s, a, r, y, w]) => { const o = { s, a, r, h: y, x: 0, z: 0, y: 0, yaw: 0, ph: a, amp: 1 }; w.list.push(o); return o; }); this.wc = isles; this.wy = low(isles[0], isles[1]);
    for (const w of this.wh) { const N = 72, need = []; for (let i = 0; i < N; i++) { const a = i / N * 2 * PI, x = isles[0] + cos(a) * w.r, z = isles[1] + sin(a) * w.r; let h = w.h; while (h < w.h + 260 && rocks.probe(x, this.wy + h, z) < 14 * w.s + 9) h += 12; need.push(h); } const up = need.map((_, i) => max(...[-2, -1, 0, 1, 2].map((k) => need[(i + k + N) % N]))); w.hs = up.map((_, i) => { let s = 0; for (let k = -2; k <= 2; k++) s += up[(i + k + N) % N]; return s / 5; }); } // 前面有石头就提前慢慢抬高
  }
  step(t, cam, frus, sph) {
    for (const o of this.walk) { const u = ((o.u + o.dir * t * 1.5 / this.route.len) % 1 + 1) % 1, p = this.route.at(u), q = this.route.at((u + .001) % 1), dx = wrap(q.x - p.x), dz = wrap(q.z - p.z), l = hypot(dx, dz) || 1; o.x = p.x - dz / l * o.off; o.z = p.z + dx / l * o.off; o.y = this.world.at(o.x, o.z); o.yaw = Math.atan2(dx * o.dir, -dz * o.dir); }
    for (const o of this.wh) { const a = o.a + t * .0135; o.x = this.wc[0] + cos(a) * o.r; o.z = this.wc[1] + sin(a) * o.r; const j = ((a / 2 / PI) % 1 + 1) % 1 * o.hs.length, i = floor(j), h0 = o.hs[i], h1 = o.hs[(i + 1) % o.hs.length]; o.y = this.wy + h0 + (h1 - h0) * (j - i) + sin(t * .11 + o.a * 5) * 14; o.yaw = Math.atan2(-sin(a), -cos(a)); }
    for (const s of this.sets) { let n = 0; for (const o of s.list) { const x = cam.x + wrap(o.x - cam.x), z = cam.z + wrap(o.z - cam.z), d = hypot(x - cam.x, z - cam.z); o.wx = x; o.wz = z; if (d > s.far || n >= s.n) continue; sph.center.set(x, o.y, z); sph.radius = s.far > 3000 ? 150 * o.s : 30 * max(1, o.s * .4); if (!frus.intersectsSphere(sph) && d > 260) continue; s.a.iP.setXYZW(n, x, o.y, z, o.s); s.a.iR.setXYZW(n, o.yaw, o.ph, o.amp, s.id + (n % 7) * .006); n++; } s.g.instanceCount = n; s.me.visible = n > 0; s.a.iP.needsUpdate = s.a.iR.needsUpdate = true; }
  }
  // 会挡路的只有沙鲸和火箭
  dist(x, y, z) { let d = 1e3; for (const o of this.wh) { const dx = wrap(x - o.x), dz = wrap(z - o.z), c = cos(o.yaw), s = sin(o.yaw), u = dx * c + dz * s, w = -dx * s + dz * c, k = hypot(u / 12, (y - o.y) / 10, w / 46) / o.s; if (k < 4) d = min(d, (k - 1) * 10 * o.s); } { const o = this.rk, dx = wrap(x - o.x), dz = wrap(z - o.z), c = cos(o.yaw), s = sin(o.yaw), u = (dx * c + dz * s) / o.s, w = (-dx * s + dz * c) / o.s, v = (y - o.y) / o.s + 3, ax = sin(.62), ay = cos(.62), q = clamp(u * ax + v * ay, 0, 98); d = min(d, (hypot(u - ax * q, v - ay * q, w) - 15.5) * o.s); } return d; }
}
