// 文字先上屏，再去载入游戏。普通脚本，不是模块
(() => {
  const me = document.currentScript, Q = new URLSearchParams(location.search), ZH = Q.has('lang') ? Q.get('lang') === 'zh' : me.dataset.lang ? me.dataset.lang === 'zh' : /^zh/i.test(navigator.language), $ = (s) => document.querySelector(s);
  const T = ZH ? { title: '沙海滑翔', mouse: '移动鼠标，指哪飞哪', keys: '也能用键盘', drag: '按住屏幕，往哪拖就往哪飞', lamp: '从七座灯塔旁边飞过，把灯点亮', lift: '钻进白色气流，会被托高', rest: '松手，它自己飞', wait: '载入中…', go: '起飞', again: '再飞一圈', done: '七座灯塔都亮了', help: '操作说明', sound: '声音', nogl: '这台设备画不出来，需要支持 WebGL 2', lost: '画面断了', reload: '重新打开' }
    : { title: 'Dune Glider', mouse: 'Move the mouse to steer', keys: 'or use the keyboard', drag: 'Hold and drag to steer', lamp: 'Fly past the seven lighthouses to light them', lift: 'White spirals of wind carry you up', rest: 'Let go and it flies itself', wait: 'Loading…', go: 'Take off', again: 'Fly again', done: 'All seven lighthouses are lit', help: 'How to fly', sound: 'Sound', nogl: 'This browser cannot draw it: WebGL 2 is needed', lost: 'The picture was lost', reload: 'Reload' };
  document.documentElement.lang = ZH ? 'zh-CN' : 'en'; document.title = T.title; document.querySelectorAll('[data-t]').forEach((e) => { e.textContent = T[e.dataset.t]; }); document.querySelectorAll('[data-l]').forEach((e) => { e.setAttribute('aria-label', T[e.dataset.l]); e.title = T[e.dataset.l]; });
  document.body.classList.toggle('touch', matchMedia('(pointer:coarse)').matches);
  // 画不出来或者画面断了：说一声，给一个重新打开的按钮
  const sorry = (k) => { const c = $('#card'), g = $('#go'); if (c.classList.contains('sorry')) return; c.classList.add('on', 'sorry'); $('#sorry').textContent = T[k]; g.textContent = T.reload; g.disabled = false; g.addEventListener('click', (e) => { e.stopImmediatePropagation(); location.reload(); }, true); };
  window.TXT = { T, sorry, tell: (what) => dispatchEvent(new CustomEvent('glider', { detail: what })) };
  if (me.dataset.app) requestAnimationFrame(() => setTimeout(() => { const s = document.createElement('script'); s.src = me.dataset.app; s.onerror = () => sorry('lost'); document.body.appendChild(s); }, 30));
})();
