}

/* ===== 5. Props: glasses, bottles, shaker, towel, smokes ===== */
const GL={highball:{r:.034,rb:.03,h:.15,gy:.07},pint:{r:.041,rb:.033,h:.16,gy:.075},rocks:{r:.044,rb:.04,h:.09,gy:.045},
 marg:{bowl:1,r:.066,rb:.012,h:.06,stem:.08,gy:.04},flute:{bowl:1,r:.026,rb:.019,h:.13,stem:.07,gy:.04}};
const glassMat=new T.MeshStandardMaterial({color:0xeaf3f8,transparent:true,opacity:.26,roughness:.04,metalness:0,envMapIntensity:2.2,depthWrite:false,side:T.DoubleSide});
const gcache={},gg=(k,fn)=>gcache[k]||(gcache[k]=fn());
function makeGlass(drinkId,fill=1,color,type){
 const d=drinkOf(drinkId),ty=type||d.glass,k=GL[ty],g=new T.Group(),col=color||d.c,base=k.bowl?k.stem+.006:0;
 if(k.bowl){mesh(gg('ft'+ty,()=>new T.CylinderGeometry(k.r*.55,k.r*.6,.006,16)),glassMat,0,.003,0,g);mesh(gg('st'+ty,()=>new T.CylinderGeometry(.005,.005,k.stem,8)),glassMat,0,.006+k.stem/2,0,g)}
 else mesh(gg('bt'+ty,()=>new T.CylinderGeometry(k.rb,k.rb,.01,16)),glassMat,0,.005,0,g);
 const shell=mesh(gg('sh'+ty,()=>new T.CylinderGeometry(k.r,k.rb,k.h,18,1,true)),glassMat,0,base+k.h/2,0,g);shell.renderOrder=3;
 const liq=mesh(gg('lq'+ty,()=>new T.CylinderGeometry(k.r*.9,k.rb*.88,1,18)),lam(col,{transparent:true,opacity:.88}),0,0,0,g);liq.renderOrder=2;
 const o={g,d,ty,k,kind:'glass',fill:0,liq,col,gy:k.gy,topY:base+k.h,grab:.042,wp:[0,0,0],holder:null};
 if(ty==='highball'||ty==='rocks')for(let i=0;i<2;i++){const c=mesh(G.ice,lam(0xffffff,{transparent:true,opacity:.5}),(i?-.008:.009),base+.025+i*.022,(i?.006:-.004),g);c.rotation.set(i,.5+i,.3)}
 if(d.garnish==='salt'&&!type)mesh(gg('salt'+ty,()=>new T.TorusGeometry(k.r,.0045,5,22)),lam(0xffffff),0,base+k.h,0,g).rotation.x=Math.PI/2;
 if(d.garnish==='straw'&&!type){const s=mesh(G.straw,lam(d.id==='cola'?0x1a1a1a:0xd42d3a),k.r*.35,base+k.h*.62,0,g);s.rotation.z=-.2}
 if(d.garnish==='foam'&&!type)o.foam=mesh(gg('fm'+ty,()=>new T.CylinderGeometry(k.r*.9,k.r*.9,.016,18)),lam(0xfff8e6),0,0,0,g);
 o.setFill=v=>{o.fill=clamp(v,0,1);const lh=Math.max(.001,k.h*.92*o.fill);liq.scale.y=lh;liq.position.y=base+.005+lh/2;liq.visible=o.fill>.01;if(o.foam){o.foam.visible=o.fill>.3;o.foam.position.y=base+.005+lh+.004}};
 o.addGarnish=()=>{if(o.lime)return;o.lime=mesh(G.lime,lam(0x7cc242),k.r*.9,base+k.h-.004,0,g);o.lime.rotation.set(0,0,Math.PI/2)};
 o.posWorld=()=>o.holder?propPoint(o.holder.h,o.holder.i,o):o.wp.slice();
 o.topWorld=()=>o.holder?propPoint(o.holder.h,o.holder.i,o,[0,o.topY,0]):[o.wp[0],o.wp[1]+o.topY,o.wp[2]];
 o.setFill(fill);return o;
}
function makeBottle(c){const g=new T.Group();mesh(G.bBody,lam(c,{roughness:.08,envMapIntensity:1.8,transparent:true,opacity:.86}),0,0,0,g);mesh(G.bNeck,lam(0xd4af37),0,.165,0,g);mesh(gg('lbl',()=>new T.CylinderGeometry(.0416,.0416,.085,20,1,true)),lam(0xefe6d2),0,-.045,0,g);mesh(gg('lbl2',()=>new T.CylinderGeometry(.0419,.0419,.012,20,1,true)),lam(0xd4af37),0,-.03,0,g);
 return{g,kind:'bottle',top:[0,.23,0],gy:.08,grab:.03,wp:[0,0,0],holder:null,posWorld(){return this.holder?propPoint(this.holder.h,this.holder.i,this):this.wp.slice()}}}
function makeShaker(){const g=new T.Group(),m=lam(0xc9ccd3,{emissive:0x1a1a1e});mesh(new T.CylinderGeometry(.043,.034,.17,14),m,0,.085,0,g);mesh(new T.CylinderGeometry(.03,.043,.05,14),m,0,.195,0,g);
 return{g,kind:'shaker',top:[0,.22,0],gy:.08,grab:.036,wp:[0,0,0],holder:null}}
function hold(h,i,o){const a=h.arms[i];unhold(o);a.grip.add(o.g);o.off=[-a.sd*(o.grab||.04),-(o.gy||.08),.012];o.g.position.set(...o.off);o.g.rotation.set(0,0,0);o.g.visible=true;
 o.holder={h,i};a.prop=o;if(i===1&&o.kind==='glass')h.held=o}
function unhold(o){const hd=o.holder;if(!hd)return;const a=hd.h.arms[hd.i];if(a.prop===o)a.prop=null;if(hd.h.held===o)hd.h.held=null;o.holder=null}
function setOn(o,p,yaw=0){unhold(o);scene.add(o.g);o.wp=p.slice();o.g.position.set(p[0],p[1],p[2]);o.g.rotation.set(0,yaw,0)}
function removeProp(o){unhold(o);if(o.g.parent)o.g.parent.remove(o.g)}
function giveGlass(h,drinkId,fill=1,color,type){if(h.held)removeProp(h.held);const gl=makeGlass(drinkId,fill,color,type);hold(h,1,gl);h.nextSip=gt+rnd(4,8);return gl}
function smokeKit(h){if(h.kit)return h.kit;const k=new T.Group();h.arms[0].grip.add(k);k.position.set(-.01,.03,.02);
 const cig=[mesh(G.cig,lam(0xf2efe6),0,0,0,k),mesh(G.tip,emberMat,0,.044,0,k)],cigar=[mesh(G.cigar,lam(0x5a3518),0,0,0,k),mesh(G.tip,emberMat,0,.067,0,k)];cigar[1].scale.setScalar(1.3);
 h.kit={k,cig,cigar,ember:cig[1]};k.visible=false;return h.kit}
function startSmoke(h,item,dur=45){const k=smokeKit(h),c=item==='cigar';k.k.visible=true;k.cig.forEach(m=>m.visible=!c);k.cigar.forEach(m=>m.visible=c);k.ember=c?k.cigar[1]:k.cig[1];
 h.smoking=true;h.smokeItem=item;h.smokeT=gt+dur;if(h===player)pushPresence()}
