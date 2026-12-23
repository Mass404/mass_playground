import { createStage, U } from './engine.js';
import { createWorld } from './world.js';
import { clamp, noise } from './build.js';
import * as story from './story.js';
import { createSound } from './sound.js';

const canvas = document.getElementById('view'), stage = createStage(canvas), world = createWorld(stage), v = stage.view, TAU = Math.PI * 2, cap = new URLSearchParams(location.search).has('cap');
let peek = null, laps = 0, s = 0, flow = 1, frozen = false, last = 0, idle = 99, held = false;
const free = { yaw: 0, pitch: 0, zoom: 1 }, want = { yaw: 0, pitch: 0, zoom: 1 }; // what the visitor's hand adds to the camera's own walk

function resize(w = innerWidth, h = innerHeight, dpr = devicePixelRatio || 1) {
  const W = Math.round(w * dpr), H = Math.round(h * dpr), k = Math.max(1, Math.round(Math.min(H / 470, W / 330))); // whole device pixels per art pixel
  stage.resize(Math.ceil(W / k), Math.ceil(H / k)); canvas.style.width = Math.ceil(W / k / 2) * 2 * k / dpr + 'px'; canvas.style.height = Math.ceil(H / k / 2) * 2 * k / dpr + 'px';
  v.base = Math.max(7.2, 6.9 / (W / H)); stage.light.uniforms.uTall.value = 7 * Math.max(1, v.base / 7.2);
}
function look() {
  const [, x, y, z, zoom, pitch] = story.camAt(s), tall = v.base / 7.2, a = story.shake(s) * flow, near = 1 + (zoom - 1) * (tall > 1.2 ? .80 : 1);
  v.yaw = story.yawAt(s) + laps * TAU + free.yaw; v.pitch = clamp(pitch + free.pitch, .06, 1.1); v.half = v.base / clamp(near * free.zoom, .72, 3.4); v.x = x; v.y = y; v.z = z;
  v.shake[0] = Math.round((noise(s * 31, 1) - .5) * a * 9); v.shake[1] = Math.round((noise(s * 29, 7) - .5) * a * 9);
  if (peek) Object.assign(v, peek);
}
function step(dt) {
  flow += ((frozen ? 0 : 1) - flow) * (1 - Math.exp(-dt * 9)); if (frozen && flow < .004) flow = 0; if (!frozen && flow > .996) flow = 1;
  s += dt * flow * story.rate(s); if (s >= story.T) { s -= story.T; laps++; } U.uTime.value += dt * flow; idle += dt;
  if (!held && idle > .6 && frozen) want.yaw += dt * .22 * Math.min(1, idle - .6);                        // time stands still, the camera does not
  if (!held && !frozen && idle > 4) { const k = 1 - Math.exp(-dt * .9), home = Math.round(want.yaw / TAU) * TAU; want.yaw += (home - want.yaw) * k; want.pitch -= want.pitch * k; want.zoom += (1 - want.zoom) * k; }
  const k = 1 - Math.exp(-dt * 8); for (const n in free) free[n] += (want[n] - free[n]) * k; look(); world.update(s);
}
function frame(now) { requestAnimationFrame(frame); const dt = clamp((now - (last || now)) / 1000, 0, .05); last = now; step(dt); sound.update(s, flow); stage.render(); }

// browsers keep a page silent until it is touched: the first touch only lets the sound in
const sound = createSound('sound/evening.mp3'), knob = document.getElementById('sound'); let asked = false, rest = 0;
const show = () => { knob.classList.add('near'); clearTimeout(rest); rest = setTimeout(() => knob.classList.remove('near'), 2600); };
const listen = (v) => { asked = true; sound.turn(v); knob.setAttribute('aria-pressed', sound.on); show(); }, first = () => { if (asked || sound.dead) return false; listen(true); return true; };
knob.addEventListener('click', () => listen(!sound.on)); addEventListener('pointermove', show); addEventListener('pointerdown', show); document.addEventListener('visibilitychange', () => sound.hush(document.hidden)); sound.ready.then(() => { knob.hidden = sound.dead; });

// drag to turn, pinch or wheel to come closer, tap to stop time
const touch = new Map(), stop = () => { frozen = !frozen; idle = 0; }; let moved = 0, gap = 0;
canvas.addEventListener('pointerdown', (e) => { touch.set(e.pointerId, [e.clientX, e.clientY]); try { canvas.setPointerCapture(e.pointerId); } catch {} if (touch.size === 1) moved = 0; gap = 0; idle = 0; held = true; });
canvas.addEventListener('pointermove', (e) => {
  const p = touch.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; touch.set(e.pointerId, [e.clientX, e.clientY]); idle = 0; moved += Math.abs(dx) + Math.abs(dy); if (moved < 8) return;
  if (touch.size === 1) { want.yaw -= dx * .0075; want.pitch = clamp(want.pitch + dy * .005, -.25, .7); } else { const [a, b] = [...touch.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) want.zoom = clamp(want.zoom * d / gap, .6, 2.6); gap = d; moved = 99; }
});
const up = (e) => { if (touch.delete(e.pointerId) && !touch.size) { held = false; if (e.type === 'pointerup' && !first() && moved < 8) stop(); } gap = 0; };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); want.zoom = clamp(want.zoom * Math.exp(-e.deltaY * .0012), .6, 2.6); idle = 0; }, { passive: false });
addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'm' || e.key === 'M') { if (!e.repeat) listen(!sound.on); return; } if (e.target === knob) return; if (e.key === 'ArrowLeft') want.yaw -= .3; else if (e.key === 'ArrowRight') want.yaw += .3; else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat && !first()) stop(); } else return; idle = 0; first(); });
addEventListener('resize', () => resize());

resize(); step(0);
window.APP = { auto: true, stage, world, v, step, resize, sound, get state() { return { s, flow, frozen, yaw: v.yaw, pitch: v.pitch, half: v.half }; }, set(o) { if (o.s !== undefined) { s = o.s; U.uTime.value = s; } peek = o.peek || null; for (const n in free) if (o[n] !== undefined) free[n] = want[n] = o[n]; }, ready: true, born: performance.now() };
if (!cap) requestAnimationFrame(frame);
