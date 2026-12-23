// What the hero and the monster look like.
import * as THREE from '../vendor/three.module.js';
import { U, solidMaterial, meshOf } from './engine.js';
import { Builder, rng } from './build.js';
import { Rig, Body, sculpt, TAIL } from './rig.js';

const both = (f) => [1, -1].flatMap((s) => f(s)), LEFT = { 5: 8, 6: 9, 7: 10, 11: 14, 12: 15, 13: 16 }, side = (s, b) => (s > 0 ? b : LEFT[b]);

export function makeHero() {
  const J = { pel: [0, 1.95, 0], spi: [0, 2.2, 0], che: [0, 2.6, 0], hea: [0, 3.26, .01], jaw: [0, 3.4, 0], sh: [.52, 3.03, 0], el: [1.18, 3.03, 0], wr: [1.82, 3.03, 0], hip: [.21, 1.86, 0], kn: [.235, 1.05, .02], an: [.235, .18, 0], chainOn: 'che', chain: Array.from({ length: 9 }, (_, i) => [0, 3.14, -.2 - i * .25]) };
  const rig = new Rig(J), P = [
    { bone: 0, a: [0, 1.96, 0], r: [.27, .20, .20] }, { bone: 1, a: [0, 2.08, 0], b: [0, 2.44, .01], ra: .225, rb: .225 }, { bone: 2, a: [0, 2.80, .01], r: [.42, .38, .265], k: .2 },
    ...both((s) => [{ bone: 2, a: [s * .18, 2.90, .17], r: [.20, .15, .13], k: .08 }, { bone: 2, a: [s * .30, 2.72, -.08], r: [.17, .30, .18], k: .1 }, { bone: 2, a: [s * .02, 3.12, -.03], b: [s * .42, 3.05, -.01], ra: .13, rb: .13, k: .12 },
      { bone: side(s, 5), a: [s * .57, 3.05, 0], r: [.21, .205, .20], k: .10 }, { bone: side(s, 5), a: [s * .62, 3.03, 0], b: [s * 1.12, 3.03, 0], ra: .150, rb: .125, k: .08 }, { bone: side(s, 5), a: [s * .86, 3.07, 0], r: [.17, .13, .13], k: .1 },
      { bone: side(s, 6), a: [s * 1.20, 3.03, 0], b: [s * 1.76, 3.03, 0], ra: .125, rb: .165, k: .06 }, { bone: side(s, 7), a: [s * 1.97, 3.03, .01], r: [.150, .135, .150], k: .05 }, { bone: side(s, 7), a: [s * 1.93, 3.0, .12], b: [s * 2.02, 2.98, .15], ra: .055, rb: .055, k: .04 },
      { bone: side(s, 11), a: [s * .205, 1.80, 0], b: [s * .235, 1.12, .02], ra: .215, rb: .150, k: .07 }, { bone: side(s, 12), a: [s * .235, 1.05, .07], r: [.135, .14, .11], k: .06 }, { bone: side(s, 12), a: [s * .235, 1.0, .01], b: [s * .235, .28, 0], ra: .140, rb: .150, k: .06 }, { bone: side(s, 12), a: [s * .24, .76, -.06], r: [.15, .25, .14], k: .08 },
      { bone: side(s, 13), a: [s * .24, .13, .10], r: [.155, .135, .29], k: .06 }, { bone: side(s, 13), a: [s * .24, .22, -.02], r: [.15, .14, .16], k: .05 }]),
    { bone: 2, a: [0, 3.08, 0], b: [0, 3.26, .01], ra: .125, rb: .12, k: .08 }, { bone: 3, a: [0, 3.55, .02], r: [.225, .275, .25], k: .06 }, { bone: 3, a: [0, 3.39, .11], r: [.13, .12, .13], k: .08 }];
  const body = new Body().skin(sculpt(P, .036, rig.sides), 'hero'), hard = (bone, f) => { const b = new Builder(2); f(b); body.hard(b, bone); };
  hard(3, (b) => { // helmet: one bright visor across the face, and three swept fins like the rays of a low sun
    b.ball('flat', '#1a1e40', .215, [0, 3.535, .085], { s: [1.04, .74, .98], ink: .4 }); for (const s of [1, -1]) b.ball('heart', '#8ff2ff', .125, [s * .092, 3.565, .185], { s: [1.02, .40, .92], r: [0, s * .55, s * .26], glow: 1.35, ink: 0 });
    b.add(fin(.62, .30), 'flat', '#e8412f', { p: [0, 3.60, .02] }); for (const s of [1, -1]) { b.add(fin(.50, .20), 'flat', '#ffc648', { p: [s * .185, 3.58, 0], r: [0, s * -.10, s * -.50] }); b.ball('flat', '#ffc648', .075, [s * .22, 3.52, .03], { s: [.6, 1, 1], d: 1 }); } });
  hard(2, (b) => { b.cyl('flat', '#ffc648', .135, .135, .08, [0, 2.80, .27], { r: [Math.PI / 2 - .12, 0, 0], seg: 12 }); b.ball('heart', '#ffb347', .10, [0, 2.80, .295], { s: [1, 1, .6], glow: 1.3, ink: 0 }); // the small sun on the chest
    b.torus('cloth', '#e23328', .19, .085, [0, 3.15, .0], { r: [Math.PI / 2 + .16, 0, 0], a: 7, seg: 14 }); b.ball('cloth', '#e23328', .10, [0, 3.15, -.20], { d: 1 }); });
  // the scarf: two long tails, eight links each
  J.chain.slice(0, -1).forEach((p, i) => { for (const s of [1, -1]) { const b = new Builder(3), w = .20 + i * .012, n = J.chain[i + 1]; b.box('cloth', i % 2 ? '#ea3a2d' : '#d92f25', [w * 1.15, .035, p[2] - n[2] + .04], [s * (.075 + i * .022), p[1] - (s > 0 ? 0 : .06), (p[2] + n[2]) / 2], { ink: .7, r: [0, 0, s * .85] }); body.hard(b, TAIL + i); } });
  const uB = { value: rig.out }, mesh = meshOf(body.geometry(), solidMaterial('skin', null, { uB })); return { rig, mesh };
}
function fin(l, h) { // a flat ray, swept back and up
  const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(-.10, h * 1.15, -l, h * 1.55); s.quadraticCurveTo(-l * .42, h * .55, -.22, -.12); s.lineTo(0, 0); return new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelThickness: .02, bevelSize: .015, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, -.025).rotateY(-Math.PI / 2).rotateY(Math.PI).rotateY(Math.PI);
}

