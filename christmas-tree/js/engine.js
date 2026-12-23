// The picture: everything is drawn once into a small buffer (colour, normal, glow, depth),
// then one full-screen pass lights it, inks it and puts air and sky around it.
// The canvas has few pixels and is enlarged by whole device pixels, so every pixel stays square.
// The approach (small canvas, pixel-snapped foliage, inked edges, moonbeams, dither) was learned from github.com/aimrdy/pixel-worlds, MIT. The code here is our own.
import * as THREE from '../vendor/three.module.js';

export const S = 5.6, DEEP = 4.3, LIGHTS = 26, CAVES = 5;

export const U = {
  uTime: { value: 0 }, uRes: { value: new THREE.Vector2(640, 360) }, uPx: { value: 0.04 }, uG: { value: 32 }, uShadow: { value: 0 },
  uR: { value: new THREE.Vector3() }, uU: { value: new THREE.Vector3() }, uF: { value: new THREE.Vector3() },
  uWave: { value: -9 }, uGold: { value: 0 }, uBurst: { value: 99 },
  uCave: { value: Array.from({ length: CAVES }, () => new THREE.Vector4(0, 0, 0, 0)) }, uCaveF: { value: new Array(CAVES).fill(-1) },
};

export const NOISE = /* glsl */`
// h1: "Hash without Sine" by Dave Hoskins, MIT
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float ns(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return ns(p)*.55+ns(p*2.1+7.)*.3+ns(p*4.3+3.)*.15; }
float bayer(vec2 p){ ivec2 i=ivec2(p)&3; int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[i.y*4+i.x])+.5)/16.; }
`;
const OUTS = /* glsl */`
layout(location=0) out vec4 o0; // colour, ink strength
layout(location=1) out vec4 o1; // world normal, kind: 1 snow, .5 foliage, 0 the rest
layout(location=2) out vec4 o2; // glow / 4
`;
const shared = (extra = {}) => Object.assign({}, U, extra);
const mat = (vs, fs, uniforms = {}, o = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: shared(uniforms), side: THREE.DoubleSide, ...o });