function stopSmoke(h){h.smoking=false;if(h.kit)h.kit.k.visible=false;if(h===player)pushPresence()}

/* The back bar: four shapes of bottle, labels, light behind them */
const _wh=[1,1,1];
function shelfGeo(r,h,sh,nk){const g=bottleGeo(r,h,sh,nk);g.translate(0,-.03,0);const p=g.attributes.position,c=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){const y=(p.getY(i)+.15)/h;c.set(y>.95?[.25,.2,.1]:_wh,i*3)}g.setAttribute('color',new T.BufferAttribute(c,3));return g}
const shelfMat=()=>gg('sfm',()=>new T.MeshStandardMaterial({color:0xffffff,emissive:0x0c0703,roughness:.07,envMapIntensity:2,vertexColors:true,transparent:true,opacity:.9}));
function barGlow(){const[c,x]=cnv(256,96);x.fillStyle='#120a04';x.fillRect(0,0,256,96);for(const y of[31,61,91]){const g=x.createLinearGradient(0,y-29,0,y);g.addColorStop(0,'rgba(120,62,18,.10)');g.addColorStop(.75,'rgba(214,132,48,.62)');g.addColorStop(1,'rgba(255,214,140,1)');x.fillStyle=g;x.fillRect(0,y-29,256,29)}return tex(c)}
function barBack(){const K=[[.044,.25,.66,.017],[.034,.33,.6,.012],[.05,.21,.7,.02],[.037,.29,.5,.014]],cols=[0x5a2c0c,0x9a5a1c,0xcfd8dc,0x1f4a2a,0x7a1424,0xe0b25a,0xb7d3dc,0x3a2412],rows=[1.35,1.95,2.55],put=K.map(()=>[]);let n=3;
 for(const y of rows)for(let z=-.86;z<6.85;z+=.118){n=n*16807%2147483647;const k=n%4;if(n%11===0)continue;put[k].push([11.86-(n%3)*.012,y+.025+.15*0+K[k][1]*.5,z+((n>>4)%7-3)*.004,cols[(n>>7)%8]])}
 const lab=[];K.forEach((q,k)=>{const L=put[k],m=new T.InstancedMesh(shelfGeo(...q),shelfMat(),L.length);L.forEach(([x,y,z,c],i)=>{const yy=y-q[1]*.5+.15;mtx.compose(new T.Vector3(x,yy,z),new T.Quaternion(),one);m.setMatrixAt(i,mtx);m.setColorAt(i,tc.setHex(c));lab.push([x,yy-.15+q[1]*.3,z,q[0]*1.02,q[1]*.26])});scene.add(m)});
 for(let i=0;i<48;i++)lab.push([11.72,[1.35,1.95,2.55][Math.floor(i/16)]+.105,-.6+(i%16)*.48,.0418,.08,i]);
 const lm=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,12,1,true),new T.MeshStandardMaterial({color:0xffffff,roughness:.7}),lab.length);lab.forEach(([x,y,z,r,h,sl],i)=>{lm.setMatrixAt(i,mtx.compose(new T.Vector3(x,y,z),new T.Quaternion(),new T.Vector3(r,h,r)));lm.setColorAt(i,tc.setHex([0xefe6d2,0x17130f,0xd9b36a,0xefe6d2,0x7a1424][(i*7)%5]));if(sl!==undefined)shelfLab[sl]=[i,mtx.clone()]});shelfLab.m=lm;scene.add(lm);
 for(const y of rows){const s=mesh(box(.02,.018,8),bas(0xd4af37),11.53,y+.0,3);s.userData.mir=1;s.layers.enable(1)}}
const shelfLab=[];
// the city past the parking lot: towers with their windows on, haze over the lights, stars above
function skyline(){const W=2048,H=512,[c,x]=cnv(W,H),g=x.createLinearGradient(0,0,0,H);for(const[a,b]of[[0,'#03040a'],[.45,'#080a18'],[.74,'#1b1626'],[.9,'#4a2c26'],[1,'#7a4526']])g.addColorStop(a,b);x.fillStyle=g;x.fillRect(0,0,W,H);
 let s=91;const r=()=>(s=s*16807%2147483647)/2147483647;for(let i=0;i<420;i++){x.fillStyle=`rgba(255,255,255,${.1+r()*.6})`;x.fillRect(r()*W,Math.pow(r(),1.5)*H*.6,1.4,1.4)}
 for(let l=0;l<3;l++){let u=-20;while(u<W){const w=26+r()*(l?44:60),d=Math.abs(mod(u/W+.02,1)-.5),tall=Math.exp(-d*d*26),h=(30+r()*60)*(l?.9:1.2)+tall*(120+r()*150)*(1-l*.24),y=H-h;x.fillStyle=['#141526','#0c0d18','#06070d'][l];x.fillRect(u,y,w,h);if(r()<.25&&h>120){x.fillRect(u+w*.3,y-14,w*.4,14);x.fillRect(u+w*.49,y-40,2,40);x.fillStyle='#ff4a3a';x.fillRect(u+w*.49-1,y-42,4,4)}
   const lit=.18+r()*.34,cw=5,ch=8;for(let a=u+4;a<u+w-5;a+=cw+3)for(let b=y+7;b<H-4;b+=ch+3)if(r()<lit){x.fillStyle=r()<.8?`rgba(255,${190+r()*45|0},${120+r()*60|0},${.35+r()*.6})`:`rgba(170,210,255,${.3+r()*.5})`;x.fillRect(a,b,cw,ch*.62)}u+=w+(l?r()*14:r()*4)}}
 const t=tex(c);t.wrapS=T.RepeatWrapping;t.repeat.x=2;const m=mesh(new T.CylinderGeometry(62,62,30,48,1,true),new T.MeshBasicMaterial({map:t,color:new T.Color(.85,.85,.85),side:T.BackSide,fog:false,depthWrite:false}),0,13.4,4);m.renderOrder=-5;m.userData.mir=1;m.layers.enable(1);
 mesh(new T.PlaneGeometry(130,130),surf('street',40,40,0x17171b,{bump:1}),0,-.03,4).rotation.x=-Math.PI/2;
 // parked cars and street lamps between here and there
 const body=lam(0x15161c,{roughness:.22,envMapIntensity:1.4}),glas=lam(0x050507,{roughness:.05,envMapIntensity:2}),tire=lam(0x060607);[[-16,29.6,0x4a0f16],[-10.6,29.8,0x1a1c24],[-5.2,29.5,0x7c7f86],[10.8,29.7,0x101a33],[16.4,29.6,0x15161c],[22,29.8,0xb9b4a8]].forEach(([cx,cz,col])=>car(cx,cz,lam(col,{roughness:.24,metalness:.35,envMapIntensity:1.5}),glas,tire));
 for(const px of[-19,-1.5,20]){mesh(new T.CylinderGeometry(.06,.09,6,8),lam(0x24242a),px,3,33);mesh(box(.5,.1,.24),bas(0xffd59a),px,6,32.8)}}
