
/* ===== 21. Real people =====
   Everyone here is an avatar from the avatar maker: the same bodies as the venue's crowd (/assets/vr-p-*, opened by vr-body.js), or one made from a look on this phone
   (vr-cast.js, about a second). makeHuman() still builds the skeleton and every pose, prop and camera works off it; a real body follows it here and the plain shapes are only
   shown if the people can't be downloaded. o.id: someone from the house. o.L: a look from the avatar maker. */
const FK={B:null,all:[],by:{},ready:null,bad:false,bodies:new Map(),looks:new Map(),live:[],n:0,mats:[],mk:Promise.resolve(),mkN:0};
const A_='/assets/',fkTier=()=>FK.tier||(FK.tier=coarse?(navigator.deviceMemory&&navigator.deviceMemory<4?0:1):2);
FK.ready=(async()=>{FK.B=await import(A_+'vr-body.js');FK.all=await FK.B.people();for(const p of FK.all)FK.by[p.id]=p;return true})().catch(e=>{console.warn('people',e);FK.bad=true;for(const h of FK.live)fkOld(h,true);return false});

// ---- the skeleton in the shader: 15 joints (hips, chest, neck, right arm, left arm, right leg, left leg), each turned by a quaternion; every spot of the body takes a share ----
const FK_VS=`
in vec4 aP,aN,a0,a1,a2,aK;in vec2 aT;
uniform vec3 uJ[15];uniform vec4 uQ[15];uniform vec3 uRt;uniform vec4 uF;uniform vec3 uFc;uniform float uHw,uPx,uK,uT,uSd;uniform vec3 uHC[4];uniform vec2 uShr;
#ifdef FAR
in vec4 iA,iB;in float iC;
#endif
out vec3 vV,vN,vHn,vTg;out vec4 vHk;out vec2 vT;out vec4 vQ,vH;out vec3 vC;flat out int vKd;flat out float vMi;out float vOc;flat out float vS;
vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
vec4 qw(vec4 q,float w){return normalize(vec4(q.xyz*w,1.-w+q.w*w));}
vec4 qm(vec4 a,vec4 b){return vec4(a.w*b.xyz+b.w*a.xyz+cross(a.xyz,b.xyz),a.w*b.w-dot(a.xyz,b.xyz));}
vec4 ax(vec3 a,float t){return vec4(a*sin(t*.5),cos(t*.5));}
void main(){
 vec3 p=aP.xyz;vec4 R=vec4(0,0,0,1);vKd=int(aP.w+.5);vMi=1.;if(vKd>31){vKd&=15;vMi=0.;}else if(vKd>15){vKd-=16;vMi=-1.;}vec4 Q[15];for(int i=0;i<15;i++)Q[i]=uQ[i];vec3 rt=uRt;vS=uSd;
#ifdef FAR
 // the back of the room: a sway, a bounce, hands up on the drop
 vS=fract(iB.w*7.31);Q[0]=vec4(0,0,0,1);Q[1]=ax(vec3(0,0,1),iB.x);Q[2]=ax(vec3(1,0,0),iB.y);for(int i=3;i<15;i++)Q[i]=vec4(0,0,0,1);
 {float up=iB.z,a=3.14159-(.22+.14*sin(iB.w+uT*3.));Q[3]=ax(vec3(0,0,1),-up*a);Q[6]=ax(vec3(0,0,1),up*a);Q[4]=ax(normalize(vec3(-1,0,.35)),(1.-up)*(.5+.4*fract(iB.w)));Q[7]=ax(normalize(vec3(-1,0,-.35)),(1.-up)*(.4+.5*fract(iB.w*1.7)));}
 rt=vec3(0,min(iA.y,0.),0);{float b=clamp(-rt.y*4.,0.,.9);Q[9]=Q[12]=ax(vec3(1,0,0),-b);Q[10]=Q[13]=ax(vec3(1,0,0),2.*b);Q[11]=Q[14]=ax(vec3(1,0,0),-b);}
#endif
 if(vKd!=2){p+=aK.xyz*.02*uF.w;
  if(a2.x>.9&&p.z>uFc.y-.075){vec2 m=vec2(abs(p.x),p.y);
   p.y-=uF.x*.010*exp(-(m.x*m.x/.0011+pow(p.y-uFc.x+.030,2.)/.0007))*step(p.y,uFc.x-.001);
   float c=exp(-(pow(m.x-.027,2.)+pow(p.y-uFc.x,2.))/.00020);p.y+=uF.y*.0060*c;p.x+=sign(p.x)*max(uF.y,0.)*.003*c;p.z-=max(uF.y,0.)*.002*c;
   p.y-=uF.z*.0065*exp(-(pow(m.x-.016,2.)/.00030+pow(p.y-uFc.z-.026,2.)/.00016));}}
 else{float sw=aT.y*aT.y*smoothstep(1.62,1.3,aP.y);p.x+=sw*.012*sin(uT*1.7+vS*40.);}
 if(a0.x>.002){int b=aP.x<0.?3:6;
  if(a0.z>.002){vec4 q=qw(Q[b+2],a0.z);p=uJ[b+2]+qr(q,p-uJ[b+2]);R=q;}
  if(a0.y>.002){vec4 q=qw(Q[b+1],a0.y);p=uJ[b+1]+qr(q,p-uJ[b+1]);R=qm(q,R);}
  vec4 q=qw(Q[b],a0.x);float s=aP.x<0.?uShr.x:uShr.y;
#ifdef FAR
  s=iB.z;
#endif
  p=uJ[b]+qr(q,p-uJ[b]);R=qm(q,R);p+=vec3(aP.x<0.?.018:-.018,.045,0)*s*a0.x;}
 float wt=vKd==2?0.:a1.x+a1.y;
 if(wt>.002){vec4 g=vec4(0,0,0,1);
  if(a2.y>.002){int b=aP.x<0.?9:12;vec4 q=qw(Q[b+2],a2.y);p=uJ[b+2]+qr(q,p-uJ[b+2]);g=q;}
  if(a1.z>.002){vec4 q=qw(Q[10],a1.z);p=uJ[10]+qr(q,p-uJ[10]);g=qm(q,g);}
  if(a1.w>.002){vec4 q=qw(Q[13],a1.w);p=uJ[13]+qr(q,p-uJ[13]);g=qm(q,g);}
  vec3 d=(uJ[9]+qr(Q[9],p-uJ[9])-p)*a1.x+(uJ[12]+qr(Q[12],p-uJ[12])-p)*a1.y;p+=d;
  R=qm(normalize(vec4(0,0,0,1)*max(1.-wt,0.)+Q[9]*a1.x+Q[12]*a1.y),g);}
 if(a2.x>.002){vec4 q=qw(Q[2],a2.x);p=uJ[2]+qr(q,p-uJ[2]);R=qm(q,R);}
 if(a0.w>.002){vec4 q=qw(Q[1],a0.w);p=uJ[1]+qr(q,p-uJ[1]);R=qm(q,R);}
 p=uJ[0]+qr(Q[0],p-uJ[0])+rt;R=qm(Q[0],R);
 vOc=mix(.55,1.,smoothstep(0.,1.2,p.y));
 mat4 M=modelViewMatrix;mat3 Nm=normalMatrix;float sk=uK;
#ifdef FAR
 {vec4 y=ax(vec3(0,1,0),iA.w);p=qr(y,p*vec3(1.,iA.z,1.))+vec3(iA.x,max(iA.y,0.),iC);R=qm(y,R);}
#endif
 vec3 n=qr(R,aN.xyz);
 vec4 mv=M*vec4(p,1.);vT=aT;vH=vec4(0);vHk=vec4(0,0,0,aN.w);vC=vec3(1);vQ=R;vHn=vec3(0);vTg=vec3(0);
 if(vKd==2){vec3 Tn=normalize(Nm*n),Vd=normalize(-mv.xyz),Bn=normalize(cross(Tn,Vd)+vec3(1e-5));float w=aN.w*(a1.w>.001?mix(.03,uHw,.3):uHw)*sk,px=length(mv.xyz)*uPx;vHk=vec4(vec3(a1.x,a1.y,a1.z*.25)*255.,min(1.,w/px));mv.xyz+=Bn*aT.x*max(w,px)*.5;
  vH=vec4(aT.x,aT.y,a2.z,aK.w);vHn=normalize(Nm*qr(R,aK.xyz));vTg=Tn;vN=vHn;vC=uHC[int(a2.w*255.+.5)];}
 else{vN=normalize(Nm*n);
#ifdef FAR
  {float r=fract(sin((vS+(vKd==8?.37:0.))*91.7)*43758.5);const vec3 W[8]=vec3[8](vec3(.85,.83,.78),vec3(.003),vec3(.23,.008,.013),vec3(.015,.03,.14),vec3(.02,.07,.04),vec3(.44,.27,.11),vec3(.11,.11,.13),vec3(.15,.05,.21));vC=W[int(r*7.99)];}
#endif
 }
 vV=mv.xyz;gl_Position=projectionMatrix*mv;
}`;

