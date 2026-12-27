// 界面：日历、子弹、换枪、暂停
import { date, GUNS, fresh, hour, owned } from './night.js';
const $ = (s) => document.getElementById(s), B = document.body, ND = '初一 初二 初三 初四 初五 初六 初七 初八 初九 初十 十一 十二 十三 十四 十五 十六 十七 十八 十九 二十 廿一 廿二 廿三 廿四 廿五 廿六 廿七 廿八 廿九 三十'.split(' '), luna = (i) => { const k = i + 16; return k < 30 ? '冬月' + ND[k] : k < 60 ? '腊月' + ND[k - 30] : k < 90 ? '正月' + ND[k - 60] : ''; };
const YI = [['守夜 掌灯', '开窗'], ['填弹 会友', '抬杆'], ['静坐 听声', '摸黑'], ['早睡 加班', '远光'], ['焚香 点火', '出行'], ['记账 清点', '心软'], ['辞旧 熬夜', '回头'], ['回家 团圆', '上班'], ['领工资 晒被', '走神'], ['磨刀 擦枪', '搭话']];
export class Ui {
  constructor(w) { this.w = w; this.hold = 0; const tap = (id, f) => { const e = typeof id === 'string' ? $(id) : id; e.addEventListener('click', (v) => { v.preventDefault(); v.stopPropagation(); w.snd.wake(); f(); }); e.addEventListener('pointerdown', (v) => v.stopPropagation()); return e; }; tap('go', () => w.go()); tap('stop', () => w.pause(true)); tap('on', () => w.pause(false)); tap('snd', () => { w.mute(!w.muted); }); tap('quit', () => w.home()); tap('mag', () => w.gun.reload());
    this.btn = {}; GUNS.forEach((g, i) => { const b = document.createElement('button'); b.type = 'button'; b.style.setProperty('--i', i); b.innerHTML = '<i></i><s></s>'; b.setAttribute('aria-label', ['手枪', '霰弹枪', '左轮', '冲锋枪', '信号枪'][i]); $('guns').appendChild(b); this.btn[g] = b; const go = (v) => { v.preventDefault(); v.stopPropagation(); w.gun.pick(g); this.ammo(); }; b.addEventListener('pointerdown', go); }); }
  page(p) { B.dataset.page = p; } at(p) { return B.dataset.page === p; }
  sheet(el, i) { const d = date(i), [y, j] = YI[i < YI.length ? i : i % YI.length]; el.className = 'sheet' + (d.red ? ' red' : ''); el.innerHTML = `<u></u><h4><b>${d.y}年</b><b>${d.m}月</b></h4><h1>${d.d}</h1><h3>星期${d.w}</h3><p>${i === 7 ? '元旦' : luna(i) || ''}</p><div><span><em>宜</em>${y.split(' ').map((s) => `<b>${s}</b>`).join('')}</span><span><em>忌</em>${j.split(' ').map((s) => `<b>${s}</b>`).join('')}</span></div>`; }
  /// 摆出第 i 天这一页；from 有值：先摆着昨天那页，再撕掉
  cal(i, from) { const a = $('now'), b = $('next'); this.sheet(b, i); $('gift').className = ''; if (from === undefined) { a.style.display = 'none'; this.gift(i); } else { this.sheet(a, from); a.style.display = ''; a.classList.remove('rip'); setTimeout(() => { if (!this.at('cal')) return; this.w.snd.play('rip', 1, 2, .02); a.classList.add('rip'); setTimeout(() => this.gift(i), 620); setTimeout(() => { a.style.display = 'none'; }, 1100); }, 900); } this.page('cal'); }
  gift(i) { const g = fresh(i); if (g) { $('gift').style.setProperty('--i', GUNS.indexOf(g)); $('gift').className = 'on'; } }
  start(i) { const o = owned(i); for (const g of GUNS) this.btn[g].style.display = o.includes(g) ? '' : 'none'; $('guns').style.display = o.length > 1 ? '' : 'none'; this.page('play'); this.last = ''; this.ammo(); }
  ammo() { const g = this.w.gun, id = g.next || g.id, a = g.bag[id]; if (!a) return; const k = id + a.in + '/' + a.res; if (k !== this.last) { this.last = k; $('n').textContent = a.in; $('m').textContent = a.res === Infinity ? '' : a.res; } for (const n of GUNS) { const b = this.btn[n], q = g.bag[n]; b.classList.toggle('on', n === id); b.classList.toggle('no', !g.has(n)); } }
  dead(k) { $('till').textContent = hour(k).s; this.page('dead'); }
  mute(v) { $('snd').textContent = v ? '声音 关' : '声音 开'; }
}
