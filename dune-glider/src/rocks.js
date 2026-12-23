// 巨石和遗迹：先写成“到表面的距离”，再拉出网格；碰撞直接用同一个距离，所以能从拱门里飞过去
import * as THREE from 'three';
import { L, U, GL, FRAG, mk } from './ink.js';
import { rng } from './world.js';

const { sin, cos, abs, min, max, hypot, atan2, sqrt, PI, exp, floor, pow } = Math;
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k), clamp = (x, a, b) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const NT = (() => { const R = rng(77); return new Float32Array(32768).map(() => R() * 2 - 1); })();
function n3(x, y, z) { const i = floor(x), j = floor(y), k = floor(z); let a = x - i, b = y - j, c = z - k; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c); const h = (p, q, r) => NT[(((p & 31) * 32 + (q & 31)) * 32 + (r & 31))]; const l = (u, v, t) => u + (v - u) * t; return l(l(l(h(i, j, k), h(i + 1, j, k), a), l(h(i, j + 1, k), h(i + 1, j + 1, k), a), b), l(l(h(i, j, k + 1), h(i + 1, j, k + 1), a), l(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), a), b), c); }
const cap = (x, y, z, a, b, r0, r1) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1); return hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - mix(r0, r1, t); };
const ell = (x, y, z, a, b, c) => { const k = hypot(x / a, y / b, z / c); return k < 1e-6 ? -min(a, b, c) : (k - 1) * k / hypot(x / a / a, y / b / b, z / c / c); };
const ribs = (y, f, s) => { const t = y * f + s, u = t - floor(t); return (NT[floor(t) & 1023] * .6 + .4) * (1 - pow(abs(u * 2 - 1), 4)); }; // 一层层的岩层，厚薄不一
const flute = (c, s, y, k, seed) => 1 - abs(n3(c * k + seed, s * k + seed * .7, y * .8 + seed)) * 2.1; // 竖着侵蚀出来的沟，值越大沟越深
const mesa = (R, T, seed, fl = 1, skirt = .5) => (x, y, z) => { const r = hypot(x, z) + 1e-6, c = x / r, s = z / r, h = clamp(y / T, 0, 1.2); let q = R * (1 + .3 * n3(c * 1.5 + seed, s * 1.5, h * .8) - .16 * h); const f1 = max(0, flute(c, s, y, 3.2, seed)), f2 = max(0, flute(c, s, y * 1.6, 7.5, seed + 5)); q -= fl * R * (.24 * f1 * f1 + .09 * f2 * f2) * (1 - .5 * h); q += .02 * ribs(y + .05 * c, 7 / T * .6, seed) + skirt * R * exp(-max(y, 0) / (.17 * T)); const top = T * (1 + .3 * n3(x / R * 1.3 + seed, 3, z / R * 1.3) - .14 * f1 * f1 + .07 * n3(x / R * 4, seed, z / R * 4)); return smax(r - q, y - top, .06 * R + .02) * .62; };
const arch = (R, r, seed, sq = 1) => (x, y, z) => { const a = atan2(y / sq, x), q = hypot(x, y / sq) - R, f = max(0, 1 - abs(n3(cos(a) * 5 + seed, sin(a) * 5, z * 7)) * 2.3), side = 1 + .45 * max(0, -cos(a)) * (1 - y * .4), th = r * side * (1 + .5 * abs(cos(a)) ** 3 + .42 * n3(cos(a) * 2.6 + seed, sin(a) * 2.6, 2) - .3 * f * f) + .7 * r * exp(-max(y, 0) / .09); return (hypot(q, z * (1 - .2 * sin(max(a, 0)))) - th) * .62; };

