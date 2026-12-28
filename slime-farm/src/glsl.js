// 史莱姆农场的着色器。单位：一只体积为 1 的史莱姆半径约 1；台面 y=0；颜色都是线性的，最后一步才调色
import { HEAD } from './base.js';
export const RECT = `#version 300 es
uniform vec4 uRc; void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1); gl_Position=vec4(mix(uRc.xy,uRc.zw,p),0,1); }`;
// ———— 公共：光、台面
export const COM = HEAD + `
uniform sampler2D uEnv,uSoft,uStone,uStoneN,uLM,uCau,uAmbT; uniform vec3 uSun,uSunC; uniform vec2 uMapH; uniform float uT,uFr;
const float IOR=1.41;
vec2 euv(vec3 d){ return vec2(atan(d.z,d.x)/(2.*PI)+.5,acos(clamp(d.y,-1.,1.))/PI); }
vec3 env(vec3 d){ return textureLod(uEnv,euv(d),0.).rgb; }
vec3 soft(vec3 d){ return textureLod(uSoft,euv(d),0.).rgb; }
vec3 amb0(){ return textureLod(uAmbT,vec2(.5),0.).rgb; }
float fres(float c,float n1,float n2){ float s=n1/n2*sqrt(max(0.,1.-c*c)); if(s>=1.) return 1.; float ct=sqrt(1.-s*s),a=(n1*c-n2*ct)/(n1*c+n2*ct),b=(n1*ct-n2*c)/(n1*ct+n2*c); return .5*(a*a+b*b); }
// 阳光从一排窗格里进来
float goboS(vec3 p,float s){ vec2 q=p.xz-uSun.xz/uSun.y*p.y; q=mat2(.86,.51,-.51,.86)*(q-vec2(.6,-.4)); vec2 T=vec2(8.6,9.2),gk=floor(q/T+.5); q-=gk*T; vec2 c=vec2(2.75,3.3),k=q/c+.5,f=abs(fract(k)-.5)*c; vec2 m=smoothstep(c*.5-.12-s,c*.5-.12+s,f)*min(1.,.18/s),e=smoothstep(vec2(4.1,4.4)+s-.05,vec2(3.95,4.2)-s+.05,abs(q)); return (1.-max(m.x,m.y))*e.x*e.y; }
float gobo(vec3 p){ return goboS(p,.06); }
vec2 mapUV(vec2 p){ return p/(2.*uMapH)+.5; }
vec4 lm(vec2 p){ return textureLod(uLM,mapUV(p),0.); }
vec3 cau(vec2 p){ return textureLod(uCau,mapUV(p),0.).rgb; }
vec3 lightAt(vec2 p){ vec4 f=lm(p); return amb0()*f.rgb+uSunC*(.6*uSun.y*f.a*gobo(vec3(p.x,0,p.y)))+uSunC*cau(p); }
vec3 sunGlint(vec3 d,float w){ float c=max(dot(d,uSun),0.); return uSunC*(exp((c-1.)/w)*.045/w); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
`;
const CAM = `uniform vec3 uCam,uX,uY,uZ; uniform vec2 uRes,uJ; uniform float uFov;
uniform vec2 uOrg; vec3 ray(){ vec2 f=gl_FragCoord.xy+uOrg+uJ-.5,s=(f*2.-uRes)/uRes.y*uFov; return normalize(uZ+uX*s.x+uY*s.y); }
float dep(float t,vec3 d){ return clamp(t*dot(d,uZ)/90.,0.,1.); }
`;
// ———— 台面和背景
export const WORLD = COM + CAM + `out vec4 o; uniform float uFd,uAp; uniform vec2 uTab; uniform vec4 uBrd,uPla;
float rr(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
vec3 back(vec3 d){ vec3 e=normalize(d+vec3(-.10,.62,0)); vec3 c=vec3(0); for(int i=0;i<14;i++){ float a=float(i)*2.39996,r=.075*sqrt((float(i)+.5)/14.); c+=textureLod(uEnv,euv(normalize(e+vec3(cos(a)*r,sin(a)*r,0))),3.2).rgb; } return c/14.*.8; }
void main(){ vec3 d=ray(); float t=d.y<0.?-uCam.y/d.y:1e9; vec3 p=uCam+d*t; vec3 c;
  if(d.y>=0.||p.z<-uTab.y){ c=back(d); }
  else { vec2 P=p.xz; float px=t*uFov/uRes.y*2.,coc=abs(t-uFd)*uAp*(p.z<-3.?1.+(-3.-p.z)*.8:1.),lod=max(log2(max(coc*1.4,px/max(-d.y,.15)*.7)*128.+1e-4),0.);
    vec4 s=textureLod(uStone,P/16.+.5,lod); vec3 al=s.rgb*s.rgb,tn=textureLod(uStoneN,P/16.+.5,lod).rgb; float ro=s.a; vec3 n=normalize(vec3((tn.xy*2.-1.)*.4,1.).xzy);
    float gk=1.;
    { vec2 q=P-uBrd.xy; float e=rr(q,uBrd.zw,.22); vec2 sd2=q+vec2(-.10,-.11); float sh=smoothstep(.10,-.04,rr(sd2,uBrd.zw,.22)); gk*=1.-.62*sh*step(0.,e); gk*=1.-.35*smoothstep(.22,0.,e)*step(0.,e);
      if(e<0.){ float y=q.y*3.1+.25*n2(vec2(q.x*.35,3.)),g=fbm(vec2(q.x*.55+floor(y)*7.3,q.y*9.+fbm(vec2(q.x*.8,q.y*3.))*2.2)),h=fbm(vec2(q.x*2.2,q.y*46.)); al=mix(vec3(.150,.072,.030),vec3(.400,.215,.095),smoothstep(.22,.74,g))*(.78+.40*h); al*=1.+.35*smoothstep(-.05,-.005,e); ro=.46; n=normalize(vec3((h-.5)*.10,1.,(g-.5)*.16+.55*smoothstep(-.07,.0,e)*sign(q.y)*step(uBrd.w-.12,abs(q.y)))); } }
    { vec2 q=P-uPla.xy; float r=length(q)/uPla.z; vec2 u=q/max(length(q),1e-3); float sh=smoothstep(1.10,.94,length(q-vec2(.13,.15))/uPla.z)*step(1.,r); gk*=1.-.5*sh; gk*=1.-.35*smoothstep(1.12,1.,r)*step(1.,r); if(r<1.){ al=vec3(.80,.79,.76)*(1.-.16*smoothstep(.05,.0,abs(r-.70)))*(1.-.10*smoothstep(.72,.60,r)); al=mix(al,vec3(.16,.22,.30),smoothstep(.012,.004,abs(r-.955))*.55); ro=.10; float s=.62*smoothstep(.66,.74,r)*(1.-smoothstep(.90,.96,r))-.95*smoothstep(.95,.99,r); n=normalize(vec3(-u.x*s,1.,-u.y*s)); al*=.92+.5*max(dot(n,uSun)-uSun.y,-.3); gk*=1.+uPla.w*.55; } }
    vec3 li=lightAt(P)*gk; c=al*li; vec3 r=reflect(d,n); r.y=max(r.y,.01); r=normalize(r); float F=.04+.96*p5(1.-max(-dot(d,n),0.)); float gl=(1.-ro)*.62; vec4 f=lm(P);
    vec3 R=(soft(r)+soft(normalize(r+vec3(0,.10*ro,0)))+soft(normalize(r+vec3(0,.22*ro,0))))/3.; c=mix(c,R*f.rgb,F*gl); c+=F*f.a*gobo(vec3(P.x,0,P.y))*sunGlint(r,.02+.06*ro)*.5;
    float b=smoothstep(-uTab.y+.42,-uTab.y,p.z); c=mix(c,back(d),b); }
  o=vec4(c,1); }`;
