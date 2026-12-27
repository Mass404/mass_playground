// 屋子外面的世界：读 Godot 版导出的模型（data/lvNN.bin），一批一批画出来。坐标都换成身体单位：身体半径 1，脚下 y = 0
import { MATS } from './mats.js';
export const M = .143; // S = 1 时，1 个身体单位合多少米
const G = 20, TAU = Math.PI * 2;

// ———— 读文件
async function inflate(buf) { if (self.DecompressionStream) try { return new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); } catch {} return inflateRaw(new Uint8Array(buf)); }
// 老一点的浏览器没有现成的解压，自己来
function inflateRaw(s) {
  let o = new Uint8Array(s.length * 9), n = 0, p = 0, bit = 0, cnt = 0; const need = (k) => { if (n + k > o.length) { const t = new Uint8Array(Math.max(o.length * 2, n + k)); t.set(o); o = t; } }, bits = (k) => { while (cnt < k) { bit |= s[p++] << cnt; cnt += 8; } const v = bit & (1 << k) - 1; bit >>>= k; cnt -= k; return v; };
  const tree = (l) => { const c = new Uint16Array(16), f = new Uint16Array(16), sy = new Uint16Array(l.length); for (const x of l) c[x]++; c[0] = 0; for (let i = 1; i < 16; i++) f[i] = f[i - 1] + c[i - 1]; l.forEach((x, i) => { if (x) sy[f[x]++] = i; }); return { c, sy }; }, sym = (t) => { let code = 0, first = 0, idx = 0; for (let i = 1; i < 16; i++) { code |= bits(1); const c = t.c[i]; if (code - c < first) return t.sy[idx + code - first]; idx += c; first = first + c << 1; code <<= 1; } throw new Error('inflate'); };
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0], DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DE = DB.map((_, i) => i < 4 ? 0 : (i >> 1) - 1);
  let fl, fd; for (let last = 0; !last;) { last = bits(1); const ty = bits(2); if (!ty) { bit = cnt = 0; const k = s[p] | s[p + 1] << 8; p += 4; need(k); o.set(s.subarray(p, p + k), n); n += k; p += k; continue; } let L, D; if (ty === 1) { if (!fl) { const a = new Uint8Array(288).fill(8); a.fill(9, 144, 256); a.fill(7, 256, 280); fl = tree(a); fd = tree(new Uint8Array(30).fill(5)); } L = fl; D = fd; } else { const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, c = new Uint8Array(19); for (let i = 0; i < nc; i++) c[[16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15][i]] = bits(3); const t = tree(c), l = new Uint8Array(nl + nd); for (let i = 0; i < l.length;) { const x = sym(t); if (x < 16) l[i++] = x; else { const v = x === 16 ? l[i - 1] : 0; for (let k = x === 16 ? 3 + bits(2) : x === 17 ? 3 + bits(3) : 11 + bits(7); k--;) l[i++] = v; } } L = tree(l.subarray(0, nl)); D = tree(l.subarray(nl)); }
    for (;;) { const x = sym(L); if (x < 256) { need(1); o[n++] = x; } else if (x === 256) break; else { const k = LB[x - 257] + bits(LE[x - 257]), y = sym(D), d = DB[y] + bits(DE[y]); need(k); for (let i = 0; i < k; i++, n++) o[n] = o[n - d]; } } } return o.subarray(0, n);
}
const qrot = (q, v) => { const [x, y, z, w] = q, a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]; };
export { qrot };
const place = (a) => ({ p: a.slice(0, 3), q: a.slice(3, 7), s: a[7] ?? 1 });
/// 边界：中心、半径、外接方块
export function bound(t, m) { const c = qrot(t.q, m.C), h = m.H.map((v) => v * t.s), X = qrot(t.q, [1, 0, 0]), Y = qrot(t.q, [0, 1, 0]), Z = qrot(t.q, [0, 0, 1]); t.c = c.map((v, i) => v * t.s + t.p[i]); t.r = m.R * t.s; t.h = [0, 1, 2].map((i) => Math.abs(X[i]) * h[0] + Math.abs(Y[i]) * h[1] + Math.abs(Z[i]) * h[2]); return t; }