// 每个：f 距离函数（底面在 y=0，往下埋一截），box 半宽、高
export const SH = {
  mesa: { f: mesa(.6, .62, 3), b: [1.15, .95, 1.15] }, wide: { f: ((a, b, c) => (x, y, z) => smin(smin(a(x + .3, y, z), b(x - .42, y, z + .18), .07), c(x - .02, y, z - .4), .06))(mesa(.46, .55, 9), mesa(.3, .95, 21), mesa(.17, .7, 33)), b: [1.25, 1.35, 1.15] },
  butte: { f: ((a, b) => (x, y, z) => smin(a(x, y, z), b(x - .26, y, z + .1), .05))(mesa(.2, 1.5, 14, 1.1, .9), mesa(.12, .95, 27, 1.1, .9)), b: [.72, 2, .62] },
  tower: { f: ((a, b, c) => (x, y, z) => smin(smin(a(x + .05 * sin(y * 2), y, z), b(x + .24, y, z - .14), .05), c(x - .2, y, z - .2), .05))(mesa(.16, 1.95, 41, 1.2, 1.1), mesa(.11, 1.35, 52, 1.2, 1.1), mesa(.09, .8, 63, 1.2, 1.2)), b: [.7, 2.55, .68] },
  spires: { f: (() => { const P = [[0, 0, 1.6, .13], [.26, .1, 1.05, .1], [-.22, .19, 1.25, .09], [.1, -.28, .78, .1], [-.32, -.16, .6, .1], [.46, -.14, .5, .08], [-.05, .42, .55, .08]]; return (x, y, z) => { let d = 9; for (const [i, [a, b, h, r]] of P.entries()) { const dx = x - a, dz = z - b, q = hypot(dx, dz) + 1e-6, f = max(0, 1 - abs(n3(dx / q * 2.6 + i * 9, dz / q * 2.6, y * 1.4)) * 2.2); const w = r * (1 + .5 * n3(i * 7, y * 5, 3) - .28 * f * f + .1 * ribs(y, 9, i * 5)); d = smin(d, cap(x, y, z, [a, -.25, b], [a * 1.16, h, b * 1.16], w * 1.9, w * .34), .06); } return d * .62; }; })(), b: [.8, 1.8, .75] },
  hoodoo: { f: (x, y, z) => { const r = hypot(x, z), k = .15 * (1 + .35 * sin(y * 9 + 1)) + .02 * ribs(y, 10, 4) + .22 * exp(-max(y, 0) / .1); let d = smax(r - k, y - .8, .05); d = smin(d, ell(x + .04, y - .88, z, .36, .15, .32), .05); return smin(d, ell(x - .05, y - 1.06, z + .03, .17, .1, .16), .03) * .7; }, b: [.55, 1.3, .55] },
  arch: { f: arch(.72, .17, 5, 1.08), b: [1.15, 1.15, .5] }, bridge: { f: ((a, b) => (x, y, z) => smin(a(x + .3, y, z - x * .18), b((x - .62) * 1.35, y * 1.35, (z - .1) * 1.35) / 1.35, .1))(arch(.62, .15, 11, .92), arch(.6, .17, 19, .8)), b: [1.4, .95, .6] },
  fin: { f: (x, y, z) => { const h = .8 + .22 * n3(x * 2.6, 1, 4) - .5 * x * x, t = .11 + .06 * n3(x * 3, y * 3, 8) + .025 * ribs(y, 10, 2) + .2 * exp(-max(y, 0) / .12); let d = smax(abs(z + .12 * sin(x * 2.4)) - t, y - h, .05); d = smax(d, abs(x) - 1.02 - .06 * n3(1, y * 4, z), .06); return smax(d, -ell(x + .28, y - .42, z, .24, .2, 1), .06) * .75; }, b: [1.25, 1.2, .5] },
  boulder: { f: (x, y, z) => { let d = ell(x, y - .22, z, .62, .46, .5) - .09 * n3(x * 3, y * 3, z * 3); d = smax(d, x * .7 + y * .6 + z * .3 - .5, .03); return smax(d, -x * .5 + y * .75 - z * .5 - .52, .03) * .85; }, b: [.8, .85, .7] },
  slab: { f: (x, y, z) => { const c = cos(.5), s = sin(.5), u = x * c + y * s, v = -x * s + y * c; return (hypot(max(abs(u) - .2 - .04 * ribs(v, 7, 6), 0), max(abs(v - .35) - .78, 0), max(abs(z) - .32, 0)) - .05 - .04 * n3(x * 4, y * 4, z * 4)) * .85; }, b: [1.0, 1.2, .55] },
  // 浮空的石头：一座倒过来的山，底下垂着石柱，上面立着塔
  isle: { f: ((up, P) => (x, y, z) => { const r = hypot(x, z) + 1e-6, c = x / r, s = z / r, h = clamp(-y / .95, 0, 1), f = max(0, flute(c, s, y, 3.4, 4)), R = .66 * (1 + .34 * n3(c * 1.6 + 4, s * 1.6, h * 1.5)) * (1 - .3 * f * f); let d = smax(r - R * pow(1 - h, .62) - .025 * ribs(y, 8, 3), max(y - .04 - .09 * n3(x * 4, 1, z * 4), -y - .95), .07) * .6; for (const [a, b, l, w] of P) { const q = hypot(x - a, z - b) - w * (1 + .4 * n3(a * 9, y * 6, b * 9)) * clamp((y + l) / l * 1.3 + .12, .1, 1.2); d = smin(d, max(q, -y - l, y) * .6, .06); } return smin(d, max(up(x + .16, y, z - .05), (-.06 - y) * .62), .05); })(mesa(.17, .62, 71, 1.1, .8), [[.2, .12, 1.05, .1], [-.24, -.1, .86, .09], [.05, -.26, .98, .08], [-.12, .26, .7, .08]]), b: [1.0, .95, 1.0], lo: -1.15 },
  // 半埋在沙里的石面：闭着眼，戴一顶高帽
  face: { f: (x, y, z) => { y += .13; const ax = abs(x);
    let d = ell(x, y - .56, z, .4, .5, .4); d = smin(d, ell(x, y - .2, z - .1, .25, .24, .27), .2); d = smin(d, max(hypot(x, z + .08) - .27, abs(y - .02) - .3) * .8, .12); // 头、下巴、脖子
    d = smin(d, ell(ax - .2, y - .43, z - .22, .13, .11, .13), .08); d = smax(d, -ell(ax - .165, y - .6, z - .42, .135, .075, .115), .05); // 颧骨、眼窝
    d = smin(d, ell(ax - .165, y - .59, z - .3, .115, .052, .085), .015); d = smax(d, -cap(ax, y, z, [.07, .565, .42], [.265, .572, .335], .016, .012), .012); // 眼皮和闭着的那道缝
    d = smin(d, cap(ax, y, z, [.045, .7, .375], [.29, .7, .27], .036, .024), .03); // 眉骨
    d = smin(d, cap(x, y, z, [0, .72, .37], [0, .43, .5], .034, .058), .04); d = smin(d, ell(ax - .062, y - .405, z - .43, .046, .036, .06), .02); // 鼻
    d = smin(d, ell(x, y - .285, z - .385, .125, .032, .075), .012); d = smin(d, ell(x, y - .225, z - .38, .1, .036, .075), .012); d = smax(d, -cap(ax, y, z, [0, .256, .47], [.13, .262, .4], .011, .009), .01); d = smin(d, ell(x, y - .1, z - .32, .1, .07, .08), .06); // 嘴、下巴尖
    d = smin(d, ell(ax - .4, y - .52, z + .03, .05, .17, .1), .03); d = smin(d, cap(ax, y, z, [.41, .36, -.02], [.42, .18, -.02], .035, .05), .02); // 耳朵、耳坠
    const hy = clamp((y - .78) / .9, 0, 1), st = y * 11, k = st - floor(st); d = smin(d, max(hypot(x, z + .05 + hy * .1) - mix(.445, .1, pow(hy, .8)) - .02 * (1 - pow(abs(k * 2 - 1), 6)), max(.79 + .1 * z - y, y - 1.62)) * .8, .012); return smin(d, ell(x, y - 1.68, z + .16, .1, .13, .1), .02) * .8; }, b: [.62, 1.72, .7], n: 120 },
  // 巨兽的肋骨
  bones: { f: (x, y, z) => { let d = cap(x, y, z, [-1.15, .52, 0], [.95, .66, 0], .035, .06); for (let i = 0; i < 7; i++) { const X = -.95 + i * .3, s = .36 + .22 * sin((i + .8) * .42), c = .6 + i * .015, u = x - X - .1 * (c - y), h = hypot(z, (y - c + s) * 1); const a = atan2(y - (c - s), abs(z)); const th = .028 + .03 * max(0, sin(a)); d = smin(d, a > -1.1 ? hypot(h - s, u) - th : 9, .035); } const u = x - 1.25; d = smin(d, ell(u, y - .55, z, .34, .2, .2), .06); d = smax(d, -ell(u - .1, y - .62, abs(z) - .16, .1, .075, .09), .03); return smin(d, ell(u - .3, y - .46, z, .2, .09, .1), .08) * .7; }, b: [1.65, 1.1, .75], n: 100 },
};

