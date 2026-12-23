// 《世界日报》头版，1080×1440
window.POSTER = function (photo, me, fixes, briefs) {
  "use strict";
  const T = window.TEXT.paper, c = document.createElement("canvas"), g = c.getContext("2d"), INK = "#2b2320", RED = "#c8323c";
  c.width = 1080; c.height = 1440;
  const F = (s, serif) => { g.font = `900 ${s}px ${serif ? '"PWS","Songti SC",serif' : '"PW","PingFang SC","Microsoft YaHei",sans-serif'}`; };
  function text(s, x, y, size, o) { o = o || {}; F(size, !o.sans); g.fillStyle = o.color || INK; g.textAlign = o.align || "left"; g.fillText(s, x, y); }
  function wrap(s, x, y, w, size, lh, o) { // 一行放不下时，从逗号后面断开
    F(size, true); let l = "";
    s.match(/[^，]+，?/g).forEach(p => { if (l && g.measureText((l + p).replace(/，$/, "")).width > w) { text(l, x, y, size, o); y += lh; l = p; } else l += p; });
    text(l, x, y, size, o);
  }
  const rule = (x, y, w, h) => { g.fillStyle = INK; g.fillRect(x, y, w, h); };
  g.fillStyle = "#f5ecd8"; g.fillRect(0, 0, 1080, 1440);
  for (let i = 0; i < 2600; i++) { g.fillStyle = i % 2 ? "rgba(120,85,40,.06)" : "rgba(255,255,255,.22)"; g.fillRect(Math.random() * 1080, Math.random() * 1440, 2 + Math.random() * 5, 2); }
  g.textBaseline = "alphabetic";
  const d = new Date();
  text(T.name, 540, 128, 92, { align: "center" });
  rule(50, 156, 980, 5); rule(50, 205, 980, 2);
  text(`${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`, 50, 192, 24); text(T.issue, 1030, 192, 24, { align: "right" });
  F(100, true); const size = Math.floor(100 * 976 / g.measureText(T.head).width);
  text(T.head, 540, 225 + size * .88, size, { align: "center" });
  text(T.sub, 540, 422, 36, { align: "center", color: RED });
  g.drawImage(photo, 50, 456, 600, 700); g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(50, 456, 600, 700);
  text(T.caption, 650, 1188, 20, { align: "right", color: "#7a6a5a" });
  const step = (700 - 194) / Math.max(1, fixes.length - 1); // 右栏和照片同高：第一条的字顶对照片上边，最后一条的字底对下边
  fixes.forEach((f, i) => {
    const y = 456 + i * step;
    if (i) rule(680, y - 30, 350, 2);
    F(100, true); const z = Math.min(68, Math.floor(100 * 350 / g.measureText(f.to).width));
    text(f.to, 680, y + 60, z); text(T.was + f.from, 680, y + 104, 24, { color: "#7a6a5a" });
    wrap(f.line, 680, y + 152, 350, 28, 40);
  });
  rule(50, 1208, 980, 3);
  g.drawImage(me, 50, 1232, 172, 172); g.lineWidth = 3; g.strokeStyle = INK; g.strokeRect(50, 1232, 172, 172);
  g.fillStyle = INK; g.fillRect(50, 1374, 172, 30); text(T.me, 136, 1397, 22, { align: "center", color: "#fff" });
  [[246, T.brief, briefs.slice(0, 4)], [680, T.fixHead, T.fix.split("\n")]].forEach(a => { text(a[1], a[0], 1260, 32, { color: RED }); a[2].forEach((b, i) => text(b, a[0], 1300 + i * 34, 25)); });
  return c.toDataURL("image/jpeg", .9);
};
