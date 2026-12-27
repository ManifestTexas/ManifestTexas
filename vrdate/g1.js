
{
/* ===== 0. Guard and helpers ===== */
const $=s=>document.querySelector(s);
if(!window.THREE){$('#ldmsg').textContent="Couldn't load the 3D engine. Check your connection and reload.";throw new Error('THREE missing');}
const T=THREE,TAU=Math.PI*2,CANCEL={cancel:1};
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const lerp=(a,b,t)=>a+(b-a)*t;
const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
const smooth=t=>t*t*(3-2*t);
const rnd=(a,b)=>a+Math.random()*(b-a);
const pick=a=>a[Math.floor(Math.random()*a.length)];
const mod=(n,m)=>((n%m)+m)%m;
const lerpA=(a,b,t)=>a+(mod(b-a+Math.PI,TAU)-Math.PI)*t;
const L3=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
let seed=11;const sr=()=>(seed=seed*16807%2147483647)/2147483647;
const fmt=s=>{s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const hex=c=>parseInt(c.slice(1),16);
const onLive=/manifest-?texas/i.test(location.hostname);
const liveHost=()=>{try{const v=localStorage.getItem('mtl:admin');return!!(v&&v.length>4)}catch(e){return false}};

/* ===== 1. Game data ===== */
const SKIN=['#f6d7c3','#e8b896','#c98e62','#a26a42','#7a4a2c','#4e2f1c'];
const HAIR=[['short','Short'],['buzz','Buzz'],['curly','Curly'],['long','Long'],['bun','Bun'],['pony','Ponytail'],['braids','Braids']];
const HAIRC=['#151112','#4a2c1a','#8a5a2b','#e2c07a','#a8321e','#d9d9de','#ff6fb1'];
const OUTFIT=[['tee','Tee and jeans'],['dress','Going-out dress'],['western','Western'],['festival','Festival fit']];
const OUTC=['#111114','#c9ccd3','#d4af37','#c4222f','#2346c9','#1f8a5b','#ff5fa2','#f2f2f2'];
const ACC=[['none','None'],['hat','Cowboy hat'],['shades','Shades'],['glow','Glow necklace']];
const SMOKE=[['none',"Doesn't smoke"],['cig','Cigarettes'],['cigar','Cigars']];
// method: how the bartender makes it. src: colour of the bottle it pours from.
const DRINKS=[
 {id:'ranch',name:'Ranch Water',c:'#e6f4e2',glass:'highball',method:'pour',src:'#cfe3d4',alc:true,price:12,garnish:'lime'},
 {id:'marg',name:'Margarita',c:'#d6ef6a',glass:'marg',method:'shake',src:'#e9eedb',alc:true,price:14,garnish:'salt'},
 {id:'sour',name:'Whiskey Sour',c:'#e8a83e',glass:'rocks',method:'shake',src:'#9a5a1c',alc:true,price:14,garnish:'lime'},
 {id:'lager',name:'Lager',c:'#f2c14e',glass:'pint',method:'tap',alc:true,price:8,garnish:'foam'},
 {id:'water',name:'Sparkling Water',c:'#e3f4ff',glass:'highball',method:'pour',src:'#9fd3f0',alc:false,price:4,garnish:'lime'},
 {id:'vmarg',name:'Virgin Margarita',c:'#c9ec7a',glass:'marg',method:'shake',src:'#c9ec7a',alc:false,price:9,garnish:'salt'},
 {id:'lemon',name:'Lemonade',c:'#f7ec8a',glass:'highball',method:'pour',src:'#f2e27a',alc:false,price:6,garnish:'straw'},
 {id:'cola',name:'Cola',c:'#3d1f12',glass:'highball',method:'pour',src:'#2a140b',alc:false,price:5,garnish:'straw'}
];
const BOTTLES=[{id:'champ',name:'Champagne',c:'#f3e2a0',price:300,alc:true},{id:'teq',name:'Tequila',c:'#ece6cf',price:350,alc:true},{id:'vodka',name:'Vodka',c:'#e8f1ff',price:300,alc:true},{id:'whiskey',name:'Whiskey',c:'#c27a2c',price:350,alc:true},{id:'cider',name:'Sparkling Cider',c:'#f0c96a',price:90,alc:false}];
const FAVB={ranch:'teq',marg:'teq',sour:'whiskey',lager:'champ',water:'cider',vmarg:'cider',lemon:'cider',cola:'cider'};
const VIBES={chill:{n:'Chill',s:'Easy',k:.65},party:{n:'Party animal',s:'Normal',k:1},high:{n:'High maintenance',s:'Hard',k:1.45}};
const NAMES={m:['Marcus','Diego','Jalen','Cody','Andre','Mateo','Tyler','Isaiah'],f:['Sofia','Jasmine','Brianna','Lexi','Camila','Raven','Maya','Destiny']};
const DEF={m:{hair:'short',outfit:'tee',outfitColor:'#111114'},f:{hair:'long',outfit:'dress',outfitColor:'#d4af37'}};
const cfg={id:'13',L:'',fit:'own',gender:'f',name:'Sofia',skin:'#c98e62',hair:'long',hairColor:'#151112',outfit:'dress',outfitColor:'#d4af37',acc:'none',drink:'ranch',smoke:'none',vibe:'party'};
let myLook={id:'10',L:'',gender:'m',skin:'#a26a42',hair:'short',hairColor:'#151112',outfit:'tee',outfitColor:'#111114',acc:'chain'};
const drinkOf=id=>DRINKS.find(d=>d.id===id)||DRINKS[0],bottleOf=id=>BOTTLES.find(b=>b.id===id)||BOTTLES[0];
const pron=()=>cfg.gender==='m'?{s:'he',o:'him'}:{s:'she',o:'her'};
const itemName=i=>i==='cigar'?'cigar':'cigarette';
const SHOW_LEN=240;
const SPOT={floor:{p:[.9,-5.6],d:[2,-5.6],f:[1.4,-14]},bar:{p:[7.62,2.4],d:[7.62,3.5],f:[9.6,2.95]},rest:{p:[-10,3.3],d:[-10.6,2.5],f:[-12.5,3.3]},patio:{p:[-5.9,20.1],d:[-5,20.7],f:[-8,21.3]},vip:{p:[9.4,-7.6],d:[9.4,-6.6],f:[3,-13]}};
const ENTRY={patio:[[.3,13.6],[.2,15.5],[-.4,17.6],[-3.2,18.6]],vip:[[9.9,-2.4],[9.9,-4.5]]};
const HUB=[1.4,.8],HUBD=[2.3,1.1];
const TRASH=[{x:6.4,z:1.6,zone:'bar'},{x:3.3,z:.3,zone:'floor'},{x:-9.4,z:1.1,zone:'rest'},{x:-10.4,z:17.6,zone:'patio',via:[[-6.6,18.5]]},{x:9.05,z:-4.4,zone:'vip'}];
const LINES={
 thirst:()=>["I'm so thirsty right now.","Can we grab a drink?",`I could really go for a ${drinkOf(cfg.drink).name} right now.`,"Babe. Drinks. Please."],
 bladder:()=>["I need the restroom. Like, now.","Walk me to the restroom?","Where's the restroom in this place?","I should not have had that last drink."],
 fun:()=>["Are we gonna dance or what?","This is my song, dance with me!","I'm kinda bored just standing here.","Come on, move a little!"],
 happy:()=>["This show is insane!","I'm having the best time.","This DJ is going off.","Manifest knows how to throw a show.","So glad you brought me."],
 rest:()=>["Okay, I feel so much better.","Thanks for walking me. You're sweet.","Much better. Where were we?"],
 tell:{thirst:"I've been dying of thirst all night and you didn't even notice.",bladder:"I asked you to walk me to the restroom. Like three times.",fun:"I came here to dance. You just stood there."},
 short:{thirst:'No drinks.',bladder:'No restroom run.',fun:'No dancing.',drink:'A drink to the face.',cup:'A cup to the head.'}
};
const NPCS=[
 {nick:'Jess',look:{id:'21',gender:'f',skin:'#e8b896',hair:'curly',hairColor:'#4a2c1a',outfit:'festival',outfitColor:'#ff5fa2',acc:'glow'},pos:[-7.6,19.6],smokes:'cig',lines:["Okay, who else drove in from San Marcos for this?","That last drop had me screaming.","Anybody got a lighter?"]},
 {nick:'Big Mike',look:{id:'gmike',gender:'m',skin:'#7a4a2c',hair:'buzz',hairColor:'#151112',outfit:'western',outfitColor:'#2346c9',acc:'hat'},pos:[-8.6,20.9],smokes:'cigar',lines:["Been coming to Manifest shows for years. Never miss one.","Cigar weather tonight.","Y'all good? Stay hydrated out there."]},
 {nick:'Lupe',look:{id:'19',gender:'f',skin:'#c98e62',hair:'long',hairColor:'#151112',outfit:'tee',outfitColor:'#c4222f',acc:'shades'},pos:[-7.9,22.1],smokes:'cig',lines:["The bass in there is unreal.","Came for the opener, staying all night.","Love your fit, by the way."]},
 {nick:'Tre',look:{id:'32',gender:'m',skin:'#4e2f1c',hair:'braids',hairColor:'#151112',outfit:'tee',outfitColor:'#f2f2f2',acc:'chain'},pos:[-6.4,22.3],smokes:'none',lines:["I don't smoke, I'm out here for the conversation.","Who's on after this?","Austin always shows up."]}
];
const GAMES=[{id:'poi',name:'LED poi',sub:'Trace the light to the beat',c:'#29d3ff'},{id:'hanky',name:'Spinning hanky',sub:'Spin it, toss it, catch it',c:'#ff2e88'},{id:'show',name:'Run the show',sub:'CO2, pyro and lasers on cue',c:'#ff7a1a'},{id:'kandi',name:'Kandi trade',sub:'Peace, love, unity, respect',c:'#7dff4a'}];
const PADS=[['co2','CO2','#c9e8ff'],['confetti','Confetti','#f4d97c'],['pyro','Pyro','#ff7a1a'],['lasers','Lasers','#2bff6a'],['sparks','Sparks','#fff1b0'],['blind','Blinders','#ffffff']];
const QUICK=['Hey, what\'s up?','Where y\'all from?','This show is crazy','Who\'s up next?','First Manifest show?'];

/* ===== 2. Renderer and materials ===== */
const canvas=$('#c'),coarse=matchMedia('(pointer:coarse)').matches,reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.setSize(innerWidth,innerHeight,false);
const scene=new T.Scene();scene.background=new T.Color(0x050407);scene.fog=new T.FogExp2(0x07050b,.027);
const camera=new T.PerspectiveCamera(60,innerWidth/innerHeight,.03,140);
const rig=new T.Group();rig.add(camera);scene.add(rig);
const mc=new Map(),METAL=new Set([0xc9ccd3,0xb9bcc4,0x777780,0x55555e,0xd4af37,0x9a9ca4,0x45474f]);
const lam=(c,o)=>{const k='L'+c+(o?JSON.stringify(o):'');if(!mc.has(k))mc.set(k,new T.MeshStandardMaterial(Object.assign({color:c,roughness:METAL.has(c)?.26:.62,metalness:METAL.has(c)?.9:0,envMapIntensity:METAL.has(c)?1.1:.55},o)));return mc.get(k)};
const bas=(c,o)=>{const k='B'+c+(o?JSON.stringify(o):'');if(!mc.has(k)){const m=new T.MeshBasicMaterial(Object.assign({color:c},o));if(c===0xd4af37)m.color.setRGB(2.3,1.35,.42);mc.set(k,m)}return mc.get(k)};   // (the gold lines are light strips)
const box=(w,h,d)=>new T.BoxGeometry(w,h,d);
function mesh(g,m,x=0,y=0,z=0,p=scene){const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o}
const glowMat=new T.MeshBasicMaterial({color:0x29d3ff}),emberMat=new T.MeshBasicMaterial({color:0xff7a1a});
const mtx=new T.Matrix4(),one=new T.Vector3(1,1,1),zero=new T.Vector3(0,0,0),tv=new T.Vector3(),tc=new T.Color();
function cnv(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')]}
function tex(c){const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
function neon(lines,glow,o={}){const w=o.w||512,h=o.h||160,[c,x]=cnv(w,h);x.textAlign='center';x.textBaseline='middle';const n=lines.length;
 lines.forEach((ln,i)=>{const fs=(o.fs&&o.fs[i])||h/n*.7;x.font=`${fs}px Anton, Impact, sans-serif`;const y=h*(i+.5)/n;x.shadowColor=glow;x.shadowBlur=fs*.4;x.fillStyle=glow;for(let k=0;k<3;k++)x.fillText(ln,w/2,y,w-20);x.shadowBlur=0;x.fillStyle=(o.core&&o.core[i])||'#fff';x.fillText(ln,w/2,y,w-20)});return tex(c)}
function sign(t,w,h,x,y,z,ry=0){const m=mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,color:new T.Color(1.35,1.35,1.35),transparent:true,depthWrite:false,fog:false}),x,y,z);m.rotation.y=ry;return m}

/*MATH*/
/* ===== 3. Math: plain-array vectors and quaternions, two-bone IK ===== */
const V={
  add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],
  sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],
  mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],
  dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
  cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
  len:a=>Math.hypot(a[0],a[1],a[2]),
  norm:a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},
  lerp:(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t],
  // same rotation as an Object3D's rotation.y
  rotY:(a,r)=>{const c=Math.cos(r),s=Math.sin(r);return[a[0]*c+a[2]*s,a[1],-a[0]*s+a[2]*c]}
};
const Q={
  id:()=>[0,0,0,1],
  mul:(a,b)=>[
    a[0]*b[3]+a[3]*b[0]+a[1]*b[2]-a[2]*b[1],
    a[1]*b[3]+a[3]*b[1]+a[2]*b[0]-a[0]*b[2],
    a[2]*b[3]+a[3]*b[2]+a[0]*b[1]-a[1]*b[0],
    a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]],
  inv:q=>[-q[0],-q[1],-q[2],q[3]],
  axis:(x,y,z,ang)=>{const s=Math.sin(ang/2);return[x*s,y*s,z*s,Math.cos(ang/2)]},
  // XYZ order, matching three.js Euler
  euler:(x,y,z)=>Q.mul(Q.mul(Q.axis(1,0,0,x),Q.axis(0,1,0,y)),Q.axis(0,0,1,z)),
  rot:(q,v)=>{const[x,y,z,w]=q;
    const ix=w*v[0]+y*v[2]-z*v[1],iy=w*v[1]+z*v[0]-x*v[2],iz=w*v[2]+x*v[1]-y*v[0],iw=-x*v[0]-y*v[1]-z*v[2];
    return[ix*w+iw*-x+iy*-z-iz*-y,iy*w+iw*-y+iz*-x-ix*-z,iz*w+iw*-z+ix*-y-iy*-x]},
  fromTo:(a,b)=>{let r=V.dot(a,b)+1,q;
    if(r<1e-6)q=Math.abs(a[0])>Math.abs(a[2])?[-a[1],a[0],0,0]:[0,-a[2],a[1],0];
    else{const c=V.cross(a,b);q=[c[0],c[1],c[2],r]}
    const l=Math.hypot(q[0],q[1],q[2],q[3]);return[q[0]/l,q[1]/l,q[2]/l,q[3]/l]}
};
const DOWN=[0,-1,0];
// Two-bone IK. Bones point down -Y at rest. root, target and pole are in the parent's space.
// Returns [upper rotation, lower rotation relative to upper].
function ik2(root,target,pole,a,b){
  let v=V.sub(target,root),d=V.len(v);
  v=d>1e-6?V.mul(v,1/d):[0,-1,0];
  d=clamp(d,Math.abs(a-b)+1e-3,a+b-1e-3);
  const A=Math.acos(clamp((a*a+d*d-b*b)/(2*a*d),-1,1));
  let p=V.sub(pole,V.mul(v,V.dot(pole,v)));
  if(V.len(p)<1e-5)p=Math.abs(v[2])<.9?[0,0,1]:[1,0,0];
  p=V.norm(p);
  const u=V.add(V.mul(v,Math.cos(A)),V.mul(p,Math.sin(A)));
  const qU=Q.fromTo(DOWN,u);
  const f=V.norm(V.sub(V.mul(v,d),V.mul(u,a)));
  const qL=Q.fromTo(DOWN,Q.rot(Q.inv(qU),f));
  return[qU,qL];
}
/* Character space helpers. Root: feet on the floor, facing +z. Hips at HIPS_Y, spine above the hips. */
const L_UA=.28,L_FA=.30,L_TH=.42,L_SH=.415,SPINE_Y=.04,HIPS_Y=.92;
function toSpine(h,w){
  let v=[(w[0]-h.pos.x)/h.sc,(w[1]-h.rootY)/h.sc,(w[2]-h.pos.z)/h.sc];
  v=V.rotY(v,-h.yaw);v[1]-=h.hipsY;v=Q.rot(Q.inv(h.qHips),v);
  v[1]-=SPINE_Y;return Q.rot(Q.inv(h.qSpine),v);
}
function fromSpine(h,v){
  v=Q.rot(h.qSpine,v);v[1]+=SPINE_Y;v=Q.rot(h.qHips,v);v[1]+=h.hipsY;v=V.rotY(v,h.yaw);
  return[h.pos.x+v[0]*h.sc,h.rootY+v[1]*h.sc,h.pos.z+v[2]*h.sc];
}
function handSpine(h,i){const a=h.arms[i];return V.add(a.s,Q.rot(a.qS,V.add([0,-L_UA,0],Q.rot(a.qE,[0,-L_FA,0]))))}
const handWorld=(h,i)=>fromSpine(h,handSpine(h,i));
const headWorld=h=>fromSpine(h,[0,.76,.06]);
const shoulderWorld=(h,i)=>fromSpine(h,h.arms[i].s.slice());
// World point of a point on a prop held in arm i (local is in the prop's frame).
function propPoint(h,i,obj,local=[0,0,0]){return V.add(handWorld(h,i),V.mul(V.rotY(Q.rot(armD(h,i),V.add(obj.off,local)),h.yaw),h.sc))}
// Where the hand must go so a point on a held prop lands on dest, given the prop's orientation D.
function pointFor(h,i,D,obj,local,dest){return V.sub(dest,V.mul(V.rotY(Q.rot(D,V.add(obj.off,local)),h.yaw),h.sc))}
/*MATH-END*/

