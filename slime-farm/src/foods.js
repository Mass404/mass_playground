// 食材：形状和材质（单位球以内的距离函数）。实心的有形状，水、奶、蜜、墨是一小滩液体，直接当没有眼睛的胶来画
import { COM } from './glsl.js';
const CAM = `uniform vec3 uCam,uX,uY,uZ; uniform vec2 uRes,uJ; uniform float uFov;
uniform vec2 uOrg; vec3 ray(){ vec2 f=gl_FragCoord.xy+uOrg+uJ-.5,s=(f*2.-uRes)/uRes.y*uFov; return normalize(uZ+uX*s.x+uY*s.y); }
`;
const LIB = `
uniform float uSeed;
float smn(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float cyl(vec3 p,float r,float h,float k){ vec2 q=vec2(length(p.xz)-r,abs(p.y)-h)+k; return min(max(q.x,q.y),0.)+length(max(q,0.))-k; }
float rbx(vec3 p,vec3 b,float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float cap(vec3 p,vec3 b,float r){ float h=clamp(dot(p,b)/dot(b,b),0.,1.); return length(p-b*h)-r; }
`;
// 每种：f 距离，m 材质（al 底色 ro 粗糙 tr 透光 me 金属）
const SH = [
// 0 草莓
`vec3 sdc(vec3 p){ float v=(p.y+.8)*7.; float row=floor(v),a=atan(p.z,p.x)/6.2832*(5.+6.*smoothstep(-.8,.2,p.y))+.5*mod(row,2.); return vec3((fract(a)-.5)*1.15,fract(v)-.5,h12(vec2(floor(a),row))); }
float bod(vec3 p){ vec3 q=p; q.xz/=mix(.55,1.04,smoothstep(-.95,.30,p.y)); q.y=(p.y+.14)/1.22; float d=(length(q)-.63+.03*(n3(p*2.2+uSeed)-.5))*.62; vec3 s=sdc(p); if(p.y<.42) d+=.016*exp(-dot(s.xy,s.xy)*14.); return d; }
float lea(vec3 p){ float a=atan(p.z,p.x),k=6.2832/8.; float id=floor(a/k+.5); a-=id*k; float r=length(p.xz),L=.52+.12*h12(vec2(id,uSeed)); float w=.17*(1.-pow(r/L,1.6))*smoothstep(-.05,.12,r); float y=.50-.42*r*r+.16*r*r*r*4.*h12(vec2(id,3.))+.03*sin(a*9.); return max(max(abs(p.y-y)-.016,abs(r*sin(a))-max(w,0.)),r-L)*.55; }
float f(vec3 p){ float d=bod(p); if(p.y>.0) d=min(d,min(lea(p),cap(p-vec3(0,.46,0),vec3(.08,.34,.03),.035))); return d; }
void m(vec3 p,inout vec3 n,out vec3 al,out float ro,out float tr,out float me){ me=0.; vec3 s=sdc(p); if(bod(p)<.012){ float g=n3(p*7.+uSeed); al=mix(vec3(.62,.016,.012),vec3(.80,.05,.018),g); al=mix(al,vec3(.90,.50,.30),smoothstep(.22,.50,p.y+.1*g)*.75); float sd=smoothstep(.17,.11,length(s.xy*vec2(1.5,1.))); al=mix(al,vec3(.80,.52,.14),sd); ro=.22; tr=.35; } else { al=mix(vec3(.10,.25,.03),vec3(.26,.46,.08),n3(p*9.)); ro=.5; tr=.4; } }`,
// 1 蓝莓
`float f(vec3 p){ float r=length(p.xz),a=atan(p.z,p.x); float d=length(p*vec3(1.,1.09,1.))-.86; float R=.27+.055*cos(a*5.+uSeed); d=smn(d,length(vec2(r-R,p.y-.76))-.05-.02*cos(a*5.+uSeed),.08); d=max(d,-(length(p-vec3(0,.93,0))-.24)); return d*.8; }
void m(vec3 p,inout vec3 n,out vec3 al,out float ro,out float tr,out float me){ me=0.; float b=fbm(p.xz*2.2+p.y*1.7+uSeed),c=n3(p*13.); al=mix(vec3(.018,.022,.075),vec3(.13,.17,.34),smoothstep(.3,.75,b)*.8+.2*c); al=mix(al,vec3(.03,.018,.03),smoothstep(.30,.18,length(p.xz))*step(.5,p.y)); ro=.55; tr=.05; }`,
// 2 柠檬片
`float f(vec3 p){ return cyl(p,.93,.105,.03)+.006*(n3(p*16.)-.5); }
void m(vec3 p,inout vec3 n,out vec3 al,out float ro,out float tr,out float me){ me=0.; float r=length(p.xz)/.93,a=atan(p.z,p.x)/6.2832*9.+.13*sin(uSeed+r*3.),i=floor(a),x=abs(fract(a)-.5)*2.; float mem=smoothstep(.90,.96,x+.02/max(r,.08))+smoothstep(.80,.84,r)+smoothstep(.10,.06,r); float cell=n3(vec3(a*6.,r*3.3,i*7.))*.6+n3(vec3(a*17.,r*7.,i*3.))*.5; al=mix(vec3(.88,.66,.07)*(.65+.55*cell),vec3(.93,.88,.62),min(mem,1.)); al=mix(al,vec3(.90,.62,.02),smoothstep(.945,.97,r)); ro=mix(.12,.6,min(mem,1.)); tr=.75; n=normalize(n+(vec3(n3(p*21.),0.,n3(p*21.+9.))-vec3(.5,0.,.5))*.5*(1.-min(mem,1.))); }`,
// 3 薄荷叶
`float hy(vec2 q){ float w=abs(q.y); return .16*q.x*q.x-.05+.34*w-.42*w*w+.018*sin(w*26.-abs(q.x)*0.-q.x*13.)*smoothstep(0.,.12,w)+.03*sin(q.x*7.+uSeed); }
float f(vec3 p){ float x=p.x/.93,w=.50*pow(max(1.-x*x,0.),.72)*(1.-.28*x)+.012*abs(sin(p.x*22.)); float e=max(abs(p.z)-w,abs(p.x)-.93); float d=max(abs(p.y-hy(p.xz))-.012,e*.6)*.5; return min(d,cap(p-vec3(-.9,.10,0),vec3(-.09,.03,0),.022)); }
void m(vec3 p,inout vec3 n,out vec3 al,out float ro,out float tr,out float me){ me=0.; float w=abs(p.z),v=smoothstep(.030,.012,w)+.6*smoothstep(.80,.97,sin(w*26.-p.x*13.)); al=mix(vec3(.045,.17,.022),vec3(.10,.30,.045),n3(p*7.+uSeed)); al=mix(al,vec3(.25,.46,.14),min(v,1.)*.65); ro=.42; tr=.7; }`,
// 4 汽水糖
`float f(vec3 p){ float d=cyl(p,.80,.21,.07); d+=.03*smoothstep(.05,.0,abs(p.x))*step(.1,p.y); return d+.010*(n3(p*24.+uSeed)-.5); }
void m(vec3 p,inout vec3 n,out vec3 al,out float ro,out float tr,out float me){ me=0.; float g=n3(p*30.),h=n3(p*11.); al=mix(vec3(.80,.90,.93),vec3(.52,.80,.90),smoothstep(.52,.72,h))*(.86+.2*g); ro=.9; tr=.25; }`,
// 5 火龙果
`float f(vec3 p){ return rbx(p,vec3(.56),.10)+.025*(n3(p*3.+uSeed)-.5)+.008*(n3(p*15.)-.5); }
void m(vec3 p,inout vec3 n,out vec3 al,out float ro,out float tr,out float me){ me=0.; vec3 q=p*9.,c=floor(q); float s=1.; for(int i=0;i<8;i++){ vec3 g=floor(q-.5)+vec3(i&1,(i>>1)&1,i>>2); if(h13(g+3.)>.45){ vec3 k=g+.3+.4*vec3(h13(g+11.),h13(g+17.),h13(g+23.)); s=min(s,length((q-k)*vec3(1.,1.25,1.))); } } al=mix(vec3(.60,.010,.17),vec3(.82,.05,.32),n3(p*5.+uSeed)); al=mix(vec3(.012,.008,.008),al,smoothstep(.17,.22,s)); ro=.2; tr=.45; }`,
// 6 金箔
`float hh(vec2 p){ return .55*(fbm(p*1.7+uSeed)-.5)+.10*abs(sin(p.x*7.+p.y*5.+uSeed)); }
float f(vec3 p){ vec2 q=abs(p.xz)-.60+.22*(n2(p.xz*3.4+uSeed)-.3)+.08*(n2(p.xz*11.)-.5); return max(abs(p.y-hh(p.xz))-.010,max(q.x,q.y)*.6)*.42; }
void m(vec3 p,inout vec3 n,out vec3 al,out float ro,out float tr,out float me){ me=1.; tr=0.; al=vec3(1.,.66,.22); ro=.22; n=normalize(n+(vec3(n3(p*14.),n3(p*14.+5.),n3(p*14.+9.))-.5)*.7); }`,
// 7 珍珠
`float f(vec3 p){ float d=1e9; for(int i=0;i<4;i++){ float a=float(i)*2.0944+uSeed; vec3 c=i==3?vec3(.02,.24,.0):vec3(cos(a)*.44,-.36,sin(a)*.44); d=min(d,length((p-c)*vec3(1.,1.04,1.))-.385); } return d; }
void m(vec3 p,inout vec3 n,out vec3 al,out float ro,out float tr,out float me){ me=0.; al=vec3(.035,.016,.008)*(.8+.5*n3(p*4.)); ro=.10; tr=.18; }`,
// 8 蝶豆花
`float hq(vec2 q,float r,float a){ return .30*r*r-.10+.05*sin(a*7.+uSeed)*r*r+.10*exp(-dot(q-vec2(.1,0),q-vec2(.1,0))*22.); }
float f(vec3 p){ float r=length(p.xz),a=atan(p.z,p.x); float R=.80+.07*sin(a*2.+1.6)+.030*sin(a*9.+uSeed)-.20*smoothstep(.35,.0,abs(a)); float d=max(abs(p.y-hq(p.xz,r,a))-.011,(r-R)*.7)*.55; vec3 q=p-vec3(.20,.10,0); q.z=abs(q.z)-.12; d=min(d,(length(q*vec3(.62,1.5,1.25))-.17)*.55); return d; }
void m(vec3 p,inout vec3 n,out vec3 al,out float ro,out float tr,out float me){ me=0.; float r=length(p.xz),a=atan(p.z,p.x); float v=.5+.5*sin(a*38.+3.*n2(p.xz*5.)); al=mix(vec3(.030,.045,.46),vec3(.085,.075,.72),v*.5+.3*n2(p.xz*6.)); float c=smoothstep(.55,.10,length((p.xz-vec2(.30,0))*vec2(1.,2.1))); al=mix(al,vec3(.95,.90,.55),c); ro=.6; tr=.6; }`,
];
export const NK = SH.length;
const K = (k) => COM + LIB + SH[k];
const NRM = `vec3 nr(vec3 p){ vec3 n=vec3(0); for(int i=0;i<4;i++){ vec3 h=.5773*(2.*vec3(((i+3)>>1)&1,(i>>1)&1,i&1)-1.); n+=h*f(p+h*.008); } return normalize(n+vec3(0,1e-6,0)); }
`, QM = `mat3 qm(vec4 q){ vec3 a=q.xyz*2.; float x=q.x*a.x,y=q.y*a.y,z=q.z*a.z,xy=q.x*a.y,xz=q.x*a.z,yz=q.y*a.z,wx=q.w*a.x,wy=q.w*a.y,wz=q.w*a.z; return mat3(1.-y-z,xy+wz,xz-wy,xy-wz,1.-x-z,yz+wx,xz+wy,yz-wx,1.-x-y); }
`;
// 摆在台面上的样子
export const FOOD = (k) => K(k) + NRM + QM + CAM + `uniform vec4 uP,uQ; out vec4 o;
#ifdef LO
uniform vec4 uEat,uEl[3],uEm[3]; uniform float uFl,uEk; uniform int uEn;
float lobe(vec3 p,vec4 L,vec4 M){ float r=L.w,h=M.x; vec3 q=(p-L.xyz)/r; float y=max(q.y,0.); q.xz-=M.yz*y*y; q.xz/=1.+.17*uFl*exp(-y*5.); float w=1./sqrt(h); vec3 a=vec3(1.03*w,.86*h,1.03*w); q.y-=.34*h; float b=.030*(sin(q.x*2.9+M.w)*sin(q.z*2.5+M.w*1.7)+sin(q.y*4.1+q.x*1.7+M.w*2.3)*.6); float k0=length(q/a),k1=length(q/(a*a)); return (k0*(k0-1.)/max(k1,1e-3)+b)*r; }
float body(vec3 p){ float d=lobe(p,uEl[0],uEm[0]); for(int i=1;i<uEn;i++) d=smn(d,lobe(p,uEl[i],uEm[i]),uEk); return d; }
#define MISS { o=vec4(0); return; }
#else
#define MISS discard
#endif
void main(){ vec3 d=ray(); mat3 M=qm(uQ); vec3 O=((uCam-uP.xyz)*M)/uP.w,D=d*M; float b=dot(O,D),h=b*b-dot(O,O)+1.02; if(h<0.) MISS; h=sqrt(h); float t=-b-h,e=-b+h,v=1.; for(int i=0;i<90;i++){ v=f(O+D*t); if(v<.0015||t>e) break; t+=v*.9; } if(t>e||v>.02) MISS;
  vec3 l=O+D*t,n=nr(l),al; float ro,tr,me; m(l,n,al,ro,tr,me); vec3 N=normalize(M*n),p=uCam+d*(t*uP.w); if(p.y<-.01) MISS;
#ifdef LO
  if(uEat.w>0.){ vec3 g=uCam-uEat.xyz; float m=dot(g,d),D=m*m-dot(g,g)+uEat.w*uEat.w,e=t*uP.w; if(D>0.){ float w=max(-m-sqrt(D),0.); for(int i=0;i<20;i++){ float s=body(uCam+d*w); if(w>e) break; if(s<.012*uEat.w) MISS; w+=s*.95; } } }
#endif
  if(dot(N,d)>0.) N=normalize(N-d*dot(N,d)*1.05); vec3 S=uSun*M; float sh=1.,s=.03; for(int j=0;j<18;j++){ float w=f(l+n*.02+S*s); sh=min(sh,w*14./s+.0); if(sh<.02||s>1.6) break; s+=clamp(w,.02,.2); } sh=clamp(sh,0.,1.)*gobo(p);
  float nl=dot(N,uSun); vec3 am=(textureLod(uEnv,euv(N),6.5).rgb*.55+amb0()*(.62+.38*N.y)*.6)*(.45+.55*smoothstep(-.05,.35,p.y))+uSunC*.05*max(-N.y,0.); vec3 r=reflect(d,N); if(r.y<0.) r.y=-r.y; float F=mix(.04,1.,p5(1.-max(-dot(d,N),0.))*(1.-ro)); vec3 sp=mix(soft(r),textureLod(uEnv,euv(r),6.).rgb,ro);
  vec3 c; if(me>.5) c=al*(sp*1.25+uSunC*sh*(.9*pow(max(dot(r,uSun),0.),9.)+.05)); else { c=al*(am+uSunC*sh*(max(nl,0.)*.32+tr*.16)+uSunC*gobo(p)*tr*.10*max(-nl,0.)*(1.-sh*.5)); c+=F*sp*(1.-.7*ro)+uSunC*sh*.25*pow(max(dot(normalize(uSun-d),N),0.),mix(220.,14.,ro))*(1.-ro)*(1.-ro); }
  
#ifndef LO
  gl_FragDepth=clamp(t*uP.w*dot(d,uZ)/90.,0.,1.);
#endif
  if(any(isnan(c))) c=vec3(0); o=vec4(min(c,vec3(40)),1); }`;
