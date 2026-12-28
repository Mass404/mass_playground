// 食材、四十种史莱姆、谁和谁生出什么。A 吸收（红绿蓝）S 发白的程度，都按“体积 1 里放一份”算；dv 吃下去长多少
export const ING = {
  水: { liq: 1, r: .52, dv: .30, A: [0, 0, 0], S: [0, 0, 0] },
  草莓: { k: 0, r: .42, dv: .16, A: [.12, 1.15, .72], S: [.05, .02, .03], y: .60, q: [.1, .35, .72, .55] },
  柠檬: { k: 2, r: .46, dv: .14, A: [.02, .13, 1.5], S: [.05, .05, .02], y: .12, q: [0, .1, 0, 1] },
  薄荷: { k: 3, r: .48, dv: .10, A: [1.25, .20, 1.15], S: [.03, .05, .03], y: .14, q: [0, .3, 0, .95] },
  牛奶: { liq: 1, r: .50, dv: .17, A: [.01, .02, .05], S: [1.15, 1.12, 1.08] },
  汽水糖: { k: 4, r: .33, dv: .10, A: [.03, .01, .0], S: [0, 0, 0], bit: [.55, 0, 0, 0], y: .24, q: [0, .2, 0, .98] },
  蓝莓: { k: 1, r: .25, dv: .12, A: [.85, 1.25, .30], S: [.03, .03, .05], y: .84, q: [.12, 0, .1, .99] },
  蜂蜜: { liq: 1, r: .48, dv: .15, A: [.30, .82, 2.3], S: [.07, .05, .01], thick: .6 },
  珍珠: { k: 7, r: .32, dv: .11, A: [.03, .05, .08], S: [0, 0, 0], bit: [0, 0, 0, .34], y: .72, q: [0, 0, 0, 1] },
  蝶豆花: { k: 8, r: .46, dv: .08, A: [1.55, .80, .08], S: [.02, .03, .05], y: .22, q: [0, .3, 0, .95] },
  火龙果: { k: 5, r: .40, dv: .14, A: [.12, 1.75, .42], S: [.06, .02, .04], bit: [0, .28, 0, 0], y: .57, q: [0, .3, 0, .95] },
  墨水: { liq: 1, r: .44, dv: .14, A: [2.3, 2.1, 1.8], S: [.01, .01, .02] },
  金箔: { k: 6, r: .40, dv: .04, A: [0, 0, 0], S: [0, 0, 0], bit: [0, 0, .24, 0], y: .24, q: [0, 0, 0, 1] },
};
export const NAMES = Object.keys(ING); for (const n of NAMES) { const g = ING[n]; if (g.q) { const l = Math.hypot(...g.q); g.q = g.q.map((v) => v / l); } }
const sat = (x) => Math.max(0, Math.min(1, x));
// 一份配方看起来什么样。蝶豆花碰到柠檬会从蓝变紫红
export function look(mix, V = 1) { const A = [.055, .035, .040], S = [.030, .032, .034], bits = [.12, 0, 0, 0]; let thick = 0; for (const n in mix) { const g = ING[n], c = mix[n] / V; let a = g.A; if (n === '蝶豆花') { const k = sat((mix.柠檬 || 0) / (mix[n] + .01) * 1.3); a = a.map((v, i) => v + ([.42, 1.55, .12][i] - v) * k); } if (n === '柠檬' && mix.蝶豆花) a = a.map((v) => v * (1 - .85 * sat(mix.蝶豆花 / (mix[n] + .01) * 1.3))); for (let i = 0; i < 3; i++) { A[i] += a[i] * c; S[i] += g.S[i] * c; } if (g.bit) g.bit.forEach((b, i) => { bits[i] += b * c; }); thick += (g.thick || 0) * c; } return { A, S, bits: bits.map((b, i) => Math.min([1, .55, .6, .75][i], b)), thick: Math.min(1.2, thick) }; }
// 两个样子有多像：1 = 一样，差得远会是负数，喂的时候好看出一点点变像
export function near(a, b) { const f = (l) => ({ c: l.A.map((v, i) => Math.exp(-(v + l.S[i] * .25) * .62)), m: 1 - Math.exp(-l.S[1] * 1.4) }), x = f(a), y = f(b); let e = Math.hypot(...x.c.map((v, i) => v - y.c[i])) * 1.18 + Math.abs(x.m - y.m) * .75; const w = [.55, 1.3, 1.3, 1]; a.bits.forEach((v, i) => { const d = Math.abs(v - b.bits[i]); e += Math.max(0, d - .10) * w[i] + (i && (v > .02) !== (b.bits[i] > .02) ? .25 : 0); }); return 1 - e; }
export const alike = (a, b) => sat(near(a, b));
// 脾气：看身体里什么最多
export function temper(L) { const c = (n) => (L.mix[n] || 0) / L.V, b = L.bits; if (b[3] > .25) return '沉'; if (c('墨水') > .3) return '躲'; if (b[2] > .3) return '显'; if (b[0] > .55) return '蹦'; if (L.S[1] > .85 || L.thick > .7) return '懒'; if (c('蝶豆花') > .6 && c('柠檬') < .5) return '潮'; if (c('火龙果') > .7) return '学'; if (c('柠檬') > .75) return '冲'; if (c('薄荷') > .7) return '滑'; if (c('蓝莓') > .6) return '依'; if (c('草莓') > .6) return '黏'; return ''; }
export const TEMPER = { 黏: '黏人', 冲: '爱撞人', 滑: '爱溜冰', 懒: '犯懒', 蹦: '爱蹦', 依: '爱挨着', 沉: '沉甸甸', 潮: '爱发呆', 学: '学人精', 躲: '怕生', 显: '爱显摆' };
// ———— 四十种。w 吃三口长出来的（里面是哪几样）、x 两只生的、r 偶尔才有的（从哪种变来）
// 样子：mix 体积 1 里各几份；h 高矮，r 大小，e 眼睛，hat 头上顶什么，tops 多出来的鼓包 [左右, 高, 前后, 半径, 颜色, 高矮]
const T = (x, y, z, r, mix = null, h = 1) => ({ x, y, z, r, mix, h });
const LIST = [
  ['水滴', { w: ['水'] }, {}, { e: 'tiny', h: 1.02, kb: .8, tops: [T(0, .92, 0, .50), T(.02, 1.52, 0, .16)] }, '潮'],
  ['草莓冻', { w: ['草莓'] }, { 草莓: 2 }, { hat: '草莓' }, '黏'],
  ['柠檬冻', { w: ['柠檬'] }, { 柠檬: 2 }, { hat: '柠檬', h: .94, e: 'wide' }, '冲'],
  ['日落', { w: ['草莓', '柠檬'] }, { 草莓: 1, 柠檬: 1.6 }, { h: .74, r: 1.08, e: 'high' }, '懒'],
  ['薄荷冻', { w: ['薄荷'] }, { 薄荷: 2 }, { hat: '薄荷', h: 1.12 }, '滑'],
  ['青柠', { w: ['薄荷', '柠檬'] }, { 薄荷: .8, 柠檬: 2 }, { r: .84, e: 'big', tops: [T(-.42, 1.02, 0, .30), T(.42, 1.02, 0, .30)] }, '蹦'],
  ['牛奶冻', { w: ['牛奶'] }, { 牛奶: 2 }, { h: .80, r: 1.10, e: 'tiny' }, '懒'],
  ['草莓牛奶', { w: ['草莓', '牛奶'] }, { 草莓: 1.5, 牛奶: 1 }, { tops: [T(.02, .98, 0, .62, { 牛奶: 2.2 }, .80)] }, '黏'],
  ['薄荷奶绿', { w: ['薄荷', '牛奶'] }, { 薄荷: 1.5, 牛奶: 1.2 }, { h: 1.32, r: .94 }, '滑'],
  ['汽水', { w: ['汽水糖'] }, { 汽水糖: 2 }, { hat: '汽水糖', h: 1.18, e: 'big' }, '蹦'],
  ['柠檬汽水', { w: ['柠檬', '汽水糖'] }, { 柠檬: 1, 汽水糖: 1.5 }, { hat: '柠檬', h: 1.26, r: .92 }, '蹦'],
  ['蓝莓冻', { w: ['蓝莓'] }, { 蓝莓: 2 }, { hat: '蓝莓', r: .84, e: 'big' }, '依'],
  ['蓝莓酸奶', { w: ['蓝莓', '牛奶'] }, { 蓝莓: 1.2, 牛奶: 1.5 }, { h: .86, e: 'wide', tops: [T(0, .84, 0, .56, { 牛奶: 2 }, .85)], hat: '蓝莓' }, '依'],
  ['琥珀', { w: ['蜂蜜'] }, { 蜂蜜: 2.4 }, { h: .84, e: 'one' }, '懒'],
  ['蜂蜜牛奶', { w: ['蜂蜜', '牛奶'] }, { 蜂蜜: 1, 牛奶: 1.4 }, { tops: [T(-.56, .92, 0, .34, { 蜂蜜: 2 }), T(.56, .92, 0, .34, { 蜂蜜: 2 })] }, '懒'],
  ['珍珠水', { w: ['珍珠'] }, { 珍珠: 2 }, { hat: '珍珠', e: 'one', r: .94 }, '沉'],
  ['珍珠奶茶', { w: ['珍珠', '牛奶', '蜂蜜'] }, { 珍珠: 1.6, 牛奶: .8, 蜂蜜: .8 }, { h: 1.30, hat: '珍珠' }, '沉'],
  ['深海', { w: ['蝶豆花'] }, { 蝶豆花: 2 }, { e: 'one', r: 1.10 }, '潮'],
  ['会变色的花', { w: ['蝶豆花', '柠檬'] }, { 蝶豆花: 1.5, 柠檬: 1.5 }, { hat: '蝶豆花' }, '潮'],
  ['晴天', { w: ['蝶豆花', '汽水糖'] }, { 蝶豆花: .7, 汽水糖: 1.5 }, { e: 'low', tops: [T(-.30, .96, 0, .46, { 牛奶: 3 }, .85), T(.30, 1.04, 0, .52, { 牛奶: 3 }, .85)] }, '蹦'],
  ['火龙果', { w: ['火龙果'] }, { 火龙果: 2 }, { hat: '火龙果' }, '学'],
  ['火龙果奶昔', { w: ['火龙果', '牛奶'] }, { 火龙果: 1.5, 牛奶: 1.4 }, { e: 'big', tops: [T(0, 1.00, 0, .54, { 火龙果: 2 }, .9)] }, '学'],
  ['小煤球', { w: ['墨水'] }, { 墨水: 2 }, { r: .68, e: 'huge' }, '躲'],
  ['墨玉', { w: ['墨水', '薄荷'] }, { 墨水: .8, 薄荷: 1.5 }, { h: .74, r: 1.04, e: 'wide', hat: '薄荷' }, '躲'],
  ['黑糖珍珠', { w: ['墨水', '蜂蜜', '珍珠'] }, { 墨水: .7, 蜂蜜: 1, 珍珠: 1.6 }, { r: 1.12, h: .90, e: 'tiny', hat: '珍珠' }, '沉'],
  ['夜空', { w: ['墨水', '蝶豆花', '金箔'] }, { 墨水: .7, 蝶豆花: 1.4, 金箔: 1.8 }, { h: 1.16, hat: '金箔' }, '显'],
  ['流金', { w: ['蜂蜜', '金箔'] }, { 蜂蜜: 1.2, 金箔: 2.5 }, { e: 'high', tops: [T(.05, .96, 0, .50), T(.16, 1.50, 0, .22)] }, '显'],
  ['金箔清水', { w: ['金箔'] }, { 金箔: 3, 汽水糖: .5 }, { hat: '金箔', r: .90, e: 'big' }, '显'],
  ['葡萄', { x: ['蓝莓冻', '草莓冻'] }, { 蓝莓: 1.1, 草莓: 1.0 }, { h: .92, hat: '薄荷', tops: [T(-.56, .62, .10, .52), T(.56, .62, .10, .52)] }, '依'],
  ['蜜桃', { x: ['草莓冻', '琥珀'] }, { 蜂蜜: .30, 牛奶: .60, 草莓: .08 }, { hat: '薄荷', h: .96, tops: [T(-.30, .56, -.02, .74, { 草莓: 1.5, 牛奶: .5 }), T(.30, .56, -.02, .74, { 草莓: 1.5, 牛奶: .5 })] }, '黏'],
  ['布丁', { x: ['牛奶冻', '琥珀'] }, { 牛奶: 1.3, 蜂蜜: .75 }, { h: .92, e: 'low', tops: [T(0, .98, 0, .72, { 蜂蜜: 3.2, 墨水: .5 }, .46)] }, '懒'],
  ['抹茶拿铁', { x: ['薄荷奶绿', '蜂蜜牛奶'] }, { 薄荷: .9, 牛奶: 1.0, 蜂蜜: .7 }, { h: 1.06, tops: [T(-.44, 1.14, 0, .25), T(.44, 1.14, 0, .25)] }, '滑'],
  ['西瓜', { x: ['火龙果', '薄荷冻'] }, { 薄荷: 1.7, 牛奶: .15 }, { h: .80, r: 1.06, bits: [.15, .5, 0, 0], tops: [T(0, .50, 0, .93, { 草莓: 1.7 }, .98)] }, '冲'],
  ['极光', { x: ['深海', '薄荷冻'] }, { 薄荷: 1.3, 蝶豆花: .35, 汽水糖: .5 }, { h: 1.10, tops: [T(0, 1.02, 0, .72, { 蝶豆花: .8, 草莓: 1.3 }, 1.05)] }, '潮'],
  ['芝麻糊', { x: ['小煤球', '牛奶冻'] }, { 墨水: .42, 牛奶: 1.5, 火龙果: .05 }, { h: .70, r: 1.10, e: 'wide', hat: '珍珠' }, '懒'],
  ['星星草莓', { r: '草莓冻' }, { 草莓: 1.7, 金箔: 2.2 }, { hat: '草莓', r: 1.06, e: 'big', glow: 1 }, '显'],
  ['双球雪糕', { r: '日落' }, { 柠檬: 1.2, 牛奶: 1.0 }, { h: .90, tops: [T(0, 1.02, 0, .84, { 草莓: 1.4, 牛奶: 1.0 }, .92)], hat: '草莓', glow: 1 }, '冲'],
  ['月亮', { r: '牛奶冻' }, { 牛奶: .62, 柠檬: .22, 金箔: 1.4 }, { r: 1.12, h: 1.04, e: 'high', glow: 1 }, '潮'],
  ['绣球', { r: '会变色的花' }, { 蝶豆花: 1.0, 牛奶: .45 }, { hat: '蝶豆花', h: .92, tops: [T(-.50, .74, .05, .58, { 蝶豆花: 1.1, 柠檬: 1.2, 牛奶: .5 }), T(.50, .74, .05, .58, { 草莓: 1.1, 牛奶: .8 })], glow: 1 }, '依'],
  ['星星海', { r: '深海' }, { 蝶豆花: 1.7, 金箔: 2.2, 汽水糖: .6 }, { e: 'one', r: 1.16, glow: 1 }, '显'],
];
export const KINDS = LIST.map(([name, g, mix, b, temper], i) => { const by = Object.keys(g)[0], tops = (b.tops || []).map((t) => ({ ...t, look: t.mix && look(t.mix) })); return { name, i, by, set: by === 'w' ? g.w : [], pair: by === 'x' ? g.x : [], from: by === 'r' ? g.r : '', mix, look: { ...look(mix), ...(b.bits ? { bits: b.bits } : {}) }, r: 1, h: 1, e: 'n', hat: '', glow: 0, kb: .26, ...b, tops, temper, need: Math.max(0, ...Object.keys(mix).map((k) => NAMES.indexOf(k))) }; }), KIND = {}; for (const k of KINDS) KIND[k.name] = k; for (const k of KINDS) if (k.by === 'w') k.need = Math.max(...k.set.map((n) => NAMES.indexOf(n))); for (const k of KINDS) if (k.by !== 'w') k.need = Math.max(...[...k.pair, k.from].filter(Boolean).map((n) => KIND[n].need));
// 这一种掉什么食材、当爸妈时算哪样
export const GIVES = {}; for (const k of KINDS) GIVES[k.name] = (k.by === 'w' ? k.set : [...new Set([...k.pair, k.from].filter(Boolean).flatMap((n) => KIND[n].set))]).filter((n) => n !== '水');
// 两眼的位置：[左右, 高, 大小]，前后按身体的弧度算
const EY = { n: [.29, .66, .112], big: [.30, .64, .148], huge: [.33, .62, .19], tiny: [.21, .64, .078], wide: [.45, .60, .100], high: [.26, .84, .104], low: [.30, .46, .112], one: [0, .66, .20] };
export const eyesAt = (e) => { const [x, y, r] = EY[e] || EY.n, z = 1.03 * Math.sqrt(Math.max(.05, 1 - (x / 1.03) ** 2 - ((y - .34) / .86) ** 2)) - r - .044; return x ? [[-x, y, z, r], [x, y, z, r]] : [[0, y, z, r]]; };
// 三口长成什么：那几样正好凑成一种就是它，凑不成就看颜色最像谁。墨水、珍珠很霸道，两口就盖过别的
export function brew(bites, own = NAMES.length) { const c = {}; for (const n of bites) if (n !== '水') c[n] = (c[n] || 0) + 1; const F = Object.keys(c), W = KINDS.filter((k) => k.by === 'w'); if (!F.length) return '水滴'; const hit = W.find((k) => k.set.length === F.length && k.set.every((n) => c[n])); if (hit) return hit.name; if (c.墨水 > 1) return '小煤球'; if (c.珍珠 > 1) return '珍珠水'; const m = {}; for (const n of F) m[n] = c[n] * .72; const l = look(m); let best = '', bs = -9; for (const k of W) { if (k.need >= own || k.set[0] === '水') continue; const s = near(l, k.look) + .28 * k.set.filter((n) => c[n]).length / k.set.length; if (s > bs) { bs = s; best = k.name; } } return best; }
// 两只生什么：'' = 没有专门的，小的就像爸又像妈
const FAM = (n) => GIVES[n]; export function cross(a, b, has = {}) { const l = KINDS.filter((k) => { if (k.by !== 'x') return false; const [p, q] = k.pair.map(FAM), ok = (x, y) => p.every((n) => FAM(x).includes(n)) && q.every((n) => FAM(y).includes(n)); return a !== b && (ok(a, b) || ok(b, a)); }); return (l.find((k) => k.pair.includes(a) && k.pair.includes(b)) || l.find((k) => !(k.name in has)) || l[0] || { name: '' }).name; }
export const mainOf = (n) => GIVES[n][0] || '水';
export const RARE = {}; for (const k of KINDS) if (k.from) RARE[k.from] = k.name;
// 收到第几种的时候送一样新食材
export const STEPS = [0, 0, 1, 2, 4, 6, 8, 10, 12, 14, 17, 20, 23], CAPN = 6, FREE = ['水', '草莓'];
// 镜头：食材多了离远一点
export const SPOTS = [{ own: 0, far: 11.2 }, { own: 6, far: 12.6 }, { own: 10, far: 13.8 }];
export const HATS = ['草莓', '柠檬', '薄荷', '汽水糖', '蓝莓', '珍珠', '蝶豆花', '火龙果', '金箔'], hatFor = (mix) => HATS.filter((n) => mix[n]).pop() || '';
// 每天路过一位，长相由日期定：只用见过的食材，不和图鉴里的重样，也不要脏兮兮的颜色
export function visitor(day, own) { let s = (day * 7919 + 13) % 2147483647; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647; for (let i = 0; i < 5; i++) rnd(); const have = NAMES.slice(1, own), late = have.slice(-3); let best = null, bs = -1e9;
  for (let t = 0; t < 90; t++) { const mix = {}, n = rnd() < .45 ? 3 : 2; for (let i = 0; i < n; i++) { const k = i || rnd() < .4 ? have[Math.floor(rnd() * have.length)] : late[Math.floor(rnd() * late.length)]; mix[k] = (mix[k] || 0) + [.6, .9, 1.2, 1.6][Math.floor(rnd() * 4)]; } let tot = 0; for (const k in mix) tot += mix[k]; if (tot > 3.4 || Object.keys(mix).length < 2) continue; const l = look(mix), c = l.A.map((v, i) => Math.exp(-(v + l.S[i] * .25) * .62)), hi = Math.max(...c), lo = Math.min(...c); let nr = 0; for (const p of KINDS) nr = Math.max(nr, alike(l, p.look)); const v = (hi - lo) * 1.2 + hi * .5 + (l.bits[1] + l.bits[2] + l.bits[3]) * .5 + (l.bits[0] > .5 ? .2 : 0) + Math.min(1, l.S[1]) * .15 - Math.max(0, nr - .66) * 5 - (hi < .42 ? 1.5 : 0) + rnd() * .55; if (v > bs) { bs = v; best = { mix, look: l }; } }
  return { ...best, hat: hatFor(best.mix) }; }
