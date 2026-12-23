// 比赛本身：场地、球、八个球员、电脑球员的脑子。不碰画面，在 Node 里也能跑。
// 场地：x 是长边（两个球门在 x=±HL），z 是短边，单位米。0 队往 +x 攻。
export const HL = 13, HW = 7.5, GW = 1.62, GH = 1.7, BX = 15.4, BZ = 8.7, BR = .125, DT = 1 / 60;
const { abs, min, max, hypot, sin, cos, atan2, exp, PI, sign } = Math;
const cl = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, sm = (a, b, v) => { v = cl((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export const wrap = (a) => { a = (a + PI) % (2 * PI); return a < 0 ? a + PI : a - PI; };
const HOME = [[-12.2, 0], [-5.2, .4], [-1.6, -4.2], [-1.6, 4.2]]; // 守门员、后腰、两个边

export class Sim {
  constructor({ seed = 1, len = 180, human = true, skill = [.8, .5] } = {}) {
    this.sd = (seed * 48271) % 2147483647 || 1; this.len = len; this.human = human; this.skill = skill; this.t = 0; this.clock = len; this.score = [0, 0]; this.ev = []; this.goals = [];
    this.P = [];
    for (let team = 0; team < 2; team++) for (let k = 0; k < 4; k++) this.P.push({ id: this.P.length, team, k, gk: k === 0, d: team ? -1 : 1, x: 0, z: 0, vx: 0, vz: 0, wx: 0, wz: 0, yaw: team ? -PI / 2 : PI / 2, ph: this.r(), act: '', at: 0, dur: 0, cool: 0, tx: 0, tz: 0, run: 0, think: this.r() * .2, trick: 0, tcool: 0, side: 1, poke: 0, face: null, aim: 0, speed: 0, pw: 0 });
    this.b = { x: 0, y: BR, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, own: null, last: null, held: 0, to: null, shot: null, since: 0 };
    this.ctl = 3; this.inp = { x: 0, z: 0, run: false, pass: 0, shoot: false, act: 0 }; this.chg = 0; this.cf = 0; this.kicker = 0; this.place(0, true); this.keep();
  }
  r() { this.sd = (this.sd * 48271) % 2147483647; return this.sd / 2147483647; }
  rn(a, b) { return a + (b - a) * this.r(); }
  say(type, o = {}) { this.ev.push({ type, t: this.t, ...o }); }
  keep() { for (const p of this.P) { p.x0 = p.x; p.z0 = p.z; p.yaw0 = p.yaw; p.ph0 = p.ph; } const b = this.b; b.x0 = b.x; b.y0 = b.y; b.z0 = b.z; }
  home(p, off) { const [x, z] = HOME[p.k]; return [p.d * (off && p.k === 1 ? -.55 : off && p.k === 3 ? -1.1 : x), off && p.k === 1 ? 0 : off && p.k === 3 ? 3.4 : z]; }
  place(team, now) { this.kicker = team; this.state = 'ready'; this.st = 0; for (const p of this.P) { [p.tx, p.tz] = this.home(p, p.team === team); if (now) { p.x = p.tx; p.z = p.tz; p.vx = p.vz = 0; p.yaw = p.d * PI / 2; } } if (now) this.spot(); }
  spot() { Object.assign(this.b, { x: 0, y: BR, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, own: null, held: 0, to: null, shot: null }); }

  step(inp) {
    this.keep(); if (inp) this.inp = inp; const b = this.b, dt = DT; this.t += dt; this.st += dt;
    for (const p of this.P) { p.cool = max(0, p.cool - dt); p.tcool = max(0, p.tcool - dt); p.trick = max(0, p.trick - dt); p.call = this.state === 'play' ? max(0, (p.call || 0) - dt) : 0; if (p.act) { p.at += dt; if (p.at >= p.dur) { const a = p.act; p.act = ''; p.at = 0; if (a === 'slide' || a === 'fall') this.go(p, 'up', .34); } } }
    if (this.state === 'play') { this.clock = max(0, this.clock - dt); if (!this.clock) { this.state = 'over'; this.st = 0; b.own = null; b.held = 0; b.shot = null; this.say('bell'); } }
    if (this.state === 'goal' && this.clock < 4) { this.clock = max(0, this.clock - dt); if (!this.clock && this.st > 3.1) { this.state = 'over'; this.st = 0; this.say('bell'); } } // 最后几秒进球：不再开球，庆祝到一半就打铃
    if (this.state === 'play') { this.brains(); this.hand(); this.ballOwn(); }
    else if (this.state === 'ready') this.ready();
    else if (this.state === 'goal') this.party();
    else if (this.state === 'over') this.leave();
    for (const p of this.P) this.move(p); this.push(); this.ball();
  }

  // —— 开球、进球、散场
  ready() {
    const b = this.b; let ok = true;
    for (const p of this.P) { const d = hypot(p.tx - p.x, p.tz - p.z); this.seek(p, p.tx, p.tz, d > 3 ? 1 : .55); if (d > .5) ok = false; if (d < .25) p.face = p.d * PI / 2; }
    if (this.st > .3 && hypot(b.x, b.z) > .02) { b.own = null; const k = min(1, DT * 4); b.x = mix(b.x, 0, k); b.z = mix(b.z, 0, k); b.y = mix(b.y, BR, k); b.vx = b.vy = b.vz = 0; } // 围观的同学把球滚回中圈
    if ((ok && this.st > .7) || this.st > 4.5) { this.spot(); const p = this.P[this.kicker * 4 + 1], q = this.P[this.kicker * 4 + 3]; this.state = 'play'; this.say('kickoff', { team: this.kicker }); b.last = p; if (this.kicker === 0) this.ctl = 3; this.kick(p, q.x - .4 * p.d, q.z, 5.5, 0, 'pass'); b.to = q; }
  }
  party() {
    const s = this.scorer;
    for (const p of this.P) {
      const C = this.cel, there = hypot(C.x - s.x, C.z - s.z) < .5 || this.st > 2.9; if (this.busy(p)) { p.wx = p.wz = 0; continue; }
      if (p === s) { if (there) { C.on = 1; p.wx = p.wz = 0; p.face = atan2(C.dx, C.dz); if (p.act !== 'cheer') this.go(p, 'cheer', 9); } else { this.seek(p, C.x, C.z, .92); if (p.act !== 'fly') this.go(p, 'fly', 9); } } // 张开手朝镜头跑过来，停下来庆祝
      else if (p.team === s.team && !p.gk) { const e = p.cs, bk = C.on ? .2 : 1.0, x = s.x - C.dx * bk + C.dz * e * 1.0, z = s.z - C.dz * bk - C.dx * e * 1.0, d = hypot(x - p.x, z - p.z); this.seek(p, x, z, d > .8 ? 1 : .8); if (C.on && d < .5) p.face = atan2(C.dx, C.dz); if (d < 1.6 || C.on ? p.act !== 'cheer' : p.act !== 'fly') this.go(p, d < 1.6 || C.on ? 'cheer' : 'fly', 9); }
      else if (p.team === s.team) { this.seek(p, p.x, p.z, 0); if (!p.act) this.go(p, 'cheer', 9); }
      else { const h = this.home(p); if (p.gk || this.st < 1.1) this.seek(p, p.x, p.z, 0); else this.seek(p, h[0], h[1], .3); if (!p.act && this.st > .25) this.go(p, 'sad', 9); } // 丢球的抱着头往回走
    }
    if (this.st > 4.3) { for (const p of this.P) { p.act = ''; p.at = 0; } this.place(1 - s.team, false); }
  }
  leave() {
    for (const p of this.P) {
      const t = this.st - 1.1 - p.id * .1; if (t < 0) { this.seek(p, p.x, p.z, 0); p.way = 0; continue; } // 从场边的空当出去，穿过跑道进楼门
      const sx = p.x > 0 ? 7.75 : -7.75, W = [[sx, -8.8], [sx, -12.6], [p.id % 2 ? .8 : -.8, -23.4], [p.id % 2 ? .8 : -.8, -26]], [x, z] = W[p.way]; if (!p.gone) this.seek(p, x, z, p.way === 3 ? .6 : 1); else p.wx = p.wz = 0; if (hypot(x - p.x, z - p.z) < .7) { if (p.way < 3) p.way++; else p.gone = true; }
      if (p.act && p.at > .5 && p.act !== 'up') p.act = '';
    }
  }

  go(p, act, dur) { p.act = act; p.at = 0; p.dur = dur; }
  busy(p) { const a = p.act; return a === 'slide' || a === 'fall' || a === 'up' || a === 'dive' || a === 'hold' || a === 'throw'; }
  top(p, run) { return (run ? 6.35 : 4.7) * (this.isMe(p) ? 1.03 : mix(.9, 1.0, this.skill[p.team])) * (this.b.own === p ? .93 : 1); }
  isMe(p) { return this.human && p.team === 0 && p.id === this.ctl; }
  seek(p, x, z, k = 1) { const dx = x - p.x, dz = z - p.z, d = hypot(dx, dz), v = min(this.top(p, k > .97) * k, d * 5); if (d < .06) { p.wx = p.wz = 0; return; } p.wx = dx / d * v; p.wz = dz / d * v; }

  // —— 跑动
  move(p) {
    const dt = DT, B = this.b; let acc = 24;
    if (p.act === 'slide') { const k = exp(-dt * 2.1); p.vx *= k; p.vz *= k; if (p.at > .45) { p.vx *= .9; p.vz *= .9; } acc = 0; }
    else if (p.act === 'fall') { p.vx *= .93; p.vz *= .93; acc = 0; } else if (p.act === 'up' || p.act === 'hold' || p.act === 'throw') { p.vx *= .8; p.vz *= .8; acc = 0; }
    else if (p.act === 'dive') { if (p.at > .42) { p.vx *= .86; p.vz *= .86; } acc = 0; } else if (p.act === 'shoot' || p.act === 'kick') acc = 9;
    if (acc) { let ax = p.wx - p.vx, az = p.wz - p.vz; const a = hypot(ax, az), m = acc * dt; if (a > m) { ax *= m / a; az *= m / a; } p.vx += ax; p.vz += az; }
    p.x += p.vx * dt; p.z += p.vz * dt; const v = hypot(p.vx, p.vz), over = this.state === 'over';
    if (!over) { const lx = max(BX - .3, abs(p.x0)), lz = max(BZ - .25, abs(p.z0)); p.x = cl(p.x, -lx, lx); p.z = cl(p.z, -lz, lz); }
    let want = p.yaw, rate = 11;
    if (p.act === 'dive' || p.act === 'slide' || p.act === 'fall') rate = 0; else if (p.act === 'shoot' || p.act === 'kick' || p.act === 'throw' || p.act === 'hold') { want = p.aim; rate = 14; }
    else if (v > .9 && !(p.gk && v < 3.6)) want = atan2(p.vx, p.vz); else want = p.face !== null ? p.face : atan2(B.x - p.x, B.z - p.z);
    p.face = null; if (over && this.st < 1.1) want = atan2(4 - p.x, -20 - p.z);
    const turn = wrap(want - p.yaw), m = rate * dt * (.35 + min(1, abs(turn))); p.yaw += cl(turn, -m, m);
    p.ph += v * dt / mix(.95, 2.15, sm(.6, 6.2, v)); p.speed = v; // 一个完整的左右脚循环走多远
  }
  push() { const P = this.P; for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) { const a = P[i], b = P[j], dx = b.x - a.x, dz = b.z - a.z, d = hypot(dx, dz), R = a.act === 'fall' || b.act === 'fall' ? .45 : .62; if (d < R && d > 1e-4) { const k = (R - d) / d / 2 * .6; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; } } }

  // —— 球
  kick(p, tx, tz, spd, up, how, curve = 0) {
    const b = this.b, dx = tx - b.x, dz = tz - b.z, d = hypot(dx, dz) || 1; this.kt = this.t; b.vx = dx / d * spd; b.vz = dz / d * spd; b.vy = up; b.spin = curve; b.own = null; b.held = 0; b.last = p; b.to = null; b.shot = null; p.cool = .38; p.aim = atan2(dx, dz); p.pw = spd;
    this.go(p, how === 'shoot' ? 'shoot' : how === 'throw' ? 'throw' : 'kick', how === 'shoot' ? .5 : .34); this.say(how, { p: p.id, v: spd, x: b.x, z: b.z });
  }
  bump(px, pz, R, k) { const b = this.b, dx = b.x - px, dz = b.z - pz, d = hypot(dx, dz) || 1e-4; if (d >= R) return 0; const nx = dx / d, nz = dz / d, vn = b.vx * nx + b.vz * nz; b.x = px + nx * R; b.z = pz + nz * R; if (vn < 0) { b.vx -= nx * vn * k; b.vz -= nz * vn * k; } return max(1e-6, -vn); }
  ball() {
    const b = this.b, dt = DT; if (b.own || (this.state === 'ready' && this.st > .3)) return; const y0 = b.y, x0 = b.x, z0 = b.z;
    b.vy -= 11.5 * dt; const v = hypot(b.vx, b.vz), air = b.y > BR + .02;
    if (b.spin && v > 2) { const a = b.spin * dt, c = cos(a), s = sin(a), vx = b.vx; b.vx = vx * c - b.vz * s; b.vz = vx * s + b.vz * c; b.spin *= .985; }
    const k = exp(-(air ? .12 : .42 + 1.5 / max(1, v * .8)) * dt); b.vx *= k; b.vz *= k; if (!air && v < .25) { b.vx *= .9; b.vz *= .9; }
    b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt;
    if (b.y < BR) { b.y = BR; if (b.vy < -1.1) { this.say('bounce', { v: -b.vy, x: b.x, z: b.z }); b.vy *= -.6; b.vx *= .93; b.vz *= .93; } else b.vy = 0; }
    // 两只书包当门柱，后面还有篮球架的柱子
    for (const sx of [-1, 1]) {
      if (b.y < .52) for (const sz of [-1, 1]) { const h = this.bump(sx * HL, sz * (GW + .16), .24 + BR, 1.45); if (h > 1.5) this.say('bag', { x: sx * HL, z: sz * (GW + .16), v: h, i: (sx > 0 ? 2 : 0) + (sz > 0 ? 1 : 0) }); }
      if (b.y < 3) { const h = this.bump(sx * (HL + 1.55), 0, .13 + BR, 1.6); if (h > 1) this.say('pole', { v: h, x: sx * (HL + 1.55) }); }
    }
    // 从两只书包中间、不超过一人高穿过去就算进
    if (this.state === 'play' && abs(b.x) > HL && abs(x0) <= HL + .001) { const team = b.x > 0 ? 0 : 1, q = (HL - abs(x0)) / max(1e-6, abs(b.x) - abs(x0)), z = mix(z0, b.z, q), y = mix(y0, b.y, q); if (abs(z) < GW) { if (y < GH) this.goal(team); else this.say('high', { team }); } else if (b.shot) this.say('wide', { team }); }
    if (abs(b.x) > BX) { b.x = sign(b.x) * BX; if (abs(b.vx) > 1.5) this.say('fence', { v: abs(b.vx), x: b.x, z: b.z }); b.vx *= -.32; b.vz *= .7; }
    if (abs(b.z) > BZ) { b.z = sign(b.z) * BZ; if (abs(b.vz) > 1.5) this.say('fence', { v: abs(b.vz), x: b.x, z: b.z, side: 1 }); b.vz *= -.46; b.vx *= .85; }
  }
  goal(team) {
    this.score[team]++; const b = this.b, l = b.last && b.last.team === team && !b.last.gk ? b.last : this.P.filter((p) => p.team === team && !p.gk).sort((p, q) => hypot(p.x - b.x, p.z - b.z) - hypot(q.x - b.x, q.z - b.z))[0];
    this.scorer = l; this.state = 'goal'; this.st = 0; b.own = null; b.held = 0; b.vx *= .55; b.vz *= .55; this.goals.push({ team, p: l.id, t: this.t }); for (const p of this.P) if (!this.busy(p)) p.act = ''; this.chg = 0; this.q1 = '';
    const ez = cl(max(l.z + 1.5, 4.9), 4.9, 6.2), dz = ez - l.z, dx = max(1.6, 5 * 5 - dz * dz > 0 ? Math.sqrt(25 - dz * dz) : 0), C = this.cel = { x: cl(l.x - l.d * min(dx, 4.6), -9.5, 9.5), z: ez, on: 0 }, L = hypot(C.x - l.x, C.z - l.z) || 1; C.dx = (C.x - l.x) / L * .75; C.dz = (C.z - l.z) / L + .55; { const n = hypot(C.dx, C.dz); C.dx /= n; C.dz /= n; } const M = this.P.filter((p) => p.team === team && !p.gk && p !== l), side = (p) => (p.x - l.x) * C.dz - (p.z - l.z) * C.dx; M.sort((a, b) => side(a) - side(b)); M.forEach((p, i) => { p.cs = i ? 1 : -1; });
    this.say('goal', { team, p: l.id });
  }

  // —— 谁拿到球
  own(p) { const b = this.b, was = b.last; b.own = p; b.to = null; b.shot = null; b.vy = 0; b.since = this.t; if (was !== p) p.think = this.rn(.12, .3) * (1.4 - this.skill[p.team]); b.last = p; if (this.human && p.team === 0) this.ctl = p.id; if (!was || was.team !== p.team) this.say('take', { p: p.id }); }
  foot(p, f = .34) { return [p.x + sin(p.yaw) * f, p.z + cos(p.yaw) * f]; }
  ballOwn() {
    const b = this.b, dt = DT, o = b.own;
    if (o && b.held) { b.held += dt; const [x, z] = this.foot(o, .26); b.x = mix(b.x, x, .35); b.z = mix(b.z, z, .35); b.y = mix(b.y, .78, .25); b.vx = o.vx; b.vz = o.vz; b.vy = 0; if (b.held > 1.15) this.clear(o); return; }
    if (o) {
      if (this.busy(o)) { b.own = null; b.vx = o.vx * .6; b.vz = o.vz * .6; o.cool = .5; return; }
      // 带球：一步一趟，趟出去再追上
      const v = o.speed, q = (o.ph * 2) % 1, lead = .36 + (v > 1 ? (v > 5 ? .5 : .3) * (1 - abs(q * 2 - .5) / 1.5) * v / 5.5 : 0), sw = o.trick ? sin((.42 - o.trick) / .42 * PI) * .34 * o.side : sin(o.ph * 2 * PI) * .05, hx = sin(o.yaw), hz = cos(o.yaw), k = 1 - exp(-dt * 17);
      const nx = mix(b.x + o.vx * dt, o.x + hx * lead + hz * sw, k), nz = mix(b.z + o.vz * dt, o.z + hz * lead - hx * sw, k); b.vx = (nx - b.x) / dt; b.vz = (nz - b.z) / dt; b.x = cl(nx, -BX, BX); b.z = cl(nz, -BZ, BZ); b.y = mix(b.y, BR, .3);
      if (abs(b.x) > HL && abs(b.z) < GW && b.x * o.d > 0) { b.vx = o.vx; b.vz = o.vz; this.goal(o.team); return; }
      for (const p of this.P) if (p.team !== o.team && !p.cool && !this.busy(p) && !o.trick && this.t - b.since > .22 && hypot(b.x - p.x, b.z - p.z) < .52) {
        const back = ((p.x - o.x) * hx + (p.z - o.z) * hz) < 0 ? .25 : 1, chance = (this.isMe(p) ? 3.4 : mix(1.1, 3.4, this.skill[p.team])) * back * (p.poke > 0 ? 3 : 1) * (this.isMe(o) ? .5 : 1);
        if (this.r() < chance * dt) { o.cool = .45; if (this.r() < .22) this.go(o, 'trip', .45); this.say('steal', { p: p.id, x: b.x, z: b.z }); this.own(p); return; }
      }
      return;
    }
    // 没人控球：谁先够到
    const v = hypot(b.vx, b.vz), snap = b.last && v > 8 && this.t - this.kt < .2; let p = null, bd = 9; // snap：刚踢出来的快球，贴身的人来不及反应，除非正好打在身上
    for (const q of this.P) { if (q.cool || (this.busy(q) && q.act !== 'dive')) continue; const [fx, fz] = this.foot(q, .3), d = min(hypot(b.x - q.x, b.z - q.z), hypot(b.x - fx, b.z - fz) + .06), R = q.gk && this.box(q) ? (q.act === 'dive' ? mix(.5, .8, this.skill[q.team]) : snap ? .26 : v > 8 ? mix(.34, .5, this.skill[q.team]) : .6) : q === b.to ? .72 : snap && q.team !== b.last.team ? .27 : .5; if (d < R && d < bd && b.y < (q.gk ? 1.75 : 1.02)) { p = q; bd = d; } }
    if (!p) { for (const q of this.P) if (!q.gk && !q.cool && !this.busy(q) && b.y > 1.0 && b.y < 1.75 && b.vy < 1.5 && hypot(b.x - q.x, b.z - q.z) < .5) { this.header(q); return; } return; }
    if (p.gk && this.box(p)) { // 守门员：漏掉、挡出去，或者抱住
      if (p.act === 'dive' && this.r() < .2) { p.cool = .3; return; }
      if (v > this.rn(11, 15) || (p.act === 'dive' && this.r() < .45)) { b.vx = p.d * (v * .3 * this.r() + 1.2); b.vz = (b.z > p.z ? 1 : -1) * v * this.rn(.2, .42); b.vy = this.rn(1.5, 3.6); p.cool = .5; b.last = p; b.shot = null; this.say('save', { p: p.id, hard: 1 }); if (!p.act) this.go(p, 'block', .4); }
      else { this.own(p); b.held = .01; p.aim = p.d * PI / 2; this.go(p, 'hold', 1.4); this.say('save', { p: p.id }); } return;
    }
    const rel = hypot(b.vx - p.vx, b.vz - p.vz);
    if (rel > 9.5 && p !== b.to && this.r() < .6) { b.vx = b.vx * .25 + p.vx * .5 + this.rn(-1.5, 1.5); b.vz = b.vz * .25 + p.vz * .5 + this.rn(-1.5, 1.5); b.vy = this.rn(.5, 2.4); p.cool = .3; b.last = p; b.shot = null; this.say('block', { p: p.id, v: rel }); return; }
    if (rel > 4) { this.say('trap', { p: p.id, v: rel }); if (!p.act) this.go(p, 'trap', .22); } this.own(p);
  }
  box(p) { return abs(p.x) > HL - 3.6 && p.x * p.d < 0 && abs(p.z) < 3.4; }
  header(p) {
    if (abs(p.d * HL - p.x) < 6) { this.kick(p, p.d * HL, this.shotAim(p, 0), this.rn(8, 10), this.rn(-.5, 1), 'head'); this.b.shot = { team: p.team, t: this.t }; }
    else { const m = this.bestMate(p, null); this.kick(p, m ? m.x : p.x + p.d * 4, m ? m.z : p.z, 6.5, 1.2, 'head'); if (m) this.b.to = m; } this.go(p, 'head', .42);
  }
  clear(p) { const m = this.bestMate(p, null), b = this.b, [x, z] = this.foot(p, .5); b.x = x; b.z = z; const d = m ? hypot(m.x - x, m.z - z) : 6, lob = d > 7; this.kick(p, m ? m.x + m.vx * .3 : p.x + p.d * 7, m ? m.z + m.vz * .3 : 0, lob ? min(12, d * .95 + 1.5) : min(9.5, 4.2 + d * .72), lob ? 4.2 : .9, 'throw'); b.y = .8; if (m) { b.to = m; if (this.human && p.team === 0) this.ctl = m.id; } }

  // —— 传球、射门的选择
  lane(p, x, z, team) { let m = 9; const dx = x - p.x, dz = z - p.z, L = hypot(dx, dz) || 1; for (const q of this.P) if (q.team !== team) { const t = ((q.x - p.x) * dx + (q.z - p.z) * dz) / L; if (t > -.2 && t < L + .4) m = min(m, abs((q.x - p.x) * dz - (q.z - p.z) * dx) / L - t * .09); } return m; }
  bestMate(p, dir) {
    let best = null, bs = -99;
    for (const q of this.P) { if (q.team !== p.team || q === p || q.gk || this.busy(q)) continue; const dx = q.x - p.x, dz = q.z - p.z, d = hypot(dx, dz); if (d < 1.4) continue; let near = 9; for (const e of this.P) if (e.team !== p.team) near = min(near, hypot(e.x - q.x, e.z - q.z)); let s = min(1.4, this.lane(p, q.x + q.vx * .35, q.z + q.vz * .35, p.team)) * 1.6 + min(near, 3) * .5 + dx * p.d * .11 - abs(d - 6) * .07; if (dir) s += (dx * dir[0] + dz * dir[1]) / d * 3 + min(.6, this.lane(p, q.x, q.z, p.team)) * 2.2; q.ps = s; if (s > bs) { bs = s; best = q; } }
    return best;
  }
  pass(p, dir) {
    const m = this.bestMate(p, dir), b = this.b; if (!m) return false; const d = hypot(m.x - b.x, m.z - b.z), sp = cl(5.4 + d * .82, 6.6, 13.5), t = d / (sp * .8), tx = cl(m.x + m.vx * t * .82, -HL + .4, HL - .2), tz = cl(m.z + m.vz * t * .82, -HW, HW), lob = this.lane(p, tx, tz, p.team) < .42 && d > 4.2, e = (1 - this.skill[p.team]) * .05 * d;
    this.kick(p, tx + this.rn(-e, e), tz + this.rn(-e, e), lob ? cl(d * .98, 5.5, 12) : sp, lob ? cl(d * .62, 3.6, 5.6) : .3, 'pass'); b.to = m; if (this.human && p.team === 0) this.ctl = m.id; return true;
  }
  shotAim(p, bias) { const g = this.P[(1 - p.team) * 4]; return (bias ? sign(bias) : g.z > .15 ? -1 : g.z < -.15 ? 1 : this.r() < .5 ? -1 : 1) * (GW - .32); }
  shoot(p, pw, bias) {
    const b = this.b, gx = p.d * HL, d = hypot(gx - b.x, b.z); let press = 9; for (const q of this.P) if (q.team !== p.team && !q.gk) press = min(press, hypot(q.x - p.x, q.z - p.z));
    const e = (this.isMe(p) ? .12 : mix(.8, .2, this.skill[p.team])) * (1 + max(0, d - 5) * .13) * (press < 1.1 ? 1.45 : 1) * (.7 + pw * .75), sp = mix(9.5, 17.5, pw), z = this.shotAim(p, bias) + (this.r() + this.r() - 1) * e * 1.6, y = mix(.15, 1.15, pw) + (this.r() + this.r() - 1) * e * 1.3, t = d / sp;
    this.kick(p, gx, z, sp, cl((y - BR) / t + .5 * 11.5 * t, .2, 6.2), 'shoot', this.rn(-.12, .12)); b.shot = { team: p.team, t: this.t, z };
  }
  trickGo(p) { if (p.tcool || this.busy(p)) return; p.trick = .42; p.tcool = 1.5; let s = 0; for (const q of this.P) if (q.team !== p.team) { const dx = q.x - p.x, dz = q.z - p.z; if (hypot(dx, dz) < 2.6) s += dx * cos(p.yaw) - dz * sin(p.yaw); } p.side = s > 0 ? -1 : 1; const c = cos(p.yaw), n = sin(p.yaw), k = p.side * 3.4; p.vx = n * 5.2 + c * k; p.vz = c * 5.2 - n * k; this.say('trick', { p: p.id }); }
  slide(p, dx, dz) { if (this.busy(p) || p.cool) return; const l = hypot(dx, dz) || 1; p.yaw = atan2(dx, dz); p.vx = dx / l * 7.4; p.vz = dz / l * 7.4; p.hit = 0; this.go(p, 'slide', .62); this.say('slide', { p: p.id, x: p.x, z: p.z }); }
  slides() {
    const b = this.b;
    for (const p of this.P) {
      p.poke = max(0, p.poke - DT); if (p.act !== 'slide' || p.at > .5) continue; const [x, z] = this.foot(p, .5), o = b.own;
      if (!p.hit && b.y < .6 && !b.held && hypot(b.x - x, b.z - z) < .5 && !(o && (o.team === p.team || o.trick))) { p.hit = 1; b.own = null; b.vx = p.vx * .75 + this.rn(-1, 1); b.vz = p.vz * .75 + this.rn(-1, 1); b.vy = 1.4; b.last = p; b.shot = null; if (o) o.cool = .6; this.say('tackle', { p: p.id, x: b.x, z: b.z }); }
      for (const q of this.P) if (q.team !== p.team && !this.busy(q) && !q.gk && !q.trick && hypot(q.x - x, q.z - z) < .42) { this.go(q, 'fall', .85); q.vx = p.vx * .5 + q.vx * .4; q.vz = p.vz * .5 + q.vz * .4; q.cool = 1; if (b.own === q) { b.own = null; b.vx = p.vx * .6; b.vz = p.vz * .6; } this.say('trip', { p: q.id }); }
    }
  }

  // —— 人控制的那个
  hand() {
    this.slides(); if (!this.human) return; const I = this.inp, b = this.b, p = this.P[this.ctl], l = hypot(I.x, I.z), m = min(1, l), ix = l > 1 ? I.x / l : I.x, iz = l > 1 ? I.z / l : I.z, mine = b.own === p, foe = !b.own || b.own.team === 1;
    if (!this.busy(p) && !b.held) {
      const v = this.top(p, I.run); if (m > .12) { p.wx = ix * v; p.wz = iz * v; } else p.wx = p.wz = 0;
      if (b.to === p && !b.own) { this.seek(p, ...this.meet(p), 1); p.wx += ix * 1.1; p.wz += iz * 1.1; } // 传给自己的球自动迎上去，推方向只是微调
      else if (!b.own && !b.to && m < .12 && hypot(b.x - p.x, b.z - p.z) < 2.5) this.seek(p, b.x + b.vx * .2, b.z + b.vz * .2, .9);
    }
    const dir = m > .3 ? [ix / m, iz / m] : [sin(p.yaw), cos(p.yaw)], dx = b.x - p.x, dz = b.z - p.z, d = hypot(dx, dz);
    // 球还在路上就能先按：接到球直接传出去，或者蓄好力直接打门
    const wait = b.to === p && !b.own; if (wait) { if (I.pass) { this.q1 = 'pass'; I.pass = 0; } if (I.shoot) { this.chg = min(1, this.chg + DT / .75); this.q1 = 'shoot'; } } else if (!mine) this.q1 = '';
    if (mine && this.q1) { const q = this.q1; this.q1 = ''; if (q === 'pass') { this.pass(p, dir); this.chg = 0; return; } if (!I.shoot && this.chg) { this.shoot(p, max(.25, this.chg), abs(iz) > .3 ? iz : 0); this.chg = 0; return; } }
    if (I.pass) { if (mine) this.pass(p, dir); else if (foe) this.swap(); I.pass = 0; }
    if (I.act) { if (mine) this.trickGo(p); else if (foe) { if (d < 1.25) p.poke = .35; else if (d < 4) this.slide(p, dx + b.vx * .22, dz + b.vz * .22); else this.slide(p, dir[0], dir[1]); } I.act = 0; }
    if (mine) { if (I.shoot) this.chg = min(1, this.chg + DT / .75); else if (this.chg) { this.shoot(p, this.chg, abs(iz) > .3 ? iz : 0); this.chg = 0; } }
    else if (!wait) { if (I.shoot && !this.chg && b.own && b.own.team === 1) { if (d < 4) this.slide(p, dx + b.vx * .22, dz + b.vz * .22); this.chg = .001; } if (!I.shoot) this.chg = 0; }
    this.cf = max(0, this.cf - DT); if (foe && !this.cf && m < .2) { const c = this.near(0), a = this.P[c]; if (c !== this.ctl && !this.busy(a) && hypot(a.x - b.x, a.z - b.z) + 2 < d) { this.ctl = c; this.cf = .8; } } // 离球太远又没在推方向时，自动换到更近的人
  }
  near(team, not) { const b = this.b; let best = team * 4 + 1, bd = 99; for (const p of this.P) if (p.team === team && !p.gk && p.id !== not) { const d = hypot(p.x - b.x - b.vx * .25, p.z - b.z - b.vz * .25) + (this.busy(p) ? 5 : 0); if (d < bd) { bd = d; best = p.id; } } return best; }
  swap() { this.ctl = this.near(0, this.ctl); this.cf = 1; }

  // —— 电脑
  meet(p) { const b = this.b, v = this.top(p, true); let { x, z, vx, vz } = b; for (let t = 0; t < 2.4; t += .1) { if (hypot(x - p.x, z - p.z) < v * t + .3) break; const k = exp(-(.42 + 1.5 / max(1, hypot(vx, vz) * .8)) * .1); vx *= k; vz *= k; x += vx * .1; z += vz * .1; if (abs(z) > BZ) vz *= -.5; if (abs(x) > BX) vx *= -.3; } return [cl(x, -BX + .4, BX - .4), cl(z, -BZ + .3, BZ - .3)]; }
  brains() {
    const b = this.b, o = b.own, ch = [0, 1].map((t) => { let best = null, bd = 99; for (const p of this.P) if (p.team === t && !p.gk && !this.busy(p)) { const [x, z] = this.meet(p), d = hypot(x - p.x, z - p.z) - (p === b.to ? 3 : 0) - (p === this['last' + t] ? .7 : 0); if (d < bd) { bd = d; best = p; } } this['last' + t] = best; return best; });
    // 玩家自己去追的时候，离球最近的队友也会上去帮着堵；对面拿球时不会全场都等着你一个人防
    let aid = null; if (this.human && !b.held && !(o && o.team === 0) && !(b.to && b.to.team === 0)) { let bd = 9; for (const p of this.P) if (p.team === 0 && !p.gk && !this.isMe(p) && !this.busy(p)) { const d = hypot(b.x - p.x, b.z - p.z) - (p === this.aid ? .8 : 0); if (d < bd) { bd = d; aid = p; } } } this.aid = aid;
    for (const p of this.P) {
      if (this.busy(p)) { p.wx = p.wz = 0; continue; } if (this.isMe(p)) continue; if (p.gk) { this.goalie(p); continue; }
      if (b.held && o && o.team !== p.team) { const [hx, hz] = this.home(p), k = p.k === 1 ? 0 : .5; this.seek(p, mix(hx, 0, k), hz, .75); continue; } // 对方守门员抱着球：都退开，别围着人家
      const sk = this.skill[p.team]; if (!o && b.last && b.last.team !== p.team && this.t - (this.kt || -9) < mix(.5, .12, sk)) continue; // 球踢出去以后，对面要愣一下才反应过来
      const att = (o || b.to || b.last || p).team === p.team;
      if (p === aid && o) { this.press(p, o, sk); continue; } if (p === aid && hypot(b.x - p.x, b.z - p.z) < 5) { this.seek(p, ...this.meet(p), 1); continue; }
      if (o === p) this.carry(p, sk); else if (!o && (ch[p.team] === p || b.to === p)) this.seek(p, ...this.meet(p), 1);
      else if (att) this.support(p, o || b.to || b.last || p); else if (o && ch[p.team] === p) this.press(p, o, sk); else this.mark(p, o);
    }
  }
  support(p, o) {
    p.think -= DT;
    if (p.think <= 0 || p.sx === undefined) {
      p.think = this.rn(.35, .6); let bs = -99; const mates = this.P.filter((q) => q.team === p.team && !q.gk && q !== p && q !== o), fx = p.k === 1 ? -3 : 2.4, fz = p.k === 2 ? -4.6 : p.k === 3 ? 4.6 : 0;
      for (let i = 0; i < 12; i++) {
        const x = cl(o.x + p.d * (fx + this.rn(-3, 4)), -HL + 2, HL - 1.2), z = cl(fz * .8 + this.rn(-2.6, 2.6) + o.z * .12, -HW + .8, HW - .8); let near = 9, sp = 9; for (const e of this.P) if (e.team !== p.team) near = min(near, hypot(e.x - x, e.z - z)); for (const m of mates) sp = min(sp, hypot((m.sx ?? m.x) - x, (m.sz ?? m.z) - z));
        const s = min(1.5, this.lane(o, x, z, p.team)) * 1.5 + min(near, 3) * .7 + min(sp, 5) * .42 + x * p.d * .1 - abs(hypot(o.x - x, o.z - z) - 5.5) * .24 - hypot(p.x - x, p.z - z) * .13; if (s > bs) { bs = s; p.sx = x; p.sz = z; p.gap = near; }
      } let nr = 9; for (const e of this.P) if (e.team !== p.team) nr = min(nr, hypot(e.x - p.x, e.z - p.z)); p.call = nr > 2.1 && o === this.b.own && this.lane(o, p.x, p.z, p.team) > .7 && this.r() < .7 ? 1.1 : 0; // 没人盯着，举手要球
    }
    this.seek(p, p.sx, p.sz, hypot(p.sx - p.x, p.sz - p.z) > 3.2 ? 1 : .72);
  }
  press(p, o, sk) {
    const b = this.b, gx = -p.d * HL, d = hypot(b.x - p.x, b.z - p.z), dx = gx - b.x, dz = -b.z, l = hypot(dx, dz) || 1, gap = d > 2.4 ? .7 : .1; this.seek(p, b.x + o.vx * .24 + dx / l * gap, b.z + o.vz * .24 + dz / l * gap, 1);
    p.think -= DT; if (p.think <= 0) { p.think = this.rn(.25, .6) * (1.5 - sk * .6); if (d > 1 && d < 2.1 && !o.trick && this.r() < .1 + sk * .2 && o.speed > 4) this.slide(p, b.x + b.vx * .2 - p.x, b.z + b.vz * .2 - p.z); else if (d < 1.1) p.poke = .3; }
  }
  mark(p, o) {
    const b = this.b, gx = -p.d * HL; let q = null, bd = 99; for (const f of this.P) if (f.team !== p.team && !f.gk && f !== o) { const taken = this.P.some((m) => m.team === p.team && m !== p && !m.gk && m.mk === f.id && m.id < p.id), d = hypot(f.x - p.x, f.z - p.z) + (taken ? 6 : 0) - (p.mk === f.id ? 1.2 : 0); if (d < bd) { bd = d; q = f; } }
    if (!q) return this.seek(p, ...this.home(p)); p.mk = q.id; const x = mix(mix(q.x, gx, .28), b.x, .12), z = mix(q.z * .72, b.z, .16); this.seek(p, x, z, hypot(x - p.x, z - p.z) > 2.4 ? 1 : .78);
  }
  carry(p, sk) {
    p.think -= DT; const gx = p.d * HL, dg = hypot(gx - p.x, p.z), b = this.b; if (p.trick) return;
    if (p.think <= 0) {
      p.think = this.rn(.13, .26) * (1.7 - sk); let front = 9; for (const e of this.P) if (e.team !== p.team && !e.gk && (e.x - p.x) * p.d > -.5) front = min(front, hypot(e.x - p.x, e.z - p.z));
      const q = (1.15 - dg / 11.5) * (.4 + min(1, this.laneShot(p) + .15) * .75) * (abs(p.z) > 4.5 && abs(gx - p.x) < 3 ? .3 : 1), had = this.t - b.since; if (dg < 10 && q > .34 + this.r() * .4 && had > .25) { this.shoot(p, cl(.32 + dg * .055 + this.rn(-.12, .22), .2, 1), 0); return; }
      const m = had > .35 ? this.bestMate(p, null) : null; if (m && m.ps + (front < 1.5 ? 1.3 : 0) + (front < 2.6 ? .5 : 0) - (dg < 6 ? 1 : 0) > 3.75 + this.r() * 1.5) { this.pass(p, null); return; }
      if (front < 1.5 && !p.tcool && this.r() < .05 + sk * .12) { this.trickGo(p); return; }
      let bs = -99, dir = p.dirA || 0; for (let i = -5; i <= 5; i++) { const o = i * .3, a = atan2(-p.z * .7, gx - p.x) + o, x = p.x + cos(a) * 2.6, z = p.z + sin(a) * 2.6; let s = cos(o) * 1.1 - abs(o - dir) * .35; for (const e of this.P) if (e.team !== p.team) s -= max(0, 2.2 - hypot(e.x + e.vx * .25 - x, e.z + e.vz * .25 - z)) * .55 + max(0, 1.5 - hypot(e.x - (p.x + x) / 2, e.z - (p.z + z) / 2)) * .8; if (abs(z) > HW - .3) s -= 1.4; if (abs(x) > HL - .5 && abs(z) > GW) s -= 1.6; if (s > bs) { bs = s; p.dirA = o; p.gx = cos(a); p.gz = sin(a); } }
      p.run = front > 3.4 || (dg > 9 && front > 2.2);
    }
    const v = this.top(p, p.run); p.wx = (p.gx ?? p.d) * v; p.wz = (p.gz ?? 0) * v;
  }
  laneShot(p) { let m = 2; const dx = p.d * HL - p.x, dz = -p.z, L = hypot(dx, dz) || 1; for (const q of this.P) if (q.team !== p.team && !q.gk) { const t = ((q.x - p.x) * dx + (q.z - p.z) * dz) / L; if (t > .1 && t < L) m = min(m, abs((q.x - p.x) * dz - (q.z - p.z) * dx) / L); } return m; }
  goalie(p) {
    const b = this.b, gx = -p.d * HL, sk = this.skill[p.team], d = hypot(b.x - gx, b.z), s = b.shot && b.shot.team !== p.team ? b.shot : null; p.face = atan2(b.x - p.x, b.z - p.z);
    if (s && b.vx * p.d < -3) {
      const t = (p.x - b.x) / b.vx; if (t > 0 && t < 1.2 && this.t - s.t > mix(.27, .13, sk)) {
        if (s.err === undefined) s.err = (this.r() + this.r() - 1) * mix(1.15, .5, sk); const z = b.z + b.vz * t + s.err * min(1, t * 2.2), dz = z - p.z, y = b.y + b.vy * t - .5 * 11.5 * t * t;
        if (abs(z) < GW + .7) { p.face = p.d * PI / 2; if (abs(dz) > .5 && t < .42 && !p.cool) { p.vz = sign(dz) * cl(abs(dz) / max(.14, t), 2.5, 5.6); p.vx = p.d * .5; p.side = sign(dz) * p.d; p.hi = y > .9 ? 1 : 0; p.yaw = p.d * PI / 2; this.go(p, 'dive', .95); this.say('dive', { p: p.id }); return; } p.wx = 0; p.wz = sign(dz) * min(mix(2.6, 4.2, sk), abs(dz) * 9); return; }
      }
    }
    // 平时站在球和门的连线上，单刀或球滚到门前就出来
    const o = b.own; let out = o && o.team !== p.team && d < 3.4; if (!o && d < 4.2 && !s && hypot(b.vx, b.vz) < 6) { let near = 9; for (const e of this.P) if (e !== p) near = min(near, hypot(e.x - b.x, e.z - b.z)); out = near > hypot(p.x - b.x, p.z - b.z) - .2; }
    if (out) this.seek(p, b.x + b.vx * .12, b.z + b.vz * .12, .95); else { const l = max(.5, d), f = cl(1 + (d < 8 ? (8 - d) * .22 : 0), .7, 2.3); this.seek(p, gx + (b.x - gx) / l * f, cl(b.z / l * f * 1.05, -GW + .15, GW - .15), .8); }
  }
}