const FK_FS=`precision highp int;
in vec3 vV,vN,vHn,vTg;in vec4 vHk;in vec2 vT;in vec4 vQ,vH;in vec3 vC;flat in int vKd;flat in float vMi;in float vOc;flat in float vS;
uniform sampler2D uAl,uNm;uniform float uNr,uT,uKeep;uniform vec4 uTop,uBot,uT1,uT2;uniform vec3 uRim,uAmb;uniform mat3 normalMatrix;
#include <common>
#include <lights_pars_begin>
uniform vec3 fogColor;uniform float fogDensity;
layout(location=0) out vec4 o;
float hh(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn1(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
float Dg(float NH,float a){float a2=a*a,d=NH*NH*(a2-1.)+1.;return a2/(3.14159*d*d);}
float Vs(float NV,float NL,float a){float k=a*.5;return .25/((NV*(1.-k)+k)*(NL*(1.-k)+k));}
vec3 N,V,Tg,dif,F0,wr;float a,NV,gls;bool hy;
//HAIR
vec3 lit(vec3 L,vec3 rad){float nl=dot(N,L);
 if(hy){vec3 H=normalize(L+V);float th=dot(Tg,H),s=sqrt(max(1.-th*th,0.)),k=clamp((nl+.45)/1.45,0.,1.);return rad*k*(dif/3.14159*.9+vec3(.045)*pow(s,90.)*.5+(dif*.9+.006)*pow(s,14.)*.30);}
 vec3 w=clamp((vec3(nl)+wr)/(1.+wr),0.,1.),c=dif/3.14159*w*(1.-F0);
 if(nl>0.){vec3 H=normalize(L+V);float NH=max(dot(N,H),0.),VH=max(dot(V,H),0.);vec3 F=F0+(1.-F0)*pow(1.-VH,5.);c+=F*min(Dg(NH,a)*Vs(NV,max(nl,1e-3),a),30.)*nl*gls;}
 return rad*c;}
void main(){
 float cov=1.;V=normalize(-vV);hy=vKd==2;int K=vKd==11?0:vKd==12?5:vKd==13?4:vKd;float hm=0.;vec3 alb;float rough=.75,metal=0.,ao=1.,sp=.04,sh=0.;gls=1.;wr=vec3(.16);vec3 em=vec3(0);
 if(hy){vec4 ha=hairAt(vH.x,vH.y,vH.z,vHk.xyz);ha.x*=mix(1.,vHk.w,.75);
#ifdef SOFT
  cov=smoothstep(.10,.62,ha.x);if(cov<.06)discard;
#else
  if(ha.x<.36)discard;
#endif
  float ht=ha.y*(.80+.36*vH.z);ht=mix(ht,.92,.58*smoothstep(.03,.26,dot(vC,vec3(.3,.6,.1))));alb=vC*ht*mix(.80,1.08,smoothstep(0.,.5,vH.y));ao=mix(.25,1.,vH.w)*ha.z;Tg=normalize(vTg);vec3 B=normalize(cross(Tg,vHn)+vec3(1e-5));N=normalize(vHn+B*ha.w);N=normalize(N-Tg*dot(N,Tg));rough=.4;
 }else{
  alb=pow(texture(uAl,vT).rgb,vec3(2.2));float inn=vKd!=0&&vKd!=11?1.:!gl_FrontFacing&&vKd==0&&abs(vHk.w-.945)>.012?.05:mix(.12,1.,smoothstep(.16,.42,vHk.w));alb*=inn;vec4 t1=uT1,t2=uT2;
#ifdef FAR
  t1=vec4(vC,step(.25,vS)*uTop.w);t2=vec4(vC*.6,step(.45,vS)*uBot.w);
#endif
  if(K==3&&t1.a>.5)alb=min(alb*t1.rgb/max(uTop.rgb,vec3(.02)),vec3(.9));if(K==8&&t2.a>.5)alb=min(alb*t2.rgb/max(uBot.rgb,vec3(.02)),vec3(.9));
  N=normalize(vN);if(uNr>.5&&vKd<11&&vMi!=0.){vec3 m=texture(uNm,vT).xyz*2.-1.;m.x*=vMi;hm=smoothstep(.92,.62,length(m));vec3 g=N;N=normalize(normalMatrix*qr(normalize(vQ),m));if(K!=0&&dot(N,g)<.25)N=g;if(dot(g,V)<0.&&K!=0)N=-N;}else if(dot(N,V)<0.&&K!=0)N=-N;
  if(K==0){rough=.46;wr=vec3(.32,.20,.14);sp=.028;gls=.8*inn*inn;if(hm>0.){rough=mix(rough,.62,hm);alb*=1.+.45*hm;gls*=1.-.80*hm;wr=mix(wr,vec3(.16),hm);}}else if(K==1){rough=.10;gls=.7;}else if(K==4){rough=.36;sp=.045;}else if(K==5){rough=.28;metal=.92;}else if(K==7){rough=.3;}
  else if(K==6){metal=.85;rough=.24;vec2 q=floor(vT*520.);float r1=hh(q),r2=hh(q+31.7),r3=hh(q+7.1);if(uNr>.5)N=normalize(N+(vec3(r1,r2,r3)-.5)*.9);float g=fract(r1*57.+dot(V,vec3(9.,13.,11.))+uT*.15);em=alb*step(.965,g)*2.2;}
  else if(K==10){rough=.40;sp=.05;sh=1.;}else{rough=.82;sh=.6;}}
 if(dot(N,V)<.02)N=normalize(N+V*(.02-dot(N,V))*1.02);
 a=max(rough*rough,.004);F0=mix(vec3(sp),alb,metal);dif=alb*(1.-metal);NV=max(dot(N,V),1e-3);float oc=vOc*ao;vec3 c=em;
#if NUM_HEMI_LIGHTS>0
 for(int i=0;i<NUM_HEMI_LIGHTS;i++){float w=.5*dot(N,hemisphereLights[i].direction)+.5;vec3 e=mix(hemisphereLights[i].groundColor,hemisphereLights[i].skyColor,w);c+=(dif/3.14159+F0*(1.-rough)*.5)*e*oc*uAmb;}
#endif
 c+=dif*ambientLightColor/3.14159*oc;
#if NUM_DIR_LIGHTS>0
 for(int i=0;i<NUM_DIR_LIGHTS;i++)c+=lit(directionalLights[i].direction,directionalLights[i].color)*mix(.45,1.,oc);
#endif
#if NUM_POINT_LIGHTS>0
 for(int i=0;i<NUM_POINT_LIGHTS;i++){vec3 L=pointLights[i].position-vV;float d=length(L);if(pointLights[i].distance>0.&&d>pointLights[i].distance)continue;float at=1./max(pow(d,pointLights[i].decay),.01);if(pointLights[i].distance>0.){float q=clamp(1.-pow(d/pointLights[i].distance,4.),0.,1.);at*=q*q;}vec3 pr=pointLights[i].color*at;pr*=min(1.,5./max(max(pr.r,max(pr.g,pr.b)),1e-3));c+=lit(L/d,pr)*mix(.5,1.,oc);}
#endif
 float rm=pow(1.-NV,3.);c+=uRim*rm*(K==0?.22+alb*.5:.35+alb+sh*.3)*oc;
 float fd=length(vV),ff=1.-exp(-fogDensity*fogDensity*fd*fd);c=mix(c,fogColor,ff);
 if(any(isnan(c)))c=vec3(0);o=vec4(c,cov);
#ifdef TONE_MAPPING
 o.rgb=toneMapping(o.rgb);
#endif
 o=linearToOutputTexel(o);
}`;
const FKQ=()=>new T.Vector4(0,0,0,1),fkRim=new T.Color(.1,.09,.12),fkAmb=new T.Color(1,1,1),fkTime={value:0},fkPx={value:.001};
function fkMat(b,far){const m=new T.ShaderMaterial({glslVersion:T.GLSL3,lights:true,side:T.DoubleSide,alphaToCoverage:!!FK.msaa,defines:Object.assign({},far?{FAR:1}:{},FK.msaa?{SOFT:1}:{}),vertexShader:FK_VS,fragmentShader:FK_FS.replace('//HAIR',FK.B.HAIR),
  uniforms:T.UniformsUtils.merge([T.UniformsLib.lights,T.UniformsLib.fog,{}])});
 Object.assign(m.uniforms,{uJ:{value:b.J},uQ:{value:Array.from({length:15},FKQ)},uRt:{value:new T.Vector3()},uF:{value:new T.Vector4(0,0,0,0)},uFc:{value:b.fc},uHw:{value:.03},uPx:fkPx,uK:{value:1},uT:fkTime,uSd:{value:Math.random()},uHC:{value:b.hc},uShr:{value:new T.Vector2()},
  uAl:{value:b.al},uNm:{value:b.nm||b.al},uNr:{value:1},uTop:{value:b.top},uBot:{value:b.bot},uT1:{value:new T.Vector4(0,0,0,0)},uT2:{value:new T.Vector4(0,0,0,0)},uRim:{value:fkRim},uAmb:{value:fkAmb}});m.fog=false;return m}
