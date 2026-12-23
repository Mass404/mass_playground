// Scene, input, hand, tail, mood.
(function () {
  "use strict";
  var D = window.Dog, A = window.DogAssets, P = D.Platform;

  var stage = document.getElementById("stage");
  var under = document.getElementById("under"), glCanvas = document.getElementById("gl"), over = document.getElementById("over");
  var uctx = under.getContext("2d"), octx = over.getContext("2d");
  var renderer = null;
  try { renderer = new D.Renderer(glCanvas); } catch (e) { renderer = null; }
  var breath = new D.Breath();

  var W = 0, H = 0, dpr = 1;
  var dog = null; // current dog runtime
  var cache = {};
  var lay = { x: 0, y: 0, s: 1 }; // dog body top-left and scale (screen px per image px)

  // ------------------------------------------------------------ loading
  function loadImage(src) {
    return new Promise(function (res, rej) {
      var im = new Image();
      im.onload = function () { res(im); };
      im.onerror = function () { rej(new Error(src)); };
      im.src = src;
    });
  }
  function shadowSprite(img, blur) {
    var pad = blur * 3, c = document.createElement("canvas");
    c.width = img.width + pad * 2; c.height = img.height + pad * 2;
    var g = c.getContext("2d");
    g.filter = "blur(" + blur + "px)";
    g.drawImage(img, pad, pad);
    g.filter = "none";
    g.globalCompositeOperation = "source-in";
    g.fillStyle = "#2a1a0c";
    g.fillRect(0, 0, c.width, c.height);
    c.pad = pad;
    return c;
  }

  function loadDog(meta) {
    if (cache[meta.id]) return Promise.resolve(cache[meta.id]);
    return Promise.all([loadImage("assets/img/" + meta.id + ".webp"), loadImage("assets/img/" + meta.id + "-tail.webp")]).then(function (ims) {
      var d = { meta: meta, body: ims[0], tail: ims[1] };
      d.bodyShadow = shadowSprite(d.body, 14);
      d.tailShadow = shadowSprite(d.tail, 10);
      if (renderer) {
        var hair = D.hairMap(d.body, 520);
        d.texBody = renderer.texture(d.body);
        d.texHair = renderer.texture(hair);
        d.texTail = renderer.texture(d.tail);
      }
      var cols = 36, rows = Math.round(cols * meta.body.h / meta.body.w);
      d.mesh = D.grid(cols, rows);
      d.skin = new Float32Array(d.mesh.uv.length); // skin drag offset, px
      d.tailMesh = D.grid(3, 18);
      cache[meta.id] = d;
      return d;
    });
  }

  // ------------------------------------------------------------ layout
  function resize() {
    var r = stage.getBoundingClientRect();
    W = r.width; H = r.height;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    [under, glCanvas, over].forEach(function (c) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); });
    layout();
  }
  function layout() {
    if (!dog) return;
    var m = dog.meta, totalH = Math.max(m.body.h, m.tail.at[1] + m.tail.h);
    var s = Math.min((H * 0.94) / totalH, (W * 0.98) / m.body.w);
    lay.s = s;
    lay.x = (W - m.body.w * s) / 2;
    lay.y = (H - totalH * s) / 2;
    hand.scale = (m.body.w * s * 0.5) / A.hand.w;
    hand.scale = Math.max(hand.scale, (W * 0.34) / A.hand.w);
  }

  // ------------------------------------------------------------ hand
  var hand = {
    img: null, sleeve: null, shadow: null,
    x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0,
    show: 0, // 0 = withdrawn, 1 = over the dog
    press: 0, down: false, active: false, scale: 1,
  };
  function shoulder() { return [W * 0.8, H * 1.45]; }
  function handAngle(x, y) {
    var s = shoulder();
    return Math.atan2(-(s[0] - x), s[1] - y);
  }
  function buildHandShadow() {
    var h = A.hand, ext = 1600, c = document.createElement("canvas");
    c.width = h.w; c.height = h.h + ext;
    var g = c.getContext("2d");
    g.drawImage(hand.img, 0, 0);
    g.fillStyle = g.createPattern(hand.sleeve, "repeat-y");
    g.translate(0, h.h - 2);
    g.fillRect(0, 0, h.w, ext);
    hand.shadow = shadowSprite(c, 12);
  }

  // ------------------------------------------------------------ input
  var pointer = { id: null, mouse: false };
  function local(e) {
    var r = stage.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }
  stage.addEventListener("pointerdown", function (e) {
    if (pointer.id !== null && pointer.id !== e.pointerId) return;
    pointer.id = e.pointerId;
    pointer.mouse = e.pointerType === "mouse";
    var p = local(e);
    if (!hand.active) { hand.x = hand.tx = p[0]; hand.y = hand.ty = p[1]; }
    hand.tx = p[0]; hand.ty = p[1];
    hand.active = true; hand.down = true;
    try { stage.setPointerCapture(e.pointerId); } catch (err) {}
    breath.start();
    hint.done = true;
  });
  stage.addEventListener("pointermove", function (e) {
    if (e.pointerType === "mouse") {
      pointer.mouse = true;
      var p = local(e);
      if (!hand.active) { hand.x = p[0]; hand.y = p[1]; }
      hand.tx = p[0]; hand.ty = p[1]; hand.active = true;
      return;
    }
    if (e.pointerId !== pointer.id) return;
    var q = local(e);
    hand.tx = q[0]; hand.ty = q[1];
  });
  function release(e) {
    if (e.pointerId !== pointer.id) return;
    pointer.id = null;
    hand.down = false;
    if (e.pointerType !== "mouse") hand.active = false;
  }
  stage.addEventListener("pointerup", release);
  stage.addEventListener("pointercancel", release);
  stage.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse" && pointer.id === null) hand.active = false; });

  // ------------------------------------------------------------ simulation
  var mood = 0, time = 0, breathPhase = 0, wagPhase = 0, hearts = [], heartClock = 0, fullBuzz = false;
  var headAng = 0, kick = { side: 0, charge: 0, t: 0, chargeSide: 0 }, words = [], strokeDist = 0, lastWagHalf = 0;
  var milestones = [
    { at: 0.3, text: "舒服～", hearts: 3, buzz: "light" },
    { at: 0.6, text: "好开心！", hearts: 5, buzz: "light" },
    { at: 0.92, text: "最喜欢你了！", hearts: 9, buzz: "medium" },
  ];
  var reached = 0, safeTop = 0;
  var hint = { done: false, t: 0 };

  function step(dt) {
    time += dt;
    // Hand follows the pointer; withdraws toward the shoulder when not active.
    var px = hand.x, py = hand.y;
    var k = 1 - Math.exp(-dt * 28);
    hand.x += (hand.tx - hand.x) * k;
    hand.y += (hand.ty - hand.y) * k;
    hand.show += ((hand.active ? 1 : 0) - hand.show) * (1 - Math.exp(-dt * (hand.active ? 22 : 9)));
    hand.press += ((hand.down ? 1 : 0) - hand.press) * (1 - Math.exp(-dt * 14));
    var vx = (hand.x - px) / Math.max(dt, 1e-3), vy = (hand.y - py) / Math.max(dt, 1e-3);
    hand.vx += (vx - hand.vx) * 0.35; hand.vy += (vy - hand.vy) * 0.35;
    if (!dog) return;

    var m = dog.meta, s = lay.s, bw = m.body.w * s, bh = m.body.h * s;
    var ang = handAngle(hand.x, hand.y), ca = Math.cos(ang), sa = Math.sin(ang), hs = hand.scale;
    // Contact capsule: palm -> 60% of the way to the fingertips.
    var tipX = (A.hand.tip[0] - A.hand.palm[0]) * hs * 0.6, tipY = (A.hand.tip[1] - A.hand.palm[1]) * hs * 0.6;
    var fx = hand.x + tipX * ca - tipY * sa, fy = hand.y + tipX * sa + tipY * ca;
    var R = A.hand.w * hs * 0.34;
    var press = hand.press * hand.show;
    var speed = Math.hypot(hand.vx, hand.vy);
    var dirX = speed > 1 ? hand.vx / speed : 0, dirY = speed > 1 ? hand.vy / speed : 0;
    var push = Math.min(1, speed / 420);
    var mdx = hand.x - px, mdy = hand.y - py;

    var mesh = dog.mesh, uv = mesh.uv, pos = mesh.pos, br = mesh.brush, sh = mesh.shade, skin = dog.skin;
    var decay = Math.exp(-dt / 9), spring = Math.exp(-dt * 7);
    var pant = mood > 0.35;
    breathPhase += dt * (pant ? 6.5 + 5 * mood : 2.4);
    var breathAmp = pant ? 0.006 : 0.011, br0 = Math.sin(breathPhase) * breathAmp;
    var touching = 0;
    // Where the hand is on the body (0..1), used by the reactions below.
    var hu = (hand.x - lay.x) / bw, hv = (hand.y - lay.y) / bh;
    var onDog = press > 0.3 && hu > 0 && hu < 1 && hv > 0 && hv < 1;
    // Head turns a little toward the hand; sways happily when mood is high.
    var headTarget = onDog ? Math.max(-1, Math.min(1, (hu - 0.5) * 2.4)) * 0.13 * (hv < 0.6 ? 1 : 0.5) : 0;
    headTarget += Math.sin(time * 1.9) * 0.05 * mood * mood;
    headAng += (headTarget - headAng) * (1 - Math.exp(-dt * 4));
    var hc = Math.cos(headAng), hsn = Math.sin(headAng), neckY = 0.3 * bh;
    // Rear sways against the tail when very happy.
    var wiggle = -Math.sin(wagPhase) * Math.max(0, mood - 0.55) * 30 * s;
    // Scratch reflex: rubbing the side of the hips makes that hind leg kick.
    var sideZone = onDog && hv > 0.55 && hv < 0.9 && Math.abs(hu - 0.5) > 0.12 ? (hu < 0.5 ? -1 : 1) : 0;
    if (sideZone && speed > 60 && kick.t <= 0) {
      if (kick.chargeSide !== sideZone) { kick.chargeSide = sideZone; kick.charge = 0; }
      kick.charge += dt;
      if (kick.charge > 0.9) { kick.side = sideZone; kick.t = 1.6; kick.charge = 0; popWord("就是这里！", hand.x, hand.y - 70); P.vibrate("medium"); breath.whine(0.6); mood = Math.min(1, mood + 0.08); }
    } else if (!sideZone) kick.charge = Math.max(0, kick.charge - dt);
    if (kick.t > 0) kick.t -= dt;
    var kickEnv = kick.t > 0 ? Math.min(1, kick.t * 3) * Math.min(1, (1.6 - kick.t) * 8) : 0;
    var kickY = Math.sin(time * 22) * 30 * s * kickEnv, kickX = Math.cos(time * 22) * 10 * s * kickEnv;
    dog.wiggle = wiggle;
    var segX = fx - hand.x, segY = fy - hand.y, segL2 = segX * segX + segY * segY || 1;
    for (var i = 0, n = uv.length / 2; i < n; i++) {
      var u = uv[i * 2], v = uv[i * 2 + 1];
      var sx = lay.x + u * bw, sy = lay.y + v * bh;
      var t = Math.max(0, Math.min(1, ((sx - hand.x) * segX + (sy - hand.y) * segY) / segL2));
      var ddx = sx - hand.x - segX * t, ddy = sy - hand.y - segY * t;
      var d2 = (ddx * ddx + ddy * ddy) / (R * R);
      var w = d2 < 1 ? (1 - d2) * (1 - d2) * press : 0;
      var bx = br[i * 2] * decay, by = br[i * 2 + 1] * decay;
      if (w > 0) {
        var kk = Math.min(1, w * dt * 9 * push);
        bx += (dirX * push - bx) * kk;
        by += (dirY * push - by) * kk;
        if (w > touching) touching = w;
        // Skin slides a little with the hand.
        skin[i * 2] += mdx * w * 0.45;
        skin[i * 2 + 1] += mdy * w * 0.45;
      }
      var sl = Math.hypot(skin[i * 2], skin[i * 2 + 1]), lim = 10 * Math.max(1, s * 2);
      if (sl > lim) { skin[i * 2] *= lim / sl; skin[i * 2 + 1] *= lim / sl; }
      skin[i * 2] *= spring; skin[i * 2 + 1] *= spring;
      br[i * 2] = bx; br[i * 2 + 1] = by;
      sh[i] = w * 0.09;
      var bell = v > 0.22 && v < 0.88 ? Math.sin(((v - 0.22) / 0.66) * Math.PI) : 0;
      var ox = skin[i * 2], oy = skin[i * 2 + 1];
      if (v < 0.36) {
        // rotate the head about the neck, fading out over the shoulders
        var hw = Math.min(1, (0.36 - v) / 0.14);
        var rx = (u - 0.5) * bw, ry = v * bh - neckY;
        ox += (rx * hc - ry * hsn - rx) * hw;
        oy += (rx * hsn + ry * hc - ry) * hw;
      }
      if (v > 0.55) ox += wiggle * Math.min(1, (v - 0.55) / 0.4);
      if (kickEnv > 0 && v > 0.74 && (kick.side < 0 ? u < 0.36 : u > 0.64)) {
        var lw = Math.min(1, (v - 0.7) / 0.12) * Math.min(1, (Math.abs(u - 0.5) - 0.1) / 0.14);
        if (lw > 0) { ox += kickX * lw * kick.side; oy += kickY * lw; }
      }
      pos[i * 2] = u + (u - 0.5) * br0 * bell + ox / bw;
      pos[i * 2 + 1] = v + oy / bh;
    }

    // Mood rises while stroking; strokes toward the tail count more.
    if (touching > 0.2 && speed > 40) {
      mood += dt * (dirY > 0.3 ? 0.16 : 0.1) * Math.min(1, speed / 250);
    } else {
      mood -= dt * 0.018;
    }
    mood = Math.max(0, Math.min(1, mood));
    // Milestones: heart burst + word + whine + buzz. Re-armed when mood drops well below.
    while (reached < milestones.length && mood >= milestones[reached].at) {
      var ms = milestones[reached++];
      popWord(ms.text, hand.show > 0.5 ? hand.x : W / 2, (hand.show > 0.5 ? hand.y : H / 2) - 80);
      for (var hb = 0; hb < ms.hearts; hb++) {
        var ha = (hb / ms.hearts) * Math.PI * 2;
        hearts.push({ x: hand.x + Math.cos(ha) * 30, y: hand.y - 30 + Math.sin(ha) * 20, vx: Math.cos(ha) * 70, t: 0, s: 12 + Math.random() * 8 });
      }
      breath.whine(ms.at);
      P.vibrate(ms.buzz);
    }
    while (reached > 0 && mood < milestones[reached - 1].at - 0.2) reached--;
    // A light tick for every stretch of stroking.
    if (onDog && touching > 0.2) {
      strokeDist += speed * dt;
      if (strokeDist > 260) { strokeDist = 0; P.vibrate("light"); }
    }
    breath.rustle(onDog && touching > 0.2 ? Math.min(1, speed / 500) : 0);
    // Tail thumps the floor at each end of a wag once it is happy.
    var half = Math.floor(wagPhase / Math.PI + 0.5);
    if (half !== lastWagHalf) { lastWagHalf = half; if (mood > 0.5) breath.thump(mood); }

    // Hearts at high mood.
    heartClock -= dt;
    if (mood > 0.55 && touching > 0.2 && heartClock <= 0) {
      heartClock = 1.4 - mood;
      hearts.push({ x: hand.x + (Math.random() - 0.5) * 60, y: hand.y - 30, vx: (Math.random() - 0.5) * 30, t: 0, s: 12 + Math.random() * 7 });
    }
    hearts = hearts.filter(function (h) { h.t += dt; h.y -= dt * 55; h.x += (h.vx || 0) * dt; h.vx *= Math.exp(-dt * 3); return h.t < 1.6; });
    words = words.filter(function (wd) { wd.t += dt; wd.y -= dt * 22; return wd.t < 1.5; });

    wagPhase += dt * Math.PI * 2 * (0.35 + 3.6 * mood * mood + 0.5 * mood);
    tailPose();
    breath.update(mood);
    hint.t += dt;
  }

  function popWord(text, x, y) {
    x = Math.max(70, Math.min(W - 70, x));
    words.push({ text: text, x: x, y: Math.max(safeTop + 60, y - 70), t: 0 });
  }

  // Tail: a chain of rows bending from the pivot; rows above the pivot stay put.
  function tailPose() {
    var m = dog.meta.tail, mesh = dog.tailMesh, cols = mesh.cols, rows = mesh.rows;
    var amp = 0.16 + 0.42 * mood;
    var idle = mood < 0.15 ? 0.6 + 0.4 * Math.sin(time * 0.37) : 1;
    var px = m.pivot[0], py = m.pivot[1];
    var x = px, y = py, a = 0, prevV = py;
    for (var r = 0; r <= rows; r++) {
      var vy = (r / rows) * m.h;
      var below = vy - py;
      var ox, oy, ang;
      if (below <= 0) { ang = 0; ox = px; oy = vy; }
      else {
        var f = below / (m.h - py);
        a += (amp * idle / rows) * 2.2 * Math.sin(wagPhase - f * 1.5) * (0.4 + f);
        var seg = vy - Math.max(prevV, py);
        x += Math.sin(a) * seg * -1; y += Math.cos(a) * seg;
        ang = a; ox = x; oy = y;
      }
      prevV = vy;
      var c = Math.cos(ang), s = Math.sin(ang);
      for (var col = 0; col <= cols; col++) {
        var i = r * (cols + 1) + col, lx = (col / cols) * m.w - px;
        mesh.pos[i * 2] = (ox + lx * c) / m.w;
        mesh.pos[i * 2 + 1] = (oy + lx * s) / m.h;
      }
    }
    dog.tailAngle = Math.atan2(-(x - px), y - py); // chord from root to tip
  }

  // ------------------------------------------------------------ drawing
  function draw() {
    var g = uctx;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    if (!dog) return;
    var m = dog.meta, s = lay.s;
    // Soft shadows under the dog.
    g.globalAlpha = 0.42;
    g.drawImage(dog.bodyShadow, lay.x + (6 - dog.bodyShadow.pad) * s, lay.y + (9 - dog.bodyShadow.pad) * s, dog.bodyShadow.width * s, dog.bodyShadow.height * s);
    var tx = lay.x + (m.tail.at[0] + m.tail.pivot[0]) * s + (dog.wiggle || 0), ty = lay.y + (m.tail.at[1] + m.tail.pivot[1]) * s;
    g.save();
    g.translate(tx + 6 * s, ty + 9 * s);
    g.rotate(dog.tailAngle || 0);
    g.globalAlpha = 0.36;
    g.drawImage(dog.tailShadow, (-m.tail.pivot[0] - dog.tailShadow.pad) * s, (-m.tail.pivot[1] - dog.tailShadow.pad) * s, dog.tailShadow.width * s, dog.tailShadow.height * s);
    g.restore();
    g.globalAlpha = 1;

    var bw = m.body.w * s, bh = m.body.h * s;
    if (renderer) {
      renderer.clear();
      var hairPx = 30;
      renderer.draw(dog.mesh, dog.texBody, dog.texHair, [lay.x / W, lay.y / H, bw / W, bh / H], [hairPx / m.body.w, hairPx / m.body.h], 1);
      var tr = [(lay.x + m.tail.at[0] * s + (dog.wiggle || 0)) / W, (lay.y + m.tail.at[1] * s) / H, (m.tail.w * s) / W, (m.tail.h * s) / H];
      renderer.draw(dog.tailMesh, dog.texTail, null, tr, [0, 0], 0);
    } else {
      g.drawImage(dog.body, lay.x, lay.y, bw, bh);
      g.save();
      g.translate(tx, ty);
      g.rotate(dog.tailAngle || 0);
      g.drawImage(dog.tail, -m.tail.pivot[0] * s, -m.tail.pivot[1] * s, m.tail.w * s, m.tail.h * s);
      g.restore();
    }
    drawOver();
  }

  function drawOver() {
    drawHandLayer();
    drawWords(octx); // words sit above the hand
  }

  function drawHandLayer() {
    var g = octx;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    // Hearts.
    hearts.forEach(function (h) {
      var a = h.t < 0.2 ? h.t / 0.2 : 1 - (h.t - 0.2) / 1.4;
      g.globalAlpha = Math.max(0, a) * 0.9;
      heart(g, h.x + Math.sin(h.t * 5) * 6, h.y, h.s * (0.7 + 0.3 * Math.min(1, h.t * 4)));
    });
    g.globalAlpha = 1;
    g.globalAlpha = 1;
    drawMeter(g);
    if (!hand.img) return;
    // Hand slides in from / out to the shoulder.
    var sp = shoulder(), e = hand.show;
    var x = sp[0] + (hand.x - sp[0]) * e, y = sp[1] + (hand.y - sp[1]) * e;
    if (e < 0.01) { drawHint(g); return; }
    var ang = handAngle(x, y), lift = 1 - hand.press;
    var k = hand.scale * (0.97 + 0.05 * lift);
    var h = A.hand;
    // Shadow: falls down-right, further when the hand is lifted.
    var off = 6 + 20 * lift;
    g.save();
    g.translate(x + off, y + off * 1.3);
    g.rotate(ang);
    g.scale(k, k);
    g.globalAlpha = 0.28 + 0.12 * hand.press;
    g.drawImage(hand.shadow, -h.palm[0] - hand.shadow.pad, -h.palm[1] - hand.shadow.pad);
    g.restore();
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    g.scale(k, k);
    // Tile the sleeve strip down to (and past) the screen edge.
    if (!hand.pattern) hand.pattern = g.createPattern(hand.sleeve, "repeat-y");
    g.save();
    g.translate(-h.palm[0], h.h - h.palm[1] - 2);
    g.fillStyle = hand.pattern;
    g.fillRect(0, 0, h.w, 2400);
    g.restore();
    g.drawImage(hand.img, -h.palm[0], -h.palm[1]);
    g.restore();
  }

  function drawWords(g) {
    words.forEach(function (wd) {
      var pop = Math.min(1, wd.t / 0.15), sc = 0.6 + 0.5 * pop - 0.1 * Math.min(1, wd.t / 0.4);
      g.globalAlpha = wd.t > 1.1 ? Math.max(0, (1.5 - wd.t) / 0.4) : 1;
      g.save();
      g.translate(wd.x, wd.y);
      g.scale(sc, sc);
      g.font = "800 26px -apple-system, 'PingFang SC', sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.lineJoin = "round";
      g.lineWidth = 7;
      g.strokeStyle = "#fff";
      g.strokeText(wd.text, 0, 0);
      g.fillStyle = "#ff5d82";
      g.fillText(wd.text, 0, 0);
      g.restore();
    });
    g.globalAlpha = 1;
  }

  // Five hearts at the top-left fill up with mood.
  function drawMeter(g) {
    var y = safeTop + 22, n = 5;
    for (var i = 0; i < n; i++) {
      var x = 22 + i * 24, f = Math.max(0, Math.min(1, mood * n - i));
      g.globalAlpha = 0.9;
      heart(g, x, y, 9, "rgba(255,255,255,0.75)");
      if (f > 0) {
        g.save();
        g.beginPath();
        g.rect(x - 12, y + 9 - 20 * f, 24, 20 * f);
        g.clip();
        var beat = f >= 1 && mood > 0.9 ? 1 + 0.08 * Math.max(0, Math.sin(time * 9)) : 1;
        heart(g, x, y, 9 * beat, "#ff5d82");
        g.restore();
      }
    }
    g.globalAlpha = 1;
  }

  function heart(g, x, y, r, color) {
    g.fillStyle = color || "#ff6f8e";
    g.beginPath();
    g.moveTo(x, y + r * 0.9);
    g.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.6, y - r * 1.4, x, y - r * 0.45);
    g.bezierCurveTo(x + r * 0.6, y - r * 1.4, x + r * 1.6, y - r * 0.2, x, y + r * 0.9);
    g.fill();
  }

  function drawHint(g) {
    if (hint.done || !dog) return;
    var a = Math.min(1, hint.t / 0.8);
    var cx = W / 2, cy = lay.y + dog.meta.body.h * lay.s * 0.45;
    var p = (Math.sin(hint.t * 2.4) + 1) / 2;
    g.globalAlpha = 0.85 * a;
    g.fillStyle = "rgba(255,255,255,0.9)";
    g.beginPath();
    g.arc(cx, cy - 40 + p * 80, 14, 0, Math.PI * 2);
    g.fill();
    g.font = "600 16px -apple-system, 'PingFang SC', sans-serif";
    g.textAlign = "center";
    g.fillStyle = "#fff";
    g.shadowColor = "rgba(0,0,0,0.4)";
    g.shadowBlur = 6;
    g.fillText("按住摸摸它", cx, cy + 80);
    g.shadowBlur = 0;
    g.globalAlpha = 1;
  }

  // ------------------------------------------------------------ loop
  var last = 0;
  function frame(ts) {
    var dt = Math.min(0.05, (ts - last) / 1000 || 0.016);
    last = ts;
    if (!paused) { step(dt); draw(); }
    requestAnimationFrame(frame);
  }
  var paused = false;
  document.addEventListener("visibilitychange", function () {
    paused = document.hidden;
    if (breath.ctx) { if (paused) breath.ctx.suspend(); else breath.ctx.resume(); }
  });

  // ------------------------------------------------------------ UI
  var dogsEl = document.getElementById("dogs");
  var soundBtn = document.getElementById("btn-sound");
  var settings = { dog: A.dogs[0].id, sound: true };

  function choose(id) {
    var meta = A.dogs.filter(function (d) { return d.id === id; })[0] || A.dogs[0];
    settings.dog = meta.id;
    Array.prototype.forEach.call(dogsEl.children, function (b) { b.classList.toggle("on", b.dataset.id === meta.id); });
    return loadDog(meta).then(function (d) {
      dog = d;
      mood = 0;
      layout();
      document.getElementById("loading").classList.add("hidden");
    });
  }
  A.dogs.forEach(function (d) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "dog-btn";
    b.dataset.id = d.id;
    b.setAttribute("aria-label", d.name);
    b.style.backgroundImage = "url(assets/img/" + d.id + ".webp)";
    // Zoom on the head.
    var zoom = 50 / (d.body.w * 0.42);
    b.style.backgroundSize = Math.round(d.body.w * zoom) + "px " + Math.round(d.body.h * zoom) + "px";
    b.style.backgroundPosition = Math.round(25 - d.body.w * 0.5 * zoom) + "px " + Math.round(25 - d.body.h * 0.16 * zoom) + "px";
    b.addEventListener("click", function () { choose(d.id); save(); });
    dogsEl.appendChild(b);
  });
  soundBtn.addEventListener("click", function () {
    settings.sound = !settings.sound;
    breath.setOn(settings.sound);
    if (settings.sound) breath.start();
    soundBtn.classList.toggle("off", !settings.sound);
    save();
  });
  function save() { P.setStore("settings", settings); }

  // Follow tip: shown on the 2nd and 3rd visit after a good petting session, until dismissed.
  var followTip = { dismissed: false, shown: 0 };
  var tipEl = document.getElementById("follow-tip");
  document.getElementById("follow-ok").addEventListener("click", function () {
    tipEl.classList.add("hidden");
    followTip.dismissed = true;
    P.setStore("followTip", followTip);
  });
  var tipTimer = setInterval(function () {
    if (followTip.dismissed || followTip.shown >= 3 || mood < 0.9) return;
    clearInterval(tipTimer);
    followTip.shown++;
    P.setStore("followTip", followTip);
    P.windowInfo().then(function (info) {
      var cap = info && info.menuButtons && info.menuButtons.capsule;
      if (cap) {
        tipEl.style.top = cap.bottom + 10 + "px";
        tipEl.style.right = Math.max(8, window.innerWidth - cap.right) + "px";
      }
      tipEl.classList.remove("hidden");
      setTimeout(function () { tipEl.classList.add("hidden"); }, 7000);
    });
  }, 1000);

  window.addEventListener("resize", resize);
  P.windowInfo().then(function (info) {
    // The stage starts at the top of the screen; keep the meter below the status bar.
    if (info && info.safeArea && info.safeArea.top) safeTop = info.safeArea.top;
  });
  stage.style.backgroundImage = "url(" + A.room + ")";

  Promise.all([P.getStore("settings"), P.getStore("followTip")]).then(function (r) {
    if (r[0]) { settings.dog = r[0].dog || settings.dog; settings.sound = r[0].sound !== false; }
    if (r[1]) followTip = r[1];
    breath.setOn(settings.sound);
    soundBtn.classList.toggle("off", !settings.sound);
    resize();
    return Promise.all([
      loadImage("assets/img/hand.webp"), loadImage("assets/img/sleeve.webp"), choose(settings.dog),
    ]);
  }).then(function (r) {
    hand.img = r[0]; hand.sleeve = r[1];
    buildHandShadow();
    hand.x = hand.tx = W / 2; hand.y = hand.ty = H / 2;
    requestAnimationFrame(frame);
  }).catch(function (e) {
    document.getElementById("loading").textContent = "加载失败，请重新打开";
  });

  window.DogDebug = {
    state: function () { return { mood: mood, dog: dog && dog.meta.id, gl: !!renderer, hand: hand, lay: lay }; },
    dog: function () { return dog; },
    tick: function (dt) { step(dt); draw(); },
    setMood: function (v) { mood = v; },
    kick: function () { return kick; },
    hand: hand,
  };
})();