function car(x,z,p,gl,ti){const g=new T.Group();g.position.set(x,0,z);scene.add(g);const L=4.5,S=(pts,w)=>{const s=new T.Shape();pts.forEach(([a,b],i)=>i?s.lineTo(a,b):s.moveTo(a,b));const e=new T.ExtrudeGeometry(s,{depth:w,bevelEnabled:true,bevelSize:.07,bevelThickness:.09,bevelSegments:3,curveSegments:4});e.translate(0,0,-w/2);return e};
 mesh(gg('carB',()=>S([[-L/2,.36],[L/2,.36],[L/2,.66],[L/2-.18,.84],[1.05,.93],[-1.55,.95],[-L/2+.05,.88]],1.62)),p,0,0,0,g);mesh(gg('carT',()=>S([[1.0,.92],[.28,1.36],[-.92,1.38],[-1.62,.95]],1.36)),gl,0,0,0,g);mesh(gg('carR',()=>S([[.2,1.385],[-.86,1.40],[-.86,1.375],[.2,1.36]],1.3)),p,0,0,0,g);
 for(const a of[-1.38,1.36])for(const b of[-.82,.82]){mesh(gg('whl',()=>new T.CylinderGeometry(.33,.33,.22,20).rotateX(Math.PI/2)),ti,a,.33,b,g);mesh(gg('rim',()=>new T.CylinderGeometry(.2,.2,.235,12).rotateX(Math.PI/2)),lam(0xb9bcc4),a,.33,b,g)}
 for(const b of[-.6,.6]){mesh(gg('hl',()=>box(.05,.1,.3)),bas(0xf2ead8),L/2+.05,.68,b,g);mesh(gg('tl',()=>box(.05,.09,.34)),bas(0x8a0c10),-L/2-.05,.76,b,g)}}