const sl3=c=>[1,3,5].map(i=>Math.pow(parseInt(c.slice(i,i+2),16)/255,2.2));

// a body for the graphics chip, from its file or fresh from the maker
function fkBody(d,px,two){
 const L=FK.B.layout(d,1,two),at=(a,n,norm)=>new T.BufferAttribute(a,n,norm),W=new T.InterleavedBuffer(L.W,12),ix=new T.BufferAttribute(L.all,1),by=L.all.BYTES_PER_ELEMENT;
 const A={aP:at(L.F,4),aN:at(L.B,4,true),aT:at(L.U,2,true),aK:at(L.K,4,true),a0:new T.InterleavedBufferAttribute(W,4,0,true),a1:new T.InterleavedBufferAttribute(W,4,4,true),a2:new T.InterleavedBufferAttribute(W,4,8,true)};
 const lod=L.rng.map(([o,n])=>{const g=new T.BufferGeometry();for(const k in A)g.setAttribute(k,A[k]);g.setIndex(ix);g.setDrawRange(o/by,n);g.boundingSphere=new T.Sphere(new T.Vector3(0,.95,0),1.35);return g});
 const pic=im=>{if(!im)return null;const t=im.length?new T.DataTexture(im,Math.sqrt(im.length/4),Math.sqrt(im.length/4)):new T.Texture(im);t.flipY=false;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=4;t.needsUpdate=true;return t};
 const J=d.J.map(j=>new T.Vector3(j[0],j[1],j[2])),mid=q=>{let n=0,y=0,z=-9;for(let i=0;i<d.V.Q.length;i++)if(d.V.Q[i]===q){n++;y+=d.V.P[i*3+1];z=Math.max(z,d.V.P[i*3+2])}return n?[y/n,z]:null},ey=mid(1)||[J[2].y+.17,.13],mo=mid(7)||[ey[0]-.066,.14];
 const cols=L.cols.map(c=>new T.Vector3(...c));while(cols.length<4)cols.push(cols[0]||new T.Vector3(.02,.015,.01));const v4=a=>new T.Vector4(...(a||[.5,.5,.5,0]));
 return{lod,al:pic(px[0]),nm:pic(px[1]),J,eye:ey[0],fc:new T.Vector3(mo[0]+.003,mo[1],ey[0]),hc:cols,top:v4(d.top),bot:v4(d.bot),far:{A,ix,rng:L.rng.map(([o,n])=>[o/by,n])}}}
