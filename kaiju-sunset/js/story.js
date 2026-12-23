// The whole evening, as a function of time. Everything else (city, smoke, camera, the people below) asks this file what is happening at second s.
import * as THREE from '../vendor/three.module.js';
import { clamp, lerp, smooth, noise } from './build.js';

export const T = 66.5, PI = Math.PI, SEA = -1.05, YAW0 = 33 * PI / 180;
export const yawAt = (s) => YAW0 + s / T * PI * 2 - .66 * smooth(33.5, 47, s) * (1 - smooth(47.4, 56.5, s)); // lingers while the two of them make up

// a point seen from the camera at second s: a to the right, b towards us
export const P = (s, a, b = 0) => { const y = yawAt(s), c = Math.cos(y), n = Math.sin(y); return [a * c + b * n, -a * n + b * c]; };
const ease = { io: (u) => u * u * (3 - 2 * u), in: (u) => u * u * u, out: (u) => 1 - (1 - u) ** 3, lin: (u) => u, snap: (u) => 1 - (1 - u) ** 5, back: (u) => 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2 };
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), quat = (p) => new THREE.Quaternion().setFromEuler(new THREE.Euler(p.rx, p.yaw, p.rz, 'YXZ'));
const DEF = { x: 0, z: 0, y: 0, yaw: 0, rx: 0, rz: 0, pel: 0, bend: 0, twist: 0, side: 0, hd: [0, 0, 0], jaw: 0, el: [0, 0], fp: [0, 0], air: 0, kn: 0, tp: 0, tc: 0, wind: 0 };
const mix = (a, b, u) => (Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], u)) : lerp(a, b, u));

export const hits = [];                                                                             // every blow and footfall: { t, x, y, z, p: power, kind }
export const hit = (t, x, y, z, p, kind = 'hit') => hits.push({ t, x, y, z, p, kind });

class Actor {
  constructor(hip, ankle, rest, step) { Object.assign(this, { hip, ankle, rest, step, keys: [] }); }
  local(k, w) { return w.clone().sub(V(k.x, k.y + this.hip + k.pel, k.z)).applyQuaternion(quat(k).invert()); }
  key(t, o = {}, m = {}) {
    const q = this.keys.at(-1), k = { ...DEF, ...this.rest, ...o, t, ease: m.ease || 'io', arc: m.arc || 0, slide: m.slide, bob: m.bob || 0 };
    for (const n of ['x', 'z', 'y', 'yaw']) if (o[n] === undefined && q) k[n] = q[n]; if (o.at) [k.x, k.z] = o.at;
    let yaw = o.to ? Math.atan2(o.to[0] - k.x, o.to[1] - k.z) : k.yaw; if (q) { yaw = q.yaw + Math.atan2(Math.sin(yaw - q.yaw), Math.cos(yaw - q.yaw)) + (m.spin || 0) * PI * 2; } k.yaw = yaw;
    for (const [f, w, l] of [['fl', 'wl', 'll'], ['fr', 'wr', 'lr']]) {
      if (k.air) { k[l] = V(...k[f]); k[w] = k[l].clone().applyQuaternion(quat(k)).add(V(k.x, k.y + this.hip + k.pel, k.z)); }
      else { k[w] = m.keep === f && q ? q[w].clone() : V(k[f][0], 0, k[f][1]).applyAxisAngle(UP, k.yaw).add(V(k.x, k.y + this.ankle + (k[f][2] || 0), k.z)); k[l] = this.local(k, k[w]); }
      if (q && !k.air) { const d = Math.hypot(k[w].x - q[w].x, k[w].z - q[w].z); if (q.air ? k.y <= .01 && !m.quiet : d > .22 && !m.slide) hit(q.air ? t : lerp(q.t, t, m.keep ? 1 : f === 'fl' ? .56 : 1), k[w].x, Math.max(k.y, -.1), k[w].z, q.air ? .9 : this.step, 'step'); }
    }
    this.keys.push(k); return this;
  }
  walk(n, dt, to, base = {}, m = {}) { // n steps of dt seconds
    const a = this.keys.at(-1), from = [a.x, a.z], yaw = Math.atan2(to[0] - from[0], to[1] - from[1]), L = Math.hypot(to[0] - from[0], to[1] - from[1]) / n, y0 = a.y, y1 = m.y ?? y0;
    for (let i = 1; i <= n; i++) { const u = i / n, l = (i + (m.lead || 0)) % 2 === 1, f = l ? 'fl' : 'fr', s = l ? 1 : -1, r = this.rest, w = Math.abs(r.fl[0]) * .85, arm = m.arm ?? .22; this.key(a.t + dt * i, { ...base, x: lerp(from[0], to[0], u), z: lerp(from[1], to[1], u), y: m.stairs ? (i >= m.stairs ? y1 : y0) : lerp(y0, y1, u), yaw, twist: s * -(m.tw ?? .16), side: s * (m.sway ?? .03), [f]: [s * w, L * .42], [l ? 'fr' : 'fl']: [-s * w, -L * .5], hl: add(base.hl || r.hl, [0, 0, -s * arm]), hr: add(base.hr || r.hr, [0, 0, s * arm]) }, { ease: 'lin', keep: l ? 'fr' : 'fl', bob: m.bob ?? .06 }); }
    return this;
  }
  at(s) {
    const K = this.keys; let i = 0; while (i < K.length - 2 && K[i + 1].t <= s) i++; const a = K[i], b = K[i + 1], raw = clamp((s - a.t) / (b.t - a.t || 1)), u = ease[b.ease](raw), p = {};
    for (const n in DEF) p[n] = mix(a[n], b[n], u); p.hl = mix(a.hl, b.hl, u); p.hr = mix(a.hr, b.hr, u); p.y += b.arc * 4 * raw * (1 - raw); p.pel += b.bob * Math.sin(raw * PI);
    if (a.air || b.air) { const q = quat(p), o = V(p.x, p.y + this.hip + p.pel, p.z); p.wl = a.ll.clone().lerp(b.ll, u).applyQuaternion(q).add(o); p.wr = a.lr.clone().lerp(b.lr, u).applyQuaternion(q).add(o); if (!b.air || !a.air) { const g = Math.min(a.air ? b.y : a.y, p.y); for (const w of [p.wl, p.wr]) w.y = Math.max(w.y, g + this.ankle); } }
    else for (const [w, t0, t1] of [['wl', 0, .56], ['wr', .44, 1]]) { const d = Math.hypot(b[w].x - a[w].x, b[w].z - a[w].z), only = a.wl.distanceTo(b.wl) < .05 || a.wr.distanceTo(b.wr) < .05, v = b.slide ? u : ease.io(only ? raw : clamp((raw - t0) / (t1 - t0))); p[w] = a[w].clone().lerp(b[w], v); if (!b.slide && d > .06) p[w].y += Math.sin(v * PI) * Math.min(.42, .08 + d * .30); }
    return p;
  }
}
const add = (a, b) => a.map((v, i) => v + b[i]);

