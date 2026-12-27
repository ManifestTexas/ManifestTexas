
/* ===== 22. The look of the place =====
   Real surfaces (brick, polished concrete, wood, scuffed stage deck) drawn here once into small tiling pictures, a floor that mirrors the show, light that blooms, film color.
   A phone that can't keep up gives up sharpness first, then the bloom; nothing else changes. */
const TX={};
function txMake(n,f){const[c,x]=cnv(n,n),im=x.createImageData(n,n),d=im.data;for(let i=0;i<n*n;i++){const v=f(i%n,Math.floor(i/n));d[i*4]=v[0];d[i*4+1]=v[1];d[i*4+2]=v[2];d[i*4+3]=255}x.putImageData(im,0,0);return c}
// noise that tiles
const TN=(()=>{const P=new Float32Array(65536);let s=7;for(let i=0;i<65536;i++){s=s*16807%2147483647;P[i]=s/2147483647}const at=(x,y,p)=>P[((mod(y,p)*251+mod(x,p)*17+p*31)&65535)];
 const n2=(x,y,p)=>{const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j);return lerp(lerp(at(i,j,p),at(i+1,j,p),u),lerp(at(i,j+1,p),at(i+1,j+1,p),u),v)};
 return(u,v,f,o)=>{let a=0,w=.5,t=0;for(let k=0;k<o;k++){a+=w*n2(u*f,v*f,f);t+=w;w*=.5;f*=2}return a/t}})();
const txT=(c,srgb)=>{const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;if(srgb)t.colorSpace=T.SRGBColorSpace;return t};
// kind → color picture (around white, so a surface keeps its own paint) and one for bumps + shine (r: height, g: roughness)
function txGet(k){if(TX[k])return TX[k];const n=512,S=256/255;let A,B;
 if(k==='brick'){const R=12,C=8,id=(x,y)=>{const r=Math.floor(y/n*R*2),off=r%2?.5:0,c=Math.floor(x/n*C+off);return[r,mod(c,C),mod(x/n*C+off,1),mod(y/n*R*2,1)]};
  const hgt=(x,y)=>{const[r,c,u,v]=id(x,y),e=Math.min(u*2.9,(1-u)*2.9,v,1-v)*.8,q=TN(x/n,y/n,24,3);return[clamp((e-.05)*9+q*.6-.3,0,1),r,c,q]};
  A=txMake(n,(x,y)=>{const[h,r,c,q]=hgt(x,y),t=mod(Math.sin(r*12.7+c*41.3)*43758.5,1),b=lerp(105,150+t*70,h)*(.72+.5*q)+18*TN(x/n,y/n,5,3)-6;return[clamp(b*1.04,0,255),clamp(b*.98,0,255),clamp(b*.95,0,255)]});
  B=txMake(n,(x,y)=>{const[h,,,q]=hgt(x,y);return[40+h*170+q*40,205-h*70+q*40,0]})}
 else if(k==='concrete'){A=txMake(n,(x,y)=>{const a=TN(x/n,y/n,3,5),b=TN(x/n+.37,y/n+.11,14,4),f=TN(x/n,y/n,90,2),cr=a>.60&&Math.abs(TN(x/n+.2,y/n+.6,5,4)-.5)<.0022?.86:1,g=(150+90*(a-.5)+45*(b-.5)+26*(f-.5))*cr;return[g,g,g*1.02]});
  B=txMake(n,(x,y)=>{const a=TN(x/n+.4,y/n,4,5),b=TN(x/n,y/n+.7,22,3);return[128+60*(TN(x/n,y/n,60,2)-.5),clamp(70+190*Math.pow(a,1.7)+60*(b-.5),30,235),0]})}
 else if(k==='wood'){const N=6,g=(x,y)=>{const p=Math.floor(y/n*N),v=mod(y/n*N,1),w=TN(x/n+p*.31,(y/n)*1,2,3),gr=TN(x/n*1+p*.17,y/n,2,2),l=.5+.5*Math.sin((v*7+w*6+gr*4+p*2.1)*6.28);return[p,v,l,Math.min(v,1-v)]};
  A=txMake(n,(x,y)=>{const[p,v,l,e]=g(x,y),t=mod(Math.sin(p*78.2)*43.7,1),f=TN(x/n*1,y/n,128,1),b=(130+48*t+34*l*(.4+.6*TN(x/n,y/n,8,2))+24*(f-.5))*(e<.03?.4:1);return[b*1.08,b*.98,b*.86]});
  B=txMake(n,(x,y)=>{const[p,v,l,e]=g(x,y);return[e<.03?40:150+40*l,95+60*l+30*TN(x/n,y/n,20,2),0]})}
 else if(k==='deck'){A=txMake(n,(x,y)=>{const e=Math.min(x,n-x,y,n-y)<2?.45:1,a=TN(x/n,y/n,5,4),s=Math.abs(TN(x/n+.1,y/n*1+.3,3,5)-.5)<.006?1.35:1,g=(150+80*(a-.5)+30*(TN(x/n,y/n,100,1)-.5))*e*s;return[g,g,g]});
  B=txMake(n,(x,y)=>[Math.min(x,n-x,y,n-y)<2?30:128+90*(TN(x/n,y/n,128,1)-.5),clamp(110+110*TN(x/n+.5,y/n,6,4),0,255),0])}
 else if(k==='street'){A=txMake(n,(x,y)=>{const a=TN(x/n,y/n,4,4),f=TN(x/n,y/n,128,2),g=150+60*(a-.5)+110*(f-.5);return[g,g,g*1.03]});B=txMake(n,(x,y)=>{const a=TN(x/n+.3,y/n+.8,3,4),f=TN(x/n,y/n,128,2);return[128+150*(f-.5),clamp((a<.5?26:26+(a-.5)*900)+40*(f-.5),14,225),0]})}
 else{A=txMake(n,(x,y)=>{const a=TN(x/n,y/n,4,4),f=TN(x/n,y/n,64,3),g=195+50*(a-.5)+40*(f-.5);return[g,g,g]});B=txMake(n,(x,y)=>[128+70*(TN(x/n,y/n,70,2)-.5),150+90*(TN(x/n+.4,y/n,8,4)-.5),0])}   // plaster, paint
 return TX[k]=[A,B]}
