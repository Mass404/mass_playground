// 着色器。约定：台面 y=0，史莱姆半径约 1；颜色全是线性 HDR，最后一步才调色
export const VS = `#version 300 es
out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0,1); }`;
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2D;
#define PI 3.14159265
float p5(float x){ x=max(x,0.); float y=x*x; return y*y*x; } // 菲涅耳用；底数差一丝变成负数时 pow 没有定义
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); vec2 e=vec2(1,0); return mix(mix(mix(h13(i),h13(i+e.xyy),f.x),mix(h13(i+e.yxy),h13(i+e.xxy),f.x),f.y),mix(mix(h13(i+e.yyx),h13(i+e.xyx),f.x),mix(h13(i+e.yxx),h13(i+e.xxx),f.x),f.y),f.z); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*n2(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }
`;
// ———— 环境：一间背光的屋子，左后方大窗，窗外是虚掉的树；身后还有一扇高窗给正面高光
// 屋外：天空、云、一圈树
export const ENV_OUT = HEAD + `in vec2 uv; out vec4 o;
void main(){ float a=(uv.x-.5)*2.*PI,b=uv.y*PI; vec3 d=vec3(cos(a)*sin(b),cos(b),sin(a)*sin(b)),c; float y=max(d.y,0.),g=fbm(d.xz/(y+.22)*1.3+5.); c=mix(vec3(1.9,2.3,2.8),vec3(.42,.85,1.9),pow(y,.55))*.9; c=mix(c,vec3(3.4,3.5,3.7),smoothstep(.5,.78,g)*smoothstep(.02,.25,d.y)); float tr=.10+.09*fbm(vec2(a*5.,2.))+.05*fbm(vec2(a*21.,7.)); c=mix(c,mix(vec3(.10,.24,.05),vec3(.45,.75,.16),fbm(vec2(a*30.,b*40.))),smoothstep(tr+.01,tr-.01,d.y)); if(d.y<0.) c=vec3(.5,.45,.38)*(.9+.2*fbm(d.xz*9.)); o=vec4(c,1); }`;
export const ENV = HEAD + `in vec2 uv; out vec4 o; uniform vec3 uSun; uniform int uNo;
float box(vec2 p,vec2 a,vec2 b,float s){ vec2 q=smoothstep(a-s,a+s,p)*(1.-smoothstep(b-s,b+s,p)); return q.x*q.y; }
vec3 outside(vec2 p){ float g=fbm(p*1.1+3.),g2=fbm(p*3.1+11.); vec3 sky=vec3(7.6,8.3,9.2)*(.75+.09*p.y); vec3 leaf=mix(vec3(.25,.6,.12),vec3(2.6,3.9,.8),smoothstep(.35,.75,g2)); float t=smoothstep(.42,.58,g+.16-.085*p.y); return mix(sky,leaf,t*.85); }
void main(){ float a=(uv.x-.5)*2.*PI,b=uv.y*PI; vec3 d=vec3(cos(a)*sin(b),cos(b),sin(a)*sin(b));
  vec3 wall=mix(vec3(.17,.125,.095),vec3(.085,.07,.065),smoothstep(-.4,.7,d.y)); vec3 c=wall*(.75+.5*fbm(vec2(a*2.,b*3.)));
  if(d.y<-.02){ c=mix(c,vec3(.12,.1,.085),smoothstep(-.02,-.2,d.y)); }
  if(d.z<0.){ vec2 p=d.xy*(6./max(-d.z,.02)); // 后墙
    float win=box(p,vec2(-6.6,-.25),vec2(-1.1,5.2),.03); float mx=abs(fract((p.x+6.6)/1.833+.5)-.5)*1.833, my=abs(fract((p.y+.25)/2.725+.5)-.5)*2.725; float bar=1.-smoothstep(.075,.095,min(mx,my));
    c+=vec3(.55,.5,.42)*box(p,vec2(-7.,-.6),vec2(-.7,5.6),.05)*(1.-win); c=mix(c,mix(outside(p),vec3(.5,.44,.36),bar),win);
    float cur=box(p,vec2(-1.2,-1.),vec2(-.1,5.9),.12); c=mix(c,vec3(1.15,.95,.7)*(.65+.35*sin(p.x*17.+sin(p.y)*.6)),cur*.8);
    // 右边：架子上的暖灯串和瓶罐
    float sh=box(p,vec2(1.2,-.12),vec2(9.,.02),.02); c=mix(c,vec3(.11,.065,.035),sh); for(int i=uNo;i<9;i++){ float f=float(i); vec2 q=vec2(1.7+f*.68+.2*h12(vec2(f,3.)),.02); float w=.12+.14*h12(vec2(f,9.)),h=.35+.75*h12(vec2(f,5.)); vec3 k=mix(vec3(.32,.13,.05),vec3(.06,.16,.15),h12(vec2(f,1.))); c=mix(c,k*(.6+.8*smoothstep(w,-w,p.x-q.x)),box(p,q-vec2(w,0),q+vec2(w,h),.02)); }
    for(int i=uNo;i<11;i++){ float f=float(i); vec2 q=vec2(.7+f*.62,.52+.2*sin(f*1.9)+.25*h12(vec2(f,2.))); float r=length(p-q); c+=vec3(24.,9.5,2.2)*(.5+h12(vec2(f,8.)))*smoothstep(.05,.03,r); } }
  if(d.x<-.25){ vec2 p=vec2(-d.z,d.y)*(5./-d.x); float w=box(p,vec2(-1.2,.3),vec2(3.4,5.),.05); float br=1.-smoothstep(.06,.09,abs(fract((p.x+1.2)/2.3+.5)-.5)*2.3); c=mix(c,mix(outside(p+vec2(9.,0.))*.8,vec3(.4),br),w); }
  if(d.z>0.){ vec2 p=d.xy*(5./max(d.z,.02)); float w=box(p,vec2(-4.6,3.8),vec2(-1.2,9.4),.05); float br=max(1.-smoothstep(.05,.08,abs(p.x+2.9)),1.-smoothstep(.05,.08,abs(p.y-6.4))); c=mix(c,mix(vec3(4.6,4.9,5.4)*(.8+.3*fbm(p)),vec3(.25),br),w); c+=vec3(.05,.045,.04); }
#if WALK
  if(d.y>.06){ vec2 p=d.xz*(5.5/d.y),g=vec2(8.6,9.4),o0=vec2(-2.9,-2.4),k=floor((p-o0)/g+.5),f=p-o0-k*g; float w=box(f,vec2(-1.7,-2.3),vec2(1.7,2.3),.04),b=1.-smoothstep(.05,.075,min(abs(f.x),abs(f.y))),fa=smoothstep(15.,5.,length(p)); c=mix(c,vec3(.16,.14,.12),smoothstep(.06,.4,d.y)); c=mix(c,mix(vec3(4.6,5.1,6.)*(.8+.35*fbm(p*.5+3.)),vec3(.3),b),w*fa); }
#else
  c+=vec3(.5,.45,.4)*smoothstep(.72,.98,d.y); // 天花板反光
#endif
  o=vec4(c,1); }`;
// 把环境按圆形光圈虚化：背景焦外 + 台面的粗糙反射
export const MIP = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uT; void main(){ o=textureLod(uT,uv,0.); }`;
export const BLUR = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uT; uniform float uR,uLod; uniform int uN;
void main(){ vec3 s=vec3(0); float w=0.; float sn=max(sin(uv.y*PI),.08); for(int i=0;i<uN;i++){ float f=(float(i)+.5)/float(uN),a=float(i)*2.39996; vec2 k=sqrt(f)*vec2(cos(a)/sn,sin(a)*2.)*uR; s+=textureLod(uT,uv+k,uLod).rgb; w+=1.; } o=vec4(s/w,1); }`;
// 空地上的环境光，一个像素就够
export const AMB = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uT; void main(){ vec3 s=vec3(0); for(int i=0;i<512;i++){ float u=(float(i)+.5)/512.,a=float(i)*2.39996,r=sqrt(u); vec3 d=vec3(r*cos(a),sqrt(1.-u),r*sin(a)); s+=min(textureLod(uT,vec2(atan(d.z,d.x)/(2.*PI)+.5,acos(d.y)/PI),0.).rgb,vec3(12)); } o=vec4(s/512.,1); }`;
// ———— 台面：打磨过的浅色石材
export const STONE = HEAD + `uniform int uNo; // 一直是 0：循环从它起头，编译器就不会把循环摊开抄好几遍
in vec2 uv; layout(location=0) out vec4 oA; layout(location=1) out vec4 oN;
vec3 cell(vec2 p){ vec2 i=floor(p),f=fract(p); float b=9.,id=0.,b2=9.; for(int y=uNo-1;y<=1;y++)for(int x=uNo-1;x<=1;x++){ vec2 g=vec2(x,y),r=g+h22(i+g)-f; float d=dot(r,r); if(d<b){ b2=b; b=d; id=h12(i+g+17.); } else b2=min(b2,d); } return vec3(sqrt(b),id,sqrt(b2)); }
vec4 mat(vec2 p,out float h){ float big=fbm(p*.55+4.),mid=fbm(p*2.7+9.),fine=fbm(p*19.); vec3 c=mix(vec3(.30,.27,.235),vec3(.45,.41,.36),smoothstep(.25,.75,big*.55+mid*.45)); c*=.86+.28*fine; h=fine*.10+mid*.05; float rough=.34+.2*mid;
  vec3 g=cell(p*46.); float s=smoothstep(.34,.2,g.x)*step(.62,g.y); c=mix(c,mix(vec3(.2,.175,.15),vec3(.78,.75,.7),step(.82,g.y)),s*.62);
  g=cell(p*17.+5.); s=smoothstep(.36+.1*fine,.2,g.x)*step(.8,g.y); c=mix(c,mix(vec3(.17,.15,.135),vec3(.42,.32,.24),fract(g.y*37.)),s*.7);
  g=cell(p*110.+3.); c*=1.-.22*smoothstep(.45,.1,g.x)*step(.5,g.y);
  g=cell(p*9.+31.); s=smoothstep(.13,.06,g.x+.05*(fine-.5))*step(.55,g.y); c*=1.-.75*s; h-=s*.5; rough+=s*.4; // 小气孔
  float v=abs(fbm(p*1.1+vec2(fbm(p*2.),fbm(p*2.+9.))*.8)-.5); c*=1.-.2*smoothstep(.02,.0,v); 
  float sc=0.; for(int i=uNo;i<7;i++){ float f=float(i),a=f*2.1+.4; vec2 q=vec2(cos(a),sin(a)); float l=dot(p,q)+.012*sin(dot(p,q.yx)*3.+f)-(h12(vec2(f,4.))*8.-4.); float m=smoothstep(.45,.62,n2(p*.7+f*13.)); sc+=smoothstep(.0045,.001,abs(l))*m; } h-=sc*.06; c*=1.+.09*sc; rough-=.05*sc; return vec4(c,rough); }
void main(){ vec2 p=uv*8.; float h=0.,a=0.,b=0.; vec4 c=vec4(0); for(int i=uNo;i<3;i++){ float k; vec4 t=mat(p+vec2(i==1?.004:0.,i==2?.004:0.),k); if(i==0){ c=t; h=k; } else if(i==1) a=k; else b=k; } oA=vec4(sqrt(clamp(c.rgb,0.,1.)),clamp(c.a,0.,1.)); oN=vec4(clamp((h-vec2(a,b))/.004*.11,-1.,1.)*.5+.5,h+.5,1); }`;
// ———— 公共：体积、介质、光线
export const SCENE = HEAD + `
uniform sampler3D uVol; uniform vec3 uBMin,uBSize; uniform sampler2D uEnv,uSoft,uStone,uStoneN,uFloor,uCau,uWet;
uniform vec3 uSun,uSunC,uSigA,uSigS; uniform vec4 uB[64]; uniform int uNB; uniform vec4 uE[2]; uniform vec3 uGaze; uniform vec3 uC; uniform float uT,uFr;
uniform sampler2D uAmbT; uniform vec2 uO,uOW,uW;
#if GROW
uniform vec4 uRm; uniform float uS,uHW,uHS; uniform vec3 uSO; uniform sampler2D uObjS; uniform vec4 uIP[8],uIQ[8],uIT[8]; uniform int uNI; // uS：1 个局部单位 = 多少世界单位
#endif
const float IOR=1.41, HF=3.2;
#if WALK
const float HW=12.;
#else
const float HW=HF;
#endif
vec4 vol(vec3 p){ return textureLod(uVol,(p-uBMin)/uBSize,0.); }
float sd(vec3 p){ return vol(p).x; }
vec3 nrm(vec3 p){ // 三次 B 样条，反射里才没有格子
  vec3 N=vec3(textureSize(uVol,0)),x=(p-uBMin)/uBSize*N-.5,i=floor(x),f=x-i; vec3 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,a=(i-.5+w1/g0)/N,b=(i+1.5+w3/g1)/N; a+= 0.; 
  #define S(X,Y,Z) textureLod(uVol,vec3(X,Y,Z),0.).yzw
  vec3 s=g0.z*(g0.y*(g0.x*S(a.x,a.y,a.z)+g1.x*S(b.x,a.y,a.z))+g1.y*(g0.x*S(a.x,b.y,a.z)+g1.x*S(b.x,b.y,a.z)))+g1.z*(g0.y*(g0.x*S(a.x,a.y,b.z)+g1.x*S(b.x,a.y,b.z))+g1.y*(g0.x*S(a.x,b.y,b.z)+g1.x*S(b.x,b.y,b.z))); return normalize(s+vec3(0,1e-5,0)); }
vec2 bbox(vec3 o,vec3 d){ vec3 v=1./(d+vec3(equal(d,vec3(0)))*1e-6),a=(uBMin+.02-o)*v,b=(uBMin+uBSize-.02-o)*v,l=min(a,b),h=max(a,b); return vec2(max(max(l.x,l.y),l.z),min(min(h.x,h.y),h.z)); }
float marchOut(vec3 o,vec3 d,float tmax){ vec2 b=bbox(o,d); float t=max(b.x,0.); tmax=min(tmax,b.y); if(t>=tmax) return -1.; for(int i=0;i<56;i++){ float s=sd(o+d*t); if(s<.0015) return t; t+=max(s*.92,.005); if(t>tmax) return -1.; } return sd(o+d*t)<.02?t:-1.; }
float marchIn(vec3 o,vec3 d){ float t=.03; for(int i=0;i<40;i++){ float s=-sd(o+d*t); if(s<.0015) return t; t+=max(s*.95,.006); if(t>5.) break; } return t; }
vec2 euv(vec3 d){ return vec2(atan(d.z,d.x)/(2.*PI)+.5,acos(clamp(d.y,-1.,1.))/PI); }
vec3 env(vec3 d){ return textureLod(uEnv,euv(d),0.).rgb; }
vec3 soft(vec3 d){ return textureLod(uSoft,euv(d),0.).rgb; }
float fres(float c,float n1,float n2){ float s=n1/n2*sqrt(max(0.,1.-c*c)); if(s>=1.) return 1.; float ct=sqrt(1.-s*s),a=(n1*c-n2*ct)/(n1*c+n2*ct),b=(n1*ct-n2*c)/(n1*ct+n2*c); return .5*(a*a+b*b); }
// 阳光从窗格里进来：台面上的一块块光斑
float goboS(vec3 p,float s){ vec2 q=p.xz-uSun.xz/uSun.y*p.y; 
#if GROW
  vec2 rm=abs(uW+p.xz*uS-uRm.xy)-uRm.zw; if(max(rm.x,rm.y)>0.) return 1.; // 屋外没有窗格影子
  q=uW+q*uS; s=max(s*uS,.05);
#elif WALK
  q+=uW;
#endif
  q=mat2(.86,.51,-.51,.86)*(q-vec2(.25,-.15));
#if WALK
  vec2 T=vec2(6.7,8.),gk=floor(q/T+.5); q-=gk*T; q+=(h22(gk+3.7)-.5)*vec2(.9,1.2);
#endif
  vec2 c=vec2(2.35,2.9),k=q/c+.5,f=abs(fract(k)-.5)*c; vec2 m=smoothstep(c*.5-.10-s,c*.5-.10+s,f)*min(1.,.16/s); vec2 e=smoothstep(vec2(2.4,3.)+s-.05,vec2(2.25,2.8)-s+.05,abs(q+float(1-WALK)*vec2(.6,.3))); return (1.-max(m.x,m.y))*e.x*e.y; }
float gobo(vec3 p){ return goboS(p,.05); }
vec4 floorMap(vec2 p){ vec2 u=(p-uO)/(2.*HF)+.5,e=.9/vec2(textureSize(uFloor,0)); vec4 c=textureLod(uFloor,u,0.); vec3 b=(textureLod(uFloor,u+e,0.).rgb+textureLod(uFloor,u-e,0.).rgb+textureLod(uFloor,u+vec2(e.x,-e.y),0.).rgb+textureLod(uFloor,u+vec2(-e.x,e.y),0.).rgb)*.25; return vec4(mix(c.rgb,b,.7),c.a); }
vec3 cau(vec2 p){ return textureLod(uCau,(p-uO)/(2.*HF)+.5,0.).rgb; }
vec3 cauB(vec2 p){ vec3 s=cau(p)*2.; for(int i=0;i<6;i++){ float a=float(i)*1.0472; s+=cau(p+vec2(cos(a),sin(a))*.045); } return s/8.; }
float edge(vec2 p){ vec2 a=smoothstep(HF,HF*.9,abs(p-uO)); return a.x*a.y; }
#if GROW
float wetAt(vec2 p){ vec2 a=smoothstep(uHW,uHW*.9,abs(p-uOW)*uS); return textureLod(uWet,(uW+p*uS)/(2.*uHW),0.).r*a.x*a.y; }
vec2 objS(vec2 p){ vec2 u=(uW+p*uS-uSO.xy)/uSO.z,a=smoothstep(1.,.95,abs(u)); return mix(vec2(1),textureLod(uObjS,u*.5+.5,0.).rg,a.x*a.y); }
#else
float wetAt(vec2 p){ vec2 a=smoothstep(HW,HW*.9,abs(p-uOW)); return textureLod(uWet,p/(2.*HW),0.).r*a.x*a.y; }
#endif
vec3 lightAtS(vec2 p,float s){ float e=edge(p); vec4 f=floorMap(p); 
#if WALK
  vec3 amb=mix(textureLod(uAmbT,vec2(.5),0.).rgb,f.rgb,e);
#else
  vec3 amb=mix(vec3(.62,.6,.56),f.rgb,e);
#endif
  float vis=mix(1.,f.a,e);
#if GROW
  vec2 os=objS(p); vis*=os.x; amb*=os.y;
#endif
  return amb+uSunC*(.6*uSun.y*vis*goboS(vec3(p.x,0,p.y),s))+uSunC*cau(p)*e; }
vec3 lightAt(vec2 p){ return lightAtS(p,.05); }
#if WALK
const float SL=4.2;
#if GROW
float outd(vec2 w){ vec2 k=abs(w-uRm.xy)-uRm.zw; return max(k.x,k.y)>0.?.28:1.; } // 屋外是大块石板
#endif
vec2 slab(vec2 p,out vec2 id,out vec2 e){ 
#if GROW
  id=floor(p/SL);
#else
  id=floor(p/SL)+floor(uW/SL+.5);
#endif
  e=(fract(p/SL)-.5)*SL; vec2 r=h22(id+7.3),q=r.x<.5?e:e.yx; if(fract(r.y*7.)<.5) q.x=-q.x; return q/8.+mix(vec2(.27),vec2(.73),h22(id+31.7)); }
vec4 stoneTex(vec2 p,float lod){ vec2 id,e;
#if GROW
  p=uW+p*uS; lod+=log2(uS); float bg=outd(p); p*=bg; lod+=log2(bg); vec2 su=slab(p,id,e); vec4 s=textureLod(uStone,su,lod); float wa=clamp(-lod/1.2,0.,1.),wb=clamp((-lod-2.4)/1.2,0.,1.); vec3 av=max(textureLod(uStone,vec2(.5),12.).rgb,vec3(.02)); s.rgb*=mix(vec3(1),textureLod(uStone,su*5.7+.13,lod+2.51).rgb/av,wa*.8)*mix(vec3(1),textureLod(uStone,su.yx*31.+.37,lod+4.95).rgb/av,wb*.75);
#else
  vec4 s=textureLod(uStone,slab(p,id,e),lod);
#endif
  vec2 r=h22(id*1.7+2.); s.rgb*=.70+.17*r.x; s.rgb*=mix(vec3(1.03,1.,.95),vec3(.96,1.,1.05),r.y); float w=exp2(lod)/256.,d=SL*.5-max(abs(e.x),abs(e.y)); s.rgb*=1.-.13*smoothstep(.5,.0,d); float j=smoothstep(.038+w,.03-w*.5,d); s.rgb=mix(s.rgb,vec3(.22,.20,.18),j); s.a=mix(s.a,.85,j); return s; }
vec3 stoneNrm(vec2 p,float lod){ vec2 id,e;
#if GROW
  p=uW+p*uS; lod+=log2(uS); float bg=outd(p); p*=bg; lod+=log2(bg); vec2 su=slab(p,id,e); vec3 t=textureLod(uStoneN,su,lod).rgb; float wa=clamp(-lod/1.2,0.,1.),wb=clamp((-lod-2.4)/1.2,0.,1.); t.xy+=(textureLod(uStoneN,su*5.7+.13,lod+2.51).xy-.5)*wa+(textureLod(uStoneN,su.yx*31.+.37,lod+4.95).yx-.5)*wb;
#else
  vec3 t=textureLod(uStoneN,slab(p,id,e),lod).rgb;
#endif
  vec2 a=SL*.5-abs(e),k=smoothstep(.10,.045,a)*smoothstep(.02,.04,a); t.xy+=sign(e)*k*.55; return t; }
#else
vec4 stoneTex(vec2 p,float lod){ return textureLod(uStone,p/8.,lod); }
vec3 stoneNrm(vec2 p,float lod){ return textureLod(uStoneN,p/8.,lod).rgb; }
#endif
vec3 stone(vec2 p,float lod){ vec3 c=stoneTex(p,lod).rgb; return c*c; }
// 从胶里或反射里看到的台面：不再算镜面
vec3 floorFlat(vec2 p,float lod){ return stone(p,lod)*lightAt(p); }
#if OUT
vec3 world(vec3 o,vec3 d,float lod); // 屋子外面：直接拿画好的世界来折射，见 MAIN_FS
#else
vec3 world(vec3 o,vec3 d,float lod){ if(d.y<-.002){ float t=-o.y/d.y; vec3 p=o+d*max(t,0.); 
#if WALK
  float z=smoothstep(18.,12.,length(p.xz-uC.xz));
#else
  float z=smoothstep(9.,5.,length(p.xz));
#endif
  if(z>0.) return mix(soft(d),floorFlat(p.xz,lod),z); return soft(d); } return env(d); }
#endif
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
`;
// ———— 光子：太阳光折射进胶体，落到台面聚成彩色光斑
export const PHOTON_VS = SCENE + `uniform int uSide; uniform float uRad,uJt; out vec3 vC; 
void main(){ gl_PointSize=5.; gl_Position=vec4(9,9,0,1); vC=vec3(0); int i=gl_VertexID; vec2 g=vec2(i%uSide,i/uSide)+h22(vec2(i%977,i/977)+fract(uFr*.618)*91.); vec2 q=(g/float(uSide)*2.-1.)*uRad; vec3 X=normalize(cross(uSun,vec3(0,0,1))),Y=cross(X,uSun);
  vec3 o=uC+X*q.x+Y*q.y+uSun*3.,d=-normalize(uSun+.008*(X*(h12(g*1.7)-.5)+Y*(h12(g*2.3+5.)-.5))); float t=marchOut(o,d,9.); if(t<0.) return; vec3 p=o+d*t; if(p.y<.004) return; vec3 n=nrm(p); { vec3 U=normalize(cross(n,vec3(.31,.2,.93))),V=cross(n,U); vec3 m=n; for(int k=0;k<8;k++){ float a=float(k)*.7854,r=k%2==0?.15:.085; vec3 w=vol(p+(U*cos(a)+V*sin(a))*r).yzw; m+=w; } n=normalize(m); } float c=max(-dot(d,n),0.); vec3 thr=vec3(1.-fres(c,1.,IOR))*gobo(p); d=refract(d,n,1./IOR); vec3 jt=vec3(h12(g*3.1+uFr*.13),h12(g*4.7+1.+uFr*.17),h12(g*5.9+2.+uFr*.19))+vec3(h12(g*6.1+3.),h12(g*7.3+4.),h12(g*8.9+5.))-1.; d=normalize(d+jt*uJt);
  for(int k=0;k<4;k++){ float s=marchIn(p,d); vec3 q=p+d*s; if(q.y<0.){ s-=q.y/d.y; q=p+d*s; }
#if GROW
    for(int m=0;m<uNI;m++){ vec3 g=uIP[m].xyz-p; if(uIT[m].x>6.5) g.y*=3.; float z=clamp(dot(g,d),0.,s),R=uIP[m].w*(uIT[m].x>4.5?.62:.76); vec3 y=g-d*z; if(dot(y,y)<R*R&&!(uIT[m].x>.5&&uIT[m].x<1.5)) return; }
#endif
    thr*=exp(-(uSigA+uSigS*.55)*s); n=nrm(q); vec2 hit; bool ok=false;
    if(q.y<.02){ hit=q.xz; ok=true; } else { float f=fres(max(dot(d,n),0.),IOR,1.); if(f<.98){ vec3 r=refract(d,-n,IOR); if(r.y<-.01){ hit=(q+r*(q.y/-r.y)).xz; thr*=1.-f; ok=true; } else if(f<.3) return; } }
    if(ok){ float cell=2.*uRad/float(uSide),px=2.*HF/float(textureSize(uCau,0).x); vC=min(thr*cell*cell/(px*px)/12.4,vec3(4)); gl_Position=vec4((hit-uO)/HF,0,1); return; }
    d=reflect(d,n); p=q; } }`;
