import * as THREE from 'three';
import { L, U, DAY, setDay, Ink, Shadows } from './ink.js';
import { World, rng } from './world.js';
import { Rocks } from './rocks.js';
import { Ship, Birds, Lift, Wind, Dust } from './ship.js';
import { Life } from './life.js';
import { Sound } from './sound.js';

const Q = new URLSearchParams(location.search), CAP = Q.has('cap'), canvas = document.getElementById('c'), { sin, cos, min, max, abs, hypot, PI, exp, atan2 } = Math;
const { T, sorry, tell } = window.TXT, renderer = (() => { try { return new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: CAP }); } catch (e) { sorry('nogl'); throw e; } })(); renderer.debug.onShaderError = (g, pr, v, f) => { console.error(g.getProgramInfoLog(pr), g.getShaderInfoLog(v), g.getShaderInfoLog(f)); sorry('nogl'); }; renderer.autoClear = false; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.info.autoReset = false; renderer.setClearColor(0, 0);
const GPU = (() => { const g = renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; })();
const LITE = Q.has('q') ? Q.get('q') !== 'full' : !CAP && (/Android|iPhone|iPad/.test(navigator.userAgent) || /Intel(?!.*Arc)|Radeon\(TM\) (Graphics|\d{3}M)|Vega \d+ Graphics|SwiftShader|Basic Render/i.test(GPU));