const pbrMirror=[];
// a surface: what it's made of, how many times the picture repeats, its paint
function surf(k,u,v,color,o={}){const[A,B]=txGet(k),a=txT(A,true),b=txT(B);a.repeat.set(u,v);b.repeat.set(u,v);
 const m=new T.MeshStandardMaterial({color,map:a,bumpMap:b,bumpScale:o.bump??1,roughnessMap:b,roughness:o.rough??1,metalness:0,envMapIntensity:o.env??.5});if(o.mirror)mirrorOn(m,o.mirror);return m}

/* ---- the floor mirrors the show: the wall, the signs, the lights, and the two of you. Everything else is too much to draw twice ---- */
const MIR={rt:null,cam:new T.PerspectiveCamera(),m:new T.Matrix4(),k:{value:0},u:{value:null},n:0};
function mirrorOn(m,k){m.onBeforeCompile=s=>{s.uniforms.uMir=MIR.u;s.uniforms.uMirM={value:MIR.m};s.uniforms.uMirK=MIR.k;
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform mat4 uMirM;varying vec4 vMir;varying vec3 vWp;').replace('#include <project_vertex>','#include <project_vertex>\n{vec4 w=modelMatrix*vec4(transformed,1.);vMir=uMirM*w;vWp=w.xyz;}');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uMir;uniform float uMirK;varying vec4 vMir;varying vec3 vWp;')
   .replace('#include <opaque_fragment>',`{vec3 V=normalize(cameraPosition-vWp);float nv=clamp(V.y,0.,1.),fr=${k.toFixed(3)}+(1.-${k.toFixed(3)})*pow(1.-nv,4.)*.75,r=clamp(roughnessFactor,0.,1.),L=1.+r*4.;vec2 q=vMir.xy/vMir.w+(vec2(dFdx(vWp.x),0.)*0.)+(normal.xy-normalize(vNormal).xy)*.05;
    vec3 c=(textureLod(uMir,q,L).rgb*2.+textureLod(uMir,q+vec2(0.,.010+.05*r),L+.6).rgb+textureLod(uMir,q-vec2(0.,.010+.05*r),L+.6).rgb)*.25;vec2 e=smoothstep(vec2(0.),vec2(.05),q)*smoothstep(vec2(0.),vec2(.05),1.-q);outgoingLight+=c*fr*uMirK*(1.-r*.62)*mix(.4,1.,e.x*e.y);}
#include <opaque_fragment>`)};m.customProgramCacheKey=()=>'mir'+k}
const _mr=new T.Matrix4(),_mt=new T.Vector3(),_mb=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
function mirrorDraw(){if(!MIR.rt){MIR.rt=new T.WebGLRenderTarget(512,512,{type:PX.hf?T.HalfFloatType:T.UnsignedByteType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});MIR.u.value=MIR.rt.texture}
 const c=MIR.cam,p=camera.getWorldPosition(_mt);if(p.y<.05){MIR.k.value=0;return}MIR.k.value=1;c.position.set(p.x,-p.y,p.z);_mr.extractRotation(camera.matrixWorld);const e=_mr.elements,f=[-e[8],-e[9],-e[10]];c.up.set(-e[4],e[5],-e[6]);c.lookAt(p.x+f[0],-(p.y+f[1]),p.z+f[2]);
 c.up.set(e[4],-e[5],e[6]);c.lookAt(p.x+f[0],-(p.y+f[1]),p.z+f[2]);c.projectionMatrix.copy(camera.projectionMatrix);c.projectionMatrixInverse.copy(camera.projectionMatrixInverse);c.updateMatrixWorld();c.layers.set(1);MIR.m.copy(_mb).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
 const s=scene.matrixWorldAutoUpdate;scene.matrixWorldAutoUpdate=false;renderer.setRenderTarget(MIR.rt);renderer.clear();renderer.render(scene,c);renderer.setRenderTarget(null);scene.matrixWorldAutoUpdate=s}
