// 一夜一夜：日期、灯、来的人、发的枪
import { mix, sm, clamp } from './m.js';
export const GUNS = ['pistol', 'pump', 'magnum', 'smg', 'flare'];
// len 秒；every 隔几秒来一只（开头、结尾）；cuts 停电的那几段；stall 车没电；spark 灯管炸；low 爬着来的占几成；fog 雾多浓
const T = [
  { len: 66, every: [3.4, 2.0], who: 'worker clerk oldman woman', max: 7 },
  { len: 76, every: [2.9, 1.35], who: 'worker clerk oldman woman fat', max: 9, spark: .45, gun: 'pump' },
  { len: 84, every: [2.4, 1.05], who: 'worker clerk oldman woman fat', max: 11, cuts: [[.42, .66]], low: .18, gun: 'magnum' },
  { len: 90, every: [2.1, .94], who: 'worker clerk woman young fat', max: 12, stall: .38, spark: .2, gun: 'smg' },
  { len: 94, every: [1.9, .78], who: 'worker clerk oldman woman young fat', max: 12, fog: 1, cuts: [[.60, .82]], low: .2, gun: 'flare' },
  { len: 100, every: [1.85, .78], who: 'worker woman young young fat', max: 13, cuts: [[.22, .40], [.70, .90]], stall: .5, low: .15 },
  { len: 112, every: [1.75, .72], who: 'worker clerk woman young young fat fat', max: 14, cuts: [[.50, .72]], stall: .8, spark: .3, low: .22, year: 1 }];
const DAY = 864e5, BASE = Date.UTC(2026, 11, 25), W = '日一二三四五六';
/// 第 i 夜（从 0 数）。七夜以后没完没了，越来越挤，什么时候停电看日子
export function night(i) { if (i < T.length) return { ...T[i], i }; const k = i - T.length, r = (s) => { const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x); }, a = mix(.15, .5, r(1)); return { i, len: Math.min(112 + k * 4, 150), every: [Math.max(1.7 - k * .05, 1.05), Math.max(.72 - k * .02, .45)], who: ['worker clerk oldman woman young fat', 'young young woman worker', 'fat fat worker clerk', 'woman young clerk oldman fat'][Math.floor(r(2) * 4)], max: 14, cuts: r(3) < .75 ? [[a, a + .2], ...(r(4) < .5 ? [[a + .32, a + .48]] : [])] : [], stall: r(5) < .5 ? mix(.3, .8, r(6)) : 0, low: .1 + .25 * r(7), fog: r(8) < .3 ? 1 : 0, tough: 1 + k * .03 }; }
export const date = (i, add = 0) => { const d = new Date(BASE + (i + add) * DAY); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), w: W[d.getUTCDay()], red: d.getUTCDay() % 6 === 0 || d.getUTCMonth() === 0 && d.getUTCDate() < 4, n: i + add }; };
export const owned = (i) => GUNS.filter((g, k) => k === 0 || i >= T.findIndex((t) => t.gun === g)), fresh = (i) => i < T.length && T[i].gun || '';
/// 23 点上班，6 点天亮；过了零点翻一天
export const hour = (k) => { const m = Math.floor(clamp(k, 0, 1) * 420) + 1380; return { h: Math.floor(m / 60) % 24, m: m % 60, late: m >= 1440, s: `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` }; };
const jit = (x) => { x = Math.sin(Math.floor(x) * 12.9898) * 43758.5; return x - Math.floor(x); }, strike = (x) => x > 1.5 || x < 0 ? 1 : x < .22 ? 0 : jit(x * 15) > .25 ? .9 : .06; export const flicker = (t) => { const c = t % 7.3; return c < 4.6 ? 1 : jit(c * 17) > .1 ? .12 : .85; };
/// 这一刻各组灯多亮。c 是这一夜过了几秒
export function level(n, c) { const L = n.len, o = { main: 1, head: 1, desk: 1, sky: 1, cut: false }; for (const [a, b] of n.cuts || []) { const A = a * L, B = b * L; if (c >= A && c < B) { o.cut = true; o.main = Math.exp(-(c - A) * 16); o.desk = c - A < 2.2 ? 0 : .8 * strike(c - A - 2.2); o.sky = 1 + 1.6 * sm(A + 1, A + 9, c); } else if (c >= B) o.main = strike(c - B); }
  if (n.spark) { const s = c - n.spark * L; if (s > 0 && s < 2) o.main *= strike(s); } if (n.stall) { const s = c - n.stall * L; if (s > 0) o.head = mix(.78, .13, sm(1, 14, s)) * (s < 1.2 && c * 7 % 1 > .5 ? .55 : 1); } o.sky += 5 * Math.pow(sm(.82, 1.02, c / L), 1.4); return o; }
/// 眼睛适应黑
export const eye = (o) => 1 + .95 * Math.pow(clamp(1 - (.62 * o.main + .30 * o.head + .08 * Math.min(o.sky, 2)), 0, 1), 1.5);
/// 这一夜里要出声的事
export const events = (n) => { const e = []; for (const [a, b] of n.cuts || []) e.push([a * n.len, 'power_off'], [b * n.len, 'power_on']); if (n.spark) e.push([n.spark * n.len, 'spark']); if (n.stall) e.push([n.stall * n.len, 'stall']); if (n.year) e.push([n.len / 7, 'year']); return e; };