// ------------------------------------------------------------------ who they are when nothing happens
export const H = new Actor(1.95, .18, { hl: [.52, -.18, .16], hr: [-.52, -.18, .16], fl: [.27, .04], fr: [-.27, -.04], pel: -.03 }, .42);
export const K = new Actor(1.30, .22, { hl: [.80, .66, .98], hr: [-.80, .66, .98], fl: [.66, .06], fr: [-.66, -.06] }, .80);
const GUARD = { pel: -.24, bend: .16, twist: -.32, hl: [.30, .74, .80], hr: [-.26, .54, .46], fl: [.36, .44], fr: [-.36, -.44] };
const CLAWS = { bend: .10, hl: [.78, .92, 1.0], hr: [-.78, .92, 1.0], fl: [.70, .22], fr: [-.70, -.22], jaw: .15 };
const ROAR = { bend: -.24, hd: [-.42, 0, 0], jaw: .85, hl: [1.02, .95, .80], hr: [-1.02, .95, .80], fl: [.72, .15], fr: [-.72, -.15], pel: -.06 };
const RUN = { pel: -.16, bend: .34, hl: [.36, .30, .30], hr: [-.36, .30, .30] };

export const BAYC = [3.7, -3.65], TOWER = [-3.35, 2.95], EAST = [3.4, 1.15], WEST = [-3.25, -.75];
// ---- the monster comes out of the harbour
K.key(0, { at: BAYC, y: -4.1, yaw: -PI / 4 }).key(1.7, { y: -4.1 }).key(4.3, { y: SEA, bend: .18, hd: [.2, 0, 0] }, { ease: 'out' }).key(4.75, { bend: .22, hd: [.25, 0, 0], jaw: .1 }).key(5.15, ROAR, { ease: 'back' }).key(6.25, { ...ROAR, hd: [-.5, .15, 0] }).key(6.7, { bend: .1 });
K.walk(5, .72, [.15, -1.25], { bend: .12, jaw: .12 }, { y: 0, stairs: 2, tw: .14, sway: .09, bob: .10, arm: .12 });
const bite = P(11, 1.05, .1);
K.key(10.95, { at: [-.05, -1.2], to: TOWER, bend: -.20, hd: [-.30, 0, 0], jaw: .1, hl: [.95, .80, .7], hr: [-.95, .80, .7] }).key(11.2, { to: TOWER, bend: .22, hd: [.02, 0, 0], jaw: .8, hl: [.9, .5, .6], hr: [-.9, .5, .6], fl: [.7, .25], fr: [-.7, -.25] }, { ease: 'snap' }).key(12.35, { to: TOWER, bend: .16, hd: [-.16, .05, 0], jaw: .85, hl: [.9, .5, .6], hr: [-.9, .5, .6], fl: [.7, .25], fr: [-.7, -.25] }).key(12.7, { bend: .05, jaw: .1, fl: [.7, .25], fr: [-.7, -.25] });
// ---- the hero falls out of the light
const HL = P(14.4, -1.30, .10), KB = P(14.4, 1.80, 0);
H.key(0, { at: HL, y: 14, air: 1, fl: [.12, -1.62, .05], fr: [-.12, -1.5, -.15] }).key(12.9, { y: 13, to: KB, air: 1, fl: [.12, -1.62, .05], fr: [-.12, -1.35, .1], hl: [.75, .9, 0], hr: [-.75, .9, 0], wind: 1 });
H.key(13.6, { y: 0, pel: -1.02, bend: .55, hl: [.95, .45, -.35], hr: [-.22, -.70, .62], fl: [.42, .50], fr: [-.36, -.55], hd: [.1, 0, 0] }, { ease: 'in' }).key(14.7, { pel: -.98, bend: .50, hl: [.95, .50, -.35], hr: [-.22, -.72, .62], fl: [.42, .50], fr: [-.36, -.55], hd: [-.30, 0, 0] }).key(15.5, { to: KB, ...GUARD });
K.key(13.55, { at: KB, to: HL, bend: -.05, jaw: .1 }).key(13.75, { to: HL, bend: -.22, hd: [.1, 0, 0], jaw: .35, hl: [.75, 1.15, .7], hr: [-.75, 1.15, .7], pel: -.05 }, { ease: 'snap' }).key(14.6, { bend: .08 }).key(14.95, { ...ROAR }, { ease: 'back' }).key(15.9, ROAR).key(16.35, CLAWS);
// ---- they run into each other
const C = (s, a) => P(s, a, .15), h1 = C(18, -.92), k1 = C(18, 1.08);
H.key(16.4, GUARD).walk(4, .37, h1, RUN, { tw: .5, arm: .5, bob: .12 }); K.walk(3, .5, k1, { ...CLAWS, bend: .22, jaw: .5 }, { sway: .1, bob: .12, tw: .15 }); hit(17.88, ...mid(h1, k1, 2.2), 1.0, 'clash');
const HOLD = { pel: -.34, bend: .40, hl: [.42, .82, .92], hr: [-.42, .82, .92], fl: [.34, .30], fr: [-.36, -.70] }, KHOLD = { bend: .24, hl: [.55, 1.05, .82], hr: [-.55, 1.05, .82], fl: [.66, .30], fr: [-.66, -.30], jaw: .5 };
H.key(18.0, { at: h1, to: k1, ...HOLD }, { ease: 'out' }).key(18.75, { at: C(18.4, -1.36), to: k1, ...HOLD, bend: .30 }, { slide: 1 }).key(19.4, { at: C(19, -.80), to: k1, ...HOLD, pel: -.42, bend: .48 }, { slide: 1 });
K.key(18.0, { at: k1, to: h1, ...KHOLD }, { ease: 'out' }).key(18.75, { at: C(18.4, .66), to: h1, ...KHOLD, bend: .34 }, { slide: 1 }).key(19.4, { at: C(19, 1.20), to: h1, ...KHOLD, bend: .10 }, { slide: 1 });
// knee, chop, straight, uppercut
const h2 = C(20, -.52), k2 = C(20, 1.18), k3 = C(21, 1.42), h3 = C(21, -.34), h4 = C(21.6, -.12), k4 = C(22, 2.05);
H.key(19.72, { at: h2, to: k2, pel: -.05, bend: .10, hl: [.40, .80, .80], hr: [-.40, .80, .80], fl: [.24, -.10], fr: [-.20, .62, .92], fp: [0, .5] }, { ease: 'in' }).key(20.02, { at: h2, to: k2, pel: -.10, bend: -.10, twist: -.55, hl: [.35, .70, .60], hr: [-.42, 1.62, .05], el: [0, 1], fl: [.34, .25], fr: [-.36, -.40] }).key(20.30, { at: h3, to: k2, pel: -.30, bend: .34, twist: .50, hl: [.40, .50, .20], hr: [.02, 1.02, 1.18], el: [0, 1], fl: [.36, .40], fr: [-.36, -.50] }, { ease: 'in' });
H.key(20.55, { at: h3, to: k3, ...GUARD, twist: .45, hl: [.36, .50, .05] }).key(20.78, { at: h3, to: k3, pel: -.34, bend: .24, twist: -.60, hl: [.06, .50, 1.36], hr: [-.34, .62, .30], fl: [.36, .50], fr: [-.36, -.55] }, { ease: 'in' }).key(21.10, { at: h4, to: k3, pel: -.72, bend: .30, twist: -.60, hl: [.34, .72, .50], hr: [-.44, -.28, .20], fl: [.38, .45], fr: [-.38, -.40] }).key(21.42, { at: h4, to: k3, pel: .02, bend: -.18, twist: .55, hl: [.44, .30, -.1], hr: [-.06, 1.72, .78], fl: [.34, .25], fr: [-.30, -.35], fp: [.2, .4] }, { ease: 'in' }).key(21.85, { at: h4, pel: -.02, bend: -.16, twist: .50, hl: [.44, .30, -.1], hr: [-.08, 1.80, .62], fl: [.34, .25], fr: [-.30, -.35] }, { ease: 'out' }).key(22.35, { at: h4, to: k4, ...GUARD });
K.key(19.70, { at: k2, to: h2, ...KHOLD, bend: .1 }).key(19.86, { at: k2, bend: .42, hd: [.3, 0, 0], jaw: .7, pel: .05, hl: [.7, .4, .9], hr: [-.7, .4, .9] }, { ease: 'snap' }).key(20.28, { at: k2, bend: .20, jaw: .4 }).key(20.42, { at: k2, bend: .50, hd: [.55, 0, .25], jaw: .3, pel: -.12 }, { ease: 'snap' }).key(20.76, { at: k3, to: h3, bend: .1, jaw: .3 }).key(20.9, { at: k3, bend: .44, hd: [-.1, 0, 0], jaw: .8, pel: -.05, hl: [.9, .3, .7], hr: [-.9, .3, .7] }, { ease: 'snap' }).key(21.40, { at: k3, bend: .28, jaw: .3 }).key(21.58, { at: k3, bend: -.42, hd: [-.75, 0, 0], jaw: .1, pel: .06, hl: [1.0, 1.2, .3], hr: [-1.0, 1.2, .3] }, { ease: 'snap' }).key(22.15, { at: k4, bend: -.10, hd: [.1, 0, .2], jaw: .3 });
{ const m = (h, k, y) => mid(h, k, y, .60); hit(19.74, ...m(h2, k2, 1.75), .7); hit(20.31, ...m(h3, k2, 3.2), .85); hit(20.79, ...m(h3, k3, 2.0), .8); hit(21.43, ...m(h4, k3, 2.95), 1.2, 'big'); }
// the tail comes round
const kS = C(23, 1.45), h5 = [EAST[0] - .35, EAST[1] - .05];
K.key(22.5, { at: k4, to: h4, bend: .22, twist: .3, pel: -.10, hd: [0, -.2, 0] }).key(23.35, { at: kS, to: h4, bend: .20, pel: -.12, tp: .20, jaw: .4, hl: [1.0, .8, .5], hr: [-1.0, .8, .5] }, { spin: 1, ease: 'io' }).key(23.9, { at: kS, to: h5, ...CLAWS });
hit(23.02, h4[0], 1.5, h4[1], 1.25, 'big'); hit(23.72, EAST[0], .6, EAST[1], 1.5, 'fall');
H.key(22.98, { at: h4, to: k4, ...GUARD, pel: -.28 }).key(23.12, { at: C(23.1, -.6), to: k4, y: .35, air: 1, bend: .5, rx: -.15, hl: [.5, .6, 1.0], hr: [-.5, .6, 1.0], fl: [.25, -1.1, .85], fr: [-.25, -1.1, .85] }, { ease: 'snap' }).key(23.72, { at: h5, to: kS, y: -1.05, rx: -.95, bend: .35, air: 1, hl: [.95, .55, .1], hr: [-.95, .5, .1], fl: [.35, -.85, 1.05], fr: [-.30, -.55, 1.15], hd: [.4, 0, 0] }, { arc: .75, ease: 'lin' });
H.key(24.6, { at: h5, y: -1.08, rx: -.90, bend: .30, air: 1, hl: [.85, -.05, -.25], hr: [-.55, .75, .35], fl: [.35, -.80, 1.0], fr: [-.30, -.60, 1.05], hd: [.3, .2, 0] }).key(25.25, { at: add(h5, [-.35, -.05]), to: kS, y: 0, pel: -.92, bend: .32, hl: [.30, .45, .60], hr: [-.40, -.1, .45], fl: [.36, .50], fr: [-.34, -.55] }, { quiet: 1 });
const h6 = add(h5, [-.35, -.05]), SH = { pel: -.62, bend: .24, twist: .30, hr: [-.04, .82, 1.12], hl: [.12, .55, .72], fl: [.36, .42], fr: [-.36, -.62] }; H.key(25.55, { at: h6, to: kS, ...SH }, { ease: 'snap' }).key(26.05, { at: h6, ...SH, bend: .34, pel: -.68 }).key(26.62, { at: h6, ...SH });
for (const t of [24.55, 25.35, 26.0]) K.key(t - .22, { at: kS, to: h6, ...CLAWS, bend: -.16, hd: [-.25, 0, 0], jaw: .15 }).key(t, { at: kS, to: h6, ...CLAWS, bend: .26, hd: [.05, 0, 0], jaw: .85 }, { ease: 'snap' });
K.key(26.6, { at: kS, to: h6, ...CLAWS }).key(27.5, { at: kS, to: h6, ...CLAWS, bend: -.05, hd: [-.35, 0, 0], jaw: .3 });
export const BALLS = [[24.55, 25.0, 0], [25.35, 25.72, 1], [26.0, 26.36, 1]];
// the flying kick
const kW = [WEST[0] + .55, WEST[1] + .15], h7 = add(kS, scale(sub(h6, kS), .32)), h8 = add(kS, scale(sub(h6, kS), .55));
H.key(27.0, { at: h6, to: kS, pel: -1.0, bend: .5, hl: [.5, -.2, -.5], hr: [-.5, -.2, -.5], fl: [.34, .30], fr: [-.34, -.35] }).key(27.88, { at: h7, to: kS, y: .75, rx: -.42, air: 1, bend: .25, twist: .4, hl: [.55, .55, -.35], hr: [-.45, .30, .45], fl: [.22, -.55, .45], fr: [-.08, -.62, 1.52], fp: [.6, -.3] }, { ease: 'lin', arc: 1.25 }).key(28.35, { at: h8, to: kS, y: 0, pel: -.70, bend: .4, hl: [.8, .5, .1], hr: [-.6, .1, .4], fl: [.40, .45], fr: [-.38, -.5] }, { arc: .45, ease: 'lin' }).key(28.9, { at: h8, to: kW, ...GUARD });
hit(27.88, kS[0], 2.35, kS[1], 1.35, 'big'); hit(28.42, kW[0], .3, kW[1], 1.4, 'fall');
K.key(27.88, { at: kS, to: h6, ...CLAWS, bend: 0 }).key(28.05, { at: add(kS, [-.25, 0]), y: .15, air: 1, bend: .5, hd: [.3, 0, 0], jaw: .8, hl: [.7, .7, 1.2], hr: [-.7, .7, 1.2], fl: [.62, -.95, .55], fr: [-.62, -.95, .55] }, { ease: 'snap' }).key(28.42, { at: kW, to: h8, y: 0, pel: -.66, rx: -.45, air: 1, bend: .2, jaw: .3, hl: [1.0, .9, .3], hr: [-1.0, .9, .3], fl: [.70, -.38, 1.02], fr: [-.70, -.38, 1.02], fp: [-.5, -.5] }, { arc: .35, ease: 'lin' }).key(29.0, { at: kW, y: 0, pel: -.66, rx: -.35, air: 1, bend: .3, hd: [.1, 0, .3], hl: [.9, .1, .3], hr: [-.9, .1, .3], fl: [.70, -.40, 1.02], fr: [-.70, -.40, 1.02], fp: [-.5, -.5] }, { ease: 'out' });
// up on its feet, back turned: a mistake. Three times round by the tail, and out to sea
const hub = [-.55, -.05], away = add(hub, [-2.35, -.45]); K.key(29.75, { at: away, to: add(away, [-2, -.4]), bend: .25, hd: [0, .5, 0], fl: [.66, .2], fr: [-.66, -.2] }).key(30.0, { at: away, bend: .2, hd: [0, .9, 0], jaw: .5 });
H.key(29.45, { at: add(hub, [.3, .1]), to: away, ...GUARD }).key(29.85, { at: hub, to: away, pel: -.42, bend: .36, hl: [.16, .22, .92], hr: [-.16, .22, .92], fl: [.40, .30], fr: [-.40, -.25] });
export const SPIN = { t0: 30.05, t1: 32.15, a0: Math.atan2(away[0] - hub[0], away[1] - hub[1]), turn: 0, hub }; { const end = Math.atan2(BAYC[0] - hub[0], BAYC[1] - hub[1]) - .75; let d = end - SPIN.a0; while (d < PI * 2.6) d += PI * 2; SPIN.turn = d; }
const spinA = (s) => { const u = clamp((s - SPIN.t0) / (SPIN.t1 - SPIN.t0)); return SPIN.a0 + SPIN.turn * (u ** 1.75); }, KSEA = [3.35, -3.3];
{ const a = spinA(SPIN.t1), R = 2.75, o = [hub[0] + Math.sin(a) * R, hub[1] + Math.cos(a) * R]; K.key(SPIN.t1, { at: o, yaw: a, y: 1.0, rx: 1.15, air: 1, fl: [.7, -.95, .2], fr: [-.7, -.95, .2], hl: [1.0, 1.1, .5], hr: [-1.0, 1.1, .5], jaw: .9 });
  K.key(33.1, { at: KSEA, yaw: a + .5, y: -1.7, rx: 2.0, air: 1, fl: [.7, -.9, .1], fr: [-.7, -.9, .1], hl: [1.1, 1.2, .3], hr: [-1.1, 1.2, .3], jaw: .9 }, { arc: 1.5, ease: 'lin' }).key(33.7, { at: KSEA, y: -4.0, rx: .5, air: 1, fl: [.7, -.9, .1], fr: [-.7, -.9, .1] }, { ease: 'out' });
  H.key(SPIN.t1, { at: hub, yaw: a, pel: -.30, bend: -.22, hl: [.18, .60, 1.05], hr: [-.18, .60, 1.05], fl: [.45, .1], fr: [-.45, -.1] }, { slide: 1 }); }
