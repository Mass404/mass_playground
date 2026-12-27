// 地上的东西：形状（单位球以内的距离函数）、材质、画法、影子。只在 GROW 模式里用
// 种类：0 面包屑 1 弹珠 2 方糖 3 积木 4 橙子 5 杯子 6 皮球 7 扫地机器人 8 掉下来的胶
import { BOXES } from './boxes.js';
export const OBH = `
mat3 qm(vec4 q){ vec3 a=q.xyz*2.; float x=q.x*a.x,y=q.y*a.y,z=q.z*a.z,xy=q.x*a.y,xz=q.x*a.z,yz=q.y*a.z,wx=q.w*a.x,wy=q.w*a.y,wz=q.w*a.z; return mat3(1.-y-z,xy+wz,xz-wy,xy-wz,1.-x-z,yz+wx,xz+wy,yz-wx,1.-x-y); }
float rb(vec3 p,vec3 b,float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float cyl(vec3 p,float r,float h,float k){ vec2 q=vec2(length(p.xz)-r,abs(p.y)-h)+k; return min(max(q.x,q.y),0.)+length(max(q,0.))-k; }
float cap(vec3 p,vec3 b,float r){ float h=clamp(dot(p,b)/dot(b,b),0.,1.); return length(p-b*h)-r; }
vec3 face3(vec3 p){ vec3 a=abs(p); return a.x>a.y&&a.x>a.z?vec3(p.yz,0.):a.y>a.z?vec3(p.xz,1.):vec3(p.xy,2.); }
`;
export const OBG = OBH + `
float ob(int k,vec3 p,vec4 T){
  if(k==0){ float s=T.y*37.; vec3 q=p*vec3(1.,1.3,1.12); return (length(q)-.78+.36*(n3(q*1.9+s)-.5)+.16*(n3(q*5.+s)-.5)+.07*(n3(q*12.+s)-.5))*.6; }
  if(k==2) return rb(p,vec3(.55),.06)+.014*(n3(p*26.+T.y*9.)-.5);
#ifndef FEW
  if(k==3){ vec3 f=face3(p); float e=max(abs(f.x),abs(f.y))-.42; return (rb(p,vec3(.55),.045)+.024*smoothstep(.015,-.015,e))*.9; }
  if(k==4){ vec3 q=p*vec3(1.,1.05,1.); float r=length(q.xz); return (length(q)-.97+.05*exp(-r*r*40.)*step(0.,q.y))*.95; }
  if(k==5){ vec3 q=p+vec3(.17,0,0); float o=cyl(q,.56,.62,.03),i=cyl(q-vec3(0,.10,0),.495,.62,.05),d=max(o,-i); vec3 c=q-vec3(.58,-.02,0); float h=length(vec2(length(c.xy*vec2(1.,.80))-.27,c.z*.75))-.062; h=max(h,.53-length(q.xz)); float m=clamp(.5+.5*(d-h)/.05,0.,1.); return (mix(d,h,m)-.05*m*(1.-m))*.85; }
  if(k==7){ float r=length(p.xz),a=atan(p.x,p.z); float b=cyl(p,.82,.19,.05); b+=.010*smoothstep(.012,.0,abs(r-.665))*step(.1,p.y); b+=.012*smoothstep(.012,.0,abs(p.y-.085))*step(r-.7,.2)*step(.7,r); b+=.012*smoothstep(.014,.0,abs(abs(a)-1.62))*step(.70,r)*step(p.y,.085);
    float t=cyl(p-vec3(0,.215,-.12),.21,.055,.02); t+=.012*smoothstep(.012,.004,abs(p.y-.225)); float d=min(b,t); vec3 q=p-vec3(.47,-.185,.55); for(int i=0;i<3;i++){ float w=T.z+float(i)*2.0944; d=min(d,cap(q,vec3(cos(w)*.25,-.03,sin(w)*.25),.011)); } return d*.92; }
#endif
  if(k==8){ return (length(p*vec3(1.,1.5,1.))-.86+.12*(n3(p*2.4+T.y*31.)-.5))*.66; }
  return length(p)-.995; }
vec3 obN(int k,vec3 p,vec4 T){ float e=k==0?.02:.004; vec3 n=vec3(0); for(int i=min(int(uFr),0);i<4;i++){ vec3 h=.5773*(2.*vec3(((i+3)>>1)&1,(i>>1)&1,i&1)-1.); n+=h*ob(k,p+h*e*1.732,T); } return normalize(n); }
// 底色、粗糙度、自发光；n 会加上细小起伏
void obM(int k,vec3 p,inout vec3 n,vec4 T,out vec3 al,out float ro,out vec3 em){ em=vec3(0); al=vec3(.5); ro=.6; float s=T.y;
  if(k==0){ float a=n3(p*7.+s*37.),b=n3(p*22.+s*11.); float cr=smoothstep(.42,.62,n3(p*1.3+s*91.)+.25*(s-.5)); al=mix(vec3(.80,.56,.29),vec3(.46,.205,.06),cr)*(.55+.62*a)*(.78+.4*b); ro=.95; }
  else if(k==2){ float g=n3(p*42.+s*9.); al=vec3(.90,.89,.86)*(.86+.16*g); n=normalize(n+(vec3(n3(p*60.),n3(p*60.+9.),n3(p*60.+21.))-.5)*.7); ro=.5; }
#ifndef FEW
  else if(k==3){ vec3 f=face3(p); float e=max(abs(f.x),abs(f.y))-.42; vec3 g=f.z<.5?p.zxy:f.z<1.5?p.xyz:p.xzy; float w=n2(vec2(g.x*3.+s*40.,g.z*46.))*.6+n2(vec2(g.x*1.3+s*9.,g.z*13.))*.6; vec3 wd=mix(vec3(.50,.29,.13),vec3(.74,.51,.28),w); float q=s*4.; vec3 pt=q<1.?vec3(.62,.045,.03):q<2.?vec3(.035,.17,.46):q<3.?vec3(.86,.46,.03):vec3(.03,.30,.33); float sh=fract(s*17.)<.5?length(f.xy)-.21:max(abs(f.x+f.y),abs(f.x-f.y))-.30; al=mix(wd,pt*(.86+.2*w),smoothstep(.012,-.012,e)*smoothstep(-.012,.012,sh)); float wr=n3(p*9.+s*7.); al=mix(al,wd,smoothstep(.60,.74,wr)*smoothstep(-.10,.0,e)); ro=.42; }
  else if(k==4){ float r=length(p.xz); vec3 q=p*24.; n=normalize(n+(vec3(n3(q),n3(q+17.),n3(q+41.))-.5)*.34); al=mix(vec3(.86,.165,.004),vec3(.90,.25,.010),n3(p*2.+s*5.)); al*=.9+.16*n3(p*15.); float a=atan(p.x,p.z); al=mix(al,vec3(.10,.16,.03),step(0.,p.y)*smoothstep(.10+.035*cos(a*5.),.075+.035*cos(a*5.),r)); ro=.36; }
  else if(k==5){ vec3 q=p+vec3(.17,0,0); float r=length(q.xz); al=vec3(.80,.77,.69)*(.94+.08*n3(p*5.)); al=mix(al,vec3(.045,.13,.27),smoothstep(.012,-.012,abs(q.y-.02)-.17)*step(.525,r)); al=mix(al,vec3(.26,.15,.08),smoothstep(.03,.012,abs(q.y-.60))*step(.50,r)); float sp=n3(p*34.); al*=1.-.55*smoothstep(.80,.86,sp); ro=.12; }
  else if(k==6){ vec3 q=p; float y=abs(q.y); al=vec3(.66,.035,.03); al=mix(al,vec3(.84,.82,.76),smoothstep(.215,.205,y)); al=mix(al,vec3(.84,.82,.76),smoothstep(.022,.012,abs(y-.30))); al*=.93+.1*n3(p*9.); ro=.26; }
  else if(k==7){ float r=length(p.xz),a=atan(p.x,p.z); al=vec3(.80,.81,.82); ro=.22; if(p.y>.17&&r<.66){ al=vec3(.018,.020,.023); ro=.09; } if(length(p.xz-vec2(0,-.12))<.215&&p.y>.17){ al=vec3(.055,.058,.062); ro=.3; if(p.y<.235&&p.y>.215) al=vec3(.008); if(length(p.xz-vec2(0,-.12))<.15) al=vec3(.12); } if(abs(p.y-.005)<.045&&r>.75&&abs(a)<1.1){ al=vec3(.012); ro=.08; } if(p.y<-.12) al=vec3(.05); if(length(p-vec3(.47,-.185,.55))<.29&&p.y<-.17&&r>.6) al=vec3(.03);
    vec3 L=T.w<.5?vec3(1.,.95,.85):T.w<1.5?vec3(1.,.05,.02):vec3(.05,.35,1.); if(p.y>.17){ float bar=smoothstep(.018,.010,abs(r-.735))*smoothstep(.66,.62,abs(a)),bt=smoothstep(.014,.006,abs(length(p.xz-vec2(0,.42))-.06)); em=L*(bar*7.+bt*4.); } }
#endif
}
// 猫眼弹珠里的彩带
float ribE(vec3 x,float s,out vec3 al,out vec3 n){ float q=s*5.; vec3 A=q<1.?vec3(.85,.10,.04):q<2.?vec3(.03,.22,.80):q<3.?vec3(.95,.58,.04):q<4.?vec3(.04,.48,.30):vec3(.42,.03,.30),B=vec3(.86,.84,.78),ax=normalize(vec3(.35,1.,.2)),u=normalize(cross(ax,vec3(1,0,0))),v=cross(ax,u); float y=dot(x,ax),w=y*2.9,c=cos(w),k=sin(w); vec2 z=vec2(dot(x,u),dot(x,v)); z=vec2(c*z.x+k*z.y,c*z.y-k*z.x); float W=.58*sqrt(max(1.-y*y*1.3,0.)),W2=W*.62,e1=max(abs(z.y)-.052*(1.-.6*abs(z.x)/max(W,.05)),abs(z.x)-W),e2=max(abs(z.x)-.045*(1.-.6*abs(z.y)/max(W2,.05)),abs(z.y)-W2);
 if(e1<e2){ al=mix(A,B,smoothstep(.70,.80,abs(z.x)/max(W,.05))); n=(c*v-k*u)*sign(z.y); return e1; } al=mix(B,A*.6,smoothstep(.25,.95,abs(z.y)/max(W2,.05))); n=(c*u+k*v)*sign(z.x); return e2; }
vec3 rib(vec3 p,vec3 d,float s,vec3 L,vec3 am,vec3 su,out float hit){ hit=0.; float t=.05,pe=1.; vec3 al,n; for(int i=min(int(uFr),0);i<34;i++){ vec3 x=p+d*t; if(dot(x,x)>1.) break; float e=ribE(x,s,al,n); if(e<.006){ hit=1.; if(dot(n,d)>0.) n=-n; float o=.55+.45*smoothstep(.05,.45,length(x)); return al*(am*(.55+.45*dot(n,L))*o+su*(.22+.78*max(dot(n,L),0.))*o)+su*.10*pow(max(dot(reflect(d,n),L),0.),24.); } t+=max(e*.62,.012); } return vec3(0); }
`;
// 吞下去时烤成 3D 贴图：rgb 底色，a 距离。弹珠只留里面的彩带
export const BAKE_FS = (SCENE, G = OBG, room = 0) => SCENE + '#define ROOM ' + room + '\n' + G + `in vec2 uv; out vec4 o; uniform vec4 uBT; uniform float uBz;
void main(){ vec3 p=vec3(uv*2.-1.,uBz),n=vec3(0,1,0),al,em; float ro; int k=int(uBT.x+.5); 
#if !ROOM
  if(k==1){ float e=ribE(p,uBT.y,al,n); o=vec4(al,e*.6); return; }
#endif
  obM(k,p,n,uBT,al,ro,em); o=vec4(al,ob(k,p,uBT)); }`;
