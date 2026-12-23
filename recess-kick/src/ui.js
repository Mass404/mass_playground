// 界面和操作：比分、倒计时、标题、结算；键盘、手柄、触屏
const { min, max, hypot, abs, ceil, floor } = Math, $ = (i) => document.getElementById(i), mmss = (t) => { t = ceil(t - 1e-6); return floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
export class UI {
  constructor(o) {
    this.o = o; this.touch = o.touch; document.body.classList.toggle('touch', o.touch); this.k = {}; this.pad = { x: 0, z: 0, run: false }; this.I = { x: 0, z: 0, run: false, shoot: false, pass: 0, act: 0 }; this.hintT = 0; this.gp = {};
    const go = (e) => { if (e) e.preventDefault(); if (o.G.mode !== 'play' && window.APP.ready && (o.G.mode === 'title' || o.G.shown)) (o.G.mode === 'title' ? o.start : o.again)(); }; $('go').onclick = go; $('again').onclick = go; $('mute').onclick = () => $('mute').classList.toggle('off', o.sound());
    const K = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 'run', ShiftRight: 'run', KeyJ: 'pass', KeyK: 'shoot', KeyL: 'act', KeyZ: 'pass', KeyX: 'shoot', KeyC: 'act', Space: 'shoot' };
    addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'KeyM') return void $('mute').click(); if ((e.code === 'Enter' || e.code === 'Space') && o.G.mode !== 'play') { e.preventDefault(); return go(); } const k = K[e.code]; if (!k) return; e.preventDefault(); if (!e.repeat && (k === 'pass' || k === 'act')) this.I[k] = 1; this.k[k] = true; }); addEventListener('keyup', (e) => { const k = K[e.code]; if (k) this.k[k] = false; }); addEventListener('blur', () => { this.k = {}; });
    // 触屏：左半边随手按下就是摇杆，推到头就是冲刺
    const st = $('stick'), nub = $('nub'); let id = null, ox = 0, oy = 0; const mv = (e) => { let x = (e.clientX - ox) / 46, y = (e.clientY - oy) / 46; const l = hypot(x, y); if (l > 1.25) { ox += (x - x / l * 1.25) * 46; oy += (y - y / l * 1.25) * 46; x = x / l * 1.25; y = y / l * 1.25; st.style.left = ox + 'px'; st.style.top = oy + 'px'; } this.pad = { x: x / max(1, l), z: y / max(1, l), run: l > .96 }; nub.style.transform = `translate(${x * 38}px,${y * 38}px)`; };
    $('left').addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; ox = e.clientX; oy = e.clientY; st.style.left = ox + 'px'; st.style.top = oy + 'px'; st.classList.add('on'); try { e.target.setPointerCapture(id); } catch {} mv(e); }); $('left').addEventListener('pointermove', (e) => { if (e.pointerId === id) mv(e); }); for (const n of ['pointerup', 'pointercancel']) $('left').addEventListener(n, (e) => { if (e.pointerId !== id) return; id = null; this.pad = { x: 0, z: 0, run: false }; st.classList.remove('on'); });
    for (const [i, k] of [['bp', 'pass'], ['bs', 'shoot'], ['ba', 'act']]) { const b = $(i); b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.add('on'); if (k === 'shoot') this.k.tshoot = true; else this.I[k] = 1; try { b.setPointerCapture(e.pointerId); } catch {} }); for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => { b.classList.remove('on'); if (k === 'shoot') this.k.tshoot = false; }); }
    addEventListener('contextmenu', (e) => { if (o.touch) e.preventDefault(); });
  }
  input() {
    const k = this.k, I = this.I; let x = (k.r ? 1 : 0) - (k.l ? 1 : 0) + this.pad.x, z = (k.d ? 1 : 0) - (k.u ? 1 : 0) + this.pad.z, run = !!k.run || this.pad.run, sh = !!k.shoot || !!k.tshoot;
    const g = navigator.getGamepads ? [...navigator.getGamepads()].find((q) => q && q.connected) : null; if (g) { const B = (i) => !!(g.buttons[i] && g.buttons[i].pressed), e = (i, f) => { const d = B(i); if (d && !this.gp[i]) f(); this.gp[i] = d; }; if (hypot(g.axes[0], g.axes[1]) > .2) { x += g.axes[0]; z += g.axes[1]; } x += B(15) - B(14); z += B(13) - B(12); run = run || B(5) || B(7); sh = sh || B(2) || B(1); e(0, () => { if (this.o.G.mode === 'play') I.pass = 1; else $(this.o.G.mode === 'title' ? 'go' : 'again').click(); }); e(3, () => { I.act = 1; }); }
    I.x = x; I.z = z; I.run = run; I.shoot = sh; return I;
  }
  load(k) { $('bar').style.transform = `scaleX(${k})`; if (k >= 1) document.body.classList.add('ready'); }
  title(on) { $('title').classList.toggle('on', on); $('hud').classList.toggle('on', !on); }
  score(a, b, who) { $('sa').textContent = a; $('sb').textContent = b; if (who !== undefined) { const e = $(who ? 'sb' : 'sa'); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); } }
  hint(on) { this.hintT = on && !this.touch ? 14 : 0; $('keys').classList.toggle('on', on && !this.touch); }
  over(s) { $('over').classList.toggle('on', !!s); $('say').classList.toggle('on', !!s); $('hud').classList.toggle('dim', !!s); if (s) { $('res').textContent = `${s[0]} : ${s[1]}`; $('who').textContent = s[0] > s[1] ? '三班赢了' : s[0] < s[1] ? '五班赢了' : '踢平了'; } }
  step(dt, s, G) {
    if (this.hintT > 0 && s.state === 'play') { this.hintT -= dt; if (this.hintT <= 0) $('keys').classList.remove('on'); }
    const t = mmss(s.clock); if (t !== this.tt) { this.tt = t; $('time').textContent = t; $('clk').classList.toggle('hot', s.clock <= 30 && s.clock > 0); }
    const b = s.b, mine = !b.own || b.own.team === 0 ? (b.own || (b.last && b.last.team === 0)) : false, m = mine ? 1 : 0; if (this.touch && m !== this.m) { this.m = m; $('bp').textContent = m ? '传' : '换'; $('bs').textContent = m ? '射' : '铲'; $('ba').textContent = m ? '过' : '抢'; }
    if (G.shown) { const c = window.APP.cam, d = G.dean, v = new window.APP.THREE.Vector3(d.x, 2.12, d.z).project(c), e = $('say'); e.style.left = (v.x * .5 + .5) * this.W + 'px'; e.style.top = (-v.y * .5 + .5) * this.H + 'px'; }
  }
  size(w, h) { this.W = w; this.H = h; document.documentElement.style.setProperty('--u', max(.62, min(1.25, min(w / 1100, h / 620))) + 'px'); document.body.classList.toggle('tall', h > w); }
  fps(f, i) { const e = $('fps'); if (new URLSearchParams(location.search).has('fps')) e.textContent = `${f.toFixed(0)} fps  ${(i.triangles / 1000).toFixed(0)}k  ${i.calls}`; }
}