export class World {
  constructor(ctx, weak) { Object.assign(this, ctx); this.weak = weak; this.levels = []; this.progs = {}; this.inst = new Float32Array(12 * 2048); this.n = 0; const gl = this.gl; this.ibuf = gl.createBuffer(); this.icap = 0; this.balls = {}; this.jobs = []; this.eaten = null; this.sm = this.shadowMap(weak ? 1024 : 2048); this.imp = null; }
  url(n) { return new URL(`../data/lv${String(n).padStart(2, '0')}.bin`, import.meta.url).href; }
  /// 下载并在空闲里拆开。返回的层慢慢变成 ready
  load(n) { if (this.levels[n]) return this.levels[n]; if (performance.now() < (this.late?.[n] || 0)) return null; const lv = this.levels[n] = { n, ready: false }; lv.wait = fetch(this.url(n)).then((r) => { if (!r.ok) throw new Error('lv' + n); return r.arrayBuffer(); }).then(inflate).then((raw) => { this.jobs.push(this.unpack(lv, raw)); }).catch((e) => { console.warn(e); this.levels[n] = null; (this.late ||= {})[n] = performance.now() + 2900; setTimeout(() => this.load(n), 3000); }); return lv; }
  free(n) { const lv = this.levels[n], gl = this.gl; if (!lv?.ready) return; gl.deleteBuffer(lv.vb); gl.deleteBuffer(lv.ib); for (const m of lv.mesh) { gl.deleteVertexArray(m.vao); if (m.own) { gl.deleteBuffer(m.vb); gl.deleteBuffer(m.ib); } } this.levels[n] = null; }
  /// 每帧给它几毫秒
  work(ms) { const t = performance.now(); while (this.jobs.length && performance.now() - t < ms) { this.gl.bindVertexArray(null); if (this.jobs[0].next().done) this.jobs.shift(); } }
  *unpack(lv, raw) {
    const gl = this.gl, dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength), jl = dv.getInt32(0, true); Object.assign(lv, JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + jl)))); yield; let p = 4 + jl; const N = dv.getInt32(p, true); p += 4;
    const V = new ArrayBuffer(N * G), i16 = new Int16Array(V), u8 = new Uint8Array(V), hop = this.weak ? 2e4 : 6e4; const two = function* (o) { let v = 0; for (let i = 0; i < N; i++) { const z = raw[p + i] | raw[p + N + i] << 8; v += z >>> 1 ^ -(z & 1); i16[i * 10 + o] = v; if (i % hop === hop - 1) yield; } p += 2 * N; }, one = function* (o) { let v = 0; for (let i = 0; i < N; i++) { v += raw[p + i]; u8[i * G + o] = v; if (i % hop === hop - 1) yield; } p += N; };
    yield* two(0); yield* two(1); yield* two(2); for (const o of [6, 8, 9, 10, 7, 12, 13, 14, 15]) yield* one(o); yield* two(8); yield* two(9);
    lv.mesh = lv.mesh.map(([v0, n, C, H, subs, ex]) => ({ v0, n, C, H, R: Math.hypot(...H), subs: subs.map(([g, m, a, b]) => ({ g, m, n: a, f: b })), ex })); let size = 0; for (const m of lv.mesh) { m.big = m.n > 65535; for (const s of m.subs) for (const k of ['n', 'f']) { s[k + 'o'] = size; size += (s[k] *= 3) * (m.big ? 4 : 2); size = size + 3 & ~3; } }
    const I = new ArrayBuffer(size), a16 = new Uint16Array(I), a32 = new Uint32Array(I); let done = 0; for (const m of lv.mesh) for (const s of m.subs) for (const k of ['n', 'f']) { const A = m.big ? a32 : a16, o = s[k + 'o'] / (m.big ? 4 : 2); let top = 0; for (let i = 0; i < s[k]; i++) { let d = 0, sh = 0, b; do { b = raw[p++]; d |= (b & 127) << sh; sh += 7; } while (b & 128); let v; if (d & 1) { v = top + (d >> 1); top = v + 1; } else v = top - 1 - (d >> 1); A[o + i] = v; if (++done % hop === 0) yield; } }
    const up = function* (T, A) { const b = gl.createBuffer(); gl.bindBuffer(T, b); gl.bufferData(T, Math.max(4, A.byteLength), gl.STATIC_DRAW); for (let i = 0; i < A.byteLength; i += 1 << 19) { gl.bindBuffer(T, b); gl.bufferSubData(T, i, new Uint8Array(A, i, Math.min(1 << 19, A.byteLength - i))); yield; } return b; }; if (N) { lv.vb = yield* up(gl.ARRAY_BUFFER, V); lv.ib = yield* up(gl.ELEMENT_ARRAY_BUFFER, I); }
    for (const m of lv.mesh) { if (m.ex?.orb) { m.C = [0, 0, 0]; m.H = [m.ex.orb, m.ex.orb, m.ex.orb]; m.R = m.ex.orb * (lv.mats[m.subs[0].m]?.heat > 1 ? 1.05 : 1.02); } if (m.ex?.poly) { m.R = m.ex.R * 1.1; m.C = [0, 0, 0]; m.H = [m.R, m.R, m.R]; } }
    const B = (e, i) => { const m = lv.mesh[e[0]], t = bound(place(e[1]), m); return Object.assign(t, { m, i }); };
    lv.mesh.forEach((m, i) => { m.k = i; }); lv.things = lv.things.map((e, i) => { const t = B([e[1], e[2]], i), [ed, vol, mv, dur, fl] = e[3]; return Object.assign(t, { name: e[0], mi: e[1], ed, vol, mv, dur, flat: fl & 1, turn: fl & 2, noSh: fl & 4, fade: 0, gone: false, home: { p: [...t.p], q: [...t.q] }, size: 2 * Math.max(t.h[0], t.h[2]), so: e[4], spin: e[5] }); });
    lv.bare = lv.bare.map(B); lv.rim = lv.rim.map((e, i) => Object.assign(B(e, i), { noSh: !e[2] })); lv.goalT = lv.things[lv.goal]; lv.reset = () => { lv.solids = []; for (const t of lv.things) { t.p = [...t.home.p]; t.q = [...t.home.q]; t.gone = false; t.fade = 0; t.melt = 0; bound(t, t.m); for (const s of t.so) lv.solids.push(t.s0 = { c0: s.slice(0, 3), c: s.slice(0, 3), h: s.slice(3, 6), yaw0: s[6], yaw: s[6], round: s[7], t }); } }; lv.reset(); for (const m of lv.mesh) for (const s of m.subs) s.v = s.g === 'town' ? undefined : s.g === 'leaf' ? undefined : lv.mats[s.m]?.kind ?? MATS[s.g].def?.kind; lv.keys = [...new Set(lv.mesh.flatMap((m) => m.subs.flatMap((s) => [0, 1].map((c) => this.key(s.g, c, s.v)))))]; lv.ready = true;
  }

  // ———— 着色器：转好的花纹 + 同一套光照。CUT 0 平常的；CUT 1 会淡掉、化掉的，也用来画肚子里的小图
  source(g, cut, kind) {
    const A0 = MATS[g === 'leaf' ? 'foliage' : g], A = kind === undefined || g === 'town' ? A0 : { ...A0, uni: A0.uni.replace('uniform int kind;', `const int kind=${kind};`) }, town = g === 'town', Pn = MATS.pane, vary = [['', 'vec3', 'lpos'], ['', 'vec3', 'wpos'], ...A.vary].filter((v, i, l) => l.findIndex((e) => e[2] === v[2]) === i), V = (d) => vary.map(([f, t, k]) => `${f}${d} ${t} ${k};`).join('\n');
    const H = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
#define PI 3.14159265359
#define TAU 6.28318530718
#define CUT ${cut}
uniform mat4 VIEW_MATRIX,INV_VIEW_MATRIX; uniform vec3 CAMERA_POSITION_WORLD,sun_to; uniform vec2 VIEWPORT_SIZE; uniform float TIME,uP11,uNear; uniform int uMode;
const bool IN_SHADOW_PASS=false; mat4 MODEL_MATRIX; vec3 NORMAL; vec4 COLOR; vec2 UV;
mat4 W_model(vec4 a,vec4 q){ vec3 b=q.xyz*2.; float x=q.x*b.x,y=q.y*b.y,z=q.z*b.z,xy=q.x*b.y,xz=q.x*b.z,yz=q.y*b.z,wx=q.w*b.x,wy=q.w*b.y,wz=q.w*b.z; return mat4(vec4(1.-y-z,xy+wz,xz-wy,0.)*a.w,vec4(xy-wz,1.-x-z,yz+wx,0.)*a.w,vec4(xz+wy,yz-wx,1.-x-y,0.)*a.w,vec4(a.xyz,1.)); }
${A.uni.replace(town ? /uniform int kind;/ : /$^/, '')}
${town ? 'int kind,pk;' : ''}
`;
    const vs = H + `layout(location=0) in vec3 aP; layout(location=1) in vec2 aK; layout(location=2) in vec3 aN; layout(location=3) in vec4 aC; layout(location=4) in vec2 aU; layout(location=5) in vec4 iA; layout(location=6) in vec4 iQ; layout(location=7) in vec4 iF; layout(location=8) in vec4 CUSTOM0; layout(location=9) in vec4 CUSTOM1;
uniform vec3 uMC,uMH; uniform float uOrb; uniform vec4 uPr; uniform vec2 UV2; uniform vec4 uRm3; vec3 VERTEX; vec4 VPOS; bool hasPos=false; mat4 MODELVIEW_MATRIX; const mat4 PROJECTION_MATRIX=mat4(1.);
${V('out')}
flat out vec4 vA,vQ,vF; flat out int vK; out vec3 vN; out float vO; out vec4 vCol; out vec2 vUV;
${A.con}
${A.vs}
void main(){ VERTEX=uMC+uMH*aP; NORMAL=uOrb>0.?normalize(VERTEX):aN; COLOR=uOrb>0.?vec4(1.,1.,1.,uOrb*.1):aC; UV=aU; vA=iA; vQ=iQ; vF=iF; vK=int(aK.y+.5); vO=aK.x/255.; MODEL_MATRIX=W_model(iA,iQ); MODELVIEW_MATRIX=VIEW_MATRIX*MODEL_MATRIX; ${/\blpos\b/.test(A.vs) ? '' : 'lpos=VERTEX;'}
  vertex(); vec3 w=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz; vec4 v=hasPos?VPOS:VIEW_MATRIX*vec4(w,1.); wpos=w; vN=(MODEL_MATRIX*vec4(NORMAL,0.)).xyz; vCol=COLOR; vUV=UV;
  gl_Position=uMode>1?vec4(v.xy*uPr.xy,-v.z*.5*uPr.x,1.):vec4(v.x*uPr.x+uPr.z*-v.z,v.y*uPr.y+uPr.w*-v.z,-v.z-2.*uNear,-v.z); }`;
    const low = (s) => s.replace(/\bfloat fade\b/, 'float fade');
    const fs = H + `${V('in')}
flat in vec4 vA,vQ,vF; flat in int vK; in vec3 vN; in float vO; in vec4 vCol; in vec2 vUV; out vec4 o0;
uniform sampler2D uEnv,uSoft,uAmbT,uFloor,uCau; uniform sampler2DShadow uShM; uniform vec3 uSunC,uC,uSX,uSY,uAmbC; uniform vec4 uSO; uniform vec2 uO; uniform float uFlo,uEx,uShT,uSz; uniform vec4 uRm3; uniform float uAp2,uRmH,uCk; uniform vec2 uDi;
#define FRAGCOORD (gl_FragCoord+vec4(uDi,0.,0.)) // 半透明的点阵每帧错开，累积几帧就平了
#define fade vF.x
#define melt vF.y
#define melt_s vF.z
#define FRONT_FACING gl_FrontFacing
vec3 ALBEDO,VIEW,EMISSION=vec3(0),BACKLIGHT,LIGHT_VERTEX; float ROUGHNESS=1.,SPECULAR=.5,METALLIC=0.,AO=1.,AO_LIGHT_AFFECT=0.;
${A.con}
${A.fs.includes('thin_col') ? 'const vec3 thin_col=vec3(' + A.thin.map((v) => v.toFixed(3)) + ');' : ''}
#if CUT
float W_mh(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float W_mn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 e=vec2(1,0); return mix(mix(mix(W_mh(i),W_mh(i+e.xyy),f.x),mix(W_mh(i+e.yxy),W_mh(i+e.xxy),f.x),f.y),mix(mix(W_mh(i+e.yyx),W_mh(i+e.xyx),f.x),mix(W_mh(i+e.yxx),W_mh(i+e.xxx),f.x),f.y),f.z); }
vec3 gnaw_at(vec3 a,vec3 at){ if(melt<=0.) return a; vec3 q=at*melt_s; float m=W_mn(q*3.1+7.)*.6+W_mn(q*7.3)*.3+W_mn(q*17.)*.1,k=m-(melt*1.05-.12)*.9-.02; if(k<0.) discard; return mix(a*vec3(.55,.85,.35),a,clamp(k*9.,.15,1.)); }
void peek(vec4 frag){ if(fade!=0.&&fract(52.9829189*fract(dot(floor(frag.xy),vec2(.06711056,.00583715))))<abs(fade)) discard; }
#else
vec3 gnaw_at(vec3 a,vec3 at){ return a; }
void peek(vec4 frag){}
#endif
vec3 gnaw(vec3 a){ return gnaw_at(a,lpos); }
vec3 near_slime(vec3 p,vec3 n){ return vec3(1.); }
${World.lean(A.fs)}
${town ? Pn.fs.split('\n').filter((l) => !/^(float|vec2) (h12|h22|n2|fbm|mh|mn)\(/.test(l)).join('\n').replace(/\bkind\b/g, 'pk').replace('void fragment', 'void fragPane') : ''}
vec2 W_euv(vec3 d){ return vec2(atan(d.z,d.x)/TAU+.5,acos(clamp(d.y,-1.,1.))/PI); }
${World.LIT}
void main(){
  if(uRm3.z>0.&&wpos.y<uRm3.w&&max(abs(wpos.x-uRm3.x)-uRm3.z,abs(wpos.z-uRm3.y)-uAp2)<0.) discard; // 屋子占着的那块地，画屋子自己的地板
  ${A.thin ? `BACKLIGHT=vec3(${A.thin.map((v) => v.toFixed(3))}); ` : ''}MODEL_MATRIX=W_model(vA,vQ); COLOR=vCol; UV=vUV; VIEW=uMode>1?vec3(0,0,1):normalize(-(VIEW_MATRIX*vec4(wpos,1.)).xyz); NORMAL=normalize((VIEW_MATRIX*vec4(vN,0.)).xyz); ${A.cull ? '' : 'if(!gl_FrontFacing) NORMAL=-NORMAL;'}
  ${town ? 'if(vK>=20){ pk=vK-20; fragPane(); } else { kind=vK; fragment(); }' : 'fragment();'}
  vec3 n=normalize((INV_VIEW_MATRIX*vec4(NORMAL,0.)).xyz);
  if(uMode==3){ o0=vec4(n,1.-2.*gl_FragCoord.z); return; }
  if(uMode==2){ float self=${A.unlit ? '1.' : 'step(.25,max(EMISSION.r,max(EMISSION.g,EMISSION.b)))'}; o0=vec4(min(self>.5?${A.unlit ? 'ALBEDO*uEx' : 'ALBEDO*.4+EMISSION*uEx'}:ALBEDO*mix(1.,vO,.7),vec3(40)),1.+self); return; }
${A.unlit ? '  o0=vec4(min(ALBEDO*uEx,vec3(60)),1.);' : `  vec3 V=normalize(CAMERA_POSITION_WORLD-wpos),E0=uSunC*.6,sl=vec3(1.); float nl=dot(n,sun_to),sh=W_shadow(wpos,n),ao=vO*AO; vec3 am=textureLod(uAmbT,vec2(.5),0.).rgb,ak=vec3(1);
  if(uFlo<.5) W_near(wpos,n,am,sl,ak);
  if(uRmH>0.){ vec2 q=wpos.xz-uRm3.xy,a=vec2(uRm3.z,uAp2),i=1./sun_to.xz,t0=(-a*sign(sun_to.xz)-q)*i,t1=(a*sign(sun_to.xz)-q)*i; float t=max(t0.x,t0.y),y=wpos.y+t*sun_to.y; if(t>0.&&t<min(t1.x,t1.y)) sh*=smoothstep(uRmH*.97,uRmH*1.03,y); } // 屋子的墙挡住的太阳
  vec3 lc=E0*sh*sl,A2=uAmbC*ak*ao*(.64+.36*n.y),dif=ALBEDO*(1.-METALLIC); vec3 c=dif*(lc*max(nl,0.)+A2);
${A.thin ? '  c+=dif*lc*max(-nl,0.)*BACKLIGHT;' : ''}
  vec3 h=normalize(sun_to+V); float nh=max(dot(n,h),0.),nv=max(dot(n,V),1e-3),lh=max(dot(sun_to,h),0.),cs=max(nl,0.),a=max(ROUGHNESS*ROUGHNESS,.003),k=a*.5,a2=a*a,d=nh*nh*(a2-1.)+1.; vec3 f0=mix(vec3(.04),ALBEDO,METALLIC),f=f0+(1.-f0)*pow(1.-lh,5.); c+=PI*lc*cs*f*min(a2/(PI*d*d),4000.)/(4.*mix(cs,1.,k)*mix(nv,1.,k))*SPECULAR;
  if(ROUGHNESS<.62){ vec3 r=reflect(-V,n),F=f0+(1.-f0)*pow(1.-nv,5.); c+=textureLod(uSoft,W_euv(r),0.).rgb*F*SPECULAR*1.4*(1.-ROUGHNESS)*ao; }
  c+=EMISSION*uEx; o0=vec4(min(c,vec3(60)),1.);`}
}`;
    return [vs, fs];
  }
  // 环形山的凹凸直接算斜率，不用旁边多取几次；求逆只剩旋转，转置就行
  static lean(s) { if (!s.includes('vec2 crater(')) return s; const i = s.indexOf('vec2 crater('), e = s.indexOf('\n', i); s = s.slice(0, i) + `vec4 crat(vec3 p,out float b){ vec3 c=floor(p),f=fract(p); vec4 o=vec4(0); b=0.; for(int i=0;i<27;i++){ vec3 k=vec3(float(i%3)-1.,float((i/3)%3)-1.,float(i/9)-1.),q=c+k; if(mh(q+1.)<.35) continue; float r=.18+.38*mh(q+5.); vec3 v=f-(k+.2+.6*vec3(mh(q+7.),mh(q+11.),mh(q+17.))); float l=length(v)+1e-4,d=l/r; if(d>1.5) continue; float x=(d-1.)*6.,g=exp(-x*x),t=clamp((d-.72)/.28,0.,1.); o.w+=(t*t*(3.-2.*t)-1.)*.8+.55*g; b+=.5*exp(-d*d*2.); o.xyz+=v/(l*r)*(6.*t*(1.-t)/.28*.8-6.6*x*g); } return o; }` + s.slice(e);
    s = s.replace(/vec2 c0 = crater\(n \* 3\.2 \+ seed\), c1 = crater\(n \* 8\. \+ seed\), c2 = crater\(n \* 19\. \+ seed\);/, 'float b0,b1,b2; vec4 c0=crat(n*3.2+seed,b0),c1=crat(n*8.+seed,b1),c2=crat(n*19.+seed,b2);').replace('.25 * c0.y + .3 * c1.y * w1', '.25*b0+.3*b1*w1').replace(/float H = \(crater[\s\S]*?;/, 'float H=(f4((n+d*EP)*14.)-f4(n*14.))*.3+EP*dot(d,c0.xyz*2.88+c1.xyz*2.8*w1+c2.xyz*1.9*w2);').replace('vec2 c1 = crater(n * 6. + seed);', 'float b1; vec4 c1=crat(n*6.+seed,b1);').replace('(crater((n + d * EP) * 6. + seed).x - c1.x) * .3', 'EP*dot(d,c1.xyz)*1.8').replace('(inverse(MODEL_MATRIX) * vec4(sun_to, 0.)).xyz', 'sun_to*mat3(MODEL_MATRIX)'); if (s.includes('crater(')) throw new Error('crater'); return s; }
  static SH = [`#version 300 es
precision highp float; layout(location=0) in vec3 aP; layout(location=3) in vec4 aC; layout(location=4) in vec2 aU; layout(location=1) in vec2 aK; layout(location=5) in vec4 iA; layout(location=6) in vec4 iQ; uniform vec3 uMC,uMH,uSX,uSY,sun_to; uniform vec4 uSO; out vec2 vU; flat out vec2 vR;
void main(){ vec3 p=(uMC+uMH*aP)*iA.w,t=2.*cross(iQ.xyz,p); p+=iQ.w*t+cross(iQ.xyz,t)+iA.xyz; vec3 q=vec3(dot(p,uSX),dot(p,uSY),dot(p,sun_to)); vU=aU; vR=vec2(aC.r,1.); gl_Position=vec4((q.xy-uSO.xy)/uSO.z,max(-q.z*uSO.w,-.999),1.); }`,
  `#version 300 es
precision highp float; in vec2 vU; flat in vec2 vR; uniform float uLeaf; void main(){ if(uLeaf>.5){ vec2 p=vU*2.-1.; float r=length(p),a=atan(p.y,p.x)+vR.x*40.; if(r>.34+.52*(.5+.5*cos(a*7.))) discard; } }`];
  static LIT = `float W_shadow(vec3 p,vec3 n){ p+=n*uShT*1.6; vec3 q=vec3(dot(p,uSX),dot(p,uSY),dot(p,sun_to)); vec2 u=(q.xy-uSO.xy)/uSO.z; if(max(abs(u.x),abs(u.y))>.98) return 1.; vec3 c=vec3(u*.5+.5,.5-(q.z*uSO.w+uSz)*.5-.0006); float e=1./float(textureSize(uShM,0).x),s=0.; for(int i=0;i<4;i++){ vec2 k=vec2(float(i&1),float(i>>1))*2.-1.; s+=textureLod(uShM,vec3(c.xy+k*e*.75,c.z),0.); } return s*.25; }
// 史莱姆自己挡住的太阳、透过去的光斑、贴着地的暗
void W_near(vec3 wpos,vec3 n,vec3 am,inout vec3 sl,inout vec3 ak){ float h=max(wpos.y,0.); vec2 q=wpos.xz-sun_to.xz/sun_to.y*wpos.y,g=smoothstep(vec2(3.2),vec2(2.88),abs(q-uO)); float e=g.x*g.y*smoothstep(-.2,.5,dot(uC-wpos,sun_to)+.9); if(e>0.){ vec2 u=(q-uO)/6.4+.5; sl=mix(vec3(1),textureLod(uFloor,u,0.).a+uCk*textureLod(uCau,u,0.).rgb/(.6*sun_to.y),e); } g=smoothstep(vec2(3.2),vec2(2.7),abs(wpos.xz-uO)); e=g.x*g.y*exp(-h*1.6)*smoothstep(-.1,.5,n.y); if(e>0.) ak=mix(vec3(1),min(textureLod(uFloor,(wpos.xz-uO)/6.4+.5,0.).rgb/max(am,vec3(.01))*1.12,vec3(1)),e); }`;
  // 天空：最后画，只补没东西的地方。uK0 → uK1 是上一层和这一层的天
  static SKYVS = `#version 300 es
void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); gl_Position=vec4(p*2.-1.,1.,1.); }`;
  static SKYFS = `#version 300 es