// ———— 手机档的台面：不变的部分
export const STAT = COM + CAM + `layout(location=0) out vec4 o; layout(location=1) out vec4 o1; uniform float uFd,uAp; uniform vec2 uTab; uniform vec4 uBrd,uPla;
float rr(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
vec3 back(vec3 d){ vec3 e=normalize(d+vec3(-.10,.62,0)); vec3 c=vec3(0); for(int i=0;i<14;i++){ float a=float(i)*2.39996,r=.075*sqrt((float(i)+.5)/14.); c+=textureLod(uEnv,euv(normalize(e+vec3(cos(a)*r,sin(a)*r,0))),3.2).rgb; } return c/14.*.8; }
void main(){ vec3 d=ray(); float t=d.y<0.?-uCam.y/d.y:1e9; vec3 p=uCam+d*t; vec3 c;
  o=vec4(0); if(d.y>=0.||p.z<-uTab.y){ o1=vec4(back(d),0); }
  else { vec2 P=p.xz; float px=t*uFov/uRes.y*2.,coc=abs(t-uFd)*uAp*(p.z<-3.?1.+(-3.-p.z)*.8:1.),lod=max(log2(max(coc*1.4,px/max(-d.y,.15)*.7)*128.+1e-4),0.);
    vec4 s=textureLod(uStone,P/16.+.5,lod); vec3 al=s.rgb*s.rgb,tn=textureLod(uStoneN,P/16.+.5,lod).rgb; float ro=s.a; vec3 n=normalize(vec3((tn.xy*2.-1.)*.4,1.).xzy);
    float gk=1.;
    { vec2 q=P-uBrd.xy; float e=rr(q,uBrd.zw,.22); vec2 sd2=q+vec2(-.10,-.11); float sh=smoothstep(.10,-.04,rr(sd2,uBrd.zw,.22)); gk*=1.-.62*sh*step(0.,e); gk*=1.-.35*smoothstep(.22,0.,e)*step(0.,e);
      if(e<0.){ float y=q.y*3.1+.25*n2(vec2(q.x*.35,3.)),g=fbm(vec2(q.x*.55+floor(y)*7.3,q.y*9.+fbm(vec2(q.x*.8,q.y*3.))*2.2)),h=fbm(vec2(q.x*2.2,q.y*46.)); al=mix(vec3(.150,.072,.030),vec3(.400,.215,.095),smoothstep(.22,.74,g))*(.78+.40*h); al*=1.+.35*smoothstep(-.05,-.005,e); ro=.46; n=normalize(vec3((h-.5)*.10,1.,(g-.5)*.16+.55*smoothstep(-.07,.0,e)*sign(q.y)*step(uBrd.w-.12,abs(q.y)))); } }
    { vec2 q=P-uPla.xy; float r=length(q)/uPla.z; vec2 u=q/max(length(q),1e-3); float sh=smoothstep(1.10,.94,length(q-vec2(.13,.15))/uPla.z)*step(1.,r); gk*=1.-.5*sh; gk*=1.-.35*smoothstep(1.12,1.,r)*step(1.,r); if(r<1.){ al=vec3(.80,.79,.76)*(1.-.16*smoothstep(.05,.0,abs(r-.70)))*(1.-.10*smoothstep(.72,.60,r)); al=mix(al,vec3(.16,.22,.30),smoothstep(.012,.004,abs(r-.955))*.55); ro=.10; float s=.62*smoothstep(.66,.74,r)*(1.-smoothstep(.90,.96,r))-.95*smoothstep(.95,.99,r); n=normalize(vec3(-u.x*s,1.,-u.y*s)); al*=.92+.5*max(dot(n,uSun)-uSun.y,-.3); } }
    vec3 r=reflect(d,n); r.y=max(r.y,.01); r=normalize(r); float F=.04+.96*p5(1.-max(-dot(d,n),0.)); float gl=(1.-ro)*.62;
    vec3 R=(soft(r)+soft(normalize(r+vec3(0,.10*ro,0)))+soft(normalize(r+vec3(0,.22*ro,0))))/3.; float gw=.02+.06*ro,gs=exp((max(dot(r,uSun),0.)-1.)/gw)*.045/gw;
    float b=smoothstep(-uTab.y+.42,-uTab.y,p.z); o=vec4(al*gk*(1.-F*gl)*(1.-b),gobo(vec3(P.x,0,P.y))); o1=vec4(R*F*gl*(1.-b)+(b>0.?back(d)*b:vec3(0)),F*gs*.5*(1.-b)); } }`;
