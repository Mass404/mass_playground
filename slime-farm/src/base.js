// 从吞吞史莱姆抄来的底子：噪声、环境、石台、累积、辉光、调色。由 tools/base_from_slime.mjs 生成
export const HEAD = `#version 300 es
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
export const VS = `#version 300 es
out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0,1); }`;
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
  c+=vec3(.5,.45,.4)*smoothstep(.72,.98,d.y); // 天花板反光
  o=vec4(c,1); }`;
export const MIP = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uT; void main(){ o=textureLod(uT,uv,0.); }`;
export const BLUR = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uT; uniform float uR,uLod; uniform int uN;
void main(){ vec3 s=vec3(0); float w=0.; float sn=max(sin(uv.y*PI),.08); for(int i=0;i<uN;i++){ float f=(float(i)+.5)/float(uN),a=float(i)*2.39996; vec2 k=sqrt(f)*vec2(cos(a)/sn,sin(a)*2.)*uR; s+=textureLod(uT,uv+k,uLod).rgb; w+=1.; } o=vec4(s/w,1); }`;
export const AMB = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uT; void main(){ vec3 s=vec3(0); for(int i=0;i<512;i++){ float u=(float(i)+.5)/512.,a=float(i)*2.39996,r=sqrt(u); vec3 d=vec3(r*cos(a),sqrt(1.-u),r*sin(a)); s+=min(textureLod(uT,vec2(atan(d.z,d.x)/(2.*PI)+.5,acos(d.y)/PI),0.).rgb,vec3(12)); } o=vec4(s/512.,1); }`;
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
export const MIXP = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uA,uB2; uniform float uK; void main(){ o=mix(texture(uA,uv),texture(uB2,uv),uK); }`;
export const TAA = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uA,uH; uniform float uK,uClamp;
vec3 hist(ivec2 p,ivec2 m,vec3 now){ return texelFetch(uH,p,0).rgb; }
void main(){ ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(uA,0)-1; vec3 c=texelFetch(uA,p,0).rgb,h=hist(p,m,c); vec3 a=vec3(0),b=vec3(0); 
#ifdef LO
  for(int i=0;i<5;i++){ ivec2 q=i>3?ivec2(0):i>1?ivec2(0,i*2-5):ivec2(i*2-1,0); vec3 s=texelFetch(uA,clamp(p+q,ivec2(0),m),0).rgb; s=s/(1.+max(s.r,max(s.g,s.b))); a+=s; b+=s*s; } a/=5.; b=sqrt(max(b/5.-a*a,0.));
#else
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 s=texelFetch(uA,clamp(p+ivec2(x,y),ivec2(0),m),0).rgb; s=s/(1.+max(s.r,max(s.g,s.b))); a+=s; b+=s*s; } a/=9.; b=sqrt(max(b/9.-a*a,0.));
#endif
  vec3 ht=h/(1.+max(h.r,max(h.g,h.b))),ct=c/(1.+max(c.r,max(c.g,c.b))); ht=mix(ht,clamp(ht,a-b*1.6,a+b*1.6),uClamp); vec3 r=mix(ht,ct,uK); o=vec4(r/max(1.-max(r.r,max(r.g,r.b)),1e-3),1); }`;
export const DOWN = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uA; uniform float uTh; void main(){ vec2 e=1./vec2(textureSize(uA,0)); vec3 s=vec3(0); for(int y=-1;y<=1;y+=2)for(int x=-1;x<=1;x+=2) s+=min(texture(uA,uv+vec2(x,y)*e).rgb,vec3(30)); s*=.25; float l=max(s.r,max(s.g,s.b)); o=vec4(s*smoothstep(uTh,uTh*2.+.001,l),1); }`;
export const UP = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uA; uniform float uW; void main(){ vec2 e=1./vec2(textureSize(uA,0)); vec3 s=vec3(0); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ float w=float((2-abs(x))*(2-abs(y)))/16.; s+=w*texture(uA,uv+vec2(x,y)*e).rgb; } o=vec4(s*uW,1); }`;
export const POST = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uA,uBl; uniform float uExp,uFr,uGr,uGrey,uBlK; uniform vec2 uRes;
vec3 agx(vec3 v){ v=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*v; v=clamp((log2(max(v,1e-6))+12.47393)/(4.026069+12.47393),0.,1.); vec3 x2=v*v,x4=x2*x2; return 15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232; }
void main(){ vec2 k=uv-.5; vec3 c=texture(uA,uv).rgb; c+=texture(uBl,uv).rgb*(.05+uBlK); c=mix(c,vec3(dot(c,vec3(.2126,.7152,.0722))),uGrey); c*=uExp; c*=1.-.5*dot(k,k)*1.3; c=agx(c); vec3 l=vec3(dot(c,vec3(.2126,.7152,.0722))); c=pow(max(c,0.),vec3(1.22)); c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.09); mat3 m=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116); c=m*c; c=clamp(c,0.,1.); 
  float g=h12(gl_FragCoord.xy+fract(uFr*.37)*311.)-.5; c+=g*uGr; o=vec4(c,1); }`;