precision highp float; precision highp int; out vec4 o; uniform vec3 uX,uY,uZ,plain; uniform vec2 uRes,uJ; uniform float uFov,uT,uEx,uTurn; uniform int uK0,uK1;
${MATS.sky.fs.replace(/void fragment[\s\S]*$/, '')}
void main(){ vec2 f=gl_FragCoord.xy+uJ-.5,s=(f*2.-uRes)/uRes.y*uFov; vec3 d=normalize(uZ+uX*s.x+uY*s.y),c=uTurn>0.?look(uK1,d,uT):vec3(0); if(uTurn<1.) c=mix(look(uK0,d,uT),c,uTurn); o=vec4(c*uEx,1.); }`;
  // 最底下那块地：近处是地，远处化进天色
  static GNDFS = `#version 300 es
precision highp float; precision highp sampler2DShadow; out vec4 o; uniform vec3 uX,uY,uZ,uCam,uC,uTint,uSunC,uAmbC,sun_to,uSX,uSY; uniform vec4 uSO; uniform vec2 uRes,uJ,uDi,uO; uniform float uFov,uEx,uGy,uSolid,uFlo,uShT,uSz,uCk; uniform sampler2D uAmbT,uFloor,uCau; uniform sampler2DShadow uShM;
${World.LIT}
void main(){ vec2 f=gl_FragCoord.xy+uJ-.5,s=(f*2.-uRes)/uRes.y*uFov; vec3 d=normalize(uZ+uX*s.x+uY*s.y); if(d.y>-1e-3||fract(52.9829189*fract(dot(floor(gl_FragCoord.xy+uDi),vec2(.06711056,.00583715))))>=uSolid) discard; float t=(uGy-uCam.y)/d.y; vec3 p=uCam+d*t; float k=smoothstep(5.,15.,length(p.xz-uC.xz)); vec3 sl=vec3(1),ak=vec3(1),n=vec3(0,1,0); if(uFlo<.5) W_near(p,n,textureLod(uAmbT,vec2(.5),0.).rgb,sl,ak); o=vec4(uTint*(uSunC*.6*sun_to.y*W_shadow(p,n)*sl+uAmbC*ak)*(1.-k)+vec3(1.42,1.36,1.29)*uEx*k,1.); gl_FragDepth=1.-1./max(t*dot(d,uZ),1.); }`;
  // 倒影和天光用的整圈天空：太空里是黑的，加几片淡淡的光，胶才有轮廓
  static SKYENV = `#version 300 es
