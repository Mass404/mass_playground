// Four rooms under the city. Nobody down here sees the fight, but every step arrives.
import * as THREE from '../vendor/three.module.js';
import { S, U, solidMaterial } from './engine.js';
import { Builder, rng, noise, lerp, clamp, smooth } from './build.js';
import { clone } from './giants.js';
import { hop, T, dim } from './story.js';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
// side of the block, middle x and y, width, height
export const ROOMS = [[0, 0, -1.50, 4.7, 1.66], [1, -1.75, -1.44, 5.5, 1.42], [2, 1.75, -1.50, 5.3, 1.62], [3, .1, -1.50, 4.7, 1.58]];
const rocket = (s) => (s < 12 ? 16 * clamp((s - 3.0) / 2.3) ** 2.2 : 16 * clamp((25.8 - s) / 3.0) ** 1.7); // how high the third plane is above its pad
export const out = (f, [x, y, z]) => (f === 0 ? [x, y, z] : f === 1 ? [z, y, -x] : f === 2 ? [-x, y, -z] : [-z, y, x]);

// a person about half a unit tall; hands are where the arms end
function man(b, { coat = '#3f6fa8', pant = '#34304a', skin = '#f2c39c', hair = '#2a1f2c', hands = [[.14, .22, .03], [-.14, .22, .03]], sit = false, hat = null, apron = null } = {}) {
  for (const s of [1, -1]) {
    if (sit) { b.limb('flat', pant, [s * .045, .21, 0], [s * .055, .20, .16], .042, .038); b.limb('flat', pant, [s * .055, .20, .16], [s * .055, .03, .17], .036, .030); b.box('flat', '#231b2b', [.06, .04, .10], [s * .055, .02, .19]); }
    else { b.limb('flat', pant, [s * .042, .24, 0], [s * .052, .03, 0], .044, .034); b.box('flat', '#231b2b', [.06, .04, .10], [s * .052, .02, .02]); }
    const h = hands[s > 0 ? 0 : 1], sh = [s * .092, .375, 0], e = [(sh[0] + h[0]) / 2 + s * .02, (sh[1] + h[1]) / 2 - .02, (sh[2] + h[2]) / 2 - .02]; b.limb('flat', coat, sh, e, .034, .031); b.limb('flat', coat, e, h, .031, .027); b.ball('flat', skin, .031, h, { d: 1, ink: .4 });
  }
  b.limb('flat', coat, [0, .20, 0], [0, .39, 0], .090, .078, { seg: 8 }); b.ball('flat', coat, .082, [0, .385, 0], { s: [1.18, .5, .85], d: 1 }); if (apron) b.box('flat', apron, [.13, .20, .03], [0, .27, .075], { ink: .4 });
  b.ball('flat', skin, .086, [0, .505, .004], { d: 2 }); b.ball('flat', hair, .094, [0, .53, -.022], { s: [1, .84, .98], d: 2, ink: .6 }); for (const s of [1, -1]) b.box('flat', '#231b2b', [.016, .026, .01], [s * .032, .500, .086], { ink: 0 });
  if (hat === 'chef') { b.cyl('flat', '#fbf6ee', .080, .098, .09, [0, .61, -.01], { seg: 9 }); } else if (hat === 'cap') { b.ball('flat', coat, .098, [0, .545, -.01], { s: [1, .62, 1], d: 1 }); b.box('flat', coat, [.13, .016, .09], [0, .535, .09]); } else if (hat === 'helm') { b.ball('flat', '#f0b63e', .103, [0, .545, -.008], { s: [1, .70, 1], d: 1 }); }
}