// what the floor mirrors. Asked again now and then, since signs and people come and go
function mirrorPick(){scene.traverse(o=>{if(o.isLight){o.layers.enable(1);return}if(o.userData.mir!==undefined){if(o.userData.mir)o.layers.enable(1);return}const m=o.material;if(!m)return;const g=o.geometry&&o.geometry.type;let y=false;
  if(m.isMeshBasicMaterial&&!m.depthTest)y=false;else if(m.isMeshBasicMaterial&&(m.map||m.blending===T.AdditiveBlending)&&g!=='PlaneGeometry')y=true;else if(m.isMeshBasicMaterial&&g==='PlaneGeometry'&&o.parent===scene&&o.position.y>.4)y=true;else if(m.isMeshBasicMaterial&&o.isInstancedMesh&&o!==fkSh&&o!==tiles)y=true;
  o.userData.mir=y;if(y)o.layers.enable(1)});
 for(const h of FK.live)if(h.fk)h.fk.m.layers[h===player||h===date||h===bouncer||h===dj||h===barT?'enable':'disable'](1)}

/* ---- film: the scene in full light values, a glow around what's bright, then the camera's own color ---- */
const PX={on:false,hf:false,rt:null,b:[],lv:0,avg:16,n:0,q:null,cam:new T.OrthographicCamera(-1,1,1,-1,0,1),ex:{value:1},bl:{value:.9}};
const PXV='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',pxM=(f,u)=>new T.ShaderMaterial({vertexShader:PXV,fragmentShader:f,uniforms:u,depthTest:false,depthWrite:false,toneMapped:false});
const PXD=pxM(`varying vec2 v;uniform sampler2D t;uniform vec2 p;uniform float k;void main(){vec3 c=vec3(0);float W=0.;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);vec3 s=min(texture2D(t,v+o*p).rgb,vec3(24.));float w=k>.5?1./(1.+max(s.r,max(s.g,s.b))):1.;c+=s*w;W+=w;}c/=W;if(k>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.55,1.9,l);}gl_FragColor=vec4(c,1.);}`,{t:{value:null},p:{value:new T.Vector2()},k:{value:0}});
const PXU=pxM(`varying vec2 v;uniform sampler2D t,s;uniform vec2 p;void main(){vec3 c=vec3(0);for(int i=0;i<8;i++){float a=float(i)*.7854;c+=texture2D(t,v+vec2(cos(a),sin(a))*p*1.6).rgb;}c=c/8.*.75+texture2D(t,v).rgb*.25;gl_FragColor=vec4(texture2D(s,v).rgb+c*.86,1.);}`,{t:{value:null},s:{value:null},p:{value:new T.Vector2()}});
const PXF=pxM(`varying vec2 v;uniform sampler2D t,b;uniform float ex,bl,tm;
vec3 aces(vec3 c){c*=ex/.6;const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=A*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(B*c,0.,1.);}
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
void main(){vec3 c=texture2D(t,v).rgb+texture2D(b,v).rgb*bl*.22;vec2 q=v-.5;c*=1.-dot(q,q)*.55;c=aces(c);c=mix(c,c*c*(3.-2.*c),.12);c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.06);c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,c));
c+=(h(gl_FragCoord.xy+mod(tm,7.)*61.)-.5)*.022;gl_FragColor=vec4(c,1.);}`,{t:{value:null},b:{value:null},ex:PX.ex,bl:PX.bl,tm:fkTime});
function pxInit(){const x=renderer.extensions;PX.hf=!!(x.has('EXT_color_buffer_float')||x.has('EXT_color_buffer_half_float'));PX.on=PX.hf;PX.q=new T.Mesh(new T.PlaneGeometry(2,2),PXF);PX.q.frustumCulled=false;PX.s=new T.Scene();PX.s.add(PX.q);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
 PX.lv=0;pxScale()}
