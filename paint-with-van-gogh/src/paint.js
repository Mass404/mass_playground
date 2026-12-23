// 颜料引擎：颜色按“颜料相混”存（对数反射率，蓝加黄得绿），另存一张厚度图；笔是一排 48 根毛，各自带颜色和颜料量，会蘸、会蹭、会用干
import * as THREE from 'three';
const NB=48, quad=new THREE.PlaneGeometry(2,2), cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
const HF={type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false,stencilBuffer:false,generateMipmaps:false};
export const s2l=c=>c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4), l2s=c=>c<=.0031308?c*12.92:1.055*Math.pow(c,1/2.4)-.055;
export const lat=c=>c.map(v=>Math.log(Math.max(.012,s2l(v)))), unlat=c=>c.map(v=>l2s(Math.min(1,Math.exp(v))));
const VS=`varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const NZ=`float h1(float n){ return fract(sin(n*127.1)*43758.5453); } float n1(float x){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(h1(i),h1(i+1.),f); }
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }`;
const mk=(vs,fs,u,o={})=>new THREE.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms:u,depthTest:false,depthWrite:false,toneMapped:false,...o});
const over={transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneMinusSrcAlphaFactor};
export class Surface{
  constructor(R,w,h,ground,wood=0){ this.R=R;this.w=w;this.h=h; this.c=new THREE.WebGLRenderTarget(w,h,HF); this.t=new THREE.WebGLRenderTarget(w,h,HF); this.ground=ground; this.wood=wood; this.clear(); }
  clear(){ const m=mk(VS,`uniform vec3 g; uniform float wood,k; uniform vec2 sz; varying vec2 vU; ${NZ}
    void main(){ vec2 p=vU*sz; if(k>.5){ gl_FragColor=vec4(0.,0.,0.,1.); return; } vec3 c=g+(n2(p*.012)-.5)*.10+(n2(p*.05)-.5)*.05; if(wood>.5){ float r=n2(vec2(p.x*.006,p.y*.05))+.5*n2(vec2(p.x*.02,p.y*.22)); c+=vec3(.35,.45,.6)*(r-.75)*.55; } gl_FragColor=vec4(c,0.); }`,{g:{value:new THREE.Vector3(...lat(this.ground))},wood:{value:this.wood},k:{value:0},sz:{value:new THREE.Vector2(this.w,this.h)}});
    pass(this.R,m,this.c); m.uniforms.k.value=1; pass(this.R,m,this.t); m.dispose(); this.dirty=true; }
}
const mesh=new THREE.Mesh(quad,null); mesh.frustumCulled=false; const sc=new THREE.Scene(); sc.add(mesh);
export function pass(R,m,rt){ const o=R.getRenderTarget(),a=R.autoClear; R.autoClear=false; mesh.material=m; R.setRenderTarget(rt); R.render(sc,cam); R.setRenderTarget(o); R.autoClear=a; }
let M=null;
function mats(){ if(M) return M;
  const pick=mk(VS,`uniform sampler2D tB,tC,tT; uniform vec2 p,n,sz; uniform float hw,pick,decay,gain; varying vec2 vU; ${NZ}
   void main(){ float v=vU.x*2.-1.; vec4 b=texture2D(tB,vec2(vU.x,.25)); vec2 q=(p+n*v*hw)/sz; vec4 c=texture2D(tC,q); float h=texture2D(tT,q).r;
    if(vU.y>.5){ float o=texture2D(tB,vec2(vU.x,.75)).r; gl_FragColor=vec4(mix(o,h,.6),0.,0.,1.); return; }
    vec4 l=texture2D(tB,vec2(vU.x-1./48.,.25)), r=texture2D(tB,vec2(vU.x+1./48.,.25)); b.rgb=mix(b.rgb,(l.rgb+r.rgb)*.5,.03);
    float w=clamp(c.a*smoothstep(.03,.35,h),0.,1.); float k=pick*w; b.rgb=mix(b.rgb,c.rgb,clamp(k*(1.3-.7*b.a)+(1.-smoothstep(0.,.12,b.a))*w*.5,0.,1.)); float ld=b.a*(1.-decay*(.6+.8*h1(floor(vU.x*48.)+3.))); ld=mix(ld,1.,clamp(gain*w,0.,1.)); gl_FragColor=vec4(b.rgb,ld); }`,
   {tB:{value:null},tC:{value:null},tT:{value:null},p:{value:new THREE.Vector2()},n:{value:new THREE.Vector2()},sz:{value:new THREE.Vector2()},hw:{value:1},pick:{value:.1},decay:{value:.01},gain:{value:0}});
  const RV=`uniform vec2 p0,p1,m0,m1,sz; uniform float w0,w1,s0,s1,t0,t1; varying float vV,vS,vW,vT; void main(){ float t=uv.x,v=position.y; vec2 p=mix(p0,p1,t)+normalize(mix(m0,m1,t))*v*mix(w0,w1,t)*1.06; vV=v*1.06; vS=mix(s0,s1,t); vW=mix(w0,w1,t); vT=mix(t0,t1,t); gl_Position=vec4(p/sz*2.-1.,0.,1.); }`;
  const F=k=>`uniform sampler2D tB; uniform float seed,thick,opa; varying float vV,vS,vW,vT; ${NZ}
   void main(){ float v=vV,u=v*.5+.5,tail=vT; vec4 b=texture2D(tB,vec2(clamp(u,.01,.99),.25)); float s=vS/max(vW,1.), sd=step(0.,v)*31.; float mu=u+.07*(n2(vec2(s*.5+seed*3.,u*2.5))-.5); float nb=min(19.,vW*.75), nf=min(46.,vW*1.15); float br=smoothstep(.12,.88,n2(vec2(mu*nb+seed*17.,s*.60+seed))), fi=n2(vec2(mu*nf+seed*31.,s*1.35+seed)), lp=n2(vec2(u*4.2+seed*7.,s*1.8+seed*3.)); float g=br*.52+fi*.48;
    float wob=.75+.17*n1(s*1.5+seed*9.+sd)+.10*n1(s*4.7+seed*5.+sd)+.06*(fi-.5); float e=1.-smoothstep(wob,wob+.12,abs(v)); float so=.10+.42*n2(vec2(u*6.+seed*5.,3.))+.16*n2(vec2(u*17.+seed,7.))+.34*v*v-.18; float st=smoothstep(so-.05,so+.15,s); float tl=.16+.66*n2(vec2(u*7.+seed*3.,11.))+.42*n2(vec2(u*21.+seed*9.,5.))-.30*v*v; float en=tail<.001?1.:1.-smoothstep(tl-.10,tl+.10,tail);
    float dry=n2(vec2(u*30.+seed*3.,s*.55+seed)); float cov=smoothstep(0.,.30,b.a*1.45-(1.-g)*.55-dry*.45*(1.-b.a)); float a=e*st*cov*en*opa; if(a<.004) discard;
    ${k?`float un=texture2D(tB,vec2(clamp(u,.01,.99),.75)).r; float rg=exp(-pow((abs(v)-wob+.05)/.10,2.))*(.10+1.15*n2(vec2(s*1.2+sd,seed*3.))); float h=un*.55+thick*(.10+.62*g*g+.44*rg+.42*lp*lp+.16*n2(vec2(u*11.,s*5.+seed)))*(.35+.65*b.a); h+=thick*.34*exp(-s*2.2)*(.4+lp)+thick*.16*tail; gl_FragColor=vec4(vec3(min(h,2.2)),a*.95);`
      :`vec3 c=b.rgb+(g-.5)*.19+(lp-.5)*.15; gl_FragColor=vec4(c,a);`} }`;
  const ru=()=>({tB:{value:null},p0:{value:new THREE.Vector2()},p1:{value:new THREE.Vector2()},m0:{value:new THREE.Vector2()},m1:{value:new THREE.Vector2()},sz:{value:new THREE.Vector2()},w0:{value:1},w1:{value:1},s0:{value:0},s1:{value:0},seed:{value:0},thick:{value:.6},opa:{value:1},t0:{value:0},t1:{value:0}});
  const dc=mk(RV,F(0),ru(),{...over,side:THREE.DoubleSide}), dh=mk(RV,F(1),ru(),{...over,side:THREE.DoubleSide}); dh.uniforms=dc.uniforms;
  const load=mk(VS,`uniform vec3 c,c2; uniform float a,k,amt,mixf; uniform sampler2D tB; varying vec2 vU; ${NZ} void main(){ vec4 b=texture2D(tB,vec2(vU.x,vU.y)); if(vU.y>.5){ gl_FragColor=vec4(0.,0.,0.,1.); return; } float q=n1(vU.x*9.+k)-.5; vec3 d=mix(c,c2,smoothstep(1.-mixf-.08,1.-mixf+.08,n1(vU.x*13.+k*1.7))); gl_FragColor=vec4(mix(b.rgb,d+q*.10,a),mix(b.a,amt,a)); }`,{c:{value:new THREE.Vector3()},c2:{value:new THREE.Vector3()},amt:{value:1},mixf:{value:0},a:{value:1},k:{value:0},tB:{value:null}});
  return M={pick,dc,dh,load}; }
let SEED=1;
export class Brush{
  constructor(R){ this.R=R; const o={...HF,wrapS:THREE.ClampToEdgeWrapping}; this.a=new THREE.WebGLRenderTarget(NB,2,o); this.b=new THREE.WebGLRenderTarget(NB,2,o); this.load([.93,.90,.80],1); this.buf=new Uint16Array(NB*4); this.rgb=[.9,.88,.8]; this.amt=1; }
  swap(){ const t=this.a; this.a=this.b; this.b=t; }
  load(c,a=1,c2=null,mixf=0,amt=1){ const m=mats().load,u=m.uniforms; u.c.value.set(...lat(c)); u.c2.value.set(...lat(c2||c)); u.mixf.value=c2?mixf:-.2; u.amt.value=amt; u.a.value=a; u.k.value=Math.random()*99; u.tB.value=this.a.texture; pass(this.R,m,this.b); this.swap(); if(a>.6){ this.rgb=c.slice(); this.amt=1; } }
  read(){ this.R.readRenderTargetPixels(this.a,0,0,NB,1,this.buf); const f=THREE.DataUtils.fromHalfFloat; let r=[0,0,0],l=0; for(let i=0;i<NB;i++){ for(let j=0;j<3;j++) r[j]+=f(this.buf[i*4+j]); l+=f(this.buf[i*4+3]); } this.rgb=unlat(r.map(v=>v/NB)); this.amt=l/NB; return this.rgb; }
  // 像素坐标：x 右 y 上
  begin(S,x,y,w,o={}){ this.S=S; this.o={pick:.10,decay:.012,gain:0,thick:.6,opa:1,...o}; this.seed=(SEED=(SEED*16807)%2147483647)%997/9.97; this.x=x;this.y=y;this.w=w;this.s=0;this.m=null;this.moved=0; }
  seg(x,y,w,ta=0,tb=0){ const S=this.S,dx=x-this.x,dy=y-this.y,d=Math.hypot(dx,dy); if(d<.01) return; const n=[-dy/d,dx/d]; if(!this.m) this.m=n; let m=[n[0]*.75+this.m[0]*.25,n[1]*.75+this.m[1]*.25]; const q=Math.hypot(...m)||1; m=[m[0]/q,m[1]/q]; const {pick,dc,dh}=mats(),R=this.R,p=pick.uniforms;
    p.tB.value=this.a.texture; p.tC.value=S.c.texture; p.tT.value=S.t.texture; p.p.value.set(x,y); p.n.value.set(...m); p.sz.value.set(S.w,S.h); p.hw.value=w*.9; const k=Math.min(1.5,d/Math.max(4,this.w)); p.pick.value=1-Math.pow(1-this.o.pick,k*2); p.decay.value=1-Math.pow(1-this.o.decay,k*2); p.gain.value=this.o.gain*Math.min(1,k*2); pass(R,pick,this.b); this.swap();
    const u=dc.uniforms; u.tB.value=this.a.texture; u.p0.value.set(this.x,this.y); u.p1.value.set(x,y); u.m0.value.set(...this.m); u.m1.value.set(...m); u.sz.value.set(S.w,S.h); u.w0.value=this.w; u.w1.value=w; u.s0.value=this.s; u.s1.value=this.s+d; u.seed.value=this.seed; u.thick.value=this.o.thick; u.opa.value=this.o.opa; u.t0.value=ta; u.t1.value=tb; pass(R,dh,S.t); pass(R,dc,S.c); S.dirty=true; this.x=x;this.y=y;this.w=w;this.s+=d;this.m=m; this.moved+=d; }
  to(x,y,w){ const dx=x-this.x,dy=y-this.y,d=Math.hypot(dx,dy),st=Math.max(3,this.w*.45); if(d<st*.6) return; const n=Math.ceil(d/st/1.4),x0=this.x,y0=this.y,w0=this.w; for(let i=1;i<=n;i++){ const k=i/n; this.seg(x0+dx*k,y0+dy*k,w0+(w-w0)*k); } }
  end(){ if(!this.S) return; if(this.moved<this.w*.5){ const w=this.w; this.x-=w*.55; this.y-=w*.25; this.s=0; this.m=null; this.seg(this.x+w*.6,this.y+w*.27,w); this.seg(this.x+w*.5,this.y+w*.22,w*.9); }
    const m=this.m||[0,1],d=[m[1],-m[0]]; for(const [k,a,b] of [[.38,.002,.38],[.38,.38,.72],[.40,.72,1.1]]) this.seg(this.x+d[0]*this.w*k,this.y+d[1]*this.w*k,this.w*.96,a,b); this.S=null; }
}
// 画布的显示：按厚度起伏受光
export function paintMat(S,o={}){ return new THREE.ShaderMaterial({uniforms:{tC:{value:S.c.texture},tT:{value:S.t.texture},sz:{value:new THREE.Vector2(S.w,S.h)},L:{value:new THREE.Vector3(...(o.L||[.62,.55,.56])).normalize()},rel:{value:o.rel??3.1},gain:{value:o.gain??1},pal:{value:o.pal?1:0},weave:{value:o.weave??1},flat_:{value:0}},side:THREE.DoubleSide,toneMapped:false,
  vertexShader:`varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader:`uniform sampler2D tC,tT; uniform vec2 sz; uniform vec3 L; uniform float rel,gain,pal,weave; varying vec2 vU; ${NZ}
   float H(vec2 u){ return texture2D(tT,u).r; }
   void main(){ vec2 px=vU*sz; if(pal>.5){ vec2 q=(vU-.5)*2.; float r=length(q*vec2(1.,1.+.10*q.x)); float a=atan(q.y,q.x); r+=.045*sin(a*2.+.7); vec2 t=q-vec2(.62,-.52); if(r>.965||length(t*vec2(1.,.72))<.125) discard; }
    vec2 fw=fwidth(px); float lod=max(1.,max(fw.x,fw.y)); vec2 e=lod/sz; vec4 c=texture2D(tC,vU); float h=H(vU);
    if(lod>1.3){ c=(c*2.+texture2D(tC,vU+e*vec2(.5,.5))+texture2D(tC,vU+e*vec2(-.5,.5))+texture2D(tC,vU+e*vec2(.5,-.5))+texture2D(tC,vU+e*vec2(-.5,-.5)))/6.; }
    vec2 g=vec2(H(vU+vec2(e.x,0.))-H(vU-vec2(e.x,0.)),H(vU+vec2(0.,e.y))-H(vU-vec2(0.,e.y)))/(2.*pow(lod,.55));
    vec2 wv=px*.95; float cover=smoothstep(.02,.35,h); vec2 wg=vec2(cos(wv.x*1.9+sin(floor(wv.y*.605)*3.14159)*1.5),cos(wv.y*1.9+sin(floor(wv.x*.605)*3.14159)*1.5))*.055*(1.-cover*.9)*weave/lod;
    vec3 N=normalize(vec3(-(g*rel+wg),1.)); float df=max(0.,dot(N,L))/L.z; vec3 col=exp(min(c.rgb,vec3(0.))); col*=mix(1.,clamp(df,.25,1.75),.85); vec3 Hf=normalize(L+vec3(-.05,.10,1.)); float sp=pow(max(dot(N,Hf),0.),46.)*cover*.16; col+=sp;
    if(pal>.5){ vec2 q=(vU-.5)*2.; float r=length(q*vec2(1.,1.+.10*q.x))+.045*sin(atan(q.y,q.x)*2.+.7); float t=length((q-vec2(.62,-.52))*vec2(1.,.72)); col*=mix(.42,1.,smoothstep(.965,.935,r)*smoothstep(.125,.155,t)); }
    col*=gain; col=mix(col*12.92,1.055*pow(max(col,0.),vec3(1./2.4))-.055,step(.0031308,col)); gl_FragColor=vec4(col,1.); }`}); }
