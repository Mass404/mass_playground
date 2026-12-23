import * as THREE from '../vendor/three.module.js';
import { M, S } from './engine.js';

export const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const h2 = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
export const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(h2(i, j), h2(i + 1, j), u), lerp(h2(i, j + 1), h2(i + 1, j + 1), u), v); };
export const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };

const cache = {}, geo = (k, f) => (cache[k] ||= (() => { const g = f(); return g.index ? g.toNonIndexed() : g; })());
const box = () => geo('box', () => new THREE.BoxGeometry(1, 1, 1));
const ball = (d) => geo('ball' + d, () => new THREE.IcosahedronGeometry(1, d));
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), UP = new THREE.Vector3(0, 1, 0);

// Collects simple shapes into one mesh.
export class Builder {
  constructor(seed = 1) { this.a = { position: [], normal: [], aL: [], aO: [], aC: [], aM: [] }; this.m = new THREE.Matrix4(); this.stack = []; this.k = seed; }
  within({ p = [0, 0, 0], r = [0, 0, 0], s = 1 }, f) { this.stack.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(s, s, s))); f(this); this.m = this.stack.pop(); return this; }
  face(f, draw) { return this.within({ r: [0, f * Math.PI / 2, 0] }, draw); } // side f of the block, seen as if it were the front
  add(g, mat, color, { p = [0, 0, 0], r = [0, 0, 0], q = null, s = [1, 1, 1], glow = 0, ink = 1, seed = null, smooth: sm = false } = {}) {
    if (g.index) g = g.toNonIndexed();
    const sc = Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s), rot = q || new THREE.Quaternion().setFromEuler(E.set(...r));
    const m = this.m.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...p), rot, sc)), nm = new THREE.Matrix3().getNormalMatrix(m), P = g.attributes.position, N = g.attributes.normal, A = this.a, c = typeof color === 'string' ? rgb(color) : color, k = seed ?? ((this.k = (this.k * 1.618 + .37) % 7));
    for (let i = 0; i < P.count; i++) {
      V.fromBufferAttribute(P, i); A.aL.push(V.x * sc.x, V.y * sc.y, V.z * sc.z); V.applyMatrix4(m); A.position.push(V.x, V.y, V.z);
      if (sm) V.fromBufferAttribute(P, i).normalize(); else V.fromBufferAttribute(N, i); A.aO.push(V.x, V.y, V.z); V.applyMatrix3(nm).normalize(); A.normal.push(V.x, V.y, V.z);
      A.aC.push(...c); A.aM.push(M[mat], glow, k, ink);
    }
    return this;
  }
  box(mat, c, s, p, o = {}) { return this.add(box(), mat, c, { ...o, s, p }); }
  cyl(mat, c, r0, r1, h, p, o = {}) { return this.add(new THREE.CylinderGeometry(r1, r0, h, o.seg || 10, 1), mat, c, { ...o, p }); }
  ball(mat, c, r, p, o = {}) { const s = o.s || [1, 1, 1]; return this.add(ball(o.d ?? 2), mat, c, { ...o, s: s.map((v) => v * r), p, smooth: true }); }
  rock(mat, c, r, p, o = {}) { const s = o.s || [1, 1, 1]; return this.add(ball(o.d ?? 0), mat, c, { ...o, s: s.map((v) => v * r), p }); }
  cone(mat, c, r, h, p, o = {}) { return this.cyl(mat, c, r, 0, h, p, o); }
  torus(mat, c, R, r, p, o = {}) { return this.add(new THREE.TorusGeometry(R, r, o.a || 6, o.seg || 20, o.arc || Math.PI * 2), mat, c, { ...o, p }); }
  limb(mat, c, a, b, r0, r1 = r0, o = {}) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length(); return this.add(new THREE.CylinderGeometry(r1, r0, l, o.seg || 6, 1), mat, c, { ...o, p: A.add(B).multiplyScalar(.5).toArray(), q: Q.clone().setFromUnitVectors(UP, d.normalize()) }); }
  prism(mat, c, w, h, d, p, o = {}) { // a gable roof, ridge along z
    const x = w / 2, z = d / 2, t = [[-x, 0, z], [x, 0, z], [0, h, z], [-x, 0, -z], [0, h, -z], [x, 0, -z], [-x, 0, -z], [-x, 0, z], [0, h, z], [-x, 0, -z], [0, h, z], [0, h, -z], [x, 0, z], [x, 0, -z], [0, h, -z], [x, 0, z], [0, h, -z], [0, h, z]];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(t.flat(), 3)); g.computeVertexNormals(); return this.add(g, mat, c, { ...o, p });
  }
  room(mat, c, [w, h, d], [x, y, z], floor = c) { // five walls, open towards +z
    const pl = (s, p, r, col) => this.add(geo('plane', () => new THREE.PlaneGeometry(1, 1)), mat, col, { s: [...s, 1], p, r, ink: .3 });
    pl([w, h], [x, y, z - d], [0, 0, 0], c); pl([d, h], [x - w / 2, y, z - d / 2], [0, Math.PI / 2, 0], c); pl([d, h], [x + w / 2, y, z - d / 2], [0, -Math.PI / 2, 0], c);
    pl([w, d], [x, y - h / 2, z - d / 2], [-Math.PI / 2, 0, 0], floor); pl([w, d], [x, y + h / 2, z - d / 2], [Math.PI / 2, 0, 0], c); return this;
  }
  crystals(at, dir, colors, n, size, r, glow = .7) {
    const d = new THREE.Vector3(...dir).normalize();
    for (let i = 0; i < n; i++) { const k = d.clone().add(new THREE.Vector3(r() - .5, r() - .5, r() - .5).multiplyScalar(1.25)).normalize(), l = size * (.45 + r() * .7), w = l * .17, c = colors[Math.floor(r() * colors.length)], q = new THREE.Quaternion().setFromUnitVectors(UP, k), o = new THREE.Vector3(...at).add(new THREE.Vector3(r() - .5, r() - .5, r() - .5).multiplyScalar(size * .55));
      this.add(new THREE.CylinderGeometry(w, w * .8, l, 5, 1), 'ice', c, { p: o.clone().addScaledVector(k, l * .4).toArray(), q, glow, ink: .5 }); this.add(new THREE.CylinderGeometry(0, w, w * 1.7, 5, 1), 'ice', c, { p: o.clone().addScaledVector(k, l * .9 + w * .85).toArray(), q, glow: glow * 1.25, ink: .5 }); }
    return this;
  }
  gift(p, s, c, rib, ry = 0) { return this.within({ p, r: [0, ry, 0], s }, () => { this.box('flat', c, [1, .8, 1], [0, .4, 0]); this.box('flat', rib, [.2, .83, 1.03], [0, .41, 0], { ink: 0 }); this.box('flat', rib, [1.03, .83, .2], [0, .41, 0], { ink: 0 }); this.ball('flat', rib, .17, [-.15, .92, 0], { d: 1 }); this.ball('flat', rib, .17, [.15, .92, 0], { d: 1 }); }); }
  person(coat, hat, { arms = [[-.24, .2, .06], [.24, .2, .06]], beard = false } = {}) {
    this.cyl('flat', '#3a2f3d', .11, .11, .08, [0, .04, 0]); this.cyl('flat', coat, .175, .1, .32, [0, .23, 0]); this.cyl('flat', '#f3f1ff', .18, .18, .045, [0, .09, 0], { ink: 0 });
    this.ball('flat', '#f6c9a4', .15, [0, .5, 0], { d: 2 }); this.box('flat', '#2a2030', [.035, .05, .03], [-.055, .51, .14], { ink: 0 }); this.box('flat', '#2a2030', [.035, .05, .03], [.055, .51, .14], { ink: 0 });
    if (beard) this.ball('flat', '#f4f4ff', .11, [0, .42, .08], { d: 1, s: [1, .9, .7] });
    this.cyl('flat', '#f3f1ff', .16, .16, .06, [0, .6, 0]); this.cone('flat', hat, .15, .3, [0, .77, 0], { seg: 8 }); this.ball('flat', '#ffffff', .05, [0, .93, 0], { d: 1 });
    arms.forEach((a, i) => { this.limb('flat', coat, [i ? .1 : -.1, .34, 0], a, .05, .045); this.ball('flat', hat, .05, a, { d: 1 }); }); return this;
  }
  lamp(p, h = 1.15) { return this.within({ p }, () => { this.cyl('flat', '#2f2c44', .1, .07, .12, [0, .06, 0], { seg: 6 }); this.limb('flat', '#3a3654', [0, 0, 0], [0, h, 0], .03); this.box('glow', '#ffd27a', [.15, .2, .15], [0, h + .1, 0], { glow: 1.5, ink: 0 }); this.cone('snow', '#eef4ff', .17, .14, [0, h + .27, 0], { seg: 6 }); this.box('flat', '#3a3654', [.18, .03, .18], [0, h - .01, 0]); this.torus('flat', '#c43a44', .07, .025, [0, h - .14, .03], { seg: 10, a: 4 }); }); }
  build(material, shadow = true) { const g = new THREE.BufferGeometry(); for (const [k, v] of Object.entries(this.a)) g.setAttribute(k, new THREE.Float32BufferAttribute(v, k === 'aM' ? 4 : 3)); const o = new THREE.Mesh(g, material); o.frustumCulled = false; o.userData.shadow = shadow; return o; }
}
