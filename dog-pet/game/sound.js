// Synthesised dog breathing / panting. No audio files.
(function () {
  "use strict";
  var D = (window.Dog = window.Dog || {});

  function Breath() {
    this.ctx = null;
    this.on = true;
    this.next = 0;
  }
  Breath.prototype.start = function () {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    var ctx = (this.ctx = new AC());
    // One second of pink-ish noise, reused for every breath.
    var len = ctx.sampleRate, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0), b0 = 0, b1 = 0;
    for (var i = 0; i < len; i++) {
      var w = Math.random() * 2 - 1;
      b0 = 0.97 * b0 + w * 0.12; b1 = 0.6 * b1 + w * 0.3;
      d[i] = (b0 + b1) * 0.6;
    }
    this.noise = buf;
    this.master = ctx.createGain();
    this.master.gain.value = this.on ? 1 : 0;
    this.master.connect(ctx.destination);
    this.next = ctx.currentTime + 0.3;
    // Fur rustle: looping noise through a high band, gain follows stroke speed.
    var rs = ctx.createBufferSource();
    rs.buffer = buf; rs.loop = true;
    var hp = ctx.createBiquadFilter();
    hp.type = "bandpass"; hp.frequency.value = 3200; hp.Q.value = 0.6;
    this.rustleGain = ctx.createGain();
    this.rustleGain.gain.value = 0;
    rs.connect(hp).connect(this.rustleGain).connect(this.master);
    rs.start();
  };
  Breath.prototype.rustle = function (level) {
    if (!this.rustleGain) return;
    this.rustleGain.gain.setTargetAtTime(level * 0.09, this.ctx.currentTime, 0.06);
  };
  // Soft thump of the tail on the floor.
  Breath.prototype.thump = function (mood) {
    var ctx = this.ctx;
    if (!ctx || !this.on || ctx.state !== "running") return;
    var t = ctx.currentTime + 0.01, src = ctx.createBufferSource();
    src.buffer = this.noise;
    var lp = ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 180; lp.Q.value = 2;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.5 + 0.4 * mood, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    src.connect(lp).connect(g).connect(this.master);
    src.start(t, Math.random() * 0.5, 0.15);
  };
  // Happy whine / "嘤": a pitch glide with a little vibrato; higher and longer as k rises.
  Breath.prototype.whine = function (k) {
    var ctx = this.ctx;
    if (!ctx || !this.on || ctx.state !== "running") return;
    var t = ctx.currentTime + 0.02, dur = 0.28 + 0.25 * k;
    var o = ctx.createOscillator(), vib = ctx.createOscillator(), vg = ctx.createGain();
    o.type = "triangle";
    var f0 = 620 + 220 * k;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.linearRampToValueAtTime(f0 * 1.45, t + dur * 0.35);
    o.frequency.linearRampToValueAtTime(f0 * 1.15, t + dur);
    vib.frequency.value = 11; vg.gain.value = 18;
    vib.connect(vg).connect(o.frequency);
    var bp = ctx.createBiquadFilter();
    bp.type = "bandpass"; bp.frequency.value = 1300; bp.Q.value = 1.2;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.04);
    g.gain.setValueAtTime(0.16, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(bp).connect(g).connect(this.master);
    o.start(t); vib.start(t); o.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
  };
  Breath.prototype.setOn = function (on) {
    this.on = on;
    if (this.master) this.master.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.05);
  };
  // mood 0..1: calm slow breaths -> quick happy panting
  Breath.prototype.update = function (mood) {
    var ctx = this.ctx;
    if (!ctx || !this.on || ctx.state !== "running") return;
    while (this.next < ctx.currentTime + 0.25) {
      var pant = mood > 0.35;
      var period = pant ? 0.42 - 0.17 * mood : 2.6;
      this.breath(this.next, pant, mood, true);
      this.breath(this.next + period * (pant ? 0.48 : 0.42), pant, mood, false);
      this.next += period * (0.92 + Math.random() * 0.16);
    }
  };
  Breath.prototype.breath = function (t, pant, mood, out) {
    var ctx = this.ctx, src = ctx.createBufferSource();
    src.buffer = this.noise;
    var bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = pant ? (out ? 1150 : 900) + mood * 250 : out ? 520 : 420;
    bp.Q.value = pant ? 1.4 : 0.9;
    var g = ctx.createGain(), dur = pant ? 0.16 : 0.9, peak = pant ? 0.22 + 0.18 * mood : out ? 0.07 : 0.05;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    src.connect(bp).connect(g).connect(this.master);
    src.start(t, Math.random() * 0.5, dur + 0.05);
  };
  D.Breath = Breath;
})();