// ------------------------------------------------------------------ solid things
// Surface detail is computed on a grid of texels that follows the zoom, so a texel is always about one art pixel.
export const M = { flat: 0, wood: 1, stone: 2, snow: 3, tile: 4, bark: 5, glow: 6, ice: 7, brick: 8, side: 10, ground: 11, fall: 12, cloth: 13, fire: 14 };
export function solidMaterial(ground) {
  return mat(/* glsl */`
    in vec3 aL, aO, aC; in vec4 aM;
    out vec3 vL, vO, vN, vW; flat out vec3 vC; flat out vec4 vM;
    void main(){ vL=aL; vO=aO; vC=aC; vM=aM; vN=mat3(modelMatrix)*normal; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  /* glsl */`
    precision highp float; precision highp int;
    in vec3 vL, vO, vN, vW; flat in vec3 vC; flat in vec4 vM;
    uniform float uTime, uG, uShadow; uniform sampler2D uGround; uniform vec4 uCave[${CAVES}]; uniform float uCaveF[${CAVES}];
    ${OUTS} ${NOISE}
    void main(){
      int m=int(vM.x+.5); float seed=vM.z; vec3 a=abs(vO), c=vC, N=normalize(vN), glow=vec3(0); float kind=0., ink=vM.w;
      if(!gl_FrontFacing) N=-N;
      vec2 u=a.y>a.x&&a.y>a.z?vL.xz:a.x>a.z?vL.zy:vL.xy; bool top=a.y>a.x&&a.y>a.z;
      vec2 t=(floor(u*uG)+.5)/uG; float e=1./uG;
      if(m==0||m==13) c*=.93+.09*h1(floor(u*uG)+seed*7.);
      if(m==1){ float row=floor(t.y/.19), f=fract(t.y/.19); float v=.82+.24*h1(vec2(row,seed));
        if(ns(vec2(t.x*4.+row*9.,t.y*24.))>.62) v*=.84; if(f<e/.19) v*=.58; if(mod(t.x+row*.41+seed,1.25)<e) v*=.66; c*=v; }
      if(m==2){ vec2 q=t*vec2(3.1,3.8); float d1=9.,d2=9.,id=0.; for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){ vec2 g=floor(q)+vec2(i,j); vec2 o=g+.5+(vec2(h1(g+seed),h1(g+31.+seed))-.5)*.7; float d=length((q-o)*vec2(.9,1.15)); if(d<d1){d2=d1;d1=d;id=h1(g+5.);}else d2=min(d2,d);} c*=(d2-d1<.13?.5:.8+.34*id)*(.95+.08*h1(floor(u*uG))); }
      if(m==3){ kind=1.; c*=.95+.05*ns(t*5.); c=mix(c,c*vec3(.84,.92,1.05),step(.62,ns(t*2.3+seed))); }
      if(m==4){ float r=floor(t.y/.17); float x=t.x/.24+mod(r,2.)*.5; float v=.8+.34*h1(vec2(floor(x),r+seed)); if(fract(t.y/.17)<e/.17*1.1) v*=.55; if(fract(x)<e/.24) v*=.7; c*=v; }
      if(m==5){ c*=ns(vec2(t.x*9.,t.y*2.2)+seed)>.56?.66:.92+.2*h1(floor(vec2(t.x*uG,t.y*uG*.3))); }
      if(m==6){ glow=c*vM.y; }
      if(m==7){ float v=ns(t*3.+seed); c=mix(c*.86,min(c*1.25+.12,vec3(1.)),step(.6,v)*.8+step(.95,h1(floor(u*uG)))*.4); glow=c*vM.y*.55; }
      if(m==8){ float r=floor(t.y/.12); float x=t.x/.26+mod(r,2.)*.5; float v=.78+.36*h1(vec2(floor(x),r+seed)); if(fract(t.y/.12)<e/.12||fract(x)<e/.26) c=vec3(.52,.47,.5); else c*=v; }
      if(m==10){ // the cut earth: x along the side, y down
        int f=int(seed+.5); vec2 q=vL.xy; float y=t.y, x=t.x+seed*17.;
        for(int i=0;i<${CAVES};i++) if(int(uCaveF[i]+.5)==f&&uCaveF[i]>-.5){ vec4 k=uCave[i]; vec2 b=k.zw*.5, w=abs(t-k.xy); float r=min(b.x,b.y)*.8;
          float d=length(max(w-b+r,0.))-r+min(max(w.x-b.x+r,w.y-b.y+r),0.)+(ns(t*5.+seed)-.5)*.2;
          if(d<0.) discard; if(d<.16) c=vec3(.2,.17,.3); else c=vec3(1); if(d<.16){ ink=.0; } if(d<.16) break; }
        float w1=(ns(vec2(x*.9,1.))-.5)*.5, w2=(ns(vec2(x*.7,5.))-.5)*.6, w3=(ns(vec2(x*.6,9.))-.5)*.7;
        vec3 z; if(y>-.42+w1*.6) z=vec3(.72,.82,.98); else if(y>-.72+w1) z=vec3(.42,.31,.40); else if(y>-1.55+w2) z=vec3(.66,.42,.34); else if(y>-1.72+w2) z=vec3(.86,.61,.44); else if(y>-2.75+w3) z=vec3(.52,.37,.44); else if(y>-2.86+w3) z=vec3(.50,.72,.96); else z=vec3(.31,.31,.56);
        if(y>-.42+w1*.6) kind=1.;
        float g=ns(t*vec2(3.,7.)+seed*9.), s=h1(floor(u*uG)+seed); z*=g>.63?1.18:g<.33?.8:1.; z*=s>.93?1.25:s<.07?.76:1.;
        vec2 pq=vec2(x,y)*vec2(1.7,2.3), pg=floor(pq); vec2 po=pg+.5+(vec2(h1(pg),h1(pg+9.))-.5)*.5; vec2 pd=(pq-po)*vec2(1.,1.2); float pr=.13+.2*h1(pg+3.);
        if(y<-.95&&h1(pg+17.)>.5&&length(pd)<pr) z=mix(z*1.35+.05,vec3(.55,.55,.7),.45)*(pd.y>pr*.3?1.2:pd.y<-pr*.35?.7:1.);
        c=c.r==1.?z:c*z*2.4; }
      if(m==11){ vec4 g=texture(uGround,vec2(vL.x,vL.z)/${(S * 2).toFixed(1)}+.5); c=g.rgb; kind=g.a>.9?1.:0.; ink=.5; if(g.a<.3){ float k=ns(t*vec2(2.,5.)+uTime*.05); if(k>.7) c=mix(c,vec3(.8,.95,1.),.6); } }
      if(m==12){ float k=ns(vec2(t.x*13.,t.y*2.4+floor(uTime*24.)/24.*7.)); float s=ns(vec2(t.x*7.+4.,t.y*1.1+uTime*4.4)); c=k>.64?vec3(.92,1.,1.):s>.5?vec3(.42,.86,.98):vec3(.17,.56,.86); if(k<.2&&abs(vL.x)>.2) discard; glow=c*.5; ink=.15; }
      if(m==13){ float s=mod(floor((t.x+t.y)/.12),2.); c=mix(c,vec3(.95,.95,1.),s*vM.y); }
      if(m==14){ vec2 q=vec2(t.x,t.y+.5*vM.y)/vM.y; float k=ns(vec2(t.x*9.,t.y*6.-floor(uTime*14.)/14.*5.)+seed)*.75+(1.-q.y)*.85-abs(q.x)*1.1; if(k<.62){ c=vec3(.10,.05,.07); glow=vec3(.20,.05,.02); } else { c=k>1.12?vec3(1.,.90,.50):k>.86?vec3(1.,.60,.16):vec3(.92,.28,.10); glow=c*1.35; } ink=0.; }
      o0=vec4(c,ink); o1=vec4(N*.5+.5,kind); o2=vec4(glow*.25,1.);
    }`, { uGround: { value: ground } });
}

// ------------------------------------------------------------------ foliage: small cards that face the viewer
// Their centres are rounded to whole pixels and they are only turned by quarter turns: nothing crawls when the world turns.
function drawAtlas(N) { // four tufts of needles, shade in red
  const d = new Uint8Array(N * 4 * N * 4), k = N / 16; let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let c = 0; c < 4; c++) for (let n = 0; n < 20; n++) {
    const a = r() * 6.283, q = Math.sqrt(r()) * 3.6 * k, l = (2.6 + r() * 3.4) * k, v = 70 + r() * 150, x0 = N / 2 + Math.cos(a) * q, y0 = N / 2 + Math.sin(a) * q, b = a + (r() - .5) * 1.1;
    for (let i = 0; i <= l; i += .5) { const x = Math.floor(x0 + Math.cos(b) * i), y = Math.floor(y0 + Math.sin(b) * i * .85 - i * i * .03 / k); if (x < 0 || y < 0 || x >= N || y >= N) continue; const o = (y * N * 4 + c * N + x) * 4; d[o] = Math.min(255, v + i / l * 60); d[o + 3] = 255; }
  }
  return { data: d, width: N * 4, height: N };
}
export function cardMaterial(ramps) {
  const mips = [64, 32, 16, 8, 4, 2, 1].map(drawAtlas), t = new THREE.DataTexture(mips[0].data, 256, 64);
  t.mipmaps = mips; t.mipmaps.push({ data: new Uint8Array(2 * 4), width: 2, height: 1 }, { data: new Uint8Array(4), width: 1, height: 1 });
  t.generateMipmaps = false; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapNearestFilter; t.needsUpdate = true;
  const rd = new Uint8Array(5 * ramps.length * 4); ramps.forEach((r, j) => r.forEach((h, i) => { const n = parseInt(h.slice(1), 16), o = (j * 5 + i) * 4; rd[o] = n >> 16; rd[o + 1] = (n >> 8) & 255; rd[o + 2] = n & 255; rd[o + 3] = 255; }));
  const ramp = new THREE.DataTexture(rd, 5, ramps.length); ramp.needsUpdate = true;
  return mat(/* glsl */`
    in vec3 iP, iN; in vec4 iD; // row of colours, size, tuft + quarter turn / 8, tone
    uniform float uTime, uPx, uShadow; uniform vec2 uRes; uniform vec3 uR, uU;
    out vec2 vT; out vec3 vN; flat out vec3 vD;
    void main(){
      vec2 q=position.xy; float k=floor(fract(iD.z)*4.+.01), cell=floor(iD.z); vT=vec2((cell+q.x+.5)/4.,q.y+.5);
      float a=k*1.5707963; q=vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a));
      float w=sin(uTime*1.3+iP.x*.8+iP.z*.6)*.5+sin(uTime*2.1+iP.y*1.7)*.3;
      vec3 c=iP+vec3(w*.035,0.,w*.025)*smoothstep(0.,5.,iP.y); vN=iN; vD=vec3(iD.x,iD.w,iD.y);
      if(uShadow>.5) gl_Position=projectionMatrix*viewMatrix*vec4(iP+(uR*q.x+uU*q.y)*iD.y,1.);
      else { vec4 p=projectionMatrix*viewMatrix*vec4(c,1.); float n=max(2.,floor(iD.y/uPx*.5+.5)*2.); gl_Position=vec4((floor(p.xy*uRes*.5+.5)+q*n)/(uRes*.5),p.z,1.); }
    }`, /* glsl */`
    precision highp float; in vec2 vT; in vec3 vN; flat in vec3 vD; uniform sampler2D uMap, uRamp; uniform vec3 uKey; ${OUTS}
    void main(){ vec4 t=texture(uMap,vT,-.4); if(t.a<.5) discard; vec3 n=normalize(vN);
      float l=dot(n,uKey)*.34+n.y*.2+.42+vD.y; int i=int(clamp(floor((l+(t.r-.55)*.62)*5.),0.,4.));
      vec3 c=texelFetch(uRamp,ivec2(i,int(vD.x+.5)),0).rgb; bool sn=mod(vD.x+.5,2.)>1.;
      o0=vec4(c,.55); o1=vec4(n*.5+.5,sn?.8:.5); o2=vec4(0.); }`, { uMap: { value: t }, uRamp: { value: ramp }, uKey: { value: new THREE.Vector3(0, 1, 0) } });
}
const quad = new THREE.PlaneGeometry(1, 1);
export function instanced(attrs, count) {
  const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('normal', quad.attributes.normal);
  for (const [k, [a, n]] of Object.entries(attrs)) g.setAttribute(k, new THREE.InstancedBufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), n));
  g.instanceCount = count; return g;
}
export const meshOf = (g, m, shadow = true) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.userData.shadow = shadow; return o; };

// ------------------------------------------------------------------ dots: bulbs, snow, smoke, sparks. Sizes in art pixels at the resting zoom.
export function dotMaterial(kind) {
  return mat(/* glsl */`
    in vec3 iP; in vec4 iD, iC; uniform float uTime, uPx, uWave, uGold, uBurst; uniform vec2 uRes; uniform vec3 uR, uU, uFrom;
    out vec2 vQ; flat out vec4 vC; flat out float vS; ${NOISE}
    void main(){ vec3 p=iP; float n=iD.x, br=1.; vec3 c=iC.rgb;
      ${{
        bulb: `float tw=.7+.3*sin(uTime*(1.2+iD.y*1.7)+iD.y*40.); float w=exp(-pow((iP.y-uWave)*1.15,2.)); br=mix(tw,1.,uGold)+w*3.2; c=mix(c,vec3(1.,.78,.32),max(uGold,min(1.,w))); n+=step(.5,w)*2.; `,
        snow: `float v=.55+iD.y*.5; p.y=mod(iP.y-uTime*v,14.)-4.5; p.x+=sin(uTime*.6+iD.z*20.)*.5+sin(uTime*.23)*.6; p.z+=cos(uTime*.5+iD.z*33.)*.5; float in_=step(max(abs(p.x),abs(p.z)),${S.toFixed(1)}); if(in_>.5&&p.y<.15) n=0.; if(in_<.5&&p.y<-3.) n*=step(-4.5+iD.y*2.,p.y); br=.55+.3*iD.y; `,
        smoke: `float a=fract(uTime*.16+iD.y); p=iP+vec3(a*a*1.1+sin(a*7.+iD.z*9.)*.12,a*2.5,a*.35); n=(3.+a*9.)*iD.x; vS=a; `,
        spark: `float a=uBurst-iD.y*.5; float l=clamp(a/2.6,0.,1.); p=iP+iC.w*vec3(cos(iD.z*6.283),iD.w,sin(iD.z*6.283))*(1.-exp(-a*2.2))*2.4+vec3(0.,-a*a*.42,0.); n=a<0.||l>=1.?0.:(l<.5?3.:2.); br=(1.-l)*2.2*(.6+.4*sin(a*26.+iD.z*50.)); `,
        mote: `float a=fract(uTime*.07*(1.+iD.z)+iD.y); p=iP+vec3(sin(uTime*.5+iD.z*30.)*.35,a*iD.w,cos(uTime*.4+iD.y*20.)*.3); br=sin(a*3.1416)*1.3; n*=step(.25,br); `,
      }[kind]}
      ${kind === 'smoke' ? '' : 'vS=br;'} vC=vec4(c,br);
      n=n<=0.?0.:max(1.,floor(n*max(1.,.034/uPx)+.5)); vQ=position.xy*n; vec4 q=projectionMatrix*viewMatrix*vec4(p,1.); float odd=mod(n,2.)*.5;
      gl_Position=n<=0.?vec4(9.,9.,9.,1.):vec4((floor(q.xy*uRes*.5)+odd+position.xy*n)/(uRes*.5),q.z,1.); vC.a=n; }`, /* glsl */`
    precision highp float; precision highp int; in vec2 vQ; flat in vec4 vC; flat in float vS; ${OUTS} ${NOISE}
    void main(){ float r=length(vQ), n=vC.a; ${kind === 'smoke'
      ? 'if(r>n*.5||bayer(gl_FragCoord.xy)<vS*1.15-.1) discard; o0=vec4(mix(vec3(.62,.66,.8),vec3(.86,.9,1.),step(0.,vQ.y+vQ.x*-.4)),0.); o1=vec4(.4,.9,.6,.5); o2=vec4(.025,.030,.045,1.);'
      : `if(n>2.5&&r>n*.5+.05) discard; ${kind === 'bulb' ? 'vec3 c=vC.rgb*(r<.8?1.5:1.)+(r<.8?.35:0.);' : 'vec3 c=vC.rgb;'} o0=vec4(0.,0.,0.,0.); o1=vec4(.5,1.,.5,.2); o2=vec4(c*vS*.25${kind === 'bulb' ? '*1.9' : kind === 'snow' ? '*.8' : ''},1.);`} }`,
  { uFrom: { value: new THREE.Vector3() } });
}

// ------------------------------------------------------------------ the full-screen passes
const FULL = 'out vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
const LIGHT = /* glsl */`
precision highp float; precision highp int; in vec2 vU; out vec4 o;
uniform sampler2D t0,t1,t2,tD,tS; uniform vec2 uRes, uHalf; uniform vec3 uPos,uR,uU,uF,uKey,uBack; uniform float uNear,uFar,uPx,uTime,uYaw,uZoom,uTall; uniform mat4 uSM;
uniform vec4 uLP[${LIGHTS}]; uniform vec3 uLC[${LIGHTS}];
${NOISE}
vec3 lin(vec3 c){ return c*c*(c*.3+.7); }
float lit(vec3 p,float b){ vec4 q=uSM*vec4(p,1.); if(any(greaterThan(abs(q.xyz-.5),vec3(.499)))) return 1.; return step(q.z-b,textureLod(tS,q.xy,0.).r); }
float gap(vec3 p){ vec2 q=vec2(dot(p,uR),dot(p,cross(uKey,uR))); return smoothstep(.46,.66,ns(q*.50+vec2(uTime*.03,2.)))*.7+smoothstep(.55,.72,ns(q*1.25-uTime*.04))*.3; }
vec3 night(vec2 n,vec2 fc){ // n: units from the middle of the picture
  float y=n.y/uTall; vec3 c=mix(vec3(.0085,.0155,.058),vec3(.0022,.0032,.017),smoothstep(-.5,.8,y));
  vec2 q=vec2(n.x+uYaw*3.,n.y);
  for(int i=0;i<3;i++){ float f=float(i); float b=uTall*(.16+.30*f+.19*f*(f-1.))+(ns(vec2(q.x*.21+f*9.+uTime*.02,uTime*.05+f*3.))-.5)*3.6+sin(q.x*.55+f*2.+uTime*.1)*.35; float up=n.y-b; float ray=ns(vec2(q.x*3.1+sin(up*.6)*.2,uTime*.22+f*5.))*.7+ns(vec2(q.x*7.3,uTime*.3+f))*.3; float k=smoothstep(-.10,.16,up)*exp(-max(up,0.)*(.95-.45*ray))*(.12+ray*ray*1.7)*smoothstep(.12,.5,ns(vec2(q.x*.17+f*4.,uTime*.03+7.))); c+=k*mix(vec3(.02,.36,.21),vec3(.24,.06,.46),smoothstep(.1,2.4,up))*(.62-.16*f); }
  vec2 fy=fc+vec2(floor(uYaw*3./(uPx*uZoom)),0.); vec2 sc=floor(fy/7.); float s=h1(sc); vec2 sp=mod(fy,7.); vec2 so=floor(vec2(h1(sc+3.),h1(sc+5.))*7.);
  if(s>.93&&all(equal(floor(sp),so))) c+=vec3(.7,.8,1.)*(.15+.6*h1(sc+9.))*(.6+.4*sin(uTime*(1.+s*2.)+s*90.))*smoothstep(-.35,.2,y);
  vec2 mc=n-vec2(-uTall*.36,uTall*.50); float mr=length(mc), R=uTall*.235;                     // the moon
  c+=vec3(.085,.125,.26)*exp(-max(mr-R,0.)*.62)*.55;
  if(mr<R){ float cr=smoothstep(.55,.62,ns(mc*1.5+4.))*.16+smoothstep(.6,.66,ns(mc*3.1))*.09; c=vec3(.93,.93,.86)*(.80-cr-.16*smoothstep(-.4,1.,(mc.x-mc.y)/R)); }
  float cl=0.; vec3 cc=vec3(0); for(int i=0;i<9;i++){ float f=float(i), h=-uTall*(.60+.13*f+.012*f*f); if(n.y>h+2.4) break; float t=h+(fb(vec2(q.x*(.30+.05*min(f,3.))+uTime*(.05+.02*f)+f*20.,f*3.))-.5)*3.2+abs(sin(q.x*.9+f*2.+uTime*.05))*.34+abs(sin(q.x*2.3+f*5.-uTime*.04))*.16; float in_=t-n.y; if(in_>0.){ float k=floor(clamp(in_*.8+bayer(fc)*.55,0.,2.99)); cc=mix(vec3(.026,.043,.140),vec3(.0045,.0075,.034),min(1.,k/2.))*(1.-.2*min(f,3.)); cl=1.; } }
  return mix(c,cc,cl);
}
void main(){
  ivec2 ip=ivec2(gl_FragCoord.xy); ivec2 mx=ivec2(uRes)-1; float d=texelFetch(tD,ip,0).r, range=uFar-uNear;
  vec4 g0=texelFetch(t0,ip,0), g1=texelFetch(t1,ip,0); vec3 em=texelFetch(t2,ip,0).rgb*4.;
  vec2 n=vU*2.-1.; vec3 org=uPos+uR*(n.x*uHalf.x)+uU*(n.y*uHalf.y); bool bg=d>.99999; float dist=bg?range:uNear+d*range;
  vec3 c;
  if(bg) c=night(n*uHalf*uZoom,gl_FragCoord.xy);
  else {
    vec3 p=org+uF*dist, N=normalize(g1.xyz*2.-1.); float kind=g1.a; vec3 a=lin(g0.rgb);
    float face=max(dot(N,-uF),.12), slope=uPx*2.2/face, dark=0., light=0.; vec3 around=vec3(0);
    for(int i=0;i<4;i++){ ivec2 q=clamp(ip+(i==0?ivec2(1,0):i==1?ivec2(-1,0):i==2?ivec2(0,1):ivec2(0,-1)),ivec2(0),mx); float dn=texelFetch(tD,q,0).r, dd=(dn-d)*range; vec4 m1=texelFetch(t1,q,0); vec3 m=normalize(m1.xyz*2.-1.);
      vec4 m0=texelFetch(t0,q,0); around+=(dn>.99999?g0.rgb:m0.rgb)*.25; dark=max(dark,step(slope+.17,dd)*(dn>.99999?.75:1.));
      light=max(light,step(.25,1.-dot(N,m))*step(abs(dd),slope+.12)*step(.02,dot(N-m,uKey+vec3(0.,.5,0.)))*step(.7,m0.a)); }
    float occ=0.; for(int i=0;i<14;i++){ float r=(i&1)==1?.7:.27, an=float(i)*.4488+.2; vec2 k=vec2(cos(an),sin(an))*r; float dn=textureLod(tD,vU+k/(uHalf*2.),0.).r; float dz=(d-dn)*range; vec3 v=uR*k.x+uU*k.y-uF*dz; occ+=max(dot(N,v)/length(v)-.14,0.)*smoothstep(r*3.2,r*1.1,abs(dz)); }
    float ao=1.-clamp(occ*.30,0.,.72)*(kind>.3&&kind<.9?.55:1.);
    float soft=kind>.3?1.:0., b=kind>.3&&kind<.9?.030:.0045; float sh=0.; vec3 sp=p+N*.05; for(int i=0;i<4;i++){ vec2 k=vec2(i&1,i>>1)*.07-.035; sh+=lit(sp+uR*k.x+uU*k.y,b)*.25; }
    float nl=dot(N,uKey), key=max(nl*mix(1.,.8,soft)+.2*soft,0.)*sh;
    a*=mix(1.,1.+(dot(g0.rgb-around,vec3(.5)))*.9,step(.2,g0.a));                                 // a little sharpening
    vec3 L=vec3(.27,.40,.84)*key*.92;
    L+=mix(vec3(.040,.030,.085),vec3(.052,.078,.215),N.y*.5+.5)*ao;
    L+=vec3(.20,.30,.62)*pow(1.-min(1.,face),2.)*max(dot(N,uBack)*.6+.4,0.)*.55*ao;               // cold light from the moon behind
    L+=vec3(.155,.135,.20)*max(dot(N,-uF),0.)*(1.-abs(N.y)*.85)*ao;                               // a little fill from where we stand
    for(int i=0;i<${LIGHTS};i++){ vec4 l=uLP[i]; vec3 v=l.xyz-p; float r2=dot(v,v); if(r2>l.w*l.w) continue; float r=sqrt(r2), f=1.-r2/(l.w*l.w); L+=uLC[i]*1.45*f*f/(1.+r2*1.15)*(max(dot(N,v/r),0.)*.85+.15+.12*soft)*ao; }
    L/=1.+.20*max(L.r,max(L.g,L.b));
    c=a*L*1.12;
    if(kind>.7){ float tw=h1(floor(p.xz*24.)+floor(p.y*24.)); if(tw>.985) c+=vec3(.5,.62,.9)*(key*.5+.06)*step(.2,sin(uTime*1.7+tw*4000.)); }
    c*=mix(vec3(1.),vec3(.16,.14,.30),dark*g0.a*.85); c*=1.+light*(1.-dark)*.55;
    float mx_=max(1.,max(em.r,max(em.g,em.b))); c+=lin(em/mx_)*mx_*1.6;
  }
  // moonbeams: walk along the view ray and add what the gaps let through
  float air=0.; float t0_=26., len=min(dist,t0_+34.)-t0_; if(len>0.){ float st=len/20.; for(int i=0;i<20;i++){ vec3 p=org+uF*(t0_+st*(float(i)+bayer(gl_FragCoord.xy))); float w=smoothstep(9.5,3.,length(p.xz))*smoothstep(-6.,-1.,p.y)*smoothstep(13.,6.,p.y); if(w>0.) air+=w*gap(p)*lit(p,.002)*st; } }
  c+=vec3(.10,.18,.42)*(1.-exp(-air*.15))*.80;
  o=vec4(c,1.);
}`;
const FINAL = /* glsl */`
precision highp float; precision highp int; in vec2 vU; out vec4 o; uniform sampler2D tC; uniform vec2 uRes; uniform float uTime; ${NOISE}
void main(){
  vec3 c=texelFetch(tC,ivec2(gl_FragCoord.xy),0).rgb, b=vec3(0);
  for(int l=1;l<6;l++){ vec2 s=exp2(float(l))/uRes; vec3 q=vec3(0); for(int k=0;k<8;k++){ float a=float(k)*.7854; q+=max(textureLod(tC,vU+vec2(cos(a),sin(a))*s*.75,float(l)).rgb-.42,0.); } b+=q/8.*(l<3?.17:.15); }
  c+=b; vec2 n=vU*2.-1.; c*=1.-.42*smoothstep(.65,1.5,length(n*vec2(.8,.85)));
  c=c*(1.+c*.10)/(1.+c*.60)*1.30; float g=dot(c,vec3(.3,.55,.15)); c=max(mix(vec3(g),c,1.14),0.);
  c=pow(c,vec3(1./2.2)); float k=30.; c=floor(c*k+bayer(gl_FragCoord.xy)*.9+.05)/k;
  o=vec4(c,1.);
}`;

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1); renderer.setClearColor(0, 0); renderer.info.autoReset = false;
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 90), sun = new THREE.OrthographicCamera(-10.5, 10.5, 10.5, -10.5, 1, 60);
  const near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false };
  const depth = (w, h) => { const t = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); t.minFilter = t.magFilter = THREE.NearestFilter; return t; };
  const G = new THREE.WebGLRenderTarget(4, 4, { count: 3, ...near, depthTexture: depth(4, 4) });
  const SH = new THREE.WebGLRenderTarget(1536, 1536, { ...near, depthTexture: depth(1536, 1536) });
  const C = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false });
  const lp = Array.from({ length: LIGHTS }, () => new THREE.Vector4(0, -99, 0, .01)), lc = Array.from({ length: LIGHTS }, () => new THREE.Vector3());
  const light = mat(FULL, LIGHT, { t0: { value: G.textures[0] }, t1: { value: G.textures[1] }, t2: { value: G.textures[2] }, tD: { value: G.depthTexture }, tS: { value: SH.depthTexture }, uHalf: { value: new THREE.Vector2() }, uPos: { value: new THREE.Vector3() }, uKey: { value: new THREE.Vector3() }, uBack: { value: new THREE.Vector3() }, uNear: { value: 1 }, uFar: { value: 90 }, uYaw: { value: 0 }, uZoom: { value: 1 }, uTall: { value: 9 }, uSM: { value: new THREE.Matrix4() }, uLP: { value: lp }, uLC: { value: lc } }, { depthTest: false, depthWrite: false });
  const final = mat(FULL, FINAL, { tC: { value: C.texture } }, { depthTest: false, depthWrite: false });
  const fsq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), light), fs = new THREE.Scene(), fc = new THREE.Camera(); fsq.frustumCulled = false; fs.add(fsq);
  const view = { yaw: .785, pitch: .47, half: 9.4, y: 1.15, x: 0, bob: 0 }; let W = 4, H = 4;
  return {
    renderer, scene, cam, view, lp, lc, light, keys: [],
    resize(w, h) { W = w & ~1; H = h & ~1; renderer.setSize(W, H, false); G.setSize(W, H); C.setSize(W, H); U.uRes.value.set(W, H); },
    render() {
      const v = view, asp = W / H, hy = v.half, hx = hy * asp, px = hy * 2 / H; U.uPx.value = px; U.uG.value = 2 ** Math.round(Math.log2(1.1 / px));
      const cp = Math.cos(v.pitch), sp = Math.sin(v.pitch), dir = new THREE.Vector3(Math.sin(v.yaw) * cp, sp, Math.cos(v.yaw) * cp);
      cam.left = -hx; cam.right = hx; cam.top = hy; cam.bottom = -hy; cam.updateProjectionMatrix();
      cam.position.copy(dir).multiplyScalar(44); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
      const e = cam.matrixWorld.elements; U.uR.value.set(e[0], e[1], e[2]); U.uU.value.set(e[4], e[5], e[6]); U.uF.value.set(-e[8], -e[9], -e[10]);
      const lift = Math.round((v.y * cp + v.bob) / px) * px, slide = Math.round(v.x / px) * px; // the picture only ever shifts by whole pixels
      cam.position.addScaledVector(U.uU.value, lift).addScaledVector(U.uR.value, slide); cam.updateMatrixWorld();
      // the block stands on a turntable: light comes from the same side of the picture whichever way it is turned
      const key = new THREE.Vector3(-.62, .78, .42).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), v.yaw), back = new THREE.Vector3(-.4, .45, -.8).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), v.yaw);
      sun.position.copy(key).multiplyScalar(30).add(new THREE.Vector3(0, 1.4, 0)); sun.lookAt(0, 1.4, 0); sun.updateMatrixWorld(); sun.updateProjectionMatrix();
      const u = light.uniforms; u.uKey.value.copy(key); u.uBack.value.copy(back); for (const m of this.keys) m.uniforms.uKey.value.copy(key);
      u.uSM.value.makeTranslation(.5, .5, .5).multiply(new THREE.Matrix4().makeScale(.5, .5, .5)).multiply(sun.projectionMatrix).multiply(sun.matrixWorldInverse);
      u.uHalf.value.set(hx, hy); u.uPos.value.copy(cam.position); u.uYaw.value = v.yaw; u.uTall.value = 8.5; u.uZoom.value = (v.base || hy) / hy;
      renderer.info.reset();
      const hide = []; scene.traverse((o) => { if (o.isMesh && !o.userData.shadow && o.visible) { o.visible = false; hide.push(o); } });
      U.uShadow.value = 1; renderer.setRenderTarget(SH); renderer.clear(); renderer.render(scene, sun); U.uShadow.value = 0; for (const o of hide) o.visible = true;
      renderer.setRenderTarget(G); renderer.clear(); renderer.render(scene, cam);
      fsq.material = light; renderer.setRenderTarget(C); renderer.render(fs, fc);
      fsq.material = final; renderer.setRenderTarget(null); renderer.render(fs, fc);
    },
  };
}