/* ===== 6. Venue ===== */
const beams=[],lasers=[],stageLights=[],doors={},npcs=[],crowd=[];
let tiles,bulbs,patioBulbs,ledTex,ledX,shelf,shaker,towel,TAP;
function makeDoor(x,z,g,o,open,c,handle){const p=new T.Group();p.position.set(x,0,z);scene.add(p);mesh(g,lam(c),o[0],o[1],o[2],p);if(handle)mesh(handle[0],bas(0xbfa14a),handle[1],handle[2],handle[3],p);return{p,a:0,target:0,open}}
// a glass panel of the dance floor: lit from its edges, brighter in the middle, a dark seam
function tileTex(){const n=128,c=txMake(n,(x,y)=>{const u=x/n,v=y/n,e=Math.min(u,1-u,v,1-v),s=smooth(clamp((e-.012)*60,0,1)),d=Math.hypot(u-.5,v-.5),g=(.42+.5*Math.exp(-d*d*5)+.35*Math.exp(-e*26))*s,k=.9+.2*(((Math.floor(x/8)+Math.floor(y/8))%2)?.5:.4);const q=clamp(g*k*210,4,255);return[q,q,q]});return tex(c)}
function buildVenue(){
 const fl=mesh(new T.PlaneGeometry(24,32),surf('concrete',5,7,0x26232c,{mirror:.10,bump:.25,rough:.85}));fl.rotation.x=-Math.PI/2;
 const ce=mesh(new T.PlaneGeometry(24,32),surf('paint',6,8,0x0c0b10),0,8,0);ce.rotation.x=Math.PI/2;
 const wm=surf('brick',18,4.4,0x3a3344,{rough:.95,bump:2.2}),wb=surf('brick',14,4.4,0x37303f,{rough:.95,bump:2.2}),brick=surf('brick',6.4,4.4,0x6b4338,{bump:2.4}),brickT=surf('brick',1.25,3,0x6b4338,{bump:2.4}),bw=[wb,wb,wb,wb,brick,wb],bt=[wb,wb,wb,wb,brickT,wb];
 mesh(box(.3,8,32.6),wm,-12.15,4,0);mesh(box(.3,8,32.6),wm,12.15,4,0);mesh(box(24.6,8,.3),wb,0,4,-16.15);
 mesh(box(11.2,8,.3),bw,-6.7,4,16.15);mesh(box(11.2,8,.3),bw,6.7,4,16.15);mesh(box(2.2,5.5,.3),bt,0,5.25,16.15);
 mesh(box(.02,.04,30),bas(0x5e4c18),-11.98,1.1,0);
 // stage, LED wall, DJ booth, speakers, truss, beams, lasers
 {const dk=surf('deck',6,2,0x1d1c22,{rough:.9,bump:.5}),sf=surf('wood',5,.35,0x15131a,{rough:.8});mesh(box(14,1.1,4.5),[sf,sf,dk,sf,sf,sf],0,.55,-13.75)}mesh(box(14,.05,.05),bas(0xd4af37),0,1.1,-11.49);
 mesh(box(13.5,5.6,.12),lam(0x0a0a0c),0,4.1,-16);
 const[lc,lx]=cnv(1024,408);lx.scale(2,2);ledX=lx;ledTex=tex(lc);mesh(new T.PlaneGeometry(13,5.2),new T.MeshBasicMaterial({map:ledTex,color:new T.Color(1.3,1.3,1.3),fog:false}),0,4.1,-15.92);
 mesh(box(3.2,1.1,1),lam(0x0e0d12),0,1.65,-12.6);sign(neon(['MANIFEST'],'#d4af37',{w:512,h:96,core:['#fff3c4']}),2.8,.52,0,1.7,-12.09);
 for(const sx of[-.8,.8])mesh(new T.CylinderGeometry(.32,.32,.04,20),lam(0x2a2a30),sx,2.22,-12.6);mesh(box(.5,.08,.4),lam(0x1a1a20),0,2.24,-12.6);
 for(const sx of[-6.2,6.2]){mesh(box(1.3,2.8,1),lam(0x0c0c0f),sx,2.5,-12.4);for(const sy of[1.85,3.15])mesh(new T.CylinderGeometry(.38,.38,.05,22),lam(0x26262c),sx,sy,-11.88).rotation.x=Math.PI/2}
 const tm=lam(0x55555e);mesh(box(15.5,.24,.24),tm,0,7,-11.9);for(const sx of[-7.6,7.6])mesh(box(.24,5.9,.24),tm,sx,4.05,-11.9);mesh(box(13,.2,.2),tm,0,7.2,-6.4);
 const cone=new T.ConeGeometry(1.25,9,20,1,true);cone.translate(0,-4.5,0);const fix=box(.34,.3,.34);
 const mk=(x,y,z,bxr)=>{const g=new T.Group();g.position.set(x,y,z);scene.add(g);mesh(fix,lam(0x18181c),0,.1,0,g);const m=new T.MeshBasicMaterial({color:0xffcf4a,transparent:true,opacity:.1,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false});beamMat(m);mesh(cone,m,0,0,0,g);beams.push({g,m,bx:bxr,i:beams.length})};
 for(const x of[-6,-3.6,-1.2,1.2,3.6,6])mk(x,6.8,-11.9,-.55);for(const x of[-5,-1.7,1.7,5])mk(x,7,-6.4,0);
 const lg=box(.022,.022,30);lg.translate(0,0,15);
 for(const sx of[-6.2,6.2]){mesh(box(.3,.18,.3),lam(0x18181c),sx,3.99,-12.4);for(let i=0;i<5;i++){const m=new T.MeshBasicMaterial({color:0xffd23f,transparent:true,opacity:.7,blending:T.AdditiveBlending,depthWrite:false,fog:false});const l=mesh(lg,m,sx,4.05,-12.2);lasers.push({l,m,i,s:Math.sign(sx)})}}
 tiles=new T.InstancedMesh(new T.PlaneGeometry(1.56,1.2),new T.MeshBasicMaterial({color:new T.Color(1.5,1.5,1.5),map:tileTex()}),48);
 const q=new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,0,0));
 for(let i=0;i<48;i++){mtx.compose(new T.Vector3(-5.6+(i%8)*1.6,.012,-10.4+Math.floor(i/8)*1.25),q,one);tiles.setMatrixAt(i,mtx);tiles.setColorAt(i,tc.setHex(0x111111))}
 scene.add(tiles);
 // bar: counter, back shelf, tap tower, shaker, garnish tray, towel
 {const bf=surf('wood',4,1,0x3a2a22,{rough:.7,bump:1.2}),bp=surf('wood',.6,4,0x6b4428,{rough:.42,env:1.1,bump:.4});bf.map.rotation=bf.bumpMap.rotation=Math.PI/2;mesh(box(.9,1.08,8.2),bf,8.55,.54,3);bp.map.rotation=bp.bumpMap.rotation=Math.PI/2;mesh(box(1.15,.08,8.4),bp,8.5,1.12,3)}mesh(box(.03,.05,8.2),bas(0xd4af37),8.09,.98,3);
 for(const y of[1.35,1.95,2.55])mesh(box(.45,.05,8),lam(0x2b2b31),11.75,y,3);
 mesh(new T.PlaneGeometry(8,1.95),new T.MeshBasicMaterial({map:barGlow()}),11.98,1.97,3).rotation.y=-Math.PI/2;
 const bcs=[0x7a4a12,0x2f6b3a,0xcfd8dc,0x9b1b30,0xd4af37,0x5a3a8a];
 shelf=new T.InstancedMesh(shelfGeo(.041,.3,.62,.0145),shelfMat(),48);let si=0;
 for(const y of[1.35,1.95,2.55])for(let i=0;i<16;i++){mtx.compose(new T.Vector3(11.72,y+.18,-.6+i*.48),new T.Quaternion(),one);shelf.setMatrixAt(si,mtx);shelf.setColorAt(si++,tc.setHex(bcs[(i*7+Math.round(y*10))%6]))}scene.add(shelf);barBack();
 sign(neon(['BAR'],'#ffb300',{w:256,h:128}),2.2,1.1,11.97,3.7,3,-Math.PI/2);
 for(const z of[-.5,.8,5.2,6.4]){mesh(new T.CylinderGeometry(.2,.2,.07,14),lam(0x6b4a2b),7.6,.78,z);mesh(new T.CylinderGeometry(.03,.04,.76,8),lam(0x777780),7.6,.39,z)}
 const chrome=lam(0xc9ccd3,{emissive:0x1a1a1e}),tz=BAR.tapZ;
 mesh(box(.16,.03,.22),lam(0x2a2a30),8.95,1.175,tz);mesh(new T.CylinderGeometry(.026,.03,.34,10),chrome,8.92,1.36,tz);mesh(box(.08,.05,.08),chrome,8.95,1.52,tz);
 mesh(new T.CylinderGeometry(.008,.01,.05,8),chrome,8.99,1.47,tz);
 const hp=new T.Group();hp.position.set(8.93,1.55,tz);scene.add(hp);mesh(box(.022,.13,.022),bas(0xd4af37),0,.065,0,hp);
 TAP={spout:[8.99,1.44,tz],handleTop:[8.93,1.66,tz],handle:hp};
 mesh(box(.3,.02,.18),lam(0x2b2b31),9.0,1.17,3.78);for(let i=0;i<5;i++)mesh(G.lime,lam(0x7cc242),8.92+i*.035,1.19,3.78).rotation.set(0,0,Math.PI/2);
 shaker=makeShaker();setOn(shaker,SHAKER_HOME);
 towel={g:new T.Group(),kind:'towel',gy:.01,grab:.001,wp:[0,0,0],holder:null};mesh(box(.13,.012,.09),lam(0xf2f2f2),0,0,0,towel.g);
 // restrooms and exit
 for(const z of[2,4.6])mesh(new T.PlaneGeometry(1.1,2.25),bas(0x030304),-11.99,1.125,z).rotation.y=Math.PI/2;
 const rh=[box(.04,.04,.14),.04,1.05,.95];
 doors.r=[makeDoor(-11.94,1.45,box(.05,2.25,1.1),[0,1.125,.55],1.45,0x2b3240,rh),makeDoor(-11.94,4.05,box(.05,2.25,1.1),[0,1.125,.55],1.45,0x2b3240,rh)];doors.r[0].cz=2;doors.r[1].cz=4.6;
 sign(neon(['RESTROOMS'],'#43d9ff',{w:512,h:110}),2.8,.6,-11.97,3,3.3,Math.PI/2);
 sign(neon(['MANIFEST','LIVE'],'#d4af37',{w:512,h:300,core:['#ffffff','#fff1c1']}),4.4,2.6,-11.97,4.6,-6.5,Math.PI/2);
 doors.exit=makeDoor(-1.1,16,box(2.2,2.45,.06),[1.1,1.225,0],-1.45,0x23262e,[box(1.4,.05,.05),1.1,1.05,-.05]);
 sign(neon(['EXIT'],'#ff2a2a',{w:256,h:110}),1,.43,0,2.85,15.97,Math.PI);
 // VIP bottle section: platform, rope, couch, high-top bottle table
 mesh(box(3.8,.35,6.4),surf('wood',2,3,0x2a1f1c,{rough:.55,env:.8}),9.9,.175,-7.2);
 for(const[w,d,x,z]of[[3.8,.04,9.9,-4.02],[.04,6.4,8.02,-7.2]])mesh(box(w,.04,d),bas(0xd4af37),x,.36,z);
 mesh(box(1.4,.17,.45),lam(0x1a171f),9.9,.085,-3.78);
 const sil=lam(0xb9bcc4),rope=lam(0x8b0f1f);
 for(let i=0;i<5;i++){const z=-10.1+i*1.4;mesh(new T.CylinderGeometry(.035,.05,.95,10),sil,8.1,.35+.47,z);if(i<4){const r=mesh(new T.CylinderGeometry(.022,.022,1.4,8),rope,8.1,.35+.8,z+.7);r.rotation.x=Math.PI/2}}
 for(let i=0;i<5;i++){const lt=lam(0x3a1018,{roughness:.34,envMapIntensity:1}),z=-9.7+i*1.2;mesh(gg('cus',()=>new T.CapsuleGeometry(.17,.84,6,14).rotateX(Math.PI/2)),lt,11.4,.35+.36,z).scale.set(1.7,.62,1);mesh(gg('cus',()=>0),lt,11.74,.35+.78,z).scale.set(.72,1.7,1)}mesh(box(.62,.28,6.05),lam(0x141014),11.45,.35+.14,-7.3);mesh(box(.12,1.05,6.05),lam(0x141014),11.86,.35+.52,-7.3);mesh(box(.04,.04,6),bas(0xd4af37),11.15,.35+.46,-7.3);
 mesh(box(.9,.7,2.2),lam(0x08080a),10.5,.35+.35,-7.3);mesh(box(.92,.02,2.22),bas(0x3a2e0c),10.5,VIPT.top-.01,-7.3);
 mesh(new T.CylinderGeometry(.16,.12,.24,16),lam(0xc9ccd3,{emissive:0x202024}),10.5,VIPT.top+.12,-7.9);
 for(const[dx,dz,c]of[[-.05,-.03,0x1c3a22],[.06,.04,0xe8f1ff]]){const b=makeBottle(c).g;b.position.set(10.5+dx,VIPT.top+.2,-7.9+dz);b.rotation.z=dx*2;scene.add(b)}
 sign(neon(['RESERVED','MANIFEST'],'#d4af37',{w:256,h:110,fs:[46,28]}),.36,.16,10.04,VIPT.top+.09,-7.0,-Math.PI/2);
 sign(neon(['TABLES','BOTTLE SERVICE'],'#d4af37',{w:512,h:260,fs:[112,46],core:['#fff6d6','#c9ccd3']}),2.6,1.3,11.97,3.6,-7.2,-Math.PI/2);
 // trash cans
 for(const tr of TRASH){mesh(new T.CylinderGeometry(.24,.21,.72,16),lam(0x2b2d33),tr.x,.36,tr.z);mesh(new T.TorusGeometry(.235,.025,6,20),lam(0x45474f),tr.x,.72,tr.z).rotation.x=Math.PI/2;mesh(new T.CircleGeometry(.215,16),bas(0x050506),tr.x,.715,tr.z).rotation.x=-Math.PI/2;mesh(box(.2,.05,.01),bas(0x5e4c18),tr.x,.5,tr.z+.24)}
 // outside
 mesh(new T.PlaneGeometry(30,8.4),surf('concrete',8,2.4,0x4a484f,{mirror:.05,bump:.6}),0,.004,20.1).rotation.x=-Math.PI/2;mesh(new T.PlaneGeometry(40,20),surf('street',12,6,0x202026,{mirror:.09,bump:1.4}),0,0,34.3).rotation.x=-Math.PI/2;
 mesh(box(30,.14,.3),lam(0x3a393f),0,.07,24.3);for(let i=-6;i<=6;i++)mesh(box(1.2,.01,.12),bas(0x6b5a1a),i*3,.012,31);
 mesh(box(6.4,1.5,.5),lam(0x141217),0,3.35,16.62);
 sign(neon(['MANIFEST LIVE','TONIGHT   LIVE DJ SET'],'#d4af37',{w:1024,h:240,fs:[96,52],core:['#fff6d6','#c9ccd3']}),6.1,1.3,0,3.35,16.88);
 bulbs=new T.InstancedMesh(new T.SphereGeometry(.05,8,6),new T.MeshBasicMaterial({color:new T.Color(4,3.6,2.8),fog:false}),44);
 for(let i=0;i<44;i++){mtx.compose(new T.Vector3(-3.1+(i%22)*(6.2/21),i<22?4.03:2.67,16.9),new T.Quaternion(),one);bulbs.setMatrixAt(i,mtx);bulbs.setColorAt(i,tc.setHex(0xffd36a))}scene.add(bulbs);
 mesh(new T.CylinderGeometry(.07,.09,4.6,10),lam(0x2a2a30),4.3,2.3,22.8);mesh(box(.9,.08,.08),lam(0x2a2a30),3.9,4.55,22.8);mesh(box(.4,.12,.25),bas(0xffd59a),3.55,4.48,22.8);
 for(const x of[3.4,2.2])mesh(new T.CylinderGeometry(.04,.06,1,10),sil,x,.5,17.5);mesh(new T.CylinderGeometry(.025,.025,1.2,8),rope,2.8,.86,17.5).rotation.z=Math.PI/2;
 // smoking patio
 const wood=surf('wood',1,1,0x6e4c33);
 for(const[x,z]of[[-11.2,17],[-11.2,20.5],[-11.2,24],[-7.1,24],[-3,24],[-3,21.6],[-3,19.3]])mesh(box(.12,1.1,.12),wood,x,.55,z);
 for(const[w,d,x,z]of[[.06,7,-11.2,20.5],[8.2,.06,-7.1,24],[.06,4.7,-3,21.65]])for(const y of[.5,1])mesh(box(w,.07,d),wood,x,y,z);
 for(const[x,z]of[[-8,21.3],[-4.9,23.1]]){mesh(new T.CylinderGeometry(.42,.42,.05,18),lam(0x2b2b31),x,1.05,z);mesh(new T.CylinderGeometry(.05,.05,1.05,8),lam(0x55555e),x,.52,z);mesh(new T.CylinderGeometry(.06,.05,.03,10),lam(0x777780),x,1.09,z)}
 mesh(new T.CylinderGeometry(.14,.12,.9,12),lam(0x55555e),-3.6,.45,18.1);mesh(box(4,.45,.5),wood,-7.2,.225,16.75);
 patioBulbs=new T.InstancedMesh(new T.SphereGeometry(.045,8,6),new T.MeshBasicMaterial({color:new T.Color(5,3.6,1.9),fog:false}),39);
 let bi=0;for(const x of[-10.2,-7.1,-4])for(let k=0;k<13;k++){const u=k/12,z=16.5+u*7.4,y=3.3-.6*u-Math.sin(u*Math.PI)*.55;mtx.compose(new T.Vector3(x,y,z),new T.Quaternion(),one);patioBulbs.setMatrixAt(bi++,mtx)}scene.add(patioBulbs);
 sign(neon(['SMOKING PATIO'],'#ff8a3d',{w:512,h:110}),3.2,.7,-7.1,3.6,16.33);
 skyline();
 // lights
 scene.add(new T.HemisphereLight(0x8c8cff,0x221418,1.35));
 for(const p of[[-5,6.2,-9],[0,6.6,-8],[5,6.2,-9]]){const l=new T.PointLight(0xffcf4a,80,30);l.position.set(...p);scene.add(l);stageLights.push(l)}
 const pl=(c,i,d,x,y,z)=>{const l=new T.PointLight(c,i,d);l.position.set(x,y,z);scene.add(l)};
 pl(0xffc896,20,10,9.6,3,3);pl(0xffc27a,50,20,3.6,4.3,22.6);pl(0xffb066,70,14,-7.1,3.3,20.6);pl(0xffc44a,14,8,10.3,3.2,-7.2);pl(0xffb347,34,9,0,2.9,18.1);
}
const fill=new T.DirectionalLight(0xfff0e0,1.25);scene.add(fill,fill.target);
const BAR={x:9.38,shelfX:11.22,gx:8.95,cx:8.1,top:1.16,zw:2.95,tapZ:2.2};
const SHAKER_HOME=[9.0,1.16,3.45],VIPT={x:10.5,z:-7.3,top:1.05};

