(function () {
  "use strict";
  const A = window.ART, LAYERS = window.WORLD, K = window.TEXT, S = window.SOUND, mini = window.xhs && window.xhs.miniTool;
  const $ = id => document.getElementById(id), stage = $("stage"), cv = $("cv"), ui = $("ui"), g = cv.getContext("2d");
  const FULL = 400, LAST = LAYERS.length - 1, FIXES = 3; // 画面宽度恒为 400 单位；最后一层变完，连发几条补救公告
  let H = 800, Q = 2, mode = "title", now = 0, scene = null, zoom = null, parts = [], lastPoke = 0, combo = 0, comboAt = 0, shake = 0, calm = 0;
  let fx = {}, chosen = [], hits = [], locked = false, finger = null, held = null, run = 0;

  // ---- 界面小件
  function el(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; }
  function btn(cls, txt, fn) { const b = el("button", cls, txt); b.type = "button"; b.addEventListener("click", () => { S.unlock(); fn(b); }); return b; }
  function show(node) { ui.textContent = ""; if (node) ui.appendChild(node); }
  let toastT = 0, newsT = 0;
  function toast(t, ms) { $("toast").textContent = t; $("toast").classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => $("toast").classList.remove("on"), ms || 1500); }
  function news(t) { const n = $("news"); $("newsText").textContent = t; n.classList.add("on"); n.classList.remove("pop"); void n.offsetWidth; n.classList.add("pop"); clearTimeout(newsT); newsT = setTimeout(hush, 2600); }
  function hush() { $("news").classList.remove("on"); }
  function buzz(type) { if (mini && typeof mini.vibrateShort === "function") { try { mini.vibrateShort({ type: type, fail: () => {} }); } catch (e) { /* 旧客户端没有振动 */ } } }
  function later(fn, ms) { const r = run; setTimeout(() => { if (r === run) fn(); }, ms); } // 重开一局后，上一局的定时全部作废

  // ---- 场景
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!w || !h) return;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); Q = cv.width / FULL; H = cv.height / Q;
    if (scene) dress(scene);
  }
  const need = i => Promise.all([LAYERS[i].bg].concat(i >= LAST - 1 ? ["admin_p", "cone", "umbr", "umbt", "lips", "heart"] : [], ...LAYERS[i].items.map(a => [a[0], a[0] + "_p"])).map(A.load));
  function bgBox(k) { const m = window.PICS[k], s = Math.max(FULL / m.w, H / m.h); return { x: (FULL - m.w * s) / 2, y: 0, w: m.w * s, h: m.h * s }; }
  function bake(e) { e.pic = e.done ? A.poop(e.id, e.w, e.n, fx, Q) : A.byHeight(e.id, e.nh); }
  function dress(s) {
    s.bg = A.canvas(FULL * Q, H * Q); const c = s.bg.getContext("2d"), b = bgBox(s.def.bg); c.scale(Q, Q); if (A.img[s.def.bg]) c.drawImage(A.img[s.def.bg], b.x, b.y, b.w, b.h);
    s.ents.forEach(e => { e.x = e.hx; e.y = e.hy = e.fy * H; bake(e); }); if (s.spread) spread(s);
  }
  // 错字效果会让东西变高变宽：量好每个的大小，摆进左右各三格、中间三格，谁也不挡谁
  function arrange(ents, w, top, bottom, cap) {
    const h = bottom - top, cols = [["sun", "satellite", "rocket"], ["ufo", "earth", "astro"], ["moon", "star", "saturn"]], xs = [.15, .5, .85], ws = [.28, .4, .28], hs = [[1 / 3, 1 / 3, 1 / 3], [.23, .5, .27], [1 / 3, 1 / 3, 1 / 3]];
    cols.forEach((col, c) => { let y = top; col.forEach((id, r) => {
      const e = ents.find(o => o.id === id), p = e.pic, side = Math.max(p.bw, p.uw), half = fx.copy ? e.w * .46 + side * .24 : side / 2, lift = fx.ice ? p.bw * .2 : 0, up = p.top + lift, down = Math.max(p.bot - lift, fx.copy ? e.w * .14 + p.bot * .4 - lift : 0), ch = hs[c][r] * h;
      e.k = Math.min(cap, ws[c] * w / (half * 2), (ch - (fx.round ? 26 : 8)) / (up + down)); e.x = e.hx = xs[c] * w; e.y = e.hy = y + ch / 2 + (up - down) / 2 * e.k; y += ch;
    }); });
  }
  function spread(s) { const n = $("news"); s.spread = true; arrange(s.ents, FULL, (n.offsetTop + n.offsetHeight) / stage.clientHeight * H + 8, H * .97, 1); }
  function make(i) {
    const def = LAYERS[i], s = { i: i, def: def, ents: def.items.map((a, n) => ({ id: a[0], x: a[1], hx: a[1], fy: a[2], w: a[3] * 1.1, nh: a[4], ex: a[5], n: n, done: false, at: -9, ph: n * 1.7, k: 1, hop: -9, run: -9, hold: 0, vx: 0, vy: 0, hit: -9, tired: 0 })) };
    dress(s); return s;
  }
  function start() {
    run++; fx = {}; const s = make(0);
    scene = s; mode = "play"; hits = []; chosen = []; parts = []; finger = held = null; lastPoke = now - 1.2; locked = false;
    stage.classList.remove("dark"); show(null); need(1);
  }

  // ---- 变！
  function convert(e) {
    if (e.done) return;
    const big = e.hold; e.hold = 0; e.w *= 1 + big * .4; e.done = true; e.at = now; bake(e);
    if (fx.copy) e.copyAt = now + .1;
    combo = now - comboAt < .9 ? combo + 1 : 0; comboAt = lastPoke = now;
    S.play("poo", combo); S.play("own", e.id); buzz(big > .6 ? "heavy" : "light"); news(K.lines[e.id]); hits.push(e.id); shake = Math.min(9, 2.5 + e.w / 50 + big * 5);
    burst(e.x, e.y - e.w * .45, "#8a543b", 10 + Math.round(big * 16), e.w * (1 + big * .5));
    const rest = scene.ents.filter(o => !o.done);
    rest.forEach(o => { if (!o.fly && dist(o, e) < 135) o.hop = now + dist(o, e) / 900; }); // 旁边的吓一跳，但只有手碰到才会变
    if (scene.def.play === "dodge") rest.forEach(o => { if (dist(o, e) < 150 && Math.abs(o.hy - e.hy) < H * .08) { o.run = now; o.side = o.hx < e.hx ? -1 : 1; } });
    if (!rest.length) { mode = "wait"; later(cleared, 1300); }
  }
  function cleared() {
    if (scene.i < LAST) { zoomTo(scene.i + 1); return; }
    mode = "fix"; if (chosen.length < FIXES) { offer(); return; }
    const n = el("div", "next"); n.appendChild(btn("btn", K.read, b => { b.disabled = true; S.play("tap"); paper(); })); show(n);
  }
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function burst(x, y, color, n, size) {
    for (let i = 0; i < n; i++) { const a = i / n * 6.28 + Math.random(), v = (90 + Math.random() * 130) * (.6 + size / 160); parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70, r: 3 + Math.random() * 6, c: i % 3 ? color : "#fff0d8", t: 0, life: .5 + Math.random() * .35 }); }
  }

  // ---- 手指
  function at(ev) { const b = cv.getBoundingClientRect(); return { x: (ev.clientX - b.left) / b.width * FULL, y: (ev.clientY - b.top) / b.height * H }; }
  function under(x, y, all) { // 手指底下最前面的东西；没变的优先
    let best = null;
    for (const e of scene.ents) { const p = e.pic; if (!p || (e.done && !all)) continue; const h = e.done ? p.bh : p.h, rx = (e.done ? p.bw : p.w) * .46 + 9, ry = h * .5 + 9, dx = (x - e.x) / e.k / rx, dy = ((y - e.y) / e.k + h * .5) / ry; if (dx * dx + dy * dy <= 1 && (!best || !e.done || best.done)) best = e; }
    return best;
  }
  function poke(e) {
    if (e.done) { if (now - e.at > .5) { e.at = now; S.play("boing"); if (mode === "fix") burst(e.x, e.y - e.w * .5, "#ffe9a8", 5, e.w); } return; }
    if (mode !== "play") return;
    convert(e);
  }
  function touch(p, q) { const n = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 14)); for (let k = 1; k <= n; k++) { const e = under(p.x + (q.x - p.x) * k / n, p.y + (q.y - p.y) * k / n, true); if (e) poke(e); } }
  const live = () => mode === "play" || mode === "fix";
  cv.addEventListener("pointerdown", ev => {
    S.unlock(); if (!live()) return; finger = at(ev);
    const kind = scene.def.play; held = null;
    if (mode === "play" && kind === "hold") { grow(under(finger.x, finger.y)); if (held) return; }
    if (mode === "play" && kind === "throw") { const e = under(finger.x, finger.y, true); if (e) { poke(e); if (e.id !== "earth") { held = e; e.vx = e.vy = 0; e.gx = e.x - finger.x; e.gy = e.y - finger.y; } return; } }
    touch(finger, finger);
  });
  function grow(e) { if (e) { held = e; e.since = now; lastPoke = now; S.play("grow"); } }
  window.addEventListener("pointermove", ev => {
    if (!finger || !live()) return; const q = at(ev), kind = scene.def.play;
    if (mode === "play" && kind === "hold") { // 划着走也行：离开一个就松开，碰到下一个接着憋
      const e = under(q.x, q.y); if (held && e !== held) { const h = held; held = null; convert(h); } if (!held && mode === "play") grow(e);
    } else if (held) { held.tx = Math.max(24, Math.min(376, q.x + held.gx)); held.ty = Math.max(H * .2, Math.min(H * .97, q.y + held.gy)); }
    else touch(finger, q);
    finger = q;
  });
  function letGo() { finger = null; const e = held; held = null; if (e && !e.done && mode === "play") convert(e); }
  ["pointerup", "pointercancel", "blur"].forEach(n => window.addEventListener(n, letGo));

  // ---- 每一帧的动静
  function step(dt) {
    parts = parts.filter(p => (p.t += dt) < p.life); parts.forEach(p => { p.vy += 420 * dt; p.x += p.vx * dt; p.y += p.vy * dt; });
    if (!scene || mode === "zoom") return;
    const kind = scene.def.play;
    if (kind === "dodge") scene.ents.forEach(e => { const t = now - e.run, m = e.done || t > 1.2 ? 0 : Math.min(1, t / .14, (1.2 - t) / .3); e.x = Math.max(36, Math.min(364, e.hx + (e.side || 0) * 26 * m)); });
    if (kind === "hold" && held) { lastPoke = now; held.hold = Math.min(1, Math.max(0, (now - held.since - .12) / .95)); if (now - held.since > 1.6) { const e = held; held = null; convert(e); } }
    if (kind === "throw" && !scene.spread) fly(dt);
    if (kind === "chase") scene.ents.forEach(e => {
      if (!e.done) {
        if (e.ex === "left" || e.ex === "right") { e.x += (e.ex === "left" ? -92 : 66) * dt; if (e.x < -50) e.x = 450; if (e.x > 450) e.x = -50; e.y = e.hy - Math.abs(Math.sin(now * 9 + e.ph)) * 2; }
        if (e.ex === "drift") { e.x = e.hx + Math.sin(now * .8 + e.ph) * 52; e.y = e.hy + Math.sin(now * 1.3 + e.ph) * 8; }
        if (e.ex === "flee") { // 手指靠近就飞开，几次后累了就飞不动
          if (finger && e.tired < 3 && !e.fly && Math.hypot(finger.x - e.x, finger.y - e.y + 25) < 78) { e.fly = now; e.tired++; e.from = e.x; e.to = e.x < 200 ? 235 + e.tired * 25 : 165 - e.tired * 25; S.play("flap"); }
          if (e.fly) { const t = Math.min(1, (now - e.fly) / .55); e.x = e.from + (e.to - e.from) * t; e.y = e.hy - Math.sin(Math.PI * t) * 70; if (t >= 1) e.fly = 0; }
        }
      }
    });
  }
  function fly(dt) { // 太空：拖着甩出去，撞到谁谁就变，被撞的也会飞出去接着撞
    scene.ents.forEach(e => {
      if (e === held) {
        if (e.tx !== undefined) { const k = 1 - Math.exp(-30 * dt), x = e.x, y = e.y; e.x += (e.tx - x) * k; e.y += (e.ty - y) * k; if (dt) { const m = 1 - Math.exp(-18 * dt); e.vx += ((e.x - x) / dt - e.vx) * m; e.vy += ((e.y - y) / dt - e.vy) * m; } }
        return;
      }
      e.tx = undefined; const v = Math.hypot(e.vx, e.vy);
      if (v > 1300) { e.vx *= 1300 / v; e.vy *= 1300 / v; }
      if (v > 70 && mode !== "fix") {
        e.x += e.vx * dt; e.y += e.vy * dt; const f = Math.exp(-1.3 * dt); e.vx *= f; e.vy *= f;
        if (e.x < 34 && e.vx < 0 || e.x > 366 && e.vx > 0) { e.vx *= -.8; S.play("tap"); }
        if (e.y < H * .22 && e.vy < 0 || e.y > H * .97 && e.vy > 0) { e.vy *= -.8; S.play("tap"); }
      } else { const k = Math.min(1, dt * 2.6); e.vx = e.vy = 0; e.x += (e.hx - e.x) * k; e.y += (e.hy - e.y) * k; }
    });
    const size = o => o.done ? [o.pic.bw, o.pic.bh] : [o.pic.w, o.pic.h];
    scene.ents.forEach(a => {
      if (!a.pic || Math.hypot(a.vx, a.vy) < 130) return;
      scene.ents.forEach(b => {
        if (b === a || b === held || !b.pic || now - b.hit < .3 || now - a.hit < .06) return;
        const p = size(a), q = size(b), dx = b.x - a.x, dy = b.y - q[1] / 2 - a.y + p[1] / 2, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d, v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (d > (p[0] + p[1] + q[0] + q[1]) * .21 || v < 60) return;
        b.hit = now; S.play("boing"); if (b.id !== "earth") { b.vx += nx * v * .85; b.vy += ny * v * .85; }
        if (a !== held) { const r = b.id === "earth" ? 1.7 : .9; a.vx -= nx * v * r; a.vy -= ny * v * r; }
        if (!b.done && mode === "play") convert(b);
      });
    });
  }

  // ---- 镜头拉远：旧的一层裁成新一层里那个洞的形状，边一直贴着洞口
  function snap() { const c = A.canvas(cv.width, cv.height); parts = []; shake = 0; paint(c.getContext("2d"), scene, false); return c; }
  function zoomTo(i) {
    mode = "wait"; finger = held = null;
    need(i).then(() => {
      if (!scene || scene.i !== i - 1) return;
      const shot = snap(), next = make(i), d = next.def, b = bgBox(d.bg), a = d.hole;
      if (a.on) { const e = next.ents.find(o => o.id === a.on), p = e.pic; zoom = { x: e.x, y: e.y - p.h / 2, w: p.w * .97, h: p.h * .97 }; } else zoom = { x: b.x + a.x * b.w, y: b.y + a.y * b.h, w: a.w * b.w, h: a.h * b.h };
      zoom.t = 0; zoom.shot = shot; zoom.shape = a.shape; zoom.top = Math.hypot(FULL / zoom.w, H / zoom.h) * 1.08; // 洞口大到盖满屏幕，就是起点
      scene = next; mode = "zoom"; hush(); show(null); S.play("zoom"); stage.classList.toggle("dark", !!d.dark);
      if (i < LAST) need(i + 1);
    });
  }

  // ---- 补救公告
  function offer() {
    const left = K.fixes.filter(f => chosen.indexOf(f) < 0).sort(() => Math.random() - .5).slice(0, 2), box = el("div", "fix");
    box.appendChild(el("div", "who", K.who)); hush();
    left.forEach(f => box.appendChild(btn("btn cream", f.from, () => { if (locked) return; locked = true; apply(f); })));
    show(box);
  }
  function slam(text, bad, long, foot) {
    const s = el("div", "slam" + (long ? " long" : "")), big = el("div", "big"), i = text.indexOf(bad), cut = long ? text.length - (bad.length > 1 ? bad.length : 2) : 3;
    const add = t => { for (const ch of t) big.appendChild(el("span", "", ch)); };
    const put = (from, to) => { if (i >= from && i < to) { add(text.slice(from, i)); big.appendChild(el("span", "bad", bad)); add(text.slice(i + bad.length, to)); } else add(text.slice(from, to)); };
    put(0, cut); big.appendChild(document.createElement("br")); put(cut, text.length);
    s.appendChild(big); s.appendChild(el("div", "ok", K.live)); if (foot) s.appendChild(foot);
    S.play("slam"); setTimeout(() => buzz("heavy"), 430); show(s);
  }
  function apply(f) {
    chosen.push(f); hush(); slam(f.to, f.bad, true);
    later(() => { fx[f.fx] = true; scene.ents.forEach(e => { if (f.fx === "copy") e.copyAt = 1e9; bake(e); }); spread(scene); }, 500); // 趁公告挡着先烤好
    later(() => {
      show(null); news(f.line); S.play(f.fx); locked = false; shake = 7;
      scene.ents.forEach((e, n) => { e.at = now + n * .06; if (f.fx === "copy") e.copyAt = e.at; burst(e.x, e.y - e.w * .5, "#ffe9a8", 6, e.w); });
      later(cleared, 2300);
    }, 1750);
  }

  // ---- 报纸
  let poster = "";
  function paper() {
    // 照片：太空那一层按 6:7 的画幅重新摆开再拍；左下角是管理员
    const c = A.canvas(600, 700), p = c.getContext("2d"), k = 600 / 571; parts = [];
    p.setTransform(k, 0, 0, k, 0, 0); p.drawImage(A.img[scene.def.bg], 0, -95, 571, 857);
    arrange(scene.ents, 571, 14, 653, 1.6); things(p, scene, 571, 667);
    const me = A.canvas(344, 344), m = me.getContext("2d"), a = A.poop("admin", 160, 6, fx, 3), s = Math.min(300 / Math.max(a.bw, a.uw), 262 / a.top); // 下面 60 是名牌
    m.fillStyle = "#ffc93c"; m.fillRect(0, 0, 344, 344); m.drawImage(a.c, 172 + a.l * s, 284 + a.t * s, a.w * s, a.h * s);
    const pool = hits.filter(h => K.lines[h].length <= 15), pick = [];
    while (pick.length < 4 && pool.length) pick.push(K.lines[pool.splice(Math.floor(Math.random() * pool.length), 1)[0]]);
    const fonts = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('900 40px "PWS"', "世"), document.fonts.load('900 40px "PW"', "世")]) : Promise.resolve();
    fonts.catch(() => {}).then(() => {
      poster = window.POSTER(c, me, chosen, pick); mode = "end"; hush(); S.play("paper");
      const e = el("div", "end"), img = el("img", "paper"), acts = el("div", "acts"); img.src = poster; img.alt = K.paper.name;
      acts.appendChild(btn("btn", K.post, postNote)); acts.appendChild(saveBtn()); acts.appendChild(btn("btn cream", K.replay, start));
      e.appendChild(jail()); e.appendChild(img); e.appendChild(acts); show(e);
    });
  }
  function jail() { // 最后一条公告也打错：关注我 -> 关住我，栏杆落下来把管理员关住，再冒出箭头指着右上角的「更多」（关注在那里面）
    const F = K.follow, i = F.to.indexOf(F.bad), box = el("div", "follow"), cage = el("div", "cage"), big = el("div", "say", F.to.slice(0, i));
    const c = A.canvas(240, 240), g2 = c.getContext("2d"), a = A.poop("admin", 160, 6, { kiss: fx.kiss, round: fx.round }, 2), s = Math.min(200 / a.bw, 212 / a.top); g2.drawImage(a.c, 120 + a.l * s, 232 + a.t * s, a.w * s, a.h * s);
    cage.appendChild(c); cage.appendChild(el("div", "bars"));
    big.appendChild(el("span", "bad", F.bad)); big.appendChild(document.createTextNode(F.to.slice(i + F.bad.length)));
    box.appendChild(cage); box.appendChild(big); box.appendChild(el("div", "arrow"));
    box.addEventListener("click", () => { S.play("boing"); cage.classList.remove("rattle"); void cage.offsetWidth; cage.classList.add("rattle"); });
    later(() => S.play("slam"), 780); later(() => buzz("heavy"), 1200); later(() => S.play("boing"), 2000); return box;
  }
  function saveBtn() { // 存相册直接写在点击事件里：平台检测要看得出是用户点的
    const b = el("button", "btn cream", K.save); b.type = "button";
    b.addEventListener("click", () => {
      S.unlock(); if (!mini || typeof mini.saveImageToPhotosAlbum !== "function") { toast(K.noHost); return; }
      try { mini.saveImageToPhotosAlbum({ filePath: poster, success: () => toast(K.saved), fail: () => toast(K.saveFail) }); } catch (e) { toast(K.saveFail); }
    });
    return b;
  }
  function postNote() {
    if (!mini || typeof mini.postNote !== "function") { toast(K.noHost); return; }
    try { mini.postNote({ title: K.noteTitle, content: K.noteBody, pageType: "photo_publish", mediaInfo: { image_resources: [{ url: poster }] }, success: () => {}, fail: () => {} }); } catch (e) { toast(K.noHost); }
  }

  // ---- 画
  function sprite(c, s, e, dx, dy, k) {
    if (!e.pic) return;
    const t = Math.max(0, now - e.at), b = e.done && t < 1 ? Math.exp(-5 * t) * Math.sin(17 * t + 1.2) * .42 : 0, idle = e.done ? Math.sin(now * 3 + e.ph) * .016 : 0;
    let x = e.x + dx, y = e.y + dy, rot = 0;
    if (!e.done) {
      if (mode !== "zoom") rot = Math.sin(now * 2.2 + e.ph) * .025 * Math.min(1, now - calm);
      if (e.hold) { k *= 1 + e.hold * .6; x += Math.sin(now * 75) * e.hold * 3; }
      if (now - e.run < 1.2) x += Math.sin(now * 55 + e.ph) * 1.6;
      const j = (now - e.hop) / .34; if (j > 0 && j < 1) y -= Math.sin(Math.PI * j) * 16;
      if (mode === "zoom" && s.def.hole.rise === e.id) { const t = Math.min(1, Math.max(0, (zoom.t - .62) / .38)) - 1; k *= 1 + 2.7 * t * t * t + 1.7 * t * t; if (k <= 0) return; } // 岛先落稳，它再冒出来
      if (s.def.float) y += Math.sin(now * 1.4 + e.ph) * 5;
    } else {
      if (fx.ice) y -= e.pic.bw * .2 * e.k;
      if (fx.round) { x += Math.sin(now * .9 + e.ph) * 8; y += Math.sin(now * 1.3 + e.ph * 2) * 10 - 6; rot = Math.sin(now * .7 + e.ph) * .18; }
      if (fx.kiss && e.w < 160) { const d = e.x < 200 ? 1 : -1, m = Math.max(0, Math.sin(now * 2.6)); x += d * m * 8; rot += d * m * .14; }
    }
    c.save(); c.translate(x, y); c.rotate(rot); k *= e.k; c.scale(k * (1 + b + idle), k * (1 - b - idle)); A.put(c, e.pic); c.restore();
  }
  function things(c, s, w0, h0) {
    if (!s.def.dark) s.ents.forEach(e => { // 接触影
      if (!e.pic || (mode === "zoom" && s.def.hole.rise === e.id && zoom.t < .8) || (s.def.air && s.def.air.indexOf(e.id) >= 0)) return;
      const w = e.done ? e.pic.bw : e.pic.w * (1 + e.hold * .6), y = e.fly ? e.hy : e.y;
      A.shadow(c, e.x + 2, y - 1, w, e.done && fx.round ? .7 : 1);
    });
    const order = held && s === scene ? s.ents.filter(e => e !== held).concat(held) : s.ents;
    order.forEach(e => {
      const n = e.done && fx.copy ? Math.min(1, Math.max(0, (now - e.copyAt) * 3)) : 0;
      const w = e.w * e.k;
      if (n) { sprite(c, s, e, -w * .46, -w * .26, .48 * n); sprite(c, s, e, w * .46, -w * .26, .48 * n); }
      sprite(c, s, e, 0, 0, 1);
      if (n) sprite(c, s, e, w * .36, w * .14, .4 * n);
    });
    if (fx.kiss && A.img.heart) s.ents.forEach(e => { if (!e.done) return; const t = (now * .55 + e.ph) % 1, w = e.w * e.k, z = 13 + w * .05; c.globalAlpha = 1 - t; c.drawImage(A.img.heart, e.x + w * .36 + Math.sin(t * 6) * 5 - z / 2, e.y - w * (.7 + t * .6), z, z * window.PICS.heart.h / window.PICS.heart.w); c.globalAlpha = 1; });
    if (fx.ice) for (let i = 0; i < 34; i++) { c.fillStyle = "rgba(255,255,255,.85)"; c.beginPath(); c.arc((i * 97 + Math.sin(now + i) * 14) % w0, (i * 61 + now * (22 + i % 5 * 8)) % h0, 1.6 + i % 3, 0, 7); c.fill(); }
  }
  function paint(c, s, moving) {
    c.setTransform(Q, 0, 0, Q, 0, 0); c.drawImage(s.bg, 0, 0, FULL, H); things(c, s, FULL, H);
    if (moving) parts.forEach(p => { c.fillStyle = p.c; c.beginPath(); c.arc(p.x, p.y, p.r * (1 - p.t / p.life * .7), 0, 7); c.fill(); });
  }
  function hint(c) { // 停手几秒，指向还没变的那个；要按住的圈会变大，要甩的往外拖
    if (now - lastPoke < 2.2) return;
    const left = scene.ents.filter(o => !o.done), e = left.find(o => o.x > 30 && o.x < 370); if (!e || !e.pic) return;
    const t = (now - lastPoke) % 1.3 / 1.3, kind = scene.def.play, far = left.find(o => o !== e) || e, y0 = o => o.y - o.pic.h * .45, m = kind === "throw" ? Math.min(1, t * 1.5) * .55 : 0, cx = e.x + (kind === "hold" ? 0 : kind === "throw" ? (far.x - e.x) * m : Math.sin(t * 6.28) * 22), cy = y0(e) + (y0(far) - y0(e)) * m;
    c.fillStyle = "rgba(255,255,255,.35)"; c.beginPath(); c.arc(cx, cy, kind === "hold" ? 16 + t * 40 : 25, 0, 7); c.fill();
    c.fillStyle = "rgba(255,255,255,.92)"; c.beginPath(); c.arc(cx, cy, 14, 0, 7); c.fill();
  }
  let prev = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (ts - prev) / 1000 || 0); prev = ts; now += dt;
    if (mode === "end") return;
    if (mode === "title") {
      g.setTransform(Q, 0, 0, Q, 0, 0); g.clearRect(0, 0, FULL, H);
      const top = ui.querySelector(".post"), lim = top ? (top.getBoundingClientRect().top - stage.getBoundingClientRect().top) / stage.clientHeight * H : H * .5, k = Math.min(1.15, Math.max(.3, (lim - 70) / 215)), y = lim - 6 + Math.sin(now * 1.8) * 4, b = Math.sin(now * 3) * .012;
      g.save(); g.translate(200, y); g.scale(k * (1 + b), k * (1 - b)); A.put(g, A.byHeight("earth", 196)); g.restore(); return;
    }
    step(dt);
    if (mode === "zoom") {
      zoom.t += dt / 1.9; const z = zoom, e = Math.min(1, z.t), s = e * e * (3 - 2 * e), k = Math.pow(z.top, 1 - s), ox = (FULL / 2 - z.top * z.x) / (1 - z.top) * (1 - k), oy = (H / 2 - z.top * z.y) / (1 - z.top) * (1 - k);
      g.setTransform(Q * k, 0, 0, Q * k, Q * ox, Q * oy); g.drawImage(scene.bg, 0, 0, FULL, H);
      if (z.shape === "round") { things(g, scene, FULL, H); inHole(z, k, s); if (scene.def.hole.rise) things(g, { def: scene.def, ents: scene.ents.filter(o => o.id === scene.def.hole.rise) }, 0, 0); } else { inHole(z, k, s); things(g, scene, FULL, H); }
      if (zoom.t >= 1) { zoom = null; mode = "play"; calm = now; lastPoke = now - .8; } return;
    }
    shake *= Math.exp(-9 * dt); paint(g, scene, true);
    cv.style.transform = shake > .3 ? `translate(${Math.sin(now * 70) * shake * .6}px,${Math.cos(now * 83) * shake * .6}px)` : "";
    if (mode === "play") hint(g);
  }

  // 旧画面填满洞口：先和屏幕一样宽，洞口比屏幕小了就跟着洞口缩
  function inHole(z, k, s) {
    const l = z.x - z.w / 2, t = z.y - z.h / 2, r = z.w * (z.shape === "arch" ? .5 : .06), w = Math.max(Math.min(z.w, FULL / k), Math.min(z.h, H / k) * FULL / H), h = w * H / FULL;
    g.save(); g.globalAlpha = Math.max(0, Math.min(1, (1 - s) * 6)); g.beginPath();
    if (z.shape === "round") g.ellipse(z.x, z.y, z.w / 2, z.h / 2, 0, 0, 7);
    else { const b = z.shape === "arch" ? 0 : r; g.moveTo(l, t + r); g.arcTo(l, t, l + r, t, r); g.lineTo(l + z.w - r, t); g.arcTo(l + z.w, t, l + z.w, t + r, r); g.lineTo(l + z.w, t + z.h - b); g.arcTo(l + z.w, t + z.h, l + z.w - b, t + z.h, b); g.lineTo(l + b, t + z.h); g.arcTo(l, t + z.h, l, t + z.h - b, b); g.closePath(); }
    g.clip(); g.drawImage(z.shot, z.x - w / 2, z.y - h / 2, w, h); g.restore();
  }

  // ---- 开场
  function opening() {
    const slot = $("slot"), send = $("send"), cs = [].slice.call($("cands").children);
    cs.forEach(b => b.addEventListener("click", () => { S.unlock(); S.play("tap"); cs.forEach(o => o.classList.toggle("on", o === b)); slot.textContent = b.textContent; send.disabled = false; }));
    send.addEventListener("click", () => {
      if (locked) return; locked = true; S.unlock();
      slam(K.paper.head, "便", false, btn("btn cream", K.undo, b => { b.disabled = true; S.play("no"); toast(K.undoFail, 1500); setTimeout(() => need(0).then(start), 1500); }));
    });
  }
  if (mini && typeof mini.getWindowInfo === "function") {
    try {
      mini.getWindowInfo({ fail: () => {}, success: i => {
        const m = i.menuButtons || {}, low = Math.max(i.safeArea && i.safeArea.top || 0, ...["capsule", "back", "me", "share"].map(n => m[n] && m[n].height ? m[n].bottom : 0));
        const cap = m.capsule, b = stage.getBoundingClientRect(); // 关注卡放在胶囊左边、和它同一行；旧容器没有胶囊，就放到按钮下面，不出箭头
        if (cap && cap.width > 0 && cap.left > b.left + 200 && cap.left < b.right) { stage.style.setProperty("--cap", b.right - cap.left + "px"); stage.style.setProperty("--row", cap.bottom - cap.height / 2 + "px"); }
        else if (m.me || m.back) { stage.classList.add("old"); stage.style.setProperty("--row", low + 40 + "px"); }
        if (low) stage.style.setProperty("--top", low + 10 + "px");
      } });
    } catch (e) { /* 旧客户端用默认留白 */ }
  }
  $("soundBtn").addEventListener("click", () => { S.unlock(); S.set(!S.isOn()); $("soundBtn").classList.toggle("mute", !S.isOn()); });
  window.addEventListener("resize", resize);
  resize(); opening(); A.load("earth"); need(0); requestAnimationFrame(frame);
  window.PW = { // 给自动试玩看的
    get mode() { return mode; }, get scene() { return scene ? scene.i : -1; }, get play() { return scene ? scene.def.play : ""; },
    get left() { return scene ? scene.ents.filter(e => !e.done).map(e => ({ id: e.id, x: e.x / FULL, y: (e.y - e.pic.h * .5) / H })) : []; }
  };
})();