// 把画布缩小读回来给他看：颜色 + 哪里画过
export class Reader{ constructor(R,w,h){ this.R=R;this.w=w;this.h=h; this.rt=new THREE.WebGLRenderTarget(w,h,{depthBuffer:false}); this.buf=new Uint8Array(w*h*4); this.m=mk(VS,`uniform sampler2D tC,tT; varying vec2 vU; uniform vec2 e; void main(){ vec3 c=vec3(0.); float h=0.; for(int i=0;i<4;i++) for(int j=0;j<4;j++){ vec2 u=vU+(vec2(float(i),float(j))-1.5)*.25*e; c+=texture2D(tC,u).rgb; h+=smoothstep(.03,.2,texture2D(tT,u).r); } c=exp(c/16.); c=pow(c,vec3(1./2.2)); gl_FragColor=vec4(c,h/16.); }`,{tC:{value:null},tT:{value:null},e:{value:new THREE.Vector2(1/w,1/h)}}); }
  read(S){ this.m.uniforms.tC.value=S.c.texture; this.m.uniforms.tT.value=S.t.texture; pass(this.R,this.m,this.rt); this.R.readRenderTargetPixels(this.rt,0,0,this.w,this.h,this.buf); return this.buf; } }

// 存进度：两张图各读成 8 位数组（颜色；厚度拆成高低两字节 + 湿度），放得回去
export class Saver{ constructor(R,w,h){ this.R=R;this.w=w;this.h=h; this.rt=new THREE.WebGLRenderTarget(w,h,{depthBuffer:false}); this.m=mk(VS,`uniform sampler2D tC,tT; uniform float k; varying vec2 vU; void main(){ vec4 c=texture2D(tC,vU); if(k<.5){ gl_FragColor=vec4(clamp(-c.rgb/4.6,0.,1.),1.); return; } float h=clamp(texture2D(tT,vU).r/2.5,0.,.9999)*255.; gl_FragColor=vec4(floor(h)/255.,fract(h),c.a,1.); }`,{tC:{value:null},tT:{value:null},k:{value:0}});
   this.b=mk(VS,`uniform sampler2D a,b; uniform float k; varying vec2 vU; void main(){ vec4 h=texture2D(b,vU); if(k<.5) gl_FragColor=vec4(-texture2D(a,vU).rgb*4.6,h.b); else gl_FragColor=vec4(vec3((h.r*255.+h.g)/255.*2.5),1.); }`,{a:{value:null},b:{value:null},k:{value:0}}); }
  async get(S){ const o=[]; for(const k of [0,1]){ this.m.uniforms.tC.value=S.c.texture; this.m.uniforms.tT.value=S.t.texture; this.m.uniforms.k.value=k; pass(this.R,this.m,this.rt); const b=new Uint8Array(this.w*this.h*4); await this.R.readRenderTargetPixelsAsync(this.rt,0,0,this.w,this.h,b); o.push(b); } return o; }
  put(S,o){ const T=o.map(b=>{ const t=new THREE.DataTexture(b,this.w,this.h); t.needsUpdate=true; return t; }); this.b.uniforms.a.value=T[0]; this.b.uniforms.b.value=T[1]; this.b.uniforms.k.value=0; pass(this.R,this.b,S.c); this.b.uniforms.k.value=1; pass(this.R,this.b,S.t); T.forEach(t=>t.dispose()); } }