/* ===== 7. Cast ===== */
let player,date,dj,barT,bouncer,server;
function swapModel(old,o){const h=makeHuman(o);scene.add(h.g);if(old){scene.remove(old.g);fkGone(old);Object.assign(h.pos,old.pos);h.yaw=h.yawT=old.yaw;h.state=old.state==='walk'?'idle':old.state;h.g.visible=old.g.visible;h.rootY=old.rootY;h.g.position.set(old.pos.x,old.rootY,old.pos.z);
 if(old.held){const gl=old.held;hold(h,1,gl)}if(old.smoking)startSmoke(h,old.smokeItem,old.smokeT-gt)}return h}
// a new look goes on the same person: they keep standing there in the old one until it's ready
function rebuildDate(){const o=dateLook();if(date&&!FK.bad){date.sc=o.gender==='f'?.95:1;date.g.scale.setScalar(date.sc);folkAgain(date,o);selMsg()}else date=swapModel(date,o)}
function rebuildPlayer(){const o=youLook();if(player&&!FK.bad){player.sc=o.gender==='f'?.95:1;player.g.scale.setScalar(player.sc);folkAgain(player,o);selMsg()}else player=swapModel(player,o)}
function people(){
 rebuildPlayer();rebuildDate();
 const add=(o,p,y,st)=>{const h=makeHuman(o);scene.add(h.g);place(h,p,y);h.state=st;return h};
 dj=makeHuman({gender:'m',skin:'#7a4a2c',hair:'buzz',hairColor:'#151112',outfit:'tee',outfitColor:'#c9ccd3',acc:'phones',id:'gdj'});dj.baseY=1.1;scene.add(dj.g);place(dj,[0,-13.45],0);dj.state='dj';
 barT=add({gender:'f',skin:'#e8b896',hair:'pony',hairColor:'#4a2c1a',outfit:'western',outfitColor:'#111114',acc:'none',id:'barw'},[BAR.x,BAR.zw],-Math.PI/2,'bartend');hold(barT,0,towel);
 bouncer=add({gender:'m',skin:'#4e2f1c',hair:'buzz',hairColor:'#151112',outfit:'tee',outfitColor:'#111114',acc:'shades',scale:1.12,id:'door'},[2.05,17.15],0,'cross');bouncer.post=[2.05,17.15];
 server=add({gender:'f',skin:'#a26a42',hair:'bun',hairColor:'#151112',outfit:'dress',outfitColor:'#111114',acc:'none',id:'gserv'},[8.3,-1.4],0,'idle');server.g.visible=false;
 NPCS.forEach((n,i)=>{const h=add(n.look,n.pos,0,'idle');h.nick=n.nick;h.smokes=n.smokes;h.lines=n.lines;h.i=i;faceTo(h,-7.6,21.1);h.yaw=h.yawT;npcs.push(h)});
 const CC=['#111114','#c9ccd3','#d4af37','#c4222f','#2346c9','#ff5fa2','#f2f2f2','#1f8a5b','#5a3a8a'];
 let tries=0;while(crowd.length<22&&tries++<900){const x=-6.6+sr()*13.2,z=-11+sr()*7.6;
  if(Math.hypot(x-.9,z+5.6)<1.3||Math.hypot(x-2,z+5.6)<1.3||(x>-.4&&x<3.4&&z>-6.4)||crowd.some(c=>Math.hypot(c.pos.x-x,c.pos.z-z)<.78))continue;
  const gen=sr()<.5?'f':'m';const h=add({gender:gen,skin:SKIN[Math.floor(sr()*6)],hair:HAIR[Math.floor(sr()*7)][0],hairColor:HAIRC[Math.floor(sr()*6)],outfit:gen==='f'?(sr()<.5?'dress':'festival'):(sr()<.3?'western':'tee'),outfitColor:CC[Math.floor(sr()*CC.length)],acc:'none',simple:true,...crowdWho(gen,crowd.length)},[x,z],Math.atan2(-x,-14-z),'crowd');
  h.k=.6+sr()*.8;h.hands=sr()<.45;h.pump=sr()<.5;h.t0=sr()*6;h.base='crowd';h.yaw0=h.yaw;crowd.push(h)}
 for(const[x,z]of[[7.6,-.3],[7.65,5.9],[7.55,6.9],[7.6,.95],[7.6,4.85]]){const h=add({gender:sr()<.5?'m':'f',skin:SKIN[Math.floor(sr()*6)],hair:'short',hairColor:'#151112',outfit:'tee',outfitColor:CC[Math.floor(sr()*CC.length)],acc:'none',...crowdWho(null,crowd.length)},[x,z],Math.PI/2,'idle');
  giveGlass(h,'lager',rnd(.3,.9));h.base='idle';h.yaw0=h.yaw;crowd.push(h)}
 for(const[x,z]of[[-10.6,21],[-3.6,22.6]]){const h=add({gender:sr()<.5?'m':'f',skin:SKIN[Math.floor(sr()*6)],hair:HAIR[Math.floor(sr()*7)][0],hairColor:HAIRC[Math.floor(sr()*6)],outfit:'tee',outfitColor:CC[Math.floor(sr()*CC.length)],acc:'none',...crowdWho(null,crowd.length)},[x,z],0,'idle');
  faceTo(h,-7,21);h.yaw=h.yawT;giveGlass(h,pick(['lager','cola','ranch']),rnd(.4,.9));h.base='idle';h.yaw0=h.yaw;crowd.push(h)}
}

