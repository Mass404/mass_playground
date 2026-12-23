// Puts the evening on the block: moves the giants, and tells the city, the smoke and the rooms below what time it is.
import * as THREE from '../vendor/three.module.js';
import { U } from './engine.js';
import { clamp, smooth, noise } from './build.js';
import { makeHero, makeKaiju } from './giants.js';
import * as story from './story.js';
import { createCity, FALLS } from './city.js';
import { createUnder } from './under.js';
import { createFx } from './fx.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), { H, K, SEA, T } = story;
const inBay = (x, z) => x > 1.8 && z < -1.8;

export function createGiants(scene) {
  const hero = makeHero(), kaiju = makeKaiju(); scene.add(hero.mesh, kaiju.mesh); kaiju.mesh.material.uniforms.uClip.value = -1.7;
  const tail = (s, p) => { const hands = p.grab ? hero.rig.spot(7, [1.97, 3.03, 0]).add(hero.rig.spot(10, [-1.97, 3.03, 0])).multiplyScalar(.5) : null; const r = [.60, .47, .37, .29, .225, .175, .135, .11];
    return (i, c, q) => { const lag = K.at(Math.max(0, s - .055 * (i + 1))).yaw, b = kaiju.rig.j.chain, d = V(0, b[i + 1][1] - b[i][1], b[i + 1][2] - b[i][2]).normalize(), w = Math.sin(s * 1.7 - i * .55) * .11 * (i / 6 + .3) + p.tc * i * .08; d.y += p.tp * .5; d.applyAxisAngle(UP, (p.grab ? p.yaw : lag) + w); if (p.y < -.3) d.lerp(V(0, -1, 0), clamp(-p.y) * .85); if (p.air) d.lerp(V(0, -.75, -.7).applyQuaternion(q), p.air * (p.rx > .3 ? .5 : .0)); 
      const n = kaiju.rig.links[i], g = (inBay(c.x + d.x * n, c.z + d.z * n) ? SEA : c.z + d.z * n < -5.7 ? -3 : 0) + r[i + 1 > 7 ? 7 : i + 1] * .8; if (c.y + d.y * n < g && p.y > -.3 && !p.grab) d.y = Math.min(.8, (g - c.y) / n); if (hands) d.lerp(hands.clone().sub(c).normalize(), p.grab); return d; }; };
  const scarf = (s, p) => { const now = H.at(s), w = .5 + p.wind * .7; return (i) => { const o = H.at(Math.max(0, s - .06 * (i + 1))), yaw = o.yaw, d = V(0, -.75 + i * .07 - (p.air && p.rx < -.5 ? .3 : 0), -.62).applyAxisAngle(UP, yaw); d.x += (o.x - now.x) * 2.2 + .62 * w; d.z += (o.z - now.z) * 2.2 + .30 * w; d.y += (o.y - now.y) * 1.8 + .25 * w; const t = s * 4.2 - i * .85; d.x += Math.sin(t) * .20 * (.4 + i * .12); d.y += Math.sin(t * 1.3 + 1) * .24 * (.4 + i * .12); d.z += Math.cos(t * .9) * .20 * (.4 + i * .12); return d; }; };
  return {
    hero, kaiju,
    update(s) {
      const h = story.heroAt(s), k = story.kaijuAt(s); hero.rig.solve(h, scarf(s, h)); kaiju.rig.solve(k, tail(s, k)); hero.mesh.visible = story.heroHere(s); kaiju.mesh.visible = story.kaijuHere(s); this.h = h; this.k = k;
      this.mouth = kaiju.rig.spot(3, [0, 3.0, 1.42]); this.palm = hero.rig.spot(10, [-2.14, 3.03, 0]); this.heart = hero.rig.spot(2, [0, 2.8, .4]); this.belly = kaiju.rig.spot(1, [0, 1.8, .7]); this.spines = kaiju.rig.spot(2, [0, 2.5, -.9]); this.horn = kaiju.rig.spot(3, [0, 3.62, .5]); this.fist = hero.rig.spot(7, [2.0, 3.03, 0]);
      U.uCharge.value = story.charge(s); U.uHeart.value = 1 + .8 * smooth(34.2, 35.5, s) * smooth(39.6, 39, s);
    },
  };
}

