// 骨骼和动作：全部现算，没有动作文件。跑步按步幅踩地，脚不打滑；换动作时把旧姿势的差量慢慢消掉，不会跳。
const { sin, cos, PI, sqrt, min, max, abs, exp, atan2, hypot, floor } = Math;
const cl = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, sm = (a, b, v) => { v = cl((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
// 0 髋 1 胸 2 头 3 左上臂 4 左前臂 5 左手 6 右上臂 7 右前臂 8 右手 9 左大腿 10 左小腿 11 左脚 12 右大腿 13 右小腿 14 右脚 15 头发 16 衣摆
export const A0 = .72, UA = .185, FA = .175, HIP = .6, THI = .272, SHI = .262, ANK = HIP - THI - SHI, HX = .08, SX = .135, SY = .95;
const s0 = sin(A0), c0 = cos(A0);
export const J = [[0, HIP + .03, 0], [0, .72, 0], [0, 1.045, 0], [SX, SY, 0], [SX + s0 * UA, SY - c0 * UA, 0], [SX + s0 * (UA + FA), SY - c0 * (UA + FA), 0], [-SX, SY, 0], [-SX - s0 * UA, SY - c0 * UA, 0], [-SX - s0 * (UA + FA), SY - c0 * (UA + FA), 0], [HX, HIP, 0], [HX, HIP - THI, 0], [HX, ANK, 0], [-HX, HIP, 0], [-HX, HIP - THI, 0], [-HX, ANK, 0], [0, 1.334, -.175], [0, .7, 0]];
export const NB = 17;
const rx = (a) => { const c = cos(a), s = sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; }, ry = (a) => { const c = cos(a), s = sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; }, rz = (a) => { const c = cos(a), s = sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
const mm = (a, b) => { const o = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return o; };
const mv = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => sqrt(dot(a, a)) || 1e-6, nrm = (a) => mul(a, 1 / len(a)), crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const euler = (p, y, r) => mm(mm(ry(y), rx(p)), rz(r));

// 一个姿势 = 42 个数，能直接相加相减
// 0-2 髋的位移 3-5 髋的俯仰/转/侧倾 6-8 胸 9-11 头 12-15 左臂（前摆、外展、内旋、屈肘）16-19 右臂 20-22 左脚踝 23-24 左脚俯仰/外转 25-27 右脚踝 28-29 右脚 30 膝盖外开 31-33 整个人的翻滚（俯仰、转、侧倾）34 整个人抬高 35 张嘴 36 眉毛 37 眯眼 38-39 手腕 40 41 备用
export const PN = 42;
const P0 = () => { const p = new Float32Array(PN); p[13] = p[17] = .16; p[15] = p[19] = .3; p[20] = HX + .015; p[25] = -HX - .015; p[21] = p[26] = ANK; p[24] = .16; p[29] = -.16; return p; };

// 跑步时脚的轨迹：u 0→1 是一整步。着地段贴着地往后走，腾空段先向后撩小腿、再提膝往前伸
function foot(u, st, A, lift, kick) {
  if (u < st) { const k = u / st, z = A * (1 - 2 * k); return [0, z, -.22 * (1 - sm(0, .2, k)) * min(1, A * 4) + .75 * sm(.62, 1, k) * min(1, A * 3)]; }
  const k = (u - st) / (1 - st), z = -A - kick * .22 * sin(min(1, k * 2.2) * PI) * (k < .46 ? 1 : 0) + 2 * A * sm(.06, .94, k) + .1 * A * sin(k * PI), y = lift * (sin(PI * min(1, k * 1.05)) * (1 - .34 * k) + .4 * kick * sin(PI * min(1, k * 1.9)) * (k < .53 ? 1 : 0)); return [max(0, y), z, mix(.75 + kick * .7, -.25, sm(.12, .8, k))];
}

export class Pose {
  constructor(o = {}) { this.p = P0(); this.off = new Float32Array(PN); this.key = ''; this.lean = [0, 0]; this.hv = [0, 0]; this.hair = [0, 0]; this.hs = [0, 0]; this.look = [0, 0]; this.vx = this.vz = 0; this.tilt = o.tilt || 0; this.seed = o.seed || 0; this.sway = o.sway || 1; this.ex = [0, 0, 0]; this.J = J.map((v) => [...v]); this.R = J.map(() => [1, 0, 0, 0, 1, 0, 0, 0, 1]); this.m = new Float32Array(16 * NB); }
  // q：{vx, vz, yaw, ph, act, at, dur, side, hi, trick, pw, ready} 都是世界坐标；look：想看的点（相对脚底的本地坐标）；t：总时间
  step(q, look, t, dt) {
    const v = hypot(q.vx, q.vz), c = cos(q.yaw), s = sin(q.yaw), fv = q.vx * s + q.vz * c, sv = q.vx * c - q.vz * s; // 本地速度：前、左
    const ax = dt > 0 ? (q.vx - this.vx) / dt : 0, az = dt > 0 ? (q.vz - this.vz) / dt : 0; this.vx = q.vx; this.vz = q.vz; const fa = cl(ax * s + az * c, -26, 26), sa = cl(ax * c - az * s, -26, 26), kk = 1 - exp(-dt * 9); this.lean[0] += (fa - this.lean[0]) * kk; this.lean[1] += (sa - this.lean[1]) * kk;
    const p = P0(), run = sm(.35, 1.5, v), fast = sm(2.2, 6, v), T = t + this.seed * 7.3, br = sin(T * 2.1), ty = 2 * PI * q.ph, dx = v > .1 ? sv / v : 0, dz = v > .1 ? fv / v : 1;
    // 站着：重心来回换，微微屈膝
    const w = sin(T * .8 + this.seed) * .018, rd = q.ready ? 1 : .35; p[0] = w * (1 - run); p[1] = (-.012 - .035 * rd + br * .004 + (q.ready ? abs(sin(T * 5.2)) * .012 : 0)) * (1 - run); p[5] = w * 1.6 * (1 - run); p[6] = (.05 + .1 * rd + br * .012) * (1 - run); p[20] += (.03 + .03 * rd) * (1 - run); p[25] -= (.03 + .03 * rd) * (1 - run); p[12] = p[16] = (.08 + .12 * rd) * (1 - run); p[13] = p[17] = .16 + (.14 * rd + br * .012) * (1 - run); p[15] = p[19] = .3 + .5 * rd * (1 - run);
    if (run > 0) { // 跑
      const cyc = mix(.95, 2.15, sm(.6, 6.2, v)), st = min(.62, .7 / cyc) * mix(1, .92, fast), A = cyc * st / 2 * run, lift = mix(.07, .17, fast) * run, kick = fast * run;
      for (const [i, u0, sx] of [[20, 0, 1], [25, .5, -1]]) { const u = ((q.ph + u0) % 1 + 1) % 1, [y, z, a] = foot(u, st, A, lift, kick); p[i] = sx * mix(HX + .015, HX - .03, fast) + dx * z; p[i + 1] = ANK + y + (a > 0 ? .055 * min(1, a) : 0); p[i + 2] = dz * z; p[i + 3] = a * dz * run; p[i + 4] = sx * .1; }
      const b2 = cos(ty * 2 - .5), sw = sin(ty + .5); p[1] += (-.028 + b2 * mix(.012, .034, fast)) * run - .02 * fast; p[3] += mix(.03, .2, fast) * run; p[4] += -sw * mix(.08, .22, fast) * run * dz; p[5] += cos(ty) * .05 * run; p[6] += mix(.03, .13, fast) * run; p[7] += sw * mix(.16, .5, fast) * run * dz; p[8] += -cos(ty) * .05 * run; p[9] -= mix(.04, .24, fast) * run; p[10] += -sw * mix(.08, .26, fast) * run * dz;
      const am = mix(.42, .95, fast) * run; p[12] += -sw * am * dz + .1 * fast; p[16] += sw * am * dz + .1 * fast; p[13] += (.05 + .1 * fast) * run; p[17] += (.05 + .1 * fast) * run; p[15] = mix(p[15], mix(.75, 1.5, fast) - sw * .3 * dz, run); p[19] = mix(p[19], mix(.75, 1.5, fast) + sw * .3 * dz, run); p[14] = .22 * fast; p[18] = .22 * fast;
    }
    p[3] += cl(this.lean[0] * .0125, -.26, .2); p[5] -= cl(this.lean[1] * .017, -.34, .34); p[8] += cl(this.lean[1] * .006, -.1, .1); p[0] += cl(this.lean[1] * .003, -.05, .05); p[30] = .1;
    if (q.trick > 0) { const k = sin(PI * cl(1 - q.trick / .42, 0, 1)); p[5] -= q.side * .3 * k; p[7] += q.side * .55 * k; p[13] += .5 * k; p[17] += .5 * k; p[1] -= .06 * k; }
    { const k = this.cal = (this.cal || 0) + ((q.call && !q.act ? 1 : 0) - (this.cal || 0)) * (1 - exp(-dt * 9)); if (k > .01) { p[12] = mix(p[12], 2.7, k); p[13] = mix(p[13], .22 + .16 * sin(T * 9), k); p[15] = mix(p[15], .2, k); p[35] = max(p[35], .7 * k); p[36] = max(p[36], .7 * k); } } // 举手要球
    this.act(p, q, t);
    // 眼睛和头跟着球走
    const lx = look ? atan2(look[0], look[2]) : 0, d = look ? hypot(look[0], look[2]) : 1, ly = look ? atan2(1.2 - look[1], max(.5, d)) : 0, on = q.act === 'fall' || q.act === 'slide' || q.act === 'dive' ? .3 : q.act === 'sad' ? .2 : 1, hk = 1 - exp(-dt * 8), body = p[4] + p[7] + p[32]; let ty2 = cl(lx - body, -1.15, 1.15) * on; if (abs(lx) > 2.2) ty2 *= .3; this.look[0] += (ty2 - this.look[0]) * hk; this.look[1] += (cl(ly - .12, -.35, .6) * on - this.look[1]) * hk; p[10] = p[10] * .4 + this.look[0] * .85; p[9] += this.look[1] * .75; this.eye = [cl(lx - body - this.look[0] * .85, -.6, .6), cl(ly - this.look[1], -.4, .4)];
    // 换动作时接上旧姿势
    const key = q.act; if (key !== this.key) { const jump = this.key !== null; for (let i = 0; i < PN; i++) this.off[i] = jump ? this.p[i] - p[i] : 0; this.key = key; } const dk = exp(-dt * (q.act === 'shoot' || q.act === 'kick' ? 26 : 13)); for (let i = 0; i < PN; i++) { this.off[i] *= dk; p[i] += this.off[i]; } this.p = p; this.solve(p, dt); return this;
  }
  act(p, q) {
    const a = q.act, t = q.at, D = q.dur || 1, R = 1; if (!a) return; const legK = 25, legS = 20, u = t / D;
    if (a === 'shoot' || a === 'kick') { // 右脚踢：球已经出去了，这里主要是送出去的那一下和收腿
      const big = a === 'shoot' ? 1 : .55, k = sm(0, .09, t), back = 1 - k, f = sin(PI * cl(t / (D * .95), 0, 1)), h = mix(.12, .42, big); p[legK] = -HX + .06 * f; p[legK + 2] = mix(-.3 * big, .46 * big + .1, k) * (1 - sm(.55, 1, u)) ; p[legK + 1] = ANK + back * .1 + h * sm(.05, .22, t) * (1 - sm(.5, 1, u)); p[legK + 3] = mix(.7, .35, k) * (1 - u); p[legS] = HX + .02; p[legS + 1] = ANK; p[legS + 2] = mix(.06, -.1, k); p[legS + 3] = 0; p[3] += (-.2 * big) * f; p[4] += .38 * big * k * (1 - u); p[7] += -.75 * big * k * (1 - u); p[1] -= .03 * f; p[12] = mix(-.2, .95 * big, k) * (1 - u * .6); p[13] = .35 + .5 * big * f; p[16] = mix(.7, -.75 * big, k) * (1 - u * .6); p[17] = .3 + .55 * big * f; p[15] = .5; p[19] = .4; p[35] = .5 * f; p[36] = -.6 * f;
    } else if (a === 'trap') { const f = sin(PI * u); p[legK + 2] = .22 * f; p[legK + 1] = ANK + .1 * f; p[legK + 3] = -.5 * f; p[13] += .3 * f; p[17] += .3 * f; p[1] -= .03 * f; }
    else if (a === 'head') { const f = sin(PI * u), n = sm(.1, .4, u) - sm(.4, .75, u); p[34] = .3 * f; p[21] += .06 * f; p[26] += .12 * f; p[22] = -.16 * f; p[27] = -.1 * f; p[23] = p[28] = .7 * f; p[6] = mix(-.3, .4, sm(.2, .5, u)) * f + .05; p[9] = mix(-.3, .45, sm(.25, .5, u)) * f; p[12] = p[16] = -.4 * f; p[13] = p[17] = .8 * f + .2; p[15] = p[19] = 1; p[37] = n; }
    else if (a === 'slide') { const k = sm(0, .14, t), e = sm(.5, .62, t); p[1] = -.4 * k + .06 * e; p[2] = -.12 * k; p[3] = -.62 * k; p[6] = .22 * k; p[9] = .3 * k; p[4] = .35 * k; p[25] = -HX; p[26] = ANK + .02 * k; p[27] = mix(0, .6, k); p[28] = -.6 * k; p[20] = HX + .16 * k; p[21] = ANK + .02; p[22] = mix(0, .06, k); p[23] = .6 * k; p[24] = 1.1 * k; p[30] = .9 * k; p[12] = -.75 * k; p[13] = .55; p[15] = .25; p[16] = .5 * k; p[17] = .75; p[19] = .6; p[35] = .5; p[36] = -1; }
    else if (a === 'fall') { const k = sm(0, .3, t), b = sin(PI * cl((t - .3) / .22, 0, 1)) * .05; p[31] = 1.42 * k; p[34] = -.5 * k + .12 * sin(PI * min(1, t / .3)) + b + .09 * k; p[2] = -.3 * k; p[12] = p[16] = 2.3 * k; p[13] = p[17] = .45; p[15] = p[19] = .6; p[9] = -.75 * k; p[6] = -.2 * k; p[20] = HX + .05; p[21] = ANK + .1 * k; p[22] = -.02 - .1 * k; p[25] = -HX - .06; p[26] = ANK + .24 * sin(min(1, t / .5) * PI); p[27] = -.14 * k; p[23] = p[28] = 1.1 * k; p[35] = 1; p[36] = .8; p[37] = k; }
    else if (a === 'trip') { const f = sin(PI * u); p[3] += .5 * f; p[6] += .3 * f; p[12] = 1.1 * f; p[16] = .7 * f; p[13] = p[17] = .9 * f + .2; p[1] -= .07 * f; p[35] = f; }
    else if (a === 'up') { const k = 1 - sm(0, 1, u); p[1] = -.26 * k; p[3] = .35 * k; p[6] = .5 * k; p[12] = .9 * k; p[16] = .5 * k; p[15] = p[19] = .5; p[22] = .16 * k; p[27] = -.2 * k; p[28] = .7 * k; }
    else if (a === 'dive') { const S = q.side, k = sm(0, .2, t), l = sm(.24, .46, t), h = q.hi ? .34 : .12; p[33] = S * 1.28 * k; p[34] = h * sin(PI * cl(t / .46, 0, 1)) - .42 * l; p[0] = 0; const near = S > 0 ? 16 : 12, far = S > 0 ? 12 : 16; p[near] = .25; p[near + 1] = mix(.5, 2.75, k); p[near + 3] = .12; p[far] = .55; p[far + 1] = mix(.3, 2.35, k) * -.2 + .9 * k; p[far + 2] = 0; p[far + 3] = .3; p[20] = HX + .06 + S * -.04; p[25] = -HX - .06; p[21] = ANK + (S > 0 ? .22 : .04) * k; p[26] = ANK + (S > 0 ? .04 : .22) * k; p[22] = -.1 * k; p[27] = .12 * k; p[23] = p[28] = .8 * k; p[35] = .7; p[36] = -.6; p[8] = S * .2 * k; }
    else if (a === 'hold') { p[12] = p[16] = .75; p[13] = p[17] = .02; p[14] = p[18] = .75; p[15] = p[19] = 1.45; p[6] = .16; }
    else if (a === 'throw') { const k = sm(0, .12, t), f = 1 - sm(.6, 1, u); p[16] = mix(2.9, .9, k) * f; p[17] = .3; p[19] = mix(1.1, .15, k); p[12] = .8 * f * (1 - k); p[7] = mix(-.6, .5, k) * f; p[6] = mix(-.12, .3, k) * f; p[22] = .2 * f; p[27] = -.22 * f; p[28] = .5 * f; }
    else if (a === 'block') { const f = sin(PI * u); p[12] = p[16] = 1.5 * f; p[13] = p[17] = .5 * f + .2; p[15] = p[19] = .3; p[6] -= .15 * f; }
    else if (a === 'fly') { const k = sm(0, .25, t), w = sin(t * 3.1); p[12] = p[16] = 0; p[13] = mix(.3, 1.52 + w * .22, k); p[17] = mix(.3, 1.52 - w * .22, k); p[14] = p[18] = 0; p[15] = p[19] = .05; p[5] += w * .16 * k; p[6] += .1; p[9] -= .2; p[35] = 1; p[36] = .7; p[37] = .6; }
    else if (a === 'cheer') { const k = sm(0, .18, t), j = abs(sin(t * 5.4)), s2 = sin(t * 10.8); p[12] = p[16] = 2.75 * k; p[13] = .3 + s2 * .12; p[17] = .3 - s2 * .12; p[15] = .35 + .3 * (1 - j); p[19] = .35 + .3 * (1 - j); p[34] = j * .15 * k; p[21] += j * .03; p[26] += j * .05; p[23] += j * .5; p[28] += j * .5; p[1] -= (1 - j) * .05; p[6] = -.06; p[9] = -.18; p[35] = 1; p[36] = .9; p[37] = .7;
      if (q.cv === 1) { const h = abs(sin(t * 4.6)), g = 1 - h; p[34] = h * .13 * k; p[16] = mix(.3, 2.75 - .5 * g, k); p[17] = .22; p[19] = .25 + 1.35 * g; p[12] = mix(.2, -.35, k); p[13] = .4; p[15] = 1.75; p[22] += .16 * h; p[21] += .17 * h; p[7] = -.22 * k; p[5] = .06; p[11] = .10; } // 挥拳
      else if (q.cv === 2) { const s = sin(t * 5), h = abs(cos(t * 5)); p[34] = h * .07 * k; p[12] = p[16] = 2.6 * k; p[13] = .55 + .2 * s; p[17] = .55 - .2 * s; p[15] = p[19] = .15; p[5] = .16 * s * k; p[8] = -.12 * s; p[11] = .16 * s; p[0] += .05 * s; } } // 双手左右摆
    else if (a === 'sad') { const k = sm(.1, .5, t); p[12] = p[16] = 2.25 * k; p[13] = p[17] = .62 * k + .1; p[14] = p[18] = .4 * k; p[15] = p[19] = 2.1 * k; p[6] = .24 * k; p[9] = .32 * k; p[1] -= .03 * k; p[35] = .35; p[36] = 1; }
    // 围观的人：趴栏杆、鼓掌、挥手、坐着。周期都凑成 1.2 秒，能首尾相接
    else if (a === 'lean') { p[0] = p[5] = 0; p[2] = -.06; p[3] = .22; p[6] = .24; p[9] = -.2; p[12] = p[16] = .98; p[13] = p[17] = .12; p[14] = p[18] = .75; p[15] = p[19] = 1.25; p[22] = -.12; p[27] = .05; }
    else if (a === 'clap') { const w = sin(t * 5 * PI / .6 * .8); p[12] = p[16] = .98; p[13] = p[17] = .16 + .16 * w; p[14] = p[18] = .5; p[15] = p[19] = 1.3; p[1] = -.02 + .012 * w; p[6] = .06; p[35] = .75; p[36] = .7; }
    else if (a === 'wave') { const w = sin(t * 2 * PI / .6), j = abs(sin(t * PI / .6)); p[16] = 2.7; p[17] = .35 + .3 * w; p[19] = .35; p[12] = 1.3; p[13] = .25; p[14] = .6; p[15] = 1.7; p[34] = j * .09; p[1] -= (1 - j) * .03; p[5] = .08 * w; p[35] = 1; p[36] = .8; }
    else if (a === 'sit') { p[1] = -.23; p[2] = -.16; p[6] = .2; p[20] = HX + .05; p[25] = -HX - .05; p[22] = p[27] = .2; p[12] = p[16] = .75; p[13] = p[17] = .08; p[14] = p[18] = .3; p[15] = p[19] = .55; }
    else if (a === 'grab') { const k = sin(PI * cl(u, 0, 1)); p[3] = .75 * k; p[6] = .75 * k; p[1] = -.12 * k; p[12] = p[16] = .75 * k; p[15] = p[19] = .2; p[9] = -.3 * k; }
    else if (a === 'carry') { p[16] = .5; p[17] = .22; p[19] = 1.25; p[18] = .1; }
    else if (a === 'point') { const k = sm(0, .3, t), w = sin(t * 9) * .1; p[12] = (1.5 + w) * k; p[13] = .15; p[15] = .15; p[16] = .5; p[17] = .22; p[19] = 1.25; p[18] = .1; p[35] = .5 + .5 * sin(t * 13); p[36] = -1; }
  }
  // 由姿势解出每根骨头
  solve(p, dt) {
    const Jw = this.J, Rw = this.R, W = euler(p[31], p[32], p[33]), hip = [p[0], HIP + .03 + p[1], p[2]], Rh = euler(p[3], p[4], p[5]), piv = [0, HIP, 0], glo = (v) => add(add(mv(W, sub(v, piv)), piv), [0, p[34], 0]);
    Rw[0] = mm(W, Rh); Jw[0] = glo(hip); const mid = mm(Rh, euler(p[6] * .45, p[7] * .45, p[8] * .45)), Rc = mm(Rh, euler(p[6], p[7], p[8])); const sp = add(hip, mv(mm(Rh, [1, 0, 0, 0, 1, 0, 0, 0, 1]), [0, J[1][1] - J[0][1], 0])); Jw[1] = glo(sp); Rw[1] = mm(W, Rc); Rw[16] = mm(W, mid); Jw[16] = Jw[1];
    const chest = (o) => add(sp, mv(Rc, sub(o, J[1]))), nk = chest(J[2]), Rhd = mm(Rc, euler(p[9] - p[6] * .55, p[10], p[11] - p[8] * .5 + this.tilt)); Jw[2] = glo(nk); Rw[2] = mm(W, Rhd);
    // 头发：挂在头后面的小摆锤
    const hp = add(nk, mv(Rhd, sub(J[15], J[2]))), hg = glo(hp); { const a = this.hs, b = this.hair, tx = cl(-this.lean[0] * .02 - hypot(this.vx, this.vz) * .1 - p[1] * 2.5, -1, .5), tz = cl(this.lean[1] * .025, -.6, .6); for (let i = 0; i < 2; i++) { const g = i ? tz : tx; a[i] += ((g - b[i]) * 90 - a[i] * 8) * min(dt, .033); b[i] += a[i] * min(dt, .033); } Rw[15] = mm(Rw[2], euler(-b[0], 0, b[1])); Jw[15] = hg; }
    // 手臂
    for (const [i, k, s] of [[3, 12, 1], [6, 16, -1]]) { const sh = chest([s * SX, SY, 0]), up = mm(Rc, mm(rx(-p[k]), mm(rz(s * p[k + 1]), ry(-s * p[k + 2])))), Ru = mm(up, rz(-s * A0)), dn = [0, -1, 0], el = add(sh, mv(up, mul(dn, UA))), lo = mm(up, rx(-p[k + 3])), Rl = mm(lo, rz(-s * A0)), wr = add(el, mv(lo, mul(dn, FA))); Jw[i] = glo(sh); Rw[i] = mm(W, Ru); Jw[i + 1] = glo(el); Rw[i + 1] = mm(W, Rl); Jw[i + 2] = glo(wr); Rw[i + 2] = Rw[i + 1]; }
    // 腿：两段骨头反算膝盖
    for (const [i, k, s] of [[9, 20, 1], [12, 25, -1]]) { const h = add(hip, mv(Rh, [s * HX, HIP - J[0][1], 0])); let a = [p[k], p[k + 1], p[k + 2]], d = sub(a, h), L = len(d); const M = THI + SHI - .004; if (L > M) { a = add(h, mul(d, M / L)); d = sub(a, h); L = M; } const u = mul(d, 1 / L), x = cl((THI * THI - SHI * SHI + L * L) / (2 * L), -THI, THI), y = sqrt(max(0, THI * THI - x * x)), yw = p[4] * .5 + p[k + 4] * .5 + s * p[30]; let po = [sin(yw), .05, cos(yw)]; po = nrm(sub(po, mul(u, dot(po, u)))); const kn = add(add(h, mul(u, x)), mul(po, y));
      const seg = (A, B) => { const Y = nrm(sub(A, B)), X = nrm(crs(Y, po)), Z = crs(X, Y); return [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]]; }; Jw[i] = glo(h); Rw[i] = mm(W, seg(h, kn)); Jw[i + 1] = glo(kn); Rw[i + 1] = mm(W, seg(kn, a)); Jw[i + 2] = glo(a); Rw[i + 2] = mm(W, mm(ry(p[k + 4]), rx(p[k + 3]))); }
    this.ex[0] = p[35]; this.ex[1] = p[36]; this.ex[2] = p[37];
  }
  // 写成显卡要的矩阵：位置、朝向、高矮都算进去
  write(x, y, z, yaw, sc) { const c = cos(yaw) * sc, s = sin(yaw) * sc, o = this.m; for (let b = 0; b < NB; b++) { const R = this.R[b], q = this.J[b], j = J[b], tx = q[0] - (R[0] * j[0] + R[1] * j[1] + R[2] * j[2]), ty = q[1] - (R[3] * j[0] + R[4] * j[1] + R[5] * j[2]), tz = q[2] - (R[6] * j[0] + R[7] * j[1] + R[8] * j[2]), k = b * 16; for (let i = 0; i < 3; i++) { const a = R[i], g = R[3 + i], h = R[6 + i]; o[k + i * 4] = c * a + s * h; o[k + i * 4 + 1] = g * sc; o[k + i * 4 + 2] = -s * a + c * h; o[k + i * 4 + 3] = 0; } o[k + 12] = c * tx + s * tz + x; o[k + 13] = ty * sc + y; o[k + 14] = -s * tx + c * tz + z; o[k + 15] = 1; } return o; }
  // 某根骨头上的一点在世界里的位置
  at(b, v, x, y, z, yaw, sc) { const l = add(this.J[b], mv(this.R[b], v)), c = cos(yaw) * sc, s = sin(yaw) * sc; return [x + c * l[0] + s * l[2], y + l[1] * sc, z - s * l[0] + c * l[2]]; }
}