export function createUnder(stage, kaiju) {
  const mat = solidMaterial('solid', null, { uLights: { value: 1 } }), r = rng(41), tick = [[], [], [], []], always = [], groups = [0, 1, 2, 3].map((f) => { const g = new THREE.Group(); g.rotation.y = f * PI / 2; stage.scene.add(g); return g; }), lamps = [];
  ROOMS.forEach(([f, x, y, w, h], i) => { U.uCaveF.value[i] = f; U.uCave.value[i].set(x, y, w, h); });
  const lay = (f, draw, seed = 3) => { const b = new Builder(seed + f); draw(b); const m = b.build(mat, false); groups[f].add(m); return m; };
  const thing = (f, p, draw, power = 1, seed = 1) => { // something loose: it jumps when a giant puts a foot down
    const m = lay(f, draw, seed), q = out(f, p), k = r() - .5; m.position.set(...p); m.userData.p = p; tick[f].push((s) => { const h = hop(q[0], q[2], s) * power; m.position.y = p[1] + h; m.rotation.z = h * k * .9; }); return m; };
  const lamp = (f, p, c, power, reach, flick = .5) => lamps.push({ f, p: out(f, p), c, power, reach, flick });
  const shell = (i, m, c, floor, d) => { const [, x, y, w, h] = ROOMS[i]; lay(i, (b) => b.room(m, c, [w + .26, h + .22, d], [x, y, S - .02], floor)); return [x, y - h / 2 - .11, y + h / 2 + .11]; };

  // ================================================================ front: the monster lives here, and somebody small is watching the news
  {
    const [, y0, y1] = shell(0, 'stone', '#6a5a86', '#8a6a6a', 1.8), z = S - .9;
    lay(0, (b) => {
      b.cyl('flat', '#d9644e', .76, .76, .025, [-.05, y0 + .012, S - .80], { seg: 22 }); b.cyl('flat', '#f2c078', .58, .58, .03, [-.05, y0 + .014, S - .80], { seg: 20 }); b.cyl('flat', '#d9644e', .40, .40, .035, [-.05, y0 + .016, S - .80], { seg: 18 });
      // father's bed, made of a boat
      b.within({ p: [-1.68, y0, S - 1.02] }, () => { b.box('wood', '#9c5f42', [1.18, .26, .92], [0, .15, 0]); b.box('wood', '#b8734e', [.10, .52, .98], [-.60, .26, 0]); b.box('wood', '#b8734e', [.08, .34, .98], [.60, .17, 0]); b.box('cloth', '#f4e6d2', [1.06, .12, .84], [0, .32, 0]); b.box('cloth', '#4f8a94', [.74, .15, .90], [.20, .34, 0]); for (let i = 0; i < 6; i++) b.box('cloth', ['#e8a04a', '#d9644e', '#f2e0c0'][i % 3], [.22, .02, .26], [-.02 + (i % 3) * .24, .42, -.22 + Math.floor(i / 3) * .42], { ink: .3 }); b.ball('cloth', '#fff3e0', .19, [-.40, .44, 0], { s: [.8, .55, 1.6] }); });
      // the set, on a crate
      b.within({ p: [1.28, y0, S - 1.0], r: [0, -.72, 0] }, () => { b.box('wood', '#a8693f', [.92, .34, .50], [0, .17, 0]); b.box('wood', '#8a5232', [.96, .05, .54], [0, .35, 0]); b.box('flat', '#4a3550', [1.10, .80, .42], [0, .78, -.03]); b.box('flat', '#6a4a68', [1.14, .06, .46], [0, 1.19, -.03]); b.box('tv', '#ffffff', [.92, .607, .03], [0, .80, .18], { glow: .92, ink: 0 }); b.limb('flat', '#c9bcc4', [.1, 1.22, 0], [.36, 1.52, 0], .012); b.limb('flat', '#c9bcc4', [-.05, 1.22, 0], [-.26, 1.50, 0], .012); for (const x of [-.3, -.18]) b.ball('heart', '#ffb347', .025, [x, .43, .20], { d: 1, glow: .7, ink: 0 }); });
      // the cold box
      b.within({ p: [2.10, y0, S - 1.30], r: [0, -.25, 0] }, () => { b.box('flat', '#8fc8cf', [.50, 1.06, .46], [0, .53, 0]); b.box('flat', '#6fa6b0', [.51, .02, .47], [0, .70, 0]); b.box('flat', '#f4ece6', [.03, .22, .04], [-.17, .88, .25]); b.box('flat', '#f4ece6', [.03, .22, .04], [-.17, .50, .25]); b.box('flat', '#fff6e6', [.17, .20, .01], [.06, .90, .236], { ink: .3 }); b.box('flat', '#e8573e', [.05, .11, .012], [.03, .92, .240], { ink: 0 }); b.box('flat', '#e8573e', [.05, .11, .012], [.09, .92, .240], { ink: 0 }); });
      // on the wall: the two of them, and a drawing of the other one
      const frame = (x, y, w, h, bg, draw) => b.within({ p: [x, y, S - 1.79] }, () => { b.box('flat', '#e8b04a', [w + .07, h + .07, .04], [0, 0, 0]); b.box('flat', bg, [w, h, .05], [0, 0, 0], { ink: .3 }); draw(); });
      frame(-.42, -1.26, .52, .38, '#f2a45c', () => { b.ball('flat', '#2f6a66', .12, [-.08, -.06, .03], { s: [1, 1.25, .2], ink: .4 }); b.ball('flat', '#2f6a66', .07, [-.05, .09, .03], { s: [1.2, .9, .2], ink: .4 }); b.ball('flat', '#3f8a80', .065, [.12, -.10, .03], { s: [1, 1.1, .2], ink: .4 }); b.ball('flat', '#3f8a80', .045, [.12, -.02, .03], { s: [1.2, .9, .2], ink: .4 }); });
      frame(.20, -1.22, .28, .34, '#fff6e6', () => { b.box('flat', '#c9cbe0', [.07, .12, .01], [0, -.01, .03], { ink: 0 }); b.box('flat', '#e8412f', [.09, .05, .01], [0, -.10, .03], { ink: 0 }); b.ball('flat', '#c9cbe0', .035, [0, .08, .03], { s: [1, 1, .2], ink: 0 }); b.box('flat', '#e8412f', [.03, .06, .01], [0, .13, .03], { ink: 0 }); });
      for (const [x, y, w] of [[-1.62, -1.28, .8]]) { b.box('wood', '#a8693f', [w, .04, .22], [x, y, S - 1.66]); ['#e8573e', '#f0b63e', '#5fb0a0', '#e8d8c8'].forEach((c, i) => b.cyl('flat', c, .055, .055, .13, [x - .3 + i * .17, y + .085, S - 1.66], { seg: 8 })); }
      b.crystals([-2.28, y0 + .1, S - 1.5], [.4, 1, .3], ['#4fd0c0', '#7fe8d0', '#ff8a6a'], 6, .46, r, .5); b.crystals([.62, y1 - .02, S - 1.6], [0, -1, .2], ['#ff8a6a', '#ffb070'], 5, .30, r, .5); b.crystals([2.32, y1 - .1, S - .9], [-.6, -1, 0], ['#4fd0c0', '#7fe8d0'], 5, .32, r, .5);
      b.limb('flat', '#2c2036', [-1.06, y1, z], [-1.06, y1 - .30, z], .008, .008, { seg: 3 }); b.cone('flat', '#e8a04a', .20, .14, [-1.06, y1 - .34, z], { seg: 10 }); b.ball('glow', '#ffd98c', .07, [-1.06, y1 - .42, z], { glow: 1.3, ink: 0, d: 1 });
    });
    // its toys, from upstairs
    thing(0, [.62, y0 + .03, S - .42], (b) => { b.box('flat', '#e8412f', [.13, .08, .09], [0, .05, 0]); for (const s of [1, -1]) { b.box('flat', '#e8412f', [.05, .10, .06], [s * .035, .05, 0]); b.limb('flat', '#e9e9f4', [s * .07, .22, 0], [s * .15, .17, .04], .022); } b.box('flat', '#2a3f98', [.13, .13, .08], [0, .18, 0]); b.ball('flat', '#e9e9f4', .06, [0, .30, 0], { d: 1 }); b.box('heart', '#8ff2ff', [.08, .022, .02], [0, .305, .055], { glow: .9, ink: 0 }); b.box('flat', '#e8412f', [.02, .09, .10], [0, .37, -.03]); });
    thing(0, [-.98, y0 + .02, S - .36], (b) => { b.box('train', '#f0e8e2', [.30, .11, .11], [0, .07, 0]); b.box('train', '#f0e8e2', [.30, .11, .11], [.32, .07, .05], { r: [0, -.3, 0] }); }, 1.2);
    thing(0, [.18, y0 + .02, S - .22], (b) => { b.box('flat', '#c23f38', [.26, .07, .10], [0, .04, 0]); b.box('flat', '#f4ece6', [.08, .09, .08], [-.06, .11, 0]); }, 1.3); thing(0, [1.92, y0, S - .40], (b) => { ['#f0b63e', '#3f6fa8', '#e8573e'].forEach((c, i) => b.box('flat', c, [.13, .13, .13], [i === 2 ? .07 : i * .14, i === 2 ? .195 : .065, 0], { r: [0, i * .3, 0] })); }, 1.1);
    // the child
    const kid = clone(kaiju, .315), grid = { value: 8 }; kid.mesh.material.uniforms.uG = grid; kid.mesh.userData.shadow = false; kid.mesh.position.set(-.20, y0 + .035, S - .80); groups[0].add(kid.mesh);
    const lolly = lay(0, (b) => { b.box('flat', '#e8d0a0', [.022, .13, .022], [0, 0, 0]); b.box('ice', '#6fd3ff', [.075, .16, .05], [0, .12, 0], { glow: .4 }); }), M = (a, b, u) => a.map((v, i) => lerp(v, b[i], u));
    const mood = (s) => ({ up: Math.max(smooth(4.6, 5.2, s) * smooth(13.4, 13.0, s), smooth(47.2, 47.8, s) * smooth(52.5, 51.8, s), smooth(62.8, 63.2, s) * smooth(65.8, 65.2, s)), hide: Math.max(smooth(20.2, 20.5, s) * smooth(24.6, 23.9, s), smooth(27.8, 28.1, s) * smooth(30.0, 29.4, s), smooth(31.0, 31.4, s) * smooth(34.6, 34.0, s), smooth(38.9, 39.3, s) * smooth(46.6, 45.4, s)), eat: smooth(56.6, 57.4, s) * smooth(62.7, 62.2, s) });
    tick[0].push((s) => {
      grid.value = U.uG.value * .33; const m = mood(s), h = hop(-.2, S - .8, s) * .5, j = m.up * Math.abs(Math.sin(s * 7.5)) * .55, w = Math.sin(s * 7.5) * .25, lick = Math.sin(s * 4.2) * .5 + .5; kid.mesh.position.y = y0 + .035 + h + j * .28;
      const p = { x: 0, y: 0, z: 0, yaw: .86, rx: -.08 + m.up * .06, rz: 0, pel: lerp(-.70, -.56, m.up), bend: .10 + m.hide * .22 + Math.sin(s * 1.9) * .015, twist: m.up * w * .5, side: Math.sin(s * 1.1) * .04, hd: [-.12 + m.hide * .35, Math.sin(s * .7) * .12, m.eat * .08], jaw: .12 + m.up * .5 + m.eat * lick * .4, el: [0, 0], fp: [-.4, -.4], air: 1, kn: 0,
        hl: M(M([.72, .28, .86], [1.0, 1.62 + w, .55], m.up), [.32, 1.72, 1.12], m.hide), hr: M(M(M([-.72, .28, .86], [-1.0, 1.62 - w, .55], m.up), [-.32, 1.72, 1.12], m.hide), [-.42, 1.24 + lick * .14, 1.22], m.eat) };
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.rx, p.yaw, 0, 'YXZ')), o = V(0, 1.3 + p.pel, 0); p.wl = V(.74, -.42 - m.up * .3, .98 - m.up * .5).applyQuaternion(q).add(o); p.wr = V(-.74, -.42 - m.up * .3, .98 - m.up * .5).applyQuaternion(q).add(o);
      kid.rig.solve(p, (i) => V(Math.sin(s * 2 + i * .6) * .3, i ? .02 : -.4, -1).applyAxisAngle(V(0, 1, 0), p.yaw + .25 * i * .3).normalize()); lolly.visible = m.eat > .3; const k = kid.rig.spot(10, [-.94, 1.95, 1.2]).multiplyScalar(.315).add(kid.mesh.position); lolly.position.copy(k); lolly.position.y += .07; lolly.scale.setScalar(1.5); lolly.rotation.set(-.2, 0, .15);
    });
    lamp(0, [-.95, y1 - .50, S - .50], [1, .66, .30], 2.7, 3.1); lamp(0, [.75, y0 + .75, S - .45], [.95, .52, .46], 1.6, 1.9, 2);
  }

  // ================================================================ right: the last train
  {
    const [, y0, y1] = shell(1, 'brick', '#d9d0c4', '#8f868e', 1.9), py = y0 + .20, x0 = -1.75;
    lay(1, (b) => {
      b.box('flat', '#b4aab0', [5.8, .20, 1.02], [x0, y0 + .10, S - .52]); b.box('flat', '#f0c24a', [5.8, .012, .10], [x0, py + .006, S - .94], { ink: .3 }); b.box('flat', '#3c3444', [5.8, .02, .80], [x0, y0 + .01, S - 1.45]); for (const z of [1.26, 1.62]) b.box('flat', '#a89ca4', [5.8, .035, .03], [x0, y0 + .035, S - z]);
      b.box('flat', '#e2453a', [5.7, .10, .02], [x0, y0 + 1.22, S - 1.90], { ink: 0 }); b.box('flat', '#c4bbc0', [5.8, .05, .14], [x0, y1 - .03, S - .5]);
      for (const x of [-3.55, -1.75, .05]) { b.cyl('flat', '#4f7fae', .075, .075, y1 - py, [x, (y1 + py) / 2, S - .42], { seg: 10 }); b.cyl('flat', '#e9e2da', .082, .082, .24, [x, py + .62, S - .42], { seg: 10 }); }
      b.box('flat', '#2c2a44', [1.10, .22, .05], [-2.65, y1 - .31, S - .55]); b.box('sign', '#ffc85a', [1.02, .15, .06], [-2.65, y1 - .31, S - .55], { glow: .8, ink: 0 }); b.box('flat', '#2c2a44', [.80, .22, .05], [-.80, y1 - .31, S - .55]); b.box('sign', '#7fe0c8', [.72, .15, .06], [-.80, y1 - .31, S - .55], { glow: .8, ink: 0 });
      for (const [x, c] of [[-4.32, '#e8573e'], [-3.96, '#3f8ac0']]) { b.box('flat', c, [.32, .74, .26], [x, py + .37, S - .72]); b.box('glow', '#fff0c8', [.25, .30, .02], [x, py + .52, S - .585], { glow: .9, ink: 0 }); for (let i = 0; i < 6; i++) b.box('flat', ['#e8573e', '#3fa87a', '#f0b63e'][i % 3], [.045, .08, .02], [x - .08 + (i % 3) * .08, py + .45 + Math.floor(i / 3) * .14, S - .570], { ink: 0 }); b.box('flat', '#2c2a44', [.22, .06, .02], [x, py + .22, S - .585]); }
      b.box('wood', '#b0764e', [.74, .035, .20], [-2.65, py + .19, S - .72]); for (const x of [-2.94, -2.36]) b.box('flat', '#5a5466', [.04, .18, .18], [x, py + .09, S - .72]); for (let i = 0; i < 7; i++) b.box('flat', i % 2 ? '#8d8494' : '#a49aa8', [.24, .10 + i * .14, .62], [.62 + i * .085, py + .05 + i * .07, S - .55]); b.limb('flat', '#e9e2da', [.50, py + .34, S - .26], [1.12, py + 1.2, S - .26], .018);
      for (const x of [-3.1, -.85]) { b.box('glow', '#fff3d8', [1.0, .035, .09], [x, y1 - .045, S - .78], { glow: 1.2, ink: 0 }); }
    });
    const train = lay(1, (b) => { for (let i = 0; i < 3; i++) b.within({ p: [(i - 1) * 2.12, 0, 0] }, () => { b.box('flat', '#e9e6ee', [2.04, .72, .52], [0, .46, 0]); b.box('flat', '#e2453a', [2.05, .08, .53], [0, .26, 0], { ink: 0 }); b.box('flat', '#8d8898', [1.9, .06, .40], [0, .85, 0]); b.box('flat', '#332c3e', [1.8, .10, .40], [0, .06, 0]);
      for (const x of [-.78, -.26, .26, .78]) { const door = Math.abs(x) > .5; b.box('glow', '#ffe2a0', door ? [.24, .30, .02] : [.36, .24, .02], [x * (door ? .92 : 1), .56, .262], { glow: .78, ink: 0 }); if (door) { b.box('flat', '#b9b4c4', [.015, .56, .03], [x * .92, .44, .263], { ink: 0 }); b.box('flat', '#b9b4c4', [.27, .015, .03], [x * .92, .16, .263], { ink: 0 }); } else for (let k = 0; k < 2; k++) b.ball('flat', ['#4a3444', '#6a4638', '#2f2a44'][(i + k) % 3], .065, [x - .08 + k * .17, .50, .27], { s: [1, 1.05, .4], d: 1, ink: 0 }); } b.box('sign', '#ff9a4a', [.30, .07, .02], [0, .77, .262], { glow: .8, ink: 0 }); }); });
    train.material = solidMaterial('solid', null, { uLights: { value: 1 }, uEdge: { value: S - .03 } });
    tick[1].push((s) => { train.position.set(x0 - 8.5 * (1 - smooth(-1.5, 4.6, s)) + 9 * smooth(61.5, 66.4, s) ** 1.5, y0 + .02 + hop(S - 1.4, 1.7, s) * .35, S - 1.42); });
    const folk = [[-3.42, S - .22, '#6a5a8a', '#2a1f2c', .4], [-2.86, S - .70, '#b0507a', '#5a3426', -.2, 1], [-2.50, S - .70, '#3f8a7a', '#2a1f2c', .3, 1], [-1.45, S - .30, '#d9a63e', '#3a2a24', -.5], [-1.10, S - .62, '#34507a', '#1f1a24', 2.6], [-.42, S - .28, '#e8573e', '#2a1f2c', .1], [.30, S - .66, '#5f8f6a', '#7a4a2a', -2.8]];
    folk.forEach(([x, z, coat, hair, yaw, sit], i) => { const m = thing(1, [x, py + (sit ? .01 : 0), z], (b) => { const phone = i % 2 === 0; man(b, { coat, hair, sit: !!sit, hands: phone ? [[.05, .33, .15], [-.13, .20, .04]] : [[.14, .21, .03], [-.10, .30, .13]] }); if (phone) b.box('glow', '#bfe8ff', [.045, .075, .012], [.05, .37, .16], { glow: 1.0, ink: 0 }); if (i % 3 === 1) b.box('flat', '#7a4d3a', [.05, .12, .14], [-.15, .13, .03]); }, .8, i + 5); m.rotation.y = yaw; });
    thing(1, [-1.86, py, S - .18], (b) => { b.ball('flat', '#e8a85a', .07, [0, .09, 0], { s: [.8, .9, 1.3], d: 1 }); b.ball('flat', '#e8a85a', .055, [0, .19, .09], { d: 1 }); for (const s of [1, -1]) b.cone('flat', '#c9803a', .022, .05, [s * .03, .25, .08], { seg: 4 }); b.limb('flat', '#e8a85a', [0, .10, -.09], [.05, .22, -.16], .016); }, 1.5);
    lamp(1, [-3.0, y1 - .30, S - .30], [1, .82, .58], 2.5, 2.7); lamp(1, [-.55, y1 - .30, S - .30], [1, .80, .55], 2.4, 2.7);
  }

  // ================================================================ back: the people whose job this is
  {
    const [, y0, y1] = shell(2, 'flat', '#4a5674', '#343d54', 1.8), z = S - 1.79;
    lay(2, (b) => {
      for (let i = 0; i < 9; i++) b.box('flat', '#5a6888', [.05, y1 - y0, .05], [-.95 + i * .68, (y0 + y1) / 2, z + .02]); b.box('flat', '#5a6888', [5.5, .06, .08], [1.75, y1 - .10, z + .04]); b.box('flat', '#232a3e', [3.7, .05, 1.0], [.95, y0 + .03, S - .55]);
      b.box('flat', '#1f2438', [1.62, .98, .08], [.92, y0 + 1.06, z + .06]); b.box('tv', '#ffffff', [1.40, .80, .03], [.92, y0 + 1.06, z + .12], { glow: 1.25, ink: 0 }); for (const [x, c] of [[-.32, '#5fe0a8'], [2.16, '#5fc8f0']]) { b.box('flat', '#1f2438', [.64, .52, .06], [x, y0 + 1.16, z + .06]); b.box('sign', c, [.56, .44, .03], [x, y0 + 1.16, z + .10], { glow: .7, ink: 0 }); }
      for (let i = 0; i < 4; i++) { const x = -.40 + i * .82; b.box('flat', '#66759a', [.66, .30, .26], [x, y0 + .16, S - 1.02]); b.box('flat', '#8493b8', [.70, .04, .34], [x, y0 + .33, S - .98]); b.box('sign', ['#5fe0a8', '#ffb45a', '#5fc8f0', '#5fe0a8'][i], [.34, .20, .02], [x, y0 + .47, S - 1.06], { glow: .75, ink: 0 }); b.box('flat', '#1f2438', [.40, .26, .03], [x, y0 + .47, S - 1.085]); for (let k = 0; k < 4; k++) b.box('glow', ['#ff6a4a', '#ffd24a', '#5fe0a8'][(i + k) % 3], [.03, .012, .03], [x - .2 + k * .12, y0 + .355, S - .88], { glow: 1, ink: 0 }); }
      // the pad of the third plane
      b.box('flat', '#d9a63e', [.05, y1 - y0, .05], [3.02, (y0 + y1) / 2, S - .5]); b.box('flat', '#2a3046', [1.24, .05, 1.2], [3.74, y0 + .03, S - .75]); for (let i = 0; i < 6; i++) b.box('flat', i % 2 ? '#2a2438' : '#e8b03a', [.21, .012, .10], [3.24 + i * .205, y0 + .062, S - .18], { ink: 0 }); for (let i = 0; i < 9; i++) b.box('flat', '#c9bcc4', [.18, .02, .02], [4.32, y0 + .12 + i * .17, S - 1.2]); for (const x of [4.22, 4.42]) b.limb('flat', '#c9bcc4', [x, y0, S - 1.2], [x, y1, S - 1.2], .014);
      b.box('flat', '#e2453a', [.30, .30, .03], [3.66, y0 + 1.30, z + .03]); b.ball('flat', '#fff0d8', .085, [3.66, y0 + 1.30, z + .05], { s: [1, 1, .3], ink: 0 }); for (const x of [2.84, 4.36]) { b.cyl('flat', '#c98a3a', .10, .10, .24, [x === 2.84 ? 3.24 : x, y0 + .16, S - 1.55], { seg: 9 }); }
    });
    const free = (draw) => { const m = lay(2, draw); stage.scene.add(m); m.rotation.y = PI; return m; }, jet = free((b) => { b.within({ r: [0, -.35, 0] }, () => { b.limb('flat', '#dfe2ec', [0, .02, 0], [0, .72, 0], .105, .085, { seg: 9 }); b.cone('flat', '#e2453a', .085, .32, [0, .88, 0], { seg: 9 }); b.box('flat', '#b8bccb', [.92, .30, .03], [0, .22, 0]); b.box('flat', '#e2453a', [.94, .06, .035], [0, .10, 0], { ink: 0 }); b.box('flat', '#e2453a', [.03, .24, .26], [0, .10, -.12]); b.ball('heart', '#8ff2ff', .055, [0, .60, .075], { s: [1, 1.7, .6], glow: .6, ink: 0 }); b.cyl('flat', '#5a5466', .09, .07, .08, [0, -.04, 0], { seg: 8 }); }); }), flame = free((b) => { b.add(new THREE.PlaneGeometry(.34, .62), 'fire', '#ffffff', { p: [0, -.36, 0], r: [0, 0, PI], glow: .62 }); });
    always.push((s) => { const h = rocket(s), y = y0 + .20 + h + (h ? 0 : hop(-3.7, -S + .7, s) * .4); jet.visible = h < 15; flame.visible = h > .004 && h < 15; jet.position.set(-3.74, y, -S + .80); flame.position.set(-3.74, y - .02, -S + .72); });
    const crew = [[-.40, '#f0803a'], [.42, '#f0803a'], [1.24, '#4a8ab0'], [2.06, '#f0803a']]; crew.forEach(([x, coat], i) => { const m = thing(2, [x, y0 + .06, S - .66], (b) => { b.within({ p: [0, .02, 0] }, () => man(b, { coat, hair: ['#2a1f2c', '#6a3a24', '#1f1a24', '#c9a050'][i], sit: true, hands: [[.10, .28, .20], [-.10, .28, .20]] })); b.box('flat', '#2a3046', [.20, .05, .18], [0, .17, -.01]); b.limb('flat', '#8493b8', [0, .15, 0], [0, 0, 0], .02); b.box('flat', '#2a3046', [.18, .22, .03], [0, .34, -.105]); }, .7, i); m.rotation.y = PI + (i - 1.5) * .16; });
    const boss = lay(2, (b) => { man(b, { coat: '#e9e6ee', pant: '#e9e6ee', hair: '#c9c4cc', hands: [[.30, .44, .16], [-.12, .24, .05]], hat: null }); b.box('flat', '#e2453a', [.05, .05, .02], [.05, .36, .082], { ink: 0 }); b.box('flat', '#2c2a44', [.17, .03, .13], [0, .60, -.01]); }, 8); tick[2].push((s) => { boss.position.set(2.62, y0 + .06 + hop(-2.6, -S + .4, s) * .5, S - .40); boss.rotation.y = PI + .75 + Math.sin(s * .9) * .15 - .2 * smooth(35, 36, s); });
    const alarm = lay(2, (b) => { for (const x of [-.70, 2.66]) { b.box('flat', '#2a3046', [.14, .04, .10], [x, y1 - .16, z + .10]); b.ball('heart', '#ff4a3a', .055, [x, y1 - .22, z + .11], { glow: 1.5, ink: 0, d: 1 }); } }); void alarm;
    lamp(2, [.9, y0 + .95, S - .40], [.52, .70, 1.0], 2.6, 2.9); lamp(2, [3.65, y0 + .95, S - .30], [1, .62, .34], 2.4, 2.1); lamp(2, [-.2, y1 - .3, S - .8], [1, .16, .10], 2.2, 2.6, 9);
  }

  // ================================================================ left: noodles. The cook has seen worse
  {
    const [, y0, y1] = shell(3, 'wood', '#b87a4c', '#7a5040', 1.8), x0 = .1, top = y0 + .50, zc = S - .82;
    lay(3, (b) => {
      b.box('wood', '#8a5234', [3.3, .46, .30], [x0, y0 + .23, zc]); b.box('wood', '#d99a5e', [3.42, .05, .42], [x0, top - .015, zc + .02]); for (let i = 0; i < 8; i++) b.box('flat', '#5a3626', [.03, .42, .02], [x0 - 1.5 + i * .43, y0 + .22, zc + .155], { ink: 0 });
      for (const y of [.86, 1.18]) { b.box('wood', '#8a5234', [2.3, .04, .22], [x0 + .55, y0 + y, S - 1.68]); for (let i = 0; i < 13; i++) { const c = ['#5f8f6a', '#c9803a', '#f4ece4', '#a84038', '#3f6fa8'][(i * 3 + (y > 1 ? 1 : 0)) % 5], hh = .10 + (i * 7 % 4) * .025; b.cyl('flat', c, .042, i % 3 ? .042 : .02, hh, [x0 - .5 + i * .17, y0 + y + .02 + hh / 2, S - 1.68], { seg: 7 }); } }
      for (let i = 0; i < 6; i++) { b.box('flat', i % 2 ? '#fff0d0' : '#ffe2b0', [.12, .40, .015], [x0 - 1.72 + i * .165, y0 + 1.10, S - 1.785], { ink: .5 }); b.box('sign', '#7a2a24', [.07, .33, .02], [x0 - 1.72 + i * .165, y0 + 1.10, S - 1.78], { glow: .0, ink: 0 }); }
      b.box('flat', '#8d8494', [.62, .52, .44], [x0 - 1.98, y0 + .26, S - 1.24]); for (const [x, q] of [[-2.12, .15], [-1.80, .12]]) { b.cyl('flat', '#b9b4c4', q, q, .30, [x0 + x, y0 + .67, S - 1.24], { seg: 12 }); b.cyl('flat', '#f2dca8', q * .9, q * .9, .02, [x0 + x, y0 + .825, S - 1.24], { seg: 12, ink: .3 }); b.add(new THREE.PlaneGeometry(.26, .14), 'fire', '#ffffff', { p: [x0 + x, y0 + .52, S - 1.01], glow: .14 }); }
      b.box('flat', '#c9d8dc', [.46, 1.00, .42], [x0 + 2.08, y0 + .50, S - 1.40]); b.box('glow', '#d8f4ff', [.36, .58, .02], [x0 + 2.08, y0 + .62, S - 1.185], { glow: .7, ink: 0 }); for (let i = 0; i < 6; i++) b.box('flat', ['#5f8f6a', '#e8a04a', '#c9483a'][i % 3], [.05, .14, .02], [x0 + 1.98 + (i % 3) * .10, y0 + .52 + Math.floor(i / 3) * .24, S - 1.17], { ink: 0 });
      b.box('flat', '#4a3550', [.50, .38, .26], [x0 + 2.02, y1 - .30, S - 1.25], { r: [.12, -.35, 0] }); b.box('tv', '#ffffff', [.42, .277, .02], [x0 + 1.985, y1 - .305, S - 1.11], { r: [.12, -.35, 0], glow: .42, ink: 0 });
      b.box('wood', '#6b4030', [4.9, .06, .06], [x0, y1 - .10, S - .12]); for (let i = 0; i < 7; i++) if (i !== 3) { b.box('cloth', '#d8432f', [.44, .26, .02], [x0 - 1.38 + i * .46, y1 - .25, S - .12], { r: [.06, 0, 0] }); b.ball('flat', '#fff0d8', .062, [x0 - 1.38 + i * .46, y1 - .25, S - .10], { s: [1, 1, .25], ink: 0, d: 1 }); }
    });
    // stools, guests, bowls: everything jumps but the cook
    const guest = [[-1.12, '#3f6fa8', '#2a1f2c', .25], [-.42, '#c9a63e', '#5a3426', -.2], [.36, '#8a5a8a', '#1f1a24', .35], [1.10, '#4a8a7a', '#b8b0b4', -.35]];
    guest.forEach(([x, coat, hair, yaw], i) => { const m = thing(3, [x0 + x, y0 + .16, S - .40], (b) => man(b, { coat, hair, sit: true, hands: [[.07, .37, .19], [-.09, .34, .20]] }), .75, i); m.rotation.y = PI + yaw; lay(3, (b) => { b.cyl('flat', '#d8432f', .11, .11, .05, [x0 + x, y0 + .33, S - .40], { seg: 10 }); b.limb('flat', '#8d8494', [x0 + x, y0, S - .40], [x0 + x, y0 + .32, S - .40], .022); });
      const bowl = thing(3, [x0 + x + .02, top + .012, zc + .10], (b) => { b.cyl('flat', '#d8432f', .055, .10, .075, [0, .04, 0], { seg: 11 }); b.cyl('flat', '#fff0d8', .102, .104, .018, [0, .078, 0], { seg: 11 }); b.cyl('flat', '#e8b45a', .088, .088, .012, [0, .088, 0], { seg: 11, ink: 0 }); b.ball('flat', '#fff6e0', .030, [.03, .096, .01], { s: [1, .5, 1], d: 1, ink: 0 }); b.box('flat', '#4f8a4a', [.04, .012, .03], [-.03, .098, .02], { ink: 0 }); b.box('flat', '#2a3a2c', [.045, .07, .01], [-.02, .12, -.05], { ink: 0 }); }, 2.0, i); void bowl; });
    const cook = lay(3, (b) => man(b, { coat: '#fbf6ee', pant: '#4a4458', hair: '#4a4048', hat: 'chef', apron: '#3f5f98', hands: [[.13, .30, .10], [-.13, .24, .09]] }), 9), basket = lay(3, (b) => { b.limb('flat', '#c9bcc4', [0, 0, 0], [0, .20, .02], .012); b.cyl('flat', '#b9a890', .04, .06, .09, [0, .25, .02], { seg: 7 }); b.ball('flat', '#f6dc98', .055, [0, .30, .02], { s: [1, .6, 1], d: 1, ink: .3 }); });
    tick[3].push((s) => { const a = Math.max(0, Math.sin(s * 3.4)) ** 2; cook.position.set(x0 - .04 + Math.sin(s * .5) * .30, y0 + .27 + a * .012, S - 1.22); cook.rotation.y = Math.sin(s * .5 + .6) * .35; basket.position.set(cook.position.x + .15, y0 + .57 + a * .16, S - 1.10); basket.rotation.set(-.3 - a * .5, 0, -.15); });
    const cat = thing(3, [x0 + 1.50, top + .01, zc], (b) => { b.ball('flat', '#fff6ea', .075, [0, .08, 0], { s: [1, 1.1, .9], d: 1 }); b.ball('flat', '#fff6ea', .066, [0, .19, .01], { d: 1 }); for (const s of [1, -1]) b.cone('flat', '#e8573e', .024, .05, [s * .04, .255, 0], { seg: 4 }); b.box('flat', '#e2453a', [.10, .018, .10], [0, .135, 0]); b.ball('flat', '#ffc648', .02, [0, .125, .06], { d: 0 }); }, .9), paw = lay(3, (b) => { b.limb('flat', '#fff6ea', [0, 0, 0], [0, .12, .01], .022, .028); }); tick[3].push((s) => { paw.position.set(cat.position.x - .07, cat.position.y + .12, zc + .02); paw.rotation.x = -.2 + Math.sin(s * 3) * .55; });
    [-1.75, -.62, .82, 1.95].forEach((x, i) => { const l = lay(3, (b) => { b.limb('flat', '#2c2036', [0, 0, 0], [0, -.12, 0], .008, .008, { seg: 3 }); b.ball('glow', '#ff7a42', .115, [0, -.24, 0], { s: [1, 1.12, 1], glow: .95, ink: .5 }); b.cyl('flat', '#3a2430', .05, .05, .03, [0, -.115, 0], { seg: 8 }); b.cyl('flat', '#3a2430', .05, .05, .03, [0, -.365, 0], { seg: 8 }); }); tick[3].push((s) => { l.position.set(x0 + x, y1 - .06, S - .34); l.rotation.z = Math.sin(s * 2.1 + i) * .04 + hop(-S + .4, x0 + x, s) * Math.sin(s * 9 + i) * 1.4; }); });
    lamp(3, [x0 - .9, y1 - .42, S - .25], [1, .52, .22], 2.7, 2.7); lamp(3, [x0 + 1.1, y1 - .42, S - .25], [1, .56, .26], 2.6, 2.6);
  }

  const bowlSteam = guestSteam(), rocketY = ROOMS[2][2] - ROOMS[2][4] / 2 + .09;
  function guestSteam() { const y = ROOMS[3][2] - ROOMS[3][4] / 2 - .11; return [-1.10, -.40, .38, 1.12].map((x) => out(3, [.1 + x, y + .62, S - .72])).concat([-2.12, -1.80].map((x) => out(3, [.1 + x, y + .86, S - 1.24]))); }
  return {
    lamps, steam: bowlSteam, rocket: (s) => rocketY + rocket(s),
    update(s) {
      const v = stage.view; for (const k of always) k(s); groups.forEach((g, f) => { const a = f * PI / 2; g.visible = Math.sin(a) * Math.sin(v.yaw) + Math.cos(a) * Math.cos(v.yaw) > .02; if (g.visible) for (const k of tick[f]) k(s); });
      lamps.forEach((l) => { const w = out(0, l.p); l.k = l.flick > 5 ? (dim(s) > .05 || (s > 3 && s < 40) ? Math.max(0, Math.sin(s * 5)) : 0) : 1 - .55 * clamp(hop(w[0], w[2], s) * 2.2) * noise(s * 40, 3) + (l.flick > 1 ? (noise(s * 7, 1) - .5) * .5 : 0); });
    },
  };
}
export { T };
