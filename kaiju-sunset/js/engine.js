// The picture: everything is drawn once into a small buffer (colour, normal, glow, depth),
// then one full-screen pass lights it, inks it and puts the evening around it.
// The canvas has few pixels and is enlarged by whole device pixels, so every pixel stays square.
// The approach (small canvas, pixel-snapped foliage, inked edges, light shafts, dither) was learned from github.com/aimrdy/pixel-worlds, MIT. The code here is our own.
import * as THREE from '../vendor/three.module.js';

export const S = 5.6, DEEP = 3.0, LIGHTS = 24, CAVES = 4, BONES = 26, BAY = 1.9; // the harbour is the corner x > BAY, z < -BAY

export const U = {
  uTime: { value: 0 }, uRes: { value: new THREE.Vector2(640, 360) }, uPx: { value: 0.04 }, uG: { value: 32 }, uShadow: { value: 0 },
  uR: { value: new THREE.Vector3() }, uU: { value: new THREE.Vector3() }, uF: { value: new THREE.Vector3() },
  uCharge: { value: 0 }, uHeart: { value: 1 }, uWade: { value: new THREE.Vector4(0, 0, 0, 0) }, uTV: { value: new THREE.Vector4(0, 0, 0, 0) }, uLights: { value: 1 },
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
layout(location=1) out vec4 o1; // world normal, kind: .5 foliage or puff, .3 skin of the giants, 0 the rest
layout(location=2) out vec4 o2; // glow / 4
`;
const mat = (vs, fs, uniforms = {}, o = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: Object.assign({}, U, uniforms), side: THREE.DoubleSide, ...o });

// ------------------------------------------------------------------ solid things
// Surface detail is computed on a grid of texels that follows the zoom, so a texel is always about one art pixel.
export const M = { flat: 0, wood: 1, stone: 2, grass: 3, tile: 4, bark: 5, glow: 6, ice: 7, brick: 8, side: 10, ground: 11, fall: 12, cloth: 13, fire: 14, facade: 15, water: 16, tv: 17, train: 18, sign: 19, hero: 20, kaiju: 21, spine: 22, heart: 23 };
const VS = {
  solid: /* glsl */`in vec3 aL, aO, aC; in vec4 aM; void main(){ vL=aL; vO=aO; vC=aC; vM=aM; vB=vec4(0.); vN=mat3(modelMatrix)*normal; vec4 w=modelMatrix*vec4(position,1.);`,
  skin: /* glsl */`in vec3 aL, aO, aC; in vec4 aM, aB, aW; uniform mat4 uB[${BONES}]; void main(){ vL=aL; vO=aO; vC=aC; vM=aM; vB=vec4(0.);
      mat4 k=uB[int(aB.x+.5)]*aW.x+uB[int(aB.y+.5)]*aW.y+uB[int(aB.z+.5)]*aW.z+uB[int(aB.w+.5)]*aW.w; vN=mat3(modelMatrix)*(mat3(k)*normal); vec4 w=modelMatrix*vec4((k*vec4(position,1.)).xyz,1.);`,
  chunk: /* glsl */`in vec3 iP, iS, iT; in vec4 iQ, iC, iB; vec3 rot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); } void main(){
      vec3 l=position*iS; vL=iP+l; vO=normal; vC=iC.rgb; vec3 f=iP+normal*iS*.5; bool outer=abs(normal.x)>.5?abs(f.x)>iB.x*.5-.01:abs(normal.z)>.5?abs(f.z)>iB.z*.5-.01:normal.y>.5&&f.y>iB.y-.01;
      vM=vec4(iB.w<-1.5?19.:iB.w<0.?0.:15.,iB.w<-1.5?.95:iB.w,iC.a,.8); vB=vec4(iB.xyz,outer?1.:0.); vN=rot(iQ,normal); vec4 w=vec4(rot(iQ,l)+iT,1.);`,
};
export function solidMaterial(kind, ground, own = {}) {
  return mat(/* glsl */`out vec3 vL, vO, vN, vW; flat out vec3 vC; flat out vec4 vM, vB; ${VS[kind]} vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  /* glsl */`
    precision highp float; precision highp int;
    in vec3 vL, vO, vN, vW; flat in vec3 vC; flat in vec4 vM, vB;
    uniform float uTime, uG, uShadow, uCharge, uHeart, uLights, uClip, uEdge; uniform vec4 uWade, uTV; uniform sampler2D uGround; uniform vec4 uCave[${CAVES}]; uniform float uCaveF[${CAVES}];
    ${OUTS} ${NOISE}
    void main(){
      int m=int(vM.x+.5); float seed=vM.z; vec3 a=abs(vO), c=vC, N=normalize(vN), glow=vec3(0); float kind=0., ink=vM.w;
      if(!gl_FrontFacing) N=-N; if(vW.y<uClip||max(abs(vW.x),abs(vW.z))>uEdge) discard;
      vec2 u=a.y>a.x&&a.y>a.z?vL.xz:a.x>a.z?vL.zy:vL.xy; bool top=a.y>a.x&&a.y>a.z;
      vec2 t=(floor(u*uG)+.5)/uG; float e=1./uG, g0=h1(floor(u*uG)+seed*7.);
      if(m==0||m==13) c*=.94+.08*g0;
      else if(m==1){ float row=floor(t.y/.19), f=fract(t.y/.19); float v=.82+.24*h1(vec2(row,seed)); if(f<e/.19) v*=.6; if(mod(t.x+row*.41+seed,1.25)<e) v*=.7; c*=v; }
      else if(m==2){ vec2 q=t*vec2(3.1,3.8); float d1=9.,d2=9.,id=0.; for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){ vec2 g=floor(q)+vec2(i,j); vec2 o=g+.5+(vec2(h1(g+seed),h1(g+31.+seed))-.5)*.7; float d=length((q-o)*vec2(.9,1.15)); if(d<d1){d2=d1;d1=d;id=h1(g+5.);}else d2=min(d2,d);} c*=(d2-d1<.13?.55:.8+.34*id)*(.95+.08*g0); }
      else if(m==3){ c*=.86+.2*ns(t*6.)+.1*g0; }
      else if(m==4){ float r=floor(t.y/.11); float x=t.x/.13+mod(r,2.)*.5; float v=.84+.26*h1(vec2(floor(x),r+seed)); if(fract(t.y/.11)<e/.11*1.1) v*=.62; c*=v; }
      else if(m==5){ c*=ns(vec2(t.x*9.,t.y*2.2)+seed)>.56?.7:.92+.2*h1(floor(vec2(t.x*uG,t.y*uG*.3))); }
      else if(m==6){ glow=c*vM.y*uLights; }
      else if(m==7){ float v=ns(t*3.+seed); c=mix(c*.86,min(c*1.25+.12,vec3(1.)),step(.6,v)*.8); glow=c*vM.y*.55; }
      else if(m==8){ float r=floor(t.y/.10); float x=t.x/.22+mod(r,2.)*.5; float v=.8+.32*h1(vec2(floor(x),r+seed)); if(fract(t.y/.10)<e/.10||fract(x)<e/.22) c*=.62; else c*=v; }
      else if(m==10){ // the cut earth: x along the side, y down; at the harbour it is the sea seen through glass
        int f=int(seed+.5); vec2 q=vL.xy; float y=t.y, x=t.x+seed*17.; bool cut=false;
        for(int i=0;i<${CAVES};i++) if(int(uCaveF[i]+.5)==f&&uCaveF[i]>-.5){ vec4 k=uCave[i]; vec2 b=k.zw*.5, w=abs(t-k.xy); float r=min(b.x,b.y)*.45;
          float d=length(max(w-b+r,0.))-r+min(max(w.x-b.x+r,w.y-b.y+r),0.)+(ns(t*5.+seed)-.5)*.10; if(d<0.) discard; if(d<.10) cut=true; }
        float bay=f==1?t.x-${BAY.toFixed(2)}:f==2?-t.x-${BAY.toFixed(2)}:-9., bed=-1.35+(ns(vec2(x*1.1,3.))-.5)*.5+.9*smoothstep(.5,-.05,bay);
        if(bay>0.&&y>bed){ if(y>-.16) discard; float dp=(-y-.16)/1.3; c=mix(vec3(.13,.36,.46),vec3(.05,.13,.27),clamp(floor(dp*5.+bayer(gl_FragCoord.xy)*.8)/5.,0.,1.)); if(ns(vec2(x*2.3+y*1.6-uTime*.1,uTime*.15))>.66&&dp<.7) c*=1.35; if(y>-.16-e*2.) c=vec3(.75,.80,.74);
          vec2 sw=vec2(x*1.+(f==1?uTime:-uTime)*.22,y*2.6); vec2 sc=floor(sw); vec2 sq=(fract(sw)-.5-(vec2(h1(sc),h1(sc+4.))-.5)*.5)*vec2(1.,.62); if(h1(sc+8.)>.55&&abs(sq.x)<.075&&abs(sq.y)<.038*(1.-sq.x*(f==1?5.:-5.))) c=vec3(.95,.60,.34); glow=c*.10; }
        else { float w1=(ns(vec2(x*.9,1.))-.5)*.4, w2=(ns(vec2(x*.7,5.))-.5)*.5, w3=(ns(vec2(x*.6,9.))-.5)*.5;
          vec3 z; if(y>-.16) z=vec3(.42,.40,.46); else if(y>-.26) z=vec3(.62,.56,.56); else if(y>-.62+w1) z=vec3(.52,.36,.33); else if(y>-1.35+w2) z=vec3(.70,.44,.33); else if(y>-1.47+w2) z=vec3(.90,.64,.42); else if(y>-2.2+w3) z=vec3(.52,.34,.40); else z=vec3(.33,.25,.42);
          float g=ns(t*vec2(3.,7.)+seed*9.), s=h1(floor(u*uG)+seed); z*=g>.63?1.18:g<.33?.8:1.; z*=s>.93?1.22:s<.07?.78:1.;
          vec2 pq=vec2(x,y)*vec2(1.7,2.3), pg=floor(pq); vec2 po=pg+.5+(vec2(h1(pg),h1(pg+9.))-.5)*.5; vec2 pd=(pq-po)*vec2(1.,1.2); float pr=.13+.2*h1(pg+3.);
          if(y<-.7&&h1(pg+17.)>.5&&length(pd)<pr) z=mix(z*1.35+.05,vec3(.62,.55,.62),.45)*(pd.y>pr*.3?1.2:pd.y<-pr*.35?.7:1.);
          c=cut?vec3(.20,.14,.22):z; if(cut) ink=0.; } }
      else if(m==11){ c=texture(uGround,vec2(vL.x,vL.z)/${(S * 2).toFixed(1)}+.5).rgb; ink=.5; }
      else if(m==12){ float k=ns(vec2(t.x*13.,t.y*2.4+floor(uTime*24.)/24.*7.)); float s=ns(vec2(t.x*7.+4.,t.y*1.1+uTime*4.4)); c=k>.62?vec3(1.,.95,.90):s>.5?vec3(.50,.72,.78):vec3(.20,.42,.56); if(k<.24&&s<.6) discard; glow=c*.18; ink=.15; }
      else if(m==14){ vec2 q=vec2(t.x,t.y+.5*vM.y)/vM.y; float k=ns(vec2(t.x*9.,t.y*6.-floor(uTime*14.)/14.*5.)+seed)*.75+(1.-q.y)*.85-abs(q.x)*1.1; if(k<.62) discard; c=k>1.12?vec3(1.,.90,.50):k>.86?vec3(1.,.60,.16):vec3(.92,.28,.10); glow=c*1.35; ink=0.; }
      else if(m==15){ // a building: storeys and windows, or raw concrete where it broke
        int st=int(vM.y+.5); if(vB.w<.5){ float fl=fract(t.y/.26); c=vec3(.40,.34,.36)*(.8+.3*g0); if(fl<.16) c=vec3(.66,.58,.55); if(h1(floor(t*9.)+seed)>.86) c=vec3(.55,.26,.18); }
        else if(top){ vec2 q=vB.xz*.5-abs(t); float d=min(q.x,q.y); c=d<.05?c*1.12:mix(c,vec3(.46,.44,.50),.6)*(.9+.12*g0); if(d>.05&&d<.05+e) c*=.55; }
        else { float hw=(a.x>a.z?vB.z:vB.x)*.5, x=t.x+hw, wd=st==1?.30:.19, n=floor(hw*2./wd+.01); wd=hw*2./n; vec2 cell=vec2(floor(x/wd),floor(t.y/.26)), q=vec2(fract(x/wd),fract(t.y/.26)); float r=h1(cell+seed*3.1+(a.x>a.z?17.:0.)+(vO.x+vO.z>0.?5.:0.));
          bool win=st==1?q.x>.14&&q.x<.86&&q.y>.40&&q.y<.90:st==2?q.x>.09&&q.y>.10:q.x>.2&&q.x<.82&&q.y>.28&&q.y<.80; bool shop=t.y<.26; vec3 wall=c*(.95+.07*g0);
          if(st==1&&q.y<.34){ wall=c*1.10; if(q.y>.27) wall=c*.62; if(r>.62&&q.x>.3&&q.x<.62&&q.y<.24&&q.y>.05) wall=vec3(h1(cell),h1(cell+2.),h1(cell+4.))*.6+.3; } if(st==0&&q.y<.08) wall*=.72; if(st==3){ float br=floor(t.y/.065); if(fract(t.y/.065)<e/.065||fract(t.x/.14+mod(br,2.)*.5)<e/.14) wall*=.72; }
          if(shop){ win=q.y>.12&&q.y<.66&&q.x>.06&&q.x<.94; if(q.y>.70&&q.y<.95) wall=mod(floor(x/.0625),2.)>.5?vec3(.86,.26,.20):vec3(.95,.90,.84); }
          if(win){ bool lit=r>(shop?.12:.48); if(lit){ vec3 L=r>.9?vec3(1.,.94,.80):vec3(1.,.72,.34); if(q.y<.46&&!shop) L*=.86; c=L*.8; glow=L*(shop?.95:.80)*uLights; } else { c=mix(vec3(.13,.17,.30),vec3(.62,.36,.34),clamp(floor((q.y+q.x*.4+ns(vec2(x*2.,t.y*1.5)+seed)*.8-.7)*3.)/3.,0.,1.)); if(st==2) c=mix(c,vec3(.98,.56,.30),step(.60,ns(vec2(x*1.4+t.y*.8,t.y*1.2)+seed))*.75); } } else c=wall; } ink*=.9; }
      else if(m==16){ vec2 p=(floor(vW.xz*uG)+.5)/uG; float w=ns(p*vec2(3.,3.)+vec2(uTime*.35,uTime*.2)), w2=ns(p*vec2(6.,6.)-uTime*.45); c=mix(vec3(.10,.27,.38),vec3(.18,.42,.50),step(.52,w)); if(w*.6+w2*.4>.66) c=vec3(.98,.70,.48);
        float d=length(p-uWade.xy); float rg=abs(fract(d*1.6-uTime*.9)-.5); if(d<uWade.z+1.6&&uWade.w>.05){ if(d<uWade.z+(w2-.5)*.4) c=vec3(.92,.90,.90); else if(rg<.10*uWade.w&&w2>.35) c=vec3(.88,.84,.82); }
        N=normalize(vec3((w-.5)*.5,1.,(w2-.5)*.5)); ink=.2; }
      else if(m==17){ vec2 q=vec2(t.x,t.y)/vec2(vM.y,vM.y*.66); vec3 L=mix(vec3(1.,.56,.26),vec3(.50,.26,.56),clamp(q.y+.5,0.,1.)); float hx=uTV.x, kx=uTV.y, si=kx>hx?1.:-1., bx=floor(q.x*13.);                 // the evening news, live
        if(q.y<-.24+.26*h1(vec2(bx,3.))) L=h1(floor(q*vec2(39.,26.)))>.72?vec3(1.,.78,.40):vec3(.26,.18,.36);
        vec2 p=vec2(q.x-kx,q.y*.66+.03)*vec2(si,1.); if(length(p/vec2(.085,.125))<1.||length((p-vec2(-.045,.135))/vec2(.075,.05))<1.||(p.x>.04&&p.x<.24&&abs(p.y+.10)<(.24-p.x)*.22)) L=p.x<-.03&&p.y<.09?vec3(1.,.80,.46):vec3(.14,.50,.44); else if(p.x>.05&&p.x<.125-p.y*.2&&p.y>-.05&&p.y<.15&&fract(p.y*20.)>.35) L=vec3(1.,.44,.26); if(length(p-vec2(-.06,.15))<.013) L=vec3(1.,.95,.3);
        p=vec2(q.x-hx,q.y*.66+.03)*vec2(si,1.); if(length(p-vec2(0.,.155))<.036) L=p.x>.0?vec3(.4,.95,1.):vec3(.97,.97,1.); else if(abs(p.x)<.042&&abs(p.y-.055)<.07) L=abs(p.x)<.016?vec3(.97,.97,1.):vec3(.20,.30,.80); else if(abs(p.x)<.046&&p.y<-.01&&p.y>-.13) L=p.y<-.07?vec3(.95,.24,.16):vec3(.92,.92,1.); else if(p.x<-.02&&p.x>-.17&&abs(p.y-.115+p.x*.25)<.017) L=vec3(.95,.24,.16);
        if(uTV.z>.02&&abs(q.y-.08)<.05*uTV.z&&q.x>min(hx,kx)&&q.x<max(hx,kx)) L=vec3(1.,.97,.86); if(uTV.w>.5&&length(vec2(q.x-kx,q.y*.66))<.26) L=vec3(1.,.86,.46); if(q.y<-.37) L=h1(vec2(floor(q.x*30.+floor(uTime*6.)),floor(q.y*26.)))>.45&&q.y>-.47?vec3(1.,.95,.9):vec3(.80,.16,.16); if(fract(t.y*uG*.5)<.5) L*=.90; c=L; glow=L*.9; ink=0.; }
      else if(m==18){ c*=.95+.06*g0; if(!top){ if(t.y>.02&&t.y<.13&&fract(t.x/.15)>.22){ c=vec3(1.,.86,.56); glow=c*.9*uLights; if(fract(t.x/.15)>.5&&fract(t.x/.15)<.8&&t.y<.09&&h1(vec2(floor(t.x/.15),seed))>.4){ c=vec3(.2,.16,.26); glow=vec3(0.); } } else if(t.y<-.03&&t.y>-.08) c=vC.gbr*.5+vec3(.45,.1,.05); } else c=vec3(.62,.62,.68); }
      else if(m==19){ vec2 k=floor(u*uG), g=floor(k/5.), q=k-g*5.; bool on=q.x>0.&&q.y>0.&&(q.x>3.||q.y>3.||h1(g*3.1+q*1.7+seed)>.36)&&h1(g+seed*3.)>.1&&!top; float v=dot(vC,vec3(.33)); c=on?(vM.y<.01?c:mix(vec3(1.,.97,.90),vec3(.16,.06,.14),step(.66,v))):vM.y<.01?vec3(1.,.93,.80):c; glow=c*vM.y*uLights*(on?1.05:.8); } // a shop sign, in no language
      else if(m==20){ // the hero: painted by where the point sits on the standing figure, arms stretched out
        vec3 p=(floor(vL*uG)+.5)/uG; float ax=abs(p.x), y=p.y; const vec3 W=vec3(.94,.94,.98),V=vec3(.15,.22,.58),R=vec3(.90,.21,.15),G=vec3(1.,.76,.28); kind=.3; c=W;
        if(ax>.62&&y>2.5){ c=ax<.80?W:ax<1.26?V:ax<1.32?G:ax<1.76?R:ax<1.81?G:R; if(ax>1.32&&ax<1.80&&vO.y>.55) c=W; if(ax>.80&&ax<1.26&&vO.y>.75) c=W; }
        else if(y>3.24){ if(vO.z<-.1&&y<3.72) c=V; if(ax<.045&&y>3.6) c=R; }
        else if(y>1.86){ float v=.07+.36*smoothstep(2.12,3.0,y); if(vO.z<0.) v=.05+.5*smoothstep(2.75,3.1,y); c=ax<v?W:V; if(abs(ax-v)<.026&&y>2.12) c=G; if(ax<.035&&y<2.58&&y>2.14&&vO.z>0.) c=W*.80; if(y<2.12) c=y>2.00?R:V; if(abs(y-2.12)<.02||abs(y-2.0)<.02) c=G; }
        else { c=ax>.27?V:W; if(y>1.60&&ax<.27) c=V; if(y<1.18) c=W; if(y<.96) c=R; if(abs(y-.95)<.035) c=G; if(y<.96&&vO.z>.75&&y>.3) c=W; if(y<.07) c=vec3(.16,.14,.24); }
        c*=.97+.05*g0; }
      else if(m==21){ // the monster: belly plates in front and below, scales everywhere else
        vec3 p=(floor(vL*uG)+.5)/uG; kind=.3; float ax=abs(p.x), b=vO.z*.9-vO.y*.25; bool belly=(p.z>-.2&&b>.42+ns(p.xy*5.)*.12&&ax<.52-.12*smoothstep(1.9,2.8,p.y)&&p.y>.72&&p.y<2.86)||(p.z<-.55&&vO.y<-.45)||(p.z>.62&&p.y<3.04&&p.y>2.7&&vO.y<-.25&&ax<.3);
        if(belly){ float k=p.z<-.55?p.z:p.y-ax*.12; c=vec3(.97,.76,.44)*(.92+.1*g0); float f=fract(k/.19); if(f<e/.19*1.2) c*=.58; else if(f>.72) c*=1.07; }
        else { vec2 q=a.x>.62?p.zy:a.y>.62?p.xz:p.xy; vec2 s=vec2(q.x+q.y*1.15,q.y*1.15-q.x)/.19; float id=h1(floor(s)+3.); vec2 f=fract(s); c=mix(vec3(.13,.38,.42),vec3(.25,.60,.52),smoothstep(-.7,.8,vO.z*.7-vO.y*.6+.1)); c*=.88+.24*id; if(min(f.x,f.y)<.20) c*=.76; else if(max(f.x,f.y)>.80) c*=1.10; if(ns(p.zy*2.1+p.x)>.64) c=mix(c,vec3(.44,.24,.46),.55); if(p.y>3.0&&p.z>.95) c*=1.12; } }
      else if(m==22){ float w=clamp(uCharge*1.7-(3.2-vL.y)*.22*(1.-uCharge),0.,1.); float v=ns(t*7.+seed); c=mix(vec3(.80,.26,.24),vec3(1.,.55,.30),step(.55,v)); vec3 h=mix(vec3(1.,.30,.42),vec3(1.,.72,.50),step(.5,v)); c=mix(c,h,w); glow=c*(.22+2.0*w*(.85+.15*sin(uTime*24.))); kind=.3; }
      else if(m==23){ glow=c*vM.y*uHeart; }
      if(m!=6&&m!=23&&m!=19&&vM.x<20.&&vM.y>0.&&m==0) glow=c*vM.y;
      o0=vec4(c,ink); o1=vec4(N*.5+.5,kind); o2=vec4(glow*.25,1.);
    }`, { uGround: { value: ground }, uClip: { value: -99 }, uEdge: { value: 99 }, ...own });
}

