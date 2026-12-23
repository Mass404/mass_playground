// Christmas Eve on a block of earth: a giant tree somebody lives in, and a small train that never stops running round it.
import * as THREE from '../vendor/three.module.js';
import { S, DEEP, U, solidMaterial, cardMaterial, dotMaterial, instanced, meshOf } from './engine.js';
import { Builder, rng, noise, lerp, clamp, smooth } from './build.js';

const PI = Math.PI, RING = 4.35, POND = [4.32, 4.32, 1.16], TUN = [3.12, .36];
const NEEDLE = ['#0a2433', '#0f3d43', '#17604a', '#2c8653', '#5fb566'], FROST = ['#39568f', '#6f95cf', '#a9caef', '#dbedff', '#ffffff'];
const PINE = ['#0c2338', '#123a4a', '#1d5557', '#2f7668', '#58a082'];
const TIERS = Array.from({ length: 8 }, (_, i) => { const y = 1.22 + i * .73, r = 3.12 * (1 - i / 8.7) ** .95; return { y, r, top: y + 1.22 - i * .03, in: r * .4 }; });
const CAVE = [ // side, along, height, width, tall
  [0, -.7, -2.42, 4.7, 1.95], [1, -3.85, -2.5, 2.35, 2.2], [1, 2.0, -2.5, 3.5, 1.9], [2, .2, -2.45, 3.7, 1.95], [3, .3, -2.45, 3.2, 2.1]];

const pond = (x, z) => Math.hypot(x - POND[0], z - POND[1]);
export function height(x, z) {
  const r = Math.hypot(x, z); let h = (noise(x * .7 + 9, z * .7 + 4) - .35) * .34;
  h *= smooth(.45, .8, Math.abs(r - RING)); h += .16 * smooth(3.4, 1.2, r);
  h = lerp(h, .02, smooth(S - .55, S - .1, Math.max(Math.abs(x), Math.abs(z)))); const d = Math.abs(x - z) / 1.414; if (x + z > 1 && x + z < 7) h *= smooth(.2, .6, d);
  return pond(x, z) < 1.75 ? lerp(-.09, h, smooth(1.12, 1.45, pond(x, z))) : h;
}
function groundTexture() {
  const N = 384, d = new Uint8Array(N * N * 4), set = (i, c, a) => { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = a; };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), H = (x, y) => noise(x * 3.7 + .5, y * 3.7 + .5);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = ((i + .5) / N - .5) * S * 2, z = ((j + .5) / N - .5) * S * 2, r = Math.hypot(x, z), n = noise(x * 2.2, z * 2.2), g = H(i, j), o = (j * N + i) * 4;
    let c = mix([214, 226, 250], [246, 250, 255], smooth(.3, .7, n)); if (g > .82) c = mix(c, [190, 208, 244], .6); let a = 255;
    if (r < 2.5 - n * .9) { c = mix([98, 74, 78], [134, 104, 92], g); if (n * .6 + g * .5 > .72) c = [220, 230, 250]; a = 150; }
    const k = Math.abs(r - RING); if (k < .40 + (n - .5) * .25) { c = mix([84, 80, 104], [126, 118, 138], g); if (g > .72 && k > .14) c = [206, 218, 244]; a = 150; }
    const t = (x + z) / 1.414, w = Math.abs(x - z) / 1.414; if (t > 1 && t < 5.1 && w < .34 + (n - .5) * .2 && (k > .3 || g > .4)) { const cx = Math.floor(t * 3.3), cy = Math.floor(w * 3.3 + cx % 2 * .5), e = Math.abs((t * 3.3) % 1 - .5) > .4 || Math.abs((w * 3.3 + cx % 2 * .5) % 1 - .5) > .4; c = e ? [92, 88, 116] : mix([146, 140, 158], [186, 180, 196], noise(cx * 5.1, cy * 7.7)); a = 150; }
    const q = pond(x, z) + (n - .5) * .16; if (q < 1.12) { c = mix([92, 158, 214], [142, 202, 236], smooth(.35, .7, noise(x * 1.6 + 3, z * 1.6))); const s = pond(x, z), an = Math.atan2(z - POND[1], x - POND[0]); if (Math.abs(s - .72 - Math.sin(an * 2) * .1) < .02 || Math.abs(s - .5 + Math.sin(an * 3) * .08) < .016) c = [226, 244, 255]; a = 30; } else if (q < 1.22) c = [150, 180, 226];
    set(o, c, a);
  }
  const stamp = (x, z) => { for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]]) { const i = Math.round((x / (S * 2) + .5) * N) + u, j = Math.round((z / (S * 2) + .5) * N) + v, o = (j * N + i) * 4; if (d[o + 3] === 255) set(o, [150, 174, 222], 255); } };
  for (const [x0, z0, x1, z1] of [[-3.4, 4.1, 1.0, 5.2], [1.2, 5.2, 3.2, 5.0], [5.2, 2.9, 5.2, -2.6], [-5.2, 3.2, -5.2, -3.4], [-3.4, -5.2, 3, -5.2]]) { const l = Math.hypot(x1 - x0, z1 - z0), n = l / .19; for (let i = 0; i < n; i++) { const t = i / n, s = i % 2 ? .06 : -.06, nx = -(z1 - z0) / l, nz = (x1 - x0) / l, b = Math.sin(t * 9) * .12; stamp(lerp(x0, x1, t) + nx * (s + b), lerp(z0, z1, t) + nz * (s + b)); } }
  const t = new THREE.DataTexture(d, N, N); t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
}