// 在台面上的影子：乘到受光图
export const FOOD_SH = (k) => K(k) + QM + `uniform vec4 uP,uQ; uniform vec2 uLR; out vec4 o;
void main(){ vec2 P=(gl_FragCoord.xy/uLR*2.-1.)*uMapH; vec3 p=vec3(P.x,.004,P.y); mat3 M=qm(uQ); vec3 O=((p-uP.xyz)*M)/uP.w,D=uSun*M; float b=dot(O,D),h=b*b-dot(O,O)+1.2,vis=1.; if(h>0.){ h=sqrt(h); float t=max(-b-h,.0),e=-b+h; for(int i=0;i<40;i++){ if(t>e) break; float s=f(O+D*t); vis=min(vis,.5+.5*s/(.05*t+.03)); if(vis<=0.) break; t+=max(s*.9,.02); } vis=smoothstep(0.,1.,max(vis,0.)); }
  float a=0.; for(int i=0;i<5;i++){ float y=.04+.16*float(i); a+=clamp(1.-f(((p+vec3(0,y*uP.w,0)-uP.xyz)*M)/uP.w)/(y+.05),0.,1.)*exp2(-float(i)); } o=vec4(vec3(1.-.45*min(a,1.7)*.8),vis); }`;
// 烘成小方块，史莱姆肚子里用
export const GUT = (k) => K(k) + `uniform float uZs; uniform vec2 uGo; out vec4 o; void main(){ vec3 p=vec3((gl_FragCoord.xy-uGo)/48.,uZs)*2.-1.,n=vec3(0,1,0),al; float ro,tr,me; m(p,n,al,ro,tr,me); o=vec4(sqrt(max(al,0.)),f(p)); }`;