// 从距离场拉网格：每个跨过表面的小格放一个点
function net(s, n) {
  const [bx, by, bz] = s.b, lo = s.lo ?? -.16, c = 2 * max(bx, bz, (by - lo) / 2) / n, X = Math.ceil(2 * bx / c) + 2, Y = Math.ceil((by - lo) / c) + 2, Z = Math.ceil(2 * bz / c) + 2, F = new Float32Array(X * Y * Z).fill(9), f = s.f, B = 4;
  for (let k = 0; k < Z; k += B) for (let j = 0; j < Y; j += B) for (let i = 0; i < X; i += B) { const m = f(-bx + (i + B / 2) * c, lo + (j + B / 2) * c, -bz + (k + B / 2) * c); if (abs(m) > c * B * 1.9) { for (let r = k; r < min(Z, k + B); r++) for (let q = j; q < min(Y, j + B); q++) for (let p = i; p < min(X, i + B); p++) F[(r * Y + q) * X + p] = m; continue; } for (let r = k; r < min(Z, k + B); r++) for (let q = j; q < min(Y, j + B); q++) for (let p = i; p < min(X, i + B); p++) F[(r * Y + q) * X + p] = f(-bx + p * c, lo + q * c, -bz + r * c); }
  const id = new Int32Array(X * Y * Z).fill(-1), P = [], Nn = [], I = [], C = [], A = []; for (let q = 0; q < 8; q++) C.push([q & 1, q >> 1 & 1, q >> 2]);
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) { const o = (k * Y + j) * X + i; let m = 0; const v = C.map(([a, b, d], q) => { const x = F[o + a + b * X + d * X * Y]; if (x < 0) m |= 1 << q; return x; }); if (m === 0 || m === 255) continue; let sx = 0, sy = 0, sz = 0, w = 0;
    for (let a = 0; a < 8; a++) for (const e of [1, 2, 4]) { const b = a | e; if (b === a || (m >> a & 1) === (m >> b & 1)) continue; const t = v[a] / (v[a] - v[b]); sx += C[a][0] + (C[b][0] - C[a][0]) * t; sy += C[a][1] + (C[b][1] - C[a][1]) * t; sz += C[a][2] + (C[b][2] - C[a][2]) * t; w++; }
    const x = -bx + (i + sx / w) * c, y = lo + (j + sy / w) * c, z = -bz + (k + sz / w) * c, e = c * .7; id[o] = P.length / 3; P.push(x, y, z); let gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e); const l = hypot(gx, gy, gz) || 1; Nn.push(gx / l, gy / l, gz / l); A.push(min(1, max(0, (f(x + gx / l * .09, y + gy / l * .09, z + gz / l * .09) - f(x, y, z)) / .055))); }
  const D = [[1, X, X * Y], [X, X * Y, 1], [X * Y, 1, X]];
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) { const o = (k * Y + j) * X + i; for (const [d, u, v] of D) { const a = F[o] < 0; if (a === F[o + d] < 0) continue; const q = [id[o], id[o - u], id[o - u - v], id[o - v]]; if (q.some((t) => t < 0)) continue; a ? I.push(q[0], q[1], q[2], q[0], q[2], q[3]) : I.push(q[0], q[2], q[1], q[0], q[3], q[2]); } }
  return { P, N: Nn, I, A };
}
export function geo({ P, N, I, A }, M) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); if (A) g.setAttribute('aAO', new THREE.Float32BufferAttribute(A, 1)); if (M) g.setAttribute('aMat', new THREE.Float32BufferAttribute(M, 1)); if (I) g.setIndex(I); return g; }