precision highp float; precision highp int; in vec2 uv; out vec4 o; uniform vec3 plain,uAmb,uSun,uSunT; uniform float uT,uEx,uStudio; uniform int uKind;
${MATS.sky.fs.replace(/void fragment[\s\S]*$/, '')}
void main(){ float a=(uv.x-.5)*6.28318,b=uv.y*3.14159; vec3 d=vec3(cos(a)*sin(b),cos(b),sin(a)*sin(b)),c=look(uKind,d,uT)*uEx*3.; c+=uAmb*(.55+.45*d.y);
  float w=smoothstep(.80,.93,dot(d,normalize(vec3(-.35,.75,.62))))+.7*smoothstep(.86,.95,dot(d,normalize(vec3(.72,.55,-.35)))); c+=uAmb*uStudio*w*7.; c+=uSunT*pow(max(dot(d,uSun),0.),60.)*.8; o=vec4(c,1.); }`;
  // 只有地面那几层东西又多又密，值得分“不镂空的”和“会淡掉的”两份；太空里都用一份
  key(g, cut, kind) { return g + '|' + (cut || !['town', 'land', 'sea'].includes(g) ? 1 : 0) + '|' + (kind ?? ''); }
  prog2(k) { const [g, c, n] = k.split('|'); return this.progs[k] ||= this.prog(...this.source(g, +c, n === '' ? undefined : +n)); }
  /// 这一层要用的程序，先在后台编
  warm(lv) { const want = lv.keys; for (const k of want) if (!this.progs[k]) { this.prog2(k); return false; } this.progs.sh ||= this.prog(...World.SH); this.progs.sky ||= this.prog(World.SKYVS, World.SKYFS); this.progs.gnd ||= this.prog(World.SKYVS, World.GNDFS); this.progs.env ||= this.prog(this.VS, World.SKYENV); for (const k of [...want, 'sh', 'sky', 'gnd', 'env']) { const P = this.progs[k]; if (P.u) continue; if (!this.PSC || this.gl.getProgramParameter(P.p, this.PSC.COMPLETION_STATUS_KHR)) this.use(P); return false; } return true; }

  // ———— 顶点怎么摆
  vao(lv, m) {
    if (m.vao) return m.vao; const gl = this.gl; m.vao = gl.createVertexArray(); gl.bindVertexArray(m.vao); const at = (l, n, t, nm, st, o) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, nm, st, o); };
    if (m.ex?.orb) { const b = this.ball(m.ex.n); gl.bindBuffer(gl.ARRAY_BUFFER, b.vb); at(0, 3, gl.FLOAT, false, 12, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.ib); Object.assign(m.subs[0], { n: b.n, no: 0, f: b.f, fo: b.fo }); }
    else if (m.ex?.poly) { this.poly(lv, m); at(2, 3, gl.FLOAT, false, 52, 0); at(4, 2, gl.FLOAT, false, 52, 12); at(8, 4, gl.FLOAT, false, 52, 20); at(9, 4, gl.FLOAT, false, 52, 36); }
    else { const o = m.v0 * G; gl.bindBuffer(gl.ARRAY_BUFFER, lv.vb); at(0, 3, gl.SHORT, true, G, o); at(1, 2, gl.UNSIGNED_BYTE, false, G, o + 6); at(2, 3, gl.BYTE, true, G, o + 8); at(3, 4, gl.UNSIGNED_BYTE, true, G, o + 12); at(4, 2, gl.HALF_FLOAT, false, G, o + 16); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, lv.ib); }
    for (const l of [5, 6, 7]) { gl.enableVertexAttribArray(l); gl.vertexAttribDivisor(l, 1); } return m.vao;
  }
  ball(n) { if (this.balls[n]) return this.balls[n]; const gl = this.gl, m = n / 2, P = [], I = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = i / n * TAU, b = j / m * Math.PI; P.push(Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)); } const go = (st) => { for (let j = 0; j < m; j += st) for (let i = 0; i < n; i += st) { const x = j * (n + 1) + i, y = x + st * (n + 1); I.push(x, x + st, y, x + st, y + st, y); } }; go(1); const c = I.length; if (n % 4 === 0 && n > 24) go(2); const vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(P), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW); return this.balls[n] = { vb, ib, n: c, f: I.length - c, fo: c * 2 }; }
  poly(lv, m) { const gl = this.gl, { poly: k, R, r } = m.ex, [f, e] = lv.poly[k], v = [], P = [], I = []; for (let i = 0; i < f.length; i += 4) v.push(f.slice(i, i + 4)); const top = Math.max(.001, ...v.map((x) => Math.hypot(...x))); for (const x of v) for (let i = 0; i < 4; i++) x[i] /= top; const many = e.length > 600, K = many ? 5 : 8; let o = 0; for (let j = 0; j < e.length; j += 2) { const a = v[e[j]], b = v[e[j + 1]]; for (let s = 0; s < 2; s++) for (let i = 0; i <= K; i++) P.push(0, 1, 0, s, i / K, ...a, ...b); for (let i = 0; i < K; i++) { const x = o + i, y = o + K + 1 + i; I.push(x, x + 1, y, x + 1, y + 1, y); } o += 2 * K + 2; }
    if (!/平环面|克莱因瓶|霍普夫环/.test(k)) for (const p of v) { const nu = k === '点' ? 32 : many ? 6 : 12, nv = nu / 2; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = i / nu * TAU, b = j / nv * Math.PI; P.push(Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a), -1, 0, ...p, ...p); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const x = o + j * (nu + 1) + i, y = x + nu + 1; I.push(x, y, x + 1, x + 1, y, y + 1); } o += (nu + 1) * (nv + 1); }
    m.big = o > 65535; m.own = 1; m.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(P), gl.STATIC_DRAW); m.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.big ? new Uint32Array(I) : new Uint16Array(I), gl.STATIC_DRAW); Object.assign(m.subs[0], { n: I.length, no: 0, f: 0 }); }

  // ———— 收集这一帧要画的
  begin() { this.n = 0; }
  put(x, y, z, s, q, f, e, ms) { if ((this.n + 1) * 12 > this.inst.length) { const a = new Float32Array(this.inst.length * 2); a.set(this.inst); this.inst = a; } const A = this.inst, o = this.n++ * 12; A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = s; A[o + 4] = q[0]; A[o + 5] = q[1]; A[o + 6] = q[2]; A[o + 7] = q[3]; A[o + 8] = f; A[o + 9] = e; A[o + 10] = ms; A[o + 11] = 0; }
  /// views：[{ lv, s, o:[x,y,z], fade, rim: {k, c} }]，都是当前这一层的单位；W 脚下世界坐标，L 一个身体单位多大
  gather(views, W, L, test, far, shadow) {
    const hit = new Map(), iL = 1 / L; for (const v of views) {
      const lv = v.lv; const add = (t, s, ox, oy, oz, fade) => { const x = (t.c[0] * s + ox - W[0]) * iL, y = (t.c[1] * s + oy - W[1]) * iL, z = (t.c[2] * s + oz - W[2]) * iL, r = t.r * s * iL, d = test(x, y, z, r); if (d < 0) return; const lod = (t.m.lo ??= t.m.subs.some((e) => e.f)) && far(r, d) ? 1 : 0, f = shadow ? 0 : fade || t.fade || 0, cut = f || t.melt ? 1 : 0, key = lv.n * 4096 + t.m.k * 4 + lod * 2 + cut; let b = hit.get(key); if (!b) hit.set(key, b = { lv, m: t.m, lod, cut, d: 1e9, l: [] }); b.d = Math.min(b.d, d - r); b.l.push((t.p[0] * s + ox - W[0]) * iL, (t.p[1] * s + oy - W[1]) * iL, (t.p[2] * s + oz - W[2]) * iL, t.s * s * iL, t.q, f, t.melt || 0, 1 / t.m.R); };
      const [ox, oy, oz] = v.o; if (!shadow || !lv.float) for (const t of lv.bare) add(t, v.s, ox, oy, oz, v.fade); for (const t of lv.things) if (!t.gone && !(shadow && (t.noSh || t.flat))) add(t, v.s, ox, oy, oz, v.fade); if (v.rim) { const k = v.rim.k * v.s, c = v.rim.c; for (const t of lv.rim) if (!(shadow && t.noSh)) add(t, k, ox + c[0] * (v.s - k), oy, oz + c[2] * (v.s - k), v.fade); } }
    const out = [...hit.values()].sort((a, b) => a.d - b.d); for (const b of out) { b.at = this.n; const l = b.l; for (let i = 0; i < l.length; i += 8) this.put(l[i], l[i + 1], l[i + 2], l[i + 3], l[i + 4], l[i + 5], l[i + 6], l[i + 7]); b.n = l.length / 8; } return out;
  }
  batch(l) { const by = new Map(); for (const e of l) { const k = e.lv.n * 4096 + e.m.k; let b = by.get(k); if (!b) by.set(k, b = { lv: e.lv, m: e.m, lod: e.m.subs.some((s) => s.f) && e.lod ? 1 : 0, cut: 1, l: [] }); b.l.push(e); } const out = [...by.values()]; for (const b of out) { b.at = this.n; for (const e of b.l) this.put(e.p[0], e.p[1], e.p[2], e.s, e.q, 0, 0, 0); b.n = b.l.length; } return out; }
  upload() { const gl = this.gl; gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.ibuf); if (this.inst.byteLength > this.icap) gl.bufferData(gl.ARRAY_BUFFER, this.icap = this.inst.byteLength, gl.DYNAMIC_DRAW); if (this.n) gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.inst, 0, this.n * 12); }
  one(P, b, s, set = true) { const gl = this.gl, m = b.m; gl.bindVertexArray(this.vao(b.lv, m)); gl.bindBuffer(gl.ARRAY_BUFFER, this.ibuf); for (let i = 0; i < 3; i++) gl.vertexAttribPointer(5 + i, 4, gl.FLOAT, false, 48, b.at * 48 + i * 16); if (P.u.uMC) gl.uniform3fv(P.u.uMC[0], m.ex ? [0, 0, 0] : m.C); if (P.u.uMH) gl.uniform3fv(P.u.uMH[0], m.ex?.orb ? [m.ex.orb, m.ex.orb, m.ex.orb] : m.ex ? [1, 1, 1] : m.H); if (P.u.uOrb) gl.uniform1f(P.u.uOrb[0], m.ex?.orb || 0); if (m.ex?.orb) gl.vertexAttrib4f(1, 255, 0, 0, 1); if (m.ex?.poly) { if (P.u.UV2) gl.uniform2f(P.u.UV2[0], m.ex.R, m.ex.r); const c = m.ex.c; gl.vertexAttrib4f(3, Math.sqrt(c[0]), Math.sqrt(c[1]), Math.sqrt(c[2]), m.ex.ph); gl.vertexAttrib4f(0, 0, 0, 0, 1); gl.vertexAttrib4f(1, 255, 0, 0, 1); }
    const f = b.lod && s.f; gl.drawElementsInstanced(gl.TRIANGLES, f ? s.f : s.n, m.big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, f ? s.fo : s.no, b.n); this.tri += (f ? s.f : s.n) / 3 * b.n; this.calls++; }
  /// 画一遍：同一个程序的放一起
  paint(list, U, mode = 0) {
    const gl = this.gl; this.tri = this.calls = 0; const by = new Map(); for (const b of list) for (const s of b.m.subs) { const k = this.key(s.g, mode || b.cut, s.v); let l = by.get(k); if (!l) by.set(k, l = { g: s.g, k, l: [] }); l.l.push([b, s]); }
    for (const { g, k, l } of by.values()) { const P = this.prog2(k), A = MATS[g === 'leaf' ? 'foliage' : g]; this.use(P); this.set(P, { ...U, uMode: mode, ...A.def, metre: l[0][0].lv.tm }); const u0 = this.unit(); if (A.cull && !mode) { gl.enable(gl.CULL_FACE); } else gl.disable(gl.CULL_FACE); let was = ''; for (const [b, s] of l) { if (g === 'town') { if (was !== b.lv.n) { was = b.lv.n; this.set(P, { metre: b.lv.tm }); } } else if (s.m && s.m !== was) { was = s.m; this.unit(u0); const mt = b.lv.mats[s.m] || {}; this.set(P, { ...A.def, metre: b.lv.tm, ...mt, ...(g === 'globe' ? { land: this.landT() } : g === 'skyfloor' ? { eaten: this.eatenT() } : {}) }); } this.one(P, b, s); } }
    gl.disable(gl.CULL_FACE); gl.bindVertexArray(this.quad);
  }
  tiny(f) { const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(f)); return t; }
  landT() { if (this.land) return this.land; const gl = this.gl, t = this.land = this.tiny([0, 0, 0, 255]), im = new Image(); im.onload = () => { gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }; im.src = new URL('../data/land.png', import.meta.url).href; return t; }
  // 银河和宇宙的“地面”：吃过的地方是黑的。112 × 84 单位，256 × 192 格
  eatenT() { this.gl.activeTexture(this.gl.TEXTURE15); if (!this.eaten) { const gl = this.gl; this.eatD = new Uint8Array(256 * 192); this.eaten = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.eaten); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, 256, 192); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); this.eatDirty = true; } if (this.eatDirty) { const gl = this.gl; this.eatDirty = false; gl.bindTexture(gl.TEXTURE_2D, this.eaten); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 192, gl.RED, gl.UNSIGNED_BYTE, this.eatD); } return this.eaten; }

  // ———— 太阳的影子
  shadowMap(n) { const gl = this.gl, t = gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); return { t, fb, n }; }
  shade(list, U) { const gl = this.gl, P = this.progs.sh ||= this.prog(...World.SH); gl.bindFramebuffer(gl.FRAMEBUFFER, this.sm.fb); gl.viewport(0, 0, this.sm.n, this.sm.n); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); this.use(P); this.set(P, U); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); this.tri = this.calls = 0; for (const leaf of [0, 1]) { this.gl.uniform1f(P.u.uLeaf[0], leaf); for (const b of list) for (const s of b.m.subs) if ((s.g === 'leaf' ? 1 : 0) === leaf && MATS[s.g === 'leaf' ? 'foliage' : s.g].shadow && s.g !== 'poly4') this.one(P, b, s); } gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindVertexArray(this.quad); gl.disable(gl.DEPTH_TEST); }

  // ———— 肚子里的东西：从镜头方向画成小图，再在胶里折射着看。4 × 2 格颜色，上面 4 × 2 格是朝向和远近。
  // 不能一次写两张图：Windows 上着色器会为此当场重编，卡好几秒
  impostors(items, U, c) {
    const gl = this.gl, N = this.weak ? 160 : 256; if (!this.imp) { this.imp = this.target(N * 4, N * 4); const d = this.imp.d = this.tex(N * 4, N * 4, gl.DEPTH_COMPONENT24); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, this.imp.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0); }
    if (!items.length) return this.imp; gl.bindFramebuffer(gl.FRAMEBUFFER, this.imp.fb); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.enable(gl.SCISSOR_TEST); for (const it of items) for (const m of [2, 3]) { const x = it.tile % 4 * N, y = ((it.tile >> 2) + (m - 2) * 2) * N; gl.viewport(x, y, N, N); gl.scissor(x, y, N, N); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 2 - m]); gl.clearBufferfv(gl.DEPTH, 0, [1]); this.paint(it.list, { ...U, CAMERA_POSITION_WORLD: c.Z.map((v) => -v * it.far), VIEWPORT_SIZE: [N, N], uP11: 6, uPr: [.94, .94, 0, 0], uRm3: [0, 0, -1, 0], VIEW_MATRIX: it.V, INV_VIEW_MATRIX: it.IV }, m); } gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); return this.imp;
  }
}