const PXS=()=>coarse?[2,1.6,1.3,1.05,.9]:[2,1.5,1.25,1,1];
function pxScale(){renderer.setPixelRatio(Math.min(devicePixelRatio,PXS()[PX.lv]))}
const pxPass=(m,to)=>{PX.q.material=m;renderer.setRenderTarget(to);renderer.render(PX.s,PX.cam)};
function pxSize(w,h){if(PX.rt&&PX.rt.width===w&&PX.rt.height===h)return;if(PX.rt){PX.rt.dispose();PX.b.forEach(b=>b.forEach(t=>t.dispose()))}PX.rt=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:4});PX.b=[];for(let i=0,a=w>>1,c=h>>1;i<5;i++,a=Math.max(2,a>>1),c=Math.max(2,c>>1)){const o={type:T.HalfFloatType,depthBuffer:false};PX.b.push([new T.WebGLRenderTarget(a,c,o),i<4?new T.WebGLRenderTarget(a,c,o):null].filter(Boolean))}}
const pxV=new T.Vector2();
function draw3d(dt){
 if(vrOn||!PX.on||renderer.xr.isPresenting){MIR.k.value=0;renderer.setRenderTarget(null);renderer.render(scene,camera);return}
 // a phone that falls behind: a little less sharp, a step at a time
 // (a phone in Low Power Mode draws 30 a second whatever we do: if a step down doesn't help, it's undone and left alone)
 if(dt<.2&&!document.hidden&&!PX.lock){PX.n++;PX.avg=lerp(PX.avg,dt*1000,.04);if(PX.n>150){const set=l=>{PX.lv=l;PX.n=0;pxScale();renderer.setSize(innerWidth,innerHeight,false)};
   if(PX.was&&PX.avg>PX.was*.93){PX.lock=true;set(PX.lv-1)}else if(PX.avg>27&&PX.lv<4){PX.was=PX.avg;set(PX.lv+1)}else PX.was=0}}
 renderer.info.autoReset=true;if((MIR.n++%40)===0)mirrorPick();const cam0=camera.getWorldPosition(pxW).y;if(PX.lv<4&&cam0>.05)mirrorDraw();else MIR.k.value=0;
 renderer.getDrawingBufferSize(pxV);pxSize(pxV.x,pxV.y);renderer.setRenderTarget(PX.rt);renderer.clear();renderer.render(scene,camera);
 const b=PX.b,N=PX.lv>2?4:5;if(PX.lv<4){let s=PX.rt;for(let i=0;i<N;i++){PXD.uniforms.t.value=s.texture;PXD.uniforms.p.value.set(.5/(s.width/1),.5/(s.height/1)).multiplyScalar(i?1:2);PXD.uniforms.k.value=i?0:1;pxPass(PXD,b[i][0]);s=b[i][0]}
  for(let i=N-2;i>=0;i--){PXU.uniforms.t.value=s.texture;PXU.uniforms.s.value=b[i][0].texture;PXU.uniforms.p.value.set(1/s.width,1/s.height);pxPass(PXU,b[i][1]);s=b[i][1]}PXF.uniforms.b.value=s.texture;PX.bl.value=.75}else{PXF.uniforms.b.value=b[0][0].texture;PX.bl.value=0}
 PXF.uniforms.t.value=PX.rt.texture;pxPass(PXF,null)}