const VERT = `${GL} in vec4 iP; in vec4 iR; varying vec3 vP,vN,vL; varying vec4 vI;
#ifdef TOWER
in float aMat; varying float vM;
#else
in float aAO; varying float vA;
#endif
void main(){ float c=cos(iR.x),s=sin(iR.x); mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c); vec3 p=position*iP.w; vL=p; vI=iR; vN=R*normal; vP=iP.xyz+R*p;
#ifdef TOWER
vM=aMat;
#else
vA=aAO;
#endif
gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const FR = `${FRAG} varying vec3 vN,vL; varying vec4 vI;
#ifdef TOWER
varying float vM;
#else
varying float vA;
#endif
uniform vec3 uInk; uniform float uStar;
// 石面的起伏：竖着拉长、左右乱晃的沟
float F(vec2 q,float f){ return nz(vec2(q.x*f+(nz(q*f*vec2(.5,.3)+3.)-.5)*1.7,q.y*f*.2)); }
float B(vec3 p,float z,float f){ return z<.01?F(p.zy,f):z>.99?F(p.xy+37.,f):mix(F(p.zy,f),F(p.xy+37.,f),z); }
float iso(float v,float px){ float t=v-floor(v+.5); return 1.-sm(px*.5,px*.5+1.,abs(t)/max(fwidth(v),1e-4)); }
void main(){ vec3 n=normalize(vN); float ds=distance(vP,uCam); float d=dot(n,uSun); float s=shade(vP,n)*step(.02,d); float hf=step(.42,d+(nx(vL.xz*.12+vL.y*.1)-.5)*.22); float id,w,k=0.; vec3 c;
#ifdef TOWER
  vec3 b=vM<.5?vec3(.98,.94,.86):vM<1.5?vec3(.33,.66,.64):vM<2.5?vec3(.9,.42,.34):vM<3.5?vec3(1.,.86,.5):vec3(.2,.17,.3);
  vec3 lt=uSand[0]/max(max(uSand[0].r,uSand[0].g),uSand[0].b),dk=uSand[2]*1.02; c=mix(b*mix(vec3(1.),lt,.6)*.93,b*mix(vec3(1.),lt,.6),hf); c=mix(b*dk,c,s);
  if(vM>2.5&&vM<3.5) c=mix(c,vec3(1.,.95,.72),vI.z);
  if(vM>3.5) c=mix(c,vec3(1.,.8,.42),sm(.15,.5,uStar)*step(.3,h21(floor(vL.xz*.2)+floor(vL.y*.12)))); // 天黑了，窗子一扇扇亮起来
  float a=atan(vL.z,vL.x)*max(length(vL.xz),.5); float h=hatch(a,1.6,9.,.7,id,w); k=h*(1.-s)*.4;
  put(c,k,n,vI.y+vM*.037);
#else
  // 莫比斯的石头：一种颜色，靠竖着的沟、沟里的暗、明暗交界处的一排排短线
  float wp=ds*uPx; vec3 q=vL+vI.y*311.; vec3 an=abs(vec3(n.x*cos(vI.x)-n.z*sin(vI.x),n.y,n.x*sin(vI.x)+n.z*cos(vI.x))); float zz=sm(.3,.7,an.z/(an.x+an.z+1e-3)); vec3 sl=vec3(uSun.x*cos(vI.x)-uSun.z*sin(vI.x),uSun.y,uSun.x*sin(vI.x)+uSun.z*cos(vI.x)); float soft=vI.w>.5?.3:1.;
  float b1=B(q,zz,.052),b2=B(q,zz,.15); float r1=b1-B(q+sl*5.,zz,.052),r2=b2-B(q+sl*1.8,zz,.15); float fine=sm(.9,.25,wp);
  float dd=d+soft*(r1*1.5+r2*1.1*fine)*(1.-.6*sm(.7,.95,n.y)); s*=step(.05,dd); hf=step(.46,dd);
  float hgt=vL.y; vec3 r0=uRock[0],r1c=uRock[1],r2c=uRock[2]; if(vI.w>.5){ r0=mix(uRock[0],uSand[0],.4); }
  r0=mix(r0,uSand[1],.55*exp(-max(hgt,0.)/30.)); r0=mix(r0,mix(uRock[1],uRock[2],.25),.3*sm(.5,.85,nz(q.zy*.014+q.x*.012+40.))); r1c=mix(r1c,uSand[0],.35*exp(-max(hgt,0.)/18.)); r0=mix(r0,uRock[1],.22*nz(q.xy*.012+q.z*.01)); r0=mix(r0,uSalt,.3*sm(.72,.9,n.y));
  c=mix(r1c,r0,hf); float cav=(1.-vA)*.8+(.5-b1)*.7+(.5-b2)*.35*fine; r2c=mix(r2c,uInk,.42*step(.62,cav)); c=mix(r2c,c,s); if(s>.5) c=mix(c,mix(uRock[2],uRock[1],.35),step(.8,cav)*.85);
  // 线：沟的走向，两层粗细；近了才有细的
  float near=exp(-ds/1500.); float m1=nz(q.zy*.021+q.x*.017+5.),m2=nz(q.xy*vec2(.05,.03)+q.z*.04);
  float cl=sm(.16,.05,wp); if(cl>0.){ float b3=B(q,zz,.42); k=max(k,iso((b3-.5)*1.2,.6)*sm(.52,.6,nz(q.zy*.09+q.x*.05))*cl*.7*soft); }
  k=max(k,max(iso((b1-.5)*1.4,.9),iso((b1-.36)*1.4,.6)*.7)*sm(.3,.38,m1)*.8*soft); k=max(k,iso((b2-.5)*1.3,.7)*sm(.44,.52,m2)*fine*mix(.8,.55,s)*soft);
  // 短线：越靠近暗处越密
  float tone=s>.5?.14+.86*sm(.66,.14,dd):.55; float ts=wp*13.,l0=floor(log2(max(ts,.5))); float cs=exp2(l0+1.); vec2 uv=zz>.5?q.xy:q.zy; uv.y*=.62; vec2 ci=floor(uv/cs),cf=fract(uv/cs)-.5; float h=h21(ci+l0*13.); vec2 of=(vec2(h11(h*91.),h11(h*47.))-.5)*.35; vec2 e=cf-of; float gp=nz(ci*.16+9.); tone*=sm(.25,.62,gp)*1.25; float ang=(h11(h*17.)-.5)*.35+(nz(ci*.07+50.)-.5)*2.2; e=vec2(e.x*cos(ang)-e.y*sin(ang),e.x*sin(ang)+e.y*cos(ang)); float tk=length(vec2(e.x,max(abs(e.y)-.17,0.)))*cs/wp; k=max(k,(1.-sm(.35,1.2,tk))*step(1.-tone*.8,h)*mix(.5,.7,s)*(1.-.7*sm(.6,.8,n.y))*(vI.w>.5?.6:1.));
  k*=mix(1.,.5,1.-near);
  put(c,k,n,vI.y);
#endif
}`;

// 车削出来的塔：灯塔和穹顶小城
function lathe(prof, seg = 20, x0 = 0, z0 = 0, out = { P: [], N: [], I: [], M: [] }) {
  for (let i = 0; i < prof.length - 1; i++) { const [r0, y0, m] = prof[i], [r1, y1] = prof[i + 1]; if (r0 === r1 && y0 === y1) continue; const l = hypot(r1 - r0, y1 - y0), nr = (y1 - y0) / l, ny = -(r1 - r0) / l, b = out.P.length / 3; for (let j = 0; j <= seg; j++) { const a = j / seg * PI * 2, c = cos(a), s = sin(a); out.P.push(x0 + c * r0, y0, z0 + s * r0, x0 + c * r1, y1, z0 + s * r1); out.N.push(c * nr, ny, s * nr, c * nr, ny, s * nr); out.M.push(m, m); if (j < seg) { const k = b + j * 2; out.I.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } } } return out;
}
const dome = (r, y, m, k = 1.35) => { const o = []; for (let i = 0; i <= 9; i++) { const t = i / 9, a = t * PI * .5; o.push([r * cos(a) * (1 + .16 * sin(t * PI) * (k > 1.2 ? 1 : 0)), y + r * k * sin(a), m]); } o.push([.15, y + r * k, 2], [.12, y + r * (k + .9), 2], [0, y + r * (k + 1), 2]); return o; };
const lampTower = () => { const o = lathe([[13, -14, 0], [8.5, 3, 0], [7, 8, 2], [6.6, 10, 0], [4.2, 52, 0], [3.7, 66, 1], [4.6, 67, 1], [4.6, 69, 1], [3.4, 70, 0], [2.7, 104, 0], [5.6, 109, 2], [6.2, 111, 2], [6.2, 112.5, 2], [3.2, 113, 0], [3.2, 114, 0]], 18); lathe([[3.2, 114, 3], [4.6, 117, 3], [4.6, 122, 3], [3.2, 125, 3]], 14, 0, 0, o); lathe([[5.4, 125, 1], [3.4, 130, 1], [1, 136, 1], [.35, 139, 1], [.3, 156, 2], [0, 158, 2]], 14, 0, 0, o); for (let k = 0; k < 3; k++) { const a = k * 2.094 + .5; lathe([[2.3, -14, 0], [1.6, 26, 0], [2.4, 27, 2], [2.4, 28, 2], ...dome(2.1, 28, 1)], 10, cos(a) * 12, sin(a) * 12, o); } return o; };
export const CITY = [[0, 0, 15, 92], [30, 8, 10, 62], [-27, 14, 11, 70], [9, -31, 9, 50], [-15, -27, 8, 78], [26, -24, 7, 38], [-44, -6, 7, 34], [48, -8, 6, 30], [18, 38, 9, 44], [-22, 42, 8, 30], [-52, 24, 6, 22], [44, 30, 6, 24]];
const city = () => { const o = { P: [], N: [], I: [], M: [] }, R = rng(31); for (const [x, z, r, h] of CITY) { const m = R() < .5 ? 1 : R() < .5 ? 2 : 0; lathe([[r * 1.35, -16, 0], [r * 1.1, 4, 0], [r * .94, h * .5, 0], [r * 1.02, h * .5 + 1, 2], [r * 1.02, h * .5 + 3, 2], [r * .84, h * .5 + 4, 0], [r * .8, h - 2, 0], [r * 1.08, h, 0], [r * 1.08, h + 1.6, m], [r * .82, h + 2, m], ...dome(r * .82, h + 2, m)], 18, x, z, o);
    for (let j = 0; j < 7; j++) { const a = R() * 6.28, y = 6 + R() * (h - 14), q = r * (y < h * .5 ? mix(1.1, .94, y / h / .5) : .83) + .06, w = .9 + R() * .8, b = o.P.length / 3, c = cos(a), s = sin(a), tx = -s, tz = c; for (const [u, v] of [[-w, 0], [w, 0], [w, 3.4], [0, 4.6], [-w, 3.4]]) { o.P.push(x + c * q + tx * u, y + v, z + s * q + tz * u); o.N.push(c, 0, s); o.M.push(4); } o.I.push(b, b + 2, b + 1, b, b + 3, b + 2, b, b + 4, b + 3); } } return o; };

const wrap = (d) => d - L * Math.round(d / L);
export class Rocks {
  constructor(world, items, q) {
    this.items = items; this.group = new THREE.Group(); this.kinds = {}; const mat = mk(VERT, FR), mt = mk(VERT, FR, { defines: { TOWER: 1 }, side: THREE.DoubleSide }); mt.uniforms = { ...U };
    const add = (g, capn, m) => { const a = {}; for (const k of ['iP', 'iR']) { a[k] = new THREE.InstancedBufferAttribute(new Float32Array(capn * 4), 4); a[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a[k]); } g.instanceCount = 0; const me = new THREE.Mesh(g, m); me.frustumCulled = false; this.group.add(me); return { g, a, me, cap: capn, n: 0 }; };
    for (const [k, s] of Object.entries(SH)) { const n = (s.n || (k === 'boulder' || k === 'slab' ? 26 : 60)) * q; this.kinds[k] = k === 'boulder' || k === 'slab' ? [add(geo(net(s, n)), 60, mat), add(geo(net(s, 10)), 420, mat)] : [add(geo(net(s, n)), 40, mat), add(geo(net(s, n * .42)), 120, mat)]; }
    for (const [k, f] of [['lamp', lampTower], ['city', city]]) { const o = f(), g = geo(o, o.M); this.kinds[k] = [add(g, 9, mt)]; this.kinds[k][1] = this.kinds[k][0]; }
    for (const [i, t] of items.entries()) { t.id = .05 + ((i * .6180339) % 1) * .85; t.y ??= world.at(t.x, t.z) - (t.k === 'boulder' ? .1 : .07) * t.s; t.c = cos(t.r); t.sn = sin(t.r); const b = SH[t.k]?.b; t.R = b ? t.s * hypot(b[0], b[1], b[2]) : 170 * (t.m || 1); }
    this.near = [];
  }
  // 挑出看得见的，近的用细模
  cull(cam, frus, sph) {
    for (const K of Object.values(this.kinds)) for (const m of K) m.n = 0; this.near.length = 0; const cx = cam.x, cz = cam.z;
    for (const t of this.items) { const dx = wrap(t.x - cx), dz = wrap(t.z - cz), d = hypot(dx, dz), x = cx + dx, z = cz + dz; t.wx = x; t.wz = z; if (d < t.R + 160) this.near.push(t); if (d - t.R > (t.s < 30 ? t.s * 95 : 3950)) continue; sph.center.set(x, t.y + t.R * .4, z); sph.radius = t.R + (d < 1500 ? 420 : 60); if (!frus.intersectsSphere(sph)) continue; const M = this.kinds[t.k][d > t.R * 3.4 + (t.s < 30 ? 0 : 260) ? 1 : 0]; if (M.n >= M.cap) continue; const i = M.n++; M.a.iP.setXYZW(i, x, t.y, z, SH[t.k] ? t.s : t.m || 1); M.a.iR.setXYZW(i, t.r, t.id, t.glow || 0, t.k === 'face' ? 1 : 0); }
    for (const K of Object.values(this.kinds)) for (const m of K) { m.g.instanceCount = m.n; m.me.visible = m.n > 0; m.a.iP.needsUpdate = m.a.iR.needsUpdate = true; }
  }
  probe(x, y, z) { const near = this.near; this.near = this.items.filter((t) => { t.wx = x + wrap(t.x - x); t.wz = z + wrap(t.z - z); return hypot(t.wx - x, t.wz - z) < t.R + 80; }); const d = this.dist(x, y, z); this.near = near; return d; }
  // 到最近石头的距离
  dist(x, y, z) { let d = this.extra ? this.extra(x, y, z) : 1e3; for (const t of this.near) { const dx = x - t.wx, dz = z - t.wz, dy = y - t.y; if (t.k === 'lamp') { d = min(d, max(hypot(dx, dz) - mix(9, 3, clamp(dy / 110, 0, 1)), dy - 135)); continue; } if (t.k === 'city') { d = min(d, max(hypot(dx, dz) - 44 * t.m, dy - 96 * t.m)); continue; } const k = 1 / t.s, s = SH[t.k], u = (dx * t.c - dz * t.sn) * k, w = (dx * t.sn + dz * t.c) * k, v = dy * k; const q = hypot(max(abs(u) - s.b[0], 0), max(v - s.b[1], 0), max(abs(w) - s.b[2], 0)); d = min(d, (q > .3 ? q : s.f(u, v, w)) * t.s); } return d; }
}