// ------------------------------------------------------------------ foliage: small cards that face the viewer
function drawAtlas(N) { // four clumps of leaves, shade in red
  const d = new Uint8Array(N * 4 * N * 4), k = N / 16; let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let c = 0; c < 4; c++) for (let n = 0; n < 26; n++) {
    const a = r() * 6.283, q = Math.sqrt(r()) * 5.6 * k, l = (.8 + r() * 1.1) * k, v = 90 + r() * 150, x0 = N / 2 + Math.cos(a) * q, y0 = N / 2 + Math.sin(a) * q;
    for (let y = Math.floor(y0 - l); y <= y0 + l; y++) for (let x = Math.floor(x0 - l); x <= x0 + l; x++) { if (x < 0 || y < 0 || x >= N || y >= N || Math.abs(x + .5 - x0) + Math.abs(y + .5 - y0) > l * 1.35) continue; const o = (y * N * 4 + c * N + x) * 4; d[o] = v; d[o + 3] = 255; }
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
    in vec3 iP, iN; in vec4 iD; uniform float uTime, uPx, uShadow; uniform vec2 uRes; uniform vec3 uR, uU; out vec2 vT; out vec3 vN; flat out vec3 vD;
    void main(){ vec2 q=position.xy; float k=floor(fract(iD.z)*4.+.01), cell=floor(iD.z); vT=vec2((cell+q.x+.5)/4.,q.y+.5); float a=k*1.5707963; q=vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a));
      float w=sin(uTime*1.3+iP.x*.8+iP.z*.6)*.5+sin(uTime*2.1+iP.y*1.7)*.3; vec3 c=iP+vec3(w*.03,0.,w*.02)*smoothstep(0.,1.,iP.y); vN=iN; vD=vec3(iD.x,iD.w,iD.y);
      if(uShadow>.5) gl_Position=projectionMatrix*viewMatrix*vec4(iP+(uR*q.x+uU*q.y)*iD.y,1.);
      else { vec4 p=projectionMatrix*viewMatrix*vec4(c,1.); float n=max(2.,floor(iD.y/uPx*.5+.5)*2.); gl_Position=vec4((floor(p.xy*uRes*.5+.5)+q*n)/(uRes*.5),p.z,1.); } }`, /* glsl */`
    precision highp float; in vec2 vT; in vec3 vN; flat in vec3 vD; uniform sampler2D uMap, uRamp; uniform vec3 uKey; ${OUTS}
    void main(){ vec4 t=texture(uMap,vT,-.4); if(t.a<.5) discard; vec3 n=normalize(vN); float l=dot(n,uKey)*.34+n.y*.2+.42+vD.y; int i=int(clamp(floor((l+(t.r-.55)*.62)*5.),0.,4.));
      o0=vec4(texelFetch(uRamp,ivec2(i,int(vD.x+.5)),0).rgb,.55); o1=vec4(n*.5+.5,.5); o2=vec4(0.); }`, { uMap: { value: t }, uRamp: { value: ramp }, uKey: { value: new THREE.Vector3(0, 1, 0) } });
}
const quad = new THREE.PlaneGeometry(1, 1), cube = new THREE.BoxGeometry(1, 1, 1);
export function instanced(attrs, count, base = quad, dynamic = false) {
  const g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('normal', base.attributes.normal);
  for (const [k, [a, n]] of Object.entries(attrs)) { const b = new THREE.InstancedBufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), n); if (dynamic) b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); }
  g.instanceCount = count; return g;
}
export const boxes = (attrs, count) => instanced(attrs, count, cube, true);
export const meshOf = (g, m, shadow = true) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.userData.shadow = shadow; return o; };

// ------------------------------------------------------------------ puffs: smoke, dust, fire, splashes, sparks. iP centre, iD size, age 0..1, kind, seed; iC colour
export const puffMaterial = () => mat(/* glsl */`
    in vec3 iP; in vec4 iD; in vec3 iC; uniform float uPx, uShadow; uniform vec2 uRes; uniform vec3 uR, uU, uF; out vec2 vQ; flat out vec4 vD; flat out vec3 vC, vR, vU, vF; flat out float vN;
    void main(){ vQ=position.xy*2.; vD=iD; vC=iC; vR=uR; vU=uU; vF=uF; float n=iD.x<=0.?0.:max(1.,floor(iD.x/uPx+.5)); vN=n; vec4 p=projectionMatrix*viewMatrix*vec4(iP-uF*(iD.z>2.5?3.2:0.),1.);
      gl_Position=n<=0.?vec4(9.,9.,9.,1.):uShadow>.5?projectionMatrix*viewMatrix*vec4(iP+(uR*position.x+uU*position.y)*iD.x*.8,1.):vec4((floor(p.xy*uRes*.5)+mod(n,2.)*.5+position.xy*n)/(uRes*.5),p.z,1.); }`, /* glsl */`
    precision highp float; precision highp int; in vec2 vQ; flat in vec4 vD; flat in vec3 vC, vR, vU, vF; flat in float vN; uniform float uTime; ${OUTS} ${NOISE}
    void main(){ int k=int(vD.z+.5); float a=vD.y, n=vN; vec2 q=vQ; float r=length(q), an=atan(q.y,q.x);
      if(k==2){ if(n>2.5&&r>1.02) discard; o0=vec4(0.); o1=vec4(.5,1.,.5,.5); o2=vec4(vC*(1.5-a)*.4,1.); return; }                       // spark
      if(k==3){ float w=1.-a*.8; vec2 b=abs(q), d=abs(vec2(q.x+q.y,q.x-q.y))*.7071; float s=max(1.-b.x*(1.+b.y*9.)-b.y*.76,1.-b.y*(1.+b.x*9.)-b.x*.76); s=max(s,max(1.-d.x*(1.+d.y*12.)-d.y*1.25,1.-d.y*(1.+d.x*12.)-d.x*1.25)); if(s<1.-w*.72) discard; o0=vec4(0.); o1=vec4(.5,1.,.5,.5); o2=vec4(mix(vC,vec3(1.),step(1.-w*.45,s))*.75,1.); return; } // the flash of a blow
      float edge=.80+.20*sin(an*3.+vD.w*20.)*.5+.16*(ns(vec2(an*1.6+vD.w*30.,a*3.))-.5)*2.; float hole=ns(q*2.1+vD.w*40.)*.75+ns(q*4.7+vD.w*17.)*.25;
      if(r>edge||hole<a*a*1.15-.12) discard; vec3 sn=vec3(q,sqrt(max(0.,1.-r*r*.9))); vec3 N=normalize(vR*sn.x+vU*sn.y-vF*sn.z); float l=q.y*.5-q.x*.34+(hole-.5)*.5; vec3 c=vC*(l>.18?1.12:l>-.22?1.:.80), g=vec3(0.);
      if(k==1){ float h=1.25-a*2.1-r*.45+(hole-.5)*.7; if(h>.05){ c=h>.75?vec3(1.,.95,.70):h>.45?vec3(1.,.70,.24):h>.2?vec3(.96,.36,.12):vec3(.52,.13,.12); g=c*(h>.45?1.5:h>.2?1.05:.6); } }
      o0=vec4(c,.35); o1=vec4(N*.5+.5,.5); o2=vec4(g*.25,1.); }`);

// ------------------------------------------------------------------ beams: a strip that faces the viewer, from uA to uE
export const beamMaterial = (hot, edge) => mat(/* glsl */`
    uniform vec3 uA, uE, uF; uniform float uW; out vec2 vQ; out float vLen; void main(){ vec3 d=uE-uA, s=normalize(cross(d,uF)); vLen=length(d); vQ=vec2(position.x+.5,position.y*2.); vec3 p=uA+d*(position.x+.5)+s*position.y*2.*uW; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, /* glsl */`
    precision highp float; precision highp int; in vec2 vQ; in float vLen; uniform float uTime, uW, uG; uniform vec3 uHot, uEdge; ${OUTS} ${NOISE}
    void main(){ float x=floor(vQ.x*vLen*uG*.5)/(uG*.5), y=floor(vQ.y*uW*uG+.5)/(uW*uG), T=floor(uTime*24.)/24.; float w=.62+.38*ns(vec2(x*2.6-T*16.,T*3.))-.18*ns(vec2(x*7.-T*30.,9.)); float r=abs(y)/w; if(r>1.) discard; if(r>.78&&ns(vec2(x*5.-T*22.,y*4.))>.55) discard;
      vec3 c=r<.30?vec3(1.):r<.66?uHot:uEdge; o0=vec4(0.); o1=vec4(.5,1.,.5,0.); o2=vec4(c*(r<.30?.42:r<.66?.36:.30),1.); }`, { uA: { value: new THREE.Vector3() }, uE: { value: new THREE.Vector3() }, uW: { value: .2 }, uHot: { value: new THREE.Vector3(...hot) }, uEdge: { value: new THREE.Vector3(...edge) } });

