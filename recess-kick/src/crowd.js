// 围观的同学：几种体型各画一批，动作先烤进一张图，头会跟着球转
import * as THREE from 'three';
import { U } from './shade.js'; import { geom, palette, numbers, FS, OVS } from './kid.js'; import { Pose, NB } from './rig.js';
const { PI, sin, max, min, abs } = Math;
let sd = 77; const R = () => { sd = (sd * 48271) % 2147483647; return sd / 2147483647; }, rn = (a, b) => a + (b - a) * R(), pick = (a) => a[Math.floor(R() * a.length)];
// 名字、长度（秒）、是否来回播
const CLIPS = [['', 3.2, 1], ['lean', 3.2, 1], ['sit', 3.2, 1], ['clap', 1.5, 0], ['wave', .6, 0], ['cheer', 2 * PI / 5.4 / 2, 0], ['run', 1.83 / 4.6, 0]], FPS = 24;
function bake() {
  const rows = [], info = []; for (const [act, len, pp] of CLIPS) { const n = Math.round(len * FPS) + 1, P = new Pose({ seed: act.length }); if (act === 'run') { info.push([rows.length, n, len, 0]); for (let i = -40; i < n; i++) { P.step({ vx: 0, vz: 4.6, yaw: 0, ph: 1 + i / (n - 1), act: '', at: 0, dur: 1 }, null, 0, 1 / 60); if (i >= 0) rows.push(Float32Array.from(P.write(0, 0, 0, 0, 1))); } continue; } info.push([rows.length, n, pp ? len * 2 : len, pp]); for (let i = 0; i < 40; i++) P.step({ vx: 0, vz: 0, yaw: 0, ph: 0, act, at: 0, dur: 9 }, null, 0, 1 / 60); for (let i = 0; i < n; i++) { const t = i / (n - 1) * len + (act === 'cheer' ? 6 * PI / 5.4 : 0); P.off.fill(0); P.step({ vx: 0, vz: 0, yaw: 0, ph: 0, act, at: t, dur: 99 }, null, t, 1 / 60); rows.push(Float32Array.from(P.write(0, 0, 0, 0, 1))); } }
  const w = NB * 3, h = rows.length, d = new Uint16Array(w * h * 4), hf = THREE.DataUtils.toHalfFloat; rows.forEach((m, y) => { for (let b = 0; b < NB; b++) for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) d[(y * w + b * 3 + r) * 4 + c] = hf(m[b * 16 + c * 4 + r]); });
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return { t, info, h };
}
const KINDS = [
  { kit: 'a', hair: 'bowl', top: 'coat', legs: 'long', skin: 0 }, { kit: 'b', hair: 'pony', top: 'coat', legs: 'long', skin: 0, hc: 1 }, { kit: 'a', hair: 'twin', top: 'coat', legs: 'long', skin: 0, hc: 3 }, { kit: 'b', hair: 'spike', top: 'coat', legs: 'long', skin: 1 },
  { kit: 'a', hair: 'side', top: 'tee', legs: 'long', tied: 1, skin: 1 }, { kit: 'b', hair: 'bowl', top: 'tee', legs: 'long', tied: 1, skin: 1, glasses: 1 }, { kit: 'a', hair: 'bob', top: 'coat', legs: 'long', skin: 0, glasses: 1 }, { kit: 'b', hair: 'buzz', top: 'coat', legs: 'long', fat: 1, skin: 2 },
];
export class Crowd {
  constructor(scene, dyn, lite) {
    const B = bake(), cl = B.info.map((a) => new THREE.Vector4(...a)); this.u = { uEx: { value: new THREE.Vector2() }, uBall: { value: new THREE.Vector3() }, uGo: { value: -1 } }; this.ex = [0, 0];
    const spots = this.spots(lite), by = KINDS.map(() => []); spots.forEach((s, i) => by[s.kind ?? i % KINDS.length].push(s)); this.n = spots.length; this.list = spots;
    const head = `attribute float part, ao; attribute vec4 si, sw; attribute vec4 iP0, iQ; attribute float iC; uniform highp sampler2D bt; uniform vec4 clip[${CLIPS.length}]; uniform vec2 uEx; uniform vec3 uBall; uniform float uT,uGo; varying vec3 vP,vN,vW; varying float vA; flat varying float vQ;
    mat4 one(int b,float y){ float x=float(b)*3.; vec4 r0=textureLod(bt,vec2((x+.5)/${(NB * 3).toFixed(1)},y),0.),r1=textureLod(bt,vec2((x+1.5)/${(NB * 3).toFixed(1)},y),0.),r2=textureLod(bt,vec2((x+2.5)/${(NB * 3).toFixed(1)},y),0.); return transpose(mat4(r0,r1,r2,vec4(0,0,0,1))); }
    float row(int c){ vec4 k=clip[c]; float t=fract((uT*(.9+.2*iQ.y)+iQ.y*17.)/k.z); if(k.w>.5) t=1.-abs(t*2.-1.); return (k.x+t*(k.y-1.)+.5)/${B.h.toFixed(1)}; }
    mat4 bone(){ float e=iQ.w<.5?uEx.x:uEx.y; float w=smoothstep(iQ.y*.55,iQ.y*.55+.3,e); float a=row(int(iQ.z)); vec4 iP=iP0;
      // 打铃了：愣一下，转身跑。中间的往楼里跑，两边的往外跑，楼上的缩回教室
      float g=max(0.,uGo-.7-iQ.y*1.5); int cc=int(iC); if(g>0.&&iQ.z<5.5){ float t=smoothstep(0.,.35,g); if(iQ.z==1.){ iP.z-=min(g*1.7,1.5); if(g>.9) iP.y=-9.; } else { bool mid=abs(iP.x)<7.9; float to=mid?3.14159:sign(iP.x)*1.5708; iP.w=mix(iP.w,to,t); float r=max(0.,g-.15)*4.6; if(mid){ iP.z-=min(r,14.4); if(r>14.4) iP.y=-9.; } else iP.x+=sign(iP.x)*r; w=t; cc=6; } }
      float k=sw.x/(sw.x+sw.y); mat4 m=one(int(si.x),a)*k+one(int(si.y),a)*(1.-k); if(w>.001){ float b=row(cc); m=m*(1.-w)+(one(int(si.x),b)*k+one(int(si.y),b)*(1.-k))*w; }
      float c=cos(iP.w)*iQ.x,s=sin(iP.w)*iQ.x; mat4 W=mat4(c,0,-s,0, 0,iQ.x,0,0, s,0,c,0, iP.x,iP.y,iP.z,1);
      float hd=(int(si.x)==2?sw.x:0.)+(int(si.y)==2?sw.y:0.)+(int(si.x)==15?sw.x:0.)+(int(si.y)==15?sw.y:0.); vec2 d=uBall.xz-iP.xz; float an=atan(d.x,d.y)-iP.w; an=mod(an+3.14159,6.28318)-3.14159; an=clamp(an,-1.1,1.1)*min(1.,hd)*(g>0.?0.:1.); float q=cos(an),z=sin(an); return W*m*mat4(q,0,-z,0, 0,1,0,0, z,0,q,0, 0,0,0,1); }`;
    this.g = []; this.run = [];
    for (const up of [0, 1]) KINDS.forEach((o, i) => { // 楼上的离得远，用粗一点的模型
      const L = by[i].filter((s) => (s.base === 1) == up); if (!L.length) return; const src = geom(o, lite ? .05 : up ? .058 : .042), g = new THREE.InstancedBufferGeometry(); for (const n in src.attributes) g.setAttribute(n, src.attributes[n]); g.setIndex(src.index); g.instanceCount = L.length;
      const ip = new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap((s) => [s.x, s.y, s.z, s.yaw])), 4); g.setAttribute('iP0', ip); L.forEach((s, j) => { if (s.base === 6) this.run.push({ s, ip, j, x: s.x, z: s.z }); }); g.setAttribute('iQ', new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap((s) => [s.sc ?? rn(.9, 1.06), s.q = R(), s.base, o.kit === 'a' ? 0 : 1])), 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(L.map((s) => s.up)), 1));
      const pal = palette(o), u = { ...U, ...this.u, bt: { value: B.t }, clip: { value: cl }, pal: { value: pal }, uFace: { value: new THREE.Vector4(.1, .1, 0, 0) }, uEye: { value: new THREE.Vector2(0, .1) }, uHairC: { value: pal[1] }, uGls: { value: o.glasses ? 1 : 0 }, uStyle: { value: o.top === 'tee' ? 1 : 0 }, uNum: { value: -1 }, uNumT: { value: numbers() }, uHot: { value: 0 }, uW: { value: 1.2 } };
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: `${head} void main(){ mat4 m=bone(); vec4 w=m*vec4(position,1.); vP=position; vN=normalize(mat3(m)*normal); vW=w.xyz; vA=ao; vQ=part; gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: FS })), l = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, vertexShader: head + OVS.slice(OVS.indexOf('uniform vec3 pal')), fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.); }' }));
      m.frustumCulled = l.frustumCulled = false; scene.add(m, l); this.g.push({ u, t: o.kit === 'a' ? 0 : 1 });
      if (!lite && !up) { const c = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: `${head} void main(){ gl_Position=projectionMatrix*viewMatrix*(bone()*vec4(position,1.)); }`, fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }', side: THREE.BackSide, colorWrite: false })); c.frustumCulled = false; dyn.add(c); }
    });
  }
  spots(lite) {
    const L = [], up = () => pick([3, 4, 5, 5]);
    // 场边：一堆一堆地站，中间留空
    for (const [x0, x1, n] of lite ? [[-12, -8, 4], [-3.6, 3.6, 7], [8.4, 12.4, 4]] : [[-14.4, -8, 9], [-4.4, 4.4, 12], [8, 14.4, 9]]) for (let i = 0; i < n; i++) L.push({ x: x0 + (x1 - x0) * (i + rn(.2, .8)) / n, y: 0, z: -9.95 - (i % 2) * .55 - rn(0, .2), yaw: rn(-.25, .25), base: 0, up: up() });
    for (const x of [-5.7, 6.7, 7.1]) L.push({ x, y: .16, z: -10.32, yaw: 0, base: 2, up: 3 });
    // 二楼三楼走廊趴栏杆
    for (const [y, n] of lite ? [[3.5, 14]] : [[3.5, 30], [7, 24]]) for (let i = 0; i < n; i++) { const x = -26 + 52 * (i + rn(.1, .9)) / n; if (Math.abs(x) < 5) continue; L.push({ x, y: y + .3, z: -27.12, yaw: rn(-.12, .12), base: 1, up: up() }); }
    // 跑道上追着玩的
    for (const [x, z, d] of lite ? [[-24, -13.4, 1], [-26.2, -13.8, 1]] : [[-24, -13.3, 1], [-26, -13.8, 1], [-28.6, -13.2, 1], [27, -14.9, -1], [28.9, -15.3, -1]]) L.push({ x, y: 0, z, yaw: d * PI / 2, base: 6, up: 6, dir: d, sc: 1 });
    // 近处两角
    if (!lite) for (const [x, z, a] of [[-16.9, 3.2, 1.5], [-16.9, 4.0, 1.7], [-16.9, -3.4, 1.4], [16.9, 2.8, -1.6], [16.9, -3, -1.5], [16.9, -3.8, -1.4]]) L.push({ x, y: 0, z, yaw: a, base: 0, up: up() });
    return L;
  }
  // ex：两边球迷各自的激动程度 0-1
  step(dt, ball) { const go = this.u.uGo.value > 0; for (const r of this.run) { const v = 4.6 * (.9 + .2 * r.s.q) * r.s.dir; if (abs(r.x) < 33 || r.x * v < 0) r.x += v * dt; else if (!go && Math.random() < dt * .25) r.x = -r.x; r.ip.setXYZW(r.j, r.x, abs(r.x) > 32.9 ? -9 : 0, r.z, r.s.yaw); r.ip.needsUpdate = true; } this.u.uBall.value.copy(ball); this.u.uEx.value.set(this.ex[0], this.ex[1]); for (const g of this.g) { const e = this.ex[g.t]; g.u.uFace.value.set(.08 + e * .8, .1 + e * .7, e > .55 ? 1 : 0, 0); } }
}
