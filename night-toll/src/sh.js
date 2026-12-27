// 着色器。背景是一组组灯分开算好的画面，亮度在这里合；僵尸和枪现打光；最后同一个显影
const f = (x) => { const s = String(x); return /[.e]/.test(s) ? s : s + '.'; };
export const COMMON = (B) => `
uniform sampler2D tN; uniform vec4 uS; uniform vec3 uEye; // uS：宽、高、颗粒偏移、曝光
const vec2 BT = vec2(${f(B.tx)}, ${f(B.ty)}); const vec3 BF = vec3(0., ${f(Math.sin(B.pitch * Math.PI / 180))}, ${f(-Math.cos(B.pitch * Math.PI / 180))}); const vec3 BU = vec3(0., ${f(Math.cos(B.pitch * Math.PI / 180))}, ${f(Math.sin(B.pitch * Math.PI / 180))});
vec2 bake(vec3 r) { float z = max(dot(r, BF), .02); return vec2(r.x, -dot(r, BU)) / (z * BT) * .5 + .5; }
float code(float d) { return log(max(d, .3) / .3) * .15770; }
vec3 film(vec3 c) { c = mat3(.856627153, .137318973, .111898213, .095121241, .761241991, .076799419, .048251606, .101439036, .811302368) * max(c, vec3(1e-6)); c = clamp((log2(c) + 12.47393) * .0606050, 0., 1.); vec3 a = c * c, b = a * a; c = 15.5 * b * a - 40.14 * b * c + 31.96 * b - 6.868 * a * c + .4298 * a + .1191 * c - .00232;
  c = pow(clamp(c, 0., 1.), vec3(3.19)); c = mat3(1.1974411, -0.1964746, -0.1465574, -0.1442615, 1.3540951, -0.1082841, -0.0531796, -0.1576205, 1.2548415) * c; float l = dot(c, vec3(.2126, .7152, .0722)); return pow(max(mix(vec3(l), c, 1.10), 0.), vec3(.4545)); }
vec3 show(vec3 c) { vec2 q = gl_FragCoord.xy / uS.xy - .5; c = film(c * uS.w) * (1. - smoothstep(.12, .62, dot(q, q)) * .55); float l = dot(c, vec3(.3, .55, .15)); return c + (texture2D(tN, gl_FragCoord.xy / 256. + uS.z).b - .5) * mix(.045, .016, smoothstep(0., .6, l)); }
`;
export const BG_V = `attribute vec2 aP; varying vec3 vR; uniform vec3 uF, uR, uU; void main() { vR = uF + uR * aP.x + uU * aP.y; gl_Position = vec4(aP, .9999, 1.); }`;
/// 背景。ENV：存一张小的给反光用
export const BG_F = (C, M, env) => C + `varying vec3 vR; uniform sampler2D tMain, tHead, tDesk, tFlick, tPack, tFlash, tAux; uniform vec4 La, Lb; uniform vec3 uSky; uniform vec2 uFog; uniform float uTime;
vec3 q3(vec3 c) { return c * c * c; }
void main() { vec2 u = ${env ? 'vR.xy * .5 + .5; u.y = 1. - u.y' : 'bake(vR)'}; vec3 c = vec3(0.);
  if (La.x > .001) c += q3(texture2D(tMain, u).rgb) * (La.x * ${f(M.main)}); if (La.y > .001) c += q3(texture2D(tHead, u).rgb) * (La.y * ${f(M.head)}); if (La.z > .001) c += q3(texture2D(tDesk, u).rgb) * (La.z * ${f(M.desk)}); if (La.w > .001) c += q3(texture2D(tFlick, u).rgb) * (La.w * ${f(M.flick)});
  vec3 k = q3(texture2D(tPack, u).rgb); c += k.r * Lb.x * ${f(M.hazard)} * vec3(1., .36, .035) + k.g * ${f(M.sky)} * uSky; if (Lb.z > .001) c += k.b * Lb.z * ${f(M.flare)} * vec3(1., .13, .055); if (Lb.w > .001) c += q3(texture2D(tFlash, u).rgb) * (Lb.w * ${f(M.flash)});
  ${env ? 'gl_FragColor = vec4(sqrt(min(c * .25, 1.)), 1.);' : `float s = texture2D(tAux, u).b, n = texture2D(tN, u * vec2(.9, 1.5) + vec2(-uTime * .0040, uTime * .0011)).r * .62 + texture2D(tN, u * vec2(2.1, 3.4) + vec2(-uTime * .0085, .3 - uTime * .0014)).r * .38; c *= 1. + s * uFog.x * (n - .5) * .75; float l = dot(c, vec3(.3, .55, .15)); c = mix(c, vec3(l) * vec3(1.02, 1., .94) * .55 + c * .55, uFog.y * s); gl_FragColor = vec4(show(c), 1.);`} }`;
