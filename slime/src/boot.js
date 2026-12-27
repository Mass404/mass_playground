// 开机：着色器和软体一样一样备好，中间让页面喘气。手机的显卡一次塞太多会卡死，甚至直接罢工
import { Slime } from './sim.js'; import { POSE } from './pose.js'; import * as S from './shaders.js'; import { OBJ_VS, OBJ_FS, OSH_VS, OSH_FS, BAKE_FS } from './things.js';
const D = document.documentElement.dataset, nap = (ms) => new Promise((r) => setTimeout(r, ms)), done = new Map(); let ready = null;
export const GROW = D.mode === 'grow', WALK = GROW || D.mode === 'walk', FULL = GROW && D.full !== undefined, Q = new URLSearchParams(location.search);
export const context = () => document.getElementById('c').getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('cap') });
let thin = false; export const tier = (gl) => { const d = gl.getExtension('WEBGL_debug_renderer_info'), GPU = d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : ''; const weak = Q.get('q') === 'lite' || (Q.get('q') !== 'full' && (/intel|mali|adreno|apple gpu|powervr/i.test(GPU) || matchMedia('(pointer:coarse)').matches)); thin = weak; part ??= GROW && !!gl.getExtension('KHR_parallel_shader_compile') && !(kept() && !kept().n && kept().S > .068); return { GPU, weak, T: weak ? { ph: 150, rays: 3, bub: 24, ev: 5, sc: 1, scale: .62, px: 1.0e6, grid: [48, 36, 48] } : { ph: 400, rays: 6, bub: 44, ev: 8, sc: 2, scale: 1, px: 2.6e6, grid: [64, 48, 64] } }; };
/// 存档
const mem = {}; export const disk = { get(k) { try { return JSON.parse(localStorage.getItem(k)) ?? mem[k] ?? null; } catch { return mem[k] ?? null; } }, set(k, v) { mem[k] = v; try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} return Promise.resolve(); } };

export function make(gl, vs, fs, out = 0) {
  const key = out + '\n' + vs + '\n' + fs, had = done.get(key); if (had) { done.delete(key); return had; }
  if (FULL) fs = fs.replace('gl_FragDepth=clamp(t/90.,0.,1.);', 'gl_FragDepth=1.-1./max(t*dot(d,uZ),1.);').replace('gl_FragDepth=clamp(tl/90.,0.,1.);', 'gl_FragDepth=1.-1./max(tl*dot(d,uZ),1.);').replace('texelFetch(uObjD,ivec2(gl_FragCoord.xy),0).r*90.', '1./max(1.-texelFetch(uObjD,ivec2(gl_FragCoord.xy),0).r,1e-5)/dot(d,uZ)');
  const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s.replace('#version 300 es', '#version 300 es\n#define WALK ' + (WALK ? 1 : 0) + '\n#define GROW ' + (GROW ? 1 : 0) + '\n#define OUT ' + out + (thin ? '\n#define THIN 1' : ''))); gl.compileShader(h); p['s' + t] = h; gl.attachShader(p, h); } gl.linkProgram(p); return { p, u: null, vs, fs, key };
}
/// 开头只有面包屑、弹珠、方糖，肚子也是空的：先编只认这几样的，快一倍；全的进了标题再在后面换（REST）
let part = null; const few = (l) => !part ? l : l.map((s) => s.replace('#version 300 es', '#version 300 es\n#define FEW 1'));
/// 上回玩到哪儿：多半会点继续，照着它先准备
export const kept = () => FULL ? disk.get('slime-full') : null;
/// 编的时候不耽误画的显卡才分两步；会堵住的、存档里已经长大了的一次编全，不然标题出来以后还要再等
export const REST = () => GROW && part ? { main: [S.VS, S.MAIN_FS], bake: [S.VS, BAKE_FS(S.SCENE)], osh: [OSH_VS(S.SCENE), OSH_FS(S.SCENE)], obj: [OBJ_VS(S.SCENE), OBJ_FS(S.SCENE)] } : {};
/// 第一眼就要用到的，小的在前
export const LIST = () => ({ mip: [S.VS, S.MIP], blur: [S.VS, S.BLUR], amb: [S.VS, S.AMB], mix: [S.VS, S.MIXP], wet: [S.VS, S.WET_FS], taa: [S.VS, S.TAA], down: [S.VS, S.DOWN], up: [S.VS, S.UP], post: [S.VS, S.POST], env: [S.VS, S.ENV], stone: [S.VS, S.STONE], photon: [S.PHOTON_VS, S.PHOTON_FS], floor: [S.VS, S.FLOOR_FS], ...(GROW ? { osh: few([OSH_VS(S.SCENE), OSH_FS(S.SCENE)]), bake: few([S.VS, BAKE_FS(S.SCENE)]), obj: few([OBJ_VS(S.SCENE), OBJ_FS(S.SCENE)]), main: few([S.VS, S.MAIN_FS]) } : { main: [S.VS, S.MAIN_FS] }) });
/// 软体落稳：有算好的就摆上，再走几步把别的量补齐；没有就从头落
const i16 = (s) => { const b = atob(s), o = new Float32Array(b.length / 2); for (let i = 0; i < o.length; i++) o[i] = ((b.charCodeAt(i * 2) | b.charCodeAt(i * 2 + 1) << 8) << 16 >> 16) / 8192; return o; };
export function* settle(T) { const sim = new Slime({ bubbles: T.bub, grid: T.grid, ...(WALK ? { eyes: [[-.27, .40, .60], [.27, .40, .60]] } : {}) }); const o = WALK && POSE[sim.pts.length]; if (o) { const x = i16(o.x), p = i16(o.p); sim.x.set(x); sim.quat = [...o.q]; sim.pts.forEach((e, i) => { e.p = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]; }); } for (let i = o ? 246 : 0; i < 260; i++) { sim.step(1 / 60); if (i % 8 === 7) yield; } const c = sim.c; for (let i = 0; i < sim.n * 3; i += 3) { sim.x[i] -= c[0]; sim.x[i + 2] -= c[2]; } for (const p of sim.pts) { p.p[0] -= c[0]; p.p[2] -= c[2]; } sim.step(1 / 60); sim.grid(); return sim; }
export const settled = (T) => { if (ready) { const s = ready; ready = null; return s; } const g = settle(T); for (;;) { const r = g.next(); if (r.done) return r.value; } };