const pxW=new T.Vector3();

/* ---- what shiny things reflect: the room itself, taken once from the middle of it ---- */
let envRT=null;function envShot(x=0,y=1.8,z=2){const was=FK.live.map(h=>h.g.visible),F=[FAR.glow,...(FAR.fk||[]).map(f=>f.m)].filter(Boolean),fv=F.map(o=>o.visible);FK.live.forEach(h=>h.g.visible=false);F.forEach(o=>o.visible=false);const fi=fill.intensity,fg=scene.fog;fill.intensity=0;scene.fog=null;const old=scene.environment;scene.environment=null;const mk=MIR.k.value;MIR.k.value=0;
 try{scene.position.set(-x,-y,-z);scene.updateMatrixWorld(true);const P=new T.PMREMGenerator(renderer),r=P.fromScene(scene,.02,.05,90);P.dispose();if(envRT)envRT.dispose();envRT=r;scene.environment=r.texture}catch(e){scene.environment=old;console.warn('env',e)}
 scene.position.set(0,0,0);scene.updateMatrixWorld(true);fill.intensity=fi;scene.fog=fg;MIR.k.value=mk;FK.live.forEach((h,i)=>h.g.visible=was[i]);F.forEach((o,i)=>o.visible=fv[i])}

/* ---- beams that look like light in haze: soft at the edges, bright at the lamp, gone at the floor ---- */
function beamMat(m){m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vBn,vBv;varying float vBl;').replace('#include <project_vertex>','#include <project_vertex>\nvBn=normalMatrix*normal;vBv=-mvPosition.xyz;vBl=uv.y;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vBn,vBv;varying float vBl;').replace('#include <opaque_fragment>','{float f=abs(dot(normalize(vBn),normalize(vBv)));diffuseColor.a*=pow(f,2.2)*2.6*pow(clamp(vBl,0.,1.),1.6)+.0;}\n#include <opaque_fragment>')};m.customProgramCacheKey=()=>'beam';return m}
const spillTex=()=>gg('spill',()=>{const[c,x]=cnv(128,128),g=x.createRadialGradient(64,64,0,64,64,63);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.4,'rgba(255,255,255,.35)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);return new T.CanvasTexture(c)});
// the rim of light on people comes from whatever the stage is doing
function lookFrame(){const l=stageLights[1],o=stageLights[0],out=clamp((camP[2]-15.6)/1.5,0,1);if(l){const k=Math.min(1.4,l.intensity/110);fkRim.setRGB(lerp((l.color.r+o.color.r)*.5*k+.05,.16,out),lerp((l.color.g+o.color.g)*.5*k+.05,.12,out),lerp((l.color.b+o.color.b)*.5*k+.06,.07,out)).multiplyScalar(.55);if(PROD.lights)fkRim.setRGB(.10,.10,.11)}
 PX.ex.value=lerp(PX.ex.value,mode==='select'?1.5:1.4,.05)}
