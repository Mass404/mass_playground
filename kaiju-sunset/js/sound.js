// The sound of the evening: one recording that keeps in step with the story, slows down when time does, and leaves only the wind when it stops.
import * as story from './story.js';

export const FPS = 60, LEAD = .5, MARK = .1;                                                            // the file starts with a tick at MARK that nobody hears: decoders disagree about where a file begins
export const lap = (() => { const at = []; for (let s = 0; ;) { s += story.rate(s) / FPS; if (s >= story.T) return at; at.push(s); } })(); // which second of the story each frame of a lap shows
export const LENGTH = lap.length / FPS;                                                                 // a lap in real seconds; the blows that freeze the picture make it longer than the story
export function when(s) { let lo = 0, hi = lap.length; while (lo < hi) { const m = (lo + hi) >> 1; if (lap[m] < s) lo = m + 1; else hi = m; } const a = lo ? lap[lo - 1] : 0, b = lo < lap.length ? lap[lo] : story.T; return Math.max(0, (lo - 1 + (s - a) / (b - a || 1)) / FPS); }

const wrap = (d) => d - Math.round(d / LENGTH) * LENGTH, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function createSound(url) {
  let ctx = null, tape = null, zero = 0, src = null, out = null, voice = null, still = null, pos = 0, rate = 0, last = 0, pull = 0, born = 0, on = false, dead = false, flow = 1, now = 0;
  const ready = fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => new OfflineAudioContext(2, 1, 48000).decodeAudioData(b)).then((b) => {
    const d = b.getChannelData(0), n = Math.round(b.sampleRate * .3); let m = 0; for (let i = 1; i < n; i++) if (Math.abs(d[i]) > Math.abs(d[m])) m = i;
    zero = m / b.sampleRate - MARK + LEAD; tape = b;
  }).catch(() => { dead = true; });
  function open() {
    ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination); voice = ctx.createGain(); voice.connect(out);
    const n = ctx.sampleRate * 6, b = ctx.createBuffer(2, n, ctx.sampleRate), f = ctx.createBiquadFilter(), slow = ctx.createOscillator(), deep = ctx.createGain(), air = ctx.createBufferSource(); // the wind that is left when time stands still
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { y += ((Math.random() * 2 - 1) - y) * .03; d[i] = y * 2.4; } const k = ctx.sampleRate >> 1; for (let i = 0; i < k; i++) { const u = i / k; d[i] = d[i] * Math.sqrt(u) + d[n - k + i] * Math.sqrt(1 - u); } }
    f.type = 'lowpass'; f.frequency.value = 420; f.Q.value = .4; slow.frequency.value = .13; deep.gain.value = 190; slow.connect(deep).connect(f.frequency); slow.start(); air.buffer = b; air.loop = true; air.loopEnd = 5.5; still = ctx.createGain(); still.gain.value = 0; air.connect(f).connect(still).connect(out); air.start();
  }
  function play(at) { // from this place on the tape, over the last bit of what was playing
    const t = ctx.currentTime, g = ctx.createGain(); if (src) { src.g.gain.setTargetAtTime(0, t, .02); src.n.stop(t + .15); }
    const n = ctx.createBufferSource(); n.buffer = tape; n.loop = true; n.loopStart = zero; n.loopEnd = zero + LENGTH; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .03); n.connect(g).connect(voice); n.playbackRate.value = rate = Math.max(flow, .001); n.start(t, zero + at); if (!src) born = t; src = { n, g }; pos = at; last = t; pull = 0;
  }
  return {
    ready, get on() { return on; }, get dead() { return dead; }, get state() { return { ctx: ctx?.state, pos, want: when(now), off: wrap(when(now) - pos), rate, zero, loaded: !!tape }; }, tap: () => out && { ctx, out },
    turn(v = !on) { on = v; if (on && !ctx) open(); if (!ctx) return; if (on) ctx.resume(); out.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, on ? .12 : .05); },                    // call from a tap or a key
    hush(v) { if (ctx) v ? ctx.suspend() : on && ctx.resume(); },
    update(s, f) { // once a frame: where the story is, and how fast time runs
      now = s; flow = f; if (!ctx || !tape || ctx.state !== 'running') return;
      const t = ctx.currentTime, late = Math.min(.25, (ctx.baseLatency || 0) + (ctx.outputLatency || 0)), want = when(s) + late * f; pos = (pos + (t - last) * rate) % LENGTH; last = t; const off = wrap(want - pos);
      if (!src || Math.abs(off) > (t - born < .8 ? .025 : .22)) play((want + LENGTH) % LENGTH); else { pull += (clamp(off * .35 + Math.sign(off) * Math.max(0, Math.abs(off) - .03) * .8, -.03, .03) - pull) * .1; rate = f * (1 + pull); src.n.playbackRate.value = rate; }   // catch up so slowly that no bell bends
      voice.gain.setTargetAtTime(Math.min(1, f * 1.6), t, .02); still.gain.setTargetAtTime((1 - f) * .2, t, .15);
    },
  };
}