/// 打开到一半就没了的次数：有过就画得省一点，第四回就不硬撑了
export const SAFE = 'slime-safe', strikes = () => { const s = disk.get(SAFE); return s && Date.now() - s.at < 18e4 ? s.n : 0; };
export const state = { step: 0, all: 0, name: '', gpu: '', hurt: 0, was: '' };
export const strike = (n = strikes() + 1) => Promise.race([Promise.resolve(disk.set(SAFE, { n, at: Date.now(), was: `${state.step}/${state.all} ${state.name}` })), nap(400)]);
// 编好了先画一个点：有些活显卡要等真画的时候才做，不提前做就全堆在第一帧
const touch = (gl, p, two) => { gl.useProgram(p); const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0, u = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); if (a && (a.type === gl.SAMPLER_2D || a.type === gl.SAMPLER_3D)) gl.uniform1i(gl.getUniformLocation(p, a.name), u++); } const fb = gl.createFramebuffer(), ts = (two ? [gl.RGBA8, gl.RGBA8] : [gl.RGBA16F]).map((f, i) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, 1, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); return t; }); gl.bindTexture(gl.TEXTURE_2D, null); if (two) gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.viewport(0, 0, 1, 1); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); ts.forEach((t) => gl.deleteTexture(t)); gl.flush(); };
export async function boot() {
  const cv = document.getElementById('c'); let gl = context(); if (!gl) return; let lost = false; const onLost = (e) => { e.preventDefault(); lost = true; }; cv.addEventListener('webglcontextlost', onLost); state.gpu = tier(gl).GPU; const { T } = tier(gl); gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  for (let go = 0; go < 3; go++) { lost = false; done.clear(); const psc = gl.getExtension('KHR_parallel_shader_compile'), wide = psc && !go && !state.hurt ? 4 : 1, run = [], todo = Object.entries(LIST()); if (wide > 1) for (const k of ['floor', 'photon', 'obj', 'main']) { const i = todo.findIndex((e) => e[0] === k); if (i > 0) todo.unshift(...todo.splice(i, 1)); } // 能在后台编的，最慢的先开始；出过事的，小的在前、一个一个来
    state.all = todo.length + 1; state.step = 0;
    const g = ready ? null : settle(T); if (ready) state.step++;
    while ((todo.length || run.length || !ready) && !lost && !gl.isContextLost()) { while (run.length < wide && todo.length) { const [k, [v, f]] = todo.shift(), P = make(gl, v, f); run.push([k, P]); state.name = k; strike(state.hurt + 1); gl.flush(); }
      if (!ready) { const t = performance.now(); let r; do r = g.next(); while (!r.done && performance.now() - t < 9); if (r.done) { ready = r.value; state.step++; } await nap(4); } else await nap(psc ? 12 : 30); for (let i = 0; i < run.length;) { const P = run[i][1]; if (psc && !gl.getProgramParameter(P.p, psc.COMPLETION_STATUS_KHR)) { i++; continue; } if (gl.getProgramParameter(P.p, gl.LINK_STATUS)) touch(gl, P.p, run[i][0] === 'stone'); done.set(P.key, P); state.ms = { ...state.ms, [run[i][0]]: Math.round(performance.now()) }; run.splice(i, 1); state.step++; if (!psc) await nap(30); } }
    if (!lost && !gl.isContextLost()) break; for (let i = 0; i < 40 && gl.isContextLost(); i++) await nap(100); if (gl.isContextLost()) break; }
  cv.removeEventListener('webglcontextlost', onLost); return !gl.isContextLost();
}
