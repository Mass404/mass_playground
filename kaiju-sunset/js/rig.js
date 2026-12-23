// The two giants. Each body is sculpted as one smooth skin from round shapes that melt into each other,
// hung on a small skeleton, and posed by saying where hands and feet should be.
import * as THREE from '../vendor/three.module.js';
import { M } from './engine.js';
import { rgb, clamp } from './build.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), hyp = Math.hypot;

// ------------------------------------------------------------------ sculpting: distance to the shapes, then a skin around them
const dist = (p, x, y, z) => {
  if (p.r) { const [rx, ry, rz] = p.r, X = x - p.a[0], Y = y - p.a[1], Z = z - p.a[2], k0 = hyp(X / rx, Y / ry, Z / rz), k1 = hyp(X / rx / rx, Y / ry / ry, Z / rz / rz); return k1 < 1e-6 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1; }
  const [ax, ay, az] = p.a, bx = p.b[0] - ax, by = p.b[1] - ay, bz = p.b[2] - az, X = x - ax, Y = y - ay, Z = z - az, t = clamp((X * bx + Y * by + Z * bz) / (bx * bx + by * by + bz * bz)); return hyp(X - bx * t, Y - by * t, Z - bz * t) - (p.ra + (p.rb - p.ra) * t);
};
const melt = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };

export function sculpt(parts, cell, bones) {
  const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const p of parts) for (const c of [p.a, p.b || p.a]) for (let i = 0; i < 3; i++) { const r = p.r ? p.r[i] : Math.max(p.ra, p.rb); lo[i] = Math.min(lo[i], c[i] - r - .12); hi[i] = Math.max(hi[i], c[i] + r + .12); }
  const n = lo.map((l, i) => Math.ceil((hi[i] - l) / cell) + 1), [nx, ny, nz] = n, F = new Float32Array(nx * ny * nz).fill(9), at = (i, j, k) => (k * ny + j) * nx + i;
  const field = (x, y, z, list = parts) => { let d = 9; for (const p of list) { const e = dist(p, x, y, z); d = p.cut ? Math.max(d, -e) : melt(d, e, p.k || .14); } return d; };
  const B = 5, rad = B * cell * .9; // skip blocks that are far from the surface, and in near ones only look at the shapes nearby
  for (let K = 0; K < nz; K += B) for (let J = 0; J < ny; J += B) for (let I = 0; I < nx; I += B) {
    const x = lo[0] + (I + B / 2) * cell, y = lo[1] + (J + B / 2) * cell, z = lo[2] + (K + B / 2) * cell, near = parts.filter((p) => dist(p, x, y, z) < rad + .32), d = field(x, y, z); if (d > rad + .1) continue; const list = d < -rad - .1 ? null : near;
    for (let k = K; k < Math.min(K + B, nz); k++) for (let j = J; j < Math.min(J + B, ny); j++) for (let i = I; i < Math.min(I + B, nx); i++) F[at(i, j, k)] = list ? field(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell, list) : -9;
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), P = [], N = [], idx = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = 0, sx = 0, sy = 0, sz = 0, inside = 0; const v = []; for (let m = 0; m < 8; m++) { v[m] = F[at(i + (m & 1), j + (m >> 1 & 1), k + (m >> 2))]; if (v[m] < 0) inside++; } if (!inside || inside === 8) continue;
    for (const [a, b] of EDGES) if (v[a] < 0 !== v[b] < 0) { const t = clamp(v[a] / (v[a] - v[b]), .05, .95), A = [a & 1, a >> 1 & 1, a >> 2], D = [b & 1, b >> 1 & 1, b >> 2]; sx += A[0] + (D[0] - A[0]) * t; sy += A[1] + (D[1] - A[1]) * t; sz += A[2] + (D[2] - A[2]) * t; c++; }
    const x = lo[0] + (i + sx / c) * cell, y = lo[1] + (j + sy / c) * cell, z = lo[2] + (k + sz / c) * cell, e = cell * .6; id[at(i, j, k)] = P.length / 3; P.push(x, y, z);
    const near = parts.filter((p) => dist(p, x, y, z) < .4), g = V(field(x + e, y, z, near) - field(x - e, y, z, near), field(x, y + e, z, near) - field(x, y - e, z, near), field(x, y, z + e, near) - field(x, y, z - e, near)).normalize(); N.push(g.x, g.y, g.z);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = F[at(i, j, k)] < 0; if (s !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s); if (s !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  const bi = [], bw = []; for (let i = 0; i < P.length; i += 3) { // every point follows the bones it is closest to, never one of the other side
    const w = {}; for (const p of parts) { if (p.cut) continue; const sgn = bones[p.bone]?.side || 0; if (sgn && P[i] * sgn < -.015) continue; const d = dist(p, P[i], P[i + 1], P[i + 2]); w[p.bone] = Math.min(w[p.bone] ?? 9, d); }
    const l = Object.entries(w).sort((a, b) => a[1] - b[1]).slice(0, 4), m = l[0][1]; let t = 0; const q = l.map(([, d]) => { const e = Math.exp(-(d - m) / .055); t += e; return e; }); for (let j = 0; j < 4; j++) { bi.push(l[j] ? +l[j][0] : 0); bw.push(l[j] ? q[j] / t : 0); }
  }
  return { P, N, idx, bi, bw };
}
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

