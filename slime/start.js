// 开机顺序：小狗先动起来，着色器在后面一样一样编，编好了才放游戏进来
import { boot, state, strikes, strike, disk, SAFE } from './src/boot.js';
const nap = (ms) => new Promise((r) => setTimeout(r, ms)), prep = document.getElementById('prep'), img = document.querySelector('#draw img'), t0 = performance.now();
const say = (t) => { clearInterval(tell); document.body.classList.add('bad'); const m = document.getElementById('msg'); if (!m.textContent) { m.textContent = t; const s = document.createElement('small'); s.textContent = `${state.gpu.replace(/^ANGLE \(|, (OpenGL|Unspecified|Direct3D).*$/g, '')} ${state.step}/${state.all} ${state.name}`; m.append(s); } }, tell = setInterval(() => { if (performance.now() - t0 > 12000) prep.dataset.n = `${state.step}/${state.all}${state.was ? '，上次停在 ' + state.was : ''}`; }, 500);
export const start = async () => {
  state.hurt = strikes(); state.was = state.hurt ? disk.get(SAFE).was || '' : ''; if (state.hurt) { prep.dataset.n = '上次停在 ' + state.was; prep.className = 'old'; } await strike(state.hurt + 1);
  if (img && !new URLSearchParams(location.search).has('cap')) { if (!(img.complete && img.naturalWidth)) await Promise.race([new Promise((r) => { img.addEventListener('load', r); img.addEventListener('error', r); }), nap(2500)]); await nap(120); }
  if (state.hurt >= 4) { disk.set(SAFE, null); return say('这台设备的显卡没撑住'); }
  try { if (await boot() === false) { return say('这台设备的显卡没撑住'); } await import('./full.js'); clearInterval(tell); } catch (e) { console.error(e); if (/罢工/.test(e.message)) { location.reload(); return; } say('没能打开，刷新再试一次'); }
};
if (new URLSearchParams(location.search).has('seed')) window.BOOT = state;
start();