export const PHOTON_FS = `#version 300 es
precision highp float; in vec3 vC; out vec4 o; void main(){ vec2 p=gl_PointCoord*2.-1.; o=vec4(vC*exp(-dot(p,p)*1.6)*1.0,1); }`;
export const MIXP = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uA,uB2; uniform float uK; void main(){ o=mix(texture(uA,uv),texture(uB2,uv),uK); }`;
// ———— 台面受光：半球采样，穿过胶体的光会带色
export const FLOOR_FS = SCENE + `in vec2 uv; out vec4 o; uniform sampler2D uPrev; uniform float uK; uniform int uRays;
void main(){ vec2 P=(uv*2.-1.)*HF+uO; vec3 p=vec3(P.x,.004,P.y); vec3 s=vec3(0); float r0=h12(gl_FragCoord.xy*1.37+fract(uFr*.618)*517.); bool in0=sd(p+vec3(0,.03,0))<0.;
  for(int i=0;i<uRays;i++){ vec2 u=fract(vec2((float(i)+r0)/float(uRays),h12(gl_FragCoord.xy+float(i)*17.+uFr*3.1))); float a=u.y*2.*PI,r=sqrt(u.x); vec3 d=vec3(r*cos(a),sqrt(1.-u.x)+.001,r*sin(a)),q=p,thr=vec3(1); bool ins=in0;
    if(!ins){ float t=marchOut(p,d,6.); if(t>=0.){ q=p+d*t; vec3 n=nrm(q); float c=max(-dot(d,n),0.); thr*=1.-fres(c,1.,IOR); d=refract(d,n,1./IOR); ins=true; } }
    if(ins){ float t=marchIn(q,d); q+=d*t; thr*=exp(-(uSigA+uSigS*.35)*t); vec3 n=nrm(q),r2=refract(d,-n,IOR); if(dot(r2,r2)<.5){ thr*=.5; r2=n; } d=r2; }
    s+=thr*(d.y>0.?min(soft(d),vec3(12)):vec3(.28,.26,.23)); }
  s/=float(uRays); vec3 X=normalize(cross(uSun,vec3(0,0,1))),Y=cross(X,uSun); float vis=0.,a0=h12(gl_FragCoord.xy+uFr*7.7)*6.2832; if(!in0) for(int i=0;i<4;i++){ float a=a0+float(i)*2.39996,r=sqrt((float(i)+.5)/4.)*.028; vis+=marchOut(p,normalize(uSun+(X*cos(a)+Y*sin(a))*r),6.)>=0.?0.:.25; } vec4 c=vec4(s,vis); o=mix(texture(uPrev,uv),c,uK); }`;
export const WET_FS = SCENE + `in vec2 uv; out vec4 o; uniform sampler2D uPrev; uniform float uK; uniform vec2 uOP;
#if GROW
uniform float uHWp; void main(){ vec2 w=uv*2.*uHW,cw=uW+uOW*uS; w+=2.*uHW*round((cw-w)/(2.*uHW)); vec2 P=(w-uW)/uS; float a=texture(uPrev,w/(2.*uHWp)).r*uK; if(any(greaterThan(abs(w-uOP),vec2(uHWp)))) a=0.; float c=smoothstep(.02,-.03,sd(vec3(P.x,.03,P.y))); o=vec4(max(a,c),0,0,1); }
#else
void main(){ vec2 P=uv*2.*HW; P+=2.*HW*round((uOW-P)/(2.*HW)); float a=texture(uPrev,uv).r*uK; if(any(greaterThan(abs(P-uOP),vec2(HW)))) a=0.; float c=smoothstep(.02,-.03,sd(vec3(P.x,.03,P.y))); o=vec4(max(a,c),0,0,1); }
#endif
`;
// ———— 主画面
export const MAIN_FS = SCENE + `in vec2 uv; out vec4 o; uniform vec3 uCam,uX,uY,uZ; uniform vec2 uRes,uJ; uniform float uFov,uAp,uFd; uniform vec4 uD[40]; uniform int uND,uEv,uSc; uniform vec3 uJk;
float J; uniform mat3 uIM;
#if GROW
uniform sampler2D uObj; uniform highp sampler2D uObjD; uniform sampler3D uGut;
mat3 qm(vec4 q){ vec3 a=q.xyz*2.; float x=q.x*a.x,y=q.y*a.y,z=q.z*a.z,xy=q.x*a.y,xz=q.x*a.z,yz=q.y*a.z,wx=q.w*a.x,wy=q.w*a.y,wz=q.w*a.z; return mat3(1.-y-z,xy+wz,xz-wy,xy-wz,1.-x-z,yz+wx,xz+wy,yz-wx,1.-x-y); }
vec4 gut(float slot,vec3 p){ p=clamp(p*.5+.5,.009,.991); return textureLod(uGut,vec3((p.x+slot)/8.,p.yz),0.); }
// 透过胶体看外面的物件：拿它在屏幕上的样子
#if OUT
uniform float uFlo; uniform sampler2D uImp; // uFlo：飘在太空里
vec3 scr(vec3 p,out float ok){ vec3 g=p-uCam; float z=dot(g,uZ); vec2 u=vec2(dot(g,uX),dot(g,uY))/max(z,.01)/uFov; u.x*=uRes.y/uRes.x; u=u*.5+.5; vec2 e=smoothstep(vec2(0),vec2(.05),u)*smoothstep(vec2(1),vec2(.95),u); ok=z>0.?e.x*e.y:0.; return textureLod(uObj,u,0.).rgb; }
vec3 world(vec3 o,vec3 d,float lod){ float k; vec3 c; if(uFlo<.5&&d.y<-.002){ vec3 p=o+d*(-max(o.y,0.)/d.y); c=scr(p,k); k*=smoothstep(14.,8.,length(p.xz-uC.xz)); return mix(soft(d),c,k); } c=scr(o+d*8.,k); return mix(lod>1.5?soft(d):env(d),c,k*smoothstep(.0,.35,dot(d,uZ))); }
vec3 seen(vec3 q,vec3 r,vec3 w){ return w; }
vec4 impN(float t,vec2 x){ return textureLod(uImp,(vec2(mod(t,4.),floor(t/4.)+2.)+.5+x*.47)*.25,0.); }
#else
vec3 seen(vec3 q,vec3 r,vec3 w){ if(r.y>-.02) return w; vec3 g=q+r*(q.y/-r.y)-uCam; vec2 u=vec2(dot(g,uX),dot(g,uY))/dot(g,uZ)/uFov; u.x*=uRes.y/uRes.x; u=u*.5+.5; if(any(lessThan(u,vec2(0)))||any(greaterThan(u,vec2(1)))) return w; vec4 c=textureLod(uObj,u,0.); return mix(w,c.rgb,c.a); }
#endif
#else
vec3 seen(vec3 q,vec3 r,vec3 w){ return w; }
#endif
#ifndef THIN
float micro(vec3 p,vec3 d,float L){ float s=0.; const float G=11.; vec3 a=(uIM*(p-uC))*G,b=(uIM*d)*G; float len=length(b),st=.8/len,t=st*.5; for(int i=0;i<18;i++){ if(t>L) break; vec3 x=a+b*t,c=floor(x); float h=h13(c+3.7); if(h>.62){ vec3 k=c+.25+.5*vec3(h13(c+11.),h13(c+23.),h13(c+37.)); vec3 v=k-x; float m=dot(v,b)/len; vec3 r=v-b/len*m; float R=.05+.11*fract(h*57.)*fract(h*57.); float q=length(r)/R; if(abs(m)<.9&&q<1.) s+=(q>.62?-.55:.0)+smoothstep(.3,.0,length(r/R-vec3(-.3,.45,0.)))*1.6; } t+=st; } return s; }
#endif
// 小气泡、小水珠的反光：长大版只取天空，地面着色每多抄一份就多编译一秒多
#if GROW
#define FAR(Q,R,L) soft(R)
#else
#define FAR(Q,R,L) world(Q,R,L)
#endif
vec3 sunGlint(vec3 d,float w){ float c=max(dot(d,uSun),0.); return uSunC*(exp((c-1.)/w)*.045/w); }
vec3 eye(vec3 q,vec3 n,vec3 d,float depth,vec3 cen){ vec3 g=normalize(uGaze-cen); float a=dot(n,g); vec3 c=vec3(.006,.005,.005)+vec3(.05,.022,.008)*pow(max(1.-max(-dot(d,n),0.),0.),3.); vec3 r=reflect(d,n); float f=.05+.6*pow(max(1.-max(-dot(d,n),0.),0.),4.); return c*(.6+.8*max(n.y,0.))+f*min(env(r),vec3(14))*exp(-uSigA*.25)+sunGlint(r,.004)*.01; }
#ifdef THIN
// 手机上只有第一段算散射：留个长度，出了循环再算，不套在里面，编得快
float g0=0.; vec3 scatter(vec3 p,vec3 d,vec3 thr){ vec3 col=vec3(0),Ls=normalize(refract(-uSun,vec3(0,1,0),1./IOR)*-1.),sT=uSigA+uSigS,amb=textureLod(uAmbT,vec2(.5),0.).rgb*.62; const int N=6; float dt=g0/float(N),co=dot(d,Ls),ph=.22+1.5*pow(max(co,0.),4.); for(int s=0;s<N;s++){ float t=(float(s)+J)*dt; vec3 x=p+d*t; float l=marchIn(x,Ls); vec3 I=uSunC*gobo(x+Ls*l)*exp(-(uSigA+uSigS*.4)*l)*ph*.42; float up=max(uBMin.y+uBSize.y-x.y,.1)*.45; I+=amb*exp(-uSigA*up*.8)*(.22+.78*smoothstep(0.,1.,x.y/(uBMin.y+uBSize.y))); col+=thr*exp(-sT*t)*uSigS*I*dt; } return col; }
#endif
vec3 inside(vec3 p,vec3 d,vec3 thr,float lod){ vec3 col=vec3(0); vec3 Ls=normalize(refract(-uSun,vec3(0,1,0),1./IOR)*-1.); vec3 sT=uSigA+uSigS;
#if WALK
  vec3 amb=textureLod(uAmbT,vec2(.5),0.).rgb*.62;
#define DEEP(h) (.22+.78*smoothstep(0.,1.,(h)/(uBMin.y+uBSize.y)))
#else
  vec3 amb=vec3(.40,.43,.45);
#define DEEP(h) 1.
#endif
 
  for(int e=0;e<uEv;e++){ float tx=marchIn(p,d),tb=tx; vec3 fe=p+d*tx; if(fe.y<0.&&d.y<0.){ tx-=fe.y/d.y; tx=max(tx,.001); tb=tx; } int id=-1;
    for(int k=0;k<uNB;k++){ vec3 c=p-uB[k].xyz; float b=dot(c,d),h=b*b-dot(c,c)+uB[k].w*uB[k].w; if(h>0.){ float t=-b-sqrt(h); if(t>.002&&t<tb){ tb=t; id=k; } } }
    for(int k=0;k<2;k++){ vec3 c=p-uE[k].xyz; float b=dot(c,d),h=b*b-dot(c,c)+uE[k].w*uE[k].w; if(h>0.){ float t=-b-sqrt(h); if(dot(c,c)<uE[k].w*uE[k].w) t=.002; if(t>=.002&&t<tb){ tb=t; id=100+k; } } }
#if GROW && !defined(FEW)
    vec3 il=vec3(0); { vec3 O=il,D=il; int k=-1,n=0; float R=1.,s=9.,t1=0.; if(e<3&&uNI>0) for(int i=min(uNI,0);i<150;i++){ if(s*R>=t1||n>29){ if(++k>=uNI) break; if(uIT[k].x>90.){ s=9.; t1=0.; R=1.; continue; } R=uIP[k].w; vec3 c=p-uIP[k].xyz; float b=dot(c,d),h=b*b-dot(c,c)+R*R; s=9.; t1=0.; n=0; if(h<=0.) continue; h=sqrt(h); mat3 M=qm(uIQ[k]); O=(c*M)/R; D=d*M; s=max(-b-h,.002)/R; t1=min(-b+h,tb); if(s*R>=t1) continue; } float v=gut(uIT[k].w,O+D*s).a; n++; if(v<.006){ tb=s*R; id=200+k; il=O+D*s; t1=0.; } else s+=max(v,.008); } }
#if OUT
    // 街上吃进来的：对着小图的远近一步步走进去
    if(e<3) for(int k=0;k<uNI;k++) if(uIT[k].x>90.){ float R=uIP[k].w; vec3 c=p-uIP[k].xyz; float b=dot(c,d),h=b*b-dot(c,c)+R*R; if(h<=0.) continue; h=sqrt(h); float s=max(-b-h,.002)/R,s1=min(-b+h,tb)/R; if(s>=s1) continue; vec3 o3=vec3(dot(c,uX),dot(c,uY),-dot(c,uZ))/R,d3=vec3(dot(d,uX),dot(d,uY),-dot(d,uZ)),x; float ds=(s1-s)/14.,z; bool hit=false; for(int i=0;i<14;i++){ s+=ds; x=o3+d3*s; z=impN(uIT[k].w,x.xy).w; if(z>-.6&&x.z<z/.47){ hit=true; break; } } if(!hit) continue; float a=s-ds,g=s; for(int i=0;i<4;i++){ float m=(a+g)*.5; x=o3+d3*m; z=impN(uIT[k].w,x.xy).w; if(z>-.6&&x.z<z/.47) g=m; else a=m; } x=o3+d3*g; tb=g*R; id=300+k; il=x; }
#endif
#endif
    // 胶里的散射：太阳照进来的那一份 + 环境
#ifdef THIN
    if(e==0) g0=tb;
#else
    if(e<uSc){ const int N=6; float dt=tb/float(N),co=dot(d,Ls),ph=.22+1.5*pow(max(co,0.),4.); for(int s=0;s<N;s++){ float t=(float(s)+J)*dt; vec3 x=p+d*t; float l=marchIn(x,Ls); vec3 I=uSunC*gobo(x+Ls*l)*exp(-(uSigA+uSigS*.4)*l)*ph*.42; float up=max(uBMin.y+uBSize.y-x.y,.1)*.45; I+=amb*exp(-uSigA*up*.8)*DEEP(x.y); col+=thr*exp(-sT*t)*uSigS*I*dt; } }
#endif
    else col+=thr*uSigS*amb*tb*.7;

#ifndef THIN
    if(e==0&&uSc>1){ float mb=micro(p,d,tb); col+=thr*exp(-sT*tb*.4)*max(mb,0.)*vec3(1.1,1.15,.9); thr*=1.+clamp(mb,-.6,0.); }
#endif
    thr*=exp(-sT*tb); vec3 q=p+d*tb;
#if OUT
    if(id>=300){ int k=id-300; vec2 u=(vec2(mod(uIT[k].w,4.),floor(uIT[k].w/4.))+.5+il.xy*.47)*.25; vec4 C=textureLod(uImp,u,0.); C/=max(min(C.a,1.),.2); vec3 n=normalize(textureLod(uImp,u+vec2(0,.5),0.).xyz+vec3(0,1e-4,0)); float self=clamp(C.a-1.,0.,1.),l=max(uBMin.y+uBSize.y-.2-q.y,.1)*.8; vec3 sun=uSunC*exp(-(uSigA+uSigS*.5)*l*.6),am=amb*(.70+.30*n.y)*(DEEP(q.y)*.6+.4)*1.3; thr=pow(max(thr,vec3(0)),vec3(.62)); vec3 al=mix(C.rgb,exp(-uSigA*.35)*.55,uIT[k].z*.55*(1.-self));
      return col+thr*mix(al*(am+sun*.38*max((dot(n,Ls)+.15)/1.15,0.))+.03*soft(reflect(d,n)),C.rgb,self); }
#endif
#if GROW && !defined(FEW)
    if(id>=200){ int k=id-200; float kk=uIT[k].x,sl=uIT[k].w,dg=kk>6.5&&kk<7.5?0.:uIT[k].z; mat3 M=qm(uIQ[k]); vec3 al=vec3(0),nl=vec3(0); for(int i=min(uNI,0);i<5;i++){ vec3 h=i>3?vec3(0):2.*vec3(((i+3)>>1)&1,(i>>1)&1,i&1)-1.; vec4 g=gut(sl,il+h*.026); nl+=h*g.a; al=g.rgb; } vec3 n=normalize(M*nl+vec3(0,1e-4,0)); float l=max(uBMin.y+uBSize.y-.2-q.y,.1)*.8; vec3 sun=uSunC*gobo(q)*exp(-(uSigA+uSigS*.5)*l*.6),am=amb*(.70+.30*n.y)*(DEEP(q.y)*.6+.4)*1.3,em=vec3(0); thr=pow(thr,vec3(.62)); // 少染一点绿，才认得出是什么
      if(kk>6.5&&kk<7.5&&il.y>.15){ float r=length(il.xz),a=atan(il.x,il.z); if(r<.78&&il.y<.205) al=mix(vec3(.02),vec3(.80,.81,.82),smoothstep(.650,.672,r)); em=vec3(1.,.09,.03)*(smoothstep(.030,.012,abs(r-.735))*smoothstep(.66,.62,abs(a))*9.+smoothstep(.026,.008,abs(length(il.xz-vec2(0,.42))-.06))*6.); }
      al=mix(al,exp(-uSigA*.35)*.55,dg*.55); return col+thr*(al*(am+sun*.38*max((dot(n,Ls)+.15)/1.15,0.))+.03*soft(reflect(d,n))+em); }
#endif
    if(id>=100){ vec4 E=uE[id-100]; vec3 n=normalize(q-E.xyz); return col+thr*eye(q,n,d,tb,E.xyz); }
    if(id>=0){ vec4 b=uB[id]; vec3 n=(q-b.xyz)/b.w; float c=-dot(d,n),f=fres(c,IOR,1.); vec3 r=reflect(d,n); if(f>.6){ d=r; p=q+n*.002; continue; } col+=thr*f*FAR(q,refract(r,vec3(0,-1,0)*sign(r.y),IOR)+vec3(0,.001,0),2.)*exp(-uSigA*.5); thr*=1.-f; vec3 i=refract(d,n,IOR); float l=2.*b.w*max(-dot(i,n),0.); vec3 q2=q+i*l,m=(q2-b.xyz)/b.w; d=refract(i,-m,1./IOR); p=q2+m*.002; if(dot(d,d)<.5) d=i; continue; }
#if OUT
    if(uFlo<.5&&q.y<.022){ float k; return col+thr*scr(vec3(q.x,0.,q.z),k)*.92; }
#else
    if(q.y<.022){ return col+thr*(floorFlat(q.xz,lod+.5)+stone(q.xz,lod+.5)*uSunC*(cauB(q.xz)-cau(q.xz))*edge(q.xz))*.92; }
#endif
    vec3 n=nrm(q); float c=max(dot(d,n),0.),f=fres(c,IOR,1.); if(f<.999){ vec3 r=refract(d,-n,IOR); col+=thr*(1.-f)*(seen(q,r,world(q,r,lod+1.))+sunGlint(r,.0025)*gobo(q)*.5); } thr*=f; if(max(max(thr.r,thr.g),thr.b)<.012) return col; d=reflect(d,n); p=q; }
  return col+thr*vec3(.35,.38,.36); }