hit(33.1, KSEA[0], 0, KSEA[1], 1.6, 'splash');
const HB = [-1.45, 1.35]; H.key(32.5, { at: hub, to: KSEA, pel: -.2, bend: .30, hl: [.5, .2, .9], hr: [-.4, .5, 1.0], fl: [.40, .35], fr: [-.38, -.35] }).key(33.3, { at: add(hub, [-.35, .5]), to: KSEA, ...GUARD }).key(33.9, { at: HB, to: KSEA, ...GUARD }).key(34.4, { at: HB, to: KSEA, ...GUARD });
// ---- light against fire
K.key(34.2, { at: KSEA, to: HB, y: -3.4 }, { ease: 'lin' }).key(34.75, { y: SEA, to: HB, ...ROAR }, { ease: 'out' }).key(35.5, { ...ROAR, bend: -.32, pel: .05 }).key(35.85, { bend: .28, hd: [.0, 0, 0], jaw: .9, hl: [1.0, .45, .5], hr: [-1.0, .45, .5], fl: [.72, .35], fr: [-.72, -.3] }, { ease: 'snap' }).key(37.6, { bend: .34, hd: [-.03, 0, 0], jaw: .95, hl: [1.0, .5, .5], hr: [-1.0, .5, .5], fl: [.72, .35], fr: [-.72, -.3] }).key(39.1, { bend: .05, hd: [-.12, 0, 0], jaw: .9, hl: [.9, .9, .8], hr: [-.9, .9, .8], fl: [.72, .35], fr: [-.72, -.3] }, { ease: 'in' });
const FIRE = { pel: -.46, bend: .16, twist: .22, hr: [-.03, .80, 1.22], hl: [.10, .72, .86], el: [.2, .3], fl: [.40, .46], fr: [-.42, -.70] };
H.key(34.95, { at: HB, to: KSEA, pel: -.05, bend: -.22, hl: [.34, 1.95, .12], hr: [-.34, 1.95, .12], hd: [-.2, 0, 0], fl: [.38, .15], fr: [-.38, -.15], el: [.6, .6] }).key(35.5, { at: HB, pel: -.40, bend: .05, twist: -.45, hl: [.26, .60, .45], hr: [-.40, .52, .18], fl: [.40, .40], fr: [-.42, -.60] }).key(35.82, { at: HB, to: KSEA, ...FIRE }, { ease: 'snap' }).key(37.3, { at: add(HB, [-.28, .25]), to: KSEA, ...FIRE, pel: -.58, bend: .02 }, { slide: 1 }).key(37.9, { at: add(HB, [-.28, .25]), ...FIRE, pel: -.60, bend: .10 }, { slide: 1 }).key(38.5, { at: add(HB, [.30, -.27]), to: KSEA, ...FIRE, pel: -.44, bend: .36, fl: [.40, .62] }).key(39.4, { at: add(HB, [.30, -.27]), ...FIRE, pel: -.42, bend: .38, fl: [.40, .62] }).key(40.3, { pel: -.12, hl: [.5, -.05, .25], hr: [-.42, .10, .55], fl: [.32, .3], fr: [-.32, -.3] }).key(41.2, {});
export const push = (s) => { let m = lerp(.56, .27, smooth(36.2, 37.4, s)); m = lerp(m, 1.02, smooth(37.95, 39.1, s)); return m + Math.sin(s * 9) * .012 + Math.sin(s * 17) * .008; }; // where the two lights meet, 0 at the hero, 1 at the monster
hit(39.1, KSEA[0], 1.6, KSEA[1], 2.2, 'boom');
// ---- the smoke clears
const KSIT = [3.3, -3.25], SITW = { pel: -.72, air: 1, rx: -.12, bend: .16, fl: [.72, -.40, .95], fr: [-.72, -.40, .95], fp: [-.5, -.5], hl: [.75, .05, .60], hr: [-.75, .05, .60] };
K.key(39.35, { bend: -.35, hd: [-.4, 0, 0], jaw: 1, hl: [1.1, 1.4, .2], hr: [-1.1, 1.4, .2] }, { ease: 'snap' }).key(40.4, { at: KSIT, to: [0, 0], y: SEA, ...SITW, hd: [.4, 0, .2] }, { ease: 'in' });
for (let i = 0; i < 6; i++) K.key(41.3 + i * .85, { at: KSIT, ...SITW, side: i % 2 ? .10 : -.10, hd: [.12, i % 2 ? -.15 : .15, i % 2 ? .26 : -.26], jaw: .22 });
const Q = [1.78, -1.74]; H.key(42.2, {}).walk(6, .47, Q, { hl: [.50, -.10, .10], hr: [-.50, -.10, .10] }, { arm: .34, tw: .20, bob: .05 }).key(45.3, { at: Q, to: KSIT }).key(45.75, { hd: [.18, .0, .18] }).key(46.35, { pel: -.34, bend: .48, hr: [-.18, .10, 1.12], hl: [.42, -.12, .18], fl: [.34, .42], fr: [-.34, -.40], hd: [.05, 0, 0] });
K.key(46.4, { at: KSIT, ...SITW, hd: [-.32, 0, 0], jaw: .05 }).key(46.95, { at: KSIT, to: Q, ...SITW, bend: .30, hd: [-.30, 0, 0], hl: [.12, .92, 1.38], jaw: .1 });
H.key(47.0, { pel: -.36, bend: .50, hr: [-.18, .10, 1.14], hl: [.42, -.12, .18], fl: [.34, .42], fr: [-.34, -.40] });
const KQ = [2.15, -2.35], HQ = [.75, -1.0]; H.key(47.75, { at: HQ, to: KQ, pel: -.40, bend: -.12, hr: [-.14, .60, .92], hl: [.44, .10, .30], fl: [.36, .40], fr: [-.36, -.50] }).key(48.4, { at: HQ, to: KQ });
K.key(47.75, { at: KQ, to: HQ, y: 0, bend: .42, hl: [.30, .88, 1.25], fl: [.66, .25], fr: [-.66, -.25] }, { arc: .25 }).key(48.3, { at: KQ, to: HQ }).key(48.45, { bend: .1, twist: .4, hd: [0, .4, .2] }).key(48.6, { bend: .1, twist: -.4, hd: [0, -.4, -.2] }).key(48.75, { bend: .1, twist: .4, hd: [0, .4, .2] }).key(48.9, { bend: .1, twist: -.4, hd: [0, -.4, -.2] }).key(49.2, {});
// ---- they walk to the edge of the world and sit down
export const HE = [-1.08, -4.92], KE = [1.24, -4.84], OUT = 12;
H.key(48.9, { at: HQ, hd: [.25, 0, 0] }).key(49.3, { at: HQ, hd: [-.05, 0, 0] }).walk(6, .55, [HE[0], HE[1] + .1], { hl: [.50, -.10, .10], hr: [-.50, -.10, .10] }, { arm: .30, tw: .18, bob: .05 }).key(53.05, { at: [HE[0], HE[1] + .1], to: [HE[0], -OUT] });
K.walk(5, .66, [KE[0], KE[1] + .15], { bend: .08 }, { tw: .12, sway: .09, bob: .08, arm: .12 }).key(53.1, { at: [KE[0], KE[1] + .15], to: [KE[0], -OUT] });
const HS = { at: HE, to: [HE[0], -OUT], pel: -1.73, air: 1, bend: .06, fl: [.20, -.98, .92], fr: [-.20, -1.02, .88], hl: [.66, -.06, -.42], hr: [-.66, -.06, -.42], wind: 1 }, KST = { at: KE, to: [KE[0], -OUT], pel: -.70, air: 1, bend: .10, fl: [.52, -.62, .98], fr: [-.52, -.66, .95], fp: [.4, .4], hl: [.66, .10, .85], hr: [-.66, .10, .85] };
H.key(54.0, HS).key(54.5, { ...HS, hl: [.62, 1.42, .30], hd: [.0, .3, 0] }).key(54.75, { ...HS, hl: [.66, 1.50, .20], hd: [0, .3, 0] }, { ease: 'snap' }).key(55.4, HS); // a snap of the fingers for the city behind them
// an ice on two sticks, held up between them; both pull
const HOLDOUT = { ...KST, hl: [.92, 1.30, .50], hd: [-.05, .80, 0], twist: .14 }, TAKE = { ...HS, hr: [-1.16, 1.60, .42], hd: [-.12, -.75, 0] };
K.key(54.1, KST).key(54.9, { ...KST, hl: [.55, .60, .95], hd: [.12, .1, 0] }).key(55.6, HOLDOUT).key(56.55, HOLDOUT).key(56.72, { ...HOLDOUT, hl: [.74, 1.26, .70], side: -.05 }, { ease: 'snap' }).key(57.1, { ...KST, hl: [.80, 1.10, .85], hd: [0, .6, 0] });
H.key(55.5, HS).key(56.1, TAKE).key(56.55, TAKE).key(56.72, { ...TAKE, hr: [-.80, 1.34, .30], side: .05 }, { ease: 'snap' }).key(57.2, { ...HS, hr: [-.66, 1.02, .34], hd: [0, -.5, 0] });
for (let i = 0; i < 3; i++) { H.key(57.7 + i * 1.5, { ...HS, hr: [-.36, 1.26, .40], hd: [.04, -.55, 0] }).key(58.4 + i * 1.5, { ...HS, hr: [-.66, 1.02, .34], hd: [-.08, i === 1 ? -.85 : -.30, 0] }); K.key(57.5 + i * 1.5, { ...KST, hl: [.74, 1.32, 1.0], hd: [-.02, .78, 0], jaw: .42 }).key(58.2 + i * 1.5, { ...KST, hl: [.90, 1.05, .82], hd: [-.08, i === 1 ? 1.0 : .55, 0], jaw: .05 }); }
K.key(62.2, KST); H.key(62.3, HS);
// ---- same time tomorrow
const HU = [HE[0] - .25, HE[1] + .55], KU = [KE[0], KE[1] + .6]; H.key(63.1, { at: HU, to: KU, air: 0 }, { quiet: 1 }).key(63.5, { at: HU, to: KU, bend: .1, twist: .45, hr: [-.10, .62, .94], hl: [.45, .1, .1], fl: [.3, .1], fr: [-.3, -.1] }); K.key(63.1, { at: KU, to: HU, air: 0 }, { quiet: 1 }).key(63.5, { at: KU, to: HU, bend: .1, hl: [.22, 1.22, 1.02], jaw: .2 });
hit(63.5, ...mid(HU, KU, 2.45, .5), .25, 'tap');
H.key(63.9, { at: HU, to: KU }).key(64.3, { at: HU, to: KU, pel: -.75, bend: .4, hl: [.5, -.2, -.3], hr: [-.4, .2, .5], fl: [.3, .1], fr: [-.3, -.1] }).key(65.6, { at: HU, to: KU, y: 13, air: 1, hr: [-.12, 1.9, .1], hl: [.45, .1, .1], fl: [.12, -1.62, 0], fr: [-.12, -1.5, -.12], hd: [-.5, 0, 0], wind: 1 }, { ease: 'in' }).key(T, { y: 14, air: 1, fl: [.12, -1.62, 0], fr: [-.12, -1.5, -.12] });
K.key(64.0, { at: KU, to: BAYC, bend: .1, hr: [-.9, 1.5, .5] }).key(64.35, { at: KU, to: BAYC, pel: -.35, bend: .35 }).key(65.15, { at: BAYC, y: -1.8, air: 1, fl: [.6, -.95, .3], fr: [-.6, -.95, .3], hl: [1.0, 1.3, .3], hr: [-1.0, 1.3, .3], jaw: .5 }, { arc: 1.3, ease: 'lin' }).key(65.7, { y: -4.1, yaw: -PI / 4 }).key(T, { y: -4.1, yaw: -PI / 4 });
hit(65.02, BAYC[0], 0, BAYC[1], 1.1, 'splash');
hits.sort((a, b) => a.t - b.t);