const fkQ=k=>{const t=fkTier();return k==='main'?{tx:t?1024:768,nm:512,two:t>0?1:0}:k==='mid'?{tx:t>1?1024:768,nm:512,two:0}:{tx:512,nm:t?256:0,two:0}};
let fkRun=0;const fkWait=[];const fkSlot=async f=>{if(fkRun>=4)await new Promise(r=>fkWait.push(r));fkRun++;try{return await f()}finally{fkRun--;const n=fkWait.shift();if(n)n()}};
function fkGet(id,kind='crowd'){const q=fkQ(kind),had=FK.bodies.get(id);if(had&&had.tx>=q.tx)return had.p;
 const get=()=>FK.B.file(id,q),p=fkSlot(async()=>{if(!await FK.ready)throw new Error('no people');const[d,px]=await get().catch(()=>new Promise(r=>setTimeout(r,1200)).then(get));return fkBody(d,px,q.two)});FK.bodies.set(id,{tx:q.tx,p});p.catch(()=>FK.bodies.delete(id));return p}
// someone who isn't in the house files: made from their look, one at a time, on this phone
function fkMake(L){const had=FK.looks.get(L);if(had)return had;FK.mkN++;
 const p=FK.mk.then(async()=>{if(!await FK.ready)throw new Error('no people');const[Y,C]=await Promise.all([import(A_+'vr-you.js'),import(A_+'vr-cast.js')]),lk=Y.dec(L);if(!lk)throw new Error('look');const d=await C.person(lk,fkTier()?1024:768),b=fkBody(d,d.px,fkTier()>0?1:0);b.ht=Y.heightK(lk);return b});
 FK.looks.set(L,p);p.catch(()=>FK.looks.delete(L));FK.mk=p.catch(()=>{}).then(()=>{if(!--FK.mkN)setTimeout(async()=>{if(!FK.mkN)try{(await import(A_+'vr-cast.js')).endFlat()}catch(e){}},3000)});return p}

