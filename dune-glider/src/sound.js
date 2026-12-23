// 声音全是现算的：风声，加一支跟着时辰走的曲子
const { floor, min, max, pow, exp, abs } = Math, hz = (m) => 440 * pow(2, (m - 69) / 12), BEAT = 60 / 78, BAR = BEAT * 4;
// 四段曲子，同一个调，动机互相接得上。ch：每小节一个和弦 [低音, 五个和弦音]；mel：八小节的旋律 [第几拍, 音, 几拍]
const SONG = {
  a: { ch: [[38, [57, 62, 65, 69, 76]], [34, [58, 62, 65, 69, 74]], [41, [57, 60, 65, 69, 72]], [36, [55, 60, 64, 67, 74]]],
    mel: [[0, 69, 3], [3, 67, 1], [4, 65, 2], [6, 62, 2], [8, 72, 2.5], [10.5, 69, 1.5], [12, 67, 3.5], [16, 69, 1.5], [17.5, 72, .5], [18, 74, 2], [20, 77, 3], [23, 76, 1], [24, 72, 2.5], [26.5, 69, 1.5], [28, 67, 1.5], [29.5, 64, 2.5]] },
  b: { ch: [[38, [57, 62, 65, 69, 74]], [36, [55, 60, 64, 67, 72]], [43, [59, 62, 67, 71, 74]], [34, [58, 62, 65, 70, 74]]],
    mel: [[0, 74, 1.5], [1.5, 76, .5], [2, 77, 2], [4, 76, 1.5], [5.5, 74, .5], [6, 72, 2], [8, 71, 1.5], [9.5, 74, 1.5], [11, 79, 1], [12, 77, 3], [15, 74, 1], [16, 81, 2], [18, 79, 1], [19, 77, 1], [20, 79, 1.5], [21.5, 76, 2.5], [24, 74, 1], [25, 71, 1], [26, 74, 2], [28, 72, 1], [29, 74, 2.8]] },
  c: { ch: [[43, [58, 62, 67, 70, 77]], [34, [58, 62, 65, 69, 74]], [38, [57, 62, 65, 69, 74]], [33, [57, 61, 64, 67, 73]]],
    mel: [[0, 70, 1], [1, 74, 1.5], [2.5, 81, 1.5], [4, 77, 3], [7, 74, 1], [8, 69, 1], [9, 74, 1], [10, 77, 2], [12, 76, 2.5], [14.5, 74, .5], [15, 73, 1], [16, 79, 1.5], [17.5, 77, .5], [18, 74, 2], [20, 77, 1], [21, 74, 1], [22, 70, 2], [24, 74, 3], [27, 76, 1], [28, 73, 3.2]] },
  d: { ch: [[38, [57, 64, 65, 69, 76]], [41, [57, 60, 65, 67, 72]], [34, [58, 62, 65, 69, 77]], [43, [58, 62, 65, 70, 74]]],
    mel: [[2, 76, 2], [4, 72, 3], [10, 77, 1.5], [11.5, 76, .5], [12, 74, 3], [18, 69, 2], [20, 72, 3], [24, 74, 1], [25, 76, 1], [26, 77, 2], [28, 74, 3.5]] },
};
// 七个时辰各用哪一段、各声部多响：拨弦、低音、手鼓、旋律、弦乐，hi = 拨弦高八度
const PART = [['a', .75, .5, 0, .8, .8, 0], ['b', 1, 1, .7, 1, .7, 0], ['b', .9, 1, .85, 1, .9, 0], ['c', .9, 1, 1, 1, 1.1, 0], ['c', .7, .8, .55, .85, 1, 0], ['d', .8, .45, 0, .7, .9, 12], ['a', .9, .8, .35, .95, .9, 0]];
const ARP = [0, 2, 1, 3, 2, 4, 3, 1, 0, 3, 2, 4, 1, 3, 2, 1], ACC = [1, .35, .6, .4, .8, .35, .65, .45];