function mid(a, b, y, u = .5) { return [lerp(a[0], b[0], u), y, lerp(a[1], b[1], u)]; } function sub(a, b) { return [a[0] - b[0], a[1] - b[1]]; } function scale(a, k) { return [a[0] * k, a[1] * k]; }

// ------------------------------------------------------------------ poses with everything that is not in the keys
export function heroAt(s) {
  const p = H.at(s), { t0, t1, hub: h } = SPIN; if (s > t0 && s < t1) { p.yaw = spinA(s); const w = Math.sin(clamp((s - t0) / .3) * PI / 2); p.bend = lerp(.36, -.22, w); p.pel = -.36; p.hl = [.18, .52, 1.02]; p.hr = [-.18, .52, 1.02]; const k = p.yaw * 1.5; p.wl = V(Math.sin(p.yaw + 1.57) * .42, 0, Math.cos(p.yaw + 1.57) * .42).add(V(h[0], .18 + Math.max(0, Math.sin(k)) * .14, h[1])); p.wr = V(Math.sin(p.yaw - 1.57) * .42, 0, Math.cos(p.yaw - 1.57) * .42).add(V(h[0], .18 + Math.max(0, -Math.sin(k)) * .14, h[1])); }
  const b = Math.sin(s * 2.4) * .012; p.pel += p.air ? 0 : b; p.hl[1] += b * 2; p.hr[1] += b * 2; if (s > 35.8 && s < 39.3) { p.twist += (noise(s * 30, 1) - .5) * .05; p.pel += (noise(s * 26, 5) - .5) * .03; } return p;
}
export function kaijuAt(s) {
  const p = K.at(s), { t0, t1, hub: h } = SPIN; p.grab = 0;
  if (s > t0 - .35 && s < t1 + .02) { const u = clamp((s - t0) / .55), a = s < t0 ? SPIN.a0 : spinA(s), e = u * u * (3 - 2 * u); p.grab = clamp((s - t0 + .35) / .3); if (s >= t0) { const R = lerp(2.39, 2.75, e); p.x = h[0] + Math.sin(a) * R; p.z = h[1] + Math.cos(a) * R; p.yaw = a; p.rx = e * 1.15; p.y = e * 1.0; p.air = e; const o = V(p.x, p.y + 1.3 + p.pel, p.z), q = quat(p), k = Math.sin(s * 22) * .12; p.wl = p.wl.clone().lerp(V(.72, -.95, .2 + k).applyQuaternion(q).add(o), e); p.wr = p.wr.clone().lerp(V(-.72, -.95, .2 - k).applyQuaternion(q).add(o), e); p.hl = [1.0, 1.1, .5 + k]; p.hr = [-1.0, 1.1, .5 - k]; p.jaw = .9; } }
  const b = Math.sin(s * 1.9) * .015; p.pel += p.air ? 0 : b; p.hl[1] += b * 2 + Math.sin(s * 3.1) * .015; p.hr[1] += b * 2 + Math.cos(s * 2.7) * .015; if (roar(s) > .1) { const q = roar(s) * .03; p.hd = [p.hd[0] + (noise(s * 28, 2) - .5) * q * 3, p.hd[1] + (noise(s * 25, 9) - .5) * q * 3, p.hd[2]]; p.jaw += (noise(s * 30, 4) - .5) * q * 4; } return p;
}
export const roar = (s) => Math.max(...[[5.1, 6.35], [14.85, 15.95], [34.65, 35.4]].map(([a, b]) => smooth(a, a + .15, s) * smooth(b, b - .2, s)));
export const breath = (s) => (s > 11.2 && s < 12.4 ? smooth(11.2, 11.35, s) * smooth(12.4, 12.25, s) : 0), beams = (s) => (s > 35.84 && s < 39.3 ? smooth(35.84, 36.0, s) * smooth(39.3, 39.15, s) : 0);
export const charge = (s) => Math.max(smooth(10.3, 11.1, s) * smooth(12.6, 12.2, s), .75 * smooth(24.1, 24.5, s) * smooth(26.5, 26.0, s), smooth(34.5, 35.7, s) * smooth(39.3, 38.6, s));
export const dim = (s) => Math.max(smooth(34.3, 35.4, s) * smooth(41.6, 39.8, s), .55 * smooth(12.5, 12.95, s) * smooth(14.4, 13.7, s), .3 * smooth(10.5, 11.1, s) * smooth(12.8, 12.3, s));
export const heroHere = (s) => s > 12.88 && s < 65.7, kaijuHere = (s) => s > 1.75 && s < 65.68 && !(s > 33.72 && s < 34.18);

