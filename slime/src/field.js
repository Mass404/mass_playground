// 距离场交给显卡拼：每个表面点在每一层上画一个小圆片，权重累加起来，再一层层除好写进 3D 图。和 sim.js 里 splat + fill 是同一套算法
const COL = 8, PW = 64;
export const SPLAT_VS = `#version 300 es
precision highp float; precision highp int; uniform highp sampler2D uPts; uniform vec3 uBMin; uniform float uVox; uniform int uK,uGx,uGy,uGz; flat out vec4 vP; flat out vec3 vN; flat out ivec3 vB;
void main(){ int i=gl_VertexID/uK,s=gl_VertexID-i*uK; ivec2 t=ivec2(i%${PW},i/${PW}*2); vec4 a=texelFetch(uPts,t,0); vec3 p=(a.xyz-uBMin)/uVox-.5; float r=clamp(1.8*a.w/uVox,2.6,9.); int z=int(ceil(p.z-r))+s; float dz=float(z)-p.z,m=r*r-dz*dz;
  vB=ivec3(z%${COL}*uGx,z/${COL}*uGy,z); vP=vec4(p,1./(r*r)); vN=texelFetch(uPts,t+ivec2(0,1),0).xyz; gl_PointSize=1.; gl_Position=vec4(2.,2.,2.,1.);
  if(m>0.&&z>=0&&z<uGz){ gl_PointSize=2.*sqrt(m)+1.; gl_Position=vec4((vec2(vB.xy)+p.xy+.5)/vec2(uGx*${COL},(uGz+${COL - 1})/${COL}*uGy)*2.-1.,0.,1.); } }`;
export const SPLAT_FS = `#version 300 es
precision highp float; precision highp int; uniform int uGx,uGy; flat in vec4 vP; flat in vec3 vN; flat in ivec3 vB; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ ivec2 q=ivec2(gl_FragCoord.xy)-vB.xy; vec3 d=vec3(q,vB.z)-vP.xyz; float u=max(0.,1.-dot(d,d)*vP.w); u*=u; u*=u; if(q.x<0||q.y<0||q.x>=uGx||q.y>=uGy) u=0.; o0=vec4(dot(d,vN),vN)*u; o1=vec4(u); }`;
export const FILL_FS = `#version 300 es
precision highp float; precision highp int; uniform highp sampler2D uA,uB; uniform int uZ,uGx,uGy,uGz; uniform float uVox,uT; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
bool ok(ivec2 t,out float q){ float w=texelFetch(uB,t,0).r; q=texelFetch(uA,t,0).r; return w>1e-5&&!(q<0.&&w<=.02); }
// 空格子往两头找写过的：先找离边近的那一头，找不到就是外面
vec4 cell(int z){ ivec2 p=ivec2(gl_FragCoord.xy); if(z<=0||z>=uGz-1||p.y==0||p.y==uGy-1||p.x==0||p.x==uGx-1) return vec4(uT,0.,0.,0.); ivec2 b=ivec2(z%${COL}*uGx,z/${COL}*uGy),t=b+p; float q; vec4 a=texelFetch(uA,t,0);
  if(ok(t,q)){ a/=texelFetch(uB,t,0).r; return vec4(clamp(a.x*uVox,-uT,uT),a.yzw); }
  float l=1.,r=1.; int e=p.x*2>uGx?1:-1; for(int x=p.x+e;x>0&&x<uGx-1;x+=e) if(ok(ivec2(b.x+x,t.y),q)){ l=q; break; } if(l<0.) for(int x=p.x-e;x>0&&x<uGx-1;x-=e) if(ok(ivec2(b.x+x,t.y),q)){ r=q; break; } return vec4(l<0.&&r<0.?-uT:uT,a.yzw); }
void main(){ o0=cell(uZ); o1=cell(uZ+1); o2=cell(uZ+2); o3=cell(uZ+3); }`;
/// 建好用到的几张图；run 把 sim 现在的样子拼进 vol。progs：这两个着色器，先编好再来
export const FIELD = (VS) => ({ splat: [SPLAT_VS, SPLAT_FS], fill: [VS, FILL_FS] });
export function field({ gl, P, use, set, tex, sim }) {
  const { gx, gy, gz, N } = sim, ph = Math.ceil(N / PW) * 2, buf = new Float32Array(PW * ph * 4), pts = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, pts); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, PW, ph); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  const w = gx * COL, h = Math.ceil(gz / COL) * gy, A = tex(w, h, gl.RGBA16F), B = tex(w, h, gl.R16F), fa = gl.createFramebuffer(), fv = []; gl.bindFramebuffer(gl.FRAMEBUFFER, fa); [A, B].forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  const D = { uGx: gx, uGy: gy, uGz: gz };
  const to = (vol) => { let l = fv.find((f) => f.vol === vol); if (l) return l.f; l = { vol, f: [] }; for (let z = 0; z < gz; z += 4) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); for (let i = 0; i < 4; i++) gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, vol, 0, z + i); gl.drawBuffers([0, 1, 2, 3].map((i) => gl.COLOR_ATTACHMENT0 + i)); l.f.push(f); } fv.push(l); return l.f; };
  return { run(vol) { const { X, Nn, H } = sim; let m = 0; for (let i = 0; i < N; i++) { const o = ((i >> 6) * 128 + (i & 63)) * 4, a = i * 3; buf[o] = X[a]; buf[o + 1] = X[a + 1]; buf[o + 2] = X[a + 2]; buf[o + 3] = H[i]; buf[o + 256] = Nn[a]; buf[o + 257] = Nn[a + 1]; buf[o + 258] = Nn[a + 2]; if (H[i] > m) m = H[i]; }
    const K = Math.floor(2 * Math.max(2.6, Math.min(9, 1.8 * m / sim.vox))) + 1; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, pts); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, PW, ph, gl.RGBA, gl.FLOAT, buf); const U = { ...D, uBMin: sim.bmin, uVox: sim.vox, uK: K, uT: sim.T };
    use(P.splat); set(P.splat, { ...U, uPts: pts }); gl.bindFramebuffer(gl.FRAMEBUFFER, fa); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.POINTS, 0, N * K); gl.disable(gl.BLEND);
    use(P.fill); set(P.fill, { ...U, uA: A, uB: B }); gl.viewport(0, 0, gx, gy); to(vol).forEach((f, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.uniform1i(P.fill.u.uZ[0], i * 4); gl.drawArrays(gl.TRIANGLES, 0, 3); }); },
    // 读回来和处理器算的比：表面附近的距离、法线差多少
    check(vol) { const px = new Float32Array(gx * gy * 4), V = sim.vol, r = { d: 0, n: 0, bad: 0, near: 0, flip: 0 }; to(vol).forEach((f, j) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); for (let i = 0; i < 4; i++) { gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); gl.readPixels(0, 0, gx, gy, gl.RGBA, gl.FLOAT, px); const o = (j * 4 + i) * gx * gy * 4; for (let k = 0; k < px.length; k += 4) { const a = V[o + k], e = Math.abs(px[k] - a); if (!(e < .1)) r.flip++; if (Math.abs(a) > .1) continue; r.near++; let g = 0; for (let c = 1; c < 4; c++) g = Math.max(g, Math.abs(px[k + c] - V[o + k + c])); r.d = Math.max(r.d, e); r.n = Math.max(r.n, g); if (!(e < .01 && g < .03)) r.bad++; } } gl.readBuffer(gl.COLOR_ATTACHMENT0); }); return r; } };
}