#if OUT
#define MIRROR(P,R,F) (F)*world(P,R,2.)
#else
// 水珠、倒影、台面都要石板：先记下要哪一点、占几成，最后一起算一次。抄三份的话手机要多编好几秒
vec2 fP=vec2(0); float fL=2.,fG=.05; vec3 fW=vec3(0);
vec3 mirror(vec3 o,vec3 d,float f){ if(d.y<-.002){ vec3 p=o+d*max(-o.y/d.y,0.);
#if WALK
  float z=smoothstep(18.,12.,length(p.xz-uC.xz));
#else
  float z=smoothstep(9.,5.,length(p.xz));
#endif
  fP=p.xz; fW=vec3(f*z); return f*(1.-z)*soft(d); } return f*env(d); }
#define MIRROR(P,R,F) mirror(P,R,F)
#endif
vec3 slime(vec3 p,vec3 d,float lod){ vec3 n=nrm(p); vec3 lp=(p-uC); // 湿润表面的细微起伏
  vec3 w=vec3(n3(lp*5.3+7.),n3(lp*5.3+31.),n3(lp*5.3+53.))-.5; vec3 w2=vec3(n3(lp*17.+3.),n3(lp*17.+37.),n3(lp*17.+59.))-.5; vec3 m=normalize(n+w*.035+w2*.014); if(dot(m,d)>-.02) m=normalize(m-d*(dot(m,d)+.02));
  float c=max(-dot(d,m),0.),f=fres(c,1.,IOR); vec3 r=reflect(d,m); if(dot(r,n)<0.) r=normalize(r-n*dot(r,n)*1.02); vec3 col=MIRROR(p,r,f)+f*sunGlint(r,.0009)*gobo(p),x=refract(d,m,1./IOR); col+=inside(p,x,vec3(1.-f),lod);
#ifdef THIN
  col+=scatter(p,x,vec3(1.-f));
#endif
  return col; }
