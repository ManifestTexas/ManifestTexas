 else if(sc===4){x.save();x.translate(W/2,H*1.15);x.rotate(t*.25);for(let i=0;i<14;i++){x.rotate(TAU/14);x.fillStyle=i%2?'rgba(212,175,55,.5)':'rgba(201,204,211,.16)';x.beginPath();x.moveTo(0,0);x.lineTo(-40,-W);x.lineTo(40,-W);x.fill()}x.restore();x.font='56px Anton, Impact';x.fillStyle='#fff';x.fillText('MANIFEST LIVE',W/2,H/2,MW)}
 else if(sc===5){x.fillStyle='#14060a';x.fillRect(0,0,W,H);x.fillStyle='rgba(255,59,92,.5)';for(let i=0;i<7;i++)heartPath(x,40+i*72,140+Math.sin(t*2+i)*14,34);x.font='36px Anton, Impact';x.fillStyle='#ff6f91';x.fillText('DATE CAM',W/2,38);x.font='58px Anton, Impact';x.fillStyle='#fff';x.fillText(`${cfg.name.toUpperCase()} + YOU`,W/2,100,MW)}
 else if(sc===6){const g2=x.createLinearGradient(0,0,W,0),k=(t*.1)%1;g2.addColorStop(0,'#0b0a12');g2.addColorStop(k,'#2a2140');g2.addColorStop(1,'#0b0a12');x.fillStyle=g2;x.fillRect(0,0,W,H);x.font='40px Anton, Impact';x.fillStyle='rgba(201,204,211,.8)';x.fillText('MANIFEST LIVE',W/2,H/2,MW)}
 else{const k=ms.barInSec*4+ms.beatInBar,rate=k<8?1:k<12?2:4,on=Math.floor(ms.gbeat*rate)%2===0;x.font='84px Anton, Impact';x.fillStyle=on?'#fff':'#d4af37';x.fillText(k>=14?'DROP':'GET READY',W/2,H/2,MW)}
 if(sec==='drop'&&b===0&&ms.beatInBar<.6){x.globalAlpha=1-ms.beatInBar/.6;x.fillStyle='#fff';x.fillRect(0,0,W,H);x.globalAlpha=1}
 ledTex.needsUpdate=true}
function updVenue(dt,ms){const t=gt,e=ms.energy,p=ms.phase,pu=Math.pow(1-p,2.2),pal=PAL[mod(Math.floor(ms.bar/4),PAL.length)];
 stageLights.forEach((l,i)=>{l.color.setHex(pal[i%2]);l.intensity=(28+80*e)*(.55+.45*pu)});
 const sp=ms.sec==='drop'?1.6:ms.sec==='build'?1+ms.barInSec*.4:ms.sec==='break'?.35:.8,amp=.18+.32*e;
 for(const b of beams){b.g.rotation.x=b.bx+Math.sin(t*.7*sp+b.i*1.1)*amp;b.g.rotation.z=Math.cos(t*.55*sp+b.i*1.7)*amp*(ms.sec==='build'?1-ms.barInSec/4:1);b.m.color.setHex(pal[b.i%2]);b.m.opacity=(.025+.12*e)*(.55+.45*pu)}
 const lz=ms.sec==='drop'||(ms.sec==='build'&&ms.barInSec>=3);
 for(const o of lasers){o.l.visible=lz;if(lz){o.l.rotation.y=-o.s*.2+Math.sin(t*1.6+o.i*.7)*.42;o.l.rotation.x=-.01+Math.sin(t*1.1+o.i)*.03;o.m.opacity=.35+.5*pu;o.m.color.setHex(o.i%2?0xffd23f:0xffffff)}}
 const beat=Math.floor(ms.gbeat),pat=mod(Math.floor(ms.bar/2),3);
 for(let i=0;i<48;i++){const x=i%8,z=Math.floor(i/8);let v;if(pat===0)v=((x+z+beat)%2)?.9:.12;else if(pat===1)v=.5+.5*Math.sin(x*.9+z*.4-t*4);else{const d=Math.hypot(x-3.5,z-2.5);v=Math.max(0,1-Math.abs(d-p*4.5)*.9)}
  tiles.setColorAt(i,tc.setHex(pal[(x+z)%2]).multiplyScalar(v*(.18+.55*e*(.6+.4*pu))))}
 tiles.instanceColor.needsUpdate=true;
 const ch=Math.floor(t*7);for(let i=0;i<44;i++)bulbs.setColorAt(i,tc.setHex((i+ch)%3===0?0xfff1b0:0x5a4310));bulbs.instanceColor.needsUpdate=true;
 glowMat.color.setHSL((t*.12)%1,1,.55);emberMat.color.setHSL(.06,1,.45+.15*Math.sin(t*9));
 drawLED(ms,t)}

/* ===== 9b. Stage show: lasers, CO2, confetti cannons, pyro, cold sparks, blinders, fire spinners, a bigger crowd ===== */
const SHOW={manual:false,lastB:-1,drops:0,co2:[],pyro:[],spark:[],blind:-9,shake:0,force:null,pyroL:null,blinds:[],fcd:{}};
const LIP=-11.68,LZ={org:[],im:null,n:0},FAR={n:0,d:[]},spinners=[];
const LZCOL={gold:0xffd23f,white:0xffffff,green:0x2bff6a,red:0xff2a3a,blue:0x3a6bff,violet:0xb04bff};
const CROWDC=['#111114','#c9ccd3','#d4af37','#c4222f','#2346c9','#ff5fa2','#f2f2f2','#1f8a5b','#5a3a8a'];
const HKC=[['#c4222f','#111114'],['#111114','#d4af37'],['#2346c9','#f2f2f2'],['#ff5fa2','#111114'],['#d4af37','#111114']];
const KC=[0x29d3ff,0xff2e88,0x7dff4a,0xffd23f,0xb04bff,0xff7a1a];
const _e=new T.Euler(0,0,0,'YXZ'),_q=new T.Quaternion(),_p=new T.Vector3();
let PF,PS,PC,PLED,PPH,FIRE_TEX,LED_TEX;
const rateN=(o,r,dt)=>{o.acc=(o.acc||0)+r*dt;const n=Math.floor(o.acc);o.acc-=n;return Math.min(n,40)};
const dirW=(h,v)=>V.rotY(Q.rot(h.qHips,Q.rot(h.qSpine,v)),h.yaw);
const hide=(M,i)=>M.setMatrixAt(i,mtx.compose(_p.set(0,-30,0),_q.identity(),zero));
const floorAt=(x,z)=>z<-11.5&&z>-16&&Math.abs(x)<7?1.1:gyAt(x,z);
// Particle pools drawn as additive points: one draw call each.
function PSys(n,map,size){const pos=new Float32Array(n*3),col=new Float32Array(n*3),g=new T.BufferGeometry();for(let i=0;i<n;i++)pos[i*3+1]=-50;
 g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('color',new T.BufferAttribute(col,3));
 const o=new T.Points(g,new T.PointsMaterial({size,map,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,sizeAttenuation:true}));o.frustumCulled=false;scene.add(o);
 return{o,g,pos,col,n,i:0,live:0,life:new Float32Array(n),max:new Float32Array(n),v:new Float32Array(n*3),c0:new Float32Array(n*3),c1:new Float32Array(n*3),gr:new Float32Array(n),dr:new Float32Array(n),fl:new Float32Array(n)}}