// 每帧：存好的桌面乘上这一刻的光
export const LIT = COM + CAM + `out vec4 o; uniform sampler2D uS0,uS1; uniform vec4 uPla;
void main(){ ivec2 i=ivec2(gl_FragCoord.xy); vec4 a=texelFetch(uS0,i,0),b=texelFetch(uS1,i,0); vec3 c=b.rgb; vec3 d=ray(); if(d.y<0.&&dot(a,vec4(1))>0.){ vec2 P=uCam.xz-d.xz*(uCam.y/d.y); vec4 f=lm(P); float h=length(P-uPla.xy)<uPla.z?1.+uPla.w*.55:1.; c=a.rgb*h*(amb0()*f.rgb+uSunC*(.6*uSun.y*f.a*a.a+cau(P)))+b.rgb*f.rgb+uSunC*(b.a*f.a*a.a); } o=vec4(c,1); }`;
// 存好的一小块贴回去
export const COMP = `#version 300 es
precision highp float; precision highp sampler2D; uniform sampler2D uA; uniform vec2 uOff; out vec4 o; void main(){ o=texelFetch(uA,ivec2(gl_FragCoord.xy-uOff),0); }`;
// ———— 一团胶：最多三瓣，圆滑地连在一起
// 手机档在文件头上加 #define LO（少采样、厚度直接算）和 #define ONE（只有一瓣、肚子里没东西的，最常见）
export const BODY = COM + `
#ifdef LO
#define uQl 0
#else
uniform int uQl;
#endif
uniform vec4 uL[3],uM[3],uPl[4],uPu; uniform vec3 uA[3],uS[3]; uniform int uNL,uNP; uniform float uKb,uFl,uBase; uniform vec3 uBc; uniform float uBr; // 瓣：底心 半径；高比 倾斜 种子
uniform vec4 uF[3]; uniform vec3 uFA[3],uFS[3]; uniform int uNF; // 正在化开的颜色
float smn(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float lobe(vec3 p,vec4 L,vec4 M){ float r=L.w,h=M.x; vec3 q=(p-L.xyz)/r; float y=max(q.y,0.); q.xz-=M.yz*y*y; q.xz/=1.+.17*uFl*exp(-y*5.); float w=1./sqrt(h); vec3 a=vec3(1.03*w,.86*h,1.03*w); q.y-=.34*h; float b=.030*(sin(q.x*2.9+M.w)*sin(q.z*2.5+M.w*1.7)+sin(q.y*4.1+q.x*1.7+M.w*2.3)*.6); float k0=length(q/a),k1=length(q/(a*a)); return (k0*(k0-1.)/max(k1,1e-3)+b)*r/(1.+2.*length(M.yz)*min(y,1.8)); }
float sd(vec3 p){ float d=lobe(p,uL[0],uM[0]);
#ifndef ONE
  for(int i=1;i<uNL;i++) d=smn(d,lobe(p,uL[i],uM[i]),uKb);
#endif
#ifndef LO
  if(uPu.w>0.) d=smn(d,length(p-uPu.xyz)-uPu.w,.5*uL[0].w);
#endif
  if(uNP>0) for(int i=0;i<uNP;i++) d=-smn(-d,-(dot(p.xz,uPl[i].xy)-uPl[i].z),uPl[i].w); return -smn(-d,p.y-uBase,.16*uL[0].w); }
vec3 nrm(vec3 p){ vec3 n=vec3(0); for(int i=min(uNL-3,0);i<0;i++); for(int i=0;i<4;i++){ vec3 h=.5773*(2.*vec3(((i+3)>>1)&1,(i>>1)&1,i&1)-1.); n+=h*sd(p+h*.012); } return normalize(n+vec3(0,1e-6,0)); }
vec2 ball(vec3 o,vec3 d,vec4 b){ vec3 c=o-b.xyz; float k=dot(c,d),h=k*k-dot(c,c)+b.w*b.w; if(h<0.) return vec2(1,-1); h=sqrt(h); return vec2(-k-h,-k+h); }
float marchOut(vec3 o,vec3 d,float tmax){ vec2 b=ball(o,d,vec4(uBc,uBr)); if(b.x>b.y) return -1.; float t=max(b.x,0.); tmax=min(tmax,b.y); float E=uQl>0?.002:.005; for(int i=0;i<48;i++){ float s=sd(o+d*t); if(s<E) return t; t+=max(s*.88,E*2.); if(t>tmax) return -1.; } return sd(o+d*t)<.03?t:-1.; }
float marchIn(vec3 o,vec3 d){ float t=.02,E=uQl>0?.002:.008; for(int i=0;i<30;i++){ float s=-sd(o+d*t); if(s<E) return t; t+=max(s*.92,E*3.); if(t>8.) break; } return t; }
// 从里面的一点朝某个方向还要走多远才出去：当成椭球直接算
float away(vec3 x,vec3 d,vec4 L,vec4 M){ float w=1./sqrt(M.x); vec3 a=vec3(1.03*w,.86*M.x,1.03*w),q=((x-L.xyz)/L.w-vec3(0,.34*M.x,0))/a,u=d/a; float A=dot(u,u),B=dot(q,u),D=B*B-A*(dot(q,q)-1.); return D>0.?max((-B+sqrt(D))/A,0.)*L.w:0.; }
float thick(vec3 x,vec3 d){ float l=away(x,d,uL[0],uM[0]);
#ifndef ONE
  for(int i=1;i<uNL;i++) l=max(l,away(x,d,uL[i],uM[i]));
#endif
  return l; }
// 这一点的颜色：两瓣之间、刚吃下去的东西周围，边界是搅开的
void med(vec3 x,out vec3 a,out vec3 s){ a=uA[0]; s=uS[0];
#ifndef ONE
  if(uNL>1||uNF>0){ float n=n3(x*2.6+3.)+.5*n3(x*6.1+9.)-.75;
    if(uNL>1){ float w0=1e-3,k=0.; a=s=vec3(0); for(int i=0;i<uNL;i++){ float r=length((x-uL[i].xyz)/uL[i].w-vec3(0,.4,0)),w=exp(-6.*(r+n*.5*(i==0?1.:-1.))); a+=uA[i]*w; s+=uS[i]*w; w0+=w; } a/=w0; s/=w0; }
    for(int i=0;i<uNF;i++){ float r=length(x-uF[i].xyz)/uF[i].w,k=smoothstep(1.,.15,r+n*.55); a+=uFA[i]*k; s+=uFS[i]*k; } }
#endif
}
`;
// ———— 光子：阳光折进胶里，在台面上聚成有颜色的光斑
export const PHOTON = BODY + `uniform int uSide; uniform float uRad,uJt,uPx; out vec3 vC;
void main(){ gl_PointSize=5.; gl_Position=vec4(9,9,0,1); vC=vec3(0); int i=gl_VertexID; vec2 g=vec2(i%uSide,i/uSide)+h22(vec2(i%977,i/977)+fract(uFr*.618)*91.); vec2 q=(g/float(uSide)*2.-1.)*uRad; vec3 X=normalize(cross(uSun,vec3(0,0,1))),Y=cross(X,uSun);
  vec3 p0=uBc+X*q.x+Y*q.y+uSun*uBr*2.,d=-normalize(uSun+.008*(X*(h12(g*1.7)-.5)+Y*(h12(g*2.3+5.)-.5))); float t=marchOut(p0,d,20.); if(t<0.) return; vec3 p=p0+d*t; if(p.y<.004) return; vec3 n=nrm(p); float c=max(-dot(d,n),0.); vec3 thr=vec3(1.-fres(c,1.,IOR))*gobo(p); d=refract(d,n,1./IOR); vec3 jt=vec3(h12(g*3.1+uFr*.13),h12(g*4.7+1.+uFr*.17),h12(g*5.9+2.+uFr*.19))+vec3(h12(g*6.1+3.),h12(g*7.3+4.),h12(g*8.9+5.))-1.; d=normalize(d+jt*uJt);
  for(int k=0;k<4;k++){ float s=marchIn(p,d); vec3 q=p+d*s,a,b; med(p+d*s*.5,a,b); thr*=exp(-(a+b*.55)*s); vec2 hit; bool ok=false;
    if(q.y<.03+uBase&&uBase<.02){ hit=q.xz; ok=true; } else { n=nrm(q); float f=fres(max(dot(d,n),0.),IOR,1.); if(f<.98){ vec3 r=refract(d,-n,IOR); if(r.y<-.01){ hit=(q+r*(q.y/-r.y)).xz; thr*=1.-f; ok=true; } else if(f<.3) return; } }
    if(ok){ float cell=2.*uRad/float(uSide); vC=min(thr*cell*cell/(uPx*uPx)/12.4,vec3(4)); gl_Position=vec4(hit/uMapH,0,1); return; }
    d=reflect(d,n); p=q; } }`;