const fkOld=(h,on)=>{for(const m of h.old)m.visible=on};
const FK_M=FACE_N.m,FK_W=FACE_N.f;
// who stands in for a look that names nobody: always the same person for the same look
function fkWho(o){const s=JSON.stringify([o.skin,o.hair,o.hairColor,o.outfit,o.outfitColor,o.acc]);let n=0;for(let i=0;i<s.length;i++)n=(n*31+s.charCodeAt(i))>>>0;const l=o.gender==='f'?FK_W:FK_M;return l[n%l.length]}
function folk(h,o){
 h.o=o;h.old=[];h.g.traverse(m=>{if(m.isMesh)h.old.push(m)});FK.live.push(h);if(FK.bad)return;fkOld(h,false);if(o.main)folkLoad(h,o);else h.want=true}
// everyone but the two of you is fetched the first time they're somewhere to be seen
function folkLoad(h,o){h.want=false;const key=h.fkKey=o.L||o.id||fkWho(o),kind=o.simple?'crowd':o.main?'main':'mid';
 (o.L?fkMake(o.L):fkGet(o.id||fkWho(o),kind)).then(b=>{if(h.fkKey===key&&!h.gone)fkWear(h,b,o)}).catch(e=>{console.warn('person',key,e);if(o.L){o.L='';folkAgain(h,o)}else if(!h.fk)fkOld(h,true)})}