const SKIN = (n) => `attribute vec3 aP; attribute vec2 aK, aT; attribute vec4 aJ, aW; uniform vec4 B[${n * 3}]; uniform mat4 uVP;
void bone(out vec4 a, out vec4 b, out vec4 c) { a = vec4(0.); b = a; c = a; for (int i = 0; i < 4; i++) { float w = i == 0 ? aW.x : i == 1 ? aW.y : i == 2 ? aW.z : aW.w; int j = int((i == 0 ? aJ.x : i == 1 ? aJ.y : i == 2 ? aJ.z : aJ.w) + .5) * 3; a += B[j] * w; b += B[j + 1] * w; c += B[j + 2] * w; } }`;
export const Z_V = `${SKIN(26)} uniform vec4 uFa, uFb, uFc; uniform float uFy; uniform vec3 uEye; varying vec4 vT; varying vec3 vW, vA, vB, vC, vP; varying vec4 vF;
void main() { vec4 a, b, c, p = vec4(aP * 2., 1.); bone(a, b, c); vec3 w = vec3(dot(a, p), dot(b, p), dot(c, p)); vA = a.xyz; vB = b.xyz; vC = c.xyz; vP = p.xyz; vT = vec4(aT, aK.x / 255., aK.y);
#ifdef MIRROR
  w.y = 2. * uFy - w.y;
#endif
  vW = w; float h = clamp((w.y - .25) / .75, 0., 2.); vF = h < 1. ? mix(uFa, uFb, h) : mix(uFb, uFc, h - 1.); gl_Position = uVP * vec4(w, 1.); }`;