function emit(S,p,v,life,c0,c1,gr=-9.8,dr=0,fl=0){const i=S.i,k=i*3;S.i=(i+1)%S.n;
 S.pos[k]=p[0];S.pos[k+1]=p[1];S.pos[k+2]=p[2];S.v[k]=v[0];S.v[k+1]=v[1];S.v[k+2]=v[2];
 S.c0[k]=c0[0];S.c0[k+1]=c0[1];S.c0[k+2]=c0[2];S.c1[k]=c1[0];S.c1[k+1]=c1[1];S.c1[k+2]=c1[2];
 S.life[i]=S.max[i]=life;S.gr[i]=gr;S.dr[i]=dr;S.fl[i]=fl;S.live=1}
function updPS(S,dt){if(!S||!S.live)return;let any=0;const P=S.pos,C=S.col,v=S.v,c0=S.c0,c1=S.c1;
 for(let i=0;i<S.n;i++){if(S.life[i]<=0)continue;const k=i*3;S.life[i]-=dt;
  if(S.life[i]<=0){P[k+1]=-50;C[k]=C[k+1]=C[k+2]=0;continue}any=1;
  const d=Math.max(0,1-S.dr[i]*dt);v[k]*=d;v[k+1]=v[k+1]*d+S.gr[i]*dt;v[k+2]*=d;
  P[k]+=v[k]*dt;P[k+1]+=v[k+1]*dt;P[k+2]+=v[k+2]*dt;
  if(P[k+1]<S.fl[i]){P[k+1]=S.fl[i];v[k+1]*=-.25;v[k]*=.4;v[k+2]*=.4}
  const u=S.life[i]/S.max[i],w=1-u,f=u<.3?u/.3:1;
  C[k]=(c0[k]+(c1[k]-c0[k])*w)*f;C[k+1]=(c0[k+1]+(c1[k+1]-c0[k+1])*w)*f;C[k+2]=(c0[k+2]+(c1[k+2]-c0[k+2])*w)*f}
 S.g.attributes.position.needsUpdate=true;S.g.attributes.color.needsUpdate=true;S.live=any}
function buildShow(){
 FIRE_TEX=radial('rgba(255,240,200,1)','rgba(255,100,10,0)');LED_TEX=radial('rgba(255,255,255,1)','rgba(255,255,255,0)');
 const stx=radial('rgba(255,255,240,1)','rgba(255,200,90,0)'),smk=radial('rgba(255,255,255,.5)','rgba(255,255,255,0)');
 PF=PSys(900,FIRE_TEX,.34);PS=PSys(1600,stx,.075);PC=PSys(900,smk,1.3);PLED=PSys(900,LED_TEX,.12);
 const dev=lam(0x111114);
 // Down the stage lip: pyro flame units, CO2 jets, cold-spark fountains. Confetti cannons on the deck.
 for(const x of[-6.6,-2.3,2.3,6.6]){mesh(box(.34,.18,.34),dev,x,1.19,LIP);mesh(box(.24,.012,.24),bas(0x4a1d06),x,1.286,LIP);SHOW.pyro.push({p:[x,1.3,LIP],until:0})}
 for(const x of[-4.7,-1.1,1.1,4.7]){mesh(new T.CylinderGeometry(.09,.11,.22,12),dev,x,1.21,LIP);mesh(new T.CylinderGeometry(.035,.05,.14,10),lam(0x8a8d96),x,1.39,LIP);SHOW.co2.push({p:[x,1.47,LIP],until:0})}
 for(const x of[-5.9,-3.6,3.6,5.9]){mesh(box(.22,.12,.22),dev,x,1.16,LIP);mesh(new T.CylinderGeometry(.03,.04,.05,8),lam(0x55555e),x,1.245,LIP);SHOW.spark.push({p:[x,1.28,LIP],until:0})}
 for(const s of[-1,1]){const c=mesh(new T.CylinderGeometry(.08,.1,.55,12),lam(0x2a2a30),s*3,1.4,-11.95);c.rotation.x=.5;c.rotation.z=-s*.12}
 // Audience blinders hung under the front truss.
 for(const x of[-5.4,-1.8,1.8,5.4]){mesh(box(.52,.26,.18),dev,x,6.62,-11.78);const m=new T.MeshBasicMaterial({color:0x1c160c,fog:false});mesh(box(.44,.18,.02),m,x,6.62,-11.68);SHOW.blinds.push(m)}
 SHOW.pyroL=new T.PointLight(0xff7a1a,0,24);SHOW.pyroL.position.set(0,3.2,-10.4);scene.add(SHOW.pyroL);
 buildLasers();buildFarCrowd();makeSpinners();crowdProps();buildPhones()}