// ------------------------------------------------------------------ tiny people: sprites three pixels wide. iP feet, iD phase, state (0 stand, 1 run, 2 cheer), size, look
export const folkMaterial = () => mat(/* glsl */`
    in vec3 iP; in vec4 iD; in vec3 iC; uniform float uPx, uShadow; uniform vec2 uRes; out vec2 vQ; flat out vec4 vD; flat out vec3 vC; flat out vec2 vS;
    void main(){ float h=max(5.,floor(iD.z/uPx+.5)), w=max(3.,floor(h*.5+.5)); w+=1.-mod(w,2.); vS=vec2(w,h); vD=iD; vC=iC; vQ=(position.xy+vec2(0.,.5))*vec2(w,h); vec4 p=projectionMatrix*viewMatrix*vec4(iP,1.); gl_Position=iD.z<=.01||uShadow>.5?vec4(9.,9.,9.,1.):vec4((floor(p.xy*uRes*.5)+vec2(.5,0.)+position.xy*vec2(w,h)+vec2(0.,h*.5))/(uRes*.5),p.z-.0012,1.); }`, /* glsl */`
    precision highp float; precision highp int; in vec2 vQ; flat in vec4 vD; flat in vec3 vC; flat in vec2 vS; uniform float uTime; ${OUTS}
    void main(){ float x=abs(floor(vQ.x+.5)), y=vQ.y/vS.y, st=vD.y, sx=floor(vQ.x+.5); float hw=floor(vS.x*.5); vec3 c; float f=floor(uTime*(st>.5?9.:2.)+vD.x*7.); bool odd=mod(f,2.)>.5;
      if(y>.66){ if(x>max(1.,hw-1.)) { if(st>1.5&&odd&&x>=hw&&y<.9) c=vec3(.95,.74,.58); else discard; } else c=y>.86?vec3(.20,.13,.15)+vC*.12:vec3(.95,.74,.58); }
      else if(y>.28){ if(x>hw-1.&&st<.5&&vS.x>3.5) discard; c=vC; } else { if(x<.5&&vS.y>6.) discard; if(st>.5&&(sx>0.)==odd&&y<.14) discard; c=vec3(.18,.17,.28); }
      o0=vec4(c,.2); o1=vec4(.5,.8,.7,.0); o2=vec4(c*.03,1.); }`);