const MINI = LITE && (Q.get('q') === 'mini' || document.body.classList.contains('touch')); // 手机：模型再省一档，影子隔帧更新
const SH_BIG = ['mesa', 'wide', 'butte', 'tower', 'spires', 'arch', 'bridge', 'fin'];
// ---- 地图：一条绕圈的航线，沿途七座灯塔、七处奇景；石头少而极高 ----
const clamp = (x, a, b) => min(b, max(a, x)), wrap = (d) => d - L * Math.round(d / L), mod = (x) => ((x % L) + L) % L;
const LAMPS = [[205, -745], [745, -1215], [1455, -1175], [1860, -520], [1520, -120], [885, 520], [205, 320]], items = [], flats = [], lifts = [], ROCKET = [138, -235, -.5, .8]; let seg;
// 航线：x、z、离地高度
const ROUTE = [[0, 110, 46], [18, -170, 40], [32, -400, 44], [150, -720, 62], [330, -1010, 74], [600, -1235, 88], [900, -1300, 66], [1160, -1290, 48], [1420, -1130, 58], [1640, -880, 84], [1815, -560, 104], [1720, -260, 90], [1570, -90, 62], [1440, 105, 34], [1210, 330, 40], [1015, 515, 54], [820, 590, 70], [600, 540, 78], [410, 455, 64], [230, 362, 70], [70, 270, 60]];
const put = (k, x, z, s, r = 0, y) => { const t = { k, x, z, s, r }; if (y !== undefined) t.up = y; items.push(t); return t; };
{
  const lamp = LAMPS.map(([x, z]) => put('lamp', x, z, 160, 0)); LAMPS.lamp = lamp; for (const [x, z] of LAMPS) flats.push([mod(x), mod(z), 6, 110]);
  put('arch', 34, -400, 215, .1); put('tower', -250, -640, 205, 1); put('butte', 470, -560, 190, 2.2); put('hoodoo', -120, -210, 70, 2); put('wide', -620, -1150, 330, .8); lifts.push([260, -300, 62]);
  put('face', 380, -1470, 255, -.5); flats.push([mod(380), mod(-1470), 6, 280]); put('tower', 60, -1240, 170, 4); lifts.push([560, -1000, 60]);
  for (const [x, z, k, s, r] of [[930, -1540, 'mesa', 270, .5], [1010, -1090, 'butte', 215, 2], [1210, -1500, 'tower', 220, 3], [1230, -1060, 'wide', 190, 1.1], [1500, -1480, 'mesa', 250, 4], [1720, -1260, 'tower', 235, 5]]) put(k, x, z, s, r); lifts.push([1560, -1010, 55]);
  for (const [x, z, s, y, r] of [[1560, -560, 165, 210, 0], [2010, -760, 120, 190, 2], [2130, -420, 200, 260, 4], [1650, -350, 60, 170, 1], [1960, -250, 70, 150, 3], [1760, -720, 40, 190, 5]]) put('isle', x, z, s, r, y); put('butte', 2280, -900, 260, 1); lifts.push([1720, -470, 60]);
  put('city', 1690, 80, 170, .4).m = 2.3; put('mesa', 2060, 260, 300, 2); flats.push([mod(1690), mod(80), 8, 220]); lifts.push([1330, -80, 60]);
  put('bones', 1210, 330, 250, .75); flats.push([mod(1210), mod(330), 4, 260]); put('tower', 1480, 520, 200, .3); lifts.push([1040, 200, 60]);
  seg = (x, z) => { let d = 1e9; for (let i = 0; i < ROUTE.length; i++) { const [ax, az] = ROUTE[i], [bx, bz] = ROUTE[(i + 1) % ROUTE.length], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); d = min(d, hypot(x - ax - dx * t, z - az - dz * t)); } return d; };
  { const R = rng(55); for (let i = 0; i < 26; i++) { const a = R() * 6.28, d = 130 + R() * 300, x = 600 + cos(a) * d * 1.3, z = 540 + sin(a) * d, s = 80 + R() * 110; if (seg(x, z) < s * .55 + 42 || hypot(x - 885, z - 520) < s + 40) continue; put(R() < .7 ? 'spires' : 'tower', x, z, s, R() * 6); } } lifts.push([340, 160, 60]);
  const R = rng(2026), big = ['mesa', 'wide', 'butte', 'butte', 'tower', 'tower', 'spires', 'hoodoo', 'arch', 'bridge', 'fin'];
  for (let i = 0, n = 0; i < 900 && n < 62; i++) { const x = (R() - .5) * L, z = (R() - .5) * L, k = big[Math.floor(R() * big.length)], s = (k === 'hoodoo' ? 55 : 150) * (1 + R() * 1.1); if (items.some((t) => t.s > 40 && hypot(wrap(t.x - x), wrap(t.z - z)) < t.s + s + 170) || seg(x, z) < s + 170) continue; put(k, x, z, s, R() * 6.28); n++; if (n % 6 === 0) lifts.push([x + s * 1.7, z, 50 + R() * 15]); }
  // 塔脚下的碎石
  for (const t of [...items]) if (SH_BIG.includes(t.k)) { const c = 5 + Math.floor(R() * 5); for (let j = 0; j < c; j++) { const a = R() * 6.28, d = t.s * (.55 + R() * R() * .9); put(R() < .85 ? 'boulder' : 'slab', t.x + cos(a) * d, t.z + sin(a) * d, 4 + R() * R() * R() * 34, R() * 6.28); } }
}
const world = new World(renderer, flats, MINI); for (const t of items) if (t.up !== undefined) t.y = world.at(t.x, t.z) + t.up;
const scene = new THREE.Scene(), rocks = new Rocks(world, items, MINI ? .54 : LITE ? .72 : 1), ship = new Ship(LITE), birds = new Birds(), lift = new Lift(), wind = new Wind(), dust = new Dust();
scene.add(world.mesh, rocks.group, ship.g, birds.mesh, lift.mesh, wind.mesh, dust.mesh); const meshes = []; scene.traverse((m) => { if (m.isMesh) meshes.push(m); }); for (const t of ship.tails) t.mesh.userData.only = 0;
const ink = new Ink(renderer), shadows = new Shadows(LITE ? 1024 : 2048, LITE ? 1024 : 2048), cam = new THREE.PerspectiveCamera(58, 16 / 9, 2, 12000);
const C = {}; let H = 0; const cols = lifts.map(([x, z, r]) => ({ x, z, r: r * 1.45, y: world.at(x, z) }));