/* Lasers: 18 projectors (truss, stage lip, side walls), three beams each, in one instanced draw. */
function buildLasers(){const g=box(.016,.016,24);g.translate(0,0,12);
 const m=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false,fog:false});
 [-6.8,-4.8,-2.4,-.4,.4,2.4,4.8,6.8].forEach((x,i)=>LZ.org.push({p:[x,6.82,-11.76],k:'top',i}));
 for(let i=0;i<6;i++)LZ.org.push({p:[-5.5+i*2.2,1.17,-11.42],k:'lip',i});
 let si=0;for(const s of[-1,1])for(const z of[-7,-1])LZ.org.push({p:[s*11.88,5.4,z],k:'side',s,i:si++});
 LZ.n=LZ.org.length*3;LZ.im=new T.InstancedMesh(g,m,LZ.n);LZ.im.frustumCulled=false;
 for(let i=0;i<LZ.n;i++){hide(LZ.im,i);LZ.im.setColorAt(i,tc.setHex(0))}scene.add(LZ.im);
 for(const o of LZ.org)if(o.k!=='lip')mesh(box(.22,.14,.26),lam(0x18181c),o.p[0]+(o.k==='side'?-o.s*.06:0),o.p[1]+(o.k==='top'?.08:0),o.p[2])}
function laserPat(ms){if(SHOW.force&&gt<SHOW.force.until)return SHOW.force;const s=ms.sec,q=Math.floor(ms.b32/4)%4;
 if(s==='drop')return{pat:['fan','cross','tunnel','wave'][q],cols:[['gold','white'],['red','gold'],['green','white'],['blue','violet']][q],I:1};
 if(s==='break')return{pat:'sheet',cols:['green','blue'],I:.55};
 if(s==='build')return ms.barInSec>=2?{pat:'tunnel',cols:['white','gold'],I:.45+.3*(ms.barInSec-2+ms.beatInBar/4)/2}:null;
 if(s==='groove'&&ms.b32>=20)return{pat:ms.b32>=22?'side':'wave',cols:['gold','violet'],I:.45};
 return null}
function updLasers(ms){const L=LZ.im;if(!L)return;const P=laserPat(ms),t=gt,pu=Math.pow(1-ms.phase,2);let k=0;
 if(P){const cs=P.cols.map(c=>LZCOL[c]??c),sp=P.pat==='tunnel'&&ms.sec==='build'?1+ms.barInSec:1,Ib=P.I*(ms.sec==='drop'?.55+.45*pu:1);
  for(const o of LZ.org)for(let j=0;j<3;j++,k++){let yaw=0,pit=0,on=1,org=o.p;
   switch(P.pat){
    case 'fan':if(o.k!=='top'){on=0;break}yaw=(j-1)*(.16+.08*Math.sin(t*.9))+Math.sin(t*.7+o.i*.4)*.25+(o.i-3.5)*.06;pit=.34+.1*Math.sin(t*1.1+o.i*.6);break;
    case 'cross':if(o.k==='side'){on=0;break}if(o.k==='top'){yaw=(o.i%2?1:-1)*(.35+.3*Math.sin(t*1.4))+(j-1)*.05;pit=.3+.05*j}else{yaw=Math.sin(t*1.8+o.i)*.6+(j-1)*.1;pit=-.18-.05*j}break;
    case 'tunnel':{org=[0,6.82,-11.76];const a=t*2.2*sp+(k/LZ.n)*TAU;yaw=Math.cos(a)*.3;pit=.48+Math.sin(a)*.3;break}
    case 'wave':if(o.k!=='top'){on=0;break}yaw=Math.sin(t*2+o.i*.65)*.55+(j-1)*.07;pit=.38+.14*Math.cos(t*1.6+o.i*.65);break;
    case 'sheet':{if(o.k!=='top'){on=0;break}const u=(o.i*3+j)/23;yaw=-.8+u*1.6;pit=.13+.035*Math.sin(t*1.3+u*9);break}
    case 'side':if(o.k!=='side'){on=0;break}yaw=(o.s<0?1:-1)*Math.PI/2+Math.sin(t*1.2+j+o.i)*.5;pit=.04+.03*j;break}
   if(!on){hide(L,k);continue}
   _e.set(pit,yaw,0);_q.setFromEuler(_e);L.setMatrixAt(k,mtx.compose(_p.set(org[0],org[1],org[2]),_q,one));
   L.setColorAt(k,tc.setHex(cs[(o.i+j)%cs.length]).multiplyScalar(Ib))}}
 for(;k<LZ.n;k++)hide(L,k);
 L.instanceMatrix.needsUpdate=true;if(L.instanceColor)L.instanceColor.needsUpdate=true}

/* The back of the room: a cheap instanced crowd that bobs, jumps on the drop and waves glow sticks. */
function buildFarCrowd(){const pts=[];
 for(let x=-11.2;x<=-7.25;x+=.72)for(let z=-10.9;z<=-1.4;z+=.78)pts.push([x+rnd(-.18,.18),z+rnd(-.18,.18)]);
 for(let x=-6.4;x<=-1.2;x+=.78)for(const z of[-1.5,-.7])pts.push([x+rnd(-.14,.14),z+rnd(-.12,.12)]);
 for(let z=-10.6;z<=-4.7;z+=.85)pts.push([7.25+rnd(-.1,.1),z+rnd(-.1,.1)]);
 for(let x=-6.3;x<=-.4;x+=.74)for(const z of[-3.1,-2.35])pts.push([x+rnd(-.16,.16),z+rnd(-.14,.14)]);
 const n=FAR.n=pts.length,L=()=>new T.MeshLambertMaterial({color:0xffffff});
 const body=new T.InstancedMesh(new T.CapsuleGeometry(.165,.92,3,8),L(),n),head=new T.InstancedMesh(new T.SphereGeometry(.115,10,8),L(),n),
  arm=new T.InstancedMesh(new T.CapsuleGeometry(.042,.46,2,6),L(),n*2),glow=new T.InstancedMesh(new T.CylinderGeometry(.017,.017,.2,6),new T.MeshBasicMaterial({color:0xffffff,fog:false}),n*2);
 const GC=[0x29d3ff,0xff2e88,0x7dff4a,0xffd23f,0xb04bff];
 pts.forEach(([x,z],i)=>{const sk=hex(pick(SKIN)),gc=pick(GC);FAR.d.push({x,z,ph:Math.random()*6,k:.6+Math.random()*.8,up:Math.random()<.5,gl:Math.random()<.35,phone:Math.random()<.4,yaw:Math.atan2(-x,-14-z)});
  body.setColorAt(i,tc.setHex(hex(pick(CROWDC))).multiplyScalar(.75));head.setColorAt(i,tc.setHex(sk));
  for(const j of[0,1]){arm.setColorAt(i*2+j,tc.setHex(sk));glow.setColorAt(i*2+j,tc.setHex(gc))}});
 for(const m of[body,head,arm,glow]){m.frustumCulled=false;scene.add(m)}Object.assign(FAR,{body,head,arm,glow});if(!FK.bad){body.visible=head.visible=arm.visible=false;fkFar().catch(()=>{}).then(()=>{if(!FAR.fk)body.visible=head.visible=arm.visible=!FAR.off})}}
