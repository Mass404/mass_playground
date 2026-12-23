// Fur rendering: a hair map derived from the photo, and a WebGL mesh that bends the photo under the hand.
(function () {
  "use strict";
  var D = (window.Dog = window.Dog || {});

  // ---------------------------------------------------------------- hair map
  // rg = hair direction (unit vector, 0.5 = 0), b = strand streaks, a = per-strand random.
  D.hairMap = function (img, maxW) {
    var s = Math.min(1, maxW / img.width);
    var w = Math.round(img.width * s), h = Math.round(img.height * s), n = w * h;
    var c = document.createElement("canvas");
    c.width = w; c.height = h;
    var g = c.getContext("2d");
    g.drawImage(img, 0, 0, w, h);
    var px = g.getImageData(0, 0, w, h).data;
    var lum = new Float32Array(n), al = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      lum[i] = 0.3 * px[i * 4] + 0.59 * px[i * 4 + 1] + 0.11 * px[i * 4 + 2];
      al[i] = px[i * 4 + 3] / 255;
    }
    // Structure tensor.
    var xx = new Float32Array(n), xy = new Float32Array(n), yy = new Float32Array(n);
    for (var y = 1; y < h - 1; y++) for (var x = 1; x < w - 1; x++) {
      var k = y * w + x;
      if (al[k] < 0.5) continue;
      var gx = lum[k - w + 1] + 2 * lum[k + 1] + lum[k + w + 1] - lum[k - w - 1] - 2 * lum[k - 1] - lum[k + w - 1];
      var gy = lum[k + w - 1] + 2 * lum[k + w] + lum[k + w + 1] - lum[k - w - 1] - 2 * lum[k - w] - lum[k - w + 1];
      xx[k] = gx * gx; xy[k] = gx * gy; yy[k] = gy * gy;
    }
    var r = Math.max(2, Math.round(w / 70));
    [xx, xy, yy].forEach(function (a) { boxBlur(a, w, h, r); boxBlur(a, w, h, r); });

    var dx = new Float32Array(n), dy = new Float32Array(n);
    var cx = w / 2;
    for (var j = 0; j < n; j++) {
      var X = j % w, Y = (j / w) | 0;
      // Prior: hair runs from the head (top) toward the tail, fanning out to the sides.
      var px0 = ((X - cx) / (w / 2)) * 0.65, py0 = 1, pl = Math.hypot(px0, py0);
      px0 /= pl; py0 /= pl;
      var a = xx[j], b = xy[j], d = yy[j];
      var theta = 0.5 * Math.atan2(2 * b, a - d);
      var hx = -Math.sin(theta), hy = Math.cos(theta);
      var coh = Math.hypot(a - d, 2 * b) / (a + d + 400);
      if (hx * px0 + hy * py0 < 0) { hx = -hx; hy = -hy; }
      var t = Math.min(0.75, coh * 1.3);
      var vx = px0 * (1 - t) + hx * t, vy = py0 * (1 - t) + hy * t, vl = Math.hypot(vx, vy) || 1;
      dx[j] = vx / vl; dy[j] = vy / vl;
    }
    // Strands: line-integral convolution of noise along the hair.
    var seed = 98765;
    function rnd() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
    var noise = new Float32Array(n), noise2 = new Float32Array(n);
    for (var q = 0; q < n; q++) { noise[q] = rnd(); noise2[q] = rnd(); }
    var L = Math.max(4, Math.round(w / 60));
    var out = new Uint8Array(n * 4);
    for (var m = 0; m < n; m++) {
      var mx = m % w, my = (m / w) | 0;
      var o = m * 4;
      if (al[m] < 0.05) { out[o] = out[o + 1] = out[o + 2] = out[o + 3] = 128; continue; }
      var sum = 0, sum2 = 0, cnt = 0;
      for (var dir = -1; dir <= 1; dir += 2) {
        var sx = mx + 0.5, sy = my + 0.5;
        for (var st = 0; st < L; st++) {
          var ix = sx | 0, iy = sy | 0;
          if (ix < 0 || iy < 0 || ix >= w || iy >= h) break;
          var ii = iy * w + ix;
          sum += noise[ii]; cnt++;
          if (st < L / 2) sum2 += noise2[ii];
          sx += dx[ii] * dir; sy += dy[ii] * dir;
        }
      }
      var streak = Math.min(1, Math.max(0, 0.5 + (sum / cnt - 0.5) * 3.2));
      var rr = Math.min(1, Math.max(0, 0.5 + (sum2 / Math.max(1, cnt / 2) - 0.5) * 2.4));
      out[o] = (dx[m] * 0.5 + 0.5) * 255;
      out[o + 1] = (dy[m] * 0.5 + 0.5) * 255;
      out[o + 2] = streak * 255;
      out[o + 3] = rr * 255;
    }
    return { w: w, h: h, data: out };
  };

  function boxBlur(a, w, h, r) {
    var tmp = new Float32Array(a.length), x, y, s, k;
    for (y = 0; y < h; y++) {
      s = 0;
      for (x = -r; x <= r; x++) s += a[y * w + Math.min(w - 1, Math.max(0, x))];
      for (x = 0; x < w; x++) {
        tmp[y * w + x] = s / (2 * r + 1);
        s += a[y * w + Math.min(w - 1, x + r + 1)] - a[y * w + Math.max(0, x - r)];
      }
    }
    for (x = 0; x < w; x++) {
      s = 0;
      for (y = -r; y <= r; y++) s += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (y = 0; y < h; y++) {
        k = y * w + x;
        a[k] = s / (2 * r + 1);
        s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
      }
    }
  }

  // ---------------------------------------------------------------- GL
  var VS =
    "attribute vec2 aUv;attribute vec2 aPos;attribute vec2 aBrush;attribute float aShade;" +
    "uniform vec4 uRect;varying vec2 vUv;varying vec2 vBrush;varying float vShade;" +
    "void main(){vUv=aUv;vBrush=aBrush;vShade=aShade;" +
    "gl_Position=vec4((uRect.xy+aPos*uRect.zw)*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}";
  var FS =
    "precision mediump float;varying vec2 vUv;varying vec2 vBrush;varying float vShade;" +
    "uniform sampler2D uPhoto;uniform sampler2D uHair;uniform vec2 uHairLen;uniform float uFur;" +
    "void main(){" +
    "vec4 hair=texture2D(uHair,vUv);vec2 dir=hair.rg*2.-1.;float streak=hair.b;float rnd=hair.a;" +
    "float push=length(vBrush)*uFur;float along=dot(vBrush,dir)*uFur;" +
    "float against=max(-along,0.);float with=max(along,0.);" +
    // Hairs bend toward the stroke; against the grain they lift and part into clumps.
    "vec2 off=(vBrush*.8+dir*against*(rnd-.45)*2.2)*uHairLen*(.4+streak)*uFur;" +
    "vec4 p=texture2D(uPhoto,vUv-off);" +
    // With the grain: smooth along the hair (second tap) so the coat looks combed.
    "vec4 q=texture2D(uPhoto,vUv-off+dir*uHairLen*.6);p=mix(p,(p+q)*.5,with);" +
    "float light=1.-vShade" +
    "+against*((streak-.5)*.75+(rnd-.5)*.35-.10)" +
    "+with*(.10*streak+.04)" +
    // Pushed hair catches the light (from the top-left) depending on which way it now leans.
    "+dot(vBrush,vec2(-.6,-.8))*.16*uFur;" +
    "vec3 c=min(p.rgb*light,vec3(p.a));" +
    "gl_FragColor=vec4(c,p.a);}";

  function Renderer(canvas) {
    var gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!gl) throw new Error("webgl");
    this.gl = gl;
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(function (sh) {
      var s = gl.createShader(sh[0]);
      gl.shaderSource(s, sh[1]); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    this.p = p;
    this.loc = {
      aUv: gl.getAttribLocation(p, "aUv"), aPos: gl.getAttribLocation(p, "aPos"),
      aBrush: gl.getAttribLocation(p, "aBrush"), aShade: gl.getAttribLocation(p, "aShade"),
      uRect: gl.getUniformLocation(p, "uRect"), uHairLen: gl.getUniformLocation(p, "uHairLen"), uFur: gl.getUniformLocation(p, "uFur"),
    };
    gl.uniform1i(gl.getUniformLocation(p, "uPhoto"), 0);
    gl.uniform1i(gl.getUniformLocation(p, "uHair"), 1);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.neutral = this.texture({ w: 1, h: 1, data: new Uint8Array([128, 128, 128, 128]) });
  }
  Renderer.prototype.texture = function (src) {
    var gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !src.data);
    if (src.data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, src.w, src.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, src.data);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  Renderer.prototype.clear = function () {
    var gl = this.gl;
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  };
  // mesh: {uv, pos, brush, shade, idx, buffers}; rect in canvas fractions [x,y,w,h]
  Renderer.prototype.draw = function (mesh, photo, hair, rect, hairLen, fur) {
    var gl = this.gl, L = this.loc;
    if (!mesh.buf) {
      mesh.buf = {};
      mesh.buf.uv = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf.uv); gl.bufferData(gl.ARRAY_BUFFER, mesh.uv, gl.STATIC_DRAW);
      mesh.buf.pos = gl.createBuffer(); mesh.buf.brush = gl.createBuffer(); mesh.buf.shade = gl.createBuffer();
      mesh.buf.idx = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.buf.idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.idx, gl.STATIC_DRAW);
    }
    function attr(buf, loc, data, size) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      if (data) gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    }
    attr(mesh.buf.uv, L.aUv, null, 2);
    attr(mesh.buf.pos, L.aPos, mesh.pos, 2);
    attr(mesh.buf.brush, L.aBrush, mesh.brush, 2);
    attr(mesh.buf.shade, L.aShade, mesh.shade, 1);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.buf.idx);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, photo);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, hair || this.neutral);
    gl.uniform4f(L.uRect, rect[0], rect[1], rect[2], rect[3]);
    gl.uniform2f(L.uHairLen, hairLen[0], hairLen[1]);
    gl.uniform1f(L.uFur, fur);
    gl.drawElements(gl.TRIANGLES, mesh.idx.length, gl.UNSIGNED_SHORT, 0);
  };
  Renderer.prototype.drop = function (mesh) {
    if (!mesh || !mesh.buf) return;
    var gl = this.gl;
    for (var k in mesh.buf) gl.deleteBuffer(mesh.buf[k]);
    mesh.buf = null;
  };
  D.Renderer = Renderer;

  D.grid = function (cols, rows) {
    var nv = (cols + 1) * (rows + 1);
    var uv = new Float32Array(nv * 2), idx = new Uint16Array(cols * rows * 6), k = 0;
    for (var y = 0; y <= rows; y++) for (var x = 0; x <= cols; x++) {
      var n = y * (cols + 1) + x;
      uv[n * 2] = x / cols; uv[n * 2 + 1] = y / rows;
      if (x < cols && y < rows) { idx.set([n, n + 1, n + cols + 1, n + 1, n + cols + 2, n + cols + 1], k); k += 6; }
    }
    return { cols: cols, rows: rows, uv: uv, pos: new Float32Array(uv), brush: new Float32Array(nv * 2), shade: new Float32Array(nv), idx: idx };
  };
})();
