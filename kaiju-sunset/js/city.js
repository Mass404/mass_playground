// The city: buildings made of pieces that can fall and fly back, a red tower, a harbour, roads, and everybody small.
import * as THREE from '../vendor/three.module.js';
import { S, DEEP, BAY, solidMaterial, cardMaterial, instanced, boxes, meshOf, folkMaterial } from './engine.js';
import { Builder, rng, noise, lerp, clamp, smooth } from './build.js';
import { hop, T, TOWER, EAST, WEST } from './story.js';
import { ROOMS, out } from './under.js';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), bay = (x, z, m = 0) => x > BAY - m && z < -BAY + m;
const mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), col = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };

function groundTexture() {
  const N = 512, d = new Uint8Array(N * N * 4);
  const road = (x, z) => { const A = Math.abs(x), B = Math.abs(z); return A < .58 && z > -4.15 ? 1 : B < .58 ? 2 : Math.abs(x + 2.52) < .21 && z > -4.15 ? 3 : Math.abs(x - 2.52) < .21 && z > -1.7 ? 3 : Math.abs(z - 2.52) < .21 ? 4 : Math.abs(z + 2.52) < .21 && x < 1.5 ? 4 : 0; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = ((i + .5) / N - .5) * S * 2, z = ((j + .5) / N - .5) * S * 2, n = noise(x * 2.4 + 5, z * 2.4), g = noise(i * 3.7 + .5, j * 3.7 + .5), r = road(x, z), A = Math.abs(x), B = Math.abs(z), o = (j * N + i) * 4, saw = (v) => ((v % 1) + 1) % 1; let c;
    if (r) { // lanes, crossings, the big crossing in the middle
      c = mix3([82, 76, 92], [100, 92, 104], n * .6 + g * .4); const main = r < 3, along = r === 1 || r === 3 ? z : x, across = r === 1 ? x : r === 2 ? z : r === 3 ? (x < 0 ? x + 2.52 : x - 2.52) : (z < 0 ? z + 2.52 : z - 2.52), other = r === 1 ? B : A;
      if (main && other > 1.05 && Math.abs(across) < .025 && saw(along * 2.2) < .55) c = [226, 206, 150]; if (main && Math.abs(Math.abs(across) - .53) < .022 && other > .62) c = [206, 196, 196]; if (!main && Math.abs(across) < .02 && saw(along * 2.6) < .5) c = [190, 180, 184];
      if (main && other > .64 && other < .98 && saw(across * 6.4) < .55) c = [228, 218, 212]; if (A < .58 && B < .58 && Math.abs(A - B) < .22 && saw((x * z > 0 ? x + z : z - x) * 4.6) < .5) c = [228, 218, 212];
    } else {
      const e = [[.09, 0], [-.09, 0], [0, .09], [0, -.09]].some(([a, b]) => road(x + a, z + b));
      if (e) { c = mix3([160, 148, 150], [182, 170, 168], g); if (saw(x * 5.5) < .12 || saw(z * 5.5) < .12) c = [138, 126, 134]; }
      else { const park = (z < -2.95 && x < 1.7) || (x > .75 && x < 2.2 && z > .75 && z < 2.2) || Math.hypot(x - 4.1, z - 4.1) < 1.35 || z > 5.1 || x > 5.15 || x < -5.3, tile = (Math.floor(x * 6) + Math.floor(z * 6)) & 1 ? 1 : .93; c = park ? mix3([92, 104, 66], [142, 138, 78], n * .7 + g * .3) : mix3([150, 136, 136], [172, 156, 150], n).map((v) => v * tile); if (park && g > .84) c = [206, 164, 70]; if (z < -4.35 && z > -4.62 && x < 1.75) c = mix3([176, 158, 146], [196, 176, 160], g); }
    }
    if (bay(x, z, .14) && !bay(x, z)) c = saw((x + z) * 4) < .5 ? [226, 184, 78] : [64, 58, 72];
    d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
}

// ------------------------------------------------------------------ buildings in pieces
// x, z, width, height, depth, style (0 office 1 flats 2 glass 3 brick), colour, falls at, pushed towards, comes back at
const B = [
  [EAST[0], EAST[1], 1.05, 1.95, .95, 0, '#d8c3b4', 23.66, [.7, .1], 55.2], [WEST[0] - .12, WEST[1], 1.05, 1.62, 1.0, 1, '#c98a72', 28.36, [-.7, 0], 55.6], [-1.42, 3.52, 1.0, 1.32, .8, 1, '#b9a8b8', 12.98, [.5, .3], 56.2],
  [-1.42, -1.42, 1.15, .62, 1.05, 3, '#b8705a', 10.18, [-.4, -.2], 57.0], [1.30, -1.36, .95, .52, .95, 3, '#a89a8a', 9.42, [.2, .5], 57.3], [-1.45, 1.45, 1.1, .84, 1.05, 0, '#c9b48e', 31.15, [-.6, .5], 56.6],
  [3.62, -1.12, .9, .72, .62, 3, '#b47a62', 31.95, [.7, -.4], 57.5], [-3.55, -3.35, .95, 1.62, .95, 2, '#7f86a8', 0, [0, 0], 0], [-3.5, 1.22, .85, 1.18, .85, 0, '#c7a3a0', 0, [0, 0], 0], [1.42, 3.55, 1.15, 1.06, .85, 0, '#d9b79a', 0, [0, 0], 0],
  [3.3, 2.05, .8, .58, .55, 3, '#a3684f', 23.85, [.3, .5], 57.2], [-1.35, -3.42, 1.2, .50, .75, 3, '#c9906a', 0, [0, 0], 0], [.98, -3.42, .7, .40, .6, 3, '#b98a80', 0, [0, 0], 0], [-3.5, 4.35, .8, .72, .75, 1, '#b59aa0', 0, [0, 0], 0], [-3.35, -2.15, .75, .86, .5, 3, '#96605a', 28.5, [-.5, -.4], 57.4]];
export const FALLS = B.filter((b) => b[7]).map((b) => ({ x: b[0], z: b[1], w: b[2], h: b[3], t: b[7], back: b[9] }));

function makeBlocks(material) {
  const r = rng(77), list = [], a = { iP: [], iS: [], iB: [], iC: [] };
  B.forEach(([x, z, w, h, d, style, color, t, dir, back], bi) => {
    const nx = Math.max(2, Math.round(w / .33)), ny = Math.max(2, Math.round(h / .28)), nz = Math.max(2, Math.round(d / .33)), seed = r() * 9, c = col(color);
    const put = (p, s, st, k) => {
      a.iP.push(...p); a.iS.push(...s); a.iB.push(w, h, d, st); a.iC.push(...k, seed);
      const out = V(p[0], 0, p[2]), v = V(out.x * (.5 + r() * 1.2) + dir[0] * (.6 + p[1] * .75) + (r() - .5) * .5, .3 + r() * 1.5, out.z * (.5 + r() * 1.2) + dir[1] * (.6 + p[1] * .75) + (r() - .5) * .5), rest = Math.min(...s) * .45 + Math.max(0, .34 - out.length() * .4) * r() * (h > 1 ? 1.7 : .8), g = 6.2, tl = (v.y + Math.sqrt(v.y * v.y + 2 * g * Math.max(.01, p[1] - rest))) / g;
      list.push({ t, back, x: x + p[0], y: p[1], z: z + p[2], v, rest, g, tl, wait: (1 - p[1] / h) * .16 + r() * .12, ax: V(r() - .5, r() - .5, r() - .5).normalize(), w: (r() - .5) * 11, o: p[1] / h * 1.5 + r() * .25, live: -1 });
    };
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) if (!i || !k || i === nx - 1 || k === nz - 1 || j === ny - 1) put([(i + .5) / nx * w - w / 2, (j + .5) / ny * h, (k + .5) / nz * d - d / 2], [w / nx, h / ny, d / nz], style, c);
    const roof = (dx, dz, s, k, st = -1) => put([dx, h + s[1] / 2, dz], s, st, col(k)); // tanks, coolers, signs
    if (h > .8) { roof(-w * .25, d * .2, [.2, .16, .2], '#b9b2bc'); roof(w * .22, -d * .22, [.26, .10, .18], '#8d8898'); roof(w * .2, d * .24, [.12, .22, .12], '#c76a4a'); } if (h > 1.1) roof(-.05, -.05, [.03, .5, .03], '#d2433a');
    if ([0, 2, 9].includes(bi)) roof(0, d * .5 - .04, [w * .72, .24, .05], bi ? '#ff5a78' : '#4fd6e8', -2); if ([3, 4, 10, 11, 14].includes(bi)) put([w * .5 + .035, h * .62, d * .30], [.05, h * .55, .13], -2, col(['#ff6a5a', '#ffd24a', '#5fd8c8'][bi % 3]));
  });
  const n = list.length, iT = new Float32Array(n * 3), iQ = new Float32Array(n * 4), geo = boxes({ iP: [a.iP, 3], iS: [a.iS, 3], iB: [a.iB, 4], iC: [a.iC, 4], iT: [iT, 3], iQ: [iQ, 4] }, n), q = new THREE.Quaternion();
  const set = (i, x, y, z, k) => { iT[i * 3] = x; iT[i * 3 + 1] = y; iT[i * 3 + 2] = z; iQ[i * 4] = k ? k.x : 0; iQ[i * 4 + 1] = k ? k.y : 0; iQ[i * 4 + 2] = k ? k.z : 0; iQ[i * 4 + 3] = k ? k.w : 1; };
  return {
    mesh: meshOf(geo, material),
    update(s) { // 0 standing, 1 falling, 2 lying, 3 flying back
      let dirty = false; for (let i = 0; i < n; i++) {
        const c = list[i]; let st, t, u;
        if (!c.t || s < c.t + c.wait) st = 0; else if (s < c.back + c.o) { t = Math.min(s - c.t - c.wait, c.tl); st = t < c.tl ? 1 : 2; } else { u = (s - c.back - c.o) / 1.1; st = u >= 1 ? 0 : 3; }
        if (st === c.live && (st === 0 || st === 2)) continue; c.live = st; dirty = true;
        if (!st) set(i, c.x, c.y, c.z);
        else if (st < 3) { q.setFromAxisAngle(c.ax, c.w * t); set(i, c.x + c.v.x * t, st === 2 ? c.rest : c.y + c.v.y * t - c.g * t * t / 2, c.z + c.v.z * t, q); }
        else { const e = u * u * (3 - 2 * u); q.setFromAxisAngle(c.ax, c.w * c.tl * (1 - e)); set(i, lerp(c.x + c.v.x * c.tl, c.x, e), lerp(c.rest, c.y, e) + Math.sin(u * PI) * .55, lerp(c.z + c.v.z * c.tl, c.z, e), q); }
      }
      if (dirty) { geo.attributes.iT.needsUpdate = true; geo.attributes.iQ.needsUpdate = true; }
    },
  };
}

