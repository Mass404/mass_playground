import { createStage } from './engine.js';
import { createWorld } from './world.js';

const canvas = document.getElementById('view'), stage = createStage(canvas), world = createWorld(stage), v = stage.view;
const REST = { yaw: .785, pitch: .47 }, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, cap = new URLSearchParams(location.search).has('cap');
let zoom = 1, zoomTo = 1, yawTo = REST.yaw, pitchTo = REST.pitch, idle = 9, t = 0, last = 0;

function resize(w = innerWidth, h = innerHeight, dpr = devicePixelRatio || 1) {
  const W = Math.round(w * dpr), H = Math.round(h * dpr), k = Math.max(1, Math.round(Math.min(H / 470, W / 330))); // whole device pixels per art pixel
  stage.resize(Math.ceil(W / k), Math.ceil(H / k)); canvas.style.width = Math.ceil(W / k / 2) * 2 * k / dpr + 'px'; canvas.style.height = Math.ceil(H / k / 2) * 2 * k / dpr + 'px';
  v.base = Math.max(8.75, 8.35 / (W / H));
}
function step(dt) {
  t += dt; idle += dt; if (idle > 2.5 && !calm) yawTo += dt * .10 * Math.min(1, (idle - 2.5) / 2);
  if (idle > 6) pitchTo += (REST.pitch - pitchTo) * (1 - Math.exp(-dt * .5));
  const k = 1 - Math.exp(-dt * 7); v.yaw += (yawTo - v.yaw) * k; v.pitch += (pitchTo - v.pitch) * k; zoom += (zoomTo - zoom) * k; v.half = v.base / zoom; v.y = (1.55 - 3.3 * v.pitch) / Math.cos(v.pitch); v.bob = calm ? 0 : Math.sin(t * .8) * .10;
  world.update(t, dt);
}
function frame(now) { requestAnimationFrame(frame); const dt = Math.min(.05, Math.max(0, (now - (last || now)) / 1000)); last = now; step(dt); stage.render(); }

// drag to turn, pinch or wheel to zoom, tap to set off the tree
const touch = new Map(); let moved = 0, gap = 0;
canvas.addEventListener('pointerdown', (e) => { touch.set(e.pointerId, [e.clientX, e.clientY]); try { canvas.setPointerCapture(e.pointerId); } catch {} if (touch.size === 1) moved = 0; gap = 0; idle = 0; });
canvas.addEventListener('pointermove', (e) => {
  const p = touch.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; touch.set(e.pointerId, [e.clientX, e.clientY]); idle = 0; moved += Math.abs(dx) + Math.abs(dy);
  if (touch.size === 1) { yawTo -= dx * .0075; pitchTo = Math.min(.95, Math.max(.12, pitchTo + dy * .005)); }
  else { const [a, b] = [...touch.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoomTo = Math.min(2.6, Math.max(.8, zoomTo * d / gap)); gap = d; moved = 99; }
});
const up = (e) => { if (touch.delete(e.pointerId) && !touch.size && moved < 8 && e.type === 'pointerup') world.fire(); gap = 0; };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoomTo = Math.min(2.6, Math.max(.8, zoomTo * Math.exp(-e.deltaY * .0012))); idle = Math.min(idle, 1); }, { passive: false });
addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') yawTo -= .3; else if (e.key === 'ArrowRight') yawTo += .3; else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); world.fire(); } else return; idle = 0; });
addEventListener('resize', () => resize());

resize(); step(0); v.yaw = yawTo; v.half = v.base;
window.APP = { stage, world, v, step, resize, set(o) { if (o.yaw !== undefined) v.yaw = yawTo = o.yaw; if (o.pitch !== undefined) v.pitch = pitchTo = o.pitch; if (o.zoom) { zoom = zoomTo = o.zoom; } if (o.y !== undefined) v.y = o.y; if (o.x !== undefined) v.x = o.x; idle = 0; }, ready: true };
if (!cap) requestAnimationFrame(frame);