function updFar(ms){if(!FAR.n)return;const e=ms.energy,gb=ms.gbeat,ph=ms.phase,drop=ms.sec==='drop',low=ms.sec==='build'&&ms.barInSec>=3,brk=ms.sec==='break';
 for(let i=0;i<FAR.n;i++){const d=FAR.d[i],c=Math.cos(d.yaw),s=Math.sin(d.yaw);
  let y=-.035*e*d.k*(.5+.5*Math.cos(ph*TAU));if(drop&&ms.b32<1)y+=.18*d.k*Math.sin(Math.PI*ph);if(low)y-=.22;
  const sw=Math.sin(gb*Math.PI+d.ph)*.05*e,hx=-Math.sin(sw)*.77;
  if(FAR.fk)fkFarSet(i,y,-sw,.05+.16*e*(1-ph)*(1-ph),(drop&&d.up)||(brk&&d.phone)?1:0);else{
  _e.set(0,d.yaw,sw);_q.setFromEuler(_e);FAR.body.setMatrixAt(i,mtx.compose(_p.set(d.x,.78+y,d.z),_q,one));
  FAR.head.setMatrixAt(i,mtx.compose(_p.set(d.x+hx*c,1.55+y,d.z-hx*s),_q,one));}
  for(let j=0;j<2;j++){const sd=j?-1:1,kk=i*2+j,on=(drop&&d.up)||(brk&&d.phone&&j===1);
   if(!on){hide(FAR.arm,kk);hide(FAR.glow,kk);continue}
   const tl=.22+.14*Math.sin(gb*Math.PI+d.ph+j),sn=Math.sin(tl),cs=Math.cos(tl);_e.set(0,d.yaw,-sd*tl);_q.setFromEuler(_e);
   let lx=sd*(.19+.27*sn);FAR.arm.setMatrixAt(kk,mtx.compose(_p.set(d.x+lx*c,1.3+y+.27*cs,d.z-lx*s),_q,one));
   if(d.gl&&!brk){lx=sd*(.19+.56*sn);FAR.glow.setMatrixAt(kk,mtx.compose(_p.set(d.x+lx*c,1.3+y+.56*cs,d.z-lx*s),_q,one))}else hide(FAR.glow,kk)}}
 if(FAR.fk)fkFarPush();for(const m of FAR.fk?[FAR.glow]:[FAR.body,FAR.head,FAR.arm,FAR.glow])m.instanceMatrix.needsUpdate=true}
// Phone flashlights come up in the breakdown.
function buildPhones(){const list=[];FAR.d.forEach((d,i)=>{if(d.phone)list.push({far:i})});for(const c of crowd)if(c.phone)list.push({h:c});
 const n=list.length,pos=new Float32Array(n*3),col=new Float32Array(n*3),g=new T.BufferGeometry();for(let i=0;i<n;i++)pos[i*3+1]=-30;
 g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('color',new T.BufferAttribute(col,3));
 PPH={o:new T.Points(g,new T.PointsMaterial({size:.17,map:radial('rgba(255,255,255,1)','rgba(190,210,255,0)'),vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false})),g,pos,col,list,lv:0,on:false};
 PPH.o.frustumCulled=false;scene.add(PPH.o)}
function updPhones(ms,dt){if(!PPH)return;const want=ms.sec==='break'?1:ms.sec==='build'&&ms.barInSec<2?.35:0;PPH.lv=lerp(PPH.lv,want,1-Math.exp(-dt*2));
 if(PPH.lv<.01&&!PPH.on)return;PPH.on=PPH.lv>=.01;
 PPH.list.forEach((o,i)=>{let p;if(o.h)p=o.h.g.visible?V.add(handWorld(o.h,1),[0,.06,0]):[0,-30,0];
  else{const d=FAR.d[o.far],tl=.22+.14*Math.sin(ms.gbeat*Math.PI+d.ph+1),lx=-(.19+.56*Math.sin(tl)),c=Math.cos(d.yaw),s=Math.sin(d.yaw);p=[d.x+lx*c,1.34+.56*Math.cos(tl),d.z-lx*s]}
  const k=i*3,v=PPH.lv*(.7+.3*Math.sin(gt*2.3+i*1.7));PPH.pos[k]=p[0];PPH.pos[k+1]=p[1];PPH.pos[k+2]=p[2];PPH.col[k]=v;PPH.col[k+1]=v;PPH.col[k+2]=v*1.05});
 PPH.g.attributes.position.needsUpdate=true;PPH.g.attributes.color.needsUpdate=true}

/* Crowd props: totems, spinning hankies, glow sticks, phone holders. */
function makeTotem(label,color){const g=new T.Group();mesh(gg('tp',()=>new T.CylinderGeometry(.012,.012,1.5,6)),lam(0x9a9ca4),0,.45,0,g);
 const pl=new T.Mesh(new T.PlaneGeometry(.62,.31),new T.MeshBasicMaterial({map:neon([label],color,{w:256,h:128}),transparent:true,depthWrite:false,side:T.DoubleSide,fog:false}));pl.material.side=T.FrontSide;pl.position.y=1.3;pl.rotation.y=Math.PI;g.add(pl);{const p2=pl.clone();p2.rotation.y=0;g.add(p2)}
 return{g,kind:'totem',gy:0,grab:.03,wp:[0,0,0],holder:null}}