// ---- 飞行 ----
const S = { t: 0, p: new THREE.Vector3(0, 0, 0), yaw: 0, pitch: -.02, roll: 0, v: 38, vel: new THREE.Vector3(), day: 0, dayTo: 0, lit: 0, sx: 0, sy: 0, auto: true, idle: 0, shake: 0, near: 99, t0: 0, d0: 0, over: 0, card: false, alt: 50, up: 0, bump: 0 }; S.p.y = world.at(0, 0) + 46;
const q = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ'), f = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(), camP = new THREE.Vector3(), look = new THREE.Vector3(), WIND = new THREE.Vector3(7.4, 0, 3.1); let snd = null, camInit = false, fresh = true;
const key = {}, ptr = { on: false, x: 0, y: 0, x0: 0, y0: 0, touch: false };

const path = new THREE.CatmullRomCurve3(ROUTE.map(([x, z, h]) => new THREE.Vector3(x, world.at(x, z) + h, z)), true, 'centripetal'), PN = 700, PP = path.getSpacedPoints(PN), PS = path.getLength() / PN;
const life = new Life(world, rocks, { route: { at: (u) => PP[Math.floor(u * PN) % PN].clone().lerp(PP[(Math.floor(u * PN) + 1) % PN], u * PN % 1), len: PS * PN }, face: items.find((t) => t.k === 'face'), rocket: ROCKET, lamps: LAMPS.lamp, city: items.find((t) => t.k === 'city'), isles: [2171, -354], seg }); scene.add(life.group); life.group.traverse((m) => { if (m.isMesh) meshes.push(m); }); rocks.extra = (x, y, z) => life.dist(x, y, z);
function pilot() { // 没人碰的时候沿航线飞：看着前面一点的位置，慢慢压过去
  if (S.pi === undefined || S.lost) { let d = 1e9; for (let i = 0; i < PN; i++) { const e = hypot(wrap(PP[i].x - S.p.x), wrap(PP[i].z - S.p.z)); if (e < d) { d = e; S.pi = i; } } S.lost = false; }
  for (let k = 0; k < 12; k++) { const e = (i) => hypot(wrap(PP[i % PN].x - S.p.x), wrap(PP[i % PN].z - S.p.z)); if (e(S.pi + 1) < e(S.pi)) S.pi = (S.pi + 1) % PN; else break; }
  const T = PP[(S.pi + Math.round(95 / PS)) % PN], U1 = PP[(S.pi + Math.round(60 / PS)) % PN], dx = wrap(T.x - S.p.x), dz = wrap(T.z - S.p.z); let e = atan2(dx, -dz) - S.yaw; e -= 2 * PI * Math.round(e / 2 / PI); let sx = clamp(e * 1.55, -1, 1), hy = U1.y;
  for (const k of [1, 2, 3]) hy = max(hy, world.at(S.p.x + sin(S.yaw) * S.v * k, S.p.z - cos(S.yaw) * S.v * k) + 22);
  const far = hypot(wrap(PP[S.pi].x - S.p.x), wrap(PP[S.pi].z - S.p.z)); if (far > 60) { const ray = (o) => { let c = 99; for (const k of [.6, 1.2, 1.9, 2.7, 3.6]) c = min(c, rocks.dist(S.p.x + sin(S.yaw + o * min(1, k * .7)) * S.v * k, S.p.y, S.p.z - cos(S.yaw + o * min(1, k * .7)) * S.v * k)); return c; }; if (ray(clamp(e, -.5, .5) * .5) < 26) { let best = -1e9, w = 0; for (let j = -5; j <= 5; j++) { const o = j * .22, sc = min(ray(o), 40) * .06 - abs(o - clamp(e, -1.1, 1.1)) * .9 - abs(o - (S.dodge || 0)) * .4; if (sc > best) { best = sc; w = o; } } S.dodge = w; sx = clamp(w * 1.7, -1, 1); } else S.dodge = 0; }
  return [sx, clamp((hy - S.p.y) * .022 - S.vel.y * .035, -.6, .6)];
}
function input(dt) {
  let sx = 0, sy = 0; const k = (c) => key[c] ? 1 : 0; sx = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'); sy = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown'); const kb = sx || sy;
  if (!kb && ptr.on) { const dz = (v) => Math.sign(v) * Math.pow(clamp((abs(v) - .04) / .7, 0, 1), 1.25); if (ptr.touch) { const m = min(innerWidth, innerHeight) * .28; sx = clamp((ptr.x - ptr.x0) / m, -1, 1); sy = clamp(-(ptr.y - ptr.y0) / m, -1, 1); } else { sx = dz(ptr.x / innerWidth * 2 - 1); sy = dz(1 - ptr.y / innerHeight * 2); } }
  if (kb || ptr.moved) { S.auto = false; S.lost = true; S.idle = 0; ptr.moved = false; } else if (!S.auto && (S.idle += dt) > (ptr.on && !ptr.touch ? 20 : 5)) S.auto = true;
  if (S.auto) [sx, sy] = pilot(); const e = 1 - exp(-dt * (S.auto ? 2.2 : 9)); S.sx += (sx - S.sx) * e; S.sy += (sy - S.sy) * e;
}
function step(dt) {
  S.t += dt; U.uTime.value = S.t; input(dt); const g = 9.8;
  S.roll += (S.sx * .98 - S.roll) * (1 - exp(-dt * 4.2)); S.yaw += (g * Math.tan(S.roll) / max(S.v, 24) * 1.45 + S.sx * .1) * dt;
  let tp = -.045 + S.sy * (S.sy > 0 ? .72 : .85) - abs(S.roll) * .03; if (S.v < 24) tp = min(tp, .3) - (24 - S.v) * .06; const ground = world.at(S.p.x, S.p.z); S.alt = S.p.y - ground; const low = clamp(1 - (S.alt - 3.5) / 9, 0, 1); if (low > 0) tp = max(tp, -.4 * (1 - low) + .16 * low);
  S.pitch += (tp - S.pitch) * (1 - exp(-dt * 2.9)); const v = S.v; S.v += (-g * sin(S.pitch) * 1.05 - .00046 * v * v - 1.6e-7 * v ** 4 + max(0, 49 - v) * .2) * dt;
  f.set(sin(S.yaw) * cos(S.pitch), sin(S.pitch), -cos(S.yaw) * cos(S.pitch)); world.normal(S.p.x, S.p.z, n);
  // 往上托的风：气流柱，和迎风的沙坡
  let up = max(0, -(WIND.x * n.x + WIND.z * n.z)) * 1.8 * exp(-S.alt / 55); S.col = 0; for (const c of cols) { const d = hypot(wrap(c.x - S.p.x), wrap(c.z - S.p.z)); if (d < c.r * 1.7 && S.alt < 420) { const k = 1 - clamp(d / c.r / 1.7, 0, 1); S.col = max(S.col, k); up += 25 * Math.sqrt(k) * clamp((420 - S.alt) / 120, 0, 1); } }
  S.up += (up - S.up) * (1 - exp(-dt * 2.5)); S.vel.copy(f).multiplyScalar(S.v); S.vel.y += S.up + low * low * 9; if (S.p.y > 640) S.vel.y -= (S.p.y - 640) * .12; S.vel.y += S.bump; S.bump *= exp(-dt * 2);
  S.p.addScaledVector(S.vel, dt); const gy = world.at(S.p.x, S.p.z) + 2.2; if (S.p.y < gy) { S.p.y = gy; if (S.pitch < 0) S.pitch *= .5; }
  // 石头：靠近时轻轻推开，撞上弹一下
  const D = (x, y, z) => rocks.dist(x, y, z); let d = D(S.p.x, S.p.y, S.p.z); S.near = d; if (d < 9) { const e = 1.5; a.set(D(S.p.x + e, S.p.y, S.p.z) - D(S.p.x - e, S.p.y, S.p.z), D(S.p.x, S.p.y + e, S.p.z) - D(S.p.x, S.p.y - e, S.p.z), D(S.p.x, S.p.y, S.p.z + e) - D(S.p.x, S.p.y, S.p.z - e)).normalize(); const k = clamp((9 - d) / 6, 0, 1); S.p.addScaledVector(a, k * k * 26 * dt); if (d < 3) { S.p.addScaledVector(a, 3 - d); const into = -(a.x * f.x + a.y * f.y + a.z * f.z); if (into > 0) { if (into > .25 && S.shake < .3) { S.shake = 1; snd?.bump(); for (let i = 0; i < 7; i++) dust.emit(b.copy(S.p).addScaledVector(a, -3), S.vel, 1.5 + Math.random() * 1.5); } b.copy(f).addScaledVector(a, into * 1.25).normalize(); S.yaw = atan2(b.x, -b.z); S.pitch = clamp(Math.asin(clamp(b.y, -1, 1)), -.9, .8); S.v = max(22, S.v * (1 - .35 * into)); } } }
  // 贴地扬沙
  if (S.alt < 13 && S.v > 24) { dust.acc += dt * S.v * .32; while (dust.acc > 1) { dust.acc--; b.set(S.p.x + (Math.random() - .5) * 8 - f.x * 9, 0, S.p.z + (Math.random() - .5) * 8 - f.z * 9); b.y = world.at(b.x, b.z); dust.emit(b, S.vel, (.4 + Math.random() * .9) * (1.2 - S.alt / 15)); } }
  dust.step(dt);
  // 灯塔
  for (const [i, t] of LAMPS.lamp.entries()) { const dx = wrap(t.x - S.p.x), dz = wrap(t.z - S.p.z); ink.u.uBeam.value[i].set(S.p.x + dx, t.y + 158, S.p.z + dz, 1 + (t.glow || 0)); if (t.lit && t.glow < 1) t.glow = min(1, t.glow + dt / 2.4); if (!t.lit && hypot(dx, dz) < 72) { t.lit = 1; t.glow = 0; S.lit++; S.dayTo = S.d0 + S.lit; if (S.lit === 7) { S.over = S.t + 5; S.took = S.t - S.t0; } b.set(S.p.x + dx, t.y + 119, S.p.z + dz); birds.add(b, 4); snd?.bell(S.lit); hud(); tell('lamp'); } }
  if (S.over && S.t > S.over) { S.over = 0; if (!CAP) finish(); } if (S.lit === 7) S.dayTo += dt / 45; // 灯全亮了，天色自己慢慢转
  S.shake *= exp(-dt * 3); S.day += clamp(S.dayTo - S.day, -.09 * dt, .09 * dt); setDay(S.day);
  eu.set(S.pitch + .03 * sin(S.t * 1.3), -S.yaw, -S.roll * 1.05 - S.sx * .08); q.setFromEuler(eu); b.copy(S.p); b.y += .22 * sin(S.t * 1.1); ship.place(b, q, S.vel, dt, S.t, cam.position, min(1, max(0, abs(S.roll) - .22) * 2 + max(0, S.v - 54) * .06)); birds.step(ship.body.matrixWorld, S.vel, dt, S.t); wind.set(S.vel);
  // 镜头：离得远，转得慢，地平线基本不歪；飞机在画面里自己动
  const tall = cam.aspect < 1, D0 = tall ? 84 : 78, UP = tall ? 28 : 25; if (!camInit) { Object.assign(C, { x: S.p.x, z: S.p.z, yaw: S.yaw, w: 0, y: S.p.y, vy: 0, d: D0, side: 0, pit: 0, roll: 0, lift: 0, fit: 1, vf: 0 }); camInit = true; }
  let dy = S.yaw - C.yaw; dy -= 2 * PI * Math.round(dy / 2 / PI); const kw = 1.7; C.w += (dy * kw * kw - 2 * kw * C.w) * dt; C.yaw += C.w * dt; // 临界阻尼的弹簧，起步和停下都是缓的
  const kv = 2.6; C.vy += ((S.p.y - C.y) * kv * kv - 2 * kv * (C.vy - S.vel.y * .55)) * dt; C.y += C.vy * dt; if (abs(C.y - S.p.y) > 26) C.y = S.p.y + Math.sign(C.y - S.p.y) * 26;
  C.d += (D0 + clamp(S.v - 46, -12, 30) * .28 - C.d) * (1 - exp(-dt * 1.1)); C.side += (S.sx * 5 - C.side) * (1 - exp(-dt * 1.2)); C.pit += (S.pitch * .22 - C.pit) * (1 - exp(-dt * 1.3)); C.roll += (S.roll * .07 - C.roll) * (1 - exp(-dt * 1.4));
  const ea = 1 - exp(-dt * 3.5); C.x += S.vel.x * dt; C.z += S.vel.z * dt; C.x += (S.p.x - C.x) * ea; C.z += (S.p.z - C.z) * ea; // 被石头顶开时镜头缓着跟，不跳
  const cs = cos(C.yaw), sn = sin(C.yaw), at = (k, o) => o.set(C.x - sn * C.d * k - cs * C.side, C.y + UP * k, C.z + cs * C.d * k - sn * C.side);
  let fit = 1; for (const k of [.25, .4, .55, .7, .85, 1]) { at(k, b); if (rocks.dist(b.x, b.y, b.z) < 5) { fit = max(.22, k - .17); break; } } { const kf = fit < C.fit ? 5 : 1.4; C.vf += ((fit - C.fit) * kf * kf - 2 * kf * C.vf) * dt; C.fit = clamp(C.fit + C.vf * dt, .2, 1); } at(C.fit, camP);
  const gd = max(world.at(camP.x, camP.z), world.at(camP.x + sn * 14, camP.z - cs * 14)) + 5; C.lift += (max(0, gd - camP.y) - C.lift) * (1 - exp(-dt * 4)); camP.y = max(camP.y + C.lift, world.at(camP.x, camP.z) + 2.5); cam.position.copy(camP); const sh = S.shake * .35; cam.position.x += sin(S.t * 47) * sh; cam.position.y += sin(S.t * 41) * sh;
  const pt = (tall ? -.03 : -.085) + C.pit - C.lift * .012; look.set(cam.position.x + sn * cos(pt) * 100, cam.position.y + sin(pt) * 100, cam.position.z - cs * cos(pt) * 100); cam.up.set(sin(C.roll) * cs, cos(C.roll), sin(C.roll) * sn); cam.lookAt(look); cam.fov = tall ? 62 : 48; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); U.uPx.value = 2 * Math.tan(cam.fov * PI / 360) / H;
  snd?.step(S.v, S.up, low, Math.min(S.dayTo, S.d0 + S.lit) + (S.lit === 7 ? Math.max(0, S.dayTo - S.d0 - 7) : 0));
}
const frus = new THREE.Frustum(), sph = new THREE.Sphere(), pv = new THREE.Matrix4(); let frame = 0, W = 0;
function resize(w, h, d = 1) { const w1 = Math.round(w * d), h1 = Math.round(h * d); if (w1 === W && h1 === H) return; W = w1; H = h1; renderer.setPixelRatio(1); renderer.setSize(W, H, false); ink.resize(W, H); cam.aspect = W / H; cam.updateProjectionMatrix(); fresh = true; }
function draw(dst = null) {
  U.uCam.value.copy(cam.position); frus.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); rocks.cull(cam.position, frus, sph); life.step(S.t, cam.position, frus, sph);
  for (const c of cols) { c.wx = S.p.x + wrap(c.x - S.p.x); c.wz = S.p.z + wrap(c.z - S.p.z); c.d = hypot(c.wx - S.p.x, c.wz - S.p.z); } lift.set(cols.slice().sort((x, y) => x.d - y.d).slice(0, 6).filter((c) => c.d < 1300));
  a.set(0, 0, -1).applyQuaternion(cam.quaternion); a.y = 0; a.normalize(); if (fresh || !MINI || frame % 2 === 0) shadows.render(renderer, scene, 0, cam.position, a, meshes); if (fresh || CAP && !Q.has('rt') || (MINI ? frame % 4 === 1 : frame % (LITE ? 3 : 2) === 0)) shadows.render(renderer, scene, 1, cam.position, a, meshes); fresh = false;
  renderer.setRenderTarget(ink.g); renderer.clear(); renderer.render(scene, cam); ink.finish(cam, dst); frame++;
}