// ------------------------------------------------------------------ the full-screen passes
const FULL = 'out vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
const LIGHT = /* glsl */`
precision highp float; precision highp int; in vec2 vU; out vec4 o;
uniform sampler2D t0,t1,t2,tD,tS; uniform vec2 uRes, uHalf; uniform vec3 uPos,uR,uU,uF,uKey,uBack,uSun,uShift; uniform float uNear,uFar,uPx,uTime,uYaw,uZoom,uTall,uDim; uniform mat4 uSM;
uniform vec4 uLP[${LIGHTS}]; uniform vec3 uLC[${LIGHTS}];
${NOISE}
vec3 lin(vec3 c){ return c*c*(c*.3+.7); }
float lit(vec3 p,float b){ vec4 q=uSM*vec4(p,1.); if(any(greaterThan(abs(q.xyz-.5),vec3(.499)))) return 1.; return step(q.z-b,textureLod(tS,q.xy,0.).r); }
float gap(vec3 p){ vec2 q=vec2(dot(p,uR),dot(p,cross(uKey,uR))); return smoothstep(.44,.66,ns(q*.50+vec2(uTime*.03,2.)))*.7+smoothstep(.52,.72,ns(q*1.25-uTime*.04))*.3; }
vec3 sky(vec2 n,vec2 fc){ // n: units from the middle of the picture
  float y=n.y/uTall; vec3 c=mix(vec3(1.05,.40,.085),vec3(.74,.17,.085),smoothstep(-.30,.12,y)); c=mix(c,vec3(.30,.070,.135),smoothstep(.0,.50,y)); c=mix(c,vec3(.075,.036,.135),smoothstep(.34,.90,y)); c=mix(c,vec3(.018,.014,.062),smoothstep(.80,1.9,y));
  vec2 q=vec2(n.x+uYaw*3.,n.y); vec2 fy=fc+vec2(floor(uYaw*3./(uPx*uZoom)),0.), sc=floor(fy/9.), sp=mod(fy,9.), so=floor(vec2(h1(sc+3.),h1(sc+5.))*9.); float s=h1(sc);
  if(s>.88&&all(equal(floor(sp),so))) c+=vec3(1.,.85,.9)*(.1+.5*h1(sc+9.))*smoothstep(.45,.95,y)*(.6+.4*sin(uTime*(1.+s*2.)+s*90.));
  vec2 d=n-uSun.xy; float r=length(d), R=uSun.z; c+=vec3(1.05,.42,.10)*exp(-max(r-R,0.)*.42)*.72; float ang=atan(d.y,d.x); c+=vec3(.9,.34,.08)*exp(-max(r-R,0.)*.20)*.10*step(.5,fract(ang*2.5465+uTime*.01));
  if(r<R){ float b=d.y/R; c=b>.35?vec3(1.75,1.30,.60):b>-.2?vec3(1.70,1.05,.38):vec3(1.62,.78,.22); }
  // streaks of cloud, bright on the side of the sun
  { vec2 p=vec2(q.x*.17+uTime*.006,n.y*.62); float v=fb(p*1.6+3.), th=.60-.05*smoothstep(-.2,.5,y)+.25*smoothstep(.55,1.1,y); if(v>th&&y>-.45){ vec2 sd=normalize(uSun.xy-n+vec2(0.,-1.5)); float l=(v-fb((p+sd*vec2(.05,.16))*1.6+3.))*5.+.42-(v-th)*2.4; l=floor(clamp(l,0.,.99)*4.+bayer(fc)*.7)/4.; vec3 cc=mix(mix(vec3(.30,.075,.13),vec3(.070,.036,.13),smoothstep(.1,.8,y)),mix(vec3(1.35,.62,.24),vec3(.85,.25,.22),smoothstep(.0,.8,y)),l); c=mix(c,cc,r<R?.34:1.); } }
  c*=1.-.62*uDim;
  float cl=0.; vec3 cc=vec3(0); for(int i=0;i<9;i++){ float f=float(i), h=-uTall*(.52+.15*f+.012*f*f); if(n.y>h+2.2) break; float t=h+(fb(vec2(q.x*(.30+.05*min(f,3.))+uTime*(.05+.02*f)+f*20.,f*3.))-.5)*2.6+abs(sin(q.x*.9+f*2.+uTime*.05))*.34+abs(sin(q.x*2.3+f*5.-uTime*.04))*.16; float in_=t-n.y;
    if(in_>0.){ float k=floor(clamp(in_*.95+bayer(fc)*.6,0.,3.99)); cc=mix(k<.5?vec3(1.10,.42,.20):vec3(.56,.16,.17),vec3(.115,.045,.135),min(1.,max(0.,k-.0)/3.))*(1.-.16*min(f,4.)); cl=1.; } }
  return mix(c,cc*(1.-.5*uDim),cl);
}
void main(){
  ivec2 ip=ivec2(gl_FragCoord.xy); ivec2 mx=ivec2(uRes)-1; float d=texelFetch(tD,ip,0).r, range=uFar-uNear;
  vec4 g0=texelFetch(t0,ip,0), g1=texelFetch(t1,ip,0); vec3 em=texelFetch(t2,ip,0).rgb*4.;
  vec2 n=vU*2.-1.; vec3 org=uPos+uR*(n.x*uHalf.x)+uU*(n.y*uHalf.y); bool bg=d>.99999; float dist=bg?range:uNear+d*range;
  vec3 c;
  if(bg) c=sky(n*uHalf*uZoom+uShift.xy,gl_FragCoord.xy);
  else {
    vec3 p=org+uF*dist, N=normalize(g1.xyz*2.-1.); float kind=g1.a; vec3 a=lin(g0.rgb); bool giant=kind>.2&&kind<.4;
    float face=max(dot(N,-uF),.12), slope=uPx*2.2/face, dark=0., light=0.; vec3 around=vec3(0);
    for(int i=0;i<4;i++){ ivec2 q=clamp(ip+(i==0?ivec2(1,0):i==1?ivec2(-1,0):i==2?ivec2(0,1):ivec2(0,-1)),ivec2(0),mx); float dn=texelFetch(tD,q,0).r, dd=(dn-d)*range; vec3 m=normalize(texelFetch(t1,q,0).xyz*2.-1.);
      vec4 m0=texelFetch(t0,q,0); around+=(dn>.99999?g0.rgb:m0.rgb)*.25; dark=max(dark,step(slope+.13,dd)*(dn>.99999?.75:1.));
      light=max(light,step(.25,1.-dot(N,m))*step(abs(dd),slope+.10)*step(.02,dot(N-m,uKey+vec3(0.,.5,0.)))*step(.7,m0.a)); }
    float occ=0.; for(int i=0;i<14;i++){ float r=(i&1)==1?.55:.20, an=float(i)*.4488+.2; vec2 k=vec2(cos(an),sin(an))*r; float dn=textureLod(tD,vU+k/(uHalf*2.),0.).r; float dz=(d-dn)*range; vec3 v=uR*k.x+uU*k.y-uF*dz; occ+=max(dot(N,v)/length(v)-.14,0.)*smoothstep(r*3.2,r*1.1,abs(dz)); }
    float ao=1.-clamp(occ*.30,0.,.72)*(kind>.4?.5:1.);
    float soft=kind>.4?1.:0., b=kind>.4?.020:.0040; float sh=0.; vec3 sp=p+N*.05; for(int i=0;i<4;i++){ vec2 k=vec2(i&1,i>>1)*.06-.03; sh+=lit(sp+uR*k.x+uU*k.y,b)*.25; }
    float nl=dot(N,uKey), key=max(nl*mix(1.,.75,soft)+.25*soft,0.)*sh; if(giant) key=floor(key*4.+bayer(gl_FragCoord.xy)*.7+.15)/4.;
    a*=mix(1.,1.+(dot(g0.rgb-around,vec3(.5)))*.9,step(.2,g0.a));                                 // a little sharpening
    vec3 L=vec3(1.62,.80,.36)*key*(1.-.72*uDim);                                                   // the last sun
    L+=mix(vec3(.16,.070,.085),vec3(.185,.165,.40),N.y*.5+.5)*ao*(1.-.42*uDim);                     // evening sky above, warm streets below
    L+=vec3(1.35,.50,.17)*pow(1.-min(1.,face),2.)*max(dot(N,uBack)*.7+.3,0.)*(giant?.95:.55)*ao*(1.-.6*uDim);   // the rim of light from behind
    L+=vec3(.30,.215,.27)*max(dot(N,-uF),0.)*(1.-abs(N.y)*.7)*ao*(1.-.45*uDim);                     // fill from where we stand
    for(int i=0;i<${LIGHTS};i++){ vec4 l=uLP[i]; vec3 v=l.xyz-p; float r2=dot(v,v); if(r2>l.w*l.w) continue; float r=sqrt(r2), f=1.-r2/(l.w*l.w); L+=uLC[i]*1.45*f*f/(1.+r2*.9)*(max(dot(N,v/r),0.)*.85+.15+.12*soft)*ao; }
    L/=1.+.17*max(L.r,max(L.g,L.b));
    c=a*L*1.14; c*=mix(vec3(1.),vec3(.20,.13,.26),dark*g0.a*.88); c*=1.+light*(1.-dark)*.50;
    float mx_=max(1.,max(em.r,max(em.g,em.b))); c+=lin(em/mx_)*mx_*1.6;
  }
  float air=0.; float t0_=26., len=min(dist,t0_+34.)-t0_; if(len>0.){ float st=len/16.; for(int i=0;i<16;i++){ vec3 p=org+uF*(t0_+st*(float(i)+bayer(gl_FragCoord.xy))); float w=smoothstep(9.,3.,length(p.xz))*smoothstep(-5.,-.5,p.y)*smoothstep(9.,3.,p.y); if(w>0.) air+=w*gap(p)*lit(p,.002)*st; } }
  c+=vec3(.62,.26,.10)*(1.-exp(-air*.11))*.42*(1.-.7*uDim);
  o=vec4(c,1.);
}`;
const FINAL = /* glsl */`
precision highp float; precision highp int; in vec2 vU; out vec4 o; uniform sampler2D tC; uniform vec2 uRes; uniform float uTime; ${NOISE}
void main(){
  vec3 c=texelFetch(tC,ivec2(gl_FragCoord.xy),0).rgb, b=vec3(0);
  for(int l=1;l<6;l++){ vec2 s=exp2(float(l))/uRes; vec3 q=vec3(0); for(int k=0;k<8;k++){ float a=float(k)*.7854; q+=max(textureLod(tC,vU+vec2(cos(a),sin(a))*s*.75,float(l)).rgb-.75,0.); } b+=q/8.*(l<3?.16:.15); }
  c+=b; vec2 n=vU*2.-1.; c*=1.-.40*smoothstep(.65,1.5,length(n*vec2(.8,.85)));
  c=c*(1.+c*.10)/(1.+c*.60)*1.30; float g=dot(c,vec3(.3,.55,.15)); c=max(mix(vec3(g),c,1.10),0.);
  c=pow(c,vec3(1./2.2)); float k=30.; c=floor(c*k+bayer(gl_FragCoord.xy)*.9+.05)/k;
  o=vec4(c,1.);
}`;

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1); renderer.setClearColor(0, 0); renderer.info.autoReset = false;
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 90), sun = new THREE.OrthographicCamera(-9.5, 9.5, 9.5, -9.5, 1, 60);
  const near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }, SM = 1792;
  const depth = (w, h) => { const t = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); t.minFilter = t.magFilter = THREE.NearestFilter; return t; };
  const G = new THREE.WebGLRenderTarget(4, 4, { count: 3, ...near, depthTexture: depth(4, 4) }), SH = new THREE.WebGLRenderTarget(SM, SM, { ...near, depthTexture: depth(SM, SM) });
  const C = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false });
  const lp = Array.from({ length: LIGHTS }, () => new THREE.Vector4(0, -99, 0, .01)), lc = Array.from({ length: LIGHTS }, () => new THREE.Vector3()), v3 = () => ({ value: new THREE.Vector3() });
  const light = mat(FULL, LIGHT, { t0: { value: G.textures[0] }, t1: { value: G.textures[1] }, t2: { value: G.textures[2] }, tD: { value: G.depthTexture }, tS: { value: SH.depthTexture }, uHalf: { value: new THREE.Vector2() }, uPos: v3(), uKey: v3(), uBack: v3(), uSun: v3(), uShift: v3(), uNear: { value: 1 }, uFar: { value: 90 }, uYaw: { value: 0 }, uZoom: { value: 1 }, uTall: { value: 7 }, uDim: { value: 0 }, uSM: { value: new THREE.Matrix4() }, uLP: { value: lp }, uLC: { value: lc } }, { depthTest: false, depthWrite: false });
  const final = mat(FULL, FINAL, { tC: { value: C.texture } }, { depthTest: false, depthWrite: false });
  const fsq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), light), fs = new THREE.Scene(), fc = new THREE.Camera(); fsq.frustumCulled = false; fs.add(fsq);
  // view: where the camera looks (x, y, z), from where (yaw, pitch), how much it sees (half), and a shake in pixels
  const view = { yaw: .6, pitch: .4, half: 7, x: 0, y: 0, z: 0, shake: [0, 0], base: 7 }; let W = 4, H = 4;
  const UPV = new THREE.Vector3(0, 1, 0);
  return {
    renderer, scene, cam, view, lp, lc, light, keys: [],
    resize(w, h) { W = w & ~1; H = h & ~1; renderer.setSize(W, H, false); G.setSize(W, H); C.setSize(W, H); U.uRes.value.set(W, H); },
    render() {
      const v = view, asp = W / H, hy = v.half, hx = hy * asp, px = hy * 2 / H; U.uPx.value = px; U.uG.value = 2 ** Math.round(Math.log2(1.1 / px));
      const cp = Math.cos(v.pitch), sp = Math.sin(v.pitch), dir = new THREE.Vector3(Math.sin(v.yaw) * cp, sp, Math.cos(v.yaw) * cp);
      cam.left = -hx; cam.right = hx; cam.top = hy; cam.bottom = -hy; cam.updateProjectionMatrix();
      cam.position.copy(dir).multiplyScalar(44); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
      const e = cam.matrixWorld.elements, R = U.uR.value.set(e[0], e[1], e[2]), Up = U.uU.value.set(e[4], e[5], e[6]); U.uF.value.set(-e[8], -e[9], -e[10]);
      const T = new THREE.Vector3(v.x, v.y, v.z), sx = Math.round(T.dot(R) / px) + v.shake[0], sy = Math.round(T.dot(Up) / px) + v.shake[1]; // the picture only ever shifts by whole pixels
      cam.position.addScaledVector(R, sx * px).addScaledVector(Up, sy * px); cam.updateMatrixWorld();
      // the block stands on a turntable: the sun stays on the same side of the picture whichever way the block is turned
      const key = new THREE.Vector3(-.80, .56, .20).normalize().applyAxisAngle(UPV, v.yaw), back = new THREE.Vector3(-.45, .35, -.82).normalize().applyAxisAngle(UPV, v.yaw);
      sun.position.copy(key).multiplyScalar(30).add(new THREE.Vector3(0, .6, 0)); sun.lookAt(0, .6, 0); sun.updateMatrixWorld(); sun.updateProjectionMatrix();
      const u = light.uniforms; u.uKey.value.copy(key); u.uBack.value.copy(back); for (const m of this.keys) m.uniforms.uKey.value.copy(key);
      u.uSM.value.makeTranslation(.5, .5, .5).multiply(new THREE.Matrix4().makeScale(.5, .5, .5)).multiply(sun.projectionMatrix).multiply(sun.matrixWorldInverse);
      u.uHalf.value.set(hx, hy); u.uPos.value.copy(cam.position); u.uYaw.value = v.yaw; u.uZoom.value = v.base / hy; u.uShift.value.set(sx * px * .35, sy * px * .35, 0);
      renderer.info.reset();
      const hide = []; scene.traverse((o) => { if (o.isMesh && !o.userData.shadow && o.visible) { o.visible = false; hide.push(o); } });
      U.uShadow.value = 1; renderer.setRenderTarget(SH); renderer.clear(); renderer.render(scene, sun); U.uShadow.value = 0; for (const o of hide) o.visible = true;
      renderer.setRenderTarget(G); renderer.clear(); renderer.render(scene, cam);
      fsq.material = light; renderer.setRenderTarget(C); renderer.render(fs, fc);
      fsq.material = final; renderer.setRenderTarget(null); renderer.render(fs, fc);
    },
  };
}