/* ===== 8. Audio ===== */
let actx=null,audioOK=false,master,musicBus,sfxBus,lp,nbuf,muted=false,area='';
const BPM=124,SPB=60/BPM,STEP=SPB/4,BAR_LEN=SPB*4;
const seq={next:0,step:0,bar:16,g:0,jump:null,on:false},timeline=[];
const baseNow=()=>audioOK?actx.currentTime:performance.now()/1000;
const clk=()=>{if(!audioOK)return performance.now()/1000;const l=(actx.outputLatency||0)+(actx.baseLatency||0);return actx.currentTime-(l>0&&l<.4?l:.02)};
function seqStart(bar){seq.bar=bar;seq.step=0;seq.next=baseNow()+.06;seq.on=true;timeline.length=0}
function seqTick(){if(!seq.on)return;const now=baseNow();if(seq.next<now-1){seq.next=now+.05;seq.step=0}let n=0;
 while(seq.next<now+.16&&n++<64){if(seq.step===0){if(seq.jump!==null){seq.bar=seq.jump;seq.jump=null}timeline.push({t:seq.next,bar:seq.bar,g:seq.g});if(timeline.length>10)timeline.shift()}
  if(audioOK)try{playStep(seq.bar,seq.step,seq.next)}catch(e){}
  seq.next+=STEP;if(++seq.step===16){seq.step=0;seq.bar++;seq.g++}}}
const section=bar=>{const b=mod(bar,32);return b<16?'drop':b<24?'groove':b<28?'break':'build'};
function musicState(){const c=clk();let e=null;for(let i=timeline.length-1;i>=0;i--)if(timeline[i].t<=c){e=timeline[i];break}
 if(!e){const gb=c/SPB;return{sec:'groove',energy:.5,phase:gb%1,gbeat:gb,barInSec:0,bar:16,b32:16,beatInBar:0}}
 const bb=(c-e.t)/SPB,b32=mod(e.bar,32),sec=section(e.bar);
 const energy=sec==='drop'?1:sec==='groove'?.62:sec==='break'?.22:.3+.6*((b32-28)*4+bb)/16;
 const barInSec=sec==='drop'?b32:sec==='groove'?b32-16:sec==='break'?b32-24:b32-28;
 return{sec,energy,phase:bb-Math.floor(bb),gbeat:e.g*4+bb,bar:e.bar,b32,barInSec,beatInBar:bb}}