// A skinned mesh: sculpted skins plus hard pieces (horns, claws, eyes) that each ride on one bone.
export class Body {
  constructor() { this.a = { position: [], normal: [], aL: [], aO: [], aC: [], aM: [], aB: [], aW: [] }; this.i = []; }
  skin(s, m, color = '#ffffff') { const A = this.a, o = A.position.length / 3, c = rgb(color); for (let i = 0; i < s.P.length / 3; i++) { const p = s.P.slice(i * 3, i * 3 + 3), n = s.N.slice(i * 3, i * 3 + 3); A.position.push(...p); A.aL.push(...p); A.normal.push(...n); A.aO.push(...n); A.aC.push(...c); A.aM.push(M[m], 0, 0, 1); } A.aB.push(...s.bi); A.aW.push(...s.bw); for (const i of s.idx) this.i.push(i + o); return this; }
  hard(b, bone) { const A = this.a, B = b.a, o = A.position.length / 3, n = B.position.length / 3; for (const k of ['position', 'normal', 'aO', 'aC', 'aM']) for (const v of B[k]) A[k].push(v); const bindL = B.aM; for (let i = 0; i < n; i++) { const spine = bindL[i * 4] === M.spine; for (let j = 0; j < 3; j++) A.aL.push(spine ? B.position[i * 3 + j] : B.aL[i * 3 + j]); A.aB.push(bone, 0, 0, 0); A.aW.push(1, 0, 0, 0); this.i.push(o + i); } return this; }
  geometry() { const g = new THREE.BufferGeometry(); for (const [k, v] of Object.entries(this.a)) g.setAttribute(k, new THREE.Float32BufferAttribute(v, { aM: 4, aB: 4, aW: 4 }[k] || 3)); g.setIndex(this.i); return g; }
}