function bandanaTex(c1,c2){const[c,x]=cnv(128,128);x.fillStyle=c1;x.fillRect(0,0,128,128);x.strokeStyle=c2;x.lineWidth=6;x.beginPath();
 for(let i=0;i<8;i++){const a=i/8*TAU+Math.PI/8;x.lineTo(64+Math.cos(a)*54,64+Math.sin(a)*54)}x.closePath();x.stroke();
 x.fillStyle=c2;for(let i=0;i<12;i++){const a=i/12*TAU;x.beginPath();x.arc(64+Math.cos(a)*36,64+Math.sin(a)*36,4.5,0,TAU);x.fill()}
 for(let i=0;i<4;i++){x.save();x.translate(64,64);x.rotate(i*Math.PI/2+.4);x.beginPath();x.ellipse(0,-20,5,10,.5,0,TAU);x.fill();x.restore()}
 x.beginPath();x.arc(64,64,8,0,TAU);x.fill();return tex(c)}
// The spinning hanky: a thick octagon cloth with a fringe, spun flat on a fingertip.
function makeHanky([c1,c2]){const g=new T.Group(),spin=new T.Group();g.add(spin);spin.position.y=.09;
 spin.add(new T.Mesh(gg('hk',()=>new T.CylinderGeometry(.2,.2,.02,8)),[lam(c2),new T.MeshLambertMaterial({map:bandanaTex(c1,c2)}),lam(c1)]));
 const fr=new T.Mesh(gg('hkf',()=>new T.CylinderGeometry(.225,.205,.035,8,1,true)),lam(c2,{side:T.DoubleSide}));fr.position.y=-.012;spin.add(fr);
 return{g,spin,kind:'hanky',gy:0,grab:.02,wp:[0,0,0],holder:null,toss:null}}
function crowdProps(){const cr=crowd.filter(c=>c.base==='crowd');if(!cr.length)return;
 [['ATX','#d4af37'],["Y'ALL",'#ff2e88'],['MANIFEST','#29d3ff']].forEach(([l,c],k)=>{const h=cr[[3,10,17][k]%cr.length];if(h.totem)return;const o=makeTotem(l,c);hold(h,1,o);h.totem=o});
 [1,7,13,20].forEach((ix,k)=>{const h=cr[ix%cr.length];if(h.totem||h.hk)return;const o=makeHanky(HKC[k%HKC.length]);hold(h,1,o);h.hk=o});
 const GC=[0x29d3ff,0xff2e88,0x7dff4a,0xffd23f];
 [0,5,9,14,18,21].forEach((ix,k)=>{const h=cr[ix%cr.length];if(h.glowS)return;h.glowS=1;const m=bas(GC[k%4]);for(const a of h.arms)if(!a.prop)mesh(gg('gs',()=>new T.CylinderGeometry(.014,.014,.19,6)),m,0,.05,.02,a.grip)});
 cr.forEach((h,i)=>{if(!h.totem&&!h.hk&&i%3===1)h.phone=1})}

/* Fire spinners on the stage deck. */
function makeSpinners(){const looks=[{id:'gogo',gender:'f',skin:'#c98e62',hair:'braids',hairColor:'#151112',outfit:'festival',outfitColor:'#111114',acc:'none'},{id:'30',gender:'m',skin:'#7a4a2c',hair:'buzz',hairColor:'#151112',outfit:'tee',outfitColor:'#111114',acc:'none'}];
 [-4.3,4.3].forEach((x,k)=>{const h=makeHuman(looks[k]);h.baseY=1.1;scene.add(h.g);place(h,[x,-13.05],0);h.state='spin';h.pa=[0,Math.PI];h.th=k*1.3;h.ppat=0;h.i=k;h.fireK=1;poiHeads(h,'fire');spinners.push(h)})}
function poiHeads(h,kind){if(h.heads)return h.heads;
 h.heads=[0,1].map(()=>{const hd=mesh(gg('ph',()=>new T.SphereGeometry(.034,8,6)),kind==='fire'?lam(0x1a1a1a):new T.MeshBasicMaterial({color:0xffffff,fog:false}),0,-30,0);
  const gl=new T.Sprite(new T.SpriteMaterial({map:kind==='fire'?FIRE_TEX:LED_TEX,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false}));gl.scale.set(.28,.28,1);gl.position.set(0,-30,0);scene.add(gl);
  const ln=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]),new T.LineBasicMaterial({color:kind==='fire'?0x6a6a70:0xbfc3cc}));ln.frustumCulled=false;scene.add(ln);
  return{hd,gl,ln,last:null,acc:0,c:[1,1,1],c2:[.2,.2,.2]}});return h.heads}
function setPoiVis(h,on){if(h.heads)for(const H of h.heads){H.hd.visible=H.gl.visible=H.ln.visible=on;H.last=null}}
// Poi heads swing on a .5 m tether from the real (IK) hand; vrP gives physics-driven heads in VR instead.
function updPoi(h,dt,kind,vrP){const hs=h.heads;if(!hs)return;
 for(let i=0;i<2;i++){const H=hs[i];let hw,p;
  if(vrP){if(!vrP[i]){H.hd.visible=H.gl.visible=H.ln.visible=false;continue}H.hd.visible=H.gl.visible=H.ln.visible=true;hw=vrP[i].hand;p=vrP[i].p}
  else{const a=h.pa[i],dS=(h.ppat||0)===3?[0,Math.sin(a),Math.cos(a)]:[Math.cos(a),Math.sin(a),0];hw=handWorld(h,i);p=V.add(hw,V.mul(dirW(h,dS),.5*h.sc))}
  H.hd.position.set(p[0],p[1],p[2]);H.gl.position.set(p[0],p[1],p[2]);
  const at=H.ln.geometry.attributes.position;at.setXYZ(0,hw[0],hw[1],hw[2]);at.setXYZ(1,p[0],p[1],p[2]);at.needsUpdate=true;
  const q=H.last||p,n=rateN(H,kind==='fire'?h.fireK*150:260,dt);
  for(let k=0;k<n;k++){const pp=V.lerp(q,p,(k+1)/n);
   if(kind==='fire')emit(PF,[pp[0]+rnd(-.025,.025),pp[1],pp[2]+rnd(-.025,.025)],[rnd(-.15,.15),rnd(.3,.8),rnd(-.15,.15)],rnd(.16,.3),[1,.78,.38],[.85,.16,0],1.6,2.5,0);
   else emit(PLED,pp,[0,0,0],.42,H.c,H.c2,0,0,-9)}
  if(kind==='fire'){const s=.2+Math.random()*.1*h.fireK;H.gl.scale.set(s,s,1)}else{H.gl.scale.set(.2,.2,1);H.gl.material.color.setRGB(H.c[0],H.c[1],H.c[2]);H.hd.material.color.setRGB(H.c[0],H.c[1],H.c[2])}
  H.last=p}}