#if OUT
// 屋子外面：世界已经画好了，只把史莱姆叠上去
void main(){ vec2 f=gl_FragCoord.xy+uJ-.5; vec2 s=(f*2.-uRes)/uRes.y*uFov; J=mix(.5,fract(ign(gl_FragCoord.xy)+uFr*.61803),uJk.x); vec3 d=normalize(uZ+uX*s.x+uY*s.y); vec4 w=texelFetch(uObj,ivec2(gl_FragCoord.xy),0); float to=1./max(1.-texelFetch(uObjD,ivec2(gl_FragCoord.xy),0).r,1e-5)/dot(d,uZ),t=marchOut(uCam,d,40.),A=min(to,900.); vec3 c=w.rgb; if(t>=0.&&t<to+.02&&(uFlo>.5||uCam.y+d.y*t>-.004)){ c=slime(uCam+d*t,d,0.); A=-t; } if(any(isnan(c))||any(isinf(c))) c=vec3(0); o=vec4(min(c,vec3(60)),A); }`+`
#else
// 反射里的史莱姆：便宜版
vec3 slimeLite(vec3 p,vec3 d){ vec3 n=nrm(p); float f=fres(max(-dot(d,n),0.),1.,IOR); vec3 r=refract(d,n,1./IOR); float t=marchIn(p,r); vec3 q=p+r*t,m=nrm(q),x=refract(r,-m,IOR); if(dot(x,x)<.5) x=reflect(r,m); vec3 a=exp(-(uSigA+uSigS)*t); return f*soft(reflect(d,n))+(1.-f)*(a*(x.y<0.?vec3(.4):soft(x))+uSigS*t*.5*exp(-uSigA*t*.6)); }
// 水珠：球冠，折射看到底下的石头，背光一侧聚光
vec3 bead(vec3 q,vec3 d,vec4 D){ vec3 cen=vec3(D.x,-.62*D.z,D.y); vec3 n=normalize(q-cen); float c=max(-dot(d,n),0.),f=fres(c,1.,1.33); vec3 r=reflect(d,n); vec3 col=f*(FAR(q,r,3.)+sunGlint(r,.0016)*gobo(q)); vec3 t=refract(d,n,1./1.33); t.y=min(t.y,-.05); vec2 g=q.xz+t.xz*(q.y/-t.y); vec2 k=(g-D.xy)/D.z; float b=dot(k,-normalize(uSun.xz)); vec4 fm=floorMap(g); float sv=gobo(vec3(g.x,0.,g.y))*fm.a; vec3 L=fm.rgb*(.55+.3*smoothstep(-.6,.9,b))+uSunC*.6*uSun.y*sv*(.35+3.2*smoothstep(.25,.95,b)*smoothstep(1.5,.9,length(k)))+uSunC*cau(g); fP=g; fL=2.; fW=(1.-f)*.8*L; return col; }
void tablePre(vec3 p,vec3 d,float dist){ float coc=abs(dist-uFd)*uAp*2.2,px=dist*uFov/uRes.y*2.; fP=p.xz; fL=max(log2(max(coc*1.4,px/max(-d.y,.15)*.7)*256.+1e-4),0.); fG=.05+coc*(1.-uJk.z)*.28; }
vec3 table(vec3 p,vec3 d,vec4 s,vec3 li){ vec2 P=p.xz; float lod=fL; vec3 N=vec3(0,1,0); const float drop=0.; float sh=1.; vec3 add=vec3(0);
  for(int i=0;i<uND;i++){ vec4 D=uD[i]; vec2 k=P-D.xy; float r=length(k)/D.z; if(r<3.2){ float a=dot(k/max(length(k),1e-4),-normalize(uSun.xz)); sh*=1.-.5*smoothstep(1.9,1.,r)*smoothstep(-.2,.9,a); add+=uSunC*.6*gobo(p)*.55*exp(-(r-1.45)*(r-1.45)*20.25)*smoothstep(.80,1.,a); } }
  float wet=max(wetAt(P),0.); vec3 alb=s.rgb*s.rgb; float rough=s.a; vec3 t=stoneNrm(P,lod); alb=mix(alb,pow(max(alb,vec3(0)),vec3(1.35))*.86,max(wet,drop*.6)); vec3 n=drop>0.?N:normalize(vec3((t.xy*2.-1.)*.4*(1.-.8*wet),1.).xzy);
  vec3 col=alb*(li*sh+add); vec3 r=reflect(d,n); if(r.y<.01) r=normalize(vec3(r.x,.01,r.z)); float c=max(-dot(d,n),0.),F=.04+.96*p5(1.-c); float gl=drop>0.?1.:mix((1.-rough)*.62,1.,wet); 
  vec3 rj=r; if(drop<.5&&wet<.5){ vec2 u=h22(gl_FragCoord.xy+uFr*11.3)-.5; rj=normalize(r+vec3(u.x,abs(u.y)*.5,u.y)*.13*rough*uJk.y); } float h=marchOut(p+vec3(0,.006,0),rj,7.); vec3 R=h>=0.?slimeLite(p+vec3(0,.006,0)+rj*h,rj):(wet>.5?soft(r):(soft(r)+soft(normalize(r+vec3(0,.10*rough,0)))+soft(normalize(r+vec3(0,.22*rough,0))))/3.); col=mix(col,R,F*gl); float sv=mix(1.,floorMap(P).a,edge(P))*gobo(p); col+=F*sv*(drop>.5?sunGlint(r,.0012):sunGlint(r,mix(.02+.06*rough,.003,wet))*.5); return col; }