// ------------------------------------------------------------------ skeleton
const X = V(), Y = V(), Z = V();
const frame = (o, dir, ref) => { Y.copy(dir).normalize(); Z.copy(ref).addScaledVector(Y, -ref.dot(Y)); if (Z.lengthSq() < 1e-6) Z.set(Y.y, -Y.x, .01); Z.normalize(); X.crossVectors(Y, Z); return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(o); };
const E = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')), mk = (o, q) => new THREE.Matrix4().makeRotationFromQuaternion(q).setPosition(o);
function bend(A, T, l1, l2, pole) { // two bones from A reaching for T, elbow towards the pole
  const d = T.clone().sub(A); let l = d.length(); const m = (l1 + l2) * .999, mn = Math.abs(l1 - l2) + .02; if (l > m) { d.multiplyScalar(m / l); l = m; } else if (l < mn) { d.multiplyScalar(mn / Math.max(l, 1e-4)); l = mn; } const u = d.clone().normalize(), c = (l1 * l1 + l * l - l2 * l2) / (2 * l1 * l), s = Math.sqrt(Math.max(0, 1 - c * c)), o = pole.clone().addScaledVector(u, -pole.dot(u)); if (o.lengthSq() < 1e-6) o.set(0, 1, 0); o.normalize(); return { mid: A.clone().addScaledVector(u, l1 * c).addScaledVector(o, l1 * s), end: A.clone().add(d), out: o };
}
// bones: 0 pelvis 1 spine 2 chest 3 head 4 jaw | 5 6 7 left arm 8 9 10 right arm | 11 12 13 left leg 14 15 16 right leg | 17.. tail or scarf
export const TAIL = 17;
export class Rig {
  constructor(j) {
    this.j = j; this.sides = Array.from({ length: 26 }, (_, i) => ({ side: (i > 4 && i < 8) || (i > 10 && i < 14) ? 1 : (i > 7 && i < 11) || (i > 13 && i < 17) ? -1 : 0 })); const v = (k) => V(...j[k]), I = new THREE.Quaternion();
    this.la = [v('sh').distanceTo(v('el')), v('el').distanceTo(v('wr'))]; this.ll = [v('hip').distanceTo(v('kn')), v('kn').distanceTo(v('an'))]; this.hip = j.pel[1];
    const f = []; f[0] = mk(v('pel'), I); f[1] = mk(v('spi'), I); f[2] = mk(v('che'), I); f[3] = mk(v('hea'), I); f[4] = mk(v('jaw'), I);
    for (const s of [1, -1]) { const m = (k) => { const q = v(k); q.x *= s; return q; }, a = s > 0 ? 5 : 8, l = s > 0 ? 11 : 14, rf = V(...(j.elbow || [0, 0, -1])); f[a] = frame(m('sh'), m('el').sub(m('sh')), rf); f[a + 1] = frame(m('el'), m('wr').sub(m('el')), rf); f[a + 2] = frame(m('wr'), m('wr').sub(m('el')), rf); f[l] = frame(m('hip'), m('kn').sub(m('hip')), V(0, 0, 1)); f[l + 1] = frame(m('kn'), m('an').sub(m('kn')), V(0, 0, 1)); f[l + 2] = mk(m('an'), I); }
    j.chain.slice(0, -1).forEach((p, i) => { f[TAIL + i] = frame(V(...p), V(...j.chain[i + 1]).sub(V(...p)), V(0, 1, 0)); }); this.links = j.chain.slice(0, -1).map((p, i) => V(...p).distanceTo(V(...j.chain[i + 1])));
    this.bind = f; this.inv = f.map((m) => m.clone().invert()); this.out = Array.from({ length: 26 }, () => new THREE.Matrix4()); this.f = f.map((m) => m.clone());
  }
  // where a hand, foot or any point of a bone is now
  spot(bone, p, bindSpace = true) { return bindSpace ? V(...p).applyMatrix4(this.out[bone]) : V(...p).applyMatrix4(this.f[bone]); }
  solve(p, chain) { // p: a pose, see story.js; chain(i, base, q) gives the direction of link i of the tail or the scarf
    const j = this.j, f = this.f, off = (a, b) => V(j[a][0] - j[b][0], j[a][1] - j[b][1], j[a][2] - j[b][2]), q0 = E(p.rx, p.yaw, p.rz), P = V(p.x, p.y + this.hip + p.pel, p.z), yaw = E(0, p.yaw, 0);
    f[0] = mk(P, q0); const q1 = q0.clone().multiply(E(p.bend * .45, p.twist * .4, p.side * .45)), P1 = off('spi', 'pel').applyQuaternion(q0).add(P); f[1] = mk(P1, q1); const q2 = q1.clone().multiply(E(p.bend * .55, p.twist * .6, p.side * .55)), P2 = off('che', 'spi').applyQuaternion(q1).add(P1); f[2] = mk(P2, q2);
    const q3 = q2.clone().multiply(E(-p.bend * .7 + p.hd[0], -p.twist * .6 + p.hd[1], -p.side * .5 + p.hd[2])), P3 = off('hea', 'che').applyQuaternion(q2).add(P2); f[3] = mk(P3, q3); f[4] = mk(off('jaw', 'hea').applyQuaternion(q3).add(P3), q3.clone().multiply(E(p.jaw, 0, 0)));
    for (const s of [1, -1]) {
      const a = s > 0 ? 5 : 8, l = s > 0 ? 11 : 14, i = s > 0 ? 0 : 1, sh = off('sh', 'che'); sh.x *= s; const A = sh.applyQuaternion(q2).add(P2), T = V(...(i ? p.hr : p.hl)).applyQuaternion(q0).add(P), pole = V(s * (.55 + p.el[i] * .5), -.75 + p.el[i] * 1.2, -.45).applyQuaternion(q0), k = bend(A, T, this.la[0], this.la[1], pole);
      f[a] = frame(A, k.mid.clone().sub(A), k.out); const fd = k.end.clone().sub(k.mid); f[a + 1] = frame(k.mid, fd, k.out); f[a + 2] = frame(k.end, fd, k.out);
      const h = off('hip', 'pel'); h.x *= s; const H = h.applyQuaternion(q0).add(P), F = i ? p.wr : p.wl, kn = V(s * (.28 + (p.kn || 0)), .15, 1).applyQuaternion(q0), g = bend(H, F, this.ll[0], this.ll[1], kn);
      f[l] = frame(H, g.mid.clone().sub(H), g.out); f[l + 1] = frame(g.mid, g.end.clone().sub(g.mid), g.out); const fq = yaw.clone().slerp(q0, p.air).multiply(E(p.fp[i], s * .22, 0)); f[l + 2] = mk(g.end, fq);
    }
    const base = V(...j.chain[0]).sub(V(...j[j.chainOn])).applyQuaternion(j.chainOn === 'pel' ? q0 : q2).add(j.chainOn === 'pel' ? P : P2), c = base.clone(), up = V(0, 1, 0).applyQuaternion(j.chainOn === 'pel' ? q0 : yaw);
    this.links.forEach((n, i) => { const d = chain(i, c, q0); f[TAIL + i] = frame(c.clone(), d, up); c.addScaledVector(d.normalize(), n); });
    f.forEach((m, i) => this.out[i].multiplyMatrices(m, this.inv[i])); return this;
  }
}