export const PHOTON_FS = `#version 300 es
precision highp float; in vec3 vC; out vec4 o; void main(){ vec2 p=gl_PointCoord*2.-1.; o=vec4(vC*exp(-dot(p,p)*1.6),1); }`;
// ———— 胶挡住的光：乘到台面受光图上
export const SHADE = BODY + `uniform vec2 uLR; out vec4 o;
void main(){ vec2 P=(gl_FragCoord.xy/uLR*2.-1.)*uMapH; vec3 p=vec3(P.x,.01,P.y); float vis=1.,t=0.; vec2 b=ball(p,uSun,vec4(uBc,uBr*1.25)); if(b.x<b.y&&b.y>0.){ t=max(b.x,.0); for(int i=0;i<34;i++){ float s=sd(p+uSun*t); vis=min(vis,.5+.5*s/(.045*t+.02)); if(vis<=0.||t>b.y) break; t+=max(s*.85,.02); } vis=smoothstep(0.,1.,max(vis,0.)); }
  vec3 A=uA[0]+uS[0]*.35,am=vec3(1); for(int i=0;i<uNL;i++){ float r=uL[i].w; vec3 c=uL[i].xyz+vec3(0,.40*r*uM[i].x,0)-p; float D=length(c),k=clamp(r*r*1.05/(D*D),0.,1.)*clamp(c.y/D*.75+.42,0.,1.); k=mix(k,1.,smoothstep(r*1.05,r*.6,length(c.xz))*smoothstep(.5,.0,uBase)); k*=smoothstep(uBr*1.66,uBr*.95,length(P-uBc.xz)); am*=mix(vec3(1),exp(-(uA[i]+uS[i]*.35)*r*1.1)*.75+.04,min(k*.95,.92)); }
  o=vec4(am,vis); }`;