export class Sound {
  constructor(ctx) {
    const c = this.c = ctx || new AudioContext(), t = c.currentTime, G = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, FL = (type, f, q, to) => { const F = c.createBiquadFilter(); F.type = type; F.frequency.value = f; F.Q.value = q; if (to) F.connect(to); return F; };
    this.out = G(0); this.out.gain.linearRampToValueAtTime(.9, t + 2.5); const lim = c.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 5; lim.attack.value = .006; lim.release.value = .22; this.out.connect(lim).connect(c.destination);
    let sd = 7; this.r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    // 空旷的混响和回声
    const n = floor(c.sampleRate * 3.4), ir = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let l = 0; for (let i = 0; i < n; i++) { l += ((this.r() * 2 - 1) - l) * (.5 - .4 * i / n); d[i] = l * pow(1 - i / n, 2.6) * min(1, i / 700); } }
    this.rev = c.createConvolver(); this.rev.buffer = ir; this.rev.connect(G(.8, this.out)); this.dly = c.createDelay(2); this.dly.delayTime.value = BEAT * .75; const fb = G(.34), df = FL('lowpass', 2300, .4, this.out); this.dly.connect(fb).connect(this.dly); this.dly.connect(df); this.dly.connect(G(.4, this.rev));
    // 风
    const nb = this.nb = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = nb.getChannelData(0), wn = this.wn = c.createBuffer(1, c.sampleRate, c.sampleRate), w = wn.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * .97 + (this.r() * 2 - 1) * .06; d[i] = b * 3; } for (let i = 0; i < w.length; i++) w[i] = this.r() * 2 - 1;
    const mkw = (type, f, q) => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; s.playbackRate.value = .8 + this.r() * .4; const g = G(0, this.out), F = FL(type, f, q, g); s.connect(F); s.start(); return { F, g }; };
    this.w1 = mkw('lowpass', 400, .3); this.w2 = mkw('bandpass', 900, 2.2); this.w3 = mkw('bandpass', 240, 3);
    // 拨弦：飞得越快越亮
    this.air = FL('lowpass', 2400, .3, this.out); this.air.connect(G(.3, this.rev)); this.air.connect(G(.26, this.dly)); this.str = {};
    // 弦乐：两组轮流，换和弦时一组淡出一组淡入
    this.pf = FL('lowpass', 760, .4, this.out); this.pf.connect(G(.7, this.rev)); this.pads = [0, 1].map(() => { const g = G(0, this.pf), o = [[0, -6], [0, 7], [1, -6], [1, 7], [2, -6], [2, 7], [3, -6], [3, 7]].map(([i, dt]) => { const q = c.createOscillator(); q.type = 'sawtooth'; q.detune.value = dt + i; q.connect(g); q.start(); q.i = i; return q; }); return { g, o }; }); this.pk = 0;
    // 笛子：一条连着的音，带气声和慢慢起来的颤音
    const L = this.lead = { g: G(0), f: FL('lowpass', 1900, .5) }; L.o = ['triangle', 'sine'].map((ty, i) => { const o = c.createOscillator(); o.type = ty; o.frequency.value = 440; o.connect(G(i ? .22 : 1, L.g)); o.start(); return o; }); const vib = c.createOscillator(); vib.frequency.value = 5.1; L.v = G(0); vib.connect(L.v); for (const o of L.o) L.v.connect(o.detune); vib.start(); const br = c.createBufferSource(); br.buffer = wn; br.loop = true; L.b = FL('bandpass', 1500, 3, G(.05, L.g)); br.connect(L.b); br.start(); L.g.connect(L.f).connect(G(.8, this.out)); L.f.connect(G(.75, this.rev)); L.f.connect(G(.3, this.dly));
    this.n = 0; this.nt = t + .9; this.bar = 0; this.part = this.want = 0; this.song = 'a'; this.lv = [...PART[0]]; this.low = 0;
  }
  // 一根弦：预先算好一段拨弦，之后反复用
  ks(m) {
    if (this.str[m]) return this.str[m]; const c = this.c, sr = c.sampleRate, f = hz(m), P = floor(sr / f), n = floor(sr * 2.8), B = c.createBuffer(1, n, sr), y = B.getChannelData(0), T = 2.6 * pow(.5, (m - 50) / 24) + .5, g = pow(10, -3 * P / (sr * T)); let l = 0, pk = 0; const x = new Float32Array(P); for (let i = 0; i < P; i++) { l += ((this.r() * 2 - 1) - l) * .42; x[i] = l; } let mean = 0; for (const v of x) mean += v / P; const h = floor(P * .22);
    for (let i = 0; i < n; i++) { const e = i < P ? x[i] - mean - (i >= h ? x[i - h] - mean : 0) : 0; y[i] = e + (i > P ? g * .5 * (y[i - P] + y[i - P - 1]) : 0); pk = max(pk, abs(y[i])); } for (let i = 0; i < n; i++) y[i] *= min(1, (n - i) / 4000) / pk; return this.str[m] = { B, r: f * (P + .5) / sr };
  }
  pluck(m, t, v, pan = 0, to = this.air) { const c = this.c, s = c.createBufferSource(), k = this.ks(m), g = c.createGain(), p = c.createStereoPanner(); s.buffer = k.B; s.playbackRate.value = k.r; g.gain.value = v; p.pan.value = pan; s.connect(g).connect(p).connect(to); s.start(t); }
  note(type, f0, f1, t, a, d, v, to) { const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + .09); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0004, t + a + d); o.connect(g).connect(to || this.out); o.start(t); o.stop(t + a + d + .02); return g; }
  puff(t, type, f, q, d, v, pan = 0) { const c = this.c, s = c.createBufferSource(), F = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = this.wn; F.type = type; F.frequency.value = f; F.Q.value = q; p.pan.value = pan; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0004, t + d); s.connect(F).connect(g).connect(p).connect(this.out); g.connect(this.rev); s.start(t, this.r() * .8, d + .02); }
  dum(t, v) { this.note('sine', 128, 58, t, .004, .42, .5 * v); this.puff(t, 'lowpass', 420, .5, .06, .3 * v); }
  tek(t, v) { this.puff(t, 'bandpass', 1500, 1.4, .07, .2 * v, .25); this.note('sine', 330, 250, t, .002, .06, .05 * v); }
  // 点灯：顺着当时的和弦往上亮起来
  bell(k) { const t = this.c.currentTime + .03, h = this.chord(this.bar)[1]; [0, 2, 3, 4].forEach((i, j) => { const m = h[i] + 12; this.pluck(m, t + j * .11, .2, -.4 + j * .27); this.note('sine', hz(m + 12), hz(m + 12), t + j * .11, .01, 2.6, .035, this.rev); }); this.note('sine', hz(h[0] - 12), hz(h[0] - 12), t, .02, 2.4, .12); }
  bump() { this.note('sine', 120, 42, this.c.currentTime, .003, .4, .35); }
  chord(b) { const s = SONG[this.song].ch; return s[b % s.length]; }
  // 一格十六分音符
  tick(i, t) {
    const s = i % 16, L = this.lv, j = t + this.r() * .008; if (s === 0) {
      if (i) this.bar++; if (this.part !== this.want && this.bar % 2 === 0) { this.part = this.want; const S = PART[this.part][0]; if (S !== this.song) { this.song = S; this.bar = 0; } } // 每两小节才换段，不会切在乐句中间
      const h = this.chord(this.bar), P = this.pads[this.pk ^= 1], Q = this.pads[this.pk ^ 1]; for (const o of P.o) o.frequency.setValueAtTime(hz(h[1][o.i]), t); P.g.gain.cancelScheduledValues(t); P.g.gain.setTargetAtTime(.021 * L[5], t, .7); Q.g.gain.cancelScheduledValues(t); Q.g.gain.setTargetAtTime(0, t, .5);
      const bt = this.bar % 8 * 4; for (const [b, m, d] of SONG[this.song].mel) if (b >= bt && b < bt + 4 && !(i < 64)) this.sing(m, t + (b - bt) * BEAT, d * BEAT, L[4], b); }
    for (let k = 1; k < 6; k++) L[k] += (PART[this.part][k] - L[k]) * .05; const h = this.chord(this.bar);
    // 拨弦：八分音符为主，偶尔补一个十六分
    if (s % 2 === 0 || (this.r() < .16 && this.part > 0)) { const e = s >> 1, q = ARP[(e + (this.bar % 2) * 8) % 16], hi = PART[this.part][6]; if (!(this.part === 0 && s % 4 === 2 && this.r() < .5)) this.pluck(h[1][q] + hi, j, .3 * L[1] * ACC[e] * (.85 + this.r() * .3) * (s % 2 ? .5 : 1), (q - 2) * .22); }
    if (L[2] > .05) for (const [b, d, v] of [[0, 1.4, 1], [6, .5, .6], [8, 1.1, .85], [14, .4, .5]]) if (s === b) { const m = h[0] + (b === 14 ? 12 : 0); this.note('triangle', hz(m), hz(m), t, .012, d, .2 * L[2] * v); this.note('sine', hz(m), hz(m), t, .012, d, .2 * L[2] * v); }
    if (L[3] > .05) { const v = L[3] * (.85 + this.low * .3); if (s === 0) this.dum(t, v); if (s === 6 || s === 10 && this.bar % 2) this.dum(j, v * .55); if (s === 4 || s === 12) this.tek(j, v); if ((s === 7 || s === 15) && this.r() < .7) this.tek(j, v * .45); if (s % 2 === 0) this.puff(j, 'highpass', 5200, .4, .035, .035 * v * (s % 4 ? 1 : .5), -.3); }
  }
  sing(m, t, d, v, b) { const L = this.lead, g = L.g.gain, f = hz(m); for (const [i, o] of L.o.entries()) o.frequency.setTargetAtTime(f * (i ? 2 : 1), t, .018); L.b.frequency.setTargetAtTime(f * 2, t, .02); g.setTargetAtTime(.105 * v * (m > 76 ? .85 : 1), t, .06); g.setTargetAtTime(.075 * v, t + min(.35, d * .4), .25); g.setTargetAtTime(.0001, t + d * .93, .07); L.v.gain.setTargetAtTime(0, t, .03); L.v.gain.setTargetAtTime(14, t + min(.5, d * .45), .22); }
  // 每帧调一次：速度、升力、离地近不近、第几个时辰
  step(speed, lift, low, day = 0) {
    const t = this.c.currentTime, s = min(1.3, speed / 60), k = (p, v) => p.setTargetAtTime(v, t, .15); k(this.w1.g.gain, .03 + s * s * .16); k(this.w1.F.frequency, 240 + s * 1500); k(this.w2.g.gain, s * s * s * .11); k(this.w2.F.frequency, 500 + s * 1100); k(this.w3.g.gain, max(0, lift) * .05 + low * .22); k(this.air.frequency, 1500 + s * s * 2600); k(this.pf.frequency, 620 + min(20, max(0, lift)) * 28 + s * 160); this.low = low;
    this.want = ((Math.round(day) % 7) + 7) % 7; if (this.nt < t - .3) this.nt = t + .05; while (this.nt < t + .22) { this.tick(this.n++, this.nt); this.nt += BEAT / 4; }
  }
}