export const G_V = `${SKIN(8)} varying vec4 vT; varying vec3 vW, vA, vB, vC, vP;
void main() { vec4 a, b, c, p = vec4(aP * 2., 1.); bone(a, b, c); vW = vec3(dot(a, p), dot(b, p), dot(c, p)); vA = a.xyz; vB = b.xyz; vC = c.xyz; vP = p.xyz; vT = vec4(aT, aK.x / 255., aK.y); gl_Position = uVP * vec4(vW, 1.); }`;
const LIT = `varying vec4 vT; varying vec3 vW, vA, vB, vC, vP; uniform sampler2D tC, tD, tE; uniform vec4 D[4]; uniform vec3 E[4]; uniform vec3 uUp, uDn, uWarm, uFl, uFlp, uRed, uRedp;
vec3 env(vec3 d, float b) { vec2 u = clamp(bake(d), .02, .98); u.y = 1. - u.y; vec3 c = texture2D(tE, u, b).rgb; return c * c * 4.; }
vec3 around(vec3 d, float b, float cap) { float f = smoothstep(.05, .45, -d.z); return min(env(d, b), vec3(cap)) * f * (d.y > 0. ? 1. : .6) + uWarm * vec3(.15, .085, .04) * (1. - f) * (.35 + .65 * smoothstep(.2, -.6, d.y)) + uUp * smoothstep(.3, .9, d.y); }
float spec(vec3 n, vec3 l, vec3 v, float r) { vec3 h = normalize(l + v); float nh = max(dot(n, h), 0.), a = r * r, a2 = max(a * a, 1e-4), d = nh * nh * (a2 - 1.) + 1.; return a2 / (d * d) * .25 / max(.12, r * .6 + .3); }`;
/// 僵尸。NEAR：近处才算弹孔和湿反光
export const Z_F = (C) => C + LIT + `varying vec4 vF; uniform sampler2D tAux; uniform vec4 H[4]; uniform float uMir, uDrift, uBurn, uChar;
void main() { vec3 r = vW - uEye; float dd = length(r); vec2 bu = bake(r); vec3 ax = texture2D(tAux, bu).rgb; if (code(dd) > ax.r + .004) discard;
  vec4 t = texture2D(tC, vT.xy); float k = vT.w, hair = step(3.5, k) * step(k, 5.5), skin = step(k, .5), ro = clamp((t.a - .25) * 1.3333, .1, 1.); if (hair > .5) { if (t.a < .36) discard; ro = .55; } vec3 c = t.rgb * t.rgb * (.3 + .7 * t.rgb) * .625; c = mix(c, mix(vec3(dot(c, vec3(.33))), c, .82) * vec3(1.36, 1.40, 1.30), skin); float ch = uChar * smoothstep(-.15, .35, uChar - texture2D(tN, vP.xy * 1.3 + .3).r * .75); c = mix(c, vec3(.012, .010, .009), ch * .94);
  vec3 m = texture2D(tD, vT.xy).xyz * 2. - 1., n = normalize(vec3(dot(vA, m), dot(vB, m), dot(vC, m))), v = -r / dd;
#ifdef MIRROR
  n.y = -n.y;
#endif
  if (!gl_FrontFacing && dot(n, v) < 0.) { n = -n; c *= .5; } float nv = max(dot(n, v), .001), wet = smoothstep(.45, .2, ro), ao = vT.z;
#ifdef NEAR
  float ho = 0., bl = 0.; for (int i = 0; i < 4; i++) { vec3 q = vP - H[i].xyz; float w = H[i].w, d = length(q); if (w > 0. && d < w * 4.) { float a = texture2D(tN, q.xy * 5. + float(i) * .3).r; ho = max(ho, smoothstep(w * .32, w * .15, d + .012 * (a - .5))); bl = max(bl, smoothstep(w * (1. + 2.4 * a * a), w * .4, d)); bl = max(bl, step(q.y, 0.) * smoothstep(.018, .004, abs(q.x + .016 * (a - .5))) * step(abs(q.z), .09)); } }
  c = mix(c, vec3(.075, .005, .0035), bl * .93); ro = mix(ro, .2, bl * .8); wet = max(wet, bl); c = mix(c, vec3(.008, .001, .001), ho);
#endif
  vec3 o = c * mix(uDn, uUp, n.y * .5 + .5) * (.4 + .6 * ao), sp = vec3(0.), wr = skin > .5 ? vec3(.42, .16, .10) : vec3(.05);
  for (int i = 0; i < 4; i++) { vec3 l = D[i].xyz; float nl = dot(n, l); vec3 q = max(vec3(0.), (nl + wr) / (1. + wr)); o += E[i] * c * (q * mix(1., ao, .5) + pow(max(-dot(l, v), 0.), 4.) * (1. - nv) * (1. - nv) * mix(1.1, .5, skin));
#ifdef NEAR
    sp += E[i] * max(nl, 0.) * spec(n, l, v, ro) * (.045 + .05 * wet);
#endif
  }
  vec3 l = vec3(.12, 1.30, -.30) - vW; float q = dot(l, l); l /= sqrt(q); float g = clamp(1. - q * .11, 0., 1.); o += uWarm * vec3(1., .66, .38) * .46 * g * g / (q * .6 + .14) * c * max(dot(n, l) * .75 + .25, 0.) * ao;
  l = uFlp - vW; q = dot(l, l); l /= sqrt(q); vec3 e = uFl / (q + .55); o += e * c * max(dot(n, l) * .9 + .1, 0.); sp += e * max(dot(n, l), 0.) * spec(n, l, v, ro) * .06; l = uRedp - vW; q = dot(l, l); l /= sqrt(q); e = uRed / (q + .6); o += e * c * (max(dot(n, l), 0.) + pow(max(-dot(l, v), 0.), 3.) * (1. - nv) * .8);
#ifdef NEAR
  sp += around(reflect(-v, n), 3.5 * ro + 1., 1.5) * (.04 + .5 * pow(1. - nv, 5.)) * (.12 + wet) * ao;
#endif
  o += sp * ao; o += uBurn * vec3(1.5, .26, .035) * (.045 + 5. * ch * pow(texture2D(tN, vP.xy * 1.7).g, 3.) * smoothstep(.50, .72, texture2D(tN, vP.yx * 2.9 + vec2(0., uS.z * .10)).r)) * (.4 + .6 * nv);
  vec3 col = show(o * vF.a + vF.rgb * uDrift);
#ifdef MIRROR
  gl_FragColor = vec4(col, clamp(ax.g * uMir * smoothstep(1.9, .1, uMir > 0. ? -vW.y : 0.), 0., 1.));
#else
  gl_FragColor = vec4(col, 1.);
#endif
}`;
/// 枪和手
export const G_F = (C) => C + LIT + `vec3 booth(vec3 d, float b, float cap) { float f = smoothstep(-.10, .35, -d.z); return min(env(d, b), vec3(cap)) * f * 1.5 + uWarm * vec3(1.05, .62, .30) * (.10 + .75 * smoothstep(.15, -.75, d.y)) * (1. - .7 * f) + uUp * (5. + 26. * smoothstep(.45, .95, d.y)); }
void main() { vec3 v = normalize(uEye - vW), m = texture2D(tD, vT.xy).xyz * 2. - 1., n = normalize(vec3(dot(vA, m), dot(vB, m), dot(vC, m))); vec4 t = texture2D(tC, vT.xy); float hand = step(vT.w, 8.5), a = t.a * 2. - 1., me = step(.5, a) * (1. - hand), ro = clamp(me > .5 ? (a - .54) * 2.17 : a * 2.17, .14, 1.); vec3 c = t.rgb * t.rgb * (.3 + .7 * t.rgb) * mix(1., .625, hand); float nv = max(dot(n, v), .001);
  vec3 o = mix(uDn, uUp, n.y * .5 + .5), sp = vec3(0.), wr = hand * vec3(.34, .13, .08); for (int i = 0; i < 4; i++) { vec3 l = D[i].xyz; float nl = dot(n, l); o += E[i] * max(vec3(0.), (nl + wr) / (1. + wr)); sp += E[i] * max(nl, 0.) * spec(n, l, v, ro); }
  vec3 l = uFlp - vW; float q = dot(l, l); l /= sqrt(q); vec3 e = uFl / (q + .55) * .8; o += e * (max(dot(n, l), 0.) * .8 + .06); sp += e * max(dot(n, l), 0.) * spec(n, l, v, ro) * .5; vec3 f0 = mix(vec3(.04), c * 1.3, me), fr = f0 + (max(vec3(1. - ro), f0) - f0) * pow(1. - nv, 5.);
  gl_FragColor = vec4(show(o * c * (1. - me * .85) + sp * f0 + booth(reflect(-v, n), 5. * ro, mix(.35, 2.5, me)) * fr * mix(.5, 1.25, me)), 1.); }`;