// how the ground jumps at x, z because of everything that fell on it lately
const near = (s, w) => { let lo = 0, hi = hits.length; while (lo < hi) { const m = (lo + hi) >> 1; if (hits[m].t < s - w) lo = m + 1; else hi = m; } return lo; };
export function hop(x, z, s, w = 1.3) { let y = 0; for (let i = near(s, w); i < hits.length && hits[i].t <= s; i++) { const h = hits[i], d = Math.hypot(x - h.x, z - h.z), t = s - h.t - d * .045; if (t > 0) y += h.p * Math.exp(-t * 4.6 - d * .12) * Math.abs(Math.sin(t * 13)) * .22; } return Math.min(y, .5); }
export function shake(s) { let a = 0; for (let i = near(s, 1); i < hits.length && hits[i].t <= s; i++) { const h = hits[i], t = s - h.t; a += Math.max(0, h.p - .35) * Math.exp(-t * 6); } a += roar(s) * .35 + beams(s) * .35 + breath(s) * .3; return a; }
// the clock slows down for the blows that matter
export const rate = (s) => { for (const [a, b, r] of [[19.74, 19.77, .3], [20.31, 20.35, .25], [20.79, 20.82, .3], [21.43, 21.50, .16], [23.02, 23.08, .18], [27.88, 27.96, .14], [33.1, 33.14, .4], [38.9, 39.12, .5]]) if (s >= a && s < b) return r; return 1; };
// where the camera looks: second, x, y, z, closeness, pitch
const CAM = [[0, 0, .5, 0, 1.0, .42], [2.6, 1.3, .5, -1.2, 1.12, .40], [5.6, 1.5, .9, -1.5, 1.36, .34], [8.6, .7, 1.0, -.9, 1.26, .36], [11.4, -1.1, 1.3, .4, 1.10, .36], [13.6, .2, 1.25, .2, 1.22, .40], [16.4, .1, 1.45, .1, 1.40, .29], [18.4, 0, 1.6, 0, 1.72, .27], [21.6, -.1, 1.7, 0, 1.76, .25], [23.6, .9, 1.3, .3, 1.36, .29], [26.4, .9, 1.35, .3, 1.40, .28], [28.4, -.9, 1.3, -.1, 1.45, .29], [31.0, -.2, 1.1, -.2, 1.06, .36], [33.2, 1.1, .8, -1.1, 1.12, .33], [36.0, .95, 1.35, -.95, 1.42, .26], [38.6, 1.05, 1.45, -1.05, 1.50, .25], [40.3, 1.4, 1.5, -1.4, 1.12, .28], [43.5, 1.7, .9, -1.8, 1.50, .30], [47.0, 2.0, 1.1, -2.0, 1.72, .27], [50.2, .8, 1.0, -2.6, 1.36, .27], [54.0, .1, .75, -3.4, 1.38, .23], [57.6, .1, .42, -4.2, 1.52, .18], [61.5, .1, .42, -4.2, 1.52, .18], [63.6, .1, .8, -3.2, 1.38, .24], [65.4, .4, .8, -1.2, 1.05, .37], [T, 0, .5, 0, 1.0, .42]];
export function camAt(s) { let i = 0; while (i < CAM.length - 2 && CAM[i + 1][0] <= s) i++; const g = (k) => CAM[clamp(k, 0, CAM.length - 1)], a = g(i), b = g(i + 1), h = b[0] - a[0], u = clamp((s - a[0]) / h), m = (k, c) => { const p = g(k - 1), n = g(k + 1); return n[0] === p[0] ? 0 : (n[c] - p[c]) / (n[0] - p[0]) * h * .7; }; return a.map((v, c) => { const d = b[c] - v, m0 = i === 0 ? 0 : m(i, c), m1 = i + 2 > CAM.length - 1 ? 0 : m(i + 1, c), u2 = u * u, u3 = u2 * u; return v + d * (3 * u2 - 2 * u3) + m0 * (u3 - 2 * u2 + u) + m1 * (u3 - u2); }); }
export const sunAt = (s) => { const k = smooth(48, 55, s) * smooth(66.4, 62.5, s); return [lerp(-3.7, .1, k), lerp(1.5, 1.05, k), lerp(1.55, 2.35, k)]; };