function jumpToDrop(){const nb=seq.step===0?seq.next:seq.next+(16-seq.step)*STEP;seq.jump=29;return nb+3*BAR_LEN-baseNow()}
function initAudio(){
 if(actx){if(actx.state!=='running')actx.resume().then(()=>{if(!audioOK&&actx.state==='running'){audioOK=true;seqStart(seq.bar);area='';audioTo(wantArea())}}).catch(()=>{});return}
 try{try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}
  actx=new(window.AudioContext||window.webkitAudioContext)();
  const comp=actx.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=4;
  master=actx.createGain();master.gain.value=muted?0:.85;master.connect(comp);comp.connect(actx.destination);
  lp=actx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=650;lp.connect(master);
  musicBus=actx.createGain();musicBus.gain.value=.9;musicBus.connect(lp);sfxBus=actx.createGain();sfxBus.gain.value=.9;sfxBus.connect(master);
  nbuf=actx.createBuffer(1,actx.sampleRate*2,actx.sampleRate);const d=nbuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const mur=actx.createBufferSource();mur.buffer=nbuf;mur.loop=true;const mf=actx.createBiquadFilter();mf.type='lowpass';mf.frequency.value=420;const mg=actx.createGain();mg.gain.value=.05;mur.connect(mf).connect(mg).connect(musicBus);mur.start();
  actx.resume().catch(()=>{});audioOK=true;seqStart(seq.bar);area='';audioTo(wantArea());
  setTimeout(()=>{if(actx.state!=='running'){audioOK=false;seqStart(seq.bar)}},1200);silentUnlock();
 }catch(e){audioOK=false}}
function silentUnlock(){try{const n=800,b=new ArrayBuffer(44+n*2),v=new DataView(b),w=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};
 w(0,'RIFF');v.setUint32(4,36+n*2,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,8000,true);v.setUint32(28,16000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*2,true);
 const a=new Audio(URL.createObjectURL(new Blob([b],{type:'audio/wav'})));a.loop=true;a.volume=.01;a.play().catch(()=>{})}catch(e){}}
function wantArea(){return mode==='select'||where==='patio'||where==='outside'?'outside':where==='rest'?'rest':'inside'}
function audioTo(a){if(!audioOK||a===area)return;area=a;const t=actx.currentTime,f={outside:650,inside:20000,rest:2400,duck:1300}[a]||20000;lp.frequency.cancelScheduledValues(t);lp.frequency.setTargetAtTime(f,t,.25);musicBus.gain.cancelScheduledValues(t);musicBus.gain.setTargetAtTime(a==='duck'?.45:.9,t,.3)}
function nz(t,dur,o={}){const s=actx.createBufferSource();s.buffer=nbuf;s.loop=true;const fl=actx.createBiquadFilter();fl.type=o.type||'highpass';fl.frequency.value=o.f||7000;fl.Q.value=o.q||.7;const g=actx.createGain();g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(o.v||.2,t+(o.a||.002));g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(fl).connect(g).connect(o.bus||musicBus);s.start(t,Math.random()*1.5);s.stop(t+dur+.05);return{fl,g}}
function tone(t,f,d,v,type='sine',f2,bus){const o=actx.createOscillator(),g=actx.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(bus||sfxBus);o.start(t);o.stop(t+d+.05)}
function kick(t,v=1){tone(t,150,.38,.95*v,'sine',42,musicBus)}
function bass(t,f,dur){for(const[type,v,c]of[['sawtooth',.26,1],['sine',.22,0]]){const o=actx.createOscillator();o.type=type;o.frequency.value=f;const fl=actx.createBiquadFilter();fl.type='lowpass';fl.frequency.setValueAtTime(c?900:400,t);if(c)fl.frequency.exponentialRampToValueAtTime(160,t+dur);fl.Q.value=c?6:.7;const g=actx.createGain();g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(fl).connect(g).connect(musicBus);o.start(t);o.stop(t+dur+.05)}}
function chord(t,notes,dur,peak,att,cut){const g=actx.createGain(),fl=actx.createBiquadFilter();fl.type='lowpass';fl.frequency.setValueAtTime(cut,t);if(dur<1)fl.frequency.exponentialRampToValueAtTime(600,t+dur);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+att);g.gain.exponentialRampToValueAtTime(.0001,t+dur);fl.connect(g).connect(musicBus);for(const n of notes)for(const d of[-7,7]){const o=actx.createOscillator();o.type='sawtooth';o.frequency.value=n;o.detune.value=d;o.connect(fl);o.start(t);o.stop(t+dur+.05)}}
const CH=[{b:55,n:[220,261.63,329.63]},{b:43.65,n:[174.61,220,261.63]},{b:65.41,n:[261.63,329.63,392]},{b:49,n:[196,246.94,293.66]}];
function playStep(bar,s,t){const b=mod(bar,32),sec=section(bar),ch=CH[mod(bar,4)];
 if((sec==='drop'||sec==='groove')&&s%4===0)kick(t);
 if(sec==='build'&&b<31&&s%4===0)kick(t,.8);
 if(sec==='drop'&&(s===4||s===12))for(let k=0;k<3;k++)nz(t+k*.012,.09+(k===2?.08:0),{type:'bandpass',f:1600,q:.9,v:.32});
 if(sec==='groove'&&b>=20&&(s===4||s===12))nz(t,.12,{type:'bandpass',f:1700,q:.9,v:.2});
 if(sec==='build'){const k=b-28,dv=k<1?4:k<2?2:1;if(s%dv===0)nz(t,.09,{type:'bandpass',f:2400,q:.6,v:.12+.08*k})}
 if(sec!=='break'){if(s%4===2)nz(t,sec==='drop'?.2:.05,{f:8000,v:sec==='drop'?.11:.08});if(sec==='drop'&&s%2===1)nz(t,.04,{f:9000,v:.05})}
 if((sec==='drop'||sec==='groove')&&(s%4===2||(sec==='drop'&&s===15)))bass(t,ch.b,STEP*1.6);
 if(sec==='drop'&&(s===3||s===6||s===10||s===14))chord(t,ch.n,.28,.08,.005,3200);
 if((sec==='break'||sec==='build')&&s===0)chord(t,ch.n,BAR_LEN,.05,.4,1100);
 if(sec==='build'&&b===28&&s===0){const r=nz(t,BAR_LEN*4,{type:'bandpass',f:300,q:1.2,v:.15,a:BAR_LEN*3.6});r.fl.frequency.setValueAtTime(300,t);r.fl.frequency.exponentialRampToValueAtTime(7000,t+BAR_LEN*4)}
 if(sec==='drop'&&b===0&&s===0){nz(t,1.6,{f:5000,v:.15});nz(t,3.2,{type:'bandpass',f:1100,q:.4,v:.2,a:.25,bus:sfxBus});nz(t+.1,2.6,{type:'bandpass',f:2600,q:.5,v:.08,a:.3,bus:sfxBus})}}
