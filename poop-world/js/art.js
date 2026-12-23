// 图片素材的读取，和「变完」那张图上叠错字效果。原点都在物体底边中点，往上是负 y。
// PICS[键] = { w, h, tip: 尖顶的 x, face: [嘴 x, 嘴 y, 眼距], rows: 每一行的左右边 }，都是 0~1 的比例，由 art/cut.py 量好
window.ART = (function () {
  "use strict";
  const img = {}, P = window.PICS, wait = {};
  function load(k) { return wait[k] || (wait[k] = new Promise(ok => { if (!P[k]) { ok(); return; } const i = new Image(); i.onload = () => { img[k] = i; ok(); }; i.onerror = () => ok(); i.src = "./assets/img/" + k + ".webp"; })); }
  function canvas(w, h) { const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
  function put(g, s) { if (s) g.drawImage(s.c, s.l, s.t, s.w, s.h); }
  function byHeight(k, h) { const i = img[k]; if (!i) return null; const w = h * P[k].w / P[k].h; return { c: i, l: -w / 2, t: -h, w: w, h: h }; }

  // 接触影：一张软圆片，压扁了用
  let dot = null;
  function shadow(g, x, y, w, k) { if (!dot) { dot = canvas(128, 128); const d = dot.getContext("2d"), r = d.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, "rgba(60,25,35,.46)"); r.addColorStop(.55, "rgba(60,25,35,.24)"); r.addColorStop(1, "rgba(60,25,35,0)"); d.fillStyle = r; d.fillRect(0, 0, 128, 128); } g.globalAlpha = k; g.drawImage(dot, x - w * .62, y - w * .125, w * 1.24, w * .25); g.globalAlpha = 1; }

  const ICE = ["#ffb3c7", "#a8ead2", "#fff0b8", "#bcd0ff", "#dfc0ff"], SPR = ["#ff5a7a", "#36b5a2", "#ffb400", "#7a6cf0"];
  // 揉成球：身子逐行拉到圆的弦长，尖顶原样留着
  function ball(i, m, D, q) {
    const R = m.rows.length, big = Math.max.apply(0, m.rows.map(r => r[1] - r[0])), sm = m.rows.map((r, n) => [0, 1].map(j => { let t = 0, c = 0; for (let k = Math.max(0, n - 2); k <= Math.min(R - 1, n + 2); k++) { t += m.rows[k][j]; c++; } return t / c; }));
    let from = m.rows.findIndex(r => r[1] - r[0] > big * .62); from = Math.min(.42, Math.max(0, from / R)); if (from > m.face[1] - .1) from = Math.max(0, m.face[1] - .1);
    const up = Math.ceil(D * .3), c = canvas(D * q, (D + up) * q), g = c.getContext("2d"), N = Math.ceil(D * q), iw = i.naturalWidth, ih = i.naturalHeight; g.scale(q, q);
    const tw = D * .92, th = tw * ih / iw * from; if (from) g.drawImage(i, 0, 0, iw, ih * (from + .03), (D - tw) / 2, up + D * .09 - Math.min(th, up + D * .05), tw, Math.min(th, up + D * .05) * (from + .03) / from);
    g.save(); g.beginPath(); g.arc(D / 2, up + D / 2, D / 2 - .5, 0, 7); g.clip();
    for (let n = 0; n < N; n++) {
      const v = (n + .5) / N, sv = from + (1 - from) * v, f = Math.min(R - 1.001, Math.max(0, sv * R - .5)), k = Math.floor(f), t = f - k, y = v * D - D / 2, half = Math.sqrt(Math.max(0, D * D / 4 - y * y)) + 1.5;
      let l = sm[k][0] * (1 - t) + sm[k + 1][0] * t, r = sm[k][1] * (1 - t) + sm[k + 1][1] * t; const d = (r - l) * .05; l += d; r -= d;
      g.drawImage(i, l * iw, sv * ih, Math.max(1, (r - l) * iw), Math.max(1, (1 - from) * ih / N), D / 2 - half, up + n / N * D, half * 2, D / N + .6);
    }
    const s = g.createRadialGradient(D * .36, up + D * .3, D * .08, D * .5, up + D * .5, D * .56); s.addColorStop(0, "rgba(255,255,255,.28)"); s.addColorStop(.5, "rgba(255,255,255,0)"); s.addColorStop(1, "rgba(70,15,40,.42)");
    g.globalCompositeOperation = "source-atop"; g.fillStyle = s; g.fillRect(0, up, D, D); g.restore();
    return { c: c, up: up, from: from };
  }
  // 变完的样子 + 目前生效的错字
  function poop(k, w, n, fx, q) {
    const i = img[k + "_p"], m = P[k + "_p"]; if (!i) return null;
    const h = w * m.h / m.w, any = fx.ice || fx.kiss || fx.umb || fx.round;
    if (!any) return { c: i, l: -w / 2, t: -h, w: w, h: h, bw: w, bh: h, uw: 0, top: h, bot: 0 };
    const s = Math.min(w, h), L = -w * .5 - s * .3, T = -h - s * 1.05, B = fx.ice ? s * .85 : s * .06, c = canvas(-2 * L * q, (B - T) * q), g = c.getContext("2d"); g.scale(q, q); g.translate(-L, -T);
    let bw = w, bh = h, body = i, tip = m.tip, face = m.face, um = 0, top = h, bot = 0;
    if (fx.round) {
      const D = s * 1.02, o = ball(i, m, D, q), fy = (face[1] - o.from) / (1 - o.from), r = m.rows[Math.min(m.rows.length - 1, Math.floor(face[1] * m.rows.length))], y = fy * D - D / 2, half = Math.sqrt(Math.max(0, D * D / 4 - y * y));
      body = o.c; bw = D; bh = top = D + o.up; tip = .5; face = [.5 + ((face[0] - r[0]) / (r[1] - r[0]) - .5) * 2 * half / D, (o.up + fy * D) / bh, face[2]];
    }
    if (fx.ice) { const cw = Math.min(bw, s * 1.1) * .82, ch = cw * P.cone.h / P.cone.w; bot = Math.min(ch, s * .72) - s * .13; g.drawImage(img.cone, -cw / 2, -s * .13, cw, bot + s * .13); }
    if (fx.umb) { const u = n % 2 ? "umbr" : "umbt", uw = s * (w > 160 ? .82 : 1.02), uh = uw * P[u].h / P[u].w; um = uw + Math.abs(tip - .5) * bw * 2; top = bh - (fx.round ? s * .3 : s * .02) + uh * .66; g.drawImage(img[u], (tip - .5) * bw - uw / 2, -top, uw, uh); }
    if (fx.ice) {
      const t = canvas(bw * q, bh * q), b = t.getContext("2d"); b.scale(q, q); b.drawImage(body, 0, 0, bw, bh);
      b.globalCompositeOperation = "source-atop"; b.globalAlpha = .34; b.fillStyle = ICE[n % 5]; b.fillRect(0, 0, bw, bh); b.globalAlpha = 1; const ws = b.createLinearGradient(0, 0, 0, bh * .5); ws.addColorStop(0, "rgba(255,255,255,.6)"); ws.addColorStop(1, "rgba(255,255,255,0)"); b.fillStyle = ws; b.fillRect(0, 0, bw, bh); b.lineCap = "round";
      for (let j = 0; j < 22; j++) { const x = (j * .618 % 1) * bw, y = (j * .377 % 1) * bh; if (Math.abs(y / bh - face[1]) < .12 && Math.abs(x / bw - face[0]) < .24) continue; b.strokeStyle = SPR[j % 4]; b.lineWidth = s * .026; b.beginPath(); b.moveTo(x, y); b.lineTo(x + s * .045 * Math.cos(j * 2), y + s * .045 * Math.sin(j * 2)); b.stroke(); }
      body = t;
    }
    g.drawImage(body, -bw / 2, -bh, bw, bh);
    if (fx.kiss) { const x = (face[0] - .5) * bw, y = -bh + face[1] * bh, lw = Math.max(s * .19, face[2] * bw * .42), lh = lw * P.lips.h / P.lips.w; g.fillStyle = "rgba(255,80,120,.38)"; [-1, 1].forEach(d => { g.beginPath(); g.ellipse(x + d * lw * 1.45, y + lh * .1, lw * .42, lw * .26, 0, 0, 7); g.fill(); }); g.drawImage(img.lips, x - lw / 2, y - lh * .4, lw, lh); }
    return { c: c, l: L, t: T, w: c.width / q, h: c.height / q, bw: bw, bh: bh, uw: um, top: top, bot: bot }; // uw 伞占的宽，top 和 bot 是原点往上、往下各多高
  }
  return { load: load, img: img, canvas: canvas, put: put, byHeight: byHeight, poop: poop, shadow: shadow };
})();