// a real bottle: base, shoulder, neck
function bottleGeo(r=.041,h=.30,sh=.62,nk=.0145){const P=[[0,0],[r*.9,0],[r,.008],[r,h*sh],[r*.86,h*(sh+.07)],[nk*1.5,h*(sh+.17)],[nk,h*(sh+.22)],[nk,h*.965],[nk*1.25,h*.968],[nk*1.25,h],[0,h]].map(p=>new T.Vector2(...p)),g=new T.LatheGeometry(P,16);g.translate(0,-.12,0);return g}
/* ===== 4. Characters: rig, poses and animation ===== */
const G={
 pelvis:new T.CapsuleGeometry(.1,.14,4,10),torso:new T.CapsuleGeometry(.16,.36,4,12),
 uarm:new T.CapsuleGeometry(.052,.2,4,8),farm:new T.CapsuleGeometry(.045,.21,4,8),sleeve:new T.CapsuleGeometry(.062,.1,3,8),hand:new T.SphereGeometry(.05,10,8),
 thigh:new T.CapsuleGeometry(.078,.27,4,8),shin:new T.CapsuleGeometry(.064,.29,4,8),shorts:new T.CapsuleGeometry(.09,.12,3,8),shoe:box(.11,.075,.22),boot:box(.115,.18,.23),
 head:new T.SphereGeometry(.14,18,14),eye:new T.SphereGeometry(.019,8,6),brow:box(.055,.013,.014),mouth:box(.05,.013,.012),neck:new T.CylinderGeometry(.05,.056,.12,8),
 cap:new T.SphereGeometry(.153,18,10,0,TAU,0,Math.PI*.5),buzz:new T.SphereGeometry(.146,16,8,0,TAU,0,Math.PI*.5),curl:new T.SphereGeometry(.058,8,6),bun:new T.SphereGeometry(.075,10,8),
 back:new T.CapsuleGeometry(.125,.26,4,10),tail:new T.CapsuleGeometry(.045,.22,4,6),braid:new T.CapsuleGeometry(.03,.32,3,6),dress:new T.CylinderGeometry(.17,.34,.62,16),
 brim:new T.CylinderGeometry(.27,.27,.016,22),crown:new T.CylinderGeometry(.115,.14,.15,16),shades:box(.215,.048,.02),ring:new T.TorusGeometry(.115,.012,6,24),buckle:box(.075,.05,.02),
 phones:new T.TorusGeometry(.155,.02,6,16,Math.PI),ear:new T.CylinderGeometry(.045,.045,.04,10),
 cig:new T.CylinderGeometry(.006,.006,.085,6),cigar:new T.CylinderGeometry(.013,.015,.13,8),tip:new T.SphereGeometry(.011,6,4),
 bBody:bottleGeo(),bNeck:new T.CylinderGeometry(.0165,.0165,.045,12),lime:new T.CylinderGeometry(.022,.022,.006,10,1,false,0,Math.PI),
 ice:box(.02,.02,.02),straw:new T.CylinderGeometry(.003,.003,.2,6)
};
function hair(head,st,m){
 const c=mesh(st==='buzz'?G.buzz:G.cap,m,0,.012,-.004,head);c.rotation.x=-.55;if(st!=='buzz')c.scale.set(1.02,.95,1.05);
 if(st==='curly'){for(let i=0;i<10;i++){const a=i/10*TAU+.3,el=i%2?.55:.9,x=Math.sin(a)*Math.sin(el)*.15,y=Math.cos(el)*.15+.03,z=Math.cos(a)*Math.sin(el)*.15-.02;if(z>.06&&y<.13)continue;mesh(G.curl,m,x,y,z,head)}mesh(G.curl,m,0,.16,-.02,head)}
 if(st==='long'){const b=mesh(G.back,m,0,-.15,-.075,head);b.scale.set(1.15,1,.55)}
 if(st==='bun')mesh(G.bun,m,0,.14,-.08,head);
 if(st==='pony'){const t=mesh(G.tail,m,0,-.04,-.17,head);t.rotation.x=.55}
 if(st==='braids')for(const s of[1,-1]){const b=mesh(G.braid,m,s*.1,-.2,-.05,head);b.rotation.z=s*.08}
}
function newPose(){return{hand:[[.23,-.065,.05],[-.23,-.065,.05]],pole:[[.3,0,-1],[-.3,0,-1]],foot:[[.1,.065,.02],[-.1,.065,.02]],fpitch:[0,0],tilt:[0,0],
 hipsY:0,hipsRY:0,hipsRZ:0,spineRX:0,spineRY:0,spineRZ:0,headRX:0,headRY:0,shrug:0,rate:10}}