export function createWorld(stage) {
  const G = createGiants(stage.scene), city = createCity(stage), under = createUnder(stage, G.kaiju), fx = createFx(stage, G, city, under), { lp, lc } = stage, L = stage.light.uniforms;
  // lights: 0..7 rooms, 8..13 streets, 14..23 whatever is burning just now
  const STREET = [[[0, .8, 0], [1, .70, .38], 1.5, 2.6], [[-3.0, .7, -4.6], [1, .70, .36], 1.6, 2.4], [[.4, .7, -4.7], [1, .70, .36], 1.6, 2.4], [[0, .7, 2.6], [1, .68, .36], 1.6, 2.4], [[4.1, .95, 4.1], [1, .62, .30], 1.5, 1.9], [[3.4, .5, .2], [1, .66, .34], 1.6, 2.2]];
  const set = (i, p, c, power, reach) => { lp[i].set(p.x ?? p[0], p.y ?? p[1], p.z ?? p[2], reach); lc[i].set(c[0], c[1], c[2]).multiplyScalar(power); }, off = (i) => { lp[i].set(0, -99, 0, .01); lc[i].set(0, 0, 0); };
  const FALLEN = FALLS.map((f) => f), blow = story.hits.filter((h) => h.kind !== 'step' && h.kind !== 'splash'), CY = [.42, .82, 1], OR = [1, .46, .16], hold = { x: 0, y: 0, z: 0 };
  return {
    G, city, under, fx, s: 0,
    update(s) {
      this.s = s; G.update(s); city.update(s, G); under.update(s); fx.update(s); const { h, k } = G, dark = story.dim(s), boom = Math.exp(-Math.max(0, s - 39.1) * 1.6) * (s >= 39.1 ? 1 : 0);
      // the power goes when the big one lands, and comes back with the houses
      const cut = smooth(39.1, 39.2, s) * (1 - smooth(55.4, 57.6, s)), fl = s > 28.35 && s < 29.2 ? noise(s * 34, 2) : 1; U.uLights.value = (1 - .86 * cut) * fl * (s > 55.4 && s < 57.6 ? .75 + .25 * Math.sign(Math.sin(s * 23)) : 1);
      L.uDim.value = dark; L.uSun.value.set(...story.sunAt(s));
      const bay = k.x > 1.7 && k.z < -1.7 && story.kaijuHere(s), sit = smooth(1.75, 2.6, s); U.uWade.value.set(bay ? k.x : story.BAYC[0], bay ? k.z : story.BAYC[1], .95, Math.max(bay ? (s < 5 ? sit : 1) : 0, smooth(1.0, 1.8, s) * smooth(6, 5, s), smooth(65.0, 65.1, s) * smooth(T, T - .6, s)));
      { const R = U.uR.value, x = (p) => (p.x * R.x + p.z * R.z) / 11; U.uTV.value.set(story.heroHere(s) ? x(h) : 9, story.kaijuHere(s) ? x(k) : 9, story.beams(s), boom > .35 ? 1 : 0); }
      under.lamps.forEach((l, i) => set(i, l.p, l.c, l.power * l.k, l.reach)); STREET.forEach(([p, c, w, d], i) => set(8 + i, p, c, w * U.uLights.value * (1 + dark * .6), d));
      // hero: the sun on the chest, or the light he throws; monster: throat and spines
      if (story.heroHere(s)) set(14, G.heart, s > 34.2 && s < 39.6 ? CY : [1, .72, .36], .5 + 2.6 * smooth(34.4, 35.6, s) * smooth(39.8, 39.2, s), 2.6); else off(14);
      const br = Math.max(story.breath(s), story.beams(s)), ch = story.charge(s); if (br > .02) set(15, G.mouth, OR, 4.2 * br, 3.6); else off(15); if (ch > .03) set(16, G.spines, [1, .34, .42], 2.9 * ch * (.85 + .15 * Math.sin(s * 24)), 3.4); else off(16);
      if (fx.meet) { const q = noise(s * 25, 3); set(17, fx.meet, [1, .86, .80], (5.2 + q * 2.4) * story.beams(s), 6.8); set(18, G.palm, CY, 3.6 * story.beams(s), 3.4); } else { off(17); if (s > 25.3 && s < 26.8) set(18, G.palm, CY, 2.2, 2.6); else if (fx.pillar > .02) set(18, s < 30 ? [G.h.x, 1.4, G.h.z] : [G.h.x, G.h.y + 1, G.h.z], CY, 5 * fx.pillar, 5.2); else off(18); }
      if (fx.ball) set(19, fx.ball, OR, 4, 3.6); else if (story.breath(s) > .05) set(19, [story.TOWER[0], 1.4, story.TOWER[1]], OR, 4.5 * (.7 + .3 * noise(s * 20, 4)), 4.2); else off(19);
      let n = 20; for (let i = blow.length - 1; i >= 0 && n < 22; i--) { const b = blow[i], t = s - b.t; if (t < 0 || t > 1.4) continue; const big = b.kind === 'boom'; set(n++, big ? [b.x, b.y + t * 1.2, b.z] : [b.x, b.y + .3, b.z], big ? [1, .62, .30] : [1, .80, .50], big ? 11 * Math.exp(-t * 2.2) : 4.2 * b.p * Math.exp(-t * 9), big ? 9.5 : 3.6); } while (n < 22) off(n++);
      let best = []; for (const f of FALLEN) if (s > f.t && s < f.back) { const t = s - f.t, up = s > f.back - .2; best.push([f, t < 9 ? Math.exp(-t * .22) : 0, up]); } best = best.sort((a, b) => b[1] - a[1]).slice(0, 2); for (let i = 0; i < 2; i++) { const b = best[i]; if (b && b[1] > .1) { hold.x = b[0].x; hold.y = .35; hold.z = b[0].z; set(22 + i, hold, OR, 2.6 * b[1] * (.65 + .5 * noise(s * 14, i * 9)), 2.5); } else off(22 + i); }
      if (s > 54.7 && s < 58.4) set(22, [0, 1.6, 1.0], [1, .74, .34], 3.2 * smooth(54.7, 55.1, s) * smooth(58.4, 57.2, s), 7.5);
    },
  };
}
