// 从 Godot 版的着色器自动转过来的
export const MATS = {
 "town": {
  "cull": true,
  "unlit": false,
  "shadow": true,
  "thin": null,
  "def": {
   "metre": 1,
   "kind": 0
  },
  "uni": "uniform float metre;\nuniform int kind;",
  "vary": [
   [
    "",
    "vec3",
    "lnor"
   ]
  ],
  "con": "",
  "vs": "void vertex() { lpos = VERTEX; lnor = NORMAL; wpos = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz; }",
  "fs": "float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }\nvec2 h22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }\nfloat n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), f.x), f.y); }\nfloat fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n2(p); p = mat2(vec2(1.6, 1.2), vec2(-1.2, 1.6)) * p + 7.3; a *= .5; } return s; }\nfloat mh(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }\nfloat mn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(1, 0); return mix(mix(mix(mh(i), mh(i + e.xyy), f.x), mix(mh(i + e.yxy), mh(i + e.xxy), f.x), f.y), mix(mix(mh(i + e.yyx), mh(i + e.xyx), f.x), mix(mh(i + e.yxx), mh(i + e.xxx), f.x), f.y), f.z); }\nfloat seen(float w, float px) { return clamp(w / px - .6, 0., 1.); }\nfloat blades(vec2 q, out float id) {\n\tvec2 g = q, i0 = floor(q); float top = 0.; id = .5;\n\tfor (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {\n\t\tvec2 c = i0 + vec2(float(x), float(y)), p = g - c - h22(c); float h = h12(c + 17.), t; vec2 d = vec2(cos(h * 6.283), sin(h * 6.283)); t = clamp(dot(p, d) / .95, 0., 1.); p -= d * t * .95 + vec2(-d.y, d.x) * (h - .5) * .5 * t * t;\n\t\tfloat w = .125 * (1. - .75 * t), z = smoothstep(w, w * .35, length(p)) * (.4 + .6 * t) * (.55 + .45 * fract(h * 7.)); if (z > top) { top = z; id = fract(h * 13.); }\n\t}\n\treturn top;\n}\nfloat band(float x, float a, float b, float w) { w = max(w, 1e-4); return clamp((x - a) / w + .5, 0., 1.) * clamp((b - x) / w + .5, 0., 1.); }\nfloat rep(float x, float n, float a, float b, float w) { return mix(band(mod(x, n), a, b, w), (b - a) / n, smoothstep(.35, .9, w / n)); }\nvoid tall(vec2 q, vec3 m, vec3 N, float px, inout vec3 a, inout float r, inout float sky) {\n\tif (abs(N.y) > .5) { float g = n2(q * .13); a = mix(vec3(.27, .262, .25), a, .30) * (.80 + .30 * g); a *= 1. - .22 * rep(q.x + 40., 8., 0., .25, px) - .22 * rep(q.y + 40., 6., 0., .25, px); r = .95; return; }\n\tfloat hx = h12(vec2(floor(a.r * 400.), floor(a.b * 400.))), fl = kind == 13 ? 3.9 : kind == 14 ? 3. : kind == 15 ? 3.6 : 3.8, bay = kind == 13 ? 1.6 : kind == 14 ? 3.9 : kind == 15 ? 7.2 : 2.9; q.x += 200.; vec2 c = floor(q / vec2(bay, fl)); float h = h12(c + 3.), hc = h12(vec2(c.x, 7.)), far = smoothstep(.3, .9, px / bay), g; vec3 gl = vec3(.020, .026, .032), w = a * (.90 + .16 * n2(q * .12));\n\tfloat cu = mix(step(.72, h), .28, far); \n\tif (kind == 13) { g = rep(q.x, bay, .07, bay - .07, px) * rep(q.y, fl, .95, fl - .06, px); vec3 tint = a * .22; w = mix(a * .55, a * .30, rep(q.y, fl, .06, .95, px)); gl = tint * (.8 + .5 * mix(h, .5, far)); cu *= .35; }\n\telse if (kind == 14) { float bal = mix(step(.55, hc), .45, far), wn = rep(q.x, bay, .8, 3.1, px) * rep(q.y, fl, .95, 2.5, px); g = wn; w *= 1. - .30 * rep(q.y, fl, 0., .16, px); float rail = rep(q.x, bay, .35, 3.55, px) * rep(q.y, fl, .1, 1.05, px) * bal; w = mix(w, w * .72 + .08, rail); g *= 1. - rail * .9; w *= 1. - .45 * bal * rep(q.x, bay, .35, 3.55, px) * rep(q.y, fl, 2.5, 3., px); }\n\telse if (kind == 15) { g = rep(q.y, fl, 1.05, 3., px) * (1. - .8 * rep(q.x, 1.8, 0., .10, px)); w *= 1. - .12 * rep(q.x, bay, 0., .06, px); cu *= .7; }\n\telse { g = rep(q.x, bay, .85, 2.05, px) * rep(q.y, fl, .95, 3.05, px) * (1. - .7 * rep(q.x - 1.40, bay, 0., .10, px)); float fr = rep(q.x, bay, .68, 2.22, px) * rep(q.y, fl, .78, 3.22, px); w = mix(w, w * 1.25 + .03, fr); w *= 1. - .28 * rep(q.y, fl, 0., .22, px); }\n\tif (m.y < 4.4 && kind != 14) { float s = band(m.y, .3, 3.2, px) * rep(q.x, 4.4, .25, 4.15, px); vec3 sg = mix(vec3(.55, .07, .04), mix(vec3(.05, .20, .32), vec3(.62, .44, .08), step(.6, h12(vec2(floor(q.x / 4.4), 5.)))), step(.35, h12(vec2(floor(q.x / 4.4), 9.)))); w = mix(w * .85, sg * .6, band(m.y, 3.3, 4.1, px) * rep(q.x, 4.4, .25, 4.15, px)); g = s; gl = vec3(.05, .042, .034); cu = 0.; }\n\tvec3 cc = mix(vec3(.42, .39, .33), vec3(.30, .34, .37), h12(c + 9.)); a = mix(w, mix(gl, cc, cu * .55), g); sky = g * (kind == 13 ? .9 : .55) * (1. - cu * .6); r = mix(r, .08, g);\n}\nvoid fragment() {\n\tif (!IN_SHADOW_PASS || fade < 0.) peek(FRAGCOORD); float sky = 0.;\n\tvec3 a = COLOR.rgb * COLOR.rgb, N = normalize(lnor), T, B; float r = COLOR.a, sp = .5; vec2 q, g = vec2(0.);\n\tvec3 lm = lpos * metre; if (abs(N.y) > .97) { q = lm.xz; T = vec3(1., 0., 0.); B = vec3(0., 0., 1.); } else { float s = sqrt(max(1. - N.y * N.y, .04)); bool e = abs(N.x) > abs(N.z); q = vec2(e ? lm.z : lm.x, lm.y / s); T = e ? vec3(0., 0., 1.) : vec3(1., 0., 0.); B = normalize(vec3(0., 1., 0.) - N * N.y); }\n\tfloat px = max(length(dFdx(q)), length(dFdy(q)));\n\tif (kind == 0) a *= .97 + .06 * n2(q * 3.);\n\telse if (kind == 1) { a *= .90 + .18 * n2(q * .9 + 3.); a *= 1. - .20 * smoothstep(.52, .92, n2(vec2(q.x * 4.5, q.y * .30))); a *= mix(.70, 1., smoothstep(.1, 1., lm.y + .5 * n2(q * 2.))); float f = seen(.03, px); g = (vec2(n2(q * 34.), n2(q * 34. + 9.)) - .5) * .22 * f; sp = .3; }\n\telse if (kind == 2) { vec2 b = q / vec2(.25, .078); float o = floor(b.y); b.x += .5 * mod(o, 2.); vec2 c = floor(b), f = fract(b); float m = min(min(f.x, 1. - f.x) * .25, min(f.y, 1. - f.y) * .078), k = seen(.05, px), j = 1. - smoothstep(.004, .006 + px, m); a *= .72 + .56 * mix(.5, h12(c), k * .8 + .2); a = mix(a, vec3(.36, .34, .31), j * k * .8 + (1. - k) * .16); a *= .88 + .24 * n2(q * .7); a *= mix(.72, 1., smoothstep(0., .8, lm.y)); sp = .25; }\n\telse if (kind == 3) { vec2 b = q / vec2(.23, .33), c = floor(b), f = fract(b); float k = seen(.10, px); a *= .70 + .60 * mix(.5, h12(c + 5.), .35 + .5 * k); a *= .82 + .36 * n2(q * .55); a *= 1. - (.62 * smoothstep(.82, 1., f.y) + .30 * smoothstep(.10, 0., f.x) + .22 * smoothstep(.9, 1., f.x)) * k; g.x = cos(f.x * PI) * -.55 * k; g.y = -.16 * k; a = mix(a, vec3(.10, .12, .05), smoothstep(.62, .85, n2(q * 1.7 + 20.)) * .35); sp = .35; }\n\telse if (kind == 4) { a *= .80 + .40 * n2(q * .22 + 5.); a *= .94 + .12 * n2(q * 3.); float f = seen(.02, px); a *= 1. + (n2(q * 95.) - .5) * 1.1 * f; vec2 c = floor(q / vec2(6.5, 3.1)), e = fract(q / vec2(6.5, 3.1)); float hh = h12(c + 2.); if (hh > .80) { vec2 b = abs(e - .5) - vec2(.18 + .2 * fract(hh * 17.), .16 + .2 * fract(hh * 31.)); a *= 1. - .34 * smoothstep(.012, .0, max(b.x, b.y)); } float cr = abs(fbm(q * .34 + 3.) - .47); a *= 1. - .45 * smoothstep(.0035 + px * .05, .0, cr) * smoothstep(.4, .65, n2(q * .16 + 30.)); g = (vec2(n2(q * 60.), n2(q * 60. + 7.)) - .5) * .30 * seen(.02, px); sp = .3; }\n\telse if (kind == 5) { vec2 b = q / vec2(.40, .40), c = floor(b), f = fract(b); float m = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)) * .40, k = seen(.05, px), j = 1. - smoothstep(.004, .007 + px, m); a *= .84 + .32 * mix(.5, h12(c), k); a *= .84 + .30 * n2(q * .5); vec3 jc = mix(vec3(.085, .08, .07), vec3(.05, .085, .02), smoothstep(.5, .7, n2(q * .8 + 11.))); a = mix(a, jc, j * k * .75 + (1. - k) * .06); a *= 1. + (n2(q * 60.) - .5) * .25 * seen(.03, px); sp = .3; }\n\telse if (kind == 6) { float big = fbm(q * .20), mid = fbm(q * 1.4 + 9.); a *= .55 + .60 * mid + .45 * big; a = mix(a, a * vec3(1.9, 1.35, .9), smoothstep(.52, .78, n2(q * .33 + 40.)) * .55); float f = seen(.03, px), bl = n2(vec2(q.x * 44. + 3. * n2(q * 6.), q.y * 13.)) * .6 + n2(q * 70.) * .4; float nr = clamp(.016 / px - .9, 0., 1.); vec2 qr = mat2(vec2(.8, .6), vec2(-.6, .8)) * q; a *= 1. + (bl - .5) * 1.5 * f * (1. - nr); if (nr > 0.) { float i0, i1, b0 = blades(q / .060, i0), b1 = blades(qr / .078 + 31.7, i1), b = max(b0, b1); a *= mix(vec3(1.), (.40 + 1.30 * b) * (.86 + .28 * n2(qr * 9.)) * mix(vec3(.88, 1., .80), vec3(1.16, 1.03, .92), b0 > b1 ? i0 : i1), nr); } g = (vec2(n2(qr * 24.) + n2(q * 41.), n2(qr * 24. + 5.) + n2(q * 41. + 8.)) - 1.) * .75 * mix(.4, 1., f) * (1. - .6 * nr); float fl = step(.985, h12(floor(q * 7.))) * smoothstep(.45, .7, n2(q * .28 + 70.)) * smoothstep(.36, .2, length(fract(q * 7.) - .5)); a = mix(a, h12(floor(q * 7.) + 3.) > .5 ? vec3(.80, .78, .70) : vec3(.80, .58, .06), fl * f); sp = .15; }\n\telse if (kind == 7) { a *= .80 + .34 * fbm(q * .9); a *= 1. - .22 * smoothstep(.55, .9, n2(vec2(q.x * 3., q.y * .4) + 13.)) * step(abs(N.y), .5); a *= 1. + (n2(q * 80.) - .5) * .30 * seen(.02, px); g = (vec2(n2(q * 30.), n2(q * 30. + 9.)) - .5) * .12 * seen(.03, px); sp = .3; }\n\telse if (kind == 8) { a *= .66 + .62 * fbm(q * 1.7); a *= 1. + (n2(q * 46.) - .5) * .9 * seen(.03, px); g = (vec2(n2(q * 17.), n2(q * 17. + 9.)) - .5) * .6 * seen(.05, px); sp = .2; }\n\telse if (kind == 9) { float f = seen(.05, px); g.x = sin(q.x * 63.) * .7 * f; a *= .86 + .20 * n2(q * vec2(5., .8)); a *= 1. - .18 * f * smoothstep(.2, 1., -sin(q.x * 63. + 1.5)); }\n\telse if (kind == 10) { float b = q.x / .13, c = floor(b), f = fract(b), k = seen(.02, px); a *= .74 + .52 * h12(vec2(c, 4.)); a *= 1. + (n2(vec2(q.x * 85., q.y * 3.5)) - .5) * .7 * k; a *= 1. - .7 * smoothstep(.06 + px * 3., .0, min(f, 1. - f)) * k; sp = .3; }\n\telse if (kind == 11) { a *= .90 + .20 * n2(q * .6); a *= 1. + (n2(q * 70.) - .5) * .35 * seen(.02, px); sp = .25; }\n\telse if (kind >= 13 && kind <= 16) tall(q, lm, N, px, a, r, sky);\n\telse if (kind == 17) { vec3 u = lm * .55; float m = mn(u), f = seen(1.6, px); vec3 d = vec3(mn(u + vec3(.35, 0., 0.)), mn(u + vec3(0., .35, 0.)), mn(u + vec3(0., 0., .35))) - m; N = normalize(N - d * 2.6 * f); a *= .55 + .9 * m + (mn(lm * 1.9) - .5) * .7 * seen(.5, px); a *= mix(1., .62 + .5 * smoothstep(-.3, .8, N.y), .8); a = mix(a, a * vec3(1.5, 1.2, .6), smoothstep(.55, .8, mn(lm * .06)) * .5); sp = .1; r = .95; }\n\telse if (kind == 18) { float w = seen(3., px); a *= .82 + .30 * n2(q * .02) + .16 * w * (sin(q.x * 1.6) * .5 + .3 * n2(q * .9)); a *= .9 + .2 * n2(q * .11); sp = .1; }\n\telse if (kind == 19) { if (abs(N.y) > .5) { float f = seen(1.2, px); a *= .92 + .10 * n2(q * .08); a *= 1. - .10 * f * smoothstep(.2, 1., sin(q.x * 5.2)); vec2 b = fract(q / vec2(12., 9.)); float sl = step(abs(b.x - .5), .12) * step(abs(b.y - .5), .38); a = mix(a, vec3(.20, .25, .28), sl * .7 * seen(2., px)); } else { a *= .92 + .10 * n2(q * .3); a = mix(a, vec3(.05, .06, .07), band(q.y, 5.2, 6.4, px) * .7); } sp = .3; }\n\telse { float w = fbm(q * 5.) + .25 * n2(q * 40.); a = mix(a, vec3(.10), smoothstep(.62, .80, w) * .85); a *= .9 + .2 * n2(q * 2.); sp = .3; }\n\tN = normalize(N - T * g.x - B * g.y); vec3 wn = normalize((MODEL_MATRIX * vec4(N, 0.)).xyz); NORMAL = normalize((VIEW_MATRIX * vec4(wn, 0.)).xyz);\n\tALBEDO = gnaw(a * near_slime(wpos, wn)); ROUGHNESS = r; SPECULAR = sp;\n\tif (sky > 0.) { vec3 d = normalize((INV_VIEW_MATRIX * vec4(reflect(-VIEW, NORMAL), 0.)).xyz); float c = 1. - max(dot(VIEW, NORMAL), 0.); EMISSION = sky * mix(vec3(.30, .28, .25), mix(vec3(1.05, 1.08, 1.10), vec3(.42, .60, .95), smoothstep(.05, .9, d.y)), smoothstep(-.12, .08, d.y)) * (.10 + .75 * c * c * c); }\n}"
 },
 "pane": {
  "cull": true,
  "unlit": false,
  "shadow": true,
  "thin": null,
  "def": {
   "kind": 0
  },
  "uni": "uniform int kind;",
  "vary": [],
  "con": "",
  "vs": "void vertex() { lpos = VERTEX; wpos = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz; }",
  "fs": "float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }\nfloat n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), f.x), f.y); }\nvoid fragment() {\n\tif (!IN_SHADOW_PASS || fade < 0.) peek(FRAGCOORD);\n\tvec2 s = COLOR.ba * 8., p = UV * s; float e = min(min(p.x, s.x - p.x), min(p.y, s.y - p.y)), n = max(1., floor(s.x / (kind == 0 ? .85 : 1.35) + .5)), px = fwidth(p.x) + 1e-5; e = min(e - .035, abs(fract(UV.x * n + .5) - .5) / n * s.x); if (kind == 0 && s.y > 1.25) e = min(e, abs(p.y - s.y * .70)); float fr = 1. - smoothstep(.024, .024 + px, e);\n\tvec3 a; if (kind == 0) { float o = .15 + .85 * COLOR.r, x = abs(UV.x - .5) * 2., cv = smoothstep(o, o + .03, x + .02 * sin(p.y * 5.)); vec3 c = COLOR.g < .3 ? vec3(.62, .57, .48) : COLOR.g < .55 ? vec3(.50, .54, .56) : COLOR.g < .75 ? vec3(.55, .38, .18) : COLOR.g < .9 ? vec3(.24, .33, .40) : vec3(.55, .24, .20); a = mix(vec3(.018, .021, .024) * (1. + 1.5 * UV.y), c * (.42 + .20 * sin(p.x * 48. + 4. * n2(vec2(p.x * 5., 2.)))), cv); if (COLOR.r > .93) a = vec3(.46, .44, .40) * (.8 + .2 * step(.25, fract(p.y * 14.))); }\n\telse { vec2 q = p - vec2(0., .25); float row = floor(q.y / .42), y = fract(q.y / .42) * .42, cx = floor(q.x / .15 + 7. * h12(vec2(row, COLOR.r * 90.))), h = h12(vec2(cx, row + COLOR.g * 60.)); vec3 c = h < .3 ? vec3(.80, .74, .62) : h < .48 ? vec3(.78, .30, .16) : h < .62 ? vec3(.85, .62, .20) : h < .74 ? vec3(.34, .50, .30) : h < .86 ? vec3(.30, .42, .56) : vec3(.52, .36, .24); a = vec3(.030, .027, .024); if (row >= 0. && row < 5.) { a = mix(a, c * c * .34 + .02, step(y, .12 + .22 * fract(h * 13.)) * step(.02, y) * step(.1, fract(q.x / .15)) * step(.12, h)); a = mix(a, vec3(.20, .15, .10), step(y, .02)); } a *= .45 + .75 * smoothstep(0., 2.2, p.y); a += vec3(.10, .08, .05) * smoothstep(2.0, 2.6, p.y); }\n\tvec3 f = kind == 0 ? (COLOR.g < .5 ? vec3(.62, .61, .58) : vec3(.10, .085, .07)) : vec3(.07, .07, .075);\n\tALBEDO = gnaw(mix(a, f, fr)); ROUGHNESS = mix(.06, .5, fr); SPECULAR = .6;\n}"
 },
 "foliage": {
  "cull": false,
  "unlit": false,
  "shadow": true,
  "thin": [
   0.34,
   0.46,
   0.07
  ],
  "def": {},
  "uni": "",
  "vary": [
   [
    "",
    "vec3",
    "vn"
   ]
  ],
  "con": "",
  "vs": "void vertex() { lpos = VERTEX; wpos = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz; vn = (VIEW_MATRIX * vec4(normalize((MODEL_MATRIX * vec4(NORMAL, 0.)).xyz), 0.)).xyz; }",
  "fs": "void fragment() {\n\tif (!IN_SHADOW_PASS || fade < 0.) peek(FRAGCOORD);\n\tvec2 p = UV * 2. - 1.; float best = -1., id = 0., rib = 0.;\n\tfor (int i = 0; i < 7; i++) { float h = fract(COLOR.r * 57.3 + float(i) * .618), t = float(i) * .8976 + h * 1.1; vec2 d = vec2(cos(t), sin(t)), c = p - d * (.12 + .10 * h); float x = dot(c, d), y = abs(dot(c, vec2(-d.y, d.x))), l = .62 + .16 * h, u = x / l, w = .25 * sin(3.14159 * clamp(pow(max(u, 0.), .75), 0., 1.)); if (u > 0. && u < 1. && y < w) { best = 1.; id = h; rib = smoothstep(.03, .0, y); } }\n\tif (best < 0.) discard;\n\tvec3 a = mix(vec3(.040, .085, .018), vec3(.125, .185, .035), clamp(COLOR.b * 1.35, 0., 1.)); if (COLOR.b > .9) a = vec3(.62, .37, .035); a *= (.65 + .7 * id) * (.8 + .4 * COLOR.r); a *= mix(.32, 1., COLOR.g); a = mix(a, a * 1.4, rib * .5);\n\tNORMAL = normalize(vn); ALBEDO = gnaw(a); ROUGHNESS = .55; SPECULAR = .25; BACKLIGHT = thin_col * .5 * COLOR.g;\n}"
 },
 "land": {
  "cull": true,
  "unlit": false,
  "shadow": true,
  "thin": null,
  "def": {
   "kind": 0
  },
  "uni": "uniform int kind;",
  "vary": [
   [
    "",
    "vec3",
    "lnor"
   ]
  ],
  "con": "",
  "vs": "void vertex() { lpos = VERTEX; lnor = NORMAL; wpos = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz; }",
  "fs": "float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }\nfloat n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), f.x), f.y); }\nfloat fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n2(p); p = mat2(vec2(1.6, 1.2), vec2(-1.2, 1.6)) * p + 7.3; a *= .5; } return s; }\nfloat mh(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }\nfloat mn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(1, 0); return mix(mix(mix(mh(i), mh(i + e.xyy), f.x), mix(mh(i + e.yxy), mh(i + e.xxy), f.x), f.y), mix(mix(mh(i + e.yyx), mh(i + e.xyx), f.x), mix(mh(i + e.yxx), mh(i + e.xxx), f.x), f.y), f.z); }\nfloat f3(vec3 p) { return mn(p) * .5 + mn(p * 2.1 + 3.) * .27 + mn(p * 4.3 + 9.) * .15 + mn(p * 8.7) * .08; }\nvoid fragment() {\n\tif (!IN_SHADOW_PASS || fade < 0.) peek(FRAGCOORD); vec3 a = COLOR.rgb * COLOR.rgb, N = normalize(lnor), em = vec3(0.); float r = .92, sp = .15; vec2 q = lpos.xz; float px = max(length(dFdx(lpos)), length(dFdy(lpos)));\n\tif (kind == 0) {\n\t\tfloat n = .5, m = fbm(q * 2.3 + 5.), sea = UV.x + (m - .5) * .55 + (n2(q * 9.) - .5) * .06, riv = UV.y + (m - .5) * .14; bool dry = max(sea, riv) < .02 + px; \n\t\ta *= .62 + .75 * m; if (dry) { n = fbm(q * .55); a = mix(a, a * vec3(1.5, 1.25, .75), smoothstep(.45, .62, n) * .5); float tr = smoothstep(.46, .70, fbm(q * 3.1 + 30.)) * smoothstep(.35, .6, fbm(q * .35 + 60.)); a = mix(a, vec3(.050, .080, .024), tr * smoothstep(1.25, 1.05, a.r / a.g) * .65); }\n\t\tfloat near = !dry ? 0. : smoothstep(2., 5., length(MODEL_MATRIX[0].xyz)) * smoothstep(1.35, 1.10, COLOR.r * COLOR.r / max(COLOR.g * COLOR.g, .001)), lot = max(abs(q.x) - 5.95, abs(q.y) - 4.45); near *= smoothstep(-.02, .02, lot); \n\t\tif (near > 0.) { vec2 c = mat2(vec2(.985, .17), vec2(-.17, .985)) * q * vec2(3.1, 4.3); c.x += h12(vec2(floor(c.y), 3.)) * 5.; vec2 id = floor(c), e = fract(c); float h = h12(id + 7.), on = smoothstep(.47, .53, fbm(q * .7 + 11.) + (h - .5) * .16); vec3 crop = h < .28 ? vec3(.33, .29, .10) : h < .52 ? vec3(.13, .18, .05) : h < .72 ? vec3(.42, .34, .15) : h < .88 ? vec3(.10, .15, .04) : vec3(.25, .17, .095); crop *= .85 + .3 * h12(id); float rim = smoothstep(.0, .05, min(min(e.x, 1. - e.x) * 1.3, min(e.y, 1. - e.y))); crop *= mix(.55, 1., rim) * (.92 + .16 * step(.5, fract(e.y * 9.)) * clamp(.004 / px, 0., 1.));\n\t\t\tvec3 b = mix(a, vec3(.115, .150, .048) * (.75 + .5 * m), max(.55, smoothstep(1.2, .2, lot))) * (.74 + .52 * n2(q * 26.)); b = mix(b, crop, on * .85); float wd = smoothstep(.50, .60, n2(q * 21. + 3.)) * smoothstep(.40, .52, fbm(q * 1.3 + 40.)) * (1. - on); b = mix(b, vec3(.040, .070, .022) * (.6 + .9 * n2(q * 60.)), wd * .9); a = mix(a, b, near); }\n\t\tvec2 g = (vec2(n2(q * 5.), n2(q * 5. + 9.)) - .5) * .35; N = normalize(N + vec3(g.x, 0., g.y) * clamp(.1 / px - .4, 0., 1.));\n\t\ta = mix(a, vec3(.52, .43, .28), smoothstep(-.42, -.18, sea)); float w = max(smoothstep(-.02, .02 + px, sea), smoothstep(-.02, .02 + px, riv));\n\t\tif (w > 0.) { float d = max(sea, 0.); vec3 c = mix(vec3(.13, .34, .30), vec3(.018, .085, .15), 1. - exp(-d * .55)); c = mix(c, vec3(.05, .15, .15), step(sea, riv) * step(d, 0.)); float s = smoothstep(.35, .0, abs(d - .10 - .08 * sin(TIME * .7 + m * 20.))) * smoothstep(.5, .75, n2(q * 11. + TIME * .1)) * step(.001, d); c = mix(c, vec3(.75), s * .55); a = mix(a, c, w); r = mix(r, .22, w); sp = mix(sp, .5, w); vec2 v = vec2(n2(q * 3. + TIME * .15), n2(q * 3. + 17. - TIME * .12)) - .5; N = normalize(mix(N, vec3(v.x * .06, 1., v.y * .06), w)); float f = 1. - max(dot(VIEW, NORMAL), 0.); em = vec3(.30, .48, .80) * w * (.05 + .5 * f * f * f); }\n\t} else if (kind == 1 || kind == 4) {\n\t\tfloat H = COLOR.a * 8., h = lpos.y / H, d = f3(lpos * 2.2), e = f3(lpos * 2.2 + vec3(.12, 0., 0.)), g = f3(lpos * 2.2 + vec3(0., 0., .12)); N = normalize(N + vec3(d - e, 0., d - g) * 3.2 * clamp(.25 / px - .3, 0., 1.)); float st = N.y; vec3 rock = mix(vec3(.17, .145, .12), vec3(.30, .27, .235), f3(lpos * vec3(1.5, 6., 1.5))); vec3 low = a * (.6 + .8 * f3(lpos * 6.));\n\t\ta = mix(low, rock, smoothstep(.10, .42, h + (d - .5) * .5 + (1. - st) * .5)); if (kind == 1) { float sn = smoothstep(.0, .10, h - .52 + (d - .5) * .7 - (1. - st) * .42) * step(2.1, H); a = mix(a, vec3(.80, .83, .87), sn); r = mix(r, .7, sn); }\n\t\telse { a = mix(low, vec3(.075, .062, .058) * (.6 + d), smoothstep(.12, .35, h + (d - .5) * .4)); float c = length(lpos.xz) / (H * .24); float lava = smoothstep(1.05, .75, c + (d - .5) * .5), run = smoothstep(.035, .0, abs(mn(vec3(atan(lpos.x, lpos.z) * 2.6, 3., 1.)) - .5) ) * smoothstep(.45, .95, h); em = vec3(3.2, .55, .06) * max(lava * smoothstep(.35, .65, f3(lpos * 5. + TIME * .08)), run * .8) * 1.6; }\n\t} else if (kind == 2) { vec3 u = mat3(vec3(.80, .36, -.48), vec3(-.60, .48, -.64), vec3(0., .80, .60)) * lpos * 11.; u += 1.3 * vec3(mn(u * .37), mn(u * .37 + 9.), mn(u * .37 + 21.)); float m = mn(u), f = clamp(.09 / px - .3, 0., 1.), nr = smoothstep(2., 5., length(MODEL_MATRIX[0].xyz)); if (nr > 0.) m = mix(m, m * .45 + .55 * mn(u * 4.1), nr); vec3 d = vec3(mn(u + vec3(.4, 0., 0.)), 0., mn(u + vec3(0., 0., .4))) - vec3(m, 0., m); if (nr > 0.) { vec3 w = u * 4.1; vec3 e = vec3(mn(w + vec3(.5, 0., 0.)), 0., mn(w + vec3(0., 0., .5))) - vec3(mn(w), 0., mn(w)); d = mix(d, d * .22 + e * 1.1, nr); } N = normalize(N - d * 2.4 * f); a *= .5 + .9 * m; a = mix(a, a * vec3(1.7, 1.3, .6), smoothstep(.5, .8, mn(lpos * .8 + 4.)) * .5); }\n\telse if (kind == 3) { float b = f3(vec3(lpos.x * .4, lpos.y * 9., lpos.z * .4)); a *= mix(1., .55 + .9 * b, smoothstep(.75, .4, N.y)); a *= .85 + .3 * fbm(q * 2.); float rp = sin(q.x * 26. + 5. * n2(q * 1.5)) * clamp(.05 / px - .4, 0., 1.); N = normalize(N + vec3(rp * .10, 0., 0.)); }\n\telse { float d = f3(lpos * 3.1), e = f3(lpos * 3.1 + vec3(.09, 0., 0.)), g = f3(lpos * 3.1 + vec3(0., .09, 0.)), h = f3(lpos * 3.1 + vec3(0., 0., .09)); N = normalize(N + vec3(d - e, d - g, d - h) * 3.); a *= .55 + .9 * d; }\n\tvec3 wn = normalize((MODEL_MATRIX * vec4(N, 0.)).xyz); NORMAL = normalize((VIEW_MATRIX * vec4(wn, 0.)).xyz); ALBEDO = gnaw(a * near_slime(wpos, wn)); ROUGHNESS = r; SPECULAR = sp; EMISSION = em;\n}"
 },
 "sea": {
  "cull": true,
  "unlit": false,
  "shadow": true,
  "thin": null,
  "def": {
   "metre": 1,
   "deep": [
    0.05,
    0.2,
    0.24
   ],
   "wave": 1
  },
  "uni": "uniform float metre;\nuniform vec3 deep;\nuniform float wave;",
  "vary": [],
  "con": "",
  "vs": "void vertex() { lpos = VERTEX; wpos = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz; }",
  "fs": "float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }\nfloat n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), f.x), f.y); }\nfloat fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n2(p); p = mat2(vec2(1.6, 1.2), vec2(-1.2, 1.6)) * p + 7.3; a *= .5; } return s; }\nvec2 slope(vec2 p) { const float e = .12; float a = n2(p); return vec2(n2(p + vec2(e, 0.)) - a, n2(p + vec2(0., e)) - a) / e; }\nvoid fragment() {\n\tif (!IN_SHADOW_PASS || fade < 0.) peek(FRAGCOORD); vec2 q = lpos.xz * metre; float px = max(length(dFdx(q)), length(dFdy(q))), t = TIME; vec2 g = vec2(0.);\n\tfor (int i = 0; i < 4; i++) { float s = pow(3.1, float(i)) * 3.; g += slope(q / s + vec2(.7, .4) * t * (.5 / (1. + float(i)))) * .10 * clamp(s / px * .4 - .5, 0., 1.); }\n\tvec3 N = normalize(vec3(-g.x * wave, 1., -g.y * wave)), wn = normalize((MODEL_MATRIX * vec4(N, 0.)).xyz); NORMAL = normalize((VIEW_MATRIX * vec4(wn, 0.)).xyz); float big = fbm(q / metre * .10);\n\tALBEDO = gnaw(deep * (.55 + .8 * big) * COLOR.rgb * COLOR.rgb * near_slime(wpos, vec3(0., 1., 0.))); ROUGHNESS = .12; SPECULAR = .5; vec3 d = normalize((INV_VIEW_MATRIX * vec4(reflect(-VIEW, NORMAL), 0.)).xyz); float c = 1. - max(dot(VIEW, NORMAL), 0.); EMISSION = mix(vec3(.95, 1., 1.05), vec3(.35, .55, .92), smoothstep(.1, .9, d.y)) * (.03 + .6 * pow(c, 4.)) * near_slime(wpos, vec3(0., 1., 0.));\n}"
 },
 "cloud": {
  "cull": false,
  "unlit": false,
  "shadow": true,
  "thin": [
   0.55,
   0.57,
   0.6
  ],
  "def": {
   "scale": 1
  },
  "uni": "uniform float scale;",
  "vary": [],
  "con": "",
  "vs": "void vertex() { lpos = VERTEX; wpos = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz; }",
  "fs": "float mh(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }\nfloat mn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(1, 0); return mix(mix(mix(mh(i), mh(i + e.xyy), f.x), mix(mh(i + e.yxy), mh(i + e.xxy), f.x), f.y), mix(mix(mh(i + e.yyx), mh(i + e.xyx), f.x), mix(mh(i + e.yxx), mh(i + e.xxx), f.x), f.y), f.z); }\nfloat f3(vec3 p) { return mn(p) * .5 + mn(p * 2.1 + 3.) * .27 + mn(p * 4.3 + 9.) * .15 + mn(p * 8.7) * .08; }\nvoid fragment() {\n\tif (!IN_SHADOW_PASS || fade < 0.) peek(FRAGCOORD); vec3 p = lpos * 1.6 * scale + vec3(TIME * .02, 0., 0.); float d = f3(p), e = f3(p + vec3(.12, 0., 0.)), g = f3(p + vec3(0., .12, 0.)), h = f3(p + vec3(0., 0., .12)); vec3 n = NORMAL * (FRONT_FACING ? 1. : 1.); vec3 b = (VIEW_MATRIX * vec4(d - e, d - g, d - h, 0.)).xyz; float edge = abs(dot(n, VIEW));\n\tfloat k = clamp(edge * 1.9 + (d - .5) * 1.5, 0., 1.) * clamp(COLOR.r * 2.2 - .9 + (d - .5) * 1.6, 0., 1.); if (k < .08 + .72 * fract(52.9829189 * fract(dot(floor(FRAGCOORD.xy), vec2(.06711056, .00583715))))) discard;\n\tNORMAL = normalize(n + b * 4.); ALBEDO = gnaw(vec3(.80, .81, .83) * (.75 + .5 * d)); ROUGHNESS = 1.; SPECULAR = 0.; EMISSION = vec3(.10, .12, .15);\n}"
 },
 "globe": {
  "cull": true,
  "unlit": false,
  "shadow": true,
  "thin": null,
  "def": {
   "kind": 0,
   "ca": [
    0.5,
    0.5,
    0.5
   ],
   "cb": [
    0.3,
    0.3,
    0.3
   ],
   "seed": 0,
   "heat": 1
  },
  "uni": "uniform int kind;\nuniform vec3 ca;\nuniform vec3 cb;\nuniform float seed;\nuniform float heat;\nuniform highp sampler2D land;",
  "vary": [
   [
    "",
    "vec3",
    "on"
   ]
  ],
  "con": "",
  "vs": "void vertex() { lpos = VERTEX; on = NORMAL; wpos = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz; }",
  "fs": "float mh(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }\nfloat mn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(1, 0); return mix(mix(mix(mh(i), mh(i + e.xyy), f.x), mix(mh(i + e.yxy), mh(i + e.xxy), f.x), f.y), mix(mix(mh(i + e.yyx), mh(i + e.xyx), f.x), mix(mh(i + e.yxx), mh(i + e.xxx), f.x), f.y), f.z); }\nfloat f4(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * mn(p); p = p * 2.07 + 5.3; a *= .5; } return s; }\nvec2 crater(vec3 p) { vec3 c = floor(p), f = fract(p); float h = 0., b = 0.; for (int i = 0; i < 27; i++) { vec3 o = vec3(float(i % 3) - 1., float((i / 3) % 3) - 1., float(i / 9) - 1.), q = c + o; float r = .18 + .38 * mh(q + 5.); if (mh(q + 1.) < .35) continue; float d = length(o + .2 + .6 * vec3(mh(q + 7.), mh(q + 11.), mh(q + 17.)) - f) / r; if (d > 1.5) continue; h += (smoothstep(.72, 1., d) - 1.) * .8 + .55 * exp(-pow((d - 1.) * 6., 2.)); b += .5 * exp(-d * d * 2.); } return vec2(h, b); }\nvoid fragment() {\n\tif (!IN_SHADOW_PASS || fade < 0.) peek(FRAGCOORD); vec3 n = normalize(on), a, em = vec3(0.), b = vec3(0.); float r = .9, sp = .2, px = length(fwidth(n)); vec3 sv = normalize((inverse(MODEL_MATRIX) * vec4(sun_to, 0.)).xyz); float day = dot(n, sv); const float EP = .012;\n\tif (kind == 0) {\n\t\tvec2 uv = vec2(atan(n.x, n.z) / 6.28318 + .5, .5 - asin(clamp(n.y, -1., 1.)) / 3.14159); float lat = abs(n.y), wob = f4(n * 9.) - .5, m = textureLod(land, uv, clamp(log2(px * 160.), 0., 4.)).r + wob * .62, L = smoothstep(.47, .47 + .03 + px * 2., m), h = f4(n * 6. + 3.), dry = smoothstep(.16, .06, abs(lat - .40 + (h - .5) * .22)) * smoothstep(.36, .60, f4(n * 2.3 + 11.));\n\t\tvec3 g = mix(vec3(.028, .070, .020), vec3(.105, .115, .038), h); g = mix(g, vec3(.42, .29, .15), dry); g = mix(g, vec3(.085, .085, .055), smoothstep(.72, .88, lat + (h - .5) * .2)); g = mix(g, vec3(.16, .13, .10), smoothstep(.60, .74, f4(n * 13. + 5.)) * .8); float ice = smoothstep(.915, .94, lat + (h - .5) * .10 + (n.y < 0. ? .03 : 0.)); vec3 o = mix(vec3(.006, .022, .062), vec3(.016, .090, .110), smoothstep(.12, .47, m));\n\t\ta = mix(o, g, L); a = mix(a, vec3(.70, .75, .80), ice); r = mix(mix(.46, .92, L), .7, ice); sp = mix(.35, .15, L);\n\t\tfloat q = n.y * 5., sw = f4(vec3(n.x * 1.2, q, n.z * 1.2) + f4(n * 2.5 + vec3(TIME * .006, 0., 0.)) * 2.2), cl = smoothstep(.50, .72, sw * .55 + f4(n * 7. + sw * 2.) * .5 + .05 * sin(n.y * 14.)); a = mix(a, vec3(.78, .80, .82), cl * .92); r = mix(r, 1., cl); float ci = smoothstep(.62, .80, f4(n * 38.)) * smoothstep(.5, .7, f4(n * 5. + 40.)) * L * (1. - ice) * (1. - cl); em += vec3(1.6, .85, .32) * ci * smoothstep(.05, -.15, day) * 1.6;\n\t\tfloat f = 1. - max(dot(NORMAL, VIEW), 0.); em += vec3(.16, .42, 1.) * pow(f, 2.6) * smoothstep(-.25, .5, day) * 1.5; a = mix(a, vec3(.10, .20, .38), pow(f, 3.) * .7);\n\t} else if (kind == 1) {\n\t\tvec2 c0 = crater(n * 3.2 + seed), c1 = crater(n * 8. + seed), c2 = crater(n * 19. + seed); float w1 = clamp(.10 / px, 0., 1.), w2 = clamp(.03 / px, 0., 1.); float mare = smoothstep(.48, .62, f4(n * 1.5 + seed + 3.)); a = mix(ca, cb, mare) * (.75 + .5 * f4(n * 9.)) * (1. + .25 * c0.y + .3 * c1.y * w1); vec3 t = normalize(cross(n, vec3(.3, .9, .2))), u = cross(n, t); for (int i = 0; i < 2; i++) { vec3 d = i == 0 ? t : u; float H = (crater((n + d * EP) * 3.2 + seed).x - c0.x) * .9 + (crater((n + d * EP) * 8. + seed).x - c1.x) * .35 * w1 + (crater((n + d * EP * .5) * 19. + seed).x - c2.x) * .2 * w2 + (f4((n + d * EP) * 14.) - f4(n * 14.)) * .3; b -= d * H / EP * .10; }\n\t} else if (kind == 2) {\n\t\tfloat y = n.y + .012 * (f4(n * vec3(4., 9., 4.) + seed) - .5) * 4., s = f4(vec3(y * 11. + seed, 1., 3.)), t = f4(vec3(n.x * 3., y * 26., n.z * 3.) + f4(n * 6. + seed) * 2.5); a = mix(ca, cb, smoothstep(.32, .66, s * .72 + t * .30)); a *= .85 + .3 * f4(vec3(y * 40., seed, 0.)); vec3 sc = normalize(vec3(.45, -.38, .80)); vec3 dd = n - sc; float e = length(dd * vec3(1., 2., 1.)) / .26; a = mix(a, vec3(.42, .12, .06), smoothstep(1., .75, e + (t - .5) * .4) * step(5.5, seed) * step(seed, 6.5)); r = .95; em = a * .04; float f = 1. - max(dot(NORMAL, VIEW), 0.); em += ca * pow(f, 3.) * smoothstep(-.2, .5, day) * .35;\n\t} else if (kind == 3) {\n\t\tfloat g = f4(n * 9. + vec3(0., TIME * .04, 0.)), h = f4(n * 26. + g * 2.5 - TIME * .03), sp0 = smoothstep(.70, .78, f4(n * 3.1 + 7.)); float mu = max(dot(NORMAL, VIEW), 0.); a = vec3(0.); vec3 hot = mix(ca, cb, smoothstep(.25, .75, h * .7 + g * .35)); em = hot * heat * (.35 + .75 * pow(mu, .55)) * (1. - .75 * sp0) * (.65 + .8 * h); em += ca * heat * pow(1. - mu, 4.) * .4; sp = 0.;\n\t} else if (kind == 4) { float h = f4(n * 4. + seed); a = mix(ca, cb, smoothstep(.40, .62, h)) * (.7 + .6 * f4(n * 15.)); a = mix(a, vec3(.78, .78, .78), smoothstep(.93, .95, abs(n.y) + (h - .5) * .08)); vec3 t = normalize(cross(n, vec3(.3, .9, .2))), u = cross(n, t); vec2 c1 = crater(n * 6. + seed); for (int i = 0; i < 2; i++) { vec3 d = i == 0 ? t : u; b -= d * ((f4((n + d * EP) * 8.) - f4(n * 8.)) * .9 + (crater((n + d * EP) * 6. + seed).x - c1.x) * .3) / EP * .09; } em += vec3(.7, .3, .15) * pow(1. - max(dot(NORMAL, VIEW), 0.), 4.) * smoothstep(-.2, .5, day) * .4; }\n\telse if (kind == 5) { float s = f4(vec3(n.x * 1.5, n.y * 5., n.z * 1.5) + f4(n * 2. + seed) * 2.4); a = mix(ca, cb, smoothstep(.35, .7, s)); em = ca * pow(1. - max(dot(NORMAL, VIEW), 0.), 3.) * smoothstep(-.2, .5, day) * .5; r = .95; }\n\telse { float s = f4(n * 3. + seed), k = smoothstep(.035, .0, abs(f4(n * 4.5 + seed) - .47)) + .6 * smoothstep(.03, .0, abs(f4(n * 9. + seed) - .5)); a = mix(ca, cb, clamp(k, 0., 1.)) * (.8 + .4 * s); r = .45; sp = .5; }\n\tn = normalize(n + b); NORMAL = normalize((VIEW_MATRIX * vec4(normalize((MODEL_MATRIX * vec4(n, 0.)).xyz), 0.)).xyz); ALBEDO = gnaw(a); EMISSION = em; ROUGHNESS = r; SPECULAR = sp;\n}"
 },
 "ring": {
  "cull": false,
  "unlit": false,
  "shadow": true,
  "thin": null,
  "def": {
   "ca": [
    0.62,
    0.54,
    0.42
   ],
   "body": 0.5
  },
  "uni": "uniform vec3 ca;\nuniform float body;",
  "vary": [
   [
    "",
    "vec3",
    "mid"
   ]
  ],
  "con": "",
  "vs": "void vertex() { lpos = VERTEX; wpos = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz; mid = MODEL_MATRIX[3].xyz; }",
  "fs": "float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }\nfloat n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), f.x), f.y); }\nvoid fragment() { if (!IN_SHADOW_PASS || fade < 0.) peek(FRAGCOORD); float x = UV.x, d = .35 + .75 * n2(vec2(x * 60., 1.)) * n2(vec2(x * 17., 4.)) * 1.5; d *= smoothstep(0., .04, x) * smoothstep(1., .97, x) * (1. - .92 * smoothstep(.012, .004, abs(x - .66))); if (d < .10 + .12 * fract(52.9829189 * fract(dot(floor(FRAGCOORD.xy), vec2(.06711056, .00583715))))) discard; vec3 w = wpos - mid; float al = dot(w, sun_to), sh = step(al, 0.) * smoothstep(1.02, .98, length(w - sun_to * al) / body / length(MODEL_MATRIX[0].xyz)); ALBEDO = gnaw(ca * clamp(d * 1.5 - .42, .05, 1.) * (.6 + .8 * n2(vec2(x * 34., 9.))) * (1. - .93 * sh)); EMISSION = ca * .05 * (1. - sh); ROUGHNESS = 1.; SPECULAR = 0.; }"
 },
 "glow": {
  "cull": false,
  "unlit": true,
  "shadow": false,
  "thin": null,
  "def": {
   "kind": 0
  },
  "uni": "uniform int kind;",
  "vary": [],
  "con": "",
  "vs": "void vertex() { lpos = VERTEX; wpos = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz; }",
  "fs": "float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }\nfloat n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), f.x), f.y); }\nfloat fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n2(p); p = mat2(vec2(1.6, 1.2), vec2(-1.2, 1.6)) * p + 7.3; a *= .5; } return s; }\nvoid fragment() {\n\tpeek(FRAGCOORD); vec3 c; float k; float dt = fract(52.9829189 * fract(dot(floor(FRAGCOORD.xy), vec2(.06711056, .00583715))));\n\tif (kind == 0) { float e = abs(dot(NORMAL, VIEW)); k = e * e * exp(-UV.y * 2.6) * 1.1; c = mix(vec3(.45, .65, 1.), vec3(.9, .95, 1.), e) * 2.2; }\n\telse if (kind == 1) { float r = UV.x, a = atan(lpos.x, lpos.z), sw = a * 2. + 9. * log(r + .35) - TIME * .9 / (r + .4); vec2 q = vec2(cos(sw), sin(sw)) * (1.5 + r * 5.); float n = fbm(q * 1.3 + 9.) * .6 + n2(vec2(r * 60., sin(a) * 2.)) * .4; k = smoothstep(0., .05, r) * pow(1. - r, .8) * (.35 + 1.1 * n) * 1.25; c = mix(vec3(1., .86, .62), vec3(1., .30, .05), smoothstep(.0, .75, r)) * (.6 + 3.4 * exp(-r * 3.4)) * (.4 + 1.1 * n) * (1. + .55 * sin(a + .5)); }\n\telse if (kind == 2) { k = 1.; float x = abs(UV.x * 2. - 1.); k = 1. - x * x; c = vec3(1., .78, .50) * 3.2; }\n\telse { k = .8; c = vec3(.10, .14, .20); }\n\tif (k < .04 + .94 * dt) discard; ALBEDO = gnaw(c);\n}"
 },
 "galaxy": {
  "cull": false,
  "unlit": true,
  "shadow": false,
  "thin": null,
  "def": {
   "kind": 0
  },
  "uni": "uniform int kind;",
  "vary": [],
  "con": "",
  "vs": "void vertex() { lpos = VERTEX; wpos = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz; }",
  "fs": "float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }\nvec2 h22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }\nfloat n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), f.x), f.y); }\nfloat fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n2(p); p = mat2(vec2(1.6, 1.2), vec2(-1.2, 1.6)) * p + 7.3; a *= .5; } return s; }\nfloat grain(vec2 p, float n, float den, float px) { vec2 q = p * n, c = floor(q); float h = h12(c), r = .16 + .34 * fract(h * 91.); vec2 o = c + .5 + (h22(c + 7.) - .5) * .5; return step(1. - den, h) * smoothstep(r, r * .3, length(q - o)) * (.5 + 2.2 * pow(fract(h * 37.), 5.)); }\nvoid fragment() {\n\tpeek(FRAGCOORD); vec2 q = UV * 2. - 1.; float r = length(q), a = atan(q.y, q.x), px = fwidth(r); if (r > 1.) discard; vec2 w = q + .10 * (vec2(fbm(q * 4. + 3.), fbm(q * 4. + 19.)) - .5); float rr = length(w), aa = atan(w.y, w.x); float core = exp(-rr * rr * 60.) * 1.6 + exp(-rr * 9.) * .8, d, dust = 0.; vec3 cold = vec3(.26, .46, 1.), warm = vec3(1., .60, .26); float cl = fbm(w * 7. + 5.);\n\tif (kind <= 2 || kind == 5) {\n\t\tfloat m = kind == 1 ? 4. : 2., tw = kind == 1 ? 4.2 : 5.; float ph = aa * m - tw * m * .5 * log(rr + .10) * (kind == 2 ? 1.15 : 1.); float arm = pow(.5 + .5 * cos(ph + (cl - .5) * 2.2), kind == 1 ? 1.6 : 2.6); dust = pow(.5 + .5 * cos(ph + .9 + (cl - .5) * 2.6), 6.) * smoothstep(.08, .25, rr); d = exp(-rr * 2.4) * smoothstep(1., .72, rr) * (.16 + 1.25 * arm); if (kind == 2) { float bar = exp(-pow(w.y * 13., 2.)) * smoothstep(.34, .22, abs(w.x)); d = mix(d, d * .25, smoothstep(.30, .20, rr)) + bar * .55; } if (kind == 5) { cold = vec3(1., .62, .42); warm = vec3(1., .55, .25); }\n\t} else if (kind == 3) { float e = length(w * vec2(1., 1.45)); d = exp(-e * 4.2) * 1.3 * smoothstep(1., .6, r); core = exp(-e * e * 40.) * 1.4; cold = vec3(1., .80, .58); }\n\telse if (kind == 4) { d = exp(-pow((rr - .62) * 8., 2.)) * (.5 + .9 * cl) + exp(-rr * 9.) * .7; cold = vec3(.45, .66, 1.); }\n\telse { float f = fbm(w * 2.6 + 7.); d = smoothstep(.42, .75, f + .25 - rr * .45) * (.5 + cl) * smoothstep(1., .6, r); core *= .15; cold = vec3(.55, .62, 1.); }\n\tvec3 c = mix(cold, warm, exp(-rr * 4.)); float k = d * (.45 + .9 * cl) * (1. - .8 * dust) + core; vec3 em = c * k * 1.55; em += vec3(1., .22, .34) * smoothstep(.66, .80, fbm(w * 13. + 40.)) * d * 1.3 * step(float(kind), 4.5); float gn = max(grain(w, 46., d * .55, px), grain(w + 3., 90., d * .7, px)); em += mix(c, vec3(1.), .5) * gn * .9; k = max(k * 1.25, gn);\n\tif (k < .04 + .92 * fract(52.9829189 * fract(dot(floor(FRAGCOORD.xy), vec2(.06711056, .00583715))))) discard; ALBEDO = gnaw(em);\n}"
 },
 "nebula": {
  "cull": false,
  "unlit": true,
  "shadow": false,
  "thin": null,
  "def": {
   "ca": [
    1,
    0.3,
    0.3
   ],
   "cb": [
    0.3,
    0.4,
    1
   ],
   "shell": 0
  },
  "uni": "uniform vec3 ca;\nuniform vec3 cb;\nuniform float shell;",
  "vary": [],
  "con": "",
  "vs": "void vertex() { lpos = VERTEX; wpos = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz; }",
  "fs": "float mh(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }\nfloat mn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(1, 0); return mix(mix(mix(mh(i), mh(i + e.xyy), f.x), mix(mh(i + e.yxy), mh(i + e.xxy), f.x), f.y), mix(mix(mh(i + e.yyx), mh(i + e.xyx), f.x), mix(mh(i + e.yxx), mh(i + e.xxx), f.x), f.y), f.z); }\nfloat f4(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * mn(p); p = p * 2.07 + 5.3; a *= .5; } return s; }\nvoid fragment() {\n\tpeek(FRAGCOORD); vec3 p = lpos * 1.1; vec3 w = vec3(f4(p + 3.), f4(p + 11.), f4(p + 23.)); float d = f4(p * 1.3 + w * 2.6), e = abs(dot(NORMAL, VIEW)), k, h = f4(p * .6 + 40.); if (shell > .5) { float fi = 1. - abs(f4(p * 1.7 + w * 2.) * 2. - 1.); k = pow(fi, 5.) * 1.4 * (1.15 - e * .7); } else k = clamp((d - .34) * 2.6, 0., 1.) * smoothstep(.0, .75, e);\n\tif (k < .05 + .90 * fract(52.9829189 * fract(dot(floor(FRAGCOORD.xy), vec2(.06711056, .00583715))))) discard; vec3 c = mix(ca, cb, smoothstep(.35, .62, h + (d - .5) * .5)); c = mix(c * .35, c * 1.5, smoothstep(.40, .72, d)); c += vec3(1., .9, .85) * pow(max(d - .55, 0.) * 3., 2.) * .9; ALBEDO = gnaw(c * .8);\n}"
 },
 "bubble": {
  "cull": true,
  "unlit": true,
  "shadow": false,
  "thin": null,
  "def": {
   "kind": 0
  },
  "uni": "uniform int kind;",
  "vary": [
   [
    "",
    "float",
    "R"
   ]
  ],
  "con": "",
  "vs": "void vertex() { lpos = VERTEX; R = COLOR.a * 10.; wpos = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz; }",
  "fs": "float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }\nfloat n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), f.x), f.y); }\nfloat fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n2(p); p = mat2(vec2(1.6, 1.2), vec2(-1.2, 1.6)) * p + 7.3; a *= .5; } return s; }\nfloat mh(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }\nfloat mn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(1, 0); return mix(mix(mix(mh(i), mh(i + e.xyy), f.x), mix(mh(i + e.yxy), mh(i + e.xxy), f.x), f.y), mix(mix(mh(i + e.yyx), mh(i + e.xyx), f.x), mix(mh(i + e.yxx), mh(i + e.xxx), f.x), f.y), f.z); }\nfloat f4(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * mn(p); p = p * 2.07 + 5.3; a *= .5; } return s; }\nvec3 dots(vec3 p, float n, float many, float r) { vec3 q = p * n, c = floor(q); float h = mh(c); if (h < many) return vec3(0.); float l = length(fract(q) - .5 - (vec3(mh(c + 3.), mh(c + 7.), mh(c + 13.)) - .5) * .5); return (.5 + .5 * cos(6.28 * (h * 9. + vec3(0., .33, .67)))) * smoothstep(r, r * .2, l); }\nvoid fragment() {\n\tif (!IN_SHADOW_PASS || fade < 0.) peek(FRAGCOORD); mat4 inv = inverse(MODEL_MATRIX); vec3 ro = (inv * vec4(CAMERA_POSITION_WORLD, 1.)).xyz / R, p = normalize(lpos), d0 = normalize(p - ro), n = p; float co = max(-dot(d0, n), 0.), fr = pow(1. - co, 3.); vec3 d = refract(d0, n, .86), c = vec3(0.); float tx = -2. * dot(p, d); \n\tfloat gl = 0., tp = (-.12 - p.y) / d.y; bool onp = d.y < 0. && tp > 0. && tp < tx || d.y > 0. && p.y < -.12 && tp < tx; vec3 g = p + d * tp, e = p + d * tx; float up = clamp(e.y * .5 + .5, 0., 1.), t = TIME;\n\tif (kind == 0) { for (int i = 0; i < 14; i++) { vec3 x = p + d * tx * (float(i) + .5) / 14.; float w = 1. - abs(f4(x * 3. + 4.) * 2. - 1.); c += mix(vec3(.30, .10, .75), vec3(1., .45, .75), smoothstep(.7, 1., w)) * pow(w, 9.) * .55; c += dots(x, 9., .93, .3) * .8; } }\n\telse if (kind == 1) { for (int i = 0; i < 12; i++) { vec3 x = p + d * tx * (float(i) + .5) / 12.; vec3 q = x * 2.6, k = floor(q), f = fract(q) - .5; float h = mh(k + 5.); if (h > .5) { vec3 u = normalize(vec3(mh(k), mh(k + 2.), mh(k + 4.)) - .5), v = normalize(cross(u, vec3(.3, .9, .1))), s = cross(u, v); vec2 y = vec2(dot(f, v), dot(f, s)); float r = length(y), a = atan(y.y, y.x); c += mix(vec3(.4, .6, 1.), vec3(1., .75, .4), exp(-r * 14.)) * exp(-r * 9.) * exp(-pow(dot(f, u) * 22., 2.)) * (.5 + .5 * cos(a * 2. - 8. * log(r + .05))) * 5.; } } c += vec3(.004, .005, .014); }\n\telse if (kind == 2) { vec3 sk = mix(vec3(1., .50, .22), vec3(.16, .26, .62), smoothstep(.45, .95, up)); if (onp) { vec2 q = g.xz * 9.; vec2 w = vec2(n2(q + t * .5), n2(q + 9. - t * .4)) - .5; vec3 r = reflect(d, normalize(vec3(w.x * .5, 1., w.y * .5))); c = mix(vec3(.01, .09, .13), mix(vec3(1., .55, .25), vec3(.2, .3, .6), clamp(r.y, 0., 1.)), .35) + vec3(1., .7, .4) * pow(max(dot(r, normalize(vec3(-.5, .25, -.8))), 0.), 40.) * 2.; } else c = sk * .8; }\n\telse if (kind == 3) { if (onp) { float k = mod(floor(g.x * 5.) + floor(g.z * 5.), 2.); c = mix(vec3(.02), vec3(.85, .82, .78), k); } else c = mix(vec3(1., .42, .52), vec3(.40, .16, .50), up) * .9; vec3 q = p + vec3(0., .1, 0.); float B = dot(p - vec3(0., .16, 0.), d), h = B * B - dot(p - vec3(0., .16, 0.), p - vec3(0., .16, 0.)) + .07; if (h > 0.) { vec3 m = normalize(p + d * (-B - sqrt(h)) - vec3(0., .16, 0.)); vec3 r = reflect(d, m); c = mix(vec3(1., .42, .52), vec3(.35, .14, .5), r.y * .5 + .5) * .9 + pow(max(dot(m, sun_to), 0.), 30.); } }\n\telse if (kind == 4) { vec3 sk = mix(vec3(.75, .88, 1.), vec3(.16, .42, .95), up); sk = mix(sk, vec3(1.), smoothstep(.5, .7, f4(e * 3. + vec3(t * .03, 0., 0.))) * .9); if (onp) { float f = fbm(g.xz * 9.); c = mix(vec3(.10, .30, .04), vec3(.30, .52, .10), f); c *= .7 + .5 * n2(g.xz * 40.); float hs = h12(floor(g.xz * 6.)); vec2 h = fract(g.xz * 6.) - .5; if (hs > .7) c = mix(c, vec3(.02, .10, .02), smoothstep(.34, .28, length(h))); } else c = sk * .9; }\n\telse if (kind == 5) { if (onp) { vec2 q = abs(fract(g.xz * 5. + vec2(0., t * .35)) - .5); float l = smoothstep(.46, .5, max(q.x, q.y)); c = vec3(.03, .0, .06) + mix(vec3(1., .10, .75), vec3(.10, .85, 1.), g.z * .5 + .5) * l * 1.8; } else { c = mix(vec3(.60, .06, .45), vec3(.03, .0, .10), smoothstep(.45, .85, up)); vec2 s = e.xy - vec2(0., .28); float ds = length(s); if (e.z < 0. && ds < .36) c = mix(vec3(1., .85, .20), vec3(1., .12, .50), smoothstep(.3, -.3, s.y)) * 1.5 * step(.25, fract(s.y * 16.) + step(.05, s.y)); } }\n\telse if (kind == 6) { float a = exp(-tx * 1.1); c = mix(vec3(.10, .50, .02), vec3(.45, .95, .15), a) * (.55 + .5 * up); for (int i = 0; i < 2; i++) { vec3 o = vec3(i == 0 ? -.26 : .26, .22, .62); vec3 q = p - o; float B = dot(q, d), h = B * B - dot(q, q) + .018; if (h > 0.) { vec3 m = normalize(q + d * (-B - sqrt(h))); c = vec3(.01) + pow(max(dot(m, normalize(vec3(-.4, .7, .5))), 0.), 40.); } } for (int i = 0; i < 5; i++) c += dots(p + d * tx * (float(i) + .5) / 5., 5., .75, .22).ggg * .15; }\n\telse if (kind == 7) { c = vec3(.92, .92, .90); for (int i = 0; i < 10; i++) c *= 1. - .95 * dots(p + d * tx * (float(i) + .5) / 10., 7., .84, .34).rrr; }\n\telse if (kind == 8) { const float V_ = 9.; vec3 x = p * .999, s = sign(d), iv = 1. / abs(d); vec3 q = x * V_, k = floor(q), sd = (s * (k - q) + s * .5 + .5) * iv; vec3 nn = vec3(0.); bool h = false; for (int i = 0; i < 26; i++) { vec3 m = step(sd.xyz, sd.yzx) * step(sd.xyz, sd.zxy); sd += m * iv; k += m * s; nn = m; vec3 w = (k + .5) / V_; if (dot(w, w) > 1.22) break; float hh = floor(n2(w.xz * 2.2 + 7.) * 7. - 4.); if (k.y <= hh) { h = true; float top = step(k.y, hh) * step(hh - .5, k.y); c = hh < -2.5 ? vec3(.08, .24, .55) : top > 0. ? vec3(.20, .46, .10) : vec3(.34, .22, .12); c *= .8 + .4 * mh(k); c *= nn.y > .5 ? 1.15 : nn.x > .5 ? .8 : .55; break; } } if (!h) c = mix(vec3(.62, .80, 1.), vec3(.28, .52, .95), up); }\n\telse if (kind == 9) { for (int i = 0; i < 14; i++) { vec3 x = p + d * tx * (float(i) + .5) / 14.; float w = f4(x * 2.6 + vec3(0., -t * .25, 0.) + f4(x * 3.) * 1.5); c += mix(vec3(.55, .02, .0), vec3(1., .65, .12), smoothstep(.45, .75, w)) * smoothstep(.42, .75, w) * .42; } }\n\telse if (kind == 10) { float s = f4(e * 1.6 + 3.); float l = sin(s * 60. + e.y * 6.); float w = fwidth(s * 60. + e.y * 6.); c = mix(vec3(.90, .87, .80), vec3(.03), smoothstep(-w, w, l)); }\n\telse { c = vec3(.0); for (int i = 0; i < 6; i++) { vec3 x = p + d * tx * (float(i) + .5) / 6.; vec3 q = abs(fract(x * 2.4 + t * .04) - .5); float m = max(min(q.x, q.y), min(max(q.x, q.y), q.z)); c += (.5 + .5 * cos(6.28 * (x.y * .5 + vec3(0., .33, .67) + t * .05))) * smoothstep(.44, .49, m) * .9; } }\n\tfloat th = 1.2 + .5 * n.y + .35 * fbm(n.xz * 2.5 + t * .05); vec3 film = .5 + .5 * cos(6.28318 * (th * vec3(1., 1.25, 1.55) * (1.2 + co) )); vec3 rd = reflect(d0, n); vec3 wd = normalize((MODEL_MATRIX * vec4(rd, 0.)).xyz); c = c * .85 * (1. - fr) + film * (fr * .75 + .04) + vec3(1.) * pow(max(dot(wd, sun_to), 0.), 260.) * 3.; ALBEDO = gnaw(c * .75);\n}"
 },
 "fractal": {
  "cull": true,
  "unlit": false,
  "shadow": false,
  "thin": null,
  "def": {
   "kind": 0,
   "R": 1
  },
  "uni": "uniform int kind;\nuniform float R;",
  "vary": [
   [
    "",
    "vec3",
    "ro"
   ]
  ],
  "con": "",
  "vs": "void vertex() { lpos = VERTEX; wpos = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz; ro = (inverse(MODEL_MATRIX) * vec4(CAMERA_POSITION_WORLD, 1.)).xyz; }",
  "fs": "vec2 de(vec3 p) { \n\tif (kind == 0) { vec3 z = p * 1.2, c = z; float dr = 1., r = length(z), tr = 9.; for (int i = 0; i < 7; i++) { r = length(z); if (r > 1.6) break; float th = acos(clamp(z.y / r, -1., 1.)) * 8., ph = atan(z.z, z.x) * 8. + TIME * .15, zr = pow(r, 8.); dr = pow(r, 7.) * 8. * dr + 1.; z = zr * vec3(sin(th) * cos(ph), cos(th), sin(th) * sin(ph)) + c; tr = min(tr, dot(z, z)); } return vec2(.5 * log(r) * r / dr / 1.2, sqrt(tr)); }\n\tif (kind == 1) { vec3 z = p / .56; float d = max(abs(z.x), max(abs(z.y), abs(z.z))) - 1., s = 1., k = 0.; for (int i = 0; i < 4; i++) { vec3 a = mod(z * s, 2.) - 1.; s *= 3.; vec3 r = abs(1. - 3. * abs(a)); float c = (min(max(r.x, r.y), min(max(r.y, r.z), max(r.z, r.x))) - 1.) / s; if (c > d) { d = c; k = float(i + 1); } } return vec2(d * .56, k * .22); }\n\tif (kind == 2) { vec3 z = p * 1.75; float k = 1., tr = 9.; for (int i = 0; i < 9; i++) { if (z.x + z.y < 0.) z.xy = -z.yx; if (z.x + z.z < 0.) z.xz = -z.zx; if (z.y + z.z < 0.) z.zy = -z.yz; z = z * 2. - 1.; k *= 2.; tr = min(tr, length(z) * .4); } return vec2((length(z) - 1.6) / k / 1.75, tr); }\n\tif (kind == 3) { vec4 z = vec4(p * 1.25, 0.), c = vec4(-.45, .55 * cos(TIME * .12), .28, .30 * sin(TIME * .12)); float m = dot(z, z), dz = 1., tr = 9.; for (int i = 0; i < 9; i++) { dz *= 4. * m; z = vec4(z.x * z.x - dot(z.yzw, z.yzw), 2. * z.x * z.yzw) + c; m = dot(z, z); tr = min(tr, m); if (m > 5.) break; } return vec2(.25 * sqrt(m / dz) * log(m) / 1.25, sqrt(tr)); }\n\tif (kind == 4) { vec3 z = p * 5.2, c = z; float dr = 1., tr = 9.; for (int i = 0; i < 9; i++) { z = clamp(z, -1., 1.) * 2. - z; float r2 = dot(z, z); tr = min(tr, r2); if (r2 < .25) { z *= 4.; dr *= 4.; } else if (r2 < 1.) { z /= r2; dr /= r2; } z = z * 2. + c; dr = dr * 2. + 1.; } return vec2(max(length(z) / dr / 5.2, length(p) - .98), sqrt(tr) * .7); }\n\t{ vec3 z = p * 1.15 + vec3(.0, .0, .0); float s = 1., tr = 9.; for (int i = 0; i < 7; i++) { z = -1. + 2. * fract(.5 * z + .5); float r2 = dot(z, z), k = 1.22 / r2; z *= k; s *= k; tr = min(tr, r2); } return vec2(max(.25 * abs(z.y) / s / 1.15, length(p) - .97), sqrt(tr)); }\n}\nvoid fragment() {\n\tpeek(FRAGCOORD); vec3 o = ro / R, d = normalize(lpos / R - o); float B = dot(o, d), h = B * B - dot(o, o) + 1.; if (h < 0.) discard; h = sqrt(h); float t = max(-B - h, 0.), t1 = -B + h, px = 2. / abs(uP11 * VIEWPORT_SIZE.y) * 1.1; vec2 e = vec2(1.); int n = 0; bool hit = false; for (; n < 72; n++) { e = de(o + d * t); if (e.x < px * t) { hit = true; break; } t += e.x; if (t > t1) break; } if (!hit && (t > t1 || e.x > px * t * 4.)) discard;\n\tvec3 p = o + d * t; float w = max(px * t, .0012); vec2 k = vec2(1., -1.); vec3 g = normalize(k.xyy * de(p + k.xyy * w).x + k.yyx * de(p + k.yyx * w).x + k.yxy * de(p + k.yxy * w).x + k.xxx * de(p + k.xxx * w).x); float ao = clamp(1. - float(n) / 62., .12, 1.);\n\tvec3 pa = kind == 0 ? vec3(.02, .10, .42) : kind == 1 ? vec3(.50, .07, .03) : kind == 2 ? vec3(.62, .38, .06) : kind == 3 ? vec3(.40, .06, .30) : kind == 4 ? vec3(.05, .30, .26) : vec3(.62, .58, .50), pb = kind == 0 ? vec3(.90, .52, .12) : kind == 1 ? vec3(.86, .62, .30) : kind == 2 ? vec3(.88, .80, .62) : kind == 3 ? vec3(.90, .50, .36) : kind == 4 ? vec3(.78, .72, .42) : vec3(.10, .16, .34);\n\tvec3 a = mix(pa, pb, smoothstep(.15, 1.05, e.y)); ALBEDO = gnaw_at(a, p * R) * mix(.35, 1., ao); AO = ao; AO_LIGHT_AFFECT = .6; ROUGHNESS = .45; SPECULAR = .5; vec3 gw = normalize((MODEL_MATRIX * vec4(g, 0.)).xyz); NORMAL = normalize((VIEW_MATRIX * vec4(gw, 0.)).xyz); vec4 v = VIEW_MATRIX * MODEL_MATRIX * vec4(p * R, 1.); gl_FragDepth = 1. - uNear / -v.z; LIGHT_VERTEX = v.xyz;\n}"
 },
 "poly4": {
  "cull": false,
  "unlit": false,
  "shadow": true,
  "thin": null,
  "def": {},
  "uni": "",
  "vary": [
   [
    "",
    "float",
    "deep"
   ],
   [
    "",
    "vec3",
    "ca"
   ]
  ],
  "con": "",
  "vs": "vec4 turn(vec4 p, float t) { float a = t * .37, b = t * .23, c = t * .11; p = vec4(p.x * cos(a) - p.w * sin(a), p.y, p.z, p.x * sin(a) + p.w * cos(a)); p = vec4(p.x, p.y, p.z * cos(b) - p.w * sin(b), p.z * sin(b) + p.w * cos(b)); return vec4(p.x * cos(c) - p.y * sin(c), p.x * sin(c) + p.y * cos(c), p.z, p.w); }\nvoid vertex() {\n\tfloat t = TIME + COLOR.a * 50., R = UV2.x / 1.176, r = UV2.y; vec4 a = turn(CUSTOM0, t), b = turn(CUSTOM1, t); float ka = 1.9 / (1.9 - a.w), kb = 1.9 / (1.9 - b.w); vec3 pa = a.xyz * ka * R, pb = b.xyz * kb * R;\n\tif (UV.x < -.5) { VERTEX = pa + NORMAL * r * 1.75 * ka; deep = a.w; }\n\telse { vec3 d = normalize(pb - pa + vec3(1e-5, 0., 0.)), u = normalize(cross(d, abs(d.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), v = cross(d, u); float g = UV.y * 6.28318; NORMAL = u * cos(g) + v * sin(g); VERTEX = mix(pa, pb, UV.x) + NORMAL * r * mix(ka, kb, UV.x); deep = mix(a.w, b.w, UV.x); }\n\tca = COLOR.rgb * COLOR.rgb; lpos = VERTEX; wpos = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz;\n}",
  "fs": "void fragment() { if (!IN_SHADOW_PASS || fade < 0.) peek(FRAGCOORD); float k = smoothstep(-1., 1., deep); vec3 a = mix(ca.bgr * .35 + vec3(.03, .05, .09), ca, k); ALBEDO = gnaw(a); METALLIC = .55; ROUGHNESS = .34; SPECULAR = .6; float f = 1. - max(dot(NORMAL, VIEW), 0.); EMISSION = a * (.02 + .22 * f * f); }"
 },
 "starpt": {
  "cull": false,
  "unlit": true,
  "shadow": false,
  "thin": null,
  "def": {},
  "uni": "",
  "vary": [
   [
    "",
    "float",
    "id"
   ],
   [
    "flat ",
    "vec3",
    "col"
   ]
  ],
  "con": "",
  "vs": "float mh(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }\nvoid vertex() { id = mh(floor(VERTEX * 97.) + 3.); col = COLOR.rgb * COLOR.rgb; float s = COLOR.a * length(MODEL_MATRIX[0].xyz); vec4 v = MODELVIEW_MATRIX * vec4(VERTEX, 1.); v.xy += (UV * 2. - 1.) * max(s, -v.z * .0009); VPOS = v; hasPos = true; }",
  "fs": "void fragment() { peek(FRAGCOORD); float d = length(UV * 2. - 1.); if (d > 1. || id < melt) discard; float k = exp(-d * d * 5.); if (k < .75 * fract(52.9829189 * fract(dot(floor(FRAGCOORD.xy), vec2(.06711056, .00583715))))) discard; ALBEDO = mix(col, vec3(1.), smoothstep(.45, .0, d) * .8) * 2.6; }"
 },
 "skyfloor": {
  "cull": true,
  "unlit": true,
  "shadow": false,
  "thin": null,
  "def": {
   "kind": 0
  },
  "uni": "uniform int kind;\nuniform highp sampler2D eaten;",
  "vary": [],
  "con": "",
  "vs": "void vertex() { lpos = VERTEX; wpos = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz; }",
  "fs": "float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }\nvec2 h22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }\nfloat n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), f.x), f.y); }\nfloat fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n2(p); p = mat2(vec2(1.6, 1.2), vec2(-1.2, 1.6)) * p + 7.3; a *= .5; } return s; }\nfloat grain(vec2 p, float n, float den) { vec2 q = p * n, c = floor(q); float h = h12(c), r = .10 + .30 * pow(fract(h * 91.), 3.); vec2 o = c + .5 + (h22(c + 7.) - .5) * .5; return step(1. - den, h) * smoothstep(r, r * .3, length(q - o)) * (.35 + 3.2 * pow(fract(h * 37.), 6.)); }\nvec3 tint(vec2 p, float n) { return mix(vec3(1., .74, .50), vec3(.62, .78, 1.), h12(floor(p * n) + 31.)); }\nvoid fragment() {\n\tpeek(FRAGCOORD); vec2 p = lpos.xz; float gone = textureLod(eaten, p / vec2(112., 84.) + .5, 0.).r, live = 1. - gone; vec3 c = vec3(.0008, .0010, .0020);\n\tif (kind == 0) {\n\t\tvec2 q = (p - vec2(0., -3.)) * vec2(1., 1.25) / 58.; vec2 w = q + .07 * (vec2(fbm(q * 5. + 3.), fbm(q * 5. + 19.)) - .5); float r = length(w), a = atan(w.y, w.x), cl = fbm(w * 11. + 5.), ph = a * 2. - 5.4 * log(r + .13) + (cl - .5) * 1.7, arm = pow(.5 + .5 * cos(ph), 2.2), arm2 = pow(.5 + .5 * cos(ph + 2.4), 4.), dust = pow(.5 + .5 * cos(ph + .8), 7.) * smoothstep(.10, .25, r); float den = exp(-r * 2.1) * smoothstep(1.02, .75, r) * (.14 + 1.1 * arm + .45 * arm2); float core = exp(-r * r * 46.) * 1.1 + exp(-r * 7.) * .5;\n\t\tvec3 col = mix(vec3(.30, .46, 1.), vec3(1., .72, .42), exp(-r * 3.6)); vec3 g = col * (den * (.35 + .9 * cl) * (1. - .88 * dust * (.5 + cl)) * .42 + core * .42); g += vec3(1., .20, .32) * smoothstep(.64, .80, fbm(w * 21. + 40.)) * den * .55; c += g * live;\n\t\tfor (int i = 0; i < 3; i++) { float n = i == 0 ? 1.4 : i == 1 ? 3.4 : 8.; c += tint(p + float(i) * 7., n) * grain(p + float(i) * 7., n, .05 + den * (i == 2 ? .75 : .45)) * live * (i == 0 ? 1.1 : .7); }\n\t} else {\n\t\tvec2 q = p * .075; vec2 w = q + .5 * (vec2(fbm(q * 1.5 + 3.), fbm(q * 1.5 + 19.)) - .5); float f = 1. - abs(fbm(w * 1.4 + 2.) * 2. - 1.), g = 1. - abs(fbm(w * 2.7 + 12.) * 2. - 1.); float web = pow(f, 9.) + .45 * pow(g, 12.), knot = pow(f, 16.) * pow(g, 4.); c += (vec3(.13, .08, .40) * web * .24 + vec3(1., .50, .62) * knot * .42) * live; for (int i = 0; i < 2; i++) { float n = i == 0 ? 2.2 : 5.5; c += tint(p + float(i) * 7., n) * grain(p + float(i) * 7., n, .015 + web * .55) * live * .8; }\n\t}\n\tvec2 ed = abs(p) / vec2(84., 63.); float rim = smoothstep(1., .66, max(ed.x, ed.y) + .10 * (fbm(p * .09) - .5)); if (rim < .02 + .96 * h12(floor(FRAGCOORD.xy) + .5)) discard; c *= rim; ALBEDO = c;\n}"
 },
 "sky": {
  "cull": false,
  "unlit": true,
  "shadow": false,
  "thin": null,
  "def": {
   "kind0": -1,
   "kind1": 0,
   "turn": 1,
   "plain": [
    0,
    0,
    0
   ]
  },
  "uni": "uniform int kind0;\nuniform int kind1;\nuniform float turn;\nuniform vec3 plain;",
  "vary": [
   [
    "",
    "vec3",
    "dir"
   ]
  ],
  "con": "",
  "vs": "void vertex() { dir = VERTEX; }",
  "fs": "float h13(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }\nfloat n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(1, 0); return mix(mix(mix(h13(i), h13(i + e.xyy), f.x), mix(h13(i + e.yxy), h13(i + e.xxy), f.x), f.y), mix(mix(h13(i + e.yyx), h13(i + e.xyx), f.x), mix(h13(i + e.yxx), h13(i + e.xxx), f.x), f.y), f.z); }\nfloat fbm3(vec3 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n3(p); p = p * 2.03 + 7.1; a *= .5; } return s; }\nvec3 stars(vec3 d, float n, float many) { vec3 p = d * n, c = floor(p); vec3 s = vec3(0.); for (int i = 0; i < 8; i++) { vec3 q = c + vec3(float(i & 1), float((i >> 1) & 1), float(i >> 2)) + step(fract(p), vec3(.5)) * -1.; float h = h13(q); if (h < many) continue; vec3 o = q + .5 + (vec3(h13(q + 3.), h13(q + 5.), h13(q + 9.)) - .5) * .7; float l = length(normalize(o) - d) * n, m = pow(h13(q + 17.), 7.), r = .045 + .10 * m; vec3 col = mix(vec3(1., .74, .52), vec3(.66, .80, 1.), h13(q + 23.)); s += col * smoothstep(r, r * .25, l) * (.25 + 3. * m); } return s; }\nvec3 look(int kind, vec3 d, float now) {\n\tif (kind < 0) return plain;\n\tvec3 c = vec3(.0012, .0015, .0028);\n\tif (kind == 0) { \n\t\tvec3 ax = normalize(vec3(.45, .55, -.7)); float b = dot(d, ax) + .10 * (fbm3(d * 2.2) - .5), w = exp(-b * b * 22.), dust = smoothstep(.42, .66, fbm3(d * 5. + 3.)) * exp(-b * b * 130.);\n\t\tc += (vec3(.0050, .0046, .0070) * w * (.4 + 1.3 * fbm3(d * 4.)) + vec3(.0095, .0068, .0050) * exp(-b * b * 70.) * fbm3(d * 7. + 9.)) * (1. - .85 * dust); c += stars(d, 38., .86) * .55 + stars(d, 90., .80) * .30 * (.4 + w);\n\t}\n\telse if (kind == 1) { c = vec3(.0010, .0008, .0020); float w = 1. - abs(fbm3(d * 3.2) * 2. - 1.); c += vec3(.012, .008, .026) * pow(w, 7.) * 1.6; vec3 s = stars(d, 60., .84); c += s * vec3(.55, .42, .75) * .35; }\n\telse if (kind == 2) { vec3 p = d * 7., i = floor(p), f = fract(p); float a = 9., b = 9.; for (int k = 0; k < 27; k++) { vec3 o = vec3(float(k % 3) - 1., float((k / 3) % 3) - 1., float(k / 9) - 1.), q = i + o; float l = length(o + vec3(h13(q), h13(q + 5.), h13(q + 9.)) - f); if (l < a) { b = a; a = l; } else b = min(b, l); } float e = smoothstep(.10, .0, b - a); c = mix(vec3(.010, .006, .026), vec3(.004, .010, .024), fbm3(d * 2.)) + (.5 + .5 * cos(6.28 * (a * 1.3 + vec3(0., .33, .67)))) * vec3(.020, .018, .034) * (e + .25 * a); }\n\telse if (kind == 3) { \n\t\tvec3 o = vec3(.37, .21, .13) + vec3(.04, .07, .05) * now, hz = mix(vec3(.46, .56, .86), vec3(1.05, .74, .58), smoothstep(-1., -.35, d.y + d.x * .5)); float t = 4.2, l = 0.; bool hit = false; for (int i = 0; i < 48; i++) { vec3 q = abs(fract(o + d * t) - .5); q = .5 - q; float a = max(q.x, q.y), b = max(q.y, q.z), e = max(q.z, q.x); l = min(a, min(b, e)) - .020; if (l < .002 * t) { hit = true; break; } t += l; if (t > 24.) break; }\n\t\tc = hz; if (hit) { vec3 q = fract(o + d * t) - .5, a = .5 - abs(q); vec3 n = a.x < a.y ? (a.y < a.z ? (a.x > .018 ? vec3(1., 0., 0.) : vec3(0., 1., 0.)) : (a.x > .018 ? vec3(1., 0., 0.) : vec3(0., 0., 1.))) : (a.x < a.z ? vec3(0., 1., 0.) : vec3(0., 0., 1.)); float li = .55 + .45 * abs(n.y) + .15 * abs(n.x); c = mix(vec3(.22, .24, .42) * li, hz, 1. - exp(-(t - 3.4) * .15)); c = mix(hz, c, smoothstep(4.2, 6.2, t)); } c *= 1.02;\n\t}\n\telse if (kind == 4) { \n\t\tconst float P = .92; vec3 f = vec3(0., -sin(P), -cos(P)), up = vec3(0., cos(P), -sin(P)); vec2 q = vec2(d.x, dot(d, up)) / max(dot(d, f), .05); float r = log(length(q) + 1e-4), a = atan(q.y, q.x) / 6.28318; vec2 g = vec2(r * 1.55 - now * .10 + a * 2., a * 14. - r * 1.6), w = fwidth(g); w.y = min(w.y, .2); vec2 c0 = floor(g), e = min(fract(g), 1. - fract(g)); float ln = max(smoothstep(w.x * 1.6, 0., e.x - .012), smoothstep(w.y * 1.6, 0., e.y - .012)); float k = mod(c0.x + c0.y, 2.); c = mix(vec3(.010, .020, .036), vec3(.020, .040, .062), k) + vec3(.30, .19, .07) * ln * .5; c *= .45 + .55 * smoothstep(-3.4, -.6, r); }\n\treturn c;\n}\nvoid fragment() {\n\tvec3 d = normalize(dir), c = turn > 0. ? look(kind1, d, TIME) : vec3(0.); if (turn < 1.) c = mix(look(kind0, d, TIME), c, turn); ALBEDO = c;\n}"
 }
};