function sfx(n){if(!audioOK)return;const t=actx.currentTime+.01,S={bus:sfxBus};
 switch(n){
  case 'click':tone(t,880,.06,.05);break;
  case 'clink':tone(t,2637,.35,.07);tone(t+.02,3520,.3,.05);break;
  case 'door':tone(t,70,.25,.25,'sine',40);nz(t,.22,{type:'lowpass',f:500,v:.14,...S});break;
  case 'flush':{const x=nz(t,1.6,{type:'lowpass',f:2600,v:.2,a:.15,...S});x.fl.frequency.exponentialRampToValueAtTime(260,t+1.6);break}
  case 'scratch':{const a=nz(t,.2,{type:'bandpass',f:2600,q:2,v:.4,...S});a.fl.frequency.exponentialRampToValueAtTime(380,t+.2);const b=nz(t+.2,.16,{type:'bandpass',f:420,q:2,v:.35,...S});b.fl.frequency.exponentialRampToValueAtTime(2800,t+.36);musicBus.gain.cancelScheduledValues(t);musicBus.gain.setValueAtTime(.0001,t+.05);musicBus.gain.setTargetAtTime(.45,t+.9,.3);break}
  case 'lighter':nz(t,.06,{type:'bandpass',f:3000,q:3,v:.25,...S});nz(t+.08,.5,{type:'lowpass',f:900,v:.08,a:.05,...S});break;
  case 'cheer':nz(t,2.4,{type:'bandpass',f:1200,q:.4,v:.18,a:.2,...S});break;
  case 'pour':nz(t,.9,{type:'bandpass',f:900,q:1.4,v:.07,a:.06,...S});nz(t,.9,{type:'bandpass',f:2400,q:2,v:.03,a:.06,...S});break;
  case 'shake':for(let k=0;k<18;k++)nz(t+k*.08,.05,{type:'bandpass',f:3400,q:1.6,v:.13,...S});break;
  case 'slide':nz(t,.38,{type:'lowpass',f:1400,v:.07,a:.03,...S});break;
  case 'tap':tone(t,1500,.05,.04,'triangle');break;
  case 'thunk':tone(t,120,.15,.18,'sine',60);nz(t,.12,{type:'lowpass',f:700,v:.1,...S});break;
  case 'splash':nz(t,.4,{type:'bandpass',f:2200,q:.6,v:.24,...S});nz(t+.05,.5,{type:'lowpass',f:900,v:.1,...S});break;
  case 'bonk':tone(t,520,.12,.12,'triangle',260);break;
  case 'boo':nz(t,1.8,{type:'lowpass',f:480,v:.14,a:.2,...S});tone(t,150,1.3,.03,'sawtooth',110);break;
  case 'perfect':tone(t,1318,.12,.07);break;case 'good':tone(t,988,.1,.06);break;case 'miss':tone(t,196,.12,.05,'square');break;
  case 'co2':nz(t,1.05,{type:'highpass',f:2400,v:.2,a:.015,...S});nz(t,1,{type:'bandpass',f:800,q:.5,v:.07,a:.03,...S});break;
  case 'whoomp':nz(t,.75,{type:'lowpass',f:480,v:.32,a:.02,...S});tone(t,72,.5,.32,'sine',36);break;
  case 'fizz':nz(t,2.6,{type:'highpass',f:6500,v:.05,a:.25,...S});break;
  case 'crackle':tone(t,95,.35,.2,'sine',48);for(let k=0;k<16;k++)nz(t+.35+Math.random()*1.3,.025,{type:'highpass',f:4500,v:.13,...S});break;
  case 'pop':tone(t,190,.14,.3,'sine',60);nz(t,.2,{type:'bandpass',f:1300,q:.7,v:.26,...S});break;
  case 'thump':tone(t,62,.32,.26,'sine',38);break;
  case 'catch':tone(t,1318,.1,.07);tone(t+.06,1760,.14,.06);break;
  case 'drop':tone(t,330,.22,.07,'triangle',150);break;
  case 'clap':nz(t,.07,{type:'bandpass',f:1500,q:.8,v:.32,...S});nz(t+.012,.06,{type:'bandpass',f:1100,q:.8,v:.22,...S});break;
  case 'yay':[523,659,784,1046].forEach((f,i)=>tone(t+i*.09,f,.25,.07,'triangle'));break}}

/* ===== 9. Show visuals ===== */
const PAL=[[0xffcf4a,0xffffff],[0xff2e88,0xffcf4a],[0x29d3ff,0xc9ccd3],[0xff3b3b,0xffcf4a],[0x8b5cff,0x29d3ff]];
let ledMsg=null;
function heartPath(x,cx,cy,s){x.beginPath();x.moveTo(cx,cy+s*.3);x.bezierCurveTo(cx,cy,cx-s*.5,cy,cx-s*.5,cy+s*.3);x.bezierCurveTo(cx-s*.5,cy+s*.6,cx,cy+s*.8,cx,cy+s);x.bezierCurveTo(cx,cy+s*.8,cx+s*.5,cy+s*.6,cx+s*.5,cy+s*.3);x.bezierCurveTo(cx+s*.5,cy,cx,cy,cx,cy+s*.3);x.fill()}
function drawLED(ms,t){const x=ledX,W=512,H=204,p=ms.phase,pu=Math.pow(1-p,2),b=ms.b32,sec=ms.sec,MW=W-30;
 x.globalAlpha=1;x.fillStyle='#000';x.fillRect(0,0,W,H);x.textAlign='center';x.textBaseline='middle';
 const gold=x.createLinearGradient(0,0,0,H);gold.addColorStop(0,'#fff3c4');gold.addColorStop(.5,'#d4af37');gold.addColorStop(1,'#6e5216');
 if(ledMsg&&gt<ledMsg.until){x.fillStyle='#120d02';x.fillRect(0,0,W,H);for(let i=0;i<40;i++){const a=i*2.4+t*3,r=(i*37+t*120)%300;x.fillStyle=i%2?'#fff3c4':'#d4af37';x.fillRect(W/2+Math.cos(a)*r,H/2+Math.sin(a)*r*.4,3,3)}
  x.font='70px Anton, Impact';x.fillStyle=gold;x.fillText(ledMsg.a,W/2,H/2-26,MW);x.font='34px Anton, Impact';x.fillStyle='#fff';x.fillText(ledMsg.b,W/2,H/2+44,MW);ledTex.needsUpdate=true;return}
 let sc;if(sec==='drop')sc=Math.floor(b/2)%4;else if(sec==='groove')sc=(mode==='play'&&date.g.visible&&mood>55&&b>=20)?5:4;else sc=sec==='break'?6:7;
 if(sc===0){const s=1+.07*pu;x.save();x.translate(W/2,H/2);x.scale(s,s);x.font='72px Anton, Impact';x.fillStyle=gold;x.fillText('MANIFEST',0,-24,MW);x.font='44px Anton, Impact';x.fillStyle='#ff3b5c';x.fillText('LIVE',0,50);x.restore()}
 else if(sc===1){const n=32,bw=W/n;x.fillStyle=gold;for(let i=0;i<n;i++){const h=(.2+.8*Math.abs(Math.sin(i*.55+t*2.6)*Math.cos(i*.21-t*1.3)))*H*(.45+.55*pu);x.fillRect(i*bw+2,H-h,bw-4,h)}}
 else if(sc===2){x.lineWidth=7;for(let i=0;i<9;i++){const k=((i/9)+t*.35)%1,w=W*k*1.1,h=H*k*1.1;x.strokeStyle=i%2?'#d4af37':'#c9ccd3';x.globalAlpha=k;x.strokeRect(W/2-w/2,H/2-h/2,w,h)}x.globalAlpha=1}
 else if(sc===3){if(pu>.75&&Math.floor(ms.gbeat)%2===0){x.fillStyle='#fff';x.fillRect(0,0,W,H)}x.font='92px Anton, Impact';x.fillStyle=gold;x.textAlign='left';const m='MAKE SOME NOISE   MANIFEST LIVE   ',mw=x.measureText(m).width,off=(t*170)%mw;x.fillText(m,-off,H/2);x.fillText(m,mw-off,H/2)}