/* Show cues. Auto-run on the music unless someone is on the desk (Run the show). */
function co2Blast(ids,dur=1){for(const i of ids)SHOW.co2[i].until=gt+dur;sfx('co2')}
function pyroHit(ids,dur=.5){for(const i of ids)SHOW.pyro[i].until=gt+dur;SHOW.shake=Math.max(SHOW.shake,.3);sfx('whoomp')}
function sparkFount(ids,dur=3){for(const i of ids)SHOW.spark[i].until=gt+dur;sfx('fizz')}
function airburst(){for(const x of[-3.6,0,3.6])for(let k=0;k<60;k++){const d=V.norm([rnd(-1,1),rnd(-.6,1),rnd(-1,1)]);emit(PS,[x,6.1,-12.6],V.mul(d,rnd(2.5,5.5)),rnd(1,1.6),[1,.92,.6],[1,.4,.05],-3,1.1,1.1)}sfx('crackle')}
function blinders(){SHOW.blind=gt;sfx('thump')}
function lasersBlast(){SHOW.force={pat:pick(['fan','tunnel','cross','wave']),cols:pick([['green','white'],['red','gold'],['blue','violet'],['gold','white']]),I:1,until:gt+SPB*4}}
function crowdCheer(p){for(const c of crowd)if(c.base==='crowd'&&c.state==='crowd'&&Math.random()<p){c.state='cheer';sleep(rnd(1.2,2)).then(()=>{if(c.state==='cheer')c.state=c.base})}}
function fireAll(){co2Blast([0,1,2,3],1);pyroHit([0,1,2,3],.6);confLaunch(200);sparkFount([0,1,2,3],2.5);lasersBlast();blinders();airburst();crowdCheer(.6)}
function onBeat(ms,bi){const s=ms.sec,b=ms.b32;
 if(s==='drop'&&bi===0)for(const h of crowd)if(h.hk&&!h.hk.toss&&Math.random()<.3)h.hk.toss={t0:Math.floor(ms.gbeat),H:rnd(1,1.8)};
 if(SHOW.manual)return;
 if(s==='drop'){
  if(b===0&&bi===0){SHOW.drops++;co2Blast([0,1,2,3],1.1);pyroHit([0,1,2,3],.6);if(SHOW.drops%2===1)confLaunch(260);else airburst();crowdCheer(.45);
   if(withDate()&&where==='floor'&&!busy&&mode==='play'){N.fun=Math.min(100,N.fun+6);if(Math.random()<.5)say(date,pick(['The pyro!','I felt that heat!','Confetti!!','This drop!']),2.2)}}
  else if((b===4||b===12)&&bi===0)pyroHit([0,3],.45);
  else if(b===8&&bi===0){co2Blast([0,3],.8);pyroHit([1,2],.45)}
  else if(b===10&&bi===0)sparkFount([0,1,2,3],3.4);
  else if(b===15&&bi>=2)pyroHit(bi===2?[0,3]:[1,2],.35)}
 else if(s==='groove'&&b===20&&bi===0)sparkFount([1,2],4);
 else if(s==='build'&&b===31&&bi===3)co2Blast([1,2],.35)}
function updShow(dt,ms){const B=Math.floor(ms.gbeat);if(B!==SHOW.lastB){if(SHOW.lastB>=0&&B>SHOW.lastB&&B-SHOW.lastB<4)onBeat(ms,Math.floor(ms.beatInBar));SHOW.lastB=B}
 for(const d of SHOW.co2)if(d.until>gt){const n=rateN(d,110,dt);for(let k=0;k<n;k++)emit(PC,[d.p[0]+rnd(-.04,.04),d.p[1],d.p[2]+rnd(-.04,.04)],[rnd(-.35,.35),rnd(8,11.5),rnd(-.3,.5)],rnd(.9,1.4),[.3,.32,.36],[.03,.03,.04],.5,2.1,0)}
 let pyroOn=false;for(const d of SHOW.pyro)if(d.until>gt){pyroOn=true;const n=rateN(d,260,dt);for(let k=0;k<n;k++)emit(PF,[d.p[0]+rnd(-.07,.07),d.p[1],d.p[2]+rnd(-.07,.07)],[rnd(-.3,.3),rnd(6.5,9),rnd(-.3,.3)],rnd(.3,.55),[1,.86,.5],[.8,.12,0],2,1.6,0)}
 for(const d of SHOW.spark)if(d.until>gt){const n=rateN(d,230,dt);for(let k=0;k<n;k++)emit(PS,d.p,[rnd(-.45,.45),rnd(5.2,6.8),rnd(-.45,.45)],rnd(.8,1.2),[1,.95,.75],[1,.55,.1],-9.8,.4,1.1)}
 const L=SHOW.pyroL;L.intensity=lerp(L.intensity,pyroOn?220*(.8+.4*Math.random()):0,1-Math.exp(-dt*(pyroOn?20:6)));
 // Blinders and the build strobe ride on top of the stage wash. One flash per beat, under 3 a second.
 const bl=gt-SHOW.blind,blv=bl<.6?1-bl/.6:0,strb=!reduce&&ms.sec==='build'&&ms.barInSec>=2&&ms.phase<.12?1:0;
 for(const m of SHOW.blinds)m.color.setRGB(.11+blv*.9,.086+blv*.75,.05+blv*.45);
 if(blv>0||strb)stageLights.forEach(l=>{l.color.setHex(0xfff1d6);l.intensity+=420*Math.max(blv,strb)});
 if(SHOW.shake>0)SHOW.shake-=dt;
 for(const h of spinners){const r=ms.sec==='drop'?1:ms.sec==='groove'?.6:.35,dir=mod(Math.floor(ms.bar/8),2)?-1:1;h.th+=dt*TAU*r/SPB*dir;h.ppat=mod(Math.floor(ms.bar/8)+h.i,4);
  const th=h.th;h.pa=h.ppat===1?[th,th]:h.ppat===2?[th,Math.PI-th]:[th,th+Math.PI];h.fireK=ms.sec==='drop'?1.2:ms.sec==='break'?.6:.9;h.yawT=Math.sin(gt*.25+h.i*2)*.35;updPoi(h,dt,'fire')}
 for(const h of crowd){if(h.hk){const o=h.hk;o.spin.rotation.y+=dt*15;let y=.09;if(o.toss){const k=(ms.gbeat-o.toss.t0)/2;if(k>=1||k<0)o.toss=null;else y+=o.toss.H*4*k*(1-k)/h.sc}o.spin.position.y=y}
  if(h.totem)h.ov.tilt[1]=Q.axis(0,0,1,.14*Math.sin(ms.gbeat*Math.PI+h.t0))}
 updLasers(ms);updFar(ms);updPhones(ms,dt)}