// ———— 肚子里的小东西
const BITS = `
uniform vec4 uBi; uniform vec3 uSd; // 气泡 籽 金箔 珍珠；籽的颜色
vec3 bf(vec3 p){ return (p-uL[0].xyz)/uL[0].w; }
float micro(vec3 p,vec3 d,float L,float den,float G,float R0){ float s=0.; vec3 a=bf(p)*G,b=d/uL[0].w*G; float len=length(b),st=.8/len,t=st*.5; for(int i=0;i<16;i++){ if(t>L) break; vec3 x=a+b*t,c=floor(x); float h=h13(c+3.7); if(h>1.-den){ vec3 k=c+.25+.5*vec3(h13(c+11.),h13(c+23.),h13(c+37.)),v=k-x; float m=dot(v,b)/len; vec3 r=v-b/len*m; float R=R0*(.4+fract(h*57.)*fract(h*57.)),q=length(r)/R; if(abs(m)<.9&&q<1.) s+=(q>.62?-.55:.0)+smoothstep(.3,.0,length(r/R-vec3(-.3,.45,0.)))*1.6; } t+=st; } return s; }
// 实心的：最近的一颗。k 0 籽 1 金箔 2 珍珠
float solid(vec3 p,vec3 d,float L,int k,out vec3 N,out float H){ float G=k==0?5.2:k==1?4.4:2.35,den=k==0?uBi.y:k==1?uBi.z:uBi.w,ru=uL[0].w; vec3 a=bf(p)*G,b=d/ru*G; float len=length(b),st=.55/len,t=0.; N=vec3(0,1,0); H=0.; if(den<=0.) return 1e9; vec3 u=b/len; float R=k==0?.13:k==1?.34:.36;
  for(int i=0;i<20;i++){ if(t>L) break; vec3 x=a+b*t,c=floor(x); float h=h13(c+7.7*float(k+1)); if(h>1.-den){ vec3 q=c+.36+.28*vec3(h13(c+11.),h13(c+23.),h13(c+37.)); vec3 w=(q/G)*ru+uL[0].xyz; if(sd(w)<-(k==2?.12:.05)*ru){ vec3 v=a-q;
        if(k==1){ vec3 n=normalize(vec3(h13(c+41.),h13(c+43.),h13(c+47.))-.5); float z=-dot(v,n)/dot(u,n); vec3 y=v+u*z; float e=length(y)-R*(.6+.5*n3(y*6.+c)); if(z>0.&&z/len<L&&e<0.){ N=normalize(n+(vec3(n3(y*13.),n3(y*13.+7.),n3(y*13.+17.))-.5)*.9); if(dot(N,u)>0.) N=-N; H=h; return z/len; } }
        else { vec3 e=k==0?vec3(1,1.7,1):vec3(1); vec3 vv=v*e,uu=u*e; float B=dot(vv,uu),Aq=dot(uu,uu),C=dot(vv,vv)-R*R,D=B*B-Aq*C; if(D>0.){ float z=(-B-sqrt(D))/Aq; if(z>0.&&z/len<L){ N=normalize((vv+uu*z)*e); H=h; return z/len; } } } } } t+=st; } return 1e9; }
`;
// ———— 史莱姆
// 三种：0 清的，1 里面有籽、金箔、珍珠，2 再加上正在化开的食物。清的编得快、画得也快
export const GEL = (LV) => BODY + CAM + BITS + `
#define LV ${LV}
uniform sampler2D uBg; uniform highp sampler3D uGut; uniform vec4 uE[2],uG[3],uGq[3]; uniform float uGk[3]; uniform int uNE,uNG; uniform vec3 uGaze; uniform float uGl,uEw; out vec4 o; float J;
#ifdef LO
#define MISS { o=vec4(0); return; }
#else
#define MISS discard
#endif

vec3 scr(vec3 p,out float ok){ vec3 g=p-uCam; float z=dot(g,uZ); vec2 u=vec2(dot(g,uX),dot(g,uY))/max(z,.01)/uFov; u.x*=uRes.y/uRes.x; u=u*.5+.5; vec2 e=smoothstep(vec2(0),vec2(.03),u)*smoothstep(vec2(1),vec2(.97),u); ok=z>0.?e.x*e.y:0.; return textureLod(uBg,u,0.).rgb; }
vec3 world(vec3 q,vec3 d,float lod){ if(d.y<-.002){ float k; vec3 p=q+d*(max(q.y,0.)/-d.y),c=scr(p,k); k*=smoothstep(16.,9.,length(p.xz)); return mix(soft(d),c,k); } float k; vec3 c=scr(q+d*7.,k); return mix(lod>.5?soft(d):env(d),c,k*smoothstep(0.,.35,dot(d,uZ))); }
mat3 qm(vec4 q){ vec3 a=q.xyz*2.; float x=q.x*a.x,y=q.y*a.y,z=q.z*a.z,xy=q.x*a.y,xz=q.x*a.z,yz=q.y*a.z,wx=q.w*a.x,wy=q.w*a.y,wz=q.w*a.z; return mat3(1.-y-z,xy+wz,xz-wy,xy-wz,1.-x-z,yz+wx,xz+wy,yz-wx,1.-x-y); }
vec4 gut(float s,vec3 p){ p=clamp(p*.5+.5,.012,.988); return textureLod(uGut,vec3((p.x+s)/12.,p.yz),0.); }
vec3 eye(vec3 q,vec3 n,vec3 d){ float f0=max(-dot(d,n),0.); vec3 c=vec3(.006,.005,.005)+vec3(.05,.022,.008)*pow(1.-f0,3.),r=reflect(d,n); float f=.05+.6*pow(1.-f0,4.); if(uEw>0.) c=mix(c,vec3(.82,.79,.72)*(amb0()*(.55+.45*n.y)+uSunC*.05*max(dot(n,uSun)+.4,0.)),uEw*smoothstep(.80,.74,dot(n,vec3(0,.33,.944)))); return c*(.6+.8*max(n.y,0.))+f*min(env(r),vec3(14)); }
vec3 inside(vec3 p,vec3 d,vec3 thr){ vec3 col=vec3(0),Ls=normalize(refract(-uSun,vec3(0,1,0),1./IOR)*-1.),amb=amb0()*.62; float top=uBc.y+uBr*.8;
  for(int e=0;e<3+uQl;e++){ float tx=marchIn(p,d),tb=tx; vec3 fe=p+d*tx,N; float H; int id=-1; if(fe.y<0.&&d.y<0.){ tx-=fe.y/d.y; tx=max(tx,.001); tb=tx; }
    for(int k=0;k<uNE;k++){ vec2 b=ball(p,d,uE[k]); if(b.x<b.y&&b.y>.002&&b.x<tb&&(b.x>.002||e==0)){ tb=max(b.x,.0005); id=100+k; } }
    vec3 il=vec3(0);
#if LV>1
    if(e<2) for(int k=0;k<uNG;k++){ vec4 G=uG[k]; vec2 b=ball(p,d,G); if(b.x>b.y||b.y<0.) continue; mat3 M=qm(uGq[k]); vec3 O=((p-G.xyz)*M)/G.w,D=d*M; float s=max(b.x,.002)/G.w,s1=min(b.y,tb)/G.w; for(int i=0;i<26;i++){ if(s>=s1) break; float v=gut(uGk[k],O+D*s).a; if(v<.012){ tb=s*G.w; id=200+k; il=O+D*s; break; } s+=max(v*.9,.012); } }
#endif
#if LV>0
    if(e<2){ vec3 n2v; float h2; for(int k=0;k<3;k++){ float z=solid(p,d,tb,k,n2v,h2); if(z<tb){ tb=z; id=300+k; N=n2v; H=h2; } } }
#endif
    // 介质
    vec3 T=vec3(1); int NS=e==0?5+3*uQl:3; float dt=tb/float(NS); float co=dot(d,Ls),ph=.24+1.4*pow(max(co,0.),4.);
    for(int s=0;s<NS;s++){ float t=(float(s)+J)*dt; vec3 x=p+d*t,a,b; med(x,a,b); vec3 I=amb*exp(-a*max(top-x.y,.1)*.40)*(.30+.70*smoothstep(0.,1.,x.y/top)); if(e==0){ 
#ifdef LO
      float l=thick(x,Ls)*.86;
#else
      float l=0.; for(int j=0;j<3+2*uQl;j++) l+=max(-sd(x+Ls*l),.0); if(uQl<1) l*=1.12;
#endif
      I+=uSunC*gobo(x+Ls*l)*exp(-(a+b*.32)*l)*ph*.42; } else I+=uSunC*.05; I*=1.+1.15*smoothstep(.6,3.2,b.g); vec3 E=exp(-(a+b)*dt); col+=thr*T*b*I*(1.-E)/max(a+b,vec3(1e-4)); T*=E; }
    if(e==0&&uBi.x>0.){ float ek=1.; for(int k=0;k<uNE;k++){ vec3 g=uE[k].xyz-p; ek*=smoothstep(1.05,1.6,length(g-d*dot(g,d))/uE[k].w); } float mb=micro(p,d,tb,.02+.30*uBi.x*uBi.x,7.,.36)+(uQl>0?micro(p,d,tb,.05+.22*uBi.x,15.,.26)*.5:0.); col+=thr*sqrt(T)*max(mb,0.)*vec3(1.05,1.12,1.0)*ek; thr*=1.+clamp(mb,-.6,0.)*ek; }
    thr*=T; vec3 q=p+d*tb;
#if LV>0
    if(id>=300){ int k=id-300; float up=max(top-q.y,.1); vec3 a=uA[0]+uS[0]*.4,sun=uSunC*gobo(q)*exp(-a*up*.7),am=amb*(.6+.4*N.y)*1.4; float nl=max(dot(N,Ls),0.); vec3 r=reflect(d,N);
      if(k==1) return col+thr*(vec3(1.,.70,.28)*(soft(r)*1.5+sun*(.10+2.2*pow(max(dot(r,Ls),0.),12.)))); vec3 al=k==0?uSd*(.7+.6*fract(H*31.)):vec3(.030,.017,.012); return col+thr*(al*(am+sun*.5*nl)+(k==2?.07:.04)*(soft(r)+sun*pow(max(dot(r,Ls),0.),40.)*.9)); }
#endif
#if LV>1
    if(id>=200){ int k=id-200; mat3 M=qm(uGq[k]); vec3 al=vec3(0),nl=vec3(0); for(int i=0;i<5;i++){ vec3 h=i>3?vec3(0):2.*vec3(((i+3)>>1)&1,(i>>1)&1,i&1)-1.; vec4 g=gut(uGk[k],il+h*.03); nl+=h*g.a; al=g.rgb; } vec3 n=normalize(M*nl+vec3(0,1e-4,0)); al*=al; vec3 a=uA[0]+uS[0]*.4,sun=uSunC*gobo(q)*exp(-a*max(top-q.y,.1)*.7),am=amb*(.70+.30*n.y)*1.5; return col+sqrt(max(thr,0.))*(al*(am+sun*.42*max((dot(n,Ls)+.2)/1.2,0.))+.03*soft(reflect(d,n))); }
#endif
    if(id>=100){ return col+thr*eye(q,normalize(q-uE[id-100].xyz),d); }
    if(q.y<.03&&uBase<.02){ float k; return col+thr*scr(vec3(q.x,0.,q.z),k)*.92; }
    vec3 n=nrm(q); float c=max(dot(d,n),0.),f=fres(c,IOR,1.); if(f<.999){ vec3 r=refract(d,-n,IOR); col+=thr*(1.-f)*(world(q,r,1.)+sunGlint(r,.0025)*gobo(q)*.5); } thr*=f; if(max(max(thr.r,thr.g),thr.b)<(uQl>0?.012:.06)) return col+thr*amb*.6; d=reflect(d,n); p=q; }
  return col+thr*amb*.6; }
void main(){ vec3 d=ray(); J=mix(.5,fract(ign(gl_FragCoord.xy)+uFr*.61803),.7); float t=marchOut(uCam,d,90.); if(t<0.) MISS; vec3 p=uCam+d*t; if(p.y<-.004) MISS;
#ifndef LO
  gl_FragDepth=dep(t,d);
#endif
 
  vec3 n=nrm(p),lp=(p-uL[0].xyz)/uL[0].w; 
#ifdef LO
  vec3 w=.24*(sin(lp.yzx*7.3+lp.zxy*4.1+vec3(1,4,9))+sin(lp.zxy*9.7-lp*5.3+vec3(3,7,2))),w2=.24*(sin(lp.yzx*23.+lp.zxy*13.+vec3(2,5,8))+sin(lp.zxy*31.-lp*17.+vec3(6,1,4)));
#else
  vec3 w=vec3(n3(lp*5.3+7.),n3(lp*5.3+31.),n3(lp*5.3+53.))-.5,w2=vec3(n3(lp*17.+3.),n3(lp*17.+37.),n3(lp*17.+59.))-.5;
#endif
  vec3 m=normalize(n+w*.035+w2*.012); if(dot(m,d)>-.02) m=normalize(m-d*(dot(m,d)+.02));
  float c=max(-dot(d,m),0.),f=fres(c,1.,IOR); vec3 r=reflect(d,m); if(dot(r,n)<0.) r=normalize(r-n*dot(r,n)*1.02); vec3 col=f*(r.y<0.?world(p,r,1.):env(r))+f*sunGlint(r,.0009)*gobo(p); col+=inside(p,refract(d,m,1./IOR),vec3(1.-f)); col+=uGl*vec3(.8,.9,1.)*pow(1.-c,3.);
  if(any(isnan(col))||any(isinf(col))) col=vec3(0); o=vec4(min(col,vec3(60)),1); }`;
// 加在版本号后面的开关
export const DEF = (s, d) => s.replace('#version 300 es', '#version 300 es\n' + d.map((x) => '#define ' + x + ' 1').join('\n'));