void main(){ vec2 f=gl_FragCoord.xy+uJ-.5; vec2 s=(f*2.-uRes)/uRes.y*uFov; J=mix(.5,fract(ign(gl_FragCoord.xy)+uFr*.61803),uJk.x); vec3 d=normalize(uZ+uX*s.x+uY*s.y),ro=uCam;
  vec2 u=vec2(fract(ign(gl_FragCoord.xy+31.)+uFr*.7548),fract(ign(gl_FragCoord.xy+77.)+uFr*.5698)); float a=u.x*2.*PI; vec2 l=sqrt(u.y)*vec2(cos(a),sin(a))*uAp*uJk.z; vec3 fp=ro+d*(uFd/dot(d,uZ)); vec3 ro2=ro+uX*l.x+uY*l.y,d2=normalize(fp-ro2);
  float t=marchOut(ro2,d2,40.),tf=d2.y<0.?-ro2.y/d2.y:1e9; vec3 c; vec3 pf=ro2+d2*tf; float bw=.2+abs(tf-uFd)*uAp*(1.-uJk.z)*4.; int way=0;
#if WALK
  float back=1.;
#else
  float back=smoothstep(-5.2-bw,-5.2+bw,pf.z);
#endif
 
  float A=min(tf,900.); int di=-1; float td=1e9; if(tf<30.) for(int i=0;i<uND;i++){ vec4 D=uD[i]; vec3 oc=ro2-vec3(D.x,-.62*D.z,D.y); float R=1.177*D.z,b=dot(oc,d2),h=b*b-dot(oc,oc)+R*R; if(h>0.){ float x=-b-sqrt(h); if(x>0.&&x<td&&ro2.y+d2.y*x>0.){ td=x; di=i; } } }

#if GROW
  vec4 ob0=texelFetch(uObj,ivec2(gl_FragCoord.xy),0); float to=texelFetch(uObjD,ivec2(gl_FragCoord.xy),0).r*90.;
  if(ob0.a>.5&&(t<0.||to<t)&&(di<0||to<td)){ c=ob0.rgb; A=to; } else
#endif
  if(di>=0&&(t<0.||td<t)){ c=bead(ro2+d2*td,d2,uD[di]); A=td; way=1; }
  else if(t>=0.&&t<tf+.004){ c=slime(ro2+d2*t,d2,0.); A=-t; if(fW.x>0.) way=2; } else { c=textureLod(uSoft,euv(d),0.).rgb*.6; if(tf<1e8&&back>0.){ tablePre(pf,d2,tf); way=3; } }
  if(way>0){ vec4 s=stoneTex(fP,fL); vec3 li=vec3(1); if(way>1) li=lightAtS(fP,fG); c=way>2?mix(c*.6,table(pf,d2,s,li),back):c+fW*s.rgb*s.rgb*li; }
  if(any(isnan(c))||any(isinf(c))) c=vec3(0); o=vec4(min(c,vec3(60)),A); }