/// 影子：把人沿着光压扁在地上
export const S_V = `${SKIN(26)} uniform vec3 uL; uniform float uFy; varying vec4 vW; void main() { vec4 a, b, c, p = vec4(aP * 2., 1.); bone(a, b, c); vec3 w = vec3(dot(a, p), dot(b, p), dot(c, p)); float h = max(w.y - uFy, 0.); w -= uL * (h / uL.y); w.y = uFy + .006; vW = vec4(w, h); gl_Position = uVP * vec4(w, 1.); }`;
export const S_F = (C) => C + `varying vec4 vW; uniform sampler2D tAux; uniform float uK; void main() { vec3 r = vW.xyz - uEye; float d = length(r); if (code(d) > texture2D(tAux, bake(r)).r + .004 || vW.z > -.55) discard; gl_FragColor = vec4(vec3(1. - uK * (1. - smoothstep(.1, 1.75, vW.w) * .72)), 1.); }`;
/// 地上的东西（血、弹孔、脚下的暗影），一批画完
export const M_V = `attribute vec3 aP; attribute vec4 aQ; attribute float aA; uniform mat4 uVP; varying vec4 vQ; varying float vA; varying vec3 vW; void main() { vQ = aQ; vA = aA; vW = aP; gl_Position = uVP * vec4(aP, 1.); }`;
export const M_F = (C) => C + `varying vec4 vQ; varying float vA; varying vec3 vW; uniform sampler2D tAux; void main() { vec3 w = vW - uEye; if (code(length(w)) > texture2D(tAux, bake(w)).r + .012) discard; vec2 p = vQ.xy; float r = length(p), s = vQ.z, k = vQ.w; vec2 d = p / max(r, .001); vec3 c; float e = texture2D(tN, d * .13 + s).r, g = texture2D(tN, p * .16 + s * 3.).g;
  if (k < .5) c = vec3(1. - vA * smoothstep(1., .1, r)); else if (k < 1.5) { float a = smoothstep(.02, .20, (.18 + e * .85) * vA - r) * smoothstep(1., .9, r); c = mix(vec3(1.), mix(vec3(.60, .10, .07), vec3(.30, .018, .013), smoothstep(.2, 1., a)), a); } else if (k < 2.5) { float a = max(smoothstep(.22 + .75 * e * e, .04, r), smoothstep(.62, .72, g) * smoothstep(1., .25, r)); c = mix(vec3(1.), mix(vec3(.62, .10, .07), vec3(.32, .02, .015), a), a * vA); } else c = vec3(mix(1., .06, smoothstep(.40, .20, r + .10 * g)) * mix(1., .62, smoothstep(.95, .3, r)));
  gl_FragColor = vec4(c, 1.); }`;