function folkAgain(h,o){h.o=o;const key=h.fkKey=o.L||o.id||fkWho(o);h.fkBusy=true;return(o.L?fkMake(o.L):fkGet(o.id||fkWho(o),'main')).then(b=>{if(h.fkKey===key&&!h.gone){fkWear(h,b,o);h.fkBusy=false;selMsg()}}).catch(e=>{console.warn('person',e);h.fkBusy=false;selMsg();if(!h.fk)fkOld(h,true)})}
function fkWear(h,b,o){
 if(h.fk){h.g.remove(h.fk.m)}const mt=fkMat(b),m=new T.Mesh(b.lod[0],mt),u=mt.uniforms,k=1.76/b.eye*(b.ht?.94+.06*b.ht:1);m.scale.setScalar(k);m.frustumCulled=true;m.raycast=()=>{};h.g.add(m);u.uK.value=k*h.sc;
 u.uJ.value=b.J.map(v=>v.clone());u.uJ.value[0].set(0,HIPS_Y/k,0);u.uJ.value[1].set(0,(HIPS_Y+SPINE_Y)/k,0);
 if(o.tint&&b.top.w>.5)u.uT1.value.set(...sl3(o.tint),1);if(o.tint2&&b.bot.w>.5)u.uT2.value.set(...sl3(o.tint2),1);
 const v=(a,c)=>{const d=[b.J[c].x-b.J[a].x,b.J[c].y-b.J[a].y,b.J[c].z-b.J[a].z],l=V.len(d);return{l,d:V.mul(d,1/l)}},arr=j=>[j.x,j.y,j.z];
 h.fk={m,u,b,k,l:0,bl:Math.random()*9,arm:[6,3].map(i=>({i,s:arr(b.J[i]),u:v(i,i+1),f:v(i+1,i+2),g:b.J[i+2].clone().sub(b.J[i+1])})),leg:[12,9].map(i=>({i,s:arr(b.J[i]),u:v(i,i+1),f:v(i+1,i+2),a:arr(b.J[i+2])}))};
 fkOld(h,false);fkPose(h)}

// two bones from s to t, whatever way they hang at rest; the bend goes toward pole
function fkIK(s,t,pole,A,B,lb){let v=V.sub(t,s),d=V.len(v);v=d>1e-6?V.mul(v,1/d):[0,-1,0];const a=A.l;d=clamp(d,Math.abs(a-lb)+1e-3,a+lb-1e-4);const g=Math.acos(clamp((a*a+d*d-lb*lb)/(2*a*d),-1,1));
 let p=V.sub(pole,V.mul(v,V.dot(pole,v)));if(V.len(p)<1e-5)p=Math.abs(v[2])<.9?[0,0,1]:[1,0,0];p=V.norm(p);const u=V.add(V.mul(v,Math.cos(g)),V.mul(p,Math.sin(g))),qU=Q.fromTo(A.d,u),f=V.norm(V.sub(V.mul(v,d),V.mul(u,a)));return[qU,Q.fromTo(B.d,Q.rot(Q.inv(qU),f)),u]}