const VARY = BOXES + `uniform vec4 uOPt[48],uOQt[48],uOTt[48]; flat out vec4 vP,vQ,vT; flat out vec3 vL,vH;
mat3 qm(vec4 q){ vec3 a=q.xyz*2.; float x=q.x*a.x,y=q.y*a.y,z=q.z*a.z,xy=q.x*a.y,xz=q.x*a.z,yz=q.y*a.z,wx=q.w*a.x,wy=q.w*a.y,wz=q.w*a.z; return mat3(1.-y-z,xy+wz,xz-wy,xy-wz,1.-x-z,yz+wx,xz+wy,yz-wx,1.-x-y); }
void box(int i){ vP=uOPt[i]; vQ=uOQt[i]; vT=uOTt[i]; int k=int(vT.x+.5); if(k==13&&vT.z>.5) k=22; vL=BL[k]; vH=BH[k]; }`;
export const OBJ_VS = (SCENE) => SCENE + `${VARY} uniform vec3 uCam,uX,uY,uZ; uniform vec2 uRes; uniform float uFov;
void main(){ int i=gl_InstanceID; box(i); vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vec3 r=vP.xyz-uCam; float R=vP.w,z=dot(r,uZ); if(z<R*1.15){ gl_Position=z<-R?vec4(9,9,0,1):vec4(q,0,1); return; } mat3 M=qm(vQ); vec2 a=vec2(1e9),b=-a; for(int j=0;j<8;j++){ vec3 w=r+M*mix(vL,vH,vec3(j&1,(j>>1)&1,j>>2))*R; vec2 s=vec2(dot(w,uX),dot(w,uY))/(max(dot(w,uZ),R*.05)*uFov)*vec2(uRes.y/uRes.x,1.); a=min(a,s); b=max(b,s); } gl_Position=vec4(mix(a-3./uRes,b+3./uRes,q*.5+.5),0,1); }`;
// G 是形状表；room 那一组没有弹珠和胶块，地毯要接住别的东西的影子
// 只写一张图，远近从深度图里读：同时写两张图的程序，Windows 上第一次用时会再编译一遍，画面冻住
export const OBJ_FS = (SCENE, G = OBG, room = 0) => SCENE + '#define ROOM ' + room + '\n' + G + `flat in vec4 vP,vQ,vT; flat in vec3 vL,vH; out vec4 o; uniform vec3 uCam,uX,uY,uZ; uniform vec2 uRes,uJ; uniform float uFov;
#if ROOM
uniform float uIn;
#endif
vec3 glint(vec3 d,float w){ return uSunC*(exp((max(dot(d,uSun),0.)-1.)/w)*.045/w); }
void main(){
#if ROOM
  if(h12(gl_FragCoord.xy+float(uFr)*7.13)>uIn) discard; // 刚露出来时淡入
#endif
  vec2 f=gl_FragCoord.xy+uJ-.5,s2=(f*2.-uRes)/uRes.y*uFov; vec3 d=normalize(uZ+uX*s2.x+uY*s2.y),c=uCam-vP.xyz; float R=vP.w,b=dot(c,d),h=b*b-dot(c,c)+R*R; if(h<=0.) discard; h=sqrt(h); mat3 M=qm(vQ); vec3 O=(c*M)/R,D=d*M; int k=int(vT.x+.5); vec3 iv=1./(D+vec3(equal(D,vec3(0)))*1e-6),b0=(vL-O)*iv,b1=(vH-O)*iv,bn=min(b0,b1),bx=max(b0,b1); float s=max(max(max(-b-h,.01)/R,bn.x),max(bn.y,bn.z)),e=min(min((-b+h)/R,bx.x),min(bx.y,bx.z)); if(s>=e) discard; bool hit=false; for(int i=0;i<64;i++){ float v=ob(k,O+D*s,vT); if(v<.0018){ hit=true; break; } s+=v; if(s>e) break; } if(!hit) discard;
  vec3 l=O+D*s,nl=obN(k,l,vT),al,em; float ro; float t=s*R; vec3 P=uCam+d*t; if(P.y<-.02) discard; vec3 n0=M*nl; obM(k,l,nl,vT,al,ro,em); vec3 n=normalize(M*nl); if(dot(n,d)>0.) n=normalize(n-d*dot(n,d)*1.02);
  gl_FragDepth=clamp(t/90.,0.,1.);
  vec2 pf=P.xz-uSun.xz/uSun.y*max(P.y,0.); float vs=mix(1.,floorMap(pf).a,edge(pf)); float sun=gobo(P)*vs,ss=1.; if(k!=1){ vec3 sl=uSun*M; float q=.03; for(int i=0;i<14;i++){ float v=ob(k,l+nl*.012+sl*q,vT); ss=min(ss,.5+.5*v/(.035*q+.004)); if(ss<=0.) break; q+=clamp(v,.02,.25); if(q>2.) break; } ss=clamp(ss,0.,1.); ss=ss*ss*(3.-2.*ss); }
  vec3 amb=textureLod(uAmbT,vec2(.5),0.).rgb,fl=textureLod(uStone,vec2(.5),12.).rgb; fl*=fl; float lit=gobo(vec3(pf.x,0,pf.y))*vs; float up=n.y*.5+.5,ao=mix(1.,smoothstep(-.02,.75,P.y/R+.18*up),.75*(1.-up*.6)); vec3 bounce=fl*(amb*.55+uSunC*.6*uSun.y*lit*.45)*(1.-up);
  vec3 r=reflect(d,n); float cs=max(-dot(d,n),0.); vec3 col;
#if ROOM
  if(k==20){ vec2 os=objS(P.xz); sun*=os.x; amb*=os.y; amb+=uSunC*cau(P.xz)*edge(P.xz); }
#else
  if(k==1){ float F=fres(cs,1.,1.5); vec3 x=refract(D,nl,1./1.5); float hr; vec3 rl=rib(l,x,vT.y,uSun*M,amb*.85,uSunC*.42*sun,hr); float L=2.*max(-dot(x,nl),0.); vec3 q=l+x*L,m=q,y=refract(x,-m,1.5); if(dot(y,y)<.5) y=reflect(x,-m); vec3 Q=vP.xyz+M*q*R,Y=M*y; vec3 th; if(Y.y<-.01){ vec3 g=Q+Y*(max(Q.y,0.)/-Y.y); float fo=exp(-dot(g.xz-P.xz,g.xz-P.xz)/(R*R*1.2)); th=stone(g.xz,1.5)*(amb*.55+uSunC*.6*uSun.y*lit*(.35+1.6*fo)); } else th=soft(Y); th*=vec3(.86,.94,.90); col=mix(th,rl,hr)*(1.-F)+F*(r.y>0.?env(r):fl*amb)+glint(r,.0010)*sun; }
  else if(k==8){ float F=fres(cs,1.,IOR); float th=(e-s)*R*.9; vec3 a=exp(-(uSigA*1.1+uSigS)*th*1.6); col=(1.-F)*(a*stone(P.xz,2.)*(amb*.7+uSunC*.34*sun)*1.3+uSigS*(amb+uSunC*.22*sun)*th*1.2)+F*(r.y>0.?env(r):fl*amb)+glint(r,.0012)*sun; }
  else
#endif
  { float nl2=dot(n,uSun),dif=max(nl2,0.); if(k==0||k==2) dif=max((nl2+.35)/1.35,0.)*.92; if(k==4) dif=max((nl2+.12)/1.12,0.); col=al*(amb*(.30+.70*up)*ao*1.05+bounce+uSunC*.6*dif*sun*mix(ss,1.,k==2?.25:0.)); if(k==0) col+=al*al*uSunC*.05*sun; float F0=.04,F=F0+(1.-F0)*p5(1.-cs)*(1.-ro*.85); vec3 re=r.y>0.?mix(env(r),soft(r),smoothstep(.10,.34,ro)):fl*(amb+uSunC*.3*lit); re=mix(re,amb,ro*.6); col+=F*re*mix(1.,ao,.7)*(1.-ro*.5); float w=mix(.0012,.12,ro*ro); col+=(F0+.96*p5(1.-cs))*glint(r,w)*sun*ss*(k==0?.2:1.)*.9; if(k==2){ float g=h13(floor(l*46.)+vT.y*50.); col+=uSunC*sun*ss*step(.985,g)*.35; } col+=em; }
  if(any(isnan(col))) col=vec3(0); o=vec4(min(col,vec3(50)),1); }`;