const hollow = (f, x, y, m) => ROOMS.some(([g, a, b, w, h]) => g === f && Math.abs(x - a) < w / 2 + m && Math.abs(y - b) < h / 2 + m);

export function createCity(stage) {
  const root = stage.scene, solid = solidMaterial('solid', groundTexture()), b = new Builder(1.3), r = rng(9), tick = [];
  const mesh = (f, seed = 1) => { const k = new Builder(seed); f(k); const m = k.build(solid); root.add(m); return m; };

  // ---------------------------------------------------------------- the block
  const flat = (x0, x1, z0, z1) => b.add(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2), 'ground', '#ffffff'); flat(-S, BAY, -S, S); flat(BAY, S, -BAY, S);
  b.add(new THREE.PlaneGeometry(S - BAY, S - BAY).rotateX(-PI / 2), 'water', '#ffffff', { p: [(S + BAY) / 2, -.15, -(S + BAY) / 2] }); b.box('stone', '#a59a9e', [.05, .3, S - BAY], [BAY - .025, -.152, -(S + BAY) / 2]); b.box('stone', '#a59a9e', [S - BAY, .3, .05], [(S + BAY) / 2, -.152, -BAY + .025]);
  const side = new THREE.PlaneGeometry(S * 2, DEEP, 1, 1).translate(0, -DEEP / 2, 0);
  for (let f = 0; f < 4; f++) b.face(f, () => {
    b.add(side, 'side', '#ffffff', { p: [0, 0, S], seed: f, ink: .6 });
    for (let i = 0; i < 24; i++) { const x = lerp(-5.3, 5.3, (i + r() * .7) / 23), h = .3 + r() * r() * 1.5, w = .28 + r() * .36; b.cone('stone', ['#5a4658', '#4a3a52', '#6b5260'][i % 3], w, h, [clamp(x, -5.25, 5.25), -DEEP - h / 2 + .06, S - w * .8], { r: [PI, r() * 3, 0], seg: 6 }); }
    for (let i = 0; i < 15; i++) { let x = -5.3 + (i + r()) / 15 * 10.6, y = -.10; if ((f === 1 && x > 1.4) || (f === 2 && x < -1.4)) continue; const lean = (r() - .5) * .5; for (let k = 0, w = .040; k < 4; k++, w *= .68) { const nx = x + lean * .28 + (r() - .5) * .14, ny = y - .13 - r() * .10; if (hollow(f, nx, ny, .12)) break; b.limb('bark', '#a06f50', [x, y, S + .02], [nx, ny, S + .025], w, w * .7, { ink: .5 }); if (k === 1) b.limb('bark', '#a06f50', [x, y, S + .02], [x - lean * .3, y - .16, S + .025], w * .6, w * .3, { ink: .4 }); x = nx; y = ny; } }
    for (let i = 0; i < 2; i++) { const y = [-.50, -.66][i], x0 = f === 1 || f === 0 ? -5.2 : 1.6, n = f === 0 ? 0 : 1; for (let k = 0; k < n; k++) { const l = 1.1 + r() * .5; if (f === 1 && i === 0) { b.limb('flat', '#8b98a8', [x0, y, S + .03], [x0 + l * .45, y, S + .03], .050, .050, { seg: 8 }); b.cyl('flat', '#a4b0be', .066, .066, .07, [x0 + l * .45, y, S + .03], { r: [0, 0, PI / 2], seg: 8 }); } } }
  });
  b.add(new THREE.PlaneGeometry(S * 2, S * 2), 'stone', '#4b3a50', { p: [0, -DEEP + .02, 0], r: [PI / 2, 0, 0] });
  for (let i = 0; i < 46; i++) { const x = (r() - .5) * 10, z = (r() - .5) * 10, m = 1 - Math.max(Math.abs(x), Math.abs(z)) / 5.6, h = .4 + m * 2.4 * (.5 + r() * .7), w = .4 + r() * .6; b.cone('stone', ['#4a3a52', '#3f3148', '#59465c'][i % 3], w, h, [x, -DEEP - h / 2 + .05, z], { r: [PI, r() * 3, 0], seg: 6 }); }
  const fall = (f, x, w) => b.face(f, () => { b.add(new THREE.PlaneGeometry(w, 1), 'fall', '#ffffff', { s: [1, 3.3, 1], p: [x, -1.78, S + .07], ink: 0 }); b.add(new THREE.PlaneGeometry(w, .3), 'fall', '#ffffff', { p: [x, -.135, S - .08], r: [-PI / 2, 0, 0], ink: 0 }); }); fall(1, 4.2, .62); fall(2, -3.1, .5);

  const blocks = makeBlocks(solidMaterial('chunk', null)); root.add(blocks.mesh);

  // ---------------------------------------------------------------- small houses
  const house = (x, z, ry, w, d, h, wall, roof) => b.within({ p: [x, 0, z], r: [0, ry, 0] }, () => {
    b.box('flat', wall, [w, h, d], [0, h / 2, 0]); b.within({ r: [0, PI / 2, 0] }, () => { b.prism('flat', wall, d, .16, w, [0, h, 0]); b.prism('tile', roof, d + .13, .20, w + .12, [0, h - .01, 0]); });
    b.box('glow', '#ffc867', [w * .26, .10, .02], [-w * .2, h * .56, d / 2 + .005], { glow: .95, ink: 0 }); b.box('wood', '#7a4d3a', [.09, .17, .02], [w * .22, .085, d / 2 + .005], { ink: 0 }); b.box('glow', '#ffd98c', [.02, .10, d * .3], [w / 2 + .005, h * .56, 0], { glow: .8, ink: 0 }); b.box('glow', '#ffd98c', [w * .3, .10, .02], [0, h * .56, -d / 2 - .005], { glow: .8, ink: 0 });
  });
  const WALL = ['#ecd9c0', '#e0c4ae', '#d9cdc4', '#e8d0a8'], ROOF = ['#5f6f96', '#a84f42', '#6b7a5e', '#8a5a6a', '#4f5f86'];
  [[-2.0, 4.85, 0], [-1.2, 4.9, .05], [1.05, 4.85, 0], [1.85, 4.9, -.04], [2.75, 4.95, .06], [4.9, 1.9, PI / 2], [4.95, 1.05, PI / 2], [4.9, -.8, PI / 2], [-2.95, 5.0, 0], [3.0, 3.35, PI / 2], [4.95, 2.65, PI / 2]].forEach(([x, z, a], i) => house(x, z, a, .58 + (i * 7 % 3) * .05, .46, .30 + (i * 5 % 3) * .05, WALL[i % 4], ROOF[i % 5]));

  // ---------------------------------------------------------------- trees: ginkgo gold, some green, some red
  const ramps = [['#6a3a2a', '#a8602a', '#d9902e', '#f2bb42', '#ffe07a'], ['#2a3a34', '#3c5a3e', '#5b7a46', '#86984e', '#bcb562'], ['#6b2a30', '#a03c34', '#cc5a3a', '#e88650', '#ffb878'], ['#2c4230', '#456335', '#6c8a3c', '#a0ae48', '#dcd070'], ['#3a3a3a', '#5a5a34', '#8f8a3e', '#c4a648', '#f0d06a']], pos = [], nrm = [], dat = [], cards = cardMaterial(ramps); stage.keys.push(cards);
  const tree = (x, z, h, k, y0 = 0) => { b.limb('bark', '#6b4a3c', [x, y0, z], [x, y0 + h * .55, z], .035, .022); const q = h * .34; for (let i = 0; i < 26; i++) { const u = r() * 2 - 1, a = r() * 6.283, w = Math.sqrt(1 - u * u), R = q * (.55 + .45 * Math.cbrt(r())); pos.push(x + Math.cos(a) * w * R, y0 + h * .66 + u * R * .95, z + Math.sin(a) * w * R); nrm.push(Math.cos(a) * w, u * .8 + .25, Math.sin(a) * w); dat.push(k, .21 * (.8 + r() * .5), Math.floor(r() * 4) + Math.floor(r() * 4) / 4, (r() - .5) * .16 + u * .05); } };
  for (const z of [1.2, 1.75, 3.0, 3.6, 4.2]) for (const x of [-.78, .78]) tree(x, z, .52 + r() * .12, 0); for (const x of [-4.05, -2.05]) tree(x, .78, .5, 0); for (const x of [1.25, 1.75]) for (const z of [1.2, 1.8]) tree(x, z, .55, 0);
  for (const [x, z, h, k] of [[-3.0, -5.2, .5, 1], [-2.3, -5.2, .56, 0], [-4.7, -4.6, .6, 1], [-4.6, -5.25, .5, 2], [-4.55, -2.8, .5, 1], [.2, -3.0, .42, 0], [-.45, -3.1, .4, 2], [3.75, 3.35, .66, 2], [4.75, 3.5, .6, 1], [5.0, 4.4, .7, 2], [3.45, 4.4, .6, 1], [4.35, 5.1, .64, 0], [-.35, 5.3, .5, 1], [-5.3, 5.2, .55, 2], [5.25, 5.25, .5, 1], [5.2, .2, .48, 0]]) tree(x, z, h, k, Math.hypot(x - 4.1, z - 4.1) < 1.1 ? .22 : 0);

  // a living rim: grass over the edge, ivy down the cut, and rough grass in the parks
  const leaf = (x, y, z, size, k, n, light = 0) => { pos.push(x, y, z); nrm.push(...n); dat.push(k, size, Math.floor(r() * 4) + Math.floor(r() * 4) / 4, light); };
  for (let f = 0; f < 4; f++) { const N = out(f, [0, 0, 1]), side = [N[0] * .8, .5, N[2] * .8], dry = (x) => (f === 1 && x > BAY - .08) || (f === 2 && x < -BAY + .08);
    for (let x = -5.6; x < 5.6; x += .052) { if (dry(x)) continue; const k = noise(x * 1.3 + f * 9, 2) > .62 ? 4 : 3, q = noise(x * 2.2, f * 5); leaf(...out(f, [x, .01 + r() * .03, S - .02 - r() * .05]), .15 + q * .07, k, [N[0] * .3, .9, N[2] * .3], -.05 + r() * .06); leaf(...out(f, [x + r() * .05, -.05 - r() * (.05 + q * .12), S + .035]), .12 + q * .07, k, side, -.08 - r() * .08); }
    for (let i = 0; i < 13; i++) { let x = -5.4 + (i + r()) / 13 * 10.8, y = -.06; const n = 3 + Math.floor(r() * 9), k = r() < .3 ? 2 : 3; for (let j = 0; j < n; j++) { if (dry(x) || (dry(x + .3) && f === 1) || hollow(f, x, y, -.16)) break; for (let m = 0; m < 2; m++) leaf(...out(f, [x + (r() - .5) * .10, y + (r() - .5) * .05, S + .05 + r() * .03]), .13 * (1 - j / n * .45), k, side, .02 - j * .012); y -= .085; x += Math.sin(j * .9 + i) * .022; } } }
  for (let i = 0, n = 0; i < 6000 && n < 760; i++) { const x = (r() - .5) * 11, z = (r() - .5) * 11, green = (z < -4.72 && x < 1.7) || (z < -2.95 && z > -4.3 && x < 1.6 && Math.abs(x) > .62 && Math.abs(x + 2.52) > .28) || z > 5.18 || x > 5.22 || x < -5.36 || (x > .82 && x < 2.15 && z > .82 && z < 2.15); if (!green || bay(x, z, .08) || (Math.abs(x + 3.74) < .55 && Math.abs(z + 4.8) < .55) || noise(x * 1.7 + 3, z * 1.7) < .42) continue; n++; leaf(x, .035, z, .10 + r() * .07, r() < .16 ? 0 : r() < .3 ? 4 : 3, [0, 1, 0], (r() - .5) * .22); }
  for (const [x, z] of [[-1.62, 5.18], [-.86, 5.2], [.66, 5.18], [1.46, 5.2], [2.3, 5.2], [-2.45, 5.22], [4.62, 1.46], [4.62, .1], [4.62, 2.28]]) for (let i = 0; i < 9; i++) leaf(x + (r() - .5) * .26, .07 + r() * .10, z + (r() - .5) * .16, .15, i % 4 ? 3 : 2, [(r() - .5), .9, (r() - .5)], (r() - .5) * .1);

  // ---------------------------------------------------------------- the shrine on its hill, the promenade, the wires, the quay
  b.ball('grass', '#7f8848', 1.30, [4.15, -.12, 4.15], { s: [1, .42, 1] }); for (let i = 0; i < 6; i++) b.box('stone', '#a89c9c', [.34, .07, .12], [4.15 - (1.12 - i * .11) * .707, .04 + i * .065, 4.15 - (1.12 - i * .11) * .707], { r: [0, PI / 4, 0] });
  b.within({ p: [3.72, .36, 3.72], r: [0, PI / 4, 0] }, () => { for (const x of [-.24, .24]) b.limb('flat', '#e2432e', [x, -.05, 0], [x * .92, .52, 0], .032); b.box('flat', '#e2432e', [.66, .045, .06], [0, .44, 0]); b.box('flat', '#e2432e', [.82, .05, .08], [0, .54, 0]); b.box('flat', '#3a2a34', [.86, .03, .10], [0, .58, 0]); });
  b.within({ p: [4.35, .40, 4.35], r: [0, PI + PI / 4, 0] }, () => { b.box('wood', '#b0764e', [.46, .30, .36], [0, .15, 0]); b.box('glow', '#ffcf76', [.18, .16, .02], [0, .14, .185], { glow: .9, ink: 0 }); b.within({ r: [0, PI / 2, 0] }, () => b.prism('tile', '#57607e', .60, .26, .66, [0, .29, 0])); });
  for (let x = -5.3; x < 1.8; x += .3) b.limb('flat', '#d9cdca', [x, 0, -5.5], [x, .10, -5.5], .010, .010, { ink: .2 }); b.box('flat', '#e8dcd4', [7.1, .018, .018], [-1.8, .105, -5.5], { ink: .3 });
  const lamp = (x, z) => { b.limb('flat', '#4a4056', [x, 0, z], [x, .50, z], .014); b.ball('glow', '#ffd68a', .045, [x, .53, z], { glow: 1.3, ink: 0, d: 1 }); };
  for (const [x, z] of [[-4.2, -4.4], [-2.4, -4.4], [-.3, -4.4], [1.55, -4.4], [.72, .72], [-.72, .72], [-.72, -.72], [.72, -.72], [.72, 2.3], [-.72, 2.3], [2.85, 2.9], [-2.2, 2.85], [4.4, .72], [.7, 5.2]]) lamp(x, z);
  const pole = (x, z) => { b.limb('wood', '#6d5148', [x, 0, z], [x, .92, z], .020, .016); for (const y of [.80, .88]) b.box('wood', '#6d5148', [.03, .02, .26], [x, y, z]); b.cyl('flat', '#a8a0aa', .035, .035, .09, [x + .04, .70, z], { seg: 6 }); }, PX = [-2.15, -.95, .95, 2.15, 3.2]; PX.forEach((x) => pole(x, 4.45));
  for (let i = 0; i < PX.length - 1; i++) for (const dz of [-.12, .12]) for (let k = 0; k < 6; k++) { const at = (u) => [lerp(PX[i], PX[i + 1], u), .89 - Math.sin(u * PI) * .10, 4.45 + dz]; b.limb('flat', '#2c2036', at(k / 6), at((k + 1) / 6), .006, .006, { seg: 3, ink: 0 }); }
  b.within({ p: [5.05, 0, -1.38] }, () => { for (const x of [-.22, .22]) for (const z of [-.2, .2]) b.limb('flat', '#e06a34', [x, 0, z], [x * .8, .95, z], .028); b.box('flat', '#e06a34', [.10, .09, 1.7], [0, 1.0, -.45]); b.box('flat', '#f2e2d0', [.22, .16, .22], [0, .90, .05]); b.limb('flat', '#e06a34', [0, 1.04, 0], [0, 1.42, .1], .02); b.limb('flat', '#e06a34', [0, 1.40, .1], [0, 1.05, -1.2], .010); b.limb('flat', '#2c2036', [0, .98, -1.1], [0, .30, -1.1], .007, .007, { seg: 3 }); b.box('flat', '#4a8ab0', [.2, .13, .34], [0, .22, -1.1]); });
  for (const [x, z, y, c, a] of [[4.35, -1.55, 0, '#4a8ab0', 0], [4.35, -1.55, .15, '#d2603a', 0], [4.35, -1.30, 0, '#d9a63e', 0], [2.35, -1.62, 0, '#5f8f6a', .1], [1.62, -4.25, 0, '#d2603a', PI / 2], [1.62, -4.25, .15, '#8a93b8', PI / 2]]) b.box('flat', c, [.40, .15, .19], [x, y + .075, z], { r: [0, a, 0] });
  b.box('flat', '#d9a63e', [.92, .03, .92], [-3.74, .012, -4.8]); for (let i = 0; i < 5; i++) for (const s of [1, -1]) { b.box('flat', '#2a2438', [.09, .034, .09], [-3.74 - .36 + i * .18, .013, -4.8 + s * .415], { ink: 0 }); b.box('flat', '#2a2438', [.09, .034, .09], [-3.74 + s * .415, .013, -4.8 - .36 + i * .18], { ink: 0 }); } b.box('flat', '#1c1830', [.74, .036, .74], [-3.74, .012, -4.8]); // where the third plane comes out
  // the elevated line along one side, with its station
  for (let z = -5.2; z <= 5.3; z += .95) { b.box('stone', '#a79ba2', [.14, .50, .14], [-4.86, .25, z]); b.box('stone', '#a79ba2', [.46, .07, .16], [-4.86, .47, z]); } b.box('flat', '#b8acb0', [.56, .06, 11.1], [-4.86, .53, 0]); for (const x of [-5.13, -4.59]) b.box('flat', '#cbbfc0', [.03, .11, 11.1], [x, .60, 0]);
  b.box('flat', '#c9bcbc', [.30, .06, 2.2], [-4.44, .53, 1.2]); b.box('tile', '#5a6f8a', [.46, .03, 1.9], [-4.40, .98, 1.2]); for (const z of [.4, 1.2, 2.0]) b.limb('flat', '#8f8694', [-4.32, .55, z], [-4.32, .98, z], .016); b.box('glow', '#fff0c4', [.03, .08, .5], [-4.42, .86, 1.2], { glow: .9, ink: 0 });
  root.add(b.build(solid)); root.add(meshOf(instanced({ iP: [pos, 3], iN: [nrm, 3], iD: [dat, 4] }, pos.length / 3), cards));

  // ---------------------------------------------------------------- the red tower: its upper part snaps off
  const wide = (y) => .52 * (1 - y / 4.7) ** 1.35 + .045, SEG = [[0, 1.25], [1.25, 2.55], [2.55, 3.7], [3.7, 4.55]], cut = 1.25;
  const lattice = (k, parts, y0) => parts.forEach(([a, z], i) => { const c = (i + (y0 ? 1 : 0)) % 2 ? '#f6ece4' : '#ee4a30', n = Math.max(2, Math.round((z - a) / .30)); for (let j = 0; j < n; j++) { const p = lerp(a, z, j / n), q = lerp(a, z, (j + 1) / n), P = wide(p), Q = wide(q), o = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    o.forEach(([x, w], m) => { const [X, W] = o[(m + 1) % 4]; k.limb('flat', c, [x * P, p - y0, w * P], [x * Q, q - y0, w * Q], .026, .026, { seg: 4 }); k.limb('flat', c, [x * P, p - y0, w * P], [X * Q, q - y0, W * Q], .011, .011, { seg: 3, ink: .3 }); k.limb('flat', c, [X * P, p - y0, W * P], [x * Q, q - y0, w * Q], .011, .011, { seg: 3, ink: .3 }); k.limb('flat', c, [x * Q, q - y0, w * Q], [X * Q, q - y0, W * Q], .014, .014, { seg: 3, ink: .4 }); }); } });
  const low = mesh((k) => { lattice(k, SEG.slice(0, 1), 0); k.box('flat', '#b8a8a8', [.8, .14, .8], [0, .07, 0]); k.box('glow', '#ffcf76', [.62, .07, .82], [0, .07, 0], { glow: .8, ink: 0 }); }); low.position.set(TOWER[0], 0, TOWER[1]);
  const high = mesh((k) => { lattice(k, SEG.slice(1), cut); k.box('flat', '#f6ece4', [.56, .20, .56], [0, .80, 0]); k.box('glow', '#ffd98c', [.58, .07, .58], [0, .81, 0], { glow: 1.0, ink: 0 }); k.box('flat', '#f6ece4', [.28, .12, .28], [0, 2.0, 0]); k.limb('flat', '#ee4a30', [0, 3.2, 0], [0, 3.75, 0], .018); k.ball('glow', '#ff5a3c', .05, [0, 3.76, 0], { glow: 1.6, ink: 0, d: 1 }); });
  tick.push((s) => { const t = s - 12.0, u = clamp(t / 1.12), bk = smooth(55.9, 58.2, s), a = (t < 0 ? 0 : 1.50 * u ** 2.3 - (u >= 1 ? Math.abs(Math.sin((t - 1.12) * 9)) * Math.exp(-(t - 1.12) * 5) * .10 : 0)) * (1 - bk); high.quaternion.setFromAxisAngle(V(-.12, 0, -1).normalize(), a); high.position.set(TOWER[0] + .16 * smooth(0, .4, a), cut - smooth(.9, 1.5, a) * .55, TOWER[1]); });

  // ---------------------------------------------------------------- trains, cars, soldiers, jets, ships
  const wagon = [0, 1, 2, 3].map((i) => mesh((k) => { k.box('train', i % 3 ? '#e8e2e0' : '#f0e8e2', [.86, .26, .26], [0, 0, 0], { seed: i }); k.box('flat', '#5a5466', [.80, .05, .20], [0, -.15, 0]); if (i === 0 || i === 3) k.box('glow', '#fff2c0', [.02, .05, .16], [(i ? -1 : 1) * .435, -.06, 0], { glow: 1.4, ink: 0 }); k.box('flat', '#8d8898', [.3, .05, .16], [.1, .15, 0]); }, i + 2)), TK = [[0, -3.2], [6.2, 1.2], [55, 1.2], [58.6, 3.3], [59.6, 3.3], [T, -3.2]];
  tick.push((s) => { let i = 0; while (i < TK.length - 2 && TK[i + 1][0] <= s) i++; const z = lerp(TK[i][1], TK[i + 1][1], smooth(TK[i][0], TK[i + 1][0], s)); wagon.forEach((m, n) => { const q = z + (1.5 - n) * .90; m.position.set(-4.86, .74 + hop(-4.86, q, s) * .5, q); m.rotation.y = -PI / 2; }); });

  const CARC = ['#e8d9d0', '#d2433a', '#3f6fa8', '#f0b63e', '#f4f0ee', '#5a5466', '#4a9a8a'], LANE = [[0, .27, 1], [0, -.27, -1], [1, .27, -1], [1, -.27, 1], [2, 2.60, 1], [3, 2.60, -1]], L = 11.0;
  const car = Array.from({ length: 15 }, (_, i) => mesh((k) => { const bus = i % 7 === 3, l = bus ? .44 : .25, c = bus ? '#e0703a' : CARC[i % 7]; k.box('flat', c, [l, bus ? .15 : .065, .125], [0, bus ? .10 : .055, 0]); k.box(bus ? 'glow' : 'flat', bus ? '#ffdf9a' : '#3a3f5e', [l * (bus ? .9 : .52), .055, .127], [bus ? 0 : -.01, bus ? .125 : .105, 0], { ink: 0, glow: bus ? .6 : 0 }); if (!bus) k.box('flat', c, [l * .46, .02, .115], [-.01, .14, 0]); k.box('glow', '#fff0b8', [.012, .025, .10], [l / 2, .05, 0], { glow: 1.1, ink: 0 }); k.box('glow', '#ff4a3a', [.012, .02, .10], [-l / 2, .055, 0], { glow: .9, ink: 0 }); }, i)), knock = car.map(() => [r() - .5, r() - .5, r()]);
  tick.push((s) => car.forEach((m, i) => { // they drive, stop when it roars, get knocked about, and drive on as if nothing had happened
    const [ax, off, dir] = LANE[i % 6], go = Math.min(s, 5 + .6 * (1 - Math.exp(-Math.max(0, s - 5) * 2))) + (s > 56.5 ? (s - 56.5) * 10 / (T - 56.5) : 0), u = ((i * .391 + go / 15.6) % 1) * L - L / 2, q = u * dir, across = ax === 0 || ax === 2; let x = across ? off : q, z = across ? q : off;
    const h = hop(x, z, s, 1.0), t = smooth(8, 9, s) * smooth(56.6, 55.2, s), c = knock[i], over = c[2] > .72; m.visible = !bay(x, z, .1) && !(ax === 0 && z < -4.1) && L / 2 - Math.abs(u) > .05; x += c[0] * .3 * t; z += c[1] * .3 * t;
    m.position.set(x, h * 1.5 + (over ? t * .13 : 0), z); m.rotation.set(h * c[0] * 6, (across ? (dir > 0 ? -PI / 2 : PI / 2) : dir > 0 ? 0 : PI) + c[0] * 2.2 * t, h * c[1] * 8 + (over ? t * PI : 0));
  }));

  const tank = Array.from({ length: 4 }, () => [mesh((k) => { k.box('flat', '#7a7f52', [.36, .09, .22], [0, .09, 0]); for (const z of [-.11, .11]) k.box('flat', '#3a3640', [.38, .08, .06], [0, .05, z]); }), mesh((k) => { k.box('flat', '#8a8f5c', [.17, .08, .15], [0, .17, 0]); k.limb('flat', '#6a6f48', [.06, .18, 0], [.30, .24, 0], .016); })]), TP = [[[-5.5, .3], [-2.7, .3]], [[-5.5, -.3], [-3.3, -.35]], [[.3, 5.5], [.3, 2.2]], [[-.3, 5.5], [-.3, 2.9]]], tanks = { fire: Array.from({ length: 12 }, (_, n) => [8.3 + n * .41, n % 4]), at: [] };
  tick.push((s, W) => tank.forEach(([a, t], i) => { const u = smooth(5.4 + i * .3, 8.0 + i * .2, s) * smooth(17.4, 14.2, s), [p, q] = TP[i], x = lerp(p[0], q[0], u), z = lerp(p[1], q[1], u), y = hop(x, z, s) * .9; a.visible = t.visible = u > .02; a.position.set(x, y, z); a.rotation.y = Math.atan2(-(q[1] - p[1]), q[0] - p[0]); const kick = tanks.fire.reduce((m, [f, n]) => (n === i && s > f && s < f + .4 ? 1 - (s - f) / .4 : m), 0), dir = Math.atan2(-(W.k.z - z), W.k.x - x); t.position.set(x - Math.cos(dir) * kick * .07, y, z + Math.sin(dir) * kick * .07); t.rotation.y = dir; tanks.at[i] = [x + Math.cos(dir) * .32, y + .26, z - Math.sin(dir) * .32]; }));

  const jet = [0, 1, 2].map(() => mesh((k) => { k.limb('flat', '#d9dce6', [-.22, 0, 0], [.16, 0, 0], .034, .028); k.cone('flat', '#e2453a', .028, .12, [.22, 0, 0], { r: [0, 0, -PI / 2], seg: 6 }); k.box('flat', '#b8bccb', [.13, .012, .40], [-.05, 0, 0]); k.box('flat', '#e2453a', [.07, .10, .012], [-.19, .05, 0]); k.box('flat', '#b8bccb', [.07, .012, .18], [-.19, .01, 0]); k.ball('glow', '#ffb45a', .026, [-.24, 0, 0], { glow: 1.8, ink: 0, d: 1 }); })), jets = { at: [], on: 0, fire: [[8.0, 0], [8.9, 1], [9.9, 2], [10.6, 0]] };
  const fly = (s, i) => { if (s < 40) { const a = -s * .95 + i * .34 + 1, R = 4.2 + i * .28 + 9 * (smooth(8, 5.2, s) + smooth(15, 18.5, s)); return V(Math.cos(a) * R, 4.3 + i * .22 + Math.sin(s * 1.3 + i) * .2, Math.sin(a) * R); } const u = (s - 58.4) / 3.6; return V(lerp(-13, 15, u) - (i ? .55 : 0), 3.15 + Math.sin(u * PI) * .7 + (i === 1 ? .16 : i === 2 ? -.1 : 0), -7.4 + (i === 1 ? -.5 : i === 2 ? .5 : 0)); };
  tick.push((s) => { jets.on = (s > 5.4 && s < 18.3) || (s > 58.4 && s < 62) ? 1 : 0; jet.forEach((m, i) => { m.visible = !!jets.on; const p = fly(s, i), q = fly(s + .05, i).sub(p).normalize(), up = V(0, 1, 0).add(s < 40 ? V(-p.x, 0, -p.z).normalize().multiplyScalar(.9) : V(0, 0, 0)).normalize(), z = V(0, 0, 0).crossVectors(q, up).normalize(); up.crossVectors(z, q); m.position.copy(p); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(q, up, z)); jets.at[i] = p; }); });

  // the freighter spends part of the evening on the monster's head
  const ship = mesh((k) => { k.box('flat', '#c23f38', [1.0, .16, .30], [0, .04, 0]); k.add(new THREE.CylinderGeometry(.15, .15, .16, 3, 1), 'flat', '#c23f38', { p: [.52, .04, 0], r: [0, PI / 2, 0], s: [1, 1, 1.5] }); k.box('flat', '#f4ece6', [1.06, .035, .32], [.02, .135, 0]); k.box('flat', '#f4ece6', [.22, .22, .24], [-.34, .25, 0]); k.box('glow', '#ffd98c', [.24, .05, .20], [-.34, .30, 0], { glow: .9, ink: 0 }); k.cyl('flat', '#e2453a', .05, .05, .14, [-.36, .43, 0], { seg: 7 }); for (const [x, c] of [[-.06, '#4a8ab0'], [.16, '#d9a63e'], [.36, '#5f8f6a']]) k.box('flat', c, [.19, .12, .24], [x, .21, 0]); }), DOCK = V(2.72, -.12, -4.95);
  tick.push((s, W) => {
    const j = hop(DOCK.x, DOCK.z, s), sea = V(DOCK.x, DOCK.y + Math.sin(s * 1.7) * .025 + j * .7, DOCK.z), rock = Math.sin(s * 1.3) * .05 + j * .8; ship.position.copy(sea); ship.rotation.set(rock, .5, rock * .6); if (s < 39.1 || s > 60) return;
    if (s < 47.55) { const e = clamp((s - 39.1) / 1.75), head = W.horn.clone(); ship.position.lerpVectors(sea, head, e); ship.position.y += 12 * e * (1 - e); if (e < 1) ship.rotation.set(s * 5, s * 3.1, s * 4); else ship.quaternion.setFromRotationMatrix(W.kaiju.rig.f[3]).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.22, PI / 2 + .25, .16))); return; }
    const g = clamp((s - 47.55) / .9), a = V(3.0, 2.4, -3.0), c = V(4.35, -.12, -3.6), w = smooth(48.6, 58, s); if (g < 1) { ship.position.lerpVectors(a, c, g); ship.position.y += 2.8 * g * (1 - g); ship.rotation.set(s * 3, 2.4, g * 6.28); } else { ship.position.lerpVectors(c, sea, w); ship.position.y = sea.y - Math.sin((s - 48.45) * 9) * Math.exp(-(s - 48.45) * 2) * .25; ship.rotation.set(rock, lerp(2.4, .5, w), rock); }
  });
  const boat = mesh((k) => { k.box('flat', '#f0e6de', [.34, .09, .16], [0, .03, 0]); k.box('flat', '#4a8ab0', [.12, .10, .11], [-.05, .12, 0]); }); tick.push((s) => { const a = s / T * PI * 4, h = hop(4.7, -2.5, s); boat.position.set(4.75 + Math.cos(a) * .28, -.12 + h * .8 + Math.sin(s * 2) * .015, -2.45 + Math.sin(a) * .18); boat.rotation.set(Math.sin(s * 1.9) * .08 + h, -a - PI / 2, 0); });

  // ---------------------------------------------------------------- people: they run when it comes, hide, and come back to cheer
  const N = 130, SHIRT = ['#e8573e', '#3f6fa8', '#f0b63e', '#f4ece4', '#5f8f6a', '#b0507a', '#6a5a8a', '#4aa0a0'], fp = new Float32Array(N * 3), fd = new Float32Array(N * 4), fc = [], who = [];
  for (let i = 0; i < N; i++) {
    let x, z; for (let g = 0; g < 60; g++) { x = (r() - .5) * 10.4; z = (r() - .5) * 10.4; const A = Math.abs(x), C = Math.abs(z), street = (A > .62 && A < .80) || (C > .62 && C < .80) || (z < -4.35 && z > -5.3 && x < 1.6) || (A < .6 && C < .6) || (z > 4.55 && z < 4.7); if (street && !bay(x, z, .3) && Math.hypot(x - 4.1, z - 4.1) > 1.3) break; }
    fc.push(...col(SHIRT[i % 8])); const a = Math.atan2(z + .9, x - .9) + (r() - .5) * .6, R = 5.1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); let hx = Math.cos(a) * R, hz = Math.sin(a) * R; if (bay(hx, hz, .5)) { hx = -4.3; hz = -4.6; }
    who.push({ x, z, hx, hz, t0: 4.6 + Math.hypot(x - 3.7, z + 3.7) * .16 + r() * .8, sp: .85 + r() * .5, w: r() * 6.28, back: 55.5 + r() * 3.2, size: .19 + r() * .035 });
  }
  const fg = instanced({ iP: [fp, 3], iD: [fd, 4], iC: [fc, 3] }, N, undefined, true); root.add(meshOf(fg, folkMaterial(), false));
  tick.push((s) => {
    who.forEach((p, i) => { const D = Math.hypot(p.hx - p.x, p.hz - p.z), out = clamp((s - p.t0) * p.sp / D), inn = clamp((s - p.back) * .55 / D), run = (out > 0 && out < 1) || (inn > 0 && inn < 1), u = s > p.back ? 1 - inn : out, x = lerp(p.x, p.hx, u) + Math.sin(s * .35 + p.w) * .12 * (1 - u) + (run ? Math.sin(s * 3 + p.w) * .05 : 0), z = lerp(p.z, p.hz, u) + Math.cos(s * .3 + p.w) * .12 * (1 - u), cheer = s > 58.5 && s < 63.8 && !run;
      fp[i * 3] = x; fp[i * 3 + 1] = hop(x, z, s) * .9 + (cheer ? Math.max(0, Math.sin(s * 8 + p.w * 3)) * .05 : 0); fp[i * 3 + 2] = z; fd[i * 4] = p.w; fd[i * 4 + 1] = run ? 1 : cheer ? 2 : 0; fd[i * 4 + 2] = u > .97 && s < p.back ? 0 : p.size; });
    fg.attributes.iP.needsUpdate = fg.attributes.iD.needsUpdate = true;
  });

  return { solid, tanks, jets, fly, update(s, W) { blocks.update(s); for (const f of tick) f(s, W); } };
}