const fkSet=(v,q)=>q[3]<0?v.set(-q[0],-q[1],-q[2],-q[3]):v.set(q[0],q[1],q[2],q[3]);
const PALM=.085;
// the body takes the skeleton's pose: same hips, back and head; arms and legs solved again for its own bones, so hands meet what they hold and feet stay on the floor
function fkPose(h){const F=h.fk;if(!F)return;const P=h.pose,k=F.k,u=F.u,q=u.uQ.value,rt=u.uRt.value;
 rt.set(0,(P.hipsY-.012)/k,0);fkSet(q[0],h.qHips);fkSet(q[1],h.qSpine);const hq=h.head.quaternion;fkSet(q[2],[hq.x,hq.y,hq.z,hq.w]);
 for(let i=0;i<2;i++){const a=F.arm[i],w=handSpine(h,i),t=[w[0]/k,(w[1]+HIPS_Y+SPINE_Y)/k,w[2]/k],up=clamp((t[1]-a.s[1]-.05)*3,0,1),s=[a.s[0]+(i?.018:-.018)*up,a.s[1]+.045*up+P.shrug/k,a.s[2]];
  const pl=P.pole[i],r=fkIK(s,t,pl,a.u,a.f,a.f.l+PALM);fkSet(q[a.i],r[0]);fkSet(q[a.i+1],r[1]);
  const pr=h.arms[i].prop||(!i&&h.smoking);fkSet(q[a.i+2],Q.axis(1,0,0,pr?-.12:-.10-.05*Math.sin(h.t*1.3+i)));if(i)u.uShr.value.x=up;else u.uShr.value.y=up}
 const iH=Q.inv(h.qHips),hp=u.uJ.value[0];
 for(let i=0;i<2;i++){const l=F.leg[i],f=P.foot[i],sd=i?-1:1,t=[f[0]/k+l.a[0]-sd*.1/k,f[1]/k+l.a[1]-.065/k,f[2]/k+l.a[2]-.02/k];
  let v=Q.rot(iH,[t[0],t[1]-rt.y-hp.y,t[2]]);v=[v[0],v[1]+hp.y,v[2]];const r=fkIK(l.s,v,[sd*.12,0,1],l.u,l.f,l.f.l);fkSet(q[l.i],r[0]);fkSet(q[l.i+1],r[1]);
  fkSet(q[l.i+2],Q.mul(Q.inv(Q.mul(Q.mul(h.qHips,r[0]),r[1])),Q.axis(1,0,0,-P.fpitch[i])))}
 // the face: blinking, talking, and how the night is going
 const t=(gt+F.bl)%(3.4+F.bl*.3),bl=t<.16?Math.sin(t/.16*Math.PI):0,f=h.face,L=(v,x,s)=>v+(x-v)*s,U=u.uF.value,tk=h.talk>0?.35+.65*Math.abs(Math.sin(h.t*11)*Math.sin(h.t*7.3+1)):0;
 U.w=bl;U.x=L(U.x,tk,.5);U.y=L(U.y,f==='mad'?-.9:f==='meh'?-.35:h.talk>0?.45:.55,.12);U.z=L(U.z,f==='mad'?1:f==='meh'?.25:0,.12)}

// ---- everyone, once a frame: how much detail each one needs from here ----
const fkV=new T.Vector3();
function fkFrame(){fkTime.value=gt;const H=renderer.domElement.height||800;fkPx.value=2*Math.tan(camera.fov*Math.PI/360)/H*.9;const zoom=Math.tan(camera.fov*Math.PI/360)/.6;camera.getWorldPosition(fkV);let near=0;const t=fkTier(),N0=t?5:3;
 const l=FK.near||(FK.near=[]);l.length=0;for(const h of FK.live){const F=h.fk;if(!F){if(h.want&&h.g.visible&&!FK.bad)folkLoad(h,h.o);continue}if(!h.g.visible||!h.g.parent)continue;const dx=h.pos.x-fkV.x,dz=h.pos.z-fkV.z,dy=h.rootY+1.2-fkV.y;F.d=Math.sqrt(dx*dx+dz*dz+dy*dy*.6)*zoom;l.push(h)}l.sort((a,b)=>a.fk.d-b.fk.d);
 for(const h of l){const F=h.fk,d=F.d;let L=d<4.6&&near<N0?0:d<9?1:d<17?2:3;if(L===0)near++;if(L!==F.l){F.l=L;F.m.geometry=F.b.lod[L]}F.u.uHw.value=.03*[1,2.3,4,6][L];F.u.uNr.value=L<2&&F.b.nm?1:0}
 fkShadow(l)}
function fkGone(h){h.gone=true;const i=FK.live.indexOf(h);if(i>=0)FK.live.splice(i,1)}