const SCALARS=['hipsY','hipsRY','hipsRZ','spineRX','spineRY','spineRZ','headRX','headRY','shrug'];
function makeHuman(o){
 const f=o.gender==='f',sc=o.scale||(f?.95:1),out=o.outfit;
 const g=new T.Group();g.scale.setScalar(sc);
 const hips=new T.Group();hips.position.y=HIPS_Y;g.add(hips);
 const spine=new T.Group();spine.position.y=SPINE_Y;hips.add(spine);
 const skin=lam(o.skin),top=lam(o.outfitColor),hairM=lam(o.hairColor);
 const pantsC=out==='western'?0x27365a:out==='festival'?0x121216:0x2c3c5e,pants=lam(pantsC),bare=out==='dress'||out==='festival';
 const legM=bare?skin:pants,shoeM=lam(out==='western'?0x4a2a16:out==='dress'?0x121212:0xe8e8ee);
 mesh(G.pelvis,out==='dress'?top:out==='festival'?pants:legM,0,-.02,0,hips).rotation.z=Math.PI/2;
 const tor=mesh(G.torso,top,0,.29,0,spine);if(f)tor.scale.set(.9,1,.86);
 if(out==='dress')mesh(G.dress,top,0,.03,0,hips);
 if(out==='western')mesh(G.buckle,lam(0xd4af37,{emissive:0x3a2a00}),0,.03,f?.14:.155,hips);
 const sw=f?.2:.215,upperM=out==='western'?top:skin;
 const arms=[1,-1].map(sd=>{
  const S=new T.Group();S.position.set(sd*sw,.51,0);spine.add(S);
  mesh(G.uarm,upperM,0,-.14,0,S);if(out==='tee')mesh(G.sleeve,top,0,-.06,0,S);
  const E=new T.Group();E.position.y=-L_UA;S.add(E);mesh(G.farm,upperM,0,-.14,0,E);
  const H=new T.Group();H.position.y=-L_FA;E.add(H);if(!o.simple)mesh(G.hand,skin,0,0,0,H).scale.set(.9,1.1,.8);
  const grip=new T.Group();H.add(grip);
  return{sd,S,E,H,grip,s:[sd*sw,.51,0],qS:Q.id(),qE:Q.id(),prop:null};
 });
 const legs=[1,-1].map(sd=>{
  const Tg=new T.Group();Tg.position.set(sd*.095,-.03,0);hips.add(Tg);mesh(G.thigh,legM,0,-.21,0,Tg);
  if(out==='festival')mesh(G.shorts,pants,0,-.08,0,Tg);
  const K=new T.Group();K.position.y=-L_TH;Tg.add(K);mesh(G.shin,legM,0,-.207,0,K);
  const shoe=o.simple?null:mesh(out==='western'?G.boot:G.shoe,shoeM,sd*.1,.04,.06,g);
  return{sd,T:Tg,K,shoe,shoeY:out==='western'?.025:-.028,hp:[sd*.095,-.03,0]};
 });
 if(!o.simple)mesh(G.neck,skin,0,.66,0,spine);
 const head=new T.Group();head.position.y=.78;spine.add(head);mesh(G.head,skin,0,0,0,head);
 const h={g,hips,spine,head,arms,legs,sc,pos:{x:0,z:0},yaw:0,yawT:0,state:'idle',after:'idle',t:Math.random()*9,t0b:Math.random()*6,path:[],speed:2.3,onArrive:null,
  face:'happy',style:Math.floor(Math.random()*3),danceK:1,talk:0,baseY:0,gy:0,rootY:0,hipsY:HIPS_Y,qHips:Q.id(),qSpine:Q.id(),walkPh:0,
  pose:newPose(),tp:newPose(),ov:{hand:[null,null],tilt:[null,null]},held:null,smoking:false,smokeT:0,sip0:0,nextSip:0};
 if(!o.simple){const eM=lam(0x0d0b0c);mesh(G.eye,eM,.048,.02,.126,head);mesh(G.eye,eM,-.048,.02,.126,head);
  h.browA=mesh(G.brow,hairM,.05,.07,.128,head);h.browB=mesh(G.brow,hairM,-.05,.07,.128,head);h.mouth=mesh(G.mouth,lam(0x6a2427),0,-.058,.13,head)}
 hair(head,o.hair,hairM);
 if(o.acc==='hat'){const hm=lam(o.outfitColor==='#111114'?0x141414:0x7a5532);mesh(G.brim,hm,0,.105,-.005,head).rotation.x=-.12;mesh(G.crown,hm,0,.18,-.015,head).rotation.x=-.12}
 if(o.acc==='shades')mesh(G.shades,lam(0x070707),0,.026,.138,head);
 if(o.acc==='glow'){const r=mesh(G.ring,glowMat,0,.6,0,spine);r.rotation.x=Math.PI/2+.25;r.scale.set(1,1.15,1)}
 if(o.acc==='chain'){const r=mesh(G.ring,lam(0xd4af37,{emissive:0x4a3500}),0,.57,.03,spine);r.rotation.x=Math.PI/2+.45;r.scale.set(.95,1.25,1)}
 if(o.acc==='phones'){const pm=lam(0x18181c);mesh(G.phones,pm,0,0,0,head);mesh(G.ear,pm,.148,0,0,head).rotation.z=Math.PI/2;mesh(G.ear,pm,-.148,0,0,head).rotation.z=Math.PI/2}
 folk(h,o);return h;
}
function setFace(h,f){if(!h.browA||h.face===f)return;h.face=f;const r=f==='mad'?.45:f==='meh'?-.18:0,y=f==='mad'?.058:f==='meh'?.066:.072;h.browA.rotation.z=r;h.browB.rotation.z=-r;h.browA.position.y=h.browB.position.y=y;h.mouthS=f==='mad'?[.8,.7]:f==='meh'?[1,1]:[1.45,1.7]}
const gyAt=(x,z)=>(x>8&&x<11.8&&z>-10.4&&z<-4)?.35:(x>9.1&&x<10.7&&z>=-4&&z<-3.5)?.17:0;
function moveHuman(h,dt){
 if(h.path.length){const[tx,tz]=h.path[0],dx=tx-h.pos.x,dz=tz-h.pos.z,d=Math.hypot(dx,dz),st=h.speed*dt;
  if(d<=st){h.pos.x=tx;h.pos.z=tz;h.path.shift();if(!h.path.length){h.state=h.after;const cb=h.onArrive;h.onArrive=null;if(cb)cb()}}
  else{h.pos.x+=dx/d*st;h.pos.z+=dz/d*st;h.yawT=Math.atan2(dx,dz);h.state='walk'}}
 h.yaw=lerpA(h.yaw,h.yawT,1-Math.exp(-dt*9));h.gy=lerp(h.gy,gyAt(h.pos.x,h.pos.z),1-Math.exp(-dt*12));h.rootY=h.baseY+h.gy+(h.hop||0);
 h.g.position.set(h.pos.x,h.rootY,h.pos.z);h.g.rotation.y=h.yaw;
}
function walk(h,pts,after='idle',speed=2.3){return new Promise(res=>{h.path=pts.filter(Boolean).map(p=>[p[0],p[1]]);h.after=after;h.speed=speed;h.onArrive=res;if(!h.path.length){h.onArrive=null;res()}})}
function place(h,p,yaw){h.pos.x=p[0];h.pos.z=p[1];h.path=[];h.onArrive=null;if(h.state==='walk')h.state=h.after||'idle';if(yaw!==undefined)h.yaw=h.yawT=yaw;h.gy=gyAt(p[0],p[1]);h.rootY=h.baseY+h.gy;h.g.position.set(p[0],h.rootY,p[1])}
function faceTo(h,x,z){h.yawT=Math.atan2(x-h.pos.x,z-h.pos.z)}