// ---- 操作和界面 ----
const dots = document.getElementById('dots'), arrow = document.getElementById('arrow'), mute = document.getElementById('mute'); dots.innerHTML = '<i></i>'.repeat(7);
function hud() { [...dots.children].forEach((e, i) => e.classList.toggle('on', i < S.lit)); }
function guide() { let T = null, d = 1e9; for (const t of LAMPS.lamp) if (!t.lit) { const e = hypot(wrap(t.x - S.p.x), wrap(t.z - S.p.z)); if (e < d) { d = e; T = t; } } if (!T) { arrow.style.opacity = 0; return; } b.set(S.p.x + wrap(T.x - S.p.x), T.y + 130, S.p.z + wrap(T.z - S.p.z)).applyMatrix4(cam.matrixWorldInverse); const x = b.x, y = b.y, z = -b.z, th = Math.tan(cam.fov * PI / 360), nx = x / (max(z, 1) * th * cam.aspect), off = z < 0 || abs(nx) > .96; arrow.style.opacity = off && !S.auto ? .85 : 0; if (off) { const s = x > 0 ? 1 : -1; arrow.style.left = s > 0 ? 'calc(100% - 46px)' : '20px'; arrow.style.transform = `scaleX(${s})`; } }
const ink3 = () => { const c = U.uInk.value; document.documentElement.style.setProperty('--ink', `rgb(${c.x * 255 | 0},${c.y * 255 | 0},${c.z * 255 | 0})`); };
const card = document.getElementById('card');
const end = document.getElementById('end'), goBtn = document.getElementById('go'); goBtn.textContent = T.go; goBtn.disabled = false;
const open = (on) => { S.card = on; card.classList.toggle('on', on); if (on) { end.classList.remove('on'); for (const k in key) delete key[k]; ptr.on = false; S.auto = true; S.lost = true; } tell(on ? 'card' : 'fly'); }, fly = () => { open(false); start(); ptr.moved = false; ptr.lx = undefined; };
goBtn.addEventListener('click', fly); card.addEventListener('click', (e) => { if (e.target === card && !card.classList.contains('sorry')) fly(); }); document.getElementById('help').addEventListener('click', () => open(!S.card));
function finish() { const s = Math.round(S.took), b = end.querySelector('b'); b.textContent = `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; end.classList.add('on'); }
document.getElementById('again').addEventListener('click', () => { end.classList.remove('on'); for (const t of LAMPS.lamp) { t.lit = 0; t.glow = 0; } S.lit = 0; S.t0 = S.t; S.dayTo = Math.ceil(S.day / 7) * 7; S.d0 = S.dayTo; S.over = 0; hud(); });
addEventListener('keydown', (e) => { if (e.code === 'KeyM') return toggle(); if (e.code === 'KeyH' || e.code === 'Escape') return S.card ? fly() : open(true); if (S.card) { if (/Arrow|Key[WASD]|Enter|Space/.test(e.code)) { e.preventDefault(); fly(); } else return; } if (/Arrow|Key[WASD]/.test(e.code)) { key[e.code] = 1; ptr.moved = true; ptr.on = false; e.preventDefault(); start(); } }); addEventListener('keyup', (e) => { delete key[e.code]; }); addEventListener('blur', () => { for (const k in key) delete key[k]; ptr.on = false; });
function start() { if (!S.began) { S.began = true; S.t0 = S.t; } if (!snd && !CAP) { try { snd = new Sound(); } catch {} } snd?.c.resume(); }
function toggle() { if (!snd) return start(); const on = snd.c.state === 'running'; on ? snd.c.suspend() : snd.c.resume(); mute.classList.toggle('off', on); }
mute.addEventListener('click', (e) => { e.stopPropagation(); toggle(); });
canvas.addEventListener('pointerdown', (e) => { if (S.card) return; start(); ptr.touch = e.pointerType !== 'mouse'; if (ptr.touch) { canvas.setPointerCapture(e.pointerId); ptr.on = true; ptr.moved = true; ptr.x0 = ptr.x = e.clientX; ptr.y0 = ptr.y = e.clientY; } });
addEventListener('pointermove', (e) => { if (S.card) return; if (e.pointerType === 'mouse') { ptr.touch = false; if (ptr.lx !== undefined && hypot(e.clientX - ptr.lx, e.clientY - ptr.ly) > 2) { ptr.on = true; ptr.moved = true; } ptr.lx = e.clientX; ptr.ly = e.clientY; } else if (ptr.on) ptr.moved = true; ptr.x = e.clientX; ptr.y = e.clientY; });
addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') ptr.on = false; }); document.addEventListener('pointerleave', () => { ptr.on = false; }); document.addEventListener('visibilitychange', () => { if (document.hidden) snd?.c.suspend(); else if (!mute.classList.contains('off')) snd?.c.resume(); });

setDay(0);
window.APP = { Vector3: THREE.Vector3, Frustum: THREE.Frustum, Sphere: THREE.Sphere, Sound, get snd() { return snd; }, set snd(v) { snd = v; }, C, path, PP, PS, lost() { S.lost = true; },  S, U, step, draw, resize, renderer, cam, world, rocks, life, ink, ship, birds, cols, LAMPS, DAY, LITE, GPU, set day(v) { S.day = S.dayTo = v; }, warp(x, z, yaw = 0, h = 40, v = 40) { S.p.set(x, world.at(x, z) + h, z); S.yaw = yaw; S.v = v; S.pitch = S.roll = 0; S.lost = true; camInit = false; fresh = true; for (const t of ship.tails) t.fresh = true; rocks.cull(S.p, frus, sph); }, get size() { return [W, H]; } };
rocks.cull(S.p, frus, sph);
if (!CAP) {
  const PHONE = MINI, dpr = min(devicePixelRatio, Number(Q.get('dpr') || (PHONE ? 1.75 : LITE ? 1.25 : 2))), low = PHONE ? .46 : .65, want = LITE ? 42 : 52; let top = 1, scale = 1, seen = 0, good = 0; const fit = () => { resize(innerWidth, innerHeight, scale); }, cap = () => { top = dpr * min(1, (LITE ? 1080 : 1620) / min(innerHeight, innerWidth) / dpr); scale = PHONE ? min(top, 1.25) : top; fit(); }, turn = () => { const t = `${innerWidth}×${innerHeight}`; if (t !== seenAs) { seenAs = t; cap(); } }; let seenAs = ''; addEventListener('resize', turn); turn();
  const adapt = (r) => { if (++seen < 3) return; if (r < want && scale > top * low + .001) { scale = max(top * low, scale * max(.75, Math.sqrt(r / (want + 5)))); good = 0; fit(); } else if (r > 57 && scale < top * .98 && ++good > 6) { scale = min(top, scale * 1.08); good = 0; fit(); } };
  let last = performance.now(), acc = 0, k = 0; const fps = document.getElementById('fps');
  let raf = 0, dead = false; const go = () => { cancelAnimationFrame(raf); if (document.hidden || dead) return; last = performance.now(); acc = k = 0; raf = requestAnimationFrame(loop); };
  const loop = (now) => { const dt = clamp((now - last) / 1000, 0, .05); if (document.hidden || now - last > 600) acc = k = 0; else { acc += now - last; k++; } last = now; if (acc > 1000) { APP.fps = 1000 * k / acc; adapt(APP.fps); if (Q.has('fps')) fps.textContent = `${APP.fps.toFixed(0)}  ${W}×${H}  ${LITE ? '省料' : '全开'}  ${GPU.replace(/^ANGLE \([^,]*, | Direct3D.*$/g, '')}`; acc = k = 0; ink3(); } step(dt); draw(); guide(); renderer.info.reset(); raf = requestAnimationFrame(loop); };
  document.addEventListener('visibilitychange', go); canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); dead = true; cancelAnimationFrame(raf); snd?.c.suspend(); sorry('lost'); });
  ink3(); open(!Q.has('go')); go();
} else card.classList.remove('on');
APP.ready = true;