/// 烟、血雾、火、弹壳、碎屑：都是朝着人的小片
export const P_V = `attribute vec3 aP; attribute vec4 aQ; attribute vec4 aC; uniform mat4 uVP; varying vec4 vQ, vC; varying vec3 vW; void main() { vQ = aQ; vC = aC; vW = aP; gl_Position = uVP * vec4(aP, 1.); }`;
export const P_F = (C) => C + `varying vec4 vQ, vC; varying vec3 vW; uniform sampler2D tAux; uniform float uOcc; void main() { vec3 w = vW - uEye; if (uOcc > .5 && code(length(w)) > texture2D(tAux, bake(w)).r + .010) discard; vec2 p = vQ.xy; float r = length(p), s = vQ.z, k = vQ.w; float n = texture2D(tN, p * .11 + s).r, g = texture2D(tN, p * .23 + s * 2.).g;
  if (k < .5) { float a = smoothstep(1., .1, r + (n - .5) * 1.9) * smoothstep(1. - vC.a, 1.5 - vC.a, g + .45) * vC.a; gl_FragColor = vec4(film(vC.rgb * uS.w) * a, a); } else if (k < 1.5) { float a = smoothstep(1., .7, r) * vC.a; gl_FragColor = vec4(film(vC.rgb * uS.w) * a, a); }
  else if (k < 2.5) { vec2 d = p / max(r, .001); float q = pow(texture2D(tN, d * .16 + s).g, 1.7), c = smoothstep(.22 + .9 * q, 0., r + .12 * n); vec3 o = mix(vec3(1., .34, .07), vec3(1., .86, .62), c * c) * c * c * 30. * vC.a + vC.rgb * exp(-r * 5.) * smoothstep(1., .6, r) * .7 * vC.a; gl_FragColor = vec4(film(o), 0.); }
  else if (k > 4.5) { float h = p.y * .5 + .5, a = texture2D(tN, vec2(p.x * .20 + s, p.y * .17 - uS.z * (.52 + .2 * s))).g, b = texture2D(tN, vec2(p.x * .46 - s, p.y * .30 - uS.z * .95)).r, w_ = mix(.52, .10, h), d = abs(p.x + (a - .5) * 1.5 * h) / w_, f = smoothstep(1., .15, d) * smoothstep(0., .16, h) * smoothstep(1., .30, h + (b - .42) * 1.1); f *= smoothstep(1., .8, abs(p.x)); gl_FragColor = vec4(film(mix(vec3(1., .16, .02), vec3(1., .60, .20), f * f * (1.1 - h)) * f * f * 5. * vC.a) , 0.); }
  else if (k < 3.5) { float a = exp(-r * r * 5.) * smoothstep(1., .7, r), e = max(1. - r, 0.); gl_FragColor = vec4(film(vC.rgb * a * vC.a * uS.w) * e * sqrt(e) * 1.25, 0.); }
  else { vec2 e = p * vec2(1.04, 2.3); float a = smoothstep(1., .86, max(abs(e.x), abs(e.y))), q = sqrt(max(1. - e.y * e.y, 0.)), h = smoothstep(.70, .74, abs(p.x)); gl_FragColor = vec4(film((vC.rgb * (.22 + .78 * q) * (1. - .35 * h) + vC.rgb * pow(q, 14.) * 1.1) * uS.w) * a, a); } }`;