/* ===== 10. Effects: smoke, sparks, splashes, flying props, pour stream, confetti ===== */
const puffs=[],sparks=[],drops=[],flying=[],cd=[],sd=[],dum=new T.Object3D();let conf,strm,confI=0,confOn=false,heart,sparkler,sparkFollow=null,stream;
function radial(c0,c1){const[c,x]=cnv(64,64),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,c0);g.addColorStop(1,c1);x.fillStyle=g;x.fillRect(0,0,64,64);return tex(c)}
function buildFx(){const pt=radial('rgba(220,220,225,.9)','rgba(220,220,225,0)'),st=radial('rgba(255,250,220,1)','rgba(255,190,60,0)'),dtx=radial('rgba(255,255,255,1)','rgba(255,255,255,0)');
 for(let i=0;i<48;i++){const s=new T.Sprite(new T.SpriteMaterial({map:pt,transparent:true,depthWrite:false,opacity:0}));s.visible=false;scene.add(s);puffs.push({s,life:0})}
 for(let i=0;i<40;i++){const s=new T.Sprite(new T.SpriteMaterial({map:st,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false}));s.visible=false;s.scale.set(.05,.05,1);scene.add(s);sparks.push({s,life:0,v:[0,0,0]})}
 for(let i=0;i<80;i++){const s=new T.Sprite(new T.SpriteMaterial({map:dtx,transparent:true,depthWrite:false}));s.visible=false;scene.add(s);drops.push({s,life:0,p:[0,0,0],v:[0,0,0]})}
 sparkler=new T.Sprite(new T.SpriteMaterial({map:st,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false}));sparkler.visible=false;scene.add(sparkler);
 stream=mesh(new T.CylinderGeometry(.006,.004,1,6),new T.MeshLambertMaterial({color:0xffffff,transparent:true,opacity:.8}),0,0,0);stream.visible=false;
 conf=new T.InstancedMesh(new T.PlaneGeometry(.06,.09),new T.MeshBasicMaterial({side:T.DoubleSide}),320);const cols=[0xd4af37,0xf4d97c,0xc9ccd3,0xffffff,0xff3b5c];
 for(let i=0;i<320;i++){cd.push({x:0,y:-10,z:0,vx:0,vy:0,vz:0,r:Math.random()*6,vr:rnd(2,6),ph:0,t:0});conf.setColorAt(i,tc.setHex(cols[i%5]));dum.position.set(0,-10,0);dum.updateMatrix();conf.setMatrixAt(i,dum.matrix)}
 strm=new T.InstancedMesh(new T.PlaneGeometry(.035,.55),new T.MeshBasicMaterial({side:T.DoubleSide}),36);
 for(let i=0;i<36;i++){sd.push({x:0,y:-10,z:0,vx:0,vy:0,vz:0,r:Math.random()*6,vr:rnd(1,3),ph:0,t:0});strm.setColorAt(i,tc.setHex(i%3?0xd4af37:0xc9ccd3));strm.setMatrixAt(i,dum.matrix)}
 conf.frustumCulled=strm.frustumCulled=false;scene.add(conf,strm);
 const[hc,hx]=cnv(128,128);hx.fillStyle='#ff3b5c';hx.shadowColor='#ff6f91';hx.shadowBlur=18;heartPath(hx,64,22,84);heart=new T.Sprite(new T.SpriteMaterial({map:tex(hc),depthWrite:false,fog:false}));heart.visible=false;scene.add(heart)}