// 影子图：一张跟着史莱姆的俯视图，r = 太阳还剩多少（弹珠底下会大于 1），g = 环境光还剩多少；多个物件相乘
export const OSH_VS = (SCENE) => SCENE + `${VARY} out vec2 vF;
void main(){ int i=gl_InstanceID; box(i); vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); mat3 M=qm(vQ); float R=vP.w; vec2 s=-uSun.xz/uSun.y,a=normalize(s),b=vec2(-a.y,a.x); vec3 m=M*(vL+vH)*.5*R,h=(vH-vL)*.5*R,u=vec3(a.x,0,a.y)*M,v=vec3(b.x,0,b.y)*M; float H=vP.y+m.y+dot(abs(vec3(0,1,0)*M),h),L=length(s)*max(H,0.),A=dot(m.xz,a),B=dot(m.xz,b),ea=dot(abs(u),h),eb=dot(abs(v),h),g=1.3*R; vF=vP.xz+a*mix(max(A-ea-g,-2.1*R),max(min(A+ea+g,2.1*R),A+ea+L+.15*R),q.x)+b*mix(max(B-eb-g,-2.1*R),min(B+eb+g,2.1*R),q.y); gl_Position=vec4((vF-uC.xz)/uHS,0,1); }`;
export const OSH_FS = (SCENE, G = OBG, room = 0) => SCENE + '#define ROOM ' + room + '\n' + G + `flat in vec4 vP,vQ,vT; flat in vec3 vL,vH; in vec2 vF; out vec4 o;
#if ROOM
uniform float uIn;
#endif
void main(){ mat3 M=qm(vQ); float R=vP.w; vec3 P=vec3(vF.x,0.,vF.y),l=((P-vP.xyz)*M)/R,sl=uSun*M; int k=int(vT.x+.5); float d0=ob(k,l,vT),v=1.,q=max(d0,.01); vec3 iv=1./(sl+vec3(equal(sl,vec3(0)))*1e-6),b0=(vL-.12-l)*iv,b1=(vH+.12-l)*iv,bn=min(b0,b1),bx=max(b0,b1); float e=min(bx.x,min(bx.y,bx.z)); q=max(q,max(bn.x,max(bn.y,bn.z))); if(q<e){ for(int i=0;i<40;i++){ float x=ob(k,l+sl*q,vT); v=min(v,.5+.5*x/(.030*q+.006)); if(v<=0.||q>e) break; q+=clamp(x,.012,.4); } v=clamp(v,0.,1.); v=v*v*(3.-2.*v); }
  if(k==1){ vec2 a=-uSun.xz/uSun.y,g=(P.xz-vP.xz-a*vP.y*1.02)/R,u=normalize(a); vec2 z=vec2(dot(g,u)*.62,dot(g,vec2(-u.y,u.x))); v=mix(.34,1.,v)+3.4*exp(-dot(z,z)*26.)+.5*exp(-dot(z,z)*5.); } if(k==8) v=mix(.55,1.,v);
  float ao=1.-.80*exp(-max(d0,0.)*2.9); if(k==1||k==8) ao=mix(1.,ao,.6);
#if ROOM
  v=mix(1.,v,uIn); ao=mix(1.,ao,uIn);
#endif
  o=vec4(v,ao,1,1); }`;