// Hand targets live in spine space (x to the character's left, y up from the hip joint, z forward).
const REST=sd=>[sd*.245,-.035,.085],REST_P=sd=>[sd*.3,0,-1];
const HOLD=[-.13,.30,.25],HOLD_P=[-.3,-1,-.6],SIP=[-.05,.70,.19],SIP_P=[-.6,-1,.3];
const SMOKE_LOW=[.16,.2,.23],SMOKE_LOW_P=[.3,-1,-.5],SMOKE_DRAG=[.05,.71,.15],SMOKE_DRAG_P=[.4,-1,.1];
const CROSS=[[-.1,.31,.24],[.1,.27,.22]],CROSS_P=[[1,-1,.4],[-1,-1,.4]];
const HIP=sd=>[sd*.19,.06,0],HIP_P=sd=>[sd,0,-.4];
const UP=sd=>[sd*.25,1.0,.1],UP_P=sd=>[sd,0,-.3];
const FACE=sd=>[sd*.09,.72,.25],FACE_P=sd=>[sd,-.6,-.2];
const CALM=new Set(['idle','watch','walk','wait','cross']);
const SMOKE_D=Q.fromTo([0,1,0],V.norm([.35,0,1]));
function armD(h,i){
 if(h.ov.tilt[i])return h.ov.tilt[i];
 if(i===1&&h.held)return Q.axis(1,0,0,-h.pose.tilt[1]);
 if(i===0&&h.smoking)return SMOKE_D;
 return[0,0,0,1];
}
function sipS(h){if(!h.sip0)return 0;const p=(gt-h.sip0)/1.9;return p<.3?smooth(p/.3):p<.65?1:Math.max(0,1-smooth((p-.65)/.35))}
function dragS(h){return Math.pow(Math.max(0,Math.sin(h.t*.7+2.3)),12)}
function targetPose(h,ms,dt){
 const T=h.tp,t=h.t,e=ms.energy,ph=ms.phase,pu=(1-ph)**3,gb=ms.gbeat,st=h.state;
 const arm=(i,p,pole)=>{T.hand[i]=p;T.pole[i]=pole};h.hop=0;
 arm(0,REST(1),REST_P(1));arm(1,REST(-1),REST_P(-1));
 T.foot[0]=[.1,.065,.02];T.foot[1]=[-.1,.065,.02];T.fpitch[0]=T.fpitch[1]=0;T.tilt[0]=T.tilt[1]=0;
 T.hipsY=0;T.hipsRY=0;T.hipsRZ=0;T.spineRX=Math.sin(t*1.3)*.012;T.spineRY=0;T.spineRZ=0;T.headRX=0;T.headRY=0;T.shrug=0;T.rate=10;
 switch(st){
  case 'walk':{
   h.walkPh+=dt*TAU*h.speed/1.1;const w=h.walkPh;
   for(let i=0;i<2;i++){const sd=i?-1:1,q=w+(i?Math.PI:0),s=Math.sin(q),c=Math.cos(q);
    T.foot[i]=[sd*.1,.065+Math.max(0,c)*.1,.02+s*.27];T.fpitch[i]=c>0?.25*c:0;
    arm(i,[sd*.23,-.055+Math.abs(s)*.03,.06-s*.17],REST_P(sd))}
   T.hipsY=-.035*Math.abs(Math.sin(w));T.spineRY=Math.sin(w)*.06;T.hipsRY=-Math.sin(w)*.05;T.spineRX=.04;T.rate=16;break}
  case 'watch':case 'idle':case 'wait':{
   const w=st==='watch'?1:.4;T.headRX=-.1*pu*e*w;T.hipsY=-.012*pu*e*w;T.hipsRZ=Math.sin(t*.45+h.t0b)*.03;T.spineRZ=-T.hipsRZ*.7;
   T.foot[0][2]+=Math.max(0,-T.hipsRZ)*1.5;T.foot[1][2]+=Math.max(0,T.hipsRZ)*1.5;
   // nobody stands like a statue: weight on one leg, a hand on the hip, hands together, arms folded for a while, a look around
   if(st==='idle'&&!h.held&&!h.smoking&&!h.ov.hand[0]&&!h.ov.hand[1]){const v=(Math.floor((t+h.t0b*7)/12)+Math.floor(h.t0b*2.3))%4,b=Math.sin(t*.9)*.01;
    if(v===1){arm(0,HIP(1),HIP_P(1));T.hipsRZ+=.05;T.spineRZ-=.04}else if(v===2){arm(0,[.06,.02+b,.2],[1,-.4,-.6]);arm(1,[-.05,.03+b,.215],[-1,-.4,-.6])}else if(v===3&&h!==date&&h!==player){arm(0,CROSS[0],CROSS_P[0]);arm(1,CROSS[1],CROSS_P[1])}
    T.headRY=Math.sin(t*.23+h.t0b)*.3*Math.max(0,Math.sin(t*.11+h.t0b*2));T.headRX+=.03*Math.sin(t*.31+h.t0b)}
   if(st==='watch'&&ms.sec==='drop'&&ms.b32<1)h.hop=.14*Math.sin(Math.PI*ph);break}
  case 'dance':{
   const k=h.danceK,s=Math.sin(gb*Math.PI),s2=Math.sin(gb*Math.PI*.5),b=Math.floor(gb);
   T.hipsY=-.025-.05*k*(.5+.5*Math.cos(ph*TAU));T.spineRZ=s*.1*k;T.hipsRZ=-s*.06*k;T.spineRY=s2*.12*k;T.spineRX=.05;T.headRX=-.14*pu;
   for(let i=0;i<2;i++)T.foot[i]=[(i?-.13:.13)+.03*s,.065+(b%2===i?Math.max(0,1-ph*3)*.05*k:0),.02];
   const m=(h.style+Math.floor(gb/8))%3;
   if(m===0){arm(1,[-.13,.72+.3*pu*k,.22+.1*pu],[-1,-.3,-.3]);arm(0,[.16,.3+.04*s,.24],[1,-.5,-.4])}
   else if(m===1){const c=Math.cos(gb*TAU)*.05;arm(0,[.15+.1*s,.34+c,.27],[1,-.5,-.4]);arm(1,[-.15+.1*s,.34-c,.27],[-1,-.5,-.4])}
   else{arm(0,[.24+.07*s,.98,.08],[1,0,-.3]);arm(1,[-.24+.07*s,.98,.08],[-1,0,-.3])}
   T.rate=18;break}
  case 'cross':case 'point':{
   // Mad: arms folded high on the chest, shoulders up, chin up, weight on one hip, foot tapping.
   arm(0,CROSS[0],CROSS_P[0]);arm(1,CROSS[1],CROSS_P[1]);
   T.shrug=.014;T.spineRX=-.05;T.headRX=-.1;T.hipsRZ=.05;T.hipsRY=.1;T.spineRZ=-.03;
   T.headRY=(h.lookUntil>gt||h.look)?0:Math.sin(t*.45)*.42;
   T.foot[0]=[.11,.065,0];T.foot[1]=[-.15,.065+(h.tap?Math.max(0,Math.sin(t*9))*.022:0),.11];
   if(st==='point'){const pi=h.held?0:1,sd=pi?-1:1,tgt=h.look||player,hw=toSpine(h,headWorld(tgt)),s0=h.arms[pi].s,dir=V.norm(V.sub(hw,s0));
    arm(pi,V.add(s0,V.mul(dir,.55)),[sd,-.5,-.6]);if(!pi)arm(1,HIP(-1),HIP_P(-1));else arm(0,HIP(1),HIP_P(1))}
   T.rate=9;break}
  case 'cheer':arm(0,[.3+.03*Math.sin(t*9),1.0,.08],UP_P(1));arm(1,[-.3-.03*Math.sin(t*9),1.0,.08],UP_P(-1));T.hipsY=-.02-.03*Math.abs(Math.sin(t*7));T.rate=14;break;
  case 'shock':arm(0,FACE(1),FACE_P(1));arm(1,FACE(-1),FACE_P(-1));T.spineRX=-.16;T.headRX=-.12;T.hipsY=-.03;T.rate=20;break;
  case 'angry':arm(0,[.38,.24,.2],[1,-.3,-.5]);arm(1,[-.38,.24,.2],[-1,-.3,-.5]);T.spineRX=-.08;T.shrug=.02;T.headRX=-.06;T.rate=14;break;
  case 'present':arm(1,[-.12,1.0,.16],[-1,0,-.3]);arm(0,[.2,.25,.22],[1,-.5,-.4]);break;
  case 'dj':
   T.headRX=-.28*pu;T.spineRX=.12;T.hipsY=-.02*pu;
   if(ms.sec==='drop'&&ms.barInSec<1){arm(0,UP(1),UP_P(1));arm(1,UP(-1),UP_P(-1))}
   else{arm(0,[.2,.12+.02*Math.sin(t*3),.42],[1,-.4,-.4]);arm(1,[-.2,.12,.42+.05*Math.sin(t*8)],[-1,-.4,-.4])}
   T.rate=14;break;
  case 'crowd':
   T.hipsY=-.04*e*h.k*(.5+.5*Math.cos(ph*TAU));T.headRX=-.15*pu*e;T.spineRZ=Math.sin(gb*Math.PI+h.t0)*.05*e;T.spineRY=Math.sin(gb*Math.PI*.5+h.t0)*.06*e;
   // the groove: side to side on the beat, elbows loose, hands keeping time a little behind
   {const sd=-Math.cos(Math.PI*(gb+h.t0*.05)),w=Math.sign(sd)*Math.pow(Math.abs(sd),.6),g=(.35+e)*h.k,v=Math.floor(h.t0*1.7)%3;T.hipsRZ=w*.045*g;T.spineRZ=-w*.05*g;T.foot[0]=[.12,.065+Math.max(0,-w)*.02*g,.02];T.foot[1]=[-.12,.065+Math.max(0,w)*.02*g,.02];
    for(let i=0;i<2;i++){const s=i?-1:1,bp=Math.cos((ph-.12)*TAU);if(v===0||(v===1&&i===0))arm(i,[s*.21+w*.03,.13+.035*bp*g,.27],[s,-.5,-.5]);else arm(i,[s*.26,-.02+.02*bp*g,.11-s*w*.05*g],REST_P(s))}}
   if(ms.sec==='drop'){if(h.hands){arm(0,[.25+.05*Math.sin(t*3+h.t0),.98,.1],UP_P(1));arm(1,[-.25,.98,.1],UP_P(-1))}else if(h.pump)arm(1,[-.13,.72+.3*pu,.22+.1*pu],[-1,-.3,-.3]);
    if(ms.b32<1)h.hop=.2*h.k*Math.sin(Math.PI*ph)}                       // everybody jumps on the drop
   else if(ms.sec==='build'&&ms.barInSec>=3){T.hipsY=-.2*h.k;T.spineRX=.3;T.headRX=.15}  // ...after getting low
   if(ms.sec==='break'&&h.phone)arm(1,[-.17,.9,.22],UP_P(-1));
   if(h.totem)arm(1,[-.17,.86+.03*Math.sin(gb*Math.PI),.17],UP_P(-1));
   if(h.hk)arm(1,[-.15,.97,.12],UP_P(-1));
   T.rate=12;break;
  case 'spin':case 'poi':{
   // Poi: each hand traces a small circle in step with its poi head (wall plane, or wheel plane for windmills).
   const pat=h.ppat||0;
   for(let i=0;i<2;i++){const sd=i?-1:1,a=h.pa[i];
    if(pat===3)arm(i,[sd*.3,.4+.1*Math.sin(a),.14+.1*Math.cos(a)],[sd,-.7,-.5]);
    else arm(i,[(pat===2?sd*.06:sd*.17)+.1*Math.cos(a),.5+.1*Math.sin(a),.4],[sd,-1,-.3])}
   T.spineRX=.03;T.hipsRZ=Math.sin(gb*Math.PI*.5)*.03;T.headRX=-.05;T.hipsY=-.02-.02*pu*e;T.foot[0][2]+=.05;T.foot[1][2]-=.08;T.rate=26;break}
  case 'hanky':arm(1,[-.14,.98,.12],UP_P(-1));arm(0,HIP(1),HIP_P(1));T.headRX=-.3;T.hipsY=-.02*pu;T.spineRX=-.04;T.rate=14;break;
  case 'bartend':{
   // Idle bartender: wipes the counter in slow circles, other hand on the bar.
   const wz=h.pos.z,c=Math.cos(t*2.4),s=Math.sin(t*2.4);
   arm(0,toSpine(h,[8.97+.06*c,1.2,wz+.12+.09*s]),[1,-.6,-.5]);arm(1,toSpine(h,[9.06,1.21,wz-.28]),[-1,-.6,-.5]);
   T.spineRX=.1;T.headRX=.12;T.rate=12;break}
 }
 if(h.held&&!h.stashed&&!h.ov.hand[1]){
  if(st==='dance')arm(1,[-.15,.42+.08*Math.sin(gb*Math.PI),.27],HOLD_P);
  else if(st==='cheer')arm(1,[-.22,.92,.16],[-1,0,-.3]);
  else if(CALM.has(st)||st==='angry'){const s=sipS(h);arm(1,V.lerp(HOLD,SIP,s),V.lerp(HOLD_P,SIP_P,s));T.tilt[1]=s*1.05;T.headRX-=.14*s;
   if(st==='walk')T.hand[1][1]+=Math.abs(Math.sin(h.walkPh))*.015;
   if(st==='cross'||st==='angry')arm(0,HIP(1),HIP_P(1))}
 }
 if(h.smoking&&!h.ov.hand[0]&&(CALM.has(st)||st==='cheer')&&st!=='cross'){const s=dragS(h);arm(0,V.lerp(SMOKE_LOW,SMOKE_DRAG,s),V.lerp(SMOKE_LOW_P,SMOKE_DRAG_P,s))}
 // Scripted reaches (world or spine space). Reaching low bends the back and knees.
 let low=9;
 for(let i=0;i<2;i++){const o=h.ov.hand[i];if(!o)continue;let p=typeof o.p==='function'?o.p():o.p;
  if(o.space!=='s'){low=Math.min(low,(p[1]-h.rootY)/h.sc);p=toSpine(h,p)}
  arm(i,p,o.pole||[i?-1:1,-.6,-.5]);T.rate=o.rate||14}
 if(low<1){T.spineRX=Math.max(T.spineRX,clamp((1-low)*1.25,0,.85));T.hipsY=Math.min(T.hipsY,-clamp((1-low)*.4,0,.3))}
 const tg=h.look||(h.lookUntil>gt?h.lookAt:null);
 if(tg){const a=Math.atan2(tg.pos.x-h.pos.x,tg.pos.z-h.pos.z);T.headRY=clamp(mod(a-h.yaw+Math.PI,TAU)-Math.PI,-.9,.9)}
 return T;
}
function applyPose(h){
 const P=h.pose;
 h.hipsY=HIPS_Y+P.hipsY;h.qHips=Q.euler(0,P.hipsRY,P.hipsRZ);h.qSpine=Q.euler(P.spineRX,P.spineRY,P.spineRZ);
 h.hips.position.y=h.hipsY;h.hips.quaternion.set(...h.qHips);h.spine.quaternion.set(...h.qSpine);h.head.rotation.set(P.headRX,P.headRY,0);
 const chain=Q.mul(h.qHips,h.qSpine);
 for(let i=0;i<2;i++){const a=h.arms[i];a.s[1]=.51+P.shrug;a.S.position.y=a.s[1];
  const[qU,qL]=ik2(a.s,P.hand[i],P.pole[i],L_UA,L_FA);a.qS=qU;a.qE=qL;a.S.quaternion.set(...qU);a.E.quaternion.set(...qL);
  // Keep whatever is in the hand oriented in character space (glasses stay upright), whatever the arm does.
  a.grip.quaternion.set(...Q.mul(Q.inv(Q.mul(Q.mul(chain,qU),qL)),armD(h,i)))}
 const iH=Q.inv(h.qHips);
 for(let i=0;i<2;i++){const l=h.legs[i],f=P.foot[i];
  const[qT,qK]=ik2(l.hp,Q.rot(iH,[f[0],f[1]-h.hipsY,f[2]]),[l.sd*.15,0,1],L_TH,L_SH);l.T.quaternion.set(...qT);l.K.quaternion.set(...qK);
  if(l.shoe){l.shoe.position.set(f[0],f[1]+l.shoeY,f[2]+.045);l.shoe.rotation.x=-P.fpitch[i]}}
 if(h.fk)fkPose(h);
}
function updateHabits(h,dt){
 const calm=CALM.has(h.state)&&!h.ov.hand[1]&&h.state!=='walk';
 if(h.held&&!h.stashed&&h.held.fill>.04&&calm&&!h.sip0&&gt>h.nextSip){h.sip0=gt;h.sipped=false}
 if(h.sip0){const p=(gt-h.sip0)/1.9;
  if(p>=1||!h.held||!calm){h.sip0=0;h.nextSip=gt+rnd(7,12)}
  else if(p>.45&&!h.sipped){h.sipped=true;h.held.setFill(h.held.fill-.12);if(h===date&&mode==='play'){N.thirst=Math.min(100,N.thirst+2);if(h.held.fill<.05&&!flags.empty){flags.empty=1;sleep(1.2).then(()=>say(date,"I'm empty. Toss this for me?",3))}}}}
 if(h.smoking){if(h.smokeT<gt)stopSmoke(h);else if(h.kit){const s=dragS(h);
  if(s>.9)h.drag=1;else if(h.drag&&s<.5){h.drag=0;h.head.getWorldPosition(tv);for(let i=0;i<3;i++)puff(tv.x,tv.y-.05,tv.z+.05,1)}
  if((h.pf=(h.pf||0)-dt)<0){h.pf=.55;h.kit.ember.getWorldPosition(tv);puff(tv.x,tv.y,tv.z,0)}}}
}
function animate(h,dt,ms){
 h.t+=dt;updateHabits(h,dt);
 const T=targetPose(h,ms,dt),P=h.pose,k=1-Math.exp(-dt*T.rate),kf=1-Math.exp(-dt*(h.state==='walk'?30:T.rate));
 for(let i=0;i<2;i++){P.hand[i]=V.lerp(P.hand[i],T.hand[i],k);P.pole[i]=V.lerp(P.pole[i],T.pole[i],k);P.foot[i]=V.lerp(P.foot[i],T.foot[i],kf);P.fpitch[i]=lerp(P.fpitch[i],T.fpitch[i],kf);P.tilt[i]=lerp(P.tilt[i],T.tilt[i],k)}
 for(const key of SCALARS)P[key]=lerp(P[key],T[key],k);
 applyPose(h);
 if(h.mouth){const s=h.mouthS||[1.45,1.7];h.talk-=dt;h.mouth.scale.set(s[0],s[1]*(h.talk>0&&Math.sin(h.t*22)>0?1.9:1),1)}
