// 软体：642 个表面点 + 形状匹配 + 表面波 + 体积守恒；再细分到 2562 点，写成一块 3D 距离场给着色器用
function icosphere(level) {
  const t = (1 + Math.sqrt(5)) / 2;
  let v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
  let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  v = v.map((p) => { const l = Math.hypot(...p); return p.map((c) => c / l); });
  for (let i = 0; i < level; i++) { const s = split(v.length, f); for (const [a, b] of s.edges) { const p = [0, 1, 2].map((k) => v[a][k] + v[b][k]), l = Math.hypot(...p); v.push(p.map((c) => c / l)); } f = s.faces; }
  return { v, f };
}
function split(n, faces) {
  const map = new Map(), edges = [], opp = [], out = [];
  const mid = (a, b, c) => { const k = a < b ? a * 1e5 + b : b * 1e5 + a; let i = map.get(k); if (i === undefined) { i = edges.length; map.set(k, i); edges.push([a, b]); opp.push([]); } opp[i].push(c); return n + i; };
  for (const [a, b, c] of faces) { const x = mid(a, b, c), y = mid(b, c, a), z = mid(c, a, b); out.push([a, x, z], [b, y, x], [c, z, y], [x, y, z]); }
  return { edges, opp, faces: out };
}
export const HOVER = 1.2;
const rnd = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export class Slime {
  constructor({ eyes = [[-.27, .2, .7], [.27, .2, .7]], bubbles = 46, grid = [64, 48, 64] } = {}) { [this.gx, this.gy, this.gz] = grid;
    const { v, f } = icosphere(3), n = this.n = v.length; this.faces = new Uint16Array(f.flat());
    this.q = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const [x, y, z] = v[i], w = 1 + .035 * Math.sin(2.1 * x + 1.3 * z + .6) + .03 * Math.sin(3.1 * z - 1.7 * y); const az = Math.atan2(z, x), t = Math.min(1, Math.max(0, (-y - .02) / .8)), foot = 1 + t * t * (3 - 2 * t) * (.27 + .07 * Math.sin(az * 2 + 2.6) + .06 * Math.sin(az * 3 + 1.2) + .045 * Math.sin(az * 5 + .6)); this.q[i * 3] = x * 1.06 * w * foot; this.q[i * 3 + 1] = y * 1.0 * w; this.q[i * 3 + 2] = z * 1.02 * w * foot; }
    const m = [0, 0, 0]; for (let i = 0; i < n * 3; i++) m[i % 3] += this.q[i] / n; for (let i = 0; i < n * 3; i++) this.q[i] -= m[i % 3];
    this.x = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.g = new Float32Array(n * 3); this.nrm = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { this.x[i * 3] = this.q[i * 3]; this.x[i * 3 + 1] = this.q[i * 3 + 1] + 1; this.x[i * 3 + 2] = this.q[i * 3 + 2]; }
    // 邻接
    const nb = Array.from({ length: n }, () => new Set()); for (const [a, b, c] of f) { nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); }
    this.nbS = new Uint16Array(n + 1); const l = []; nb.forEach((s, i) => { this.nbS[i] = l.length; l.push(...s); }); this.nbS[n] = l.length; this.nb = new Uint16Array(l);
    // Loop 细分模板
    const s = split(n, f); this.N = n + s.edges.length; const si = [], sw = [], st = [0];
    for (let i = 0; i < n; i++) { const k = nb[i].size, b = k === 5 ? .084 : 1 / 16; si.push(i); sw.push(1 - k * b); for (const j of nb[i]) { si.push(j); sw.push(b); } st.push(si.length); }
    s.edges.forEach(([a, b], i) => { si.push(a, b, s.opp[i][0], s.opp[i][1]); sw.push(.375, .375, .125, .125); st.push(si.length); });
    this.si = new Uint16Array(si); this.sw = new Float32Array(sw); this.st = new Uint32Array(st); this.F = new Uint16Array(s.faces.flat());
    this.X = new Float32Array(this.N * 3); this.Nn = new Float32Array(this.N * 3); this.H = new Float32Array(this.N);
    this.quat = [0, 0, 0, 1]; this.R = new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]); this.M = new Float64Array(9); this.c = [0, 1, 0]; this.vc = [0, 0, 0];
    // Aqq 的逆
    const A = new Float64Array(9); for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) A[a * 3 + b] += this.q[i * 3 + a] * this.q[i * 3 + b]; this.Aqi = inv3(A);
    this.V0 = this.volume(this.x); this.squash = 1; this.breath = 0; this.t = 0; this.energy = 1; this.grab = null; this.ground = 0;
    // 气泡：大小按幂律，小的多
    this.B = []; for (let k = 0, i = 0; i < bubbles && k < 4000; k++) { const p = [rnd(k + .1) * 2 - 1, rnd(k + 7.7) * 2 - 1, rnd(k + 3.3) * 2 - 1], l2 = Math.hypot(...p); if (l2 > .86) continue; const r = .011 + .062 * Math.pow(rnd(i + 91.3), 4.2); const q = [p[0] * 1.05, p[1] * .86 + .05, p[2] * 1.0]; if (q[2] > .35 && Math.abs(Math.abs(q[0]) - .27) < .2 && Math.abs(q[1] - .2) < .24) continue; if (this.B.some((b) => Math.hypot(b.q[0] - q[0], b.q[1] - q[1], b.q[2] - q[2]) < b.r + r + .015)) continue; this.B.push({ q, r }); i++; }
    this.fl = 0; this.core = .66; this.wall = []; this.was = 0; this.B.sort((a, b) => b.r - a.r); this.eyes = eyes.map((q) => ({ q, r: .122 })); this.look = [0, 0]; this.lookT = [0, 0];
    this.pts = [...this.eyes, ...this.B]; for (const p of this.pts) { p.p = [p.q[0], p.q[1] + 1, p.q[2]]; p.v = [0, 0, 0]; }
    this.initGrid();
  }
  volume(x) { const f = this.faces; let V = 0; for (let i = 0; i < f.length; i += 3) { const a = f[i] * 3, b = f[i + 1] * 3, c = f[i + 2] * 3; V += x[a] * (x[b + 1] * x[c + 2] - x[b + 2] * x[c + 1]) - x[a + 1] * (x[b] * x[c + 2] - x[b + 2] * x[c]) + x[a + 2] * (x[b] * x[c + 1] - x[b + 1] * x[c]); } return V / 6; }
  match() {
    const { n, x, q, g } = this; let cx = 0, cy = 0, cz = 0; for (let i = 0; i < n * 3; i += 3) { cx += x[i]; cy += x[i + 1]; cz += x[i + 2]; } cx /= n; cy /= n; cz /= n; this.c = [cx, cy, cz];
    let A0 = 0, A1 = 0, A2 = 0, A3 = 0, A4 = 0, A5 = 0, A6 = 0, A7 = 0, A8 = 0, far = 0; for (let i = 0; i < n * 3; i += 3) { const a = x[i] - cx, b = x[i + 1] - cy, c = x[i + 2] - cz, d = q[i], e = q[i + 1], f = q[i + 2], r = a * a + b * b + c * c; if (r > far) far = r; A0 += a * d; A1 += a * e; A2 += a * f; A3 += b * d; A4 += b * e; A5 += b * f; A6 += c * d; A7 += c * e; A8 += c * f; } const A = [A0, A1, A2, A3, A4, A5, A6, A7, A8]; this.reach = Math.sqrt(far) + .3; // 最远的点离中心多远，够不着的障碍不用一个个点去比
    // 旋转提取（Müller 2016），上一帧结果当初值
    let Q = this.quat; for (let k = 0; k < 4; k++) { const R = q2m(Q); let ox = 0, oy = 0, oz = 0, d = 1e-9; for (let j = 0; j < 3; j++) { const rx = R[j], ry = R[3 + j], rz = R[6 + j], ax = A[j], ay = A[3 + j], az = A[6 + j]; ox += ry * az - rz * ay; oy += rz * ax - rx * az; oz += rx * ay - ry * ax; d += rx * ax + ry * ay + rz * az; } d = Math.abs(d); ox /= d; oy /= d; oz /= d; const w = Math.hypot(ox, oy, oz); if (w < 1e-7) break; const s = Math.sin(w / 2) / w; Q = qnorm(qmul([ox * s, oy * s, oz * s, Math.cos(w / 2)], Q)); }
    this.quat = Q; const R = this.R = q2m(Q), L = mul3(A, this.Aqi); let det = det3(L); if (det > .05) { const s = Math.cbrt(1 / det); for (let i = 0; i < 9; i++) L[i] *= s; } else for (let i = 0; i < 9; i++) L[i] = R[i];
    const be = this.beta ?? .55, sy = this.squash * (1 + this.breath), sx = 1 / Math.sqrt(sy), M = this.M; for (let i = 0; i < 9; i++) M[i] = R[i] * (1 - be) + L[i] * be;
    if (this.upright) { const q0 = this.quat, y = qnorm([0, q0[1], 0, q0[3] || 1e-6]), u = this.upright, T = q2m(qnorm(qmul([y[0] * u, y[1] * u, y[2] * u, y[3] * u].map((c, i) => c + q0[i] * (1 - u)), [-q0[0], -q0[1], -q0[2], q0[3]]))), m = mul3(T, M); for (let i = 0; i < 9; i++) M[i] = m[i]; }
    for (let j = 0; j < 3; j++) { M[j] *= sx; M[3 + j] *= sy; M[6 + j] *= sx; }
    const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = M, D = this.D ||= new Float32Array(n * 3); for (let i = 0; i < n * 3; i += 3) { const a = q[i], b = q[i + 1], c = q[i + 2], u = cx + m0 * a + m1 * b + m2 * c, v = cy + m3 * a + m4 * b + m5 * c, w = cz + m6 * a + m7 * b + m8 * c; g[i] = u; g[i + 1] = v; g[i + 2] = w; D[i] = x[i] - u; D[i + 1] = x[i + 1] - v; D[i + 2] = x[i + 2] - w; }
  }
  // 每个点的法线（没归一），顺带把体积算出来
  normals() { const { x, nrm, faces: f } = this; let V = 0; nrm.fill(0); for (let i = 0; i < f.length; i += 3) { const a = f[i] * 3, b = f[i + 1] * 3, c = f[i + 2] * 3, ax = x[a], ay = x[a + 1], az = x[a + 2], ux = x[b] - ax, uy = x[b + 1] - ay, uz = x[b + 2] - az, vx = x[c] - ax, vy = x[c + 1] - ay, vz = x[c + 2] - az, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; V += ax * nx + ay * ny + az * nz; nrm[a] += nx; nrm[a + 1] += ny; nrm[a + 2] += nz; nrm[b] += nx; nrm[b + 1] += ny; nrm[b + 2] += nz; nrm[c] += nx; nrm[c + 1] += ny; nrm[c + 2] += nz; } return V / 6; }
  step(dt) {
    const sub = Math.max(2, Math.round(dt * 480)), h = dt / sub, dr = this.drive, fl = this.fl, { n, x, v, g, nrm, nb, nbS } = this, E = this.E ||= new Float64Array(n * 3), G = 26 * (1 - fl), ks = 430, kl = 620, kv = 26; this.t += dt; this.touch = 0; this.atWall = false;
    for (let s = 0; s < sub; s++) {
      // E：弹力和阻尼里要和邻居比的那一份
      this.match(); const D = this.D; let vx = 0, vy = 0, vz = 0; for (let i = 0; i < n * 3; i += 3) { const a = v[i], b = v[i + 1], c = v[i + 2]; vx += a; vy += b; vz += c; E[i] = kl * D[i] + kv * a; E[i + 1] = kl * D[i + 1] + kv * b; E[i + 2] = kl * D[i + 2] + kv * c; } vx /= n; vy /= n; vz /= n; this.vc = [vx, vy, vz];
      const damp = Math.exp(-2.6 * h), hover = fl * (HOVER + .05 * Math.sin(this.t * 1.1) - this.c[1]) * 16;
      // 台面范围的软墙；走路的推力
      const wall = (c, lo, hi) => (c < lo ? (lo - c) * 60 : c > hi ? (hi - c) * 60 : 0); let ax = 0, az = 0, gx = 0, gz = 0; if (!dr) { ax = wall(this.c[0], -1.5, 1.5) * h; az = wall(this.c[2], -1.5, 1.1) * h; } else { let d0 = dr[0], d1 = dr[1]; for (let q = 0; q < 2; q++) for (let j = 0; j < this.was; j++) { const e = this.wall[j], into = d0 * e[0] + d1 * e[2]; if (into < 0) { d0 -= e[0] * into; d1 -= e[2] * into; } } const k = (this.ground > .04 ? 5 : 1.6 + 2.2 * fl) * h; ax = (d0 - vx) * k; az = (d1 - vz) * k; gx = d0 * dr[2] * h; gz = d1 * dr[2] * h; }
      const kx = vx * (1 - damp) + ax, ky = vy * (1 - damp) + (hover - G - fl * 5 * vy) * h, kz = vz * (1 - damp) + az;
      for (let i = 0, a = 0; i < n; i++, a += 3) { let ux = 0, uy = 0, uz = 0; const s0 = nbS[i], s1 = nbS[i + 1], k = 1 / (s1 - s0); for (let j = s0; j < s1; j++) { const b = nb[j] * 3; ux += E[b]; uy += E[b + 1]; uz += E[b + 2]; }
        v[a] = kx + v[a] * damp + (ux * k - E[a] - ks * D[a]) * h; v[a + 1] = ky + v[a + 1] * damp + (uy * k - E[a + 1] - ks * D[a + 1]) * h; v[a + 2] = kz + v[a + 2] * damp + (uz * k - E[a + 2] - ks * D[a + 2]) * h; }
      const gr = this.grab; if (gr) { gr.press += (gr.pressT - gr.press) * (1 - Math.exp(-22 * h)); for (const [i, w, ox, oy, oz] of gr.list) { const a = i * 3, k = 1500 * w, c = 34 * w, tx = ox + gr.d[0] + gr.dir[0] * gr.press, ty = Math.max(.02, oy + gr.d[1] + gr.dir[1] * gr.press), tz = oz + gr.d[2] + gr.dir[2] * gr.press; v[a] += (k * (tx - x[a]) - c * v[a]) * h; v[a + 1] += (k * (ty - x[a + 1]) - c * v[a + 1]) * h; v[a + 2] += (k * (tz - x[a + 2]) - c * v[a + 2]) * h; } }
      const px = this.px ||= new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) { const e = x[i]; px[i] = e; x[i] = e + v[i] * h; }
      // 体积
      { const V = this.normals(); let S = 0; for (let i = 0; i < n * 3; i++) { const e = nrm[i]; S += e * e; } const L = (this.V0 - V) * 4.5 / S; for (let i = 0; i < n * 3; i++) x[i] += nrm[i] * L; } // 一步补回差的四分之三
      // 顶住吃不动的东西：胶会绕着它凹进去，反作用力记在 ix / iz
      if (this.obst) for (const o of this.obst) { o.x += o.vx * h; o.z += o.vz * h; for (let i = 0; i < n * 3; i += 3) { const a = x[i] - o.x, c = x[i + 2] - o.z, r2 = a * a + c * c; if (r2 >= o.r * o.r) continue; const b = x[i + 1]; let r = o.r; if (o.flat) { if (b >= o.h) continue; if (o.h - b < .12 && px[i + 1] >= o.h - .05) { x[i + 1] = o.h; continue; } } else { const e = b - o.y; if (r2 + e * e >= r * r) continue; r = Math.sqrt(r * r - e * e); } const l = Math.sqrt(r2) || 1e-4, k = (r - l) * .6; x[i] += a / l * k; x[i + 2] += c / l * k; o.ix -= a / l * k / n; o.iz -= c / l * k / n; } }
      // 屋外：楼、树、车，转了角度的方块和圆柱。身体里有个挤不动的芯，顶到就停
      this.was = 0; let up = 0; if (this.solids) { const B = this.box, w = this.core + .12; if (B) { const c = this.c; this.atWall ||= c[0] - B[0] < w + .08 || B[1] - c[0] < w + .08 || c[2] - B[2] < w + .08 || B[3] - c[2] < w + .08; if (B[1] - B[0] > 2 * w) { if (c[0] < B[0] + w) this.stop(1, 0, 0, B[0] + w - c[0]); if (c[0] > B[1] - w) this.stop(-1, 0, 0, c[0] - B[1] + w); } if (B[3] - B[2] > 2 * w) { if (c[2] < B[2] + w) this.stop(0, 0, 1, B[2] + w - c[2]); if (c[2] > B[3] - w) this.stop(0, 0, -1, c[2] - B[3] + w); } } for (const o of this.solids) { this.block(o); if (!s) o.near = this.close(o); if (o.near) up += this.push(o); }
        if (this.solids.length) for (let i = 0; i < n * 3; i += 3) { const a = x[i] - g[i], b = x[i + 1] - g[i + 1], c = x[i + 2] - g[i + 2]; let l = a * a + b * b + c * c; if (l < 1.3225) continue; l = 1 - 1.15 / Math.sqrt(l); x[i] -= a * l; x[i + 1] -= b * l; x[i + 2] -= c * l; px[i] -= a * l; px[i + 1] -= b * l; px[i + 2] -= c * l; } }
      // 屋里的四面墙
      const B = this.box, bc = this.c, br = this.reach; if (B && (bc[0] - br < B[0] || bc[0] + br > B[1] || bc[2] - br < B[2] || bc[2] + br > B[3])) for (let i = 0; i < n * 3; i += 3) { let k = 0; if (x[i] < B[0]) k = 1, x[i] += (B[0] - x[i]) * .7; else if (x[i] > B[1]) k = 1, x[i] += (B[1] - x[i]) * .7; if (x[i + 2] < B[2]) k = 1, x[i + 2] += (B[2] - x[i + 2]) * .7; else if (x[i + 2] > B[3]) k = 1, x[i + 2] += (B[3] - x[i + 2]) * .7; this.touch += k; }
      let gnd = 0; if (fl < 1) for (let i = 0; i < n * 3; i += 3) { const pen = -x[i + 1]; if (pen > 0) { x[i + 1] = 0; gnd++; } if (x[i + 1] < .012) { const ox = px[i] + gx, oz = px[i + 2] + gz, sx = x[i] - ox, sz = x[i + 2] - oz, sl = Math.sqrt(sx * sx + sz * sz), hold = 2.2 * (pen > 0 ? pen : 0) + 2.5e-4, k = sl > hold ? (sl - hold) / sl * .55 : 0; x[i] = ox + sx * k; x[i + 2] = oz + sz * k; if (px[i + 1] < .012 && !this.free) x[i + 1] = px[i + 1] + (x[i + 1] - px[i + 1]) * .8; } }
      this.ground = (gnd + up) / n; for (let i = 0; i < n * 3; i++) v[i] = (x[i] - px[i]) / h;
    }
    // 慢慢回正，只留朝向
    const Q = this.quat, yaw = qnorm([0, Q[1], 0, Q[3]]), k = 1 - Math.exp(-1.6 * dt), sgn = Q[1] * yaw[1] + Q[3] * yaw[3] < 0 ? -1 : 1; this.quat = qnorm(Q.map((c, i) => c * (1 - k) + yaw[i] * sgn * k));
    let e = 0; for (let i = 0; i < n * 3; i++) e += v[i] * v[i]; this.energy = e / n; this.inner(dt);
  }
  // 0 站在地上，1 太空里飘着：没有重量，也没有压平的底
  set float(k) { if (k === this.fl) return; const q0 = this.q0 ||= Float32Array.from(this.q), q = this.q, A = new Float64Array(9); this.fl = k; for (let i = 0; i < this.n * 3; i += 3) { const l = 1.03 / Math.hypot(q0[i], q0[i + 1], q0[i + 2]), s = k * (l - 1) * .85 + 1; for (let a = 0; a < 3; a++) q[i + a] = q0[i + a] * s; } const m = [0, 0, 0]; for (let i = 0; i < this.n * 3; i++) m[i % 3] += q[i] / this.n; for (let i = 0; i < this.n * 3; i += 3) { for (let a = 0; a < 3; a++) q[i + a] -= m[a]; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) A[a * 3 + b] += q[i + a] * q[i + b]; } this.Aqi = inv3(A); }
  stop(ex, ey, ez, pen) { if (this.was > 60) return; const { x, px, g, n } = this, m = Math.min(pen * .35, .02), a = ex * m, b = ey * m, c = ez * m; this.c[0] += a; this.c[1] += b; this.c[2] += c; this.touch++; for (let i = 0; i < n * 3; i += 3) { x[i] += a; x[i + 1] += b; x[i + 2] += c; px[i] += a; px[i + 1] += b; px[i + 2] += c; g[i] += a; g[i + 1] += b; g[i + 2] += c; } this.wall[this.was++] = [ex, ey, ez]; }
  // o：{ c: 中心, h: 半长, cos, sin, round }
  block(o) { const C = this.c, dx = C[0] - o.c[0], dy = C[1] - o.c[1], dz = C[2] - o.c[2], a = dx * o.cos + dz * o.sin, b = -dx * o.sin + dz * o.cos, H = o.h, K = this.core, r = Math.hypot(a, b) + 1e-6, y = Math.max(-H[1], Math.min(H[1], dy)); let qa, qb; if (o.round) { const s = Math.min(1, H[0] / r); qa = a * s; qb = b * s; } else { qa = Math.max(-H[0], Math.min(H[0], a)); qb = Math.max(-H[2], Math.min(H[2], b)); }
    let e0 = a - qa, e1 = dy - y, e2 = b - qb, l = Math.hypot(e0, e1, e2), pen; if (l > 1e-4) { if (l >= K) return; pen = K - l; e0 /= l; e1 /= l; e2 /= l; } else { const ha = o.round ? H[0] - r : H[0] - Math.abs(a), hb = o.round ? 1e9 : H[2] - Math.abs(b), hy = H[1] - dy; if (hy < ha && hy < hb) { e0 = e2 = 0; e1 = 1; } else if (o.round) { e0 = a / r; e1 = 0; e2 = b / r; } else if (ha < hb) { e0 = a < 0 ? -1 : 1; e1 = e2 = 0; } else { e0 = e1 = 0; e2 = b < 0 ? -1 : 1; } pen = Math.min(hy, ha, hb) + K; }
    if (e1 < 0) { e1 = 0; l = Math.hypot(e0, e2); if (l < .2) return; e0 /= l; e2 /= l; } this.stop(e0 * o.cos - e2 * o.sin, e1, e0 * o.sin + e2 * o.cos, pen); }
  shove(i, ex, ey, ez, m) { const { x, px } = this, vn = (x[i] - px[i]) * ex + (x[i + 1] - px[i + 1]) * ey + (x[i + 2] - px[i + 2]) * ez, k = Math.min(vn, 0) + m; x[i] += ex * m; x[i + 1] += ey * m; x[i + 2] += ez * m; px[i] += ex * k; px[i + 1] += ey * k; px[i + 2] += ez * k; }
  // 这一帧里有没有哪个点可能碰到它：留 .35 的余量，每帧只比一遍
  close(o) { const { x, n } = this, [ox, oy, oz] = o.c, m = .35, hx = o.h[0] + m, hy = o.h[1] + m, hz = o.h[2] + m, { cos, sin } = o; for (let i = 0; i < n * 3; i += 3) { const dy = x[i + 1] - oy; if (dy >= hy || dy <= -hy) continue; const dx = x[i] - ox, dz = x[i + 2] - oz, a = dx * cos + dz * sin, b = dz * cos - dx * sin; if (o.round ? a * a + b * b < hx * hx : a < hx && a > -hx && b < hz && b > -hz) return true; } return false; }
  // 陷进去的点往最近的侧面推出来；在它正上方就从顶面托住
  push(o) { const { x, g, n } = this, C = this.c, [ox, oy, oz] = o.c, [hx, hy, hz] = o.h, top = oy + hy, above = C[1] > top + .12, kx = C[0] - ox, kz = C[2] - oz, la = kx * o.cos + kz * o.sin, lb = -kx * o.sin + kz * o.cos, over = !o.round && Math.abs(la) < hx && Math.abs(lb) < hz && Math.abs(C[1] - oy) > hy ? Math.sign(C[1] - oy) : 0; let up = 0; if (Math.max(o.round ? Math.sqrt(la * la + lb * lb) - hx : Math.max(Math.abs(la) - hx, Math.abs(lb) - hz), Math.abs(C[1] - oy) - hy) > this.reach) return 0;
    for (let i = 0; i < n * 3; i += 3) { const dx = x[i] - ox, dy = x[i + 1] - oy, dz = x[i + 2] - oz; if (Math.abs(dy) >= hy) continue; const a = dx * o.cos + dz * o.sin, b = -dx * o.sin + dz * o.cos, r2 = a * a + b * b; if (o.round ? r2 >= hx * hx : Math.abs(a) >= hx || Math.abs(b) >= hz) continue; const lift = above && top - x[i + 1] < .45, ex = x[i] - g[i], ey = x[i + 1] - g[i + 1], ez = x[i + 2] - g[i + 2], cap = .03 * Math.max(0, Math.min(1, (.65 - Math.sqrt(ex * ex + ey * ey + ez * ez)) / .25)); if (cap <= 0) continue;
      if (lift && !over) { this.shove(i, 0, 1, 0, Math.min((top - x[i + 1]) * .6, cap)); up++; continue; } if (o.round) { const l = Math.sqrt(r2) + 1e-5; this.shove(i, dx / l, 0, dz / l, Math.min((hx - l) * .6, cap)); this.touch++; continue; } if (over) { this.shove(i, 0, over, 0, Math.min((hy - dy * over) * .6, cap)); if (over > 0) up++; else this.touch++; continue; } this.touch++;
      const sa = Math.abs(la) > hx ? Math.sign(la) : a < 0 ? -1 : 1, sb = Math.abs(lb) > hz ? Math.sign(lb) : b < 0 ? -1 : 1, pa = hx - a * sa, pb = hz - b * sb; if (pa < pb) this.shove(i, sa * o.cos, 0, sa * o.sin, Math.min(pa * .6, cap)); else this.shove(i, -sb * o.sin, 0, sb * o.cos, Math.min(pb * .6, cap)); }
    return up; }
  // 气泡和眼睛跟着胶体走
  inner(dt) {
    const { n, x, g, M, c } = this, kL = 1 - Math.exp(-5 * dt); for (let i = 0; i < 2; i++) this.look[i] += (this.lookT[i] - this.look[i]) * kL;
    const cy = Math.cos(this.look[0]), sy = Math.sin(this.look[0]);
    const D = this.D; for (let i = 0; i < n * 3; i++) D[i] = x[i] - g[i];
    this.pts.forEach((p, k) => { let q = p.q, eye = k < 2; if (eye) { const yy = q[1] + this.look[1]; q = [q[0] * cy + q[2] * sy, yy, -q[0] * sy + q[2] * cy]; }
      if (!p.w || eye) { p.w ||= new Float32Array(n); let s = 0; const P = this.q, w = p.w, qx = q[0], qy = q[1], qz = q[2]; for (let i = 0, a = 0; i < n; i++, a += 3) { const e = P[a] - qx, f = P[a + 1] - qy, h = P[a + 2] - qz, d = e * e + f * f + h * h; s += w[i] = 1 / (d * d + .004); } p.s = s; }
      let dx = 0, dy = 0, dz = 0; for (let i = 0, a = 0, l = p.w; i < n; i++, a += 3) { const w = l[i]; dx += w * D[a]; dy += w * D[a + 1]; dz += w * D[a + 2]; } dx /= p.s; dy /= p.s; dz /= p.s;
      let R = M; if (eye) { const s = Math.sqrt(this.squash * (1 + this.breath)); R = [1 / s, 0, 0, 0, s * s, 0, 0, 0, 1 / s]; const be = .5; R = R.map((r, i) => r * be + ((i % 4 === 0 ? 1 : 0)) * (1 - be)); }
      const t = [c[0] + R[0] * q[0] + R[1] * q[1] + R[2] * q[2] + dx, c[1] + R[3] * q[0] + R[4] * q[1] + R[5] * q[2] + dy, c[2] + R[6] * q[0] + R[7] * q[1] + R[8] * q[2] + dz];
      const w = eye ? 17 : 30, z = eye ? .62 : .8, m = 3, h = dt / m; for (let s = 0; s < m; s++) for (let i = 0; i < 3; i++) { p.v[i] += (w * w * (t[i] - p.p[i]) - 2 * z * w * p.v[i]) * h; p.p[i] += p.v[i] * h; }
      this.keep(p, eye); });
  }
  // 不许顶出胶体；网格更新后还要再收一次，否则猛弹回时会露出来
  keep(p, eye) { for (let it = 0; it < 4; it++) { const f = this.sample(p.p, p), gap = f[0] + p.r + (eye ? .032 : .02), so = p.soft ?? 1; if (gap <= 0) break; if (p.soft !== undefined && p.r > .13) { const m = Math.max(.02, 1 - p.r) , a = [0, 1, 2].map((i) => p.p[i] - this.c[i]), l = Math.hypot(...a); if (l > m) for (let i = 0; i < 3; i++) p.p[i] -= a[i] * (1 - m / l) * so * .5; break; } if (f[4]) for (let i = 0; i < 3; i++) p.p[i] -= f[1 + i] * gap * so; else if (f[0] > 0) for (let i = 0; i < 3; i++) p.p[i] += (this.c[i] - p.p[i]) * .15 * so; } if (this.fl < 1) p.p[1] = Math.max(p.p[1], p.r + .012); }
  initGrid() { const n = this.gx * this.gy * this.gz; this.vol = new Float32Array(n * 4); this.W = new Float32Array(n); this.T = .16; this.bmin = [-2, -.2, -2]; this.vox = 4 / 64; this.grid(); }
  // IMLS：每个点按法线往附近格子写“到切平面的距离”
  grid() {
    const { N, X, Nn, H, si, sw, st, x, gx, gy, gz, vol, W, T } = this, land = this.fl < 1;
    for (let i = 0; i < N; i++) { let a = 0, b = 0, c = 0; for (let j = st[i], e = st[i + 1]; j < e; j++) { const k = si[j] * 3, w = sw[j]; a += x[k] * w; b += x[k + 1] * w; c += x[k + 2] * w; } if (land && b < .06) { const u = 1 - (b > 0 ? b : 0) / .06; b -= .13 * u * u; } X[i * 3] = a; X[i * 3 + 1] = b; X[i * 3 + 2] = c; } // 贴地的点压到台面以下，接触线才干净
    this.facets(); let ax = 1e9, ay = 1e9, az = 1e9, bx = -1e9, by = -1e9, bz = -1e9;
    for (let i = 0, a = 0; i < N; i++, a += 3) { const p = Nn[a], q = Nn[a + 1], r = Nn[a + 2], l = 1 / (Math.sqrt(p * p + q * q + r * r) || 1), u = X[a], v = X[a + 1], w = X[a + 2]; Nn[a] = p * l; Nn[a + 1] = q * l; Nn[a + 2] = r * l; if (u < ax) ax = u; if (u > bx) bx = u; if (v < ay) ay = v; if (v > by) by = v; if (w < az) az = w; if (w > bz) bz = w; }
    const vox = Math.max((bx - ax) / (gx - 8), (by - ay) / (gy - 8), (bz - az) / (gz - 8)); this.vox = vox; this.bmin = [(ax + bx) / 2 - vox * gx / 2, ay - vox * 4, (az + bz) / 2 - vox * gz / 2]; this.bsize = [vox * gx, vox * gy, vox * gz]; this.lo = [ax, ay, az]; this.hi = [bx, by, bz];
    this.gv = (this.gv || 0) + 1; if (!this.gpu) { const t = performance.now(); W.fill(0); vol.fill(0); this.splat(); this.fill(); this.cost = (this.cost || 0) * .9 + (performance.now() - t) * .1; } // gpu：这一段换显卡来拼（field.js）
    this.pts.forEach((p, k) => this.keep(p, k < 2));
  }
  // 细分后每个面的法线和最长的边，加到三个顶点上
  facets() { const { F, X, Nn, H, N } = this; Nn.fill(0); H.fill(0);
    for (let i = 0; i < F.length; i += 3) { const A = F[i], B = F[i + 1], C = F[i + 2], a = A * 3, b = B * 3, c = C * 3, ax = X[a], ay = X[a + 1], az = X[a + 2], bx = X[b], by = X[b + 1], bz = X[b + 2], cx = X[c], cy = X[c + 1], cz = X[c + 2], ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az, wx = cx - bx, wy = cy - by, wz = cz - bz, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      Nn[a] += nx; Nn[a + 1] += ny; Nn[a + 2] += nz; Nn[b] += nx; Nn[b + 1] += ny; Nn[b + 2] += nz; Nn[c] += nx; Nn[c + 1] += ny; Nn[c + 2] += nz;
      const e = ux * ux + uy * uy + uz * uz, f = wx * wx + wy * wy + wz * wz, g = e > f ? e : f; if (g > H[A]) H[A] = g; if (g > H[B]) H[B] = g; if (g > H[C]) H[C] = g; }
    for (let i = 0; i < N; i++) H[i] = Math.sqrt(H[i]); }
  // 最费时间的一段：先算好这一行从哪格到哪格，里面就不用再判断
  splat() { const { N, X, Nn, H, bmin, vox, gx, gy, gz, vol, W } = this, iv = 1 / vox, ox = bmin[0] * iv + .5, oy = bmin[1] * iv + .5, oz = bmin[2] * iv + .5, X1 = gx - 1, Y1 = gy - 1, Z1 = gz - 1;
    for (let i = 0; i < N; i++) { const a = i * 3, px = X[a] * iv - ox, py = X[a + 1] * iv - oy, pz = X[a + 2] * iv - oz, h = 1.8 * H[i] * iv, r = h < 2.6 ? 2.6 : h > 9 ? 9 : h, R2 = r * r, r2 = 1 / R2, nx = Nn[a], ny = Nn[a + 1], nz = Nn[a + 2], pn = px * nx + py * ny + pz * nz;
      let y0 = py - r + 1 | 0, y1 = py + r | 0, z0 = pz - r + 1 | 0, z1 = pz + r | 0; if (y0 < 0) y0 = 0; if (z0 < 0) z0 = 0; if (y1 > Y1) y1 = Y1; if (z1 > Z1) z1 = Z1;
      for (let z = z0; z <= z1; z++) { const dz = z - pz, mz = R2 - dz * dz, zn = z * nz - pn; for (let y = y0; y <= y1; y++) { const dy = y - py, m = mz - dy * dy; if (m <= 0) continue; const e = Math.sqrt(m); let x0 = px - e + 1 | 0, x1 = px + e | 0; if (x0 < 0) x0 = 0; if (x1 > X1) x1 = X1; const o = (z * gy + y) * gx; let dx = x0 - px, d = zn + y * ny + x0 * nx;
        for (let k = o + x0, k4 = k << 2, E = o + x1; k <= E; k++, k4 += 4, dx++, d += nx) { const u = (m - dx * dx) * r2, v = u * u, w = v * v; W[k] += w; vol[k4] += w * d; vol[k4 + 1] += w * nx; vol[k4 + 2] += w * ny; vol[k4 + 3] += w * nz; } } } } }
  // 除以权重；一行里没写到的，两头都在里面就是里面，不然是外面
  fill() { const { gx, gy, gz, vol, W, T, vox } = this;
    for (let z = 0; z < gz; z++) for (let y = 0; y < gy; y++) { const o = (z * gy + y) * gx, edge = !z || !y || z === gz - 1 || y === gy - 1; let s = T, gap = 0; if (!edge) for (let X0 = 1; X0 < gx - 1; X0++) { const k = o + X0, w = W[k]; if (w <= 1e-5) continue; const k4 = k << 2, q = vol[k4]; if (q < 0 && w <= .02) continue; const i = 1 / w; let d = q * i * vox; d = d > T ? T : d < -T ? -T : d; vol[k4] = d; vol[k4 + 1] *= i; vol[k4 + 2] *= i; vol[k4 + 3] *= i; if (gap < X0) { const f = s < 0 && d < 0 ? -T : T; for (let j = o + gap << 2; j < k4; j += 4) vol[j] = f; } gap = X0 + 1; s = d; } for (let j = o + gap << 2, e = o + gx << 2; j < e; j += 4) vol[j] = T; } }
  sample(p, who) { if (this.gpu) return this.near(p, who); const { bmin: b, vox, gx, gy, gz, vol } = this, u = [(p[0] - b[0]) / vox - .5, (p[1] - b[1]) / vox - .5, (p[2] - b[2]) / vox - .5], o = [this.T, 0, 0, 0, 1]; if (u[0] < 0 || u[1] < 0 || u[2] < 0 || u[0] >= gx - 1 || u[1] >= gy - 1 || u[2] >= gz - 1) { o[4] = 0; return o; } const i = u.map(Math.floor), f = u.map((c, k) => c - i[k]); o[0] = 0; for (let k = 0; k < 8; k++) { const a = k & 1, bb = k >> 1 & 1, c = k >> 2, w = (a ? f[0] : 1 - f[0]) * (bb ? f[1] : 1 - f[1]) * (c ? f[2] : 1 - f[2]), j = ((i[2] + c) * gy + i[1] + bb) * gx + i[0] + a << 2; for (let m = 0; m < 4; m++) o[m] += w * vol[j + m]; } const l = Math.hypot(o[1], o[2], o[3]); if (l > .1) { o[1] /= l; o[2] /= l; o[3] /= l; } else o[4] = 0; return o; }
  // 显卡拼的时候处理器手里没有那块图：找最近的点，拿它周围一圈直接算
  near(p, who) { const { X, Nn, H, n, N, T, nb, nbS } = this, [a, b, c] = p, lo = 2.6 * this.vox, hi = 9 * this.vox; if (!this.ring) { const U = new Float32Array(N * 3), { q, si, sw, st } = this; for (let i = 0; i < N; i++) { let x = 0, y = 0, z = 0; for (let j = st[i]; j < st[i + 1]; j++) { const k = si[j] * 3; x += q[k] * sw[j]; y += q[k + 1] * sw[j]; z += q[k + 2] * sw[j]; } const l = 1 / Math.sqrt(x * x + y * y + z * z); U[i * 3] = x * l; U[i * 3 + 1] = y * l; U[i * 3 + 2] = z * l; } this.ring = Array.from({ length: n }, (_, i) => { const l = [], x = U[i * 3], y = U[i * 3 + 1], z = U[i * 3 + 2]; for (let j = 0; j < N; j++) if (U[j * 3] * x + U[j * 3 + 1] * y + U[j * 3 + 2] * z > .93) l.push(j); return new Uint16Array(l); }); }
    const far = (i) => { const k = i * 3, x = X[k] - a, y = X[k + 1] - b, z = X[k + 2] - c; return x * x + y * y + z * z; }; let at = who?.at ?? -1, best = 1e9; if (at < 0) { for (let i = 0; i < n; i++) { const d = far(i); if (d < best) { best = d; at = i; } } } else { best = far(at); for (let go = 1; go;) { go = 0; for (let j = nbS[at], e = nbS[at + 1]; j < e; j++) { const d = far(nb[j]); if (d < best) { best = d; go = nb[j] + 1; } } if (go) at = go - 1; } } if (who) who.at = at; // 从上回那个点往邻居走
    let w = 0, s = 0, nx = 0, ny = 0, nz = 0; const R = this.ring[at]; if (best < (hi + .2) ** 2) for (let i = 0; i < R.length; i++) { const j = R[i], k = j * 3, x = a - X[k], y = b - X[k + 1], z = c - X[k + 2], h = 1.8 * H[j], r = h < lo ? lo : h > hi ? hi : h, u = 1 - (x * x + y * y + z * z) / (r * r); if (u <= 0) continue; const e = u * u * u * u, f = Nn[k], g = Nn[k + 1], m = Nn[k + 2]; w += e; s += e * (x * f + y * g + z * m); nx += e * f; ny += e * g; nz += e * m; }
    if (w < 1e-5) { const k = at * 3; return [(a - X[k]) * Nn[k] + (b - X[k + 1]) * Nn[k + 1] + (c - X[k + 2]) * Nn[k + 2] < 0 ? -T : T, 0, 0, 0, 0]; } const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1, k = 1 / l; s /= w; return [s < -T ? -T : s > T ? T : s, nx * k, ny * k, nz * k, l / w > .1 ? 1 : 0]; }
  ray(o, d) { let t = 0; for (let i = 0; i < 160 && t < 20; i++) { const p = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t], s = this.sample(p)[0]; if (s < .004) return p; t += Math.max(s * .9, .01); } return null; }
  hold(p, dir) { const list = [], { x, n } = this, R = .62; for (let i = 0; i < n; i++) { const a = i * 3, d = Math.hypot(x[a] - p[0], x[a + 1] - p[1], x[a + 2] - p[2]) / R; if (d < 1) { const w = (1 - d * d) ** 2; list.push([i, w, x[a], x[a + 1], x[a + 2]]); } } this.grab = { list, d: [0, 0, 0], dir, press: 0, pressT: .42 }; }
  release() { this.grab = null; }
  // 往外推（amp > 0）或往里吸（amp < 0）附近的表面
  poke(p, rad, amp) { const { x, v, n } = this; for (let i = 0; i < n * 3; i += 3) { const a = x[i] - p[0], b = x[i + 1] - p[1], c = x[i + 2] - p[2], d = Math.hypot(a, b, c); if (d < rad && d > 1e-4) { const w = (1 - (d / rad) ** 2) ** 2 * amp / d; v[i] += a * w; v[i + 1] += b * w; v[i + 2] += c * w; } } }
  // 整只平移（走远了把原点挪回来）
  shift(a, b) { const { x, g, px, X } = this; for (const m of [x, g, px, X]) if (m) for (let i = 0; i < m.length; i += 3) { m[i] += a; m[i + 2] += b; } for (const v of [this.c, this.bmin, this.lo, this.hi, ...this.pts.map((p) => p.p)]) if (v) { v[0] += a; v[2] += b; } if (this.grab) for (const l of this.grab.list) { l[2] += a; l[4] += b; } }
  kick(a, b, c) { const { v, n } = this; for (let i = 0; i < n * 3; i += 3) { v[i] += a; v[i + 1] += b; v[i + 2] += c; } }
}
const det3 = (m) => m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);
function inv3(m) { const d = 1 / det3(m); return [(m[4] * m[8] - m[5] * m[7]) * d, (m[2] * m[7] - m[1] * m[8]) * d, (m[1] * m[5] - m[2] * m[4]) * d, (m[5] * m[6] - m[3] * m[8]) * d, (m[0] * m[8] - m[2] * m[6]) * d, (m[2] * m[3] - m[0] * m[5]) * d, (m[3] * m[7] - m[4] * m[6]) * d, (m[1] * m[6] - m[0] * m[7]) * d, (m[0] * m[4] - m[1] * m[3]) * d]; }
const mul3 = (a, b) => { const o = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return o; };
const q2m = ([x, y, z, w]) => [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qnorm = (q) => { const l = 1 / (Math.hypot(...q) || 1); return q.map((c) => c * l); };