export function makeKaiju() {
  const chain = [[0, 1.22, -.42], [0, .98, -.86], [0, .74, -1.28], [0, .55, -1.68], [0, .41, -2.06], [0, .30, -2.42], [0, .22, -2.76], [0, .17, -3.08], [0, .15, -3.38]], tr = [.60, .47, .37, .29, .225, .175, .135, .11, .10];
  const J = { pel: [0, 1.30, 0], spi: [0, 1.60, 0], che: [0, 2.15, .10], hea: [0, 2.86, .42], jaw: [0, 3.06, .74], sh: [.56, 2.36, .42], el: [.88, 2.02, .60], wr: [.94, 1.96, 1.04], elbow: [0, -1, -.4], hip: [.52, 1.12, .05], kn: [.66, .72, .34], an: [.66, .22, -.02], chainOn: 'pel', chain };
  const rig = new Rig(J), P = [
    { bone: 0, a: [0, 1.28, 0], r: [.66, .60, .62], k: .3 }, { bone: 1, a: [0, 1.66, .12], r: [.76, .66, .68], k: .3 }, { bone: 2, a: [0, 2.26, .18], r: [.63, .56, .56], k: .3 }, { bone: 2, a: [0, 2.55, .28], b: [0, 2.90, .44], ra: .44, rb: .37, k: .25 },
    { bone: 3, a: [0, 3.20, .62], r: [.41, .36, .46], k: .18 }, { bone: 3, a: [0, 3.17, 1.06], r: [.29, .19, .36], k: .16 }, { bone: 3, a: [0, 3.27, 1.30], r: [.15, .10, .12], k: .08 }, ...both((s) => [{ bone: 3, a: [s * .20, 3.47, .62], b: [s * .27, 3.40, 1.0], ra: .10, rb: .07, k: .08 }, { bone: 3, a: [s * .30, 3.06, .66], r: [.15, .19, .24], k: .12 }]),
    { bone: 3, cut: true, a: [0, 3.015, 1.22], r: [.40, .055, .42] },
    ...both((s) => [{ bone: side(s, 11), a: [s * .56, 1.02, .08], r: [.40, .52, .47], k: .16 }, { bone: side(s, 12), a: [s * .64, .74, .20], b: [s * .66, .26, .02], ra: .29, rb: .25, k: .12 }, { bone: side(s, 13), a: [s * .67, .15, .20], r: [.30, .16, .42], k: .10 }, { bone: side(s, 13), a: [s * .67, .20, -.06], r: [.26, .19, .24], k: .1 },
      { bone: side(s, 5), a: [s * .54, 2.38, .38], b: [s * .86, 2.04, .58], ra: .21, rb: .16, k: .12 }, { bone: side(s, 6), a: [s * .88, 2.02, .60], b: [s * .94, 1.96, 1.0], ra: .155, rb: .145, k: .08 }, { bone: side(s, 7), a: [s * .94, 1.95, 1.13], r: [.165, .125, .16], k: .06 }]),
    ...chain.slice(0, -1).map((p, i) => ({ bone: TAIL + i, a: p, b: chain[i + 1], ra: tr[i], rb: tr[i + 1], k: i ? .06 : .30 }))];
  const body = new Body().skin(sculpt(P, .046, rig.sides), 'kaiju'), jawBones = rig.sides;
  body.skin(sculpt([{ bone: 4, a: [0, 2.90, .98], r: [.25, .115, .40], k: .1 }, { bone: 4, a: [0, 2.94, .72], r: [.27, .13, .18], k: .12 }], .044, jawBones), 'kaiju');
  const hard = (bone, f) => { const b = new Builder(5); f(b); body.hard(b, bone); }, BONE = '#fff1d2', r = rng(5);
  hard(3, (b) => {
    b.ball('flat', '#7a1f2c', .22, [0, 3.03, .98], { s: [1.02, .30, 1.5], ink: 0 }); b.cone('flat', BONE, .105, .42, [0, 3.50, 1.24], { r: [.42, 0, 0], seg: 7 });
    for (const s of [1, -1]) { b.cone('flat', BONE, .115, .62, [s * .33, 3.62, .38], { r: [-1.02, 0, s * -.34], seg: 7 }); b.cone('flat', BONE, .07, .30, [s * .42, 3.28, .36], { r: [-1.25, 0, s * -.75], seg: 6 });
      b.ball('flat', '#1d1430', .125, [s * .285, 3.30, .90], { s: [.62, .92, 1], ink: .2, d: 2 }); b.ball('heart', '#ffd23f', .098, [s * .325, 3.295, .925], { s: [.55, .90, 1], glow: .8, ink: 0, d: 2 }); b.ball('flat', '#1d1430', .042, [s * .372, 3.29, .955], { s: [.5, 1.5, .8], ink: 0, d: 1 }); b.ball('flat', '#1d1430', .035, [s * .085, 3.26, 1.40], { d: 1, ink: 0 });
      for (let i = 0; i < 5; i++) b.cone('flat', '#fffaf0', .040, .13, [s * (.245 - i * i * .009), 3.015, .82 + i * .125], { r: [Math.PI, 0, 0], seg: 4, ink: 0 }); } });
  hard(4, (b) => { b.ball('flat', '#c9484e', .15, [0, 2.965, .98], { s: [.9, .32, 1.7], ink: 0 }); for (const s of [1, -1]) for (let i = 0; i < 4; i++) b.cone('flat', '#fffaf0', .034, .10, [s * (.205 - i * i * .013), 3.00, .84 + i * .13], { seg: 4, ink: 0 }); });
  for (const s of [1, -1]) { hard(side(s, 13), (b) => { for (const x of [-.18, 0, .18]) b.cone('flat', BONE, .075, .24, [s * .67 + x, .10, .62 - Math.abs(x) * .35], { r: [Math.PI / 2 + .12, 0, 0], seg: 6 }); }); hard(side(s, 7), (b) => { for (const x of [-.10, .02, .13]) b.cone('flat', BONE, .045, .20, [s * .94 + x, 1.91, 1.32 - Math.abs(x) * .3], { r: [Math.PI / 2 + .35, 0, 0], seg: 5 }); }); }
  // glowing crystals along the back, biggest between the shoulders
  const back = [[2, 0, 2.98, .06, .30, -.35], [2, 0, 2.72, -.24, .46, -.62], [2, 0, 2.38, -.42, .60, -.85], [1, 0, 1.98, -.55, .66, -1.0], [0, 0, 1.58, -.66, .56, -1.0], [TAIL, 0, 1.34, -.98, .44, -.82], [TAIL + 1, 0, 1.10, -1.30, .36, -.72], [TAIL + 2, 0, .92, -1.62, .30, -.66], [TAIL + 3, 0, .72, -1.96, .25, -.6], [TAIL + 4, 0, .55, -2.28, .20, -.55], [TAIL + 5, 0, .42, -2.62, .17, -.5], [TAIL + 6, 0, .34, -2.95, .14, -.5]];
  for (const [bone, x, y, z, h, a] of back) hard(bone, (b) => { const one = (px, py, pz, q, tilt, w = .30) => b.within({ p: [px, py, pz], r: [a, 0, tilt] }, () => { b.cyl('spine', '#ffffff', q * w * .85, q * w, q * .42, [0, q * .20, 0], { seg: 5, seed: r() * 7 }); b.cone('spine', '#ffffff', q * w, q * .72, [0, q * .76, 0], { seg: 5, seed: r() * 7 }); }); one(x, y, z, h, 0); if (h > .27) for (const s of [1, -1]) { one(s * h * .52, y - h * .10, z + h * .20, h * .66, s * -.42); if (h > .43) one(s * h * .92, y - h * .30, z + h * .52, h * .42, s * -.72); } });
  const uB = { value: rig.out }, geometry = body.geometry(), mesh = meshOf(geometry, solidMaterial('skin', null, { uB })); return { rig, mesh, geometry };
}
// a second body from the same skin, with its own bones
export function clone(k, scale) { const src = k.rig, rig = new Rig(src.j), mesh = meshOf(k.geometry, solidMaterial('skin', null, { uB: { value: rig.out }, uCharge: { value: .25 }, uHeart: { value: 1 } })); mesh.scale.setScalar(scale); return { rig, mesh }; }
export { U };