function puff(x,y,z,big){const p=puffs.find(q=>q.life<=0);if(!p)return;p.max=p.life=big?2.4:1.7;p.s.position.set(x+rnd(-.02,.02),y,z+rnd(-.02,.02));p.v=[rnd(-.06,.06),big?.26:.17,rnd(-.06,.06)];p.gr=big?.42:.26;p.sz=big?.1:.05;p.o=big?.42:.26;p.s.visible=true}
function drop(p,v,color,life=1.2,size=.03){const d=drops.find(q=>q.life<=0);if(!d)return;d.life=d.max=life;d.p=p.slice();d.v=v.slice();d.sz=size;d.s.material.color.set(color);d.s.scale.set(size,size,1);d.s.position.set(...p);d.s.visible=true}
// Ballistic splash from a to b, arriving in time tt.
function splash(a,b,color,n=26,tt=.32){for(let i=0;i<n;i++){const j=[rnd(-.18,.18),rnd(-.1,.18),rnd(-.18,.18)],to=V.add(b,j),v=V.mul(V.sub(to,a),1/tt);v[1]+=4.9*tt;drop(V.add(a,[rnd(-.02,.02),0,rnd(-.02,.02)]),V.add(v,[rnd(-.2,.2),rnd(-.2,.2),rnd(-.2,.2)]),color,1.4,rnd(.025,.045))}}
async function drips(h,dur,color){const t0=gt;while(gt-t0<dur){if(h.g.visible){const p=headWorld(h);drop(V.add(p,[rnd(-.09,.09),rnd(-.1,.04),rnd(-.05,.1)]),[0,rnd(-.4,0),0],color,.8,.02)}await sleep(.07)}}
function fly(o,p0,p1,dur,arc,spin,onEnd){flying.push({o,p0,p1,t:0,dur,arc,spin,onEnd});o.g.visible=true}
function streamTo(a,b,color){const d=V.sub(b,a),L=V.len(d);if(L<.01){stream.visible=false;return}const q=Q.fromTo([0,1,0],V.mul(d,1/L));const m=V.lerp(a,b,.5);stream.position.set(m[0],m[1],m[2]);stream.quaternion.set(...q);stream.scale.set(1,L,1);stream.material.color.set(color);stream.visible=true}
function confetti(cx,cz){confOn=true;for(const c of[...cd,...sd])Object.assign(c,{ph:2,x:cx+rnd(-4,4),z:cz+rnd(-4,3),y:rnd(4,7.6),vx:rnd(-.2,.2),vy:-rnd(.6,1.4),vz:rnd(-.2,.2)})}
function confLaunch(n=260){confOn=true;sfx('pop');
 for(let k=0;k<n;k++){const c=cd[confI],s=k%2?1:-1;confI=(confI+1)%cd.length;Object.assign(c,{ph:1,x:s*3+rnd(-.1,.1),y:1.6,z:-11.75,vx:rnd(-2.4,2.4)-s*.5,vy:rnd(8.2,10.6),vz:rnd(1.2,4.6)})}
 if(n>150)for(const c of sd){const s=Math.random()<.5?1:-1;Object.assign(c,{ph:1,x:s*3,y:1.6,z:-11.75,vx:rnd(-2,2)-s*.4,vy:rnd(8.5,10.8),vz:rnd(1.5,4.8)})}}
function updConf(dt){if(!confOn)return;let any=false;
 const step=(c,i,M,isS)=>{
  if(c.ph===1){c.vy-=9.8*dt;const d=1-.3*dt;c.vx*=d;c.vz*=d;c.x+=c.vx*dt;c.y+=c.vy*dt;c.z+=c.vz*dt;c.r+=c.vr*dt*3;if(c.y>7.7){c.y=7.7;c.vy=Math.min(c.vy,0)}if(c.vy<-1.1){c.ph=2;c.vy=-rnd(.6,1.25)*(isS?.7:1);c.vx*=.2;c.vz*=.25}}
  else if(c.ph===2){c.r+=c.vr*dt;c.x+=(c.vx+Math.sin(c.r*1.3)*.25)*dt;c.z+=c.vz*dt;c.y+=c.vy*dt;const f=floorAt(c.x,c.z);if(c.y<=f+.01){c.y=f+.006;c.ph=3;c.t=gt+rnd(14,22)}}
  else if(c.ph===3&&gt>c.t)c.ph=0;
  if(c.ph===0){dum.position.set(0,-10,0);dum.scale.set(0,0,0)}
  else{any=true;dum.position.set(c.x,c.y,c.z);dum.scale.set(1,1,1);if(c.ph===3)dum.rotation.set(-Math.PI/2,0,c.r);else if(isS)dum.rotation.set(Math.sin(c.r)*.6,c.r*1.5,Math.cos(c.r*.7)*.5);else dum.rotation.set(c.r,c.r*.7,0)}
  dum.updateMatrix();M.setMatrixAt(i,dum.matrix)};
 for(let i=0;i<cd.length;i++)step(cd[i],i,conf,false);for(let i=0;i<sd.length;i++)step(sd[i],i,strm,true);
 conf.instanceMatrix.needsUpdate=strm.instanceMatrix.needsUpdate=true;if(!any){confOn=false;dum.scale.set(1,1,1)}}
function confettiOff(){for(const c of cd)c.ph=0;for(const c of sd)c.ph=0;confOn=true;updConf(0)}
function updFx(dt){
 for(const p of puffs)if(p.life>0){p.life-=dt;if(p.life<=0){p.s.visible=false;continue}const k=p.life/p.max;p.s.position.x+=p.v[0]*dt;p.s.position.y+=p.v[1]*dt;p.s.position.z+=p.v[2]*dt;p.sz+=p.gr*dt;p.s.scale.set(p.sz,p.sz,1);p.s.material.opacity=p.o*k}
 for(const d of drops)if(d.life>0){d.life-=dt;if(d.life<=0||d.p[1]<.01){d.life=0;d.s.visible=false;continue}d.v[1]-=9.8*dt;for(let i=0;i<3;i++)d.p[i]+=d.v[i]*dt;d.s.position.set(d.p[0],d.p[1],d.p[2]);d.s.material.opacity=Math.min(1,d.life/d.max*2)*.85}
 for(let i=flying.length-1;i>=0;i--){const f=flying[i];f.t+=dt;const k=Math.min(1,f.t/f.dur),p=V.lerp(f.p0,f.p1,k);p[1]+=f.arc*4*k*(1-k);f.o.g.position.set(p[0],p[1],p[2]);f.o.wp=p;f.o.g.rotation.x+=f.spin*dt;f.o.g.rotation.z+=f.spin*.6*dt;if(k>=1){flying.splice(i,1);if(f.onEnd)f.onEnd()}}
 if(sparkFollow){const p=sparkFollow();sparkler.position.set(p[0],p[1],p[2])}
 if(sparkler.visible){const s=.18+Math.random()*.14;sparkler.scale.set(s,s,1);for(let i=0;i<3;i++){const q=sparks.find(o=>o.life<=0);if(!q)break;q.life=rnd(.25,.5);q.s.position.copy(sparkler.position);q.v=[rnd(-1.4,1.4),rnd(-.2,1.6),rnd(-1.4,1.4)];q.s.visible=true}}
 for(const q of sparks)if(q.life>0){q.life-=dt;if(q.life<=0){q.s.visible=false;continue}q.v[1]-=4*dt;q.s.position.x+=q.v[0]*dt;q.s.position.y+=q.v[1]*dt;q.s.position.z+=q.v[2]*dt}
 updConf(dt);updPS(PF,dt);updPS(PS,dt);updPS(PC,dt);updPS(PLED,dt);