// ---- a soft shadow under everybody ----
let fkSh=null;function fkShadow(l){
 if(!fkSh){const[c,x]=cnv(64,64),g=x.createRadialGradient(32,32,2,32,32,31);g.addColorStop(0,'rgba(0,0,0,.80)');g.addColorStop(.45,'rgba(0,0,0,.42)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,64,64);const pg=new T.PlaneGeometry(1,1);pg.rotateX(-Math.PI/2);
  fkSh=new T.InstancedMesh(pg,new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,fog:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),220);fkSh.frustumCulled=false;fkSh.renderOrder=1;scene.add(fkSh)}
 let n=0;const put=(x,y,z,s,a)=>{if(n>=220)return;_e.set(0,a,0);_q.setFromEuler(_e);fkSh.setMatrixAt(n++,mtx.compose(_p.set(x,y+.016,z),_q,_s.set(s,1,s*.8)))};
 for(const h of l)if(h.fk)put(h.pos.x,h.rootY-(h.hop||0),h.pos.z,.95-.4*Math.min(1,(h.hop||0)*4),h.yaw);if(FAR.fk&&!FAR.off)for(const d of FAR.d)put(d.x,0,d.z,.9,d.yaw);
 fkSh.count=n;fkSh.instanceMatrix.needsUpdate=true}
const _s=new T.Vector3();

// ---- the back of the room: the same people, a few bodies many times over ----
async function fkFar(){
 if(!await FK.ready||!FAR.n)return;const ids=[];const pool=[...new Set(FK.live.filter(h=>h.o&&h.o.simple).map(h=>h.o.id))];while(ids.length<Math.min(fkTier()?10:6,pool.length))ids.push(pool[ids.length]);
 const bs=(await Promise.all(ids.map(i=>fkGet(i).catch(()=>null)))).filter(Boolean);if(!bs.length)return;const who=FAR.d.map((d,i)=>(i*7+Math.floor(i/3))%bs.length);
 FAR.fk=bs.map((b,k)=>{const L=who.map((w,i)=>w===k?i:-1).filter(i=>i>=0),n=L.length,g=new T.InstancedBufferGeometry();for(const a in b.far.A)g.setAttribute(a,b.far.A[a]);g.setIndex(b.far.ix);const lv=2;g.setDrawRange(...b.far.rng[lv]);
  const iA=new T.InstancedBufferAttribute(new Float32Array(n*4),4),iB=new T.InstancedBufferAttribute(new Float32Array(n*4),4),iC=new T.InstancedBufferAttribute(new Float32Array(n),1);iA.usage=iB.usage=T.DynamicDrawUsage;L.forEach((i,j)=>{const d=FAR.d[i];iA.array.set([d.x,0,.965+.07*mod(d.ph*3.1,1),d.yaw],j*4);iB.array[j*4+3]=d.ph;iC.array[j]=d.z});g.setAttribute('iA',iA);g.setAttribute('iB',iB);g.setAttribute('iC',iC);g.instanceCount=n;
  const mt=fkMat(b,true),m=new T.Mesh(g,mt);mt.uniforms.uHw.value=.12;mt.uniforms.uNr.value=0;m.frustumCulled=false;m.raycast=()=>{};scene.add(m);return{m,L,iA,iB}});
 FAR.body.visible=FAR.head.visible=FAR.arm.visible=false;for(const f of FAR.fk)f.m.visible=!FAR.off}
function fkFarSet(i,y,sw,nod,up){const d=FAR.d[i];d.fy=y;d.fs=sw;d.fn=nod;d.fu=lerp(d.fu||0,up,.16)}
function fkFarPush(){for(const F of FAR.fk){F.L.forEach((i,j)=>{const d=FAR.d[i];F.iA.array[j*4]=d.x;F.iA.array[j*4+1]=d.fy;F.iB.array[j*4]=d.fs;F.iB.array[j*4+1]=d.fn;F.iB.array[j*4+2]=d.fu});F.iA.needsUpdate=F.iB.needsUpdate=true}}

// ---- who's who ----
FK.msaa=!!renderer.getContext().getContextAttributes().antialias;
const FK_SLOW=!!(navigator.connection&&(navigator.connection.saveData||/2g|3g/.test(navigator.connection.effectiveType||'')));
const FK_CW=['05','07','11','19','21','27','35','41'],FK_CM=['02','08','10','18','24','26','32','42'],FK_WEAR=['#efece2','#17171a','#8c2030','#2a3a78','#2f5a3c','#b98f5a','#62646c','#5b3a75','#a3243a','#34606a'];
// the crowd by the stage: sixteen people from the house, tees in different colors, never the same two side by side
function crowdWho(gen,i){const w=gen?gen==='f':i%2===1,g=w?'f':'m',l=(w?FK_CW:FK_CM).slice(0,FK_SLOW?3:8);return{gender:g,id:l[(i*3+Math.floor(i/5))%l.length],...(sr()<.7?{tint:FK_WEAR[Math.floor(sr()*FK_WEAR.length)]}:{})}}
const dateLook=()=>({...cfg,main:1}),youLook=()=>({...myLook,main:1});