/// 窗框上剩的碎玻璃
export const W_V = `attribute vec3 aP, aN; uniform mat4 uVP; varying vec3 vW, vN; void main() { vW = aP; vN = aN; gl_Position = uVP * vec4(aP, 1.); }`;
export const W_F = (C) => C + `varying vec3 vW, vN; uniform vec4 La, Lb; void main() { vec3 v = normalize(uEye - vW), n = normalize(vN); if (dot(n, v) < 0.) n = -n; float f = abs(n.z), ed = 1. - smoothstep(.75, .95, f), g = texture2D(tN, vW.xy * .42 + .2).r * .65 + texture2D(tN, vW.xy * 1.4).g * .35, gl = pow(smoothstep(.50, .78, g), 2.), fr = .04 + .96 * pow(1. - max(dot(n, v), 0.), 5.), fi = texture2D(tN, vW.xy * vec2(.55, .15)).r * texture2D(tN, vW.xy * 2.2).g; vec3 c = vec3(.30, .42, .37) * (La.x * .8 + La.y * .3) * ed * .16 * gl + vec3(.030, .020, .011) * La.z * (fr + fi * .35) * (1. - ed) + vec3(1., .6, .3) * Lb.w * (ed * gl * .4 + (1. - ed) * fi * .05) + vec3(1., .12, .05) * Lb.z * ed * gl * .12; float a = mix(.10, .42, ed); gl_FragColor = vec4(film(c * uS.w), a); }`;
/// 窗楣上的红字牌
export const L_F = (C) => C + `varying vec4 vQ, vC; varying vec3 vW; uniform sampler2D tT; uniform float uOn; void main() { vec2 u = vQ.xy * .5 + .5; u.y = 1. - u.y; vec2 g = u * vec2(112., 16.), q = fract(g) - .5; float on = texture2D(tT, (floor(g) + .5) / vec2(128., 16.)).r, d = smoothstep(.50, .28, length(q)); vec3 c = vec3(1., .085, .03) * (on * d * 2.6 + on * .25 + .006 * d) * uOn; gl_FragColor = vec4(film(c), 0.); }`;
export const Q_V = `attribute vec2 aP; varying vec2 vU; void main() { vU = aP * .5 + .5; gl_Position = vec4(aP, 0., 1.); }`, Q_F = `varying vec2 vU; uniform sampler2D tC; void main() { vec3 c = texture2D(tC, vec2(vU.x, vU.y)).rgb; gl_FragColor = vec4(vec3(max(c.r, max(c.g, c.b))), 1.); }`;