#endif
`;
// ———— 时间累积、辉光、调色
export const TAA = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uA,uH; uniform float uK,uClamp;
#if WALK
uniform vec3 uCam,uX,uY,uZ,uPC,uPX,uPY,uPZ,uMv; uniform vec2 uRes; uniform float uFov;
#if GROW
uniform float uRs; uniform vec3 uRo;
#endif
// 镜头在动：先算这个点上一帧在屏幕哪里，再取历史（五点 Catmull-Rom，反复取样不糊）
vec3 hist(ivec2 p,ivec2 m,vec3 now){ float a=texelFetch(uA,p,0).a,s=a; for(int i=0;i<4;i++){ float b=texelFetch(uA,clamp(p+ivec2(i<2?i*2-1:0,i<2?0:i*2-5),ivec2(0),m),0).a; if(b<0.&&s>=0.) s=b; }
  vec2 f=gl_FragCoord.xy,q=(f*2.-uRes)/uRes.y*uFov; vec3 w=uCam+normalize(uZ+uX*q.x+uY*q.y)*abs(s); if(s<0.) w-=uMv;
#if GROW
  else w=w*uRs+uRo; // 世界缩小了多少
#endif
  vec3 r=w-uPC; vec2 x=(vec2(dot(r,uPX),dot(r,uPY))/dot(r,uPZ)/uFov*uRes.y+uRes)*.5; if(any(lessThan(x,vec2(1)))||any(greaterThan(x,uRes-1.))) return now;
  vec2 c=floor(x-.5)+.5,t=x-c,w0=t*(-.5+t*(1.-.5*t)),w1=1.+t*t*(-2.5+1.5*t),w2=t*(.5+t*(2.-1.5*t)),w3=t*t*(-.5+.5*t),wm=w1+w2,cm=(c+w2/wm)/uRes,c0=(c-1.)/uRes,c3=(c+2.)/uRes;
  vec4 z=vec4(textureLod(uH,vec2(cm.x,c0.y),0.).rgb,1.)*(wm.x*w0.y)+vec4(textureLod(uH,vec2(c0.x,cm.y),0.).rgb,1.)*(w0.x*wm.y)+vec4(textureLod(uH,cm,0.).rgb,1.)*(wm.x*wm.y)+vec4(textureLod(uH,vec2(c3.x,cm.y),0.).rgb,1.)*(w3.x*wm.y)+vec4(textureLod(uH,vec2(cm.x,c3.y),0.).rgb,1.)*(wm.x*w3.y); return max(z.rgb/z.a,0.); }
#else
vec3 hist(ivec2 p,ivec2 m,vec3 now){ return texelFetch(uH,p,0).rgb; }
#endif
void main(){ ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(uA,0)-1; vec3 c=texelFetch(uA,p,0).rgb,h=hist(p,m,c); vec3 a=vec3(0),b=vec3(0); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 s=texelFetch(uA,clamp(p+ivec2(x,y),ivec2(0),m),0).rgb; s=s/(1.+max(s.r,max(s.g,s.b))); a+=s; b+=s*s; } a/=9.; b=sqrt(max(b/9.-a*a,0.)); vec3 ht=h/(1.+max(h.r,max(h.g,h.b))),ct=c/(1.+max(c.r,max(c.g,c.b))); ht=mix(ht,clamp(ht,a-b*1.6,a+b*1.6),uClamp); vec3 r=mix(ht,ct,uK); o=vec4(r/max(1.-max(r.r,max(r.g,r.b)),1e-3),1); }`;
export const DOWN = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uA; uniform float uTh; void main(){ vec2 e=1./vec2(textureSize(uA,0)); vec3 s=vec3(0); for(int y=-1;y<=1;y+=2)for(int x=-1;x<=1;x+=2) s+=min(texture(uA,uv+vec2(x,y)*e).rgb,vec3(30)); s*=.25; float l=max(s.r,max(s.g,s.b)); o=vec4(s*smoothstep(uTh,uTh*2.+.001,l),1); }`;
export const UP = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uA; uniform float uW; void main(){ vec2 e=1./vec2(textureSize(uA,0)); vec3 s=vec3(0); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ float w=float((2-abs(x))*(2-abs(y)))/16.; s+=w*texture(uA,uv+vec2(x,y)*e).rgb; } o=vec4(s*uW,1); }`;
export const POST = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uA,uBl; uniform float uExp,uFr,uGr,uGrey,uBlK; uniform vec2 uRes;
vec3 agx(vec3 v){ v=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*v; v=clamp((log2(max(v,1e-6))+12.47393)/(4.026069+12.47393),0.,1.); vec3 x2=v*v,x4=x2*x2; return 15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232; }
void main(){ vec2 k=uv-.5; vec3 c=texture(uA,uv).rgb; c+=texture(uBl,uv).rgb*(.05+uBlK); c=mix(c,vec3(dot(c,vec3(.2126,.7152,.0722))),uGrey); c*=uExp; c*=1.-.5*dot(k,k)*1.3; c=agx(c); vec3 l=vec3(dot(c,vec3(.2126,.7152,.0722))); c=pow(max(c,0.),vec3(1.22)); c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.09); mat3 m=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116); c=m*c; c=clamp(c,0.,1.); 
  float g=h12(gl_FragCoord.xy+fract(uFr*.37)*311.)-.5; c+=g*uGr; o=vec4(c,1); }`;
