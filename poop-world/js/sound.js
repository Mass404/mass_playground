// 声音全部现场合成，不带音频文件。每个声音是一段采样函数，第一次用到时算好存起来。
window.SOUND = (function () {
  "use strict";
  const SR = 44100, TAU = Math.PI * 2;
  let ac = null, out = null, on = true;
  const buf = {};

  // ---- 合成小工具
  const make = s => new Float32Array(Math.floor(s * SR));
  function rng(n) { return () => (n = n * 16807 % 2147483647) / 2147483647; }
  const env = (t, a, d) => t < 0 ? 0 : t < a ? t / a : Math.exp(-(t - a) / d);
  function reson(x, f, q) { // 二阶共振，f 可以是函数
    const y = new Float32Array(x.length); let y1 = 0, y2 = 0; const r = Math.exp(-Math.PI * f0(f, 0) / q / SR);
    for (let i = 0; i < x.length; i++) { const w = TAU * f0(f, i / SR) / SR; const v = x[i] * (1 - r) + 2 * r * Math.cos(w) * y1 - r * r * y2; y2 = y1; y1 = v; y[i] = v; }
    return y;
  }
  const f0 = (f, t) => typeof f === "function" ? f(t) : f;
  function low(x, f) { const y = new Float32Array(x.length); let a = 0, b = 0; for (let i = 0; i < x.length; i++) { const k = 1 - Math.exp(-TAU * f0(f, i / SR) / SR); a += k * (x[i] - a); b += k * (a - b); y[i] = b; } return y; }
  function add(y, x, g, at) { const o = Math.floor((at || 0) * SR); for (let i = 0; i < x.length && i + o < y.length; i++) y[i + o] += x[i] * g; return y; }
  function norm(y, p) { // 去直流、首尾淡入淡出、统一音量
    let m = 0, s = 0; for (const v of y) s += v; s /= y.length;
    for (let i = 0; i < y.length; i++) { y[i] -= s; m = Math.max(m, Math.abs(y[i])); }
    const n = Math.min(300, y.length >> 2); for (let i = 0; i < y.length; i++) y[i] *= p / (m || 1) * Math.min(1, i / 60, (y.length - i) / n); return y;
  }
  function tone(len, f, g, shape) { const y = make(len); let p = 0; for (let i = 0; i < y.length; i++) { const t = i / SR; p += f0(f, t) / SR; const s = Math.sin(TAU * p); y[i] = (shape ? shape(s, p % 1) : s) * g(t); } return y; }
  function noise(len, g, seed) { const y = make(len), r = rng(seed || 77); for (let i = 0; i < y.length; i++) y[i] = (r() * 2 - 1) * g(i / SR); return y; }
  // 噗：一串不太整齐的小气流，经过两个会滑动的共鸣腔，再盖一个气泡「啵」
  function fart(len, f, slide, seed) {
    const r = rng(seed), src = make(len + .08); let t = 0;
    while (t < len) {
      const u = t / len, hz = f * (1 + slide * u) * (1 + (r() - .5) * .16), n = Math.floor(SR * .0042), o = Math.floor(t * SR), a = (.6 + .4 * r()) * Math.min(1, u * 9 + .35) * Math.pow(1 - u, .55);
      for (let i = 0; i < n; i++) if (o + i < src.length) src[o + i] += a * Math.sin(Math.PI * i / n) * (1 + (r() - .5) * .5);
      t += 1 / hz;
    }
    const y = make(len + .12);
    const hp = src.map((v, i) => v - (i ? src[i - 1] : 0)), at = (x, g) => add(y, norm(x, 1), g); // 各层先拉到同样响，低频只留一点：手机喇叭放不出 300Hz 以下
    at(reson(hp, t => 520 + 200 * Math.sin(t * 13 + seed), 5), 1); at(reson(hp, t => 1250 - 900 * t, 6), .6); at(low(src, 300), .3);
    add(y, tone(.07, t => 300 + 5200 * t, t => env(t, .004, .018)), .06); // 开头那下「啵」
    return norm(low(y, 3400), .9);
  }
  const bell = (len, f, d) => { const y = make(len); [[1, 1], [2.01, .5], [2.98, .28], [4.2, .16]].forEach(p => add(y, tone(len, f * p[0], t => env(t, .002, d / p[0])), p[1])); return y; };
  const mallet = (f, d) => { const y = tone(d * 5, f, t => env(t, .003, d)); add(y, tone(d * 2, f * 3.93, t => env(t, .002, d * .25)), .28); return y; }; // 木琴
  function voice(len, f, a, b, g) { const src = tone(len, f, g, (s, p) => 1 - 2 * p), y = make(len); add(y, reson(src, a, 7), 1); add(y, reson(src, b, 9), .6); return low(y, 3200); }
  const semi = n => Math.pow(2, n / 12), SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

  const R = {
    tap: () => norm(mallet(660, .035), .4),
    slam() { const y = make(.75); add(y, tone(.6, t => 48 + 130 * Math.exp(-t * 22), t => env(t, .002, .14)), 1, 0); add(y, low(noise(.2, t => env(t, .001, .03), 5), 1500), 1.6); add(y, fart(.3, 92, -.35, 9), .8, .1); add(y, mallet(330, .06), .5); return norm(y, .95); },
    grow: () => norm(tone(.5, t => 180 + 700 * t * t, t => Math.sin(Math.PI * t / .5)), .4),
    no() { const y = make(1); [[0, 311, .2], [.2, 294, .2], [.4, 277, .5]].forEach(a => add(y, voice(a[2] + .04, t => a[1] * (1 + .02 * Math.sin(t * 34)) * (a[0] > .3 ? 1 - .22 * t : 1), 620, 1150, t => env(t, .02, a[2] * .6)), 1, a[0])); return norm(y, .6); },
    zoom() { const y = make(1.9); add(y, tone(1.8, t => 900 * Math.exp(-t * 1.25), t => Math.sin(Math.PI * Math.min(1, t / 1.8)) * .8), .7); add(y, low(noise(1.8, t => Math.sin(Math.PI * t / 1.8), 3), t => 2400 - 1100 * t), .5); add(y, mallet(523, .12), .5, 1.6); return norm(y, .45); },
    boing: () => norm(tone(.34, t => 210 + 90 * Math.sin(t * 46) * Math.exp(-t * 7) + 160 * t, t => env(t, .004, .09)), .5),
    ice() { const y = make(1.3); [0, 4, 7, 11, 14, 19].forEach((k, i) => add(y, mallet(784 * semi(k), .14), .5, i * .065)); add(y, low(noise(.35, t => env(t, .05, .08), 8), 2600), .5); return norm(y, .45); },
    kiss() { const y = make(.8); [0, .2, .42].forEach((t0, i) => { add(y, tone(.075, t => 420 + 9000 * t * t * (1 + i * .2) * 10, t => Math.sin(Math.PI * t / .075)), .8, t0); add(y, low(noise(.03, t => env(t, .001, .006), 4 + i), 4000), 1.2, t0 + .072); }); return norm(y, .6); },
    umb() { const y = make(.6); add(y, low(noise(.16, t => env(t, .02, .04), 6), 2400), 2.4); add(y, tone(.1, 150, t => env(t, .002, .03)), .9, .1); add(y, tone(.3, t => 330 + 500 * t, t => env(t, .01, .08)), .35, .12); return norm(y, .6); },
    copy() { const y = make(.9); for (let i = 0; i < 8; i++) add(y, tone(.07, t => (260 + i * 55) * (1 + 5 * t), t => env(t, .003, .02)), .8, i * .075 + (i % 2) * .012); return norm(y, .6); },
    round() { const y = make(1.3); add(y, tone(1.2, t => 240 + 420 * t + 14 * Math.sin(t * 38), t => Math.sin(Math.PI * Math.min(1, t / 1.2))), 1); add(y, mallet(1046, .09), .4, 1); return norm(y, .45); },
    paper() { const y = make(1.3); for (let i = 0; i < 9; i++) add(y, low(noise(.07, t => env(t, .012, .018), 20 + i), 3200), .5 + i * .05, i * .075); add(y, tone(.4, t => 60 + 110 * Math.exp(-t * 26), t => env(t, .002, .1)), .9, .74); add(y, low(noise(.12, t => env(t, .001, .02), 31), 2600), .9, .74); return norm(y, .75); },
    flap() { const y = make(.42); for (let i = 0; i < 5; i++) add(y, low(noise(.06, t => env(t, .015, .014), 60 + i), 1700), 1, i * .07); return norm(y, .5); },
    win() { const y = make(1); [0, 4, 7, 12].forEach((k, i) => add(y, mallet(523 * semi(k), .12), .7, i * .09)); return norm(y, .5); }
  };
  // 每样东西自己的一声，跟在「噗」后面
  const V = {
    mug() { const y = make(.4); for (let i = 0; i < 4; i++) add(y, tone(.05, t => 420 + i * 70 + 3000 * t, t => Math.sin(Math.PI * t / .05)), .6, i * .075); return y; },
    monitor() { const y = make(.5); add(y, mallet(392, .1), 1); add(y, mallet(294, .14), 1, .14); return y; },
    boss() { const y = make(.6); add(y, voice(.16, 128, 480, 900, t => Math.sin(Math.PI * t / .16)), 1); add(y, voice(.34, t => 150 - 120 * t, 560, 980, t => env(t, .03, .13)), 1.1, .2); return y; },
    plant: () => { const y = make(.4); for (let i = 0; i < 5; i++) add(y, low(noise(.05, t => env(t, .008, .012), 40 + i), 3600), 1, i * .055); return y; },
    phone: () => tone(.42, 158, t => (t % .21 < .13 ? 1 : 0) * .8, s => Math.tanh(s * 2.4)),
    lamp() { const y = make(.4); add(y, low(noise(.012, t => env(t, .0005, .003), 2), 4200), 2.6); add(y, bell(.35, 1175, .09), .35, .03); return y; },
    cat: () => voice(.52, t => 430 + 260 * Math.sin(Math.PI * Math.min(1, t / .46)) , t => 700 + 700 * Math.sin(Math.PI * t / .52), t => 2100 - 900 * t, t => Math.sin(Math.PI * Math.min(1, t / .52))),
    clock() { const y = make(.6); for (let i = 0; i < 7; i++) add(y, bell(.2, i % 2 ? 1480 : 1319, .05), .6, i * .062); return y; },
    chart: () => tone(.55, t => 980 * Math.exp(-t * 2.3) + 10 * Math.sin(t * 50), t => env(t, .03, .28)),
    donut() { const y = make(.35); add(y, tone(.12, t => 190 + 900 * t, t => env(t, .01, .04)), 1); add(y, mallet(784, .07), .5, .1); return y; },
    // 地铁：每人一嗓子
    coder: () => huh(140, .3, -.1), auntie: () => seq([[0, 330, .16, .3], [.17, 392, .3, -.3]], 820, 1500), student: () => seq([[0, 262, .12, .1], [.14, 311, .22, .4]], 700, 1350), lady: () => snore(),
    grandpa: () => seq([[0, 118, .16, 0], [.2, 108, .3, -.25]], 480, 1000), gym: () => huh(98, .42, -.35), kid: () => seq([[0, 523, .09, .3], [.11, 587, .09, .3], [.22, 659, .16, .4]], 950, 1900), rider: () => { const y = make(.5); [0, .16].forEach(t => add(y, bell(.3, 1245, .07), .8, t)); return y; },
    tourist() { const y = make(.4); add(y, low(noise(.025, t => env(t, .001, .006), 71), 4200), 2); add(y, low(noise(.05, t => env(t, .002, .012), 72), 2600), 1.6, .1); return y; }, dog: () => seq([[0, 250, .1, -.35], [.17, 270, .13, -.4]], 760, 1500),
    // 城市
    tower() { const y = make(.8); add(y, bell(.5, 880, .16), .8); add(y, bell(.6, 698, .2), .8, .2); return y; }, house: () => { const y = make(.4); [0, .13].forEach(t => add(y, low(tone(.1, 165, t => env(t, .001, .022), s => Math.tanh(s * 3)), 900), 1, t)); return y; }, tree: () => V.plant(),
    bus: () => horn([233, 294], .42), car() { const y = make(.4); [0, .17].forEach(t => add(y, horn([415, 523], .12), 1, t)); return y; }, cloud: () => low(noise(.7, t => env(t, .02, .22), 81), t => 420 - 260 * t), balloon: () => tone(.6, t => 620 - 330 * t + 40 * Math.sin(t * 60), t => env(t, .02, .3), s => Math.tanh(s * 1.6)),
    wheel() { const y = make(.8); [0, 4, 7, 4, 12].forEach((k, i) => add(y, mallet(587 * semi(k), .08), .6, i * .1)); return y; }, light() { const y = make(.4); for (let i = 0; i < 3; i++) add(y, tone(.05, 740, t => env(t, .002, .03)), .8, i * .11); return y; }, bird: () => seq([[0, 392, .16, -.12], [.18, 370, .3, -.2]], 560, 1000),
    // 地标
    eiffel() { const y = make(.9); [0, 3, 7, 10].forEach((k, i) => add(y, reed(294 * semi(k), .3), .5, i * .11)); return y; }, pyramid: () => low(noise(.5, t => env(t, .05, .16), 91), 900), liberty() { const y = make(.6); add(y, low(noise(.4, t => env(t, .03, .1), 92), t => 2200 - 2600 * t), 1.2); add(y, mallet(784, .1), .5, .08); return y; },
    bigben() { const y = make(1.3); [[0, 330], [.24, 262], [.48, 196]].forEach(a => add(y, bell(.8, a[1], .3), .7, a[0])); return y; }, pisa: () => tone(.6, t => 520 * Math.exp(-t * 1.6) * (1 + .03 * Math.sin(t * 60)), t => env(t, .02, .26)), moai: () => voice(.7, t => 92 - 14 * t, 420, 800, t => Math.sin(Math.PI * Math.min(1, t / .7))),
    opera: () => voice(.9, t => 131 * (1 + .025 * Math.sin(t * 36)), 540, 900, t => Math.sin(Math.PI * Math.min(1, t / .9))), windmill() { const y = make(.8); for (let i = 0; i < 4; i++) add(y, low(noise(.16, t => env(t, .06, .04), 95 + i), 800), 1, i * .17); return y; },
    // 太空
    earth: () => tone(.9, t => 110 + 330 * Math.exp(-t * 4), t => env(t, .01, .3), s => Math.tanh(s * 2)), sun() { const y = make(.9); [0, 4, 7, 12].forEach(k => add(y, tone(.85, 262 * semi(k), t => env(t, .08, .3)), .4)); return y; }, moon() { const y = make(.7); add(y, mallet(659, .14), .7); add(y, mallet(494, .18), .7, .16); return y; },
    saturn: () => { const y = make(1); add(y, low(noise(.9, t => env(t, .08, .28), 101), t => 2300 - 1500 * t), 1); add(y, tone(.8, t => 300 - 180 * t + 24 * Math.sin(t * 90), t => env(t, .1, .25)), .5); return y; }, // 冲水
    rocket: () => low(noise(.8, t => env(t, .05, .28), 102), t => 500 + 1700 * t), satellite() { const y = make(.5); [0, 1, 0, 2, 1].forEach((k, i) => add(y, tone(.05, [784, 988, 1175][k], t => env(t, .002, .03)), .7, i * .08)); return y; }, astro: () => { const y = make(.6); add(y, low(noise(.24, t => Math.sin(Math.PI * t / .24), 103), 1400), .7); add(y, low(noise(.3, t => Math.sin(Math.PI * t / .3), 104), 800), .9, .28); return y; },
    ufo: () => tone(.7, t => 520 + 150 * Math.sin(t * 40), t => env(t, .04, .26)), star() { const y = make(.8); [16, 12, 9, 7, 4].forEach((k, i) => add(y, mallet(523 * semi(k), .08), .55, i * .06)); return y; },
  };

  // 一嗓子：[开始, 音高, 长度, 滑音]，a b 是两个嘴型共鸣
  function seq(notes, a, b) { const l = notes[notes.length - 1], y = make(l[0] + l[2] + .05); notes.forEach(n => add(y, voice(n[2], t => n[1] * (1 + n[3] * t / n[2]) * (1 + .012 * Math.sin(t * 40)), a, b, t => Math.sin(Math.PI * Math.min(1, t / n[2]))), 1, n[0])); return y; }
  function huh(f, len, slide) { return seq([[0, f, len, slide]], 560, 1080); }
  function snore() { const y = make(.8), r = tone(.42, 62, t => Math.sin(Math.PI * t / .42), (s, p) => p < .25 ? 1 - 4 * p : 0); add(y, reson(r, 520, 4), 1); add(y, tone(.28, t => 700 - 500 * t, t => Math.sin(Math.PI * t / .28)), .12, .48); return y; }
  function horn(fs, len) { const y = make(len + .05); fs.forEach(f => add(y, low(tone(len, f, t => Math.min(1, t * 60, (len - t) * 40), s => Math.tanh(s * 3)), 1900), .6)); return y; }
  function reed(f, len) { return low(tone(len, f, t => Math.sin(Math.PI * t / len), (s, p) => Math.tanh(s * 2) * .7 + (p < .5 ? .3 : -.3)), 2200); }

  function get(k) {
    if (buf[k]) return buf[k];
    let y; const p = k.split(":");
    if (p[0] === "poo") { const n = +p[1], v = +p[2]; y = fart([.17, .24, .13, .3][v], 105 * semi(SCALE[n] * .75), [-.25, .3, .5, -.4][v], 11 + v * 7); } else if (p[0] === "v") y = norm(V[p[1]](), .42); else y = R[k]();
    const b = ac.createBuffer(1, y.length, SR); b.getChannelData(0).set(y); return (buf[k] = b);
  }
  function fire(k, vol, at) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = get(k); g.gain.value = vol; s.connect(g); g.connect(out); s.start(ac.currentTime + (at || 0)); }
  let turn = 0;
  function play(n, a) {
    if (!ac || !on || ac.state !== "running") return;
    if (n === "poo") { const k = Math.min(a || 0, 10); fire("poo:" + k + ":" + (turn++ % 4), 1); fire("tap", .35 + k * .04, .01); } else if (n === "own") { if (V[a]) fire("v:" + a, 1, .13); } else if (n === "slam") fire("slam", 1, .42); else fire(n, 1);
  }
  function unlock() {
    if (!ac) {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      ac = new A(); out = ac.createGain(); out.gain.value = on ? .8 : 0;
      const c = ac.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 5; out.connect(c); c.connect(ac.destination); // 连着划时不爆音
      let i = 0; const all = [0, 1, 2, 3].map(v => "poo:0:" + v).concat(Object.keys(V).map(k => "v:" + k), Object.keys(R)); // 空闲时先算好，免得第一次播时卡
      (function next() { if (i < all.length) { get(all[i++]); setTimeout(next, 25); } })();
    }
    if (ac.state !== "running") ac.resume();
  }
  function set(v) { on = v; if (out) out.gain.value = v ? .8 : 0; }
  if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => { if (ac) { if (document.hidden) ac.suspend(); else ac.resume(); } });
  return { unlock: unlock, play: play, set: set, isOn: () => on, _: { R: R, V: V, norm: norm, fart: fart, SR: SR } };
})();