export function createWorld(stage) {
  const { scene, lp, lc } = stage, solid = solidMaterial(groundTexture()), cards = cardMaterial([NEEDLE, FROST, PINE, FROST]); stage.keys.push(cards);
  CAVE.forEach(([f, x, y, w, h], i) => { U.uCaveF.value[i] = f; U.uCave.value[i].set(x, y, w, h); });
  const root = scene, r = rng(7), b = new Builder(1.3), tick = [];
  const mesh = (draw, seed = 1) => { const k = new Builder(seed); draw(k); const o = k.build(solid); root.add(o); return o; };
  const lights = lp.map(() => null), light = (i, p, c, power, reach) => { lp[i].set(...p, reach); lights[i] = { c, power }; lc[i].set(...c).multiplyScalar(power); };
  const WARM = [1, .62, .26], glow = (i, k) => { const l = lights[i]; lc[i].set(...l.c).multiplyScalar(l.power * k); };

  // ---------------------------------------------------------------- the block
  { const n = 96, g = new THREE.PlaneGeometry(S * 2, S * 2, n, n).rotateX(-PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, height(P.getX(i), P.getZ(i))); g.computeVertexNormals(); b.add(g, 'ground', '#ffffff'); }
  const side = new THREE.PlaneGeometry(S * 2, DEEP, 1, 1).translate(0, -DEEP / 2, 0);
  for (let f = 0; f < 4; f++) b.face(f, () => {
    b.add(side, 'side', '#ffffff', { p: [0, .02, S], seed: f, ink: .6 });
    const spring = (x) => f === 1 && Math.abs(x + 4.3) < .42, cave = (x, y, m) => CAVE.some(([k, cx, cy, w, h]) => k === f && Math.abs(x - cx) < w / 2 + m && Math.abs(y - cy) < h / 2 + m);
    { // the snow hangs over the edge in one soft, uneven lip
      const n = 112, sec = 7, g = new THREE.PlaneGeometry(1, 1, n, sec), P = g.attributes.position;
      for (let j = 0; j <= sec; j++) for (let i = 0; i <= n; i++) { const x = lerp(-S - .12, S + .12, i / n), q = x * 1.0 + f * 31, fat = .10 + noise(q * 1.5, 3) * .15, drop = (.13 + noise(q * 1.15, 8) ** 2 * .62 + noise(q * 4.1, 5) * .07) * (spring(x) ? .16 : 1), a = j / sec * PI, z = j < 1 ? S - .42 : S - .08 + Math.sin(a) * (fat + .10), y = j < 1 ? height(...[[x, S - .42], [S - .42, -x], [-x, -S + .42], [-S + .42, x]][f]) + .012 : .035 - (1 - Math.cos(a)) * .5 * drop - .0; P.setXYZ(j * (n + 1) + i, clamp(x, -S - .1, S + .1), y, z); }
      g.computeVertexNormals(); b.add(g, 'snow', '#eaf2ff', { ink: .7 }); }
    for (let i = 0; i < 26; i++) { const x = (r() - .5) * S * 2, l = .16 + r() * r() * .75; if (!spring(x)) b.cone('ice', '#a9d8ff', .035 + l * .07, l, [x, -.16 - l / 2, S + .06], { r: [PI, 0, 0], seg: 5, glow: .12, ink: .4 }); }
    for (let i = 0; i < 24; i++) { const x = (r() - .5) * (S * 2 - .4), y = -1 - r() * (DEEP - 1.1); if (cave(x, y, .3)) continue; const c = y > -1.6 ? ['#9c7a6c', '#8a7480'] : y > -2.8 ? ['#8b7a90', '#75708e'] : ['#5f658f', '#6f7aa8']; b.rock('stone', c[i % 2], .13 + r() * .2, [x, y, S - .02], { r: [r() * 3, r() * 3, r() * 3], s: [1.2, .85, .7] }); }
    for (let i = 0; i < 7; i++) { let x = (r() - .5) * 9, y = -.5; const d = r() - .5; for (let k = 0; k < 4; k++) { const nx = x + d * .35 + (r() - .5) * .25, ny = y - .22 - r() * .2; if (cave(nx, ny, .15)) break; b.limb('bark', '#a27a63', [x, y, S + .02], [nx, ny, S + .03], .05 - k * .011, .04 - k * .011, { ink: .6 }); x = nx; y = ny; } }
    for (let i = 0; i < 3; i++) { const x = (r() - .5) * 10, y = -3.3 - r() * .8; if (!cave(x, y, .5)) b.crystals([x, y, S - .05], [0, .1, 1], ['#3a7fd0', '#5aa4e8', '#8cc8f8'], 4, .42, r, .35); }
  });
  b.add(new THREE.PlaneGeometry(S * 2, S * 2), 'stone', '#3b3c66', { p: [0, -DEEP + .02, 0], r: [PI / 2, 0, 0] });
  for (let i = 0; i < 54; i++) { const x = (r() - .5) * 10, z = (r() - .5) * 10, m = 1 - Math.max(Math.abs(x), Math.abs(z)) / 5.6, h = .35 + m * 2.1 * (.5 + r() * .7), w = .35 + r() * .55; b.cone(i % 4 ? 'stone' : 'ice', i % 4 ? ['#4a4a78', '#3d3f6b', '#565a8c'][i % 3] : '#4a78c0', w, h, [x, -DEEP - h / 2 + .05, z], { r: [PI, r() * 3, 0], seg: 6, glow: i % 4 ? 0 : .12 }); }

  for (let f = 0; f < 4; f++) b.face(f, () => { for (let i = 0; i < 22; i++) { const x = lerp(-5.3, 5.3, (i + r() * .7) / 21), h = .3 + r() * r() * 1.35, w = .28 + r() * .34; b.cone(i % 6 ? 'stone' : 'ice', i % 6 ? ['#50527f', '#44466f', '#5c6093'][i % 3] : '#4a78c0', w, h, [clamp(x, -5.25, 5.25), -DEEP - h / 2 + .06, S - w * .8], { r: [PI, r() * 3, 0], seg: 6, glow: i % 6 ? 0 : .12 }); } });

  // ---------------------------------------------------------------- the tree
  const pos = [], nrm = [], dat = [], R = rng(21);
  const card = (x, y, z, n, row, size, tone) => { pos.push(x, y, z); const l = Math.hypot(...n); nrm.push(n[0] / l, n[1] / l, n[2] / l); dat.push(row, size * (.85 + R() * .35), Math.floor(R() * 4) + Math.floor(R() * 4) / 4, tone + (R() - .5) * .16); };
  const skirt = (cx, cy, cz, T, i, dense, size, row = 0) => {
    const l = Math.hypot(T.r - T.in, T.top - T.y), n = Math.round(PI * (T.r + T.in) * l * dense);
    for (let k = 0; k < n; k++) {
      const t = 1 - Math.sqrt(1 - R() * (1 - (T.in / T.r) ** 2)) , a = R() * PI * 2, lobe = Math.sin(a * Math.round(5 + T.r * 3) + i * 2.4), q = lerp(T.r, T.in, t) * (1 + lobe * .045 * (1 - t)) + (R() - .5) * .1, y = lerp(T.y, T.top, t ** 1.15) - lobe * .06 * (1 - t) - (t < .1 ? R() * .2 : 0);
      const c = Math.cos(a), s = Math.sin(a), snow = t > .03 && t < .62 && noise(a * T.r * 1.5 + i * 7 + cx, t * 3.6 + i * 3) > .60;
      if (!cx && Math.abs(c - s) * q < 1.13 && (c + s) * q > 2.5 && y < 2.12) continue; // the porch stands here
      card(cx + c * q, cy + y + (snow ? .07 : 0), cz + s * q, [c, .8, s], snow ? row + 1 : row, size * (snow ? .92 : 1), t < .12 ? -.16 : .02 + lobe * .05);
    }
  };
  TIERS.forEach((T, i) => { skirt(0, 0, 0, T, i, 27, .54); b.cyl('flat', '#0d2f38', T.r * .9, T.in * .7, T.top - T.y, [0, (T.top + T.y) / 2 - .04, 0], { seg: 18, ink: 0 }); });
  for (let k = 0; k < 60; k++) { const a = R() * 6.28, q = R() * .3; card(Math.cos(a) * q, 7.35 + R() * .3 - q * .5, Math.sin(a) * q, [Math.cos(a), .9, Math.sin(a)], k % 3 ? 0 : 1, .4, .05); }

  // small pines and shrubs, the grove in the far corner
  const pine = (x, z, h) => { const g = height(x, z); b.cyl('bark', '#6b4a42', .09 * h, .06 * h, .5 * h, [x, g + .2 * h, z], { seg: 7 }); for (let i = 0; i < 4; i++) { const T = { y: (.38 + i * .42) * h, r: (.66 - i * .14) * h, top: (.38 + i * .42 + .62) * h, in: .1 * h }; skirt(x, g, z, T, i, 38, .36, 2); const q = (T.top - T.y) * (i > 2 ? .45 : .8); b.cyl('flat', '#0d2f38', T.r * .78, .03, q, [x, g + T.y + q / 2, z], { seg: 9, ink: 0 }); } };
  for (const [x, z, h] of [[-4.75, -4.75, 1.45], [-3.7, -5.0, 1.0], [-5.0, -3.55, 1.12], [-3.95, -3.95, .8], [5.1, -2.2, .72], [-5.12, 2.35, .7], [2.7, -5.1, .82], [-1.7, -5.12, .62], [-2.6, 5.15, .6], [5.15, .55, .62]]) pine(x, z, h);
  for (const [x, z] of [[-.4, 5.2], [5.2, 2.7], [2.9, 5.25], [-5.2, -.9], [1.0, -5.2], [-5.2, 5.2], [5.2, -5.2], [1.75, .4], [.4, 1.8]]) { const g = height(x, z); for (let k = 0; k < 16; k++) { const a = R() * 6.28, q = Math.sqrt(R()) * .26, y = .08 + R() * .2; card(x + Math.cos(a) * q, g + y, z + Math.sin(a) * q, [Math.cos(a), 1, Math.sin(a)], y > .19 && k % 2 ? 3 : 2, .27, 0); if (k < 5) b.ball('glow', '#ff4a4f', .035, [x + Math.cos(a) * q * 1.1, g + y + .07, z + Math.sin(a) * q * 1.1], { d: 0, glow: .75, ink: 0 }); } }
  root.add(meshOf(instanced({ iP: [pos, 3], iN: [nrm, 3], iD: [dat, 4] }, pos.length / 3), cards));

  // the house in the trunk; its door looks along the path
  b.cyl('bark', '#8a5f4c', 1.12, .92, 1.9, [0, .95, 0], { seg: 14 });
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + .3; if (Math.abs(((a - PI / 4 + PI) % (2 * PI)) - PI) < .5) continue; b.limb('bark', '#7d5445', [Math.cos(a) * .85, .55, Math.sin(a) * .85], [Math.cos(a) * 1.75, .06, Math.sin(a) * 1.75], .24, .09, { seg: 7 }); b.ball('snow', '#eef4ff', .16, [Math.cos(a) * 1.4, .27, Math.sin(a) * 1.4], { s: [1.3, .5, 1.1], d: 1 }); }
  b.within({ r: [0, PI / 4, 0] }, () => b.within({ p: [0, 0, 1.92] }, () => {
    b.box('wood', '#9a6448', [1.16, 1.5, 1.5], [0, .78, .2]);
    b.box('wood', '#6e4636', [.86, 1.2, .16], [0, .74, 1.02]); b.cyl('wood', '#6e4636', .43, .43, .16, [0, 1.3, 1.02], { r: [PI / 2, 0, 0], seg: 14 });
    b.box('wood', '#d2434a', [.62, 1.1, .1], [0, .72, 1.1]); b.cyl('wood', '#d2434a', .31, .31, .1, [0, 1.26, 1.1], { r: [PI / 2, 0, 0], seg: 14 }); b.cyl('glow', '#ffd98a', .15, .15, .03, [0, 1.3, 1.16], { r: [PI / 2, 0, 0], seg: 10, glow: 1.25, ink: 0 });
    b.torus('flat', '#2f8a55', .15, .05, [0, .88, 1.18], { seg: 12 }); b.ball('flat', '#ffcf4a', .05, [0, .74, 1.22], { d: 1 }); b.ball('flat', '#ffcf4a', .035, [.22, .66, 1.18], { d: 1 });
    b.box('stone', '#a8a3b8', [1.0, .14, .5], [0, .17, 1.35]); b.box('stone', '#a8a3b8', [1.25, .1, .7], [0, .08, 1.45]);
    b.prism('wood', '#9a6448', 1.16, .5, 1.5, [0, 1.5, .2]); b.prism('snow', '#eef4ff', 1.5, .66, 1.86, [0, 1.62, .36]); b.prism('tile', '#b5434c', 1.62, .62, 1.96, [0, 1.52, .36]); b.box('glow', '#ffd27a', [.12, .17, .12], [.52, 1.12, 1.16], { glow: 1.4, ink: 0 });
    for (const s of [-1, 1]) b.within({ p: [s * -.44, 0, .2], r: [0, s * PI / 2, 0] }, () => { b.cyl('wood', '#6e4636', .29, .29, .12, [0, 1.02, 1.0], { r: [PI / 2, 0, 0], seg: 12 }); b.cyl('glow', '#ffca6a', .22, .22, .06, [0, 1.02, 1.05], { r: [PI / 2, 0, 0], seg: 12, glow: 1.3, ink: 0 }); b.box('wood', '#6e4636', [.04, .44, .05], [0, 1.02, 1.09], { ink: 0 }); b.box('wood', '#6e4636', [.44, .04, .05], [0, 1.02, 1.09], { ink: 0 }); b.box('snow', '#eef4ff', [.56, .08, .16], [0, .72, 1.08]); });
  }));
  light(0, [2.45, .95, 2.45], WARM, 3.4, 3.4);
  // attic windows between the branches
  const dorm = [[1, .32], [1, 2.35], [1, 4.4], [2, 1.35], [2, 3.5], [2, 5.7], [4, .75], [4, 2.9], [4, 5.0]];
  dorm.forEach(([i, a]) => { const T = TIERS[i], q = T.r * .80; b.within({ p: [Math.cos(a) * q, T.y + .33, Math.sin(a) * q], r: [0, PI / 2 - a, 0], s: i > 3 ? .8 : 1 }, () => { b.box('wood', '#a8704c', [.62, .56, .8], [0, .05, 0]); b.box('glow', '#ffcb68', [.34, .36, .04], [0, .04, .41], { glow: 1.35, ink: 0 }); b.box('wood', '#5d3a30', [.035, .38, .05], [0, .04, .42], { ink: 0 }); b.box('wood', '#5d3a30', [.36, .035, .05], [0, .04, .42], { ink: 0 }); b.box('snow', '#eef4ff', [.46, .07, .12], [0, -.18, .46]); b.prism('snow', '#f2f7ff', .92, .42, 1.0, [0, .36, .03]); b.prism('tile', '#b04a50', .95, .34, 1.02, [0, .31, .03]); }); });
  light(24, [2.9, 2.2, 1.0], WARM, .8, 2.2); light(25, [.4, 3.0, 2.6], WARM, .8, 2.2);

  // baubles and strings of lights
  const BULB = [[1, .25, .2], [1, .72, .2], [.25, .95, .45], [.3, .62, 1], [1, .38, .78]], bp = [], bd = [], bc = [];
  TIERS.forEach((T, i) => {
    const n = Math.round(T.r * 5.2) + 2; for (let k = 0; k < n; k++) { const a = (k + .5) / n * 6.283 + i, q = T.r * 1.0; if (!i && Math.cos(a - PI / 4) > .93) continue; b.ball('flat', ['#e23b44', '#f4b63a', '#4aa3f0', '#e86bb0'][(k + i) % 4], .1 + (k * 7 % 3) * .025, [Math.cos(a) * q, T.y - .1 - (k % 2) * .06, Math.sin(a) * q], { d: 2 }); }
    const m = Math.round(T.r * 15); for (let k = 0; k < m; k++) { const a = k / m * 6.283 + i * .7, sag = Math.abs(Math.sin(a * Math.max(3, Math.round(T.r * 2)))), t = .16 + .3 * (1 - sag), q = lerp(T.r, T.in, t) + .13, c = BULB[(k + i) % 5]; bp.push(Math.cos(a) * q, lerp(T.y, T.top, t ** 1.15) + .08, Math.sin(a) * q); bd.push(3, r(), 0, 0); bc.push(...c, 0); }
  });
  // the same lights along the cottage and the station are added below through `string`
  const string = (p0, p1, n, sag) => { for (let k = 0; k <= n; k++) { const t = k / n; bp.push(lerp(p0[0], p1[0], t), lerp(p0[1], p1[1], t) - Math.sin(t * PI) * sag, lerp(p0[2], p1[2], t)); bd.push(2, r(), 0, 0); bc.push(...BULB[k % 5], 0); } };
  const TL = [[.4, 1.9, 0], [2.5, 1.9, 1], [4.6, 1.9, 3], [1.4, 3.2, 4], [3.5, 3.3, 1], [5.6, 3.2, 2], [.2, 4.9, 1], [2.3, 4.9, 3], [4.3, 4.9, 0]];
  TL.forEach(([a, y, c], i) => { const q = 3.35 * (1 - (y - 1.2) / 6.6) + .5; light(15 + i, [Math.cos(a) * q, y, Math.sin(a) * q], BULB[c], 1.45, 2.9); });

  // the star
  const star = mesh((k) => { const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 + PI / 2, q = i % 2 ? .27 : .62; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } sh.closePath(); k.add(new THREE.ExtrudeGeometry(sh, { depth: .1, bevelEnabled: true, bevelThickness: .1, bevelSize: .06, bevelSegments: 1 }).translate(0, 0, -.05), 'glow', '#ffd24a', { glow: 1.5, ink: .2 }); });
  star.position.set(0, 8.15, 0); light(14, [0, 8.3, 0], [1, .70, .26], 3.6, 4.6);

  // ---------------------------------------------------------------- the railway
  const at = (a, q = RING) => [Math.cos(a) * q, 0, Math.sin(a) * q];
  for (let i = 0; i < 88; i++) { const a = i / 88 * 6.283; b.box('wood', '#6b4a44', [.62, .06, .13], [Math.cos(a) * RING, .045, Math.sin(a) * RING], { r: [0, -a, 0], ink: .5 }); }
  for (const q of [-.17, .17]) b.torus('flat', '#b9bdd8', RING + q, .028, [0, .1, 0], { r: [PI / 2, 0, 0], a: 4, seg: 110, ink: .4 });
  // a tunnel through a snowdrift
  b.add(new THREE.TorusGeometry(RING, .98, 12, 18, TUN[1] * 2), 'snow', '#eaf2ff', { p: [0, .14, 0], r: [PI / 2, 0, -(TUN[0] - TUN[1])] , q: new THREE.Quaternion().setFromEuler(new THREE.Euler(PI / 2, 0, TUN[0] - TUN[1])) });
  for (const s of [-1, 1]) { const a = TUN[0] + s * TUN[1]; b.within({ p: at(a), r: [0, -a, 0] }, () => { b.cyl('flat', '#0c0d1e', .68, .68, .08, [0, .36, s * .02], { r: [PI / 2, 0, 0], seg: 14, ink: 0 }); for (let i = 0; i < 9; i++) { const u = i / 8 * PI; b.box('stone', i % 2 ? '#a7a2ba' : '#8d88a6', [.26, .3, .34], [Math.cos(u) * .78, .38 + Math.sin(u) * .78, s * .02], { r: [0, 0, u] }); } for (const x of [-.78, .78]) b.box('stone', '#9994b0', [.27, .5, .34], [x, .13, s * .02]); b.box('snow', '#f2f7ff', [.5, .13, .4], [0, 1.32, s * .02]); }); }
  const LOCO = (k) => { k.box('flat', '#2c2a42', [.98, .1, .4], [0, .2, 0]); k.cyl('flat', '#d63a42', .19, .19, .58, [.17, .44, 0], { r: [0, 0, PI / 2], seg: 12 }); k.cyl('flat', '#f2b93c', .2, .2, .05, [.3, .44, 0], { r: [0, 0, PI / 2], seg: 12 }); k.cyl('flat', '#f2b93c', .2, .2, .05, [.02, .44, 0], { r: [0, 0, PI / 2], seg: 12 }); k.cyl('flat', '#2c2a42', .195, .195, .05, [.47, .44, 0], { r: [0, 0, PI / 2], seg: 12 }); k.ball('glow', '#fff1b8', .075, [.53, .46, 0], { d: 1, glow: 1.8, ink: 0 }); k.cyl('flat', '#2c2a42', .06, .1, .24, [.33, .73, 0], { seg: 9 }); k.ball('flat', '#f2b93c', .08, [.1, .65, 0], { d: 1 }); k.box('flat', '#b52f3b', [.36, .46, .42], [-.27, .5, 0]); k.box('glow', '#ffcf70', [.18, .17, .44], [-.27, .58, 0], { glow: 1.2, ink: 0 }); k.box('flat', '#2c2a42', [.46, .06, .5], [-.27, .76, 0]); k.box('snow', '#f2f7ff', [.42, .06, .44], [-.27, .81, 0]); for (const x of [-.3, 0, .28]) for (const z of [-.2, .2]) k.cyl('flat', '#f2b93c', x < 0 ? .13 : .1, x < 0 ? .13 : .1, .05, [x, .16, z], { r: [PI / 2, 0, 0], seg: 10 }); k.prism('flat', '#f2b93c', .3, .13, .36, [.52, .1, 0]); };
  const CAR = (c, load) => (k) => { k.box('flat', '#2c2a42', [.8, .07, .36], [0, .19, 0]); for (const x of [-.24, .24]) for (const z of [-.19, .19]) k.cyl('flat', '#8d8fb0', .09, .09, .05, [x, .14, z], { r: [PI / 2, 0, 0], seg: 9 }); k.box('flat', '#2c2a42', [.2, .04, .06], [.48, .2, 0]); if (c) { k.box('wood', c, [.76, .24, .42], [0, .34, 0]); k.box('flat', '#f2b93c', [.78, .04, .44], [0, .46, 0], { ink: 0 }); } load(k); };
  const train = [LOCO, CAR('#2f8a58', (k) => { for (let i = 0; i < 9; i++) k.rock('flat', i % 3 ? '#2b2840' : '#454060', .11, [(i % 3 - 1) * .22, .5 + (i % 2) * .05, (Math.floor(i / 3) - 1) * .12], { r: [i, i * 2, 0] }); }), CAR('#3a6fc4', (k) => { k.gift([-.2, .44, .02], .3, '#e23b44', '#ffe08a', .2); k.gift([.16, .44, -.04], .34, '#4fb06a', '#fff', -.3); k.gift([-.03, .7, 0], .24, '#f4b63a', '#d2434a', .6); }), CAR('#c9553f', (k) => { k.limb('bark', '#8a5f4c', [-.42, .56, 0], [.1, .6, 0], .05); for (let i = 0; i < 3; i++) k.cone('flat', ['#17604a', '#2c8653', '#3f9d5c'][i], .22 - i * .045, .3, [.02 + i * .18, .6, 0], { r: [0, 0, -PI / 2], seg: 8 }); }), CAR(null, (k) => { k.box('wood', '#7a4fb8', [.74, .44, .42], [0, .45, 0]); for (const x of [-.2, .2]) k.box('glow', '#ffcf70', [.19, .18, .44], [x, .5, 0], { glow: 1.25, ink: 0 }); k.box('flat', '#2c2a42', [.86, .05, .52], [0, .69, 0]); k.box('snow', '#f2f7ff', [.8, .08, .46], [0, .75, 0]); k.box('flat', '#e23b44', [.05, .1, .1], [-.39, .4, .12], { ink: 0 }); })].map((d, i) => { const m = mesh(d, 3 + i); m.scale.setScalar(1.15); return m; });
  light(6, [0, .5, 0], [1, .80, .46], 2.1, 2.7); light(7, [0, .5, 0], WARM, 1.5, 1.8);
  const PUFFS = 26, puff = []; { const p = [], d = [], c = []; for (let i = 0; i < PUFFS; i++) { p.push(0, -30, 0); d.push(.95, i / PUFFS, r(), 0); c.push(1, 1, 1, 0); } const g = instanced({ iP: [p, 3], iD: [d, 4], iC: [c, 4] }, PUFFS); puff.push(g); root.add(meshOf(g, dotMaterial('smoke'), false)); }
  let born = new Array(PUFFS).fill(0);

  // ---------------------------------------------------------------- the four corners
  // left: a cottage
  b.within({ p: [-4.3, .06, 4.3], r: [0, PI / 4 - .12, 0] }, () => {
    b.box('stone', '#8d88a6', [1.72, .3, 1.36], [0, .1, 0]); b.box('flat', '#f0dcc0', [1.6, .95, 1.24], [0, .7, 0]); for (const x of [-.78, .78, 0]) b.box('wood', '#7a4d3a', [.1, .96, 1.28], [x, .7, 0]); b.box('wood', '#7a4d3a', [1.66, .1, 1.28], [0, 1.14, 0]);
    b.within({ r: [0, PI / 2, 0] }, () => { b.prism('flat', '#f0dcc0', 1.26, .8, 1.58, [0, 1.17, 0]); b.prism('tile', '#b5434c', 1.66, .98, 1.86, [0, 1.12, 0]); b.prism('snow', '#f2f7ff', 1.52, .96, 1.74, [0, 1.24, 0]); });
    b.box('wood', '#3f8a63', [.36, .66, .08], [.42, .56, .64]); b.ball('flat', '#ffcf4a', .03, [.53, .55, .7], { d: 0 }); b.box('glow', '#ffc864', [.44, .4, .05], [-.38, .72, .63], { glow: 1.35, ink: 0 }); b.box('wood', '#5d3a30', [.04, .42, .06], [-.38, .72, .64], { ink: 0 }); b.box('wood', '#5d3a30', [.46, .04, .06], [-.38, .72, .64], { ink: 0 }); b.box('snow', '#eef4ff', [.56, .08, .16], [-.38, .48, .68]);
    b.box('glow', '#ffc864', [.05, .38, .4], [.81, .74, 0], { glow: 1.3, ink: 0 }); b.box('brick', '#b8584c', [.3, .9, .3], [-.5, 1.95, -.2]); b.box('snow', '#f2f7ff', [.38, .1, .38], [-.5, 2.42, -.2]);
  });
  light(1, [-3.55, .95, 5.15], WARM, 2.8, 2.7); string([-4.75, 1.35, 5.25], [-3.3, 1.35, 4.3], 12, .1);
  { const p = [], d = [], c = []; for (let i = 0; i < 9; i++) { p.push(-4.5, 2.55, 3.85); d.push(.8, i / 9, r(), 0); c.push(1, 1, 1, 0); } root.add(meshOf(instanced({ iP: [p, 3], iD: [d, 4], iC: [c, 4] }, 9), dotMaterial('smoke'), false)); }
  // right: the station
  b.within({ p: [4.35, .04, -4.3], r: [0, -PI / 4, 0] }, () => { b.box('stone', '#9b96b2', [2.3, .24, 1.1], [0, .1, 0]); b.box('snow', '#eef4ff', [2.34, .05, .3], [0, .23, -.42]); for (const x of [-.85, .85]) for (const z of [-.32, .3]) b.limb('wood', '#3f7f6a', [x, .2, z], [x, 1.2, z], .05); b.box('wood', '#c98f5a', [1.7, .72, .07], [0, .72, -.34]); b.box('flat', '#e23b44', [.5, .3, .04], [-.42, .85, -.29]); b.box('flat', '#3a6fc4', [.4, .34, .04], [.42, .85, -.29]); b.box('wood', '#8a5f4c', [.9, .07, .26], [0, .45, -.12]); b.within({ r: [0, PI / 2, 0] }, () => { b.prism('tile', '#3f7f8a', 1.12, .46, 2.2, [0, 1.2, 0]); b.prism('snow', '#f2f7ff', 1.0, .46, 2.06, [0, 1.29, 0]); }); b.limb('flat', '#3a3654', [1.02, .2, .38], [1.02, 1.35, .38], .035); b.cyl('glow', '#fff3cf', .19, .19, .1, [1.02, 1.5, .38], { r: [PI / 2, 0, 0], seg: 14, glow: .95, ink: .4 }); b.box('flat', '#2a2030', [.025, .12, .13], [1.02, 1.54, .38], { ink: 0 }); b.box('flat', '#2a2030', [.09, .025, .13], [1.06, 1.5, .38], { ink: 0 }); b.box('glow', '#ffd27a', [.14, .1, .14], [0, 1.12, .1], { glow: 1.4, ink: 0 }); b.gift([-.68, .22, .2], .26, '#7a4fb8', '#ffe08a', .3); });
  light(2, [3.95, 1.0, -3.85], WARM, 2.7, 2.6); string([3.35, 1.32, -4.05], [4.6, 1.32, -2.85], 8, .1);
  // lamps
  b.lamp([5.12, height(5.12, 1.55), 1.55]); light(3, [5.12, 1.35, 1.55], WARM, 2.6, 2.7); b.lamp([1.95, height(1.95, 5.15), 5.15]); light(4, [1.95, 1.35, 5.15], WARM, 2.6, 2.7); b.lamp([-5.1, height(-5.1, -2.2), -2.2]); light(5, [-5.1, 1.35, -2.2], WARM, 2.4, 2.6);
  // presents round the trunk
  for (const [x, z, s, c, k, t] of [[2.35, .95, .5, '#e23b44', '#ffe08a', .3], [2.75, .35, .36, '#3a6fc4', '#ffffff', .9], [2.0, .15, .42, '#f4b63a', '#d2434a', .1], [.95, 2.4, .52, '#4fb06a', '#fff2c0', .5], [.25, 2.75, .36, '#e86bb0', '#ffffff', 1.1], [-.3, 2.2, .44, '#7a4fb8', '#ffd860', .2], [1.35, 2.75, .28, '#3fb8c8', '#fff', .4], [2.95, 1.05, .27, '#7a4fb8', '#ffe08a', .7], [-2.4, .6, .45, '#e23b44', '#fff', .6], [-2.0, -1.5, .4, '#3a6fc4', '#ffe08a', .3], [.7, -2.5, .46, '#f4b63a', '#3a6fc4', .8]]) b.gift([x, height(x, z), z], s, c, k, t);
  // a snowman, facing the default view
  b.within({ p: [.85, height(.85, 5.12), 5.12], r: [0, .5, 0] }, () => { b.ball('snow', '#f4f8ff', .3, [0, .25, 0]); b.ball('snow', '#f4f8ff', .22, [0, .63, 0]); b.ball('snow', '#f4f8ff', .17, [0, .94, 0]); b.cone('flat', '#ff8a34', .04, .2, [0, .94, .24], { r: [PI / 2, 0, 0], seg: 6 }); for (const x of [-.06, .06]) b.box('flat', '#1f1a2c', [.04, .05, .04], [x, 1.0, .155], { ink: 0 }); for (const y of [.55, .68]) b.box('flat', '#1f1a2c', [.045, .045, .04], [0, y, .215], { ink: 0 }); b.torus('flat', '#d2434a', .16, .05, [0, .8, 0], { r: [PI / 2, 0, 0], seg: 12 }); b.box('flat', '#d2434a', [.08, .24, .05], [.1, .68, .19]); b.cyl('flat', '#2c2a42', .2, .2, .03, [0, 1.08, 0]); b.cyl('flat', '#2c2a42', .13, .14, .2, [0, 1.18, 0]); b.limb('bark', '#6d4a44', [.18, .68, 0], [.48, .86, .05], .02); b.limb('bark', '#6d4a44', [-.18, .68, 0], [-.48, .82, .08], .02); });

  // ---------------------------------------------------------------- inside the block
  const hole = (i, mat, c, floor, d, draw) => { const [f, x, y, w, h] = CAVE[i]; b.face(f, () => { b.room(mat, c, [w + .25, h + .22, d], [x, y, S - .03], floor); draw(x, y - h / 2 - .11, w, h, d); }); };
  const world = (f, p) => { const a = f * PI / 2; return [p[0] * Math.cos(a) + p[2] * Math.sin(a), p[1], -p[0] * Math.sin(a) + p[2] * Math.cos(a)]; };
  // front: the workshop
  hole(0, 'brick', '#8d5a58', '#a87850', 2.1, (x, y, w, h) => {
    const z = S - 2; b.box('wood', '#b98256', [w, .06, 2.1], [x, y + .03, S - 1.05]);
    b.within({ p: [x - 1.75, y, S - 1.35], r: [0, .35, 0] }, () => { b.box('stone', '#8d88a6', [1.0, 1.25, .8], [0, .62, 0]); b.box('fire', '#ff8a2a', [.5, .5, .05], [0, .42, .4], { glow: .5, ink: 0 }); b.box('flat', '#2c2a42', [.6, .07, .12], [0, .7, .43]); for (const q of [-.12, .12]) b.box('flat', '#2c2a42', [.03, .5, .05], [q, .42, .44], { ink: 0 }); b.cyl('flat', '#6a6888', .16, .16, .9, [0, 1.6, -.1]); });
    b.box('flat', '#54506e', [2.7, .1, .5], [x + .55, y + .33, S - .5]); b.box('flat', '#2c2a42', [2.7, .04, .42], [x + .55, y + .40, S - .5]); for (const q of [-.6, .3, 1.2]) b.box('flat', '#3f3b58', [.1, .34, .4], [x + .3 + q, y + .17, S - .5]);
    for (const [q, v] of [[-.45, 1.05], [.85, 1.12]]) { b.box('wood', '#8a5f4c', [1.15, .05, .24], [x + q, y + v, z + .1]); ['#e23b44', '#4fb06a', '#f4b63a', '#3a6fc4'].forEach((c, i) => (i % 2 ? b.ball('flat', c, .1, [x + q - .4 + i * .26, y + v + .12, z + .12], { d: 1 }) : b.box('flat', c, [.16, .2, .14], [x + q - .4 + i * .26, y + v + .12, z + .12]))); }
    b.gift([x + 1.95, y + .06, S - .95], .5, '#e23b44', '#ffe08a', .3); b.gift([x + 1.6, y + .06, S - 1.5], .44, '#3a6fc4', '#fff', .7); b.gift([x + 2.0, y + .46, S - 1.05], .32, '#4fb06a', '#ffe08a', .1); b.gift([x + 2.15, y + .06, S - .42], .26, '#f4b63a', '#d2434a', .6);
    for (const q of [-.9, .8]) { b.limb('flat', '#2c2a42', [x + q, y + 2.1, S - .9], [x + q, y + 1.68, S - .9], .015); b.cone('flat', '#3f8a63', .17, .14, [x + q, y + 1.63, S - .9], { seg: 8 }); b.ball('glow', '#ffe2a0', .07, [x + q, y + 1.55, S - .9], { d: 1, glow: 1.7, ink: 0 }); }
    for (const s of [-1, 1]) for (let i = 0; i < 10; i++) b.cyl('flat', i % 2 ? '#e23b44' : '#f6f4ff', .085, .085, .2, [x + s * (w / 2 - .02), y + .14 + i * .2, S + .02], { seg: 8, ink: .7 });
    b.box('wood', '#8a5f4c', [w + .3, .16, .24], [x, y + 2.05, S + .02]); for (let i = 0; i < 9; i++) b.ball('snow', '#f2f7ff', .15, [x - w / 2 + i * w / 8, y + 2.15, S + .04], { s: [1.4, .6, .8], d: 1 });
  });
  { const [f, x, y, , h] = CAVE[0], y0 = y - h / 2; light(8, world(f, [x - 1.5, y0 + .55, S - .75]), [1, .45, .14], 4.2, 2.8); light(9, world(f, [x + .6, y0 + 1.35, S - .7]), [1, .72, .38], 3.0, 2.9); }
  // right: the spring falls into a grotto of ice
  hole(1, 'stone', '#4d5a96', '#3a4c8c', 1.8, (x, y, w) => { b.crystals([x - .75, y + .1, S - .7], [.2, 1, .3], ['#1f7fd8', '#3fb8ee', '#a8ecff'], 7, 1.1, r, .42); b.crystals([x + .8, y + .1, S - .9], [-.2, 1, .2], ['#1f7fd8', '#3fb8ee', '#a8ecff'], 7, 1.25, r, .42); b.crystals([x + .3, y + 2.2, S - 1.1], [.1, -1, .1], ['#4f9be8', '#9adcff'], 6, .8, r, .6); b.cyl('ice', '#5fd0f4', .82, .92, .16, [x - .2, y + .1, S - .35], { seg: 14, glow: .25 }); for (let i = 0; i < 9; i++) { const a = i / 8 * PI; b.rock('stone', i % 2 ? '#8088b8' : '#6a72a6', .2, [x - .2 + Math.cos(a) * .95, y + .12, S - .35 + Math.sin(a) * .62], { r: [i, i, 0] }); } });
  { const [f, x, y, , h] = CAVE[1]; const y0 = y - h / 2, g = new THREE.PlaneGeometry(.66, 1, 1, 1); b.face(f, () => { b.add(g, 'fall', '#ffffff', { s: [1, .1 - y0 - .1, 1], p: [-4.3, (.0 + y0) / 2 + .02, S + .14], ink: 0 }); b.add(new THREE.PlaneGeometry(.66, .5), 'fall', '#ffffff', { p: [-4.3, -.03, S - .12], r: [-PI / 2, 0, 0], ink: 0 }); }); light(10, world(f, [x, y0 + .7, S - .1]), [.16, .62, 1], 2.6, 2.9); }
  // right: somebody very old, still in a festive mood
  hole(2, 'ice', '#33548f', '#46689f', 1.3, (x, y, w) => {
    const B = '#efe6cf', D = '#cfc2ac', z = S - .62; let px = x - 1.45, py = y + .5; const sp = [[-1.45, .5], [-1.05, .82], [-.6, 1.0], [-.1, 1.05], [.38, 1.0], [.72, 1.12], [.92, 1.3]]; for (let i = 1; i < sp.length; i++) { b.limb('flat', B, [x + sp[i - 1][0], y + sp[i - 1][1], z], [x + sp[i][0], y + sp[i][1], z], .05 + i * .008, .055 + i * .008); b.ball('flat', B, .085, [x + sp[i][0], y + sp[i][1], z], { d: 0 }); }
    for (let i = 0; i < 5; i++) b.torus('flat', i % 2 ? B : D, .34 - Math.abs(i - 2) * .05, .035, [x - .58 + i * .2, y + .78, z + .1], { r: [0, .35, PI * .62], arc: PI * 1.05, a: 4, seg: 10 });
    for (const [q, k] of [[-.62, 0], [-.42, .16]]) { b.limb('flat', B, [x + q, y + .92, z + .1], [x + q + .2, y + .5, z + .22], .06, .05); b.limb('flat', B, [x + q + .2, y + .5, z + .22], [x + q + .04, y + .18, z + .2 + k], .05, .04); b.box('flat', D, [.26, .07, .14], [x + q + .12, y + .15, z + .22 + k]); } b.limb('flat', D, [x + .42, y + .92, z + .1], [x + .6, y + .7, z + .22], .035); b.limb('flat', D, [x + .6, y + .7, z + .22], [x + .75, y + .76, z + .26], .025);
    b.within({ p: [x + 1.08, y + 1.34, z + .05], r: [0, 0, -.12] }, () => { b.box('flat', B, [.5, .34, .32], [0, .02, 0]); b.box('flat', B, [.42, .2, .26], [.38, -.04, 0]); b.box('flat', D, [.62, .09, .24], [.26, -.24, 0], { r: [0, 0, -.18] }); b.cyl('flat', '#1b2342', .085, .085, .36, [.03, .07, 0], { r: [PI / 2, 0, 0], seg: 8, ink: 0 }); for (let i = 0; i < 5; i++) b.cone('flat', '#ffffff', .03, .09, [.2 + i * .09, -.16, .12], { r: [PI, 0, 0], seg: 4, ink: 0 }); b.cyl('flat', '#f6f4ff', .21, .21, .1, [-.08, .23, 0], { r: [0, 0, .25] }); b.cone('flat', '#e23b44', .19, .42, [-.17, .46, 0], { r: [0, 0, .4], seg: 9 }); b.ball('flat', '#ffffff', .08, [-.27, .66, 0], { d: 1 }); });
    b.crystals([x - 1.4, y + .05, S - .4], [-.3, 1, .4], ['#5a78e0', '#8ab0ff', '#d0e4ff'], 5, .6, r, .5); b.crystals([x + 1.5, y + .05, S - .45], [.3, 1, .3], ['#5a78e0', '#8ab0ff', '#d0e4ff'], 5, .7, r, .5);
  });
  { const [f, x, y, , h] = CAVE[2]; light(11, world(f, [x + .3, y - h / 2 + .55, S + .15]), [.52, .66, 1], 3.0, 2.8); }
  // back: a bear that sleeps through all of it
  hole(3, 'wood', '#7a5248', '#8a5f4c', 1.9, (x, y, w) => { b.cyl('flat', '#b0404c', .82, .82, .04, [x - .3, y + .06, S - .86], { seg: 20 }); b.cyl('flat', '#f0d8b0', .62, .62, .05, [x - .3, y + .065, S - .86], { seg: 20, ink: 0 }); b.within({ p: [x + 1.35, y, S - 1.35], r: [0, -.35, 0] }, () => { b.box('brick', '#a85850', [.95, 1.2, .5], [0, .6, 0]); b.box('fire', '#ff8a2a', [.52, .5, .04], [0, .36, .25], { glow: .5, ink: 0 }); b.box('wood', '#5d3a30', [1.1, .1, .6], [0, 1.22, .04]); for (const q of [-.3, .02, .32]) { b.box('flat', q ? '#e23b44' : '#4fb06a', [.13, .26, .06], [q, 1.0, .29]); b.box('flat', '#ffffff', [.15, .06, .08], [q, 1.12, .29], { ink: 0 }); } }); b.box('wood', '#8a5f4c', [.36, .34, .36], [x - 1.5, y + .17, S - .6]); b.cyl('flat', '#fff6dc', .06, .06, .16, [x - 1.5, y + .42, S - .6], { seg: 7 }); b.ball('glow', '#ffd070', .06, [x - 1.5, y + .56, S - .6], { d: 1, s: [1, 1.5, 1], glow: 1.8, ink: 0 }); });
  const bear = mesh((k) => { k.ball('flat', '#8a5a40', .58, [0, .42, 0], { s: [1.3, .82, .95] }); k.ball('flat', '#3f68b4', .6, [-.18, .45, 0], { s: [1.08, .84, .99] }); k.torus('flat', '#f6f4ff', .5, .05, [.42, .43, 0], { r: [0, PI / 2, 0], seg: 18 }); k.ball('flat', '#96644a', .32, [.86, .4, .1]); k.ball('flat', '#caa07c', .15, [1.08, .34, .26], { s: [1, .8, 1] }); k.ball('flat', '#2a2030', .055, [1.18, .38, .34], { d: 1 }); k.ball('flat', '#8a5a40', .11, [.74, .68, .26], { d: 1 }); k.ball('flat', '#8a5a40', .11, [.86, .66, -.12], { d: 1 }); k.box('flat', '#2a2030', [.1, .025, .03], [.98, .47, .37], { r: [0, .5, .1], ink: 0 }); k.cone('flat', '#e23b44', .2, .5, [.6, .78, 0], { r: [0, 0, .9], seg: 9 }); k.ball('flat', '#fff', .08, [.38, .95, 0], { d: 1 }); });
  { const [f, x, y, , h] = CAVE[3], y0 = y - h / 2 - .05; bear.position.set(...world(f, [x - .45, y0, S - .8])); bear.rotation.y = f * PI / 2; light(12, world(f, [x + .9, y0 + .6, S - .55]), [1, .5, .18], 4.0, 3.2); tick.push((t) => { const s = 1 + Math.sin(t * 1.5) * .035; bear.scale.set(1 / Math.sqrt(s), s, 1); glow(12, .85 + .2 * noise(t * 5, 1)); }); }
  // left: the pink mine
  hole(4, 'stone', '#4a3a72', '#54437c', 1.9, (x, y) => { const C = ['#8a30c8', '#d048c0', '#f49ae0']; b.crystals([x - 1.0, y + .1, S - .8], [.2, 1, .3], C, 9, 1.35, r, .5); b.crystals([x + 1.1, y + .1, S - 1.0], [-.3, 1, .2], C, 8, 1.1, r, .5); b.crystals([x - .2, y + 2.25, S - .9], [0, -1, .1], C, 8, .9, r, .6); b.crystals([x + 1.35, y + 1.3, S - .5], [-1, .1, .3], C, 5, .7, r, .7); b.box('wood', '#8a5f4c', [.7, .36, .44], [x + .35, y + .3, S - .35]); for (const q of [-.2, .2]) b.cyl('flat', '#2c2a42', .1, .1, .5, [x + .35 + q, y + .1, S - .35], { r: [PI / 2, 0, 0], seg: 9 }); b.crystals([x + .35, y + .45, S - .35], [0, 1, 0], C, 7, .36, r, .9); });
  { const [f, x, y, , h] = CAVE[4]; light(13, world(f, [x - .1, y - h / 2 + .8, S - .35]), [1, .30, .80], 1.9, 3.0); }

  // ---------------------------------------------------------------- everyone who moves
  const folk = (coat, hat, p, ry, o, move, seed = 5) => { const m = mesh((k) => k.person(coat, hat, o), seed); m.position.set(...p); m.rotation.y = ry; tick.push((t) => move(m, t)); return m; };
  const [, wx, wy, , wh] = CAVE[0], fl = wy - wh / 2 - .05;
  const hammer = mesh((k) => { k.limb('wood', '#a8704c', [0, 0, 0], [0, .3, .1], .025); k.box('flat', '#b9bdd8', [.12, .12, .22], [0, .32, .1]); });
  folk('#3f9d5c', '#e23b44', [wx - .55, fl, S - 1.12], .35, {}, (m, t) => { m.position.y = fl + Math.abs(Math.sin(t * 4.2)) * .03; const k = Math.max(0, Math.sin(t * 4.2)); hammer.position.set(wx - .25, fl + .36, S - .98); hammer.rotation.x = -1.0 + 1.25 * (1 - k) ; });
  folk('#e23b44', '#3f9d5c', [wx + 1.15, fl, S - 1.25], -.2, { arms: [[-.2, .5, .1], [.2, .5, .1]] }, (m, t) => { m.position.y = fl + Math.abs(Math.sin(t * 2.6)) * .05; m.rotation.y = -.2 + Math.sin(t * 1.3) * .3; });
  const belt = ['#e23b44', '#f4b63a', '#3a6fc4', '#e86bb0', '#4fb06a'].map((c, i) => mesh((k) => k.gift([0, 0, 0], .27, c, i % 2 ? '#d2434a' : '#ffe08a'), i + 2));
  tick.push((t) => belt.forEach((g, i) => { const q = ((t * .28 + i * .53) % 2.65); g.position.set(wx - .72 + q, fl + .43, S - .5); g.scale.setScalar(smooth(0, .15, q) * smooth(2.65, 2.5, q) + .001); }));
  const [, mx, my, , mh] = CAVE[4], ml = my - mh / 2 - .08, mw = world(3, [mx - .35, ml, S - .45]);
  folk('#4a6fd0', '#f4b63a', mw, 3 * PI / 2 + .5, { beard: true }, (m, t) => { m.rotation.z = Math.sin(t * 3) * .07; m.position.y = ml + Math.max(0, Math.sin(t * 3)) * .04; });
  // two children and a snowball
  const kid = height(3.0, 5.15); folk('#4a8fe0', '#f4b63a', [2.45, height(2.45, 5.2), 5.2], PI / 2, { arms: [[-.2, .3, .1], [.16, .56, .1]] }, (m, t) => { const q = t % 3.4; m.position.y = height(2.45, 5.2) + (q < .5 ? Math.sin(q * 6.28) * .1 : 0); }); folk('#e86bb0', '#7a4fb8', [3.45, kid + .02, 5.3], -PI / 2, {}, (m, t) => { const q = (t % 3.4) - .95; m.position.y = kid + .02 + (q > 0 && q < .5 ? Math.sin(q * 6.28) * .16 : 0); m.rotation.z = q > 0 && q < .6 ? Math.sin(q * 5.2) * .25 : 0; });
  const snowball = mesh((k) => k.ball('snow', '#ffffff', .07, [0, 0, 0], { d: 1 })); tick.push((t) => { const q = ((t % 3.4) - .25) / .7; snowball.visible = q > 0 && q < 1; snowball.position.set(lerp(2.6, 3.4, q), kid + .55 + q * (1 - q) * 1.1, 5.24); });
  // a penguin on the ice
  const penguin = mesh((k) => { k.ball('flat', '#2b2d4e', .2, [0, .27, 0], { s: [.95, 1.3, .9] }); k.ball('flat', '#f6f8ff', .16, [0, .25, .06], { s: [.9, 1.2, .9] }); k.ball('flat', '#2b2d4e', .15, [0, .56, 0]); k.ball('flat', '#f6f8ff', .1, [0, .54, .07], { s: [1.1, .8, .8], d: 1 }); k.cone('flat', '#ff9a34', .045, .12, [0, .54, .18], { r: [PI / 2, 0, 0], seg: 5 }); for (const x of [-.05, .05]) k.box('flat', '#14142a', [.03, .04, .03], [x, .59, .135], { ink: 0 }); k.torus('flat', '#e23b44', .13, .045, [0, .44, 0], { r: [PI / 2, 0, 0], seg: 12 }); k.box('flat', '#e23b44', [.08, .05, .26], [.05, .43, -.22]); k.limb('flat', '#2b2d4e', [-.16, .36, 0], [-.36, .3, 0], .05, .03); k.limb('flat', '#2b2d4e', [.16, .36, 0], [.36, .3, 0], .05, .03); for (const x of [-.07, .07]) k.box('flat', '#ff9a34', [.08, .04, .17], [x, .02, .03]); });
  tick.push((t) => { const a = t * 1.15, q = .62 + Math.sin(t * .8) * .12; penguin.position.set(POND[0] + Math.cos(a) * q, -.07, POND[1] + Math.sin(a) * q); penguin.rotation.set(0, -a + (t % 7.5 < 1 ? (t % 7.5) * 12.566 : 0), .16); });
  // deer in the grove: heads go down and up
  [[-3.1, -4.35, .5, 0], [-4.45, -2.9, 1.2, 2.2]].forEach(([x, z, ry, ph]) => { const y = height(x, z), body = mesh((k) => { k.ball('flat', '#a86f4a', .22, [0, .5, 0], { s: [.75, .8, 1.35] }); k.ball('flat', '#f0e2cc', .1, [0, .52, -.28], { d: 1 }); for (const [a, c] of [[-.09, .2], [.09, .2], [-.09, -.18], [.09, -.18]]) k.limb('flat', '#8a5a40', [a, .4, c], [a, 0, c], .035, .028); }), head = mesh((k) => { k.limb('flat', '#a86f4a', [0, 0, 0], [0, .28, .12], .07, .06); k.ball('flat', '#b87d55', .11, [0, .33, .18], { s: [.85, .85, 1.3], d: 1 }); k.ball('flat', '#e23b44', .035, [0, .32, .33], { d: 0 }); for (const s of [-1, 1]) { k.limb('bark', '#e0c8a0', [s * .04, .42, .12], [s * .16, .62, .08], .018); k.limb('bark', '#e0c8a0', [s * .11, .53, .1], [s * .2, .54, .18], .014); } }); body.position.set(x, y, z); body.rotation.y = ry; head.position.set(x + Math.sin(ry) * .24, y + .56, z + Math.cos(ry) * .24); tick.push((t) => { head.rotation.set(smooth(.2, .8, Math.sin(t * .5 + ph)) * 1.5, ry, 0, 'YXZ'); }); });

  root.add(b.build(solid));

  // ---------------------------------------------------------------- small lights and snow
  const dots = (kind, p, d, c) => { const m = dotMaterial(kind), o = meshOf(instanced({ iP: [p, 3], iD: [d, 4], iC: [c, 4] }, p.length / 3), m, false); root.add(o); return o; };
  dots('bulb', bp, bd, bc);
  { const p = [], d = [], c = []; for (let i = 0; i < 620; i++) { p.push((r() - .5) * 17, r() * 14, (r() - .5) * 17); d.push(r() > .72 ? 2 : 1, r(), r(), 0); c.push(.78, .86, 1, 0); } dots('snow', p, d, c); }
  { const p = [], d = [], c = []; for (let i = 0; i < 150; i++) { p.push(0, 8.1, 0); d.push(2, r(), r(), (r() - .35) * 1.4); c.push(...(i % 3 ? [1, .8, .35] : [1, .97, .85]), .5 + r() * .9); } dots('spark', p, d, c); }
  { const p = [], d = [], c = [], put = (f, x, y, z, n, col, w) => { for (let i = 0; i < n; i++) { p.push(...world(f, [x + (r() - .5) * w, y + r() * .3, z + (r() - .5) * .8])); d.push(1.4, r(), r(), 1.5); c.push(...col, 0); } }; put(1, CAVE[1][1], -3.5, S - .2, 16, [.5, .9, 1], 2); put(3, CAVE[4][1], -3.4, S - .4, 16, [1, .6, .95], 2.4); put(0, CAVE[0][1] - 1.6, -3.0, S - .6, 9, [1, .6, .2], .6); put(2, CAVE[3][1] + 1.3, -3.1, S - .8, 8, [1, .6, .2], .5); dots('mote', p, d, c); }

  // ---------------------------------------------------------------- one big moment: the light runs up the tree and the star goes off
  let e = -6; const fire = () => { if (e > 8 || e < 0) e = 0; };
  let travel = .15;
  return {
    fire, get event() { return e; }, set event(v) { e = v; },
    update(t, dt) {
      U.uTime.value = t; e += dt; if (e > 21) e = 0;
      U.uWave.value = e >= 0 && e < 2.6 ? .4 + e * 3.1 : -9; U.uBurst.value = e >= 2.35 ? e - 2.35 : 99; U.uGold.value = smooth(2.2, 2.7, e) * smooth(8.5, 6.5, e);
      const flare = e > 2.3 ? Math.exp(-(e - 2.3) * .9) : 0, tw = 1 + .1 * Math.sin(t * 3.1);
      star.rotation.y = stage.view.yaw + Math.sin(t * .8) * .55; star.scale.setScalar(1 + flare * .55 + .03 * Math.sin(t * 3)); glow(14, tw + flare * 3.0);
      for (let i = 0; i < 9; i++) { const l = lights[15 + i], y = lp[15 + i].y, w = Math.exp(-(((y - U.uWave.value) * .9) ** 2)) * 3, g = Math.max(U.uGold.value, Math.min(1, w)), k = l.power * (.8 + .25 * Math.sin(t * (1.1 + i * .17) + i * 2) + w); lc[15 + i].set(lerp(l.c[0], 1, g), lerp(l.c[1], .7, g), lerp(l.c[2], .28, g)).multiplyScalar(k * (1 + g * .5)); }
      glow(8, .8 + .35 * noise(t * 7, 3)); glow(10, 1 + .12 * Math.sin(t * 2.3)); glow(13, 1 + .12 * Math.sin(t * 1.7));
      travel += dt * .30;
      train.forEach((m, i) => { const a = travel - i * .266 - (i ? .014 : 0), p = at(a); m.position.set(p[0], .02 + Math.abs(Math.sin(t * 9 + i * 1.3)) * .012, p[2]); m.rotation.y = -a - PI / 2; });
      { const a = travel + .2, p = at(a); lp[6].set(p[0], .55, p[2], 2.7); const q = at(travel - 4 * .266, RING + .1); lp[7].set(q[0], .7, q[2], 1.9); const inn = Math.abs(((a - TUN[0] + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI) < TUN[1] ? .1 : 1; glow(6, inn); }
      { const g = puff[0].attributes.iP, d = puff[0].attributes.iD, p = at(travel + .087), hid = Math.abs(((travel - TUN[0] + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI) < TUN[1] + .05; for (let i = 0; i < PUFFS; i++) { const a = (t * .16 + d.getY(i)) % 1; if (a < born[i]) { g.setXYZ(i, p[0], hid ? -30 : 1.0, p[2]); g.needsUpdate = true; } born[i] = a; } }
      for (const f of tick) f(t);
    },
  };
}
