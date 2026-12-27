/* ===== 22. Production day: load-in, sound check, doors, load-out ===== */
// How it plays: the crew calls for gear in the order the truck was packed. Lou, the truck loader, walks light
// cases out to the dock. Heavy ones, you and Tre walk off the truck together and stack. Every case rolls on
// casters along clear lanes, the crew holds it by a face or a side, and nothing passes through anything else.
// Layout in metres: the stage deck and the backstage wing are 1.1 up. The truck backs onto the wing through a
// roll-up door, and a ramp at x -10.7 joins the wing to the floor. Cases ride the lane at the back of the deck.

// ---- Crew ----
const GEAR={},crew={},PROD={ph:'',min:840,calls:[],carry:null,busy:false,miss:{in:0,out:0,check:0},tips:[],checks:{sound:false,marshal:false},mq:0,late:0,show:false,lights:false,items:{},dock:0,dockT:0,pick:[],lzTest:0,job:null};
const WHO={rosa:{f:27,n:'Rosa',r:'Stage manager',c:'#d4af37'},kev:{f:40,n:'Kev',r:'DJ tech',c:'#29d3ff'},marco:{f:14,n:'Marco',r:'Lasers and SFX',c:'#ff7a1a'},tre:{f:26,n:'Tre',r:'Stagehand',c:'#7dff4a'},lou:{f:44,n:'Lou',r:'Truck loader',c:'#c9a26b'},fm:{f:23,n:'Inspector Reyes',r:'Fire marshal',c:'#ff4d5e'},dani:{f:13,n:'Dani',r:'Bar manager',c:'#b04bff'},ray:{f:4,n:'Ray',r:'Security',c:'#c9ccd3'}};
const CREW={rosa:{look:{id:'grosa',gender:'f',skin:'#c98e62',hair:'bun',hairColor:'#151112',outfit:'tee',outfitColor:'#111114',acc:'phones'},p:[-4.4,-12.2],yaw:Math.PI},
 kev:{look:{id:'gkev',gender:'m',skin:'#e8b896',hair:'curly',hairColor:'#8a5a2b',outfit:'tee',outfitColor:'#111114',acc:'none'},p:[2.3,-12.25],yaw:Math.PI},
 marco:{look:{id:'gmarco',gender:'m',skin:'#7a4a2c',hair:'short',hairColor:'#151112',outfit:'tee',outfitColor:'#111114',acc:'hat'},p:[4.65,-12.2],yaw:Math.PI},
 tre:{look:{id:'gtre',gender:'m',skin:'#5a3a24',hair:'buzz',hairColor:'#151112',outfit:'tee',outfitColor:'#1d2a44',acc:'none'},p:[-8.4,-12.2],yaw:-Math.PI/2},
 lou:{look:{id:'glou',gender:'m',skin:'#d9a37a',hair:'short',hairColor:'#6b4a2b',outfit:'tee',outfitColor:'#3a3d45',acc:'hat'},p:[-11.75,-15.65],yaw:Math.PI/2},
 fm:{look:{id:'gfm',gender:'f',skin:'#a26a42',hair:'pony',hairColor:'#151112',outfit:'tee',outfitColor:'#c4222f',acc:'none'},p:[.6,14.6],yaw:Math.PI}};

// ---- Speeds and layout ----
// Walking and rolling speeds in m/s; k scales animation time.
const PSPD={walk:2.6,crew:2.4,heavy:1.45,medium:1.8,light:2.05,k:1};
const dur=s=>s*PSPD.k;
const DECK=1.1,AISLE=-13.55,HX=-10.7,FZ=-7.4,LANE=-14.45,BACKZ=-14.95,TAIL=-12.6,LIFT=.42;
const W_A=[-9.2,-15.45],W_B=[-9.2,-13.55],CLR=[-9.2,-14.45],RAMP_T=[-10.4,-11.75],RAMP_B=[-10.4,-7.7],DOOR=[-11.9,AISLE];
const laneZ=it=>BACKZ+it.sz[2]/2;

// ---- Gear ----
// sz is width (x), height, depth (z) as the case rolls. at is where the case stops; mark is the tape it stops on.
// lvl floor cases go down the ramp and through the via points. tre is where Tre stands for the last push.
const IT={
 subL1:{sten:'SUB 1 · SL',name:'Bottom sub, stage left',w:'heavy',sz:[1.3,1.4,1],mark:'paSL',gear:'paL',at:[6.2,-12.4],in:['rosa','Subs first. Bottom sub, stage left. Tre’s on it with you.'],out:['rosa','Last one. Bottom sub, stage left, then we strap it.'],tip:'Heavy pieces go down first so the stage builds from the ground up. Two people on anything heavy: never muscle a sub alone.'},
 subL2:{sten:'SUB 2 · SL',name:'Top sub, stage left',w:'heavy',sz:[1.3,1.4,1],mark:'paSL',gear:'paL2',at:[6.2,-13.4],stack:'subL1',in:['rosa','Top sub, stage left. It stacks on the bottom one. Lift together.'],out:['rosa','Unstack stage left. Top sub comes down first.'],tip:'Lift on a count, with your legs and a flat back. Both people up at the same moment, then slide it home.'},
 subR1:{sten:'SUB 1 · SR',name:'Bottom sub, stage right',w:'heavy',sz:[1.3,1.4,1],mark:'paSR',gear:'paR',at:[-6.2,-12.4],in:['rosa','Bottom sub, stage right. Same as the other side.'],out:['rosa','Bottom sub, stage right, to the tail.'],tip:'Left and right stacks mirror each other. Same distance from center, so the room sounds even.'},
 subR2:{sten:'SUB 2 · SR',name:'Top sub, stage right',w:'heavy',sz:[1.3,1.4,1],mark:'paSR',gear:'paR2',at:[-6.2,-13.4],stack:'subR1',in:['rosa','Top sub, stage right. Up on the stack.'],out:['rosa','Unstack stage right. Top one first.'],tip:'Keep stacks back from the stage edge so nobody backs off it, and never stack higher than the deck is rated for.'},
 arrL:{sten:'ARRAY · SL',name:'Line array, stage left',w:'heavy',sz:[1.05,.8,.75],mark:'flySL',gear:'arrL',lvl:'floor',via:[[5.9,FZ],[5.9,-9.9]],at:[7.3,-9.9],tre:[7.1,-10.75],in:['rosa','Stage-left line array. Roll it under the fly point. Motors are ready.'],out:['rosa','Fly the stage-left array down and case it.'],tip:'Nobody stands under a load while it goes up, and every hang gets a safety cable as a backup.'},
 arrR:{sten:'ARRAY · SR',name:'Line array, stage right',w:'heavy',sz:[1.05,.8,.75],mark:'flySR',gear:'arrR',lvl:'floor',via:[[-5.9,FZ],[-5.9,-9.9]],at:[-7.3,-9.9],tre:[-7.1,-10.75],in:['rosa','Stage-right array to its fly point.'],out:['rosa','Stage-right array down next.'],tip:'Fly both hangs to the same trim height so the left and right sides cover the room evenly.'},
 riser:{sten:'DJ RISER',name:'DJ riser',w:'medium',sz:[1.35,.55,.95],mark:'djC',gear:'riser',at:[0,-12.6],in:['rosa','DJ riser, center stage. Everything else builds off it.'],out:['rosa','Decks are off, so the riser folds up. Send it.'],tip:'Build from the floor up: riser, then the table, then the gear. Get it level before anything sits on it.'},
 decks:{sten:'CDJ / MIXER',name:'CDJs and mixer',w:'light',sz:[1.1,.38,.62],mark:'djC',gear:'decks',at:[0,-13.75],needs:'riser',in:['kev','My CDJs and mixer, up on the riser. That’s the artist’s rig, so easy.'],out:['kev','Decks off the riser and back in the case.'],tip:'Patch the mixer before the amps come on. Amps on last and off first, so nothing pops the speakers.'},
 lz:{sten:'LASERS',name:'Laser projectors',w:'light',sz:[.85,.48,.55],mark:'truss',gear:'lz',at:[3.6,-12.5],in:['marco','Lasers to the truss. I’ll aim them before doors.'],out:['marco','Lasers off the truss. Let them cool, then case them.'],tip:'Laser beams stay above head height unless the show is permitted for audience scanning. The key stays with the operator.'},
 sfx:{sten:'SFX',name:'CO2, pyro and confetti',w:'light',sz:[.95,.5,.62],mark:'lip',gear:'sfx',at:[-3.2,-12.1],in:['marco','Effects case to the stage lip.'],out:['marco','Effects are disarmed. Send the SFX case.'],tip:'Chain CO2 bottles upright to something solid, and keep flame units clear of cables, drapes and people.'},
 foh:{sten:'FOH',name:'FOH console and snake',w:'medium',sz:[1.25,.5,.85],mark:'foh',gear:'foh',lvl:'floor',via:[[-5.5,FZ]],at:[-5.5,6.3],back:.7,in:['rosa','FOH console goes out to the mix position on the floor.'],out:['rosa','FOH console off the floor and back to the truck.'],tip:'Run the snake along the wall and gaff-tape every cable crossing. Gaff tape, never duct tape: it comes off clean.'},
 kegs:{sten:'BAR · KEGS',name:'Kegs and ice',w:'medium',sz:[.85,.75,.65],mark:'bar',gear:null,lvl:'floor',via:[[7.4,-2.6],[10.25,-2.6]],at:[10.25,-1.75],in:['dani','Kegs and ice behind the bar, please!'],out:['dani','Empty kegs first. They ride up front in the nose.'],tip:'Let kegs settle before you tap them or they pour foam. Ice goes in close to doors so it’s still ice at 8.'}};
// The truck was packed last on, first off: PACK is the order things come off at load-in.
const PACK=['subL1','subL2','subR1','subR2','arrL','arrR','riser','decks','lz','sfx','foh','kegs'];
const ORDER_OUT=['kegs','foh','sfx','lz','decks','riser','arrR','arrL','subR2','subR1','subL2','subL1'];
const ZONES={tail:{n:'Tail',sub:'By the doors',c:'#7fe3ff'},mid:{n:'Middle',sub:'Center of the truck',c:'#f4d97c'},nose:{n:'Nose',sub:'Against the front wall',c:'#ff8a96'}};
const ZTIP={tail:'Last on, first off. The subs build the stage first at the next load-in, so they ride at the tail by the doors.',mid:'Arrays, the riser and the decks ride in the middle. They come off right after the subs at the next show.',nose:'Lasers, effects, FOH and the bar gear are needed last, so they go in first, all the way up against the nose.'};
// Two rows against the truck walls with an aisle down the middle, filled from the tail in PACK order.
(()=>{const end={A:TAIL,B:TAIL};PACK.forEach((id,i)=>{const it=IT[id],[w,,d]=it.sz,r=i%2?'B':'A';
 Object.assign(it,{id,lvl:it.lvl||'deck',row:r,pos:i>>1,zone:i<4?'tail':i<8?'mid':'nose',slot:[end[r]-w/2,r==='A'?BACKZ+d/2:-12.15-d/2]});end[r]-=w+.06})})();
for(const z in ZONES){const xs=PACK.filter(i=>IT[i].zone===z).map(i=>IT[i].slot[0]);ZONES[z].x=xs.reduce((a,b)=>a+b,0)/xs.length}

// Tape on the deck and floor: where each piece goes. Stage left is the performer’s left, so your right from the floor.
const MARKS={
 paSL:{lbl:'PA',p:[6.2,-12.4],y:DECK,c:'#f4d97c',tag:'Your right, from the floor',desc:'the stage-left PA spot'},
 paSR:{lbl:'PA',p:[-6.2,-12.4],y:DECK,c:'#f4d97c',tag:'Your left, from the floor',desc:'the stage-right PA spot'},
 flySL:{lbl:'FLY',p:[7.3,-9.9],y:0,c:'#ff4d5e',tag:'Your right, from the floor',desc:'the stage-left fly point'},
 flySR:{lbl:'FLY',p:[-7.3,-9.9],y:0,c:'#ff4d5e',tag:'Your left, from the floor',desc:'the stage-right fly point'},
 djC:{lbl:'DJ',p:[0,-12.6],y:DECK,c:'#f3f3f6',tag:'Center stage',desc:'center stage, on the DJ spot'},
 truss:{lbl:'TRUSS',p:[3.6,-12.5],y:DECK,c:'#7dff4a',tag:'Under the lighting truss',desc:'the truss spot, under the lighting rig'},
 lip:{lbl:'SFX',p:[-3.2,-12.1],y:DECK,c:'#ff7a1a',tag:'Front edge of the stage',desc:'the stage lip, right at the front edge'},
 foh:{lbl:'FOH',p:[-5.5,6.3],y:0,c:'#29d3ff',tag:'Mix position out on the floor',desc:'front of house, the mix position out on the floor'},
 bar:{lbl:'BAR',p:[10.25,-1.75],y:0,c:'#b04bff',tag:'Behind the bar',desc:'behind the bar'}};
const TIPX={stencil:'Every road case is stenciled with what’s inside and where it goes. Read it before you call for it.',sides:'Stage left and stage right are the performer’s left and right as they face the crowd. From the floor, they flip.',order:'Load-out fills the truck from the nose. Whatever comes off last at the next load-in goes on first tonight.',team:'Two people on a heavy case: walk it on its casters, call your turns, and nobody pulls a sub toward their own feet.',labels:'Label every channel on the desk with a strip of tape. When the DJ yells for CDJ 2, you can’t be hunting for it.',gain:'Set the gain so the loud parts peak around -12 to -6 on the meter. Clipping doesn’t make it louder, just uglier.',ring:'Ring out the mic where the DJ will actually use it, and cut only the frequency that rings, not the whole range.',strap:'Ratchet-strap every tier of the truck so nothing shifts on the highway.'};
const MQ=[
 {q:'Where are your fire extinguishers?',a:['Within reach of every flame unit, with someone assigned to each','In the office, so nobody messes with them','We don’t need one, the flame units are electric'],why:'Extinguishers live right next to the flame units, with a named person on each one. Electric ignition still makes real fire.'},
 {q:'Who fires the flame units?',a:['A licensed operator who can see the whole stage and kill it instantly','The DJ, on the drop','Whoever is closest to the button'],why:'Only the licensed operator fires pyro and flame, with clear eyes on the stage and a kill switch in hand.'},
 {q:'How are the CO2 bottles set up?',a:['Chained upright, valves closed until showtime','Lying on the deck behind the riser','Still on the truck, we’ll grab them mid-show'],why:'CO2 bottles stand upright and chained. A bottle that tips over can snap its valve.'},
 {q:'What’s in front of the exits?',a:['Nothing. They’re clear, lit and unlocked','A couple of empty cases, just for tonight','The merch table, it’s the only spot with power'],why:'Exits stay clear, lit and unlocked the whole time the public is in the building.'}];
const TIP_TOTAL=Object.keys(IT).length+Object.keys(TIPX).length+Object.keys(ZTIP).length+MQ.length;

// Static obstacles as [x0,x1,z0,z1,y0,y1], some only while their gear is set up. Floor routes walk around them.
const SOLID=[['stage',[-7,7,-16,-11.5,0,DECK]],['wing',[-12,-7,-16,-11.5,0,DECK]],['led',[-6.75,6.75,-16.06,-15.94,1.3,6.9]],['trussL',[7.48,7.72,-12.02,-11.78,DECK,7]],['trussR',[-7.72,-7.48,-12.02,-11.78,DECK,7]],
 ['riser',[-1.6,1.6,-13.1,-12.1,DECK,2.2],'riser'],['paL',[5.55,6.85,-12.9,-11.9,DECK,2.5],'paL'],['paL2',[5.55,6.85,-12.9,-11.9,2.5,3.9],'paL2'],['paR',[-6.85,-5.55,-12.9,-11.9,DECK,2.5],'paR'],['paR2',[-6.85,-5.55,-12.9,-11.9,2.5,3.9],'paR2'],
 ['sfx',[-6.8,6.8,-11.85,-11.51,DECK,1.48],'sfx'],['foh',[-6.7,-4.3,5.5,7.1,0,1.1],'foh'],['bar',[7.925,9.075,-1.1,7.1,0,1.16]],['shelf',[11.525,11.975,-1,7,1.33,2.6]],['vip',[8,11.8,-10.4,-4,0,.36]],['rope',[8.05,8.15,-10.15,-4.45,0,1.2]],
 ['truckA',[-20.2,-12.45,-15.04,-14.96,DECK,3.84]],['truckB',[-20.2,-12.45,-12.14,-12.06,DECK,3.84]],['wallN',[-12.3,-12,-16.3,-15.09,0,8]],['wallS',[-12.3,-12,-12.01,16.3,0,8]],['sill',[-12.3,-12,-15.09,-12.01,0,DECK]],['wallBack',[-12.3,12.3,-16.3,-16,0,8]]];
for(const z of[-.5,.8,5.2,6.4])SOLID.push(['stool',[7.4,7.8,z-.2,z+.2,0,.8]]);
for(const t of TRASH)SOLID.push(['trash',[t.x-.24,t.x+.24,t.z-.24,t.z+.24,0,.72]]);
const solidOn=s=>!s[2]||!!(GEAR[s[2]]&&GEAR[s[2]].visible);
const FLOOR_BLOCK=['foh','bar','vip','stool'];

// ---- Where things are ----
const lvlOf=(x,z)=>x<-12.25?'truck':(z<-11.5&&x<7.05)?'deck':'floor';
// Height of the ground under a point: truck bed, wing and deck at 1.1, the ramp sloping down, the floor at 0.
const prodY=(x,z)=>(x<-12&&x>-20.2&&z>-15&&z<-12.1)?DECK:(z<-11.5&&z>-16.2&&x>=-12&&x<7.1)?DECK:(x>-11.8&&x<-9.6&&z>=-11.5&&z<-8.1)?DECK*clamp((-8.1-z)/3.4,0,1):0;
const yawOf=v=>Math.atan2(v[0],v[1]);
const isArr=it=>it.gear==='arrL'||it.gear==='arrR';
// Speed profile for one leg: ease in over ta seconds, cruise, ease out. Returns the fraction of the leg covered.
const trap=(t,T,ta)=>{const v=1/(T-ta);if(t<=0)return 0;if(t>=T)return 1;if(t<ta)return .5*v*t*t/ta;if(t>T-ta){const r=T-t;return 1-.5*v*r*r/ta}return .5*v*ta+v*(t-ta)};
// Does a segment pass through the inside of a rectangle [x0,x1,z0,z1]? Touching the edge doesn’t count.
function cuts(R,a,b){let t0=0,t1=1;const dx=b[0]-a[0],dz=b[1]-a[1],e=.02;
 for(const[p,q]of[[-dx,a[0]-(R[0]+e)],[dx,(R[1]-e)-a[0]],[-dz,a[1]-(R[2]+e)],[dz,(R[3]-e)-a[1]]]){
  if(Math.abs(p)<1e-9){if(q<0)return false}else{const r=q/p;if(p<0){if(r>t1)return false;if(r>t0)t0=r}else{if(r<t0)return false;if(r<t1)t1=r}}}
 return t0<t1}
// A path from a to b that goes around a rectangle by its corners, the shorter way.
function around(R,a,b){if(!cuts(R,a,b))return[b];const[x0,x1,z0,z1]=R,W=x1-x0,H=z1-z0,P=2*(W+H),m=v=>((v%P)+P)%P;
 const snap=p=>{const x=clamp(p[0],x0,x1),z=clamp(p[1],z0,z1),d=[z-z0,x1-x,z1-z,x-x0],k=d.indexOf(Math.min(...d));return[x-x0,W+z-z0,W+H+x1-x,2*W+H+z1-z][k]};
 const sa=snap(a),f=m(snap(b)-sa),fw=f<=P-f,len=fw?f:P-f;
 return[...[[x0,z0,0],[x1,z0,W],[x1,z1,W+H],[x0,z1,2*W+H]].map(c=>[c[0],c[1],fw?m(c[2]-sa):m(sa-c[2])]).filter(c=>c[2]>1e-6&&c[2]<len-1e-6).sort((p,q)=>p[2]-q[2]).map(c=>[c[0],c[1]]),b]}
// Walk a list of points around the floor obstacles in the way.
function floorSafe(a,pts){const obs=[],pad=R=>[R[0]-.38,R[1]+.38,R[2]-.38,R[3]+.38];
 for(const s of SOLID)if(FLOOR_BLOCK.includes(s[0])&&solidOn(s))obs.push(pad(s[1]));
 for(const id in PROD.items){const S=PROD.items[id];if(S.vis&&S.y<.5&&lvlOf(S.x,S.z)==='floor')obs.push(pad(rectOf(id)))}
 const out=[];let cur=a;
 for(const p of pts){let seg=[cur,p];
  if(lvlOf(cur[0],cur[1])==='floor'&&lvlOf(p[0],p[1])==='floor')for(let n=0;n<8;n++){let hit=false;
   for(let i=0;i<seg.length-1&&!hit;i++)for(const R of obs)if(cuts(R,seg[i],seg[i+1])){seg=[...seg.slice(0,i+1),...around(R,seg[i],seg[i+1]),...seg.slice(i+2)];hit=true;break}
   if(!hit)break}
  out.push(...seg.slice(1));cur=p}
 return out}
// A walking route for anyone: along a line at the back of the deck (crew walk one further upstage than you), across the wing, through the dock door, or down the ramp.
function wayTo(h,to){const a0=[h.pos.x,h.pos.z],pts=[],LN=h===player?LANE:-15.45;let cur=a0,lv=lvlOf(...cur);const b=lvlOf(to[0],to[1]),add=p=>{pts.push(p);cur=p};
 const onStage=p=>lvlOf(p[0],p[1])==='deck'&&p[0]>-7.05;
 if(lv==='truck'){if(Math.abs(cur[1]-AISLE)>.05)add([cur[0],AISLE]);add(DOOR);lv='deck'}
 if(onStage(cur)&&!(b==='deck'&&Math.abs(to[0]-cur[0])<.05))add([cur[0],LN]);
 if(lv==='deck'&&b==='floor'){if(cur[0]>-7.05)add([-9.6,LN]);add(RAMP_T);add(RAMP_B)}
 if(lv==='floor'&&b!=='floor'){add(RAMP_B);add(RAMP_T);if(onStage(to))add([-9.6,LN])}
 if(b==='truck'){add(DOOR);add([to[0],AISLE])}else if(onStage(to)&&!(Math.abs(to[0]-cur[0])<.05))add([to[0],LN]);
 add(to);return floorSafe(a0,pts)}
const go=(h,to,v)=>walk(h,wayTo(h,to),'idle',v||(h===player?PSPD.walk:PSPD.crew));
// Where a case is headed at load-in: off the truck at the dock, then lane, ramp and floor points, then its spot.
function routeIn(id){const it=IT[id],pts=[];
 if(it.lvl==='floor')pts.push([HX,FZ],...it.via);
 else{const lz=laneZ(it);if(Math.abs(it.slot[1]-lz)>.01)pts.push([HX,lz]);pts.push([it.at[0],lz])}
 pts.push(it.at);return pts}
const routeOut=id=>[[HX,IT[id].slot[1]],...routeIn(id)].slice(0,-1).reverse();
// Is this leg a straight run down the deck lane?
const isLane=(id,a,b)=>IT[id].lvl==='deck'&&Math.abs(a[1]-laneZ(IT[id]))<.02&&Math.abs(b[1]-a[1])<.02&&a[0]>-11&&lvlOf(a[0],a[1])==='deck';

// ---- Building the dock, the truck and the gear ----
const near=(o,x,y,z,e=.02)=>Math.abs(o.position.x-x)<e&&Math.abs(o.position.y-y)<e&&Math.abs(o.position.z-z)<e;
const kids=()=>Array.isArray(scene.children)?scene.children.slice():[];
function adopt(g,test){for(const o of kids())if(o.isMesh&&test(o))g.add(o)}
const shuf=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const fmtClock=m=>{const h=Math.floor(m/60)%24,mi=Math.floor(m%60);return `${h%12||12}:${String(mi).padStart(2,'0')} ${h<12?'AM':'PM'}`};
const motor=()=>{if(audioOK)tone(actx.currentTime+.01,92,4.6*PSPD.k,.05,'sawtooth',118)};
const rumble=s=>{if(audioOK)nz(actx.currentTime+.01,s,{type:'lowpass',f:240,v:.05,a:.12,bus:sfxBus})};
function tapeTex(lbl,c,w=256,h=256){const[cv,x]=cnv(w,h);x.strokeStyle=c;x.lineWidth=14;x.setLineDash([46,18]);x.strokeRect(14,14,w-28,h-28);x.setLineDash([]);x.font=`${Math.round(h*.34)}px Anton, Impact, sans-serif`;x.textAlign='center';x.textBaseline='middle';x.fillStyle=c;x.fillText(lbl,w/2,h/2+4,w-40);return tex(cv)}
function stenTex(t,bg='#141318'){const[cv,x]=cnv(256,128);x.fillStyle=bg;x.fillRect(0,0,256,128);x.strokeStyle='#b9bcc4';x.lineWidth=6;x.strokeRect(4,4,248,120);x.font='46px Anton, Impact, sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillStyle='#f3f3f6';x.fillText(t,128,68,232);return tex(cv)}
// A case on casters. Subs ride on a dolly under a padded cover; everything else is a road case with metal edges.
function makeCase(id){const it=IT[id],[w,h,d]=it.sz,g=new T.Group(),sub=!!it.gear&&it.gear.startsWith('pa'),lab=new T.MeshStandardMaterial({roughness:.5,envMapIntensity:.7,map:stenTex(it.sten,sub?'#2a2b31':'#141318')}),dark=lam(0x141318);
 const b=new T.Mesh(box(w,h,d),[lab,lab,lab,dark,lab,lab]);b.position.y=h/2+.06;g.add(b);
 const dl=new T.Group();g.add(dl);
 if(sub)mesh(box(w+.04,.035,d+.04),lam(0x3a2a1e),0,.045,0,dl);
 for(const sx of[-1,1])for(const sz of[-1,1])mesh(gg('cw',()=>new T.CylinderGeometry(.04,.04,.05,10)),lam(0x55555e),sx*(w/2-.08),.04,sz*(d/2-.08),dl).rotation.z=Math.PI/2;
 if(!sub)for(const y of[.06,.06+h])mesh(box(w+.012,.025,d+.012),lam(0xb9bcc4),0,y,0,g);
 for(const sx of[-1,1])for(const sz of[-1,1]){for(const y of[.09,.03+h])mesh(gg('cnr',()=>new T.SphereGeometry(.032,10,8)),lam(0xc9ccd3),sx*w/2,y,sz*d/2,g);if(!sub)mesh(gg('edg'+h,()=>box(.022,h,.022)),lam(0xb9bcc4),sx*w/2,.06+h/2,sz*d/2,g)}
 g.userData.pk={t:'case',id};g.visible=false;scene.add(g);return{g,dl}}
function makeArray(s){const g=new T.Group();g.position.set(8*s,6.95,-11.3);g.rotation.y=-.12*s;scene.add(g);
 mesh(box(1.05,.06,.62),lam(0x55555e),0,0,0,g);let y=-.05,z=0;
 for(const a of[0,.03,.06,.1,.15,.21]){const c=new T.Group();c.position.set(0,y-.13,z);c.rotation.x=a;g.add(c);mesh(box(.95,.26,.6),lam(0x141418),0,0,0,c);mesh(box(.86,.2,.012),lam(0x2a2a30),0,0,.302,c);y-=.265*Math.cos(a);z+=.265*Math.sin(a)}
 const ch=mesh(box(.025,1,.025),lam(0x777780),8*s,7.5,-11.3);return{g,ch,y:6.95}}
// The two stage stacks were one tall box. Split each into a bottom and a top sub so they can be stacked.
function splitStacks(){for(const[s,lo,hi]of[[1,'paL','paL2'],[-1,'paR','paR2']]){const x=6.2*s;
 for(const o of kids())if(o.isMesh&&near(o,x,2.5,-12.4))scene.remove(o);
 scene.add(GEAR[lo]=new T.Group());scene.add(GEAR[hi]=new T.Group());
 for(const[G,y]of[[GEAR[lo],1.8],[GEAR[hi],3.2]]){mesh(box(1.3,1.38,1),lam(0x0c0c0f),x,y,-12.4,G);mesh(box(1.22,.012,.9),lam(0x232328),x,y+.69,-12.4,G)}
 adopt(GEAR[lo],o=>Math.abs(o.position.x-x)<.02&&near(o,x,1.85,-11.88));
 adopt(GEAR[hi],o=>Math.abs(o.position.x-x)<.02&&o.position.z<-11.8&&o.position.z>-12.5&&o.position.y>2.6&&o.position.y<4.1)}}
function buildProd(){
 // The loading dock: the left wall gets a roll-up door onto a backstage wing at deck height, and a ramp down to the floor.
 for(const o of kids())if(o.isMesh&&near(o,-12.15,4,0)&&o.geometry&&o.geometry.parameters&&o.geometry.parameters.depth>30)scene.remove(o);
 const wm=surf('brick',.7,4.4,0x3a3344,{rough:.95,bump:2.2}),wm2=surf('brick',1.7,2,0x3a3344,{rough:.95,bump:2.2}),wm3=surf('brick',16,4.4,0x3a3344,{rough:.95,bump:2.2});mesh(box(.3,8,1.2),wm,-12.15,4,-15.7);mesh(box(.3,1.1,3.1),wm2,-12.15,.55,-13.55);mesh(box(.3,3.7,3.1),wm2,-12.15,6.15,-13.55);mesh(box(.3,8,28.3),wm3,-12.15,4,2.15);
 sign(neon(['LOADING DOCK'],'#ffb300',{w:512,h:110}),2.2,.48,-11.98,4.75,-13.55,Math.PI/2);
 PROD.door=mesh(box(.05,3.2,3.08),lam(0x3a3d45),-12.34,2.7,-13.55);
 mesh(box(5,DECK,4.5),surf('concrete',1.4,1.2,0x5a5962,{bump:.6}),-9.5,.55,-13.75);for(const d of FAR.d)if(d.x>-11.95&&d.x<-9.4&&d.z>-11.7&&d.z<-7.9)d.x=-60;mesh(box(.6,.04,2.8),lam(0x6b6e76),-12.35,DECK,-13.55);
 const rp=mesh(box(2.1,.08,3.574),surf('deck',1,2,0x55555e,{rough:.8,bump:2}),-10.7,.51,-9.8);rp.rotation.x=.3132;mesh(box(2.1,.02,.08),bas(0xd4af37),-10.7,.03,-8.15);
 mesh(new T.PlaneGeometry(15,20),surf('street',5,7,0x3a3940,{bump:1}),-19.8,.003,-12).rotation.x=-Math.PI/2;
 const tk=new T.Group();scene.add(tk);const ply=surf('wood',2.4,1.2,0xa27a4e,{rough:.85}),wh=lam(0xd9dbe0,{roughness:.4}),dk=lam(0x18181c);
 mesh(box(7.7,.14,2.9),lam(0x55575e),-16.3,1.03,-13.55,tk);mesh(box(7.7,2.7,.08),ply,-16.3,2.45,-15.0,tk);mesh(box(7.7,2.7,.08),ply,-16.3,2.45,-12.1,tk);
 mesh(box(.08,2.7,2.9),ply,-20.15,2.45,-13.55,tk);mesh(box(7.7,.08,2.9),wh,-16.3,3.84,-13.55,tk);mesh(box(7.7,.7,2.4),dk,-16.3,.6,-13.55,tk);
 for(const x of[-13.5,-14.7,-19.2])for(const z of[-14.75,-12.35])mesh(gg('whl',()=>new T.CylinderGeometry(.48,.48,.3,18)),dk,x,.48,z,tk).rotation.x=Math.PI/2;
 mesh(box(2.2,2.5,2.7),wh,-21.4,1.65,-13.55,tk);mesh(box(.04,.9,2.3),lam(0x1d2a44),-22.52,2.3,-13.55,tk);
 for(const y of[1.75,2.55,3.35])for(const z of[-14.93,-12.17])mesh(box(7.5,.03,.02),lam(0x6b6e76),-16.3,y,z,tk);
 sign(neon(['MANIFEST','PRODUCTION'],'#d4af37',{w:512,h:220,fs:[90,48],core:['#fff6d6','#c9ccd3']}),2.2,.95,-20.1,2.9,-13.55,Math.PI/2);
 // Gear that production day brings in, gathered from what the stage already has.
 for(const k of['riser','decks','sfx','lz','foh'])scene.add(GEAR[k]=new T.Group());
 adopt(GEAR.riser,o=>near(o,0,1.65,-12.6)||near(o,0,1.7,-12.09));
 adopt(GEAR.decks,o=>near(o,.8,2.22,-12.6)||near(o,-.8,2.22,-12.6)||near(o,0,2.24,-12.6));
 splitStacks();
 adopt(GEAR.sfx,o=>(Math.abs(o.position.z-LIP)<.03&&o.position.y>1.1&&o.position.y<1.5&&Math.abs(o.position.x)<7)||near(o,3,1.4,-11.95)||near(o,-3,1.4,-11.95));
 adopt(GEAR.lz,o=>LZ.org.some(q=>q.k!=='lip'&&near(o,q.p[0]+(q.k==='side'?-q.s*.06:0),q.p[1]+(q.k==='top'?.08:0),q.p[2])));
 const f=GEAR.foh;mesh(box(2.4,.3,1.6),lam(0x141217),-5.5,.15,6.3,f);mesh(box(1.7,.75,.7),lam(0x1d1c22),-5.5,.675,6.2,f);
 mesh(box(1.5,.1,.62),lam(0x2a2a30),-5.5,1.1,6.25,f).rotation.x=-.18;mesh(box(.5,.32,.03),bas(0x29d3ff),-5.0,1.38,5.97,f).rotation.x=-.25;
 for(let i=0;i<8;i++)mesh(box(.04,.02,.18),bas(i%3?0xd4af37:0xff4d5e),-6.05+i*.12,1.17,6.34,f);
 f.add(sign(neon(['FOH'],'#29d3ff',{w:256,h:110}),.9,.38,-5.5,1.95,5.9));
 GEAR.arrL=makeArray(1);GEAR.arrR=makeArray(-1);
 for(const k in IT){const g=IT[k].gear;if(g)(isArr(IT[k])?GEAR[g].g:GEAR[g]).userData.pk={t:'gear',id:k}}
 for(const id in IT){const m=makeCase(id);PROD.items[id]={st:'off',x:0,y:0,z:0,c:m.g,dl:m.dl}}
 for(const k in MARKS){const M=MARKS[k],m=new T.Mesh(new T.PlaneGeometry(1.15,1.15),new T.MeshBasicMaterial({map:tapeTex(M.lbl,M.c),transparent:true,depthWrite:false,fog:false}));
  m.rotation.x=-Math.PI/2;m.position.set(M.p[0],M.y+.025,M.p[1]);m.visible=false;m.userData.pk={t:'mark',k};scene.add(m);M.m=m}
 // Truck zones are painted down the aisle, lettered to read from the dock door.
 for(const z in ZONES){const Z=ZONES[z],[cv,x]=cnv(448,128);x.strokeStyle=Z.c;x.lineWidth=10;x.setLineDash([34,14]);x.strokeRect(8,8,432,112);x.setLineDash([]);x.translate(224,64);x.rotate(-Math.PI/2);x.font='38px Anton, Impact, sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillStyle=Z.c;x.fillText(Z.n.toUpperCase(),0,2,112);
  const m=new T.Mesh(new T.PlaneGeometry(1.7,.6),new T.MeshBasicMaterial({map:tex(cv),transparent:true,depthWrite:false,fog:false}));m.rotation.x=-Math.PI/2;m.position.set(Z.x,DECK+.025,AISLE);m.visible=false;m.userData.pk={t:'zone',z};scene.add(m);Z.m=m}
 for(const k in CREW){const C=CREW[k],h=makeHuman(C.look);h.nick=WHO[k].n;scene.add(h.g);h.baseY=prodY(...C.p);place(h,C.p,C.yaw);h.state='idle';h.g.visible=false;crew[k]=h}
 PROD.hemi=kids().find(o=>o.isHemisphereLight)||null;
 const hs=location.hash;if(hs==='#production')setTimeout(()=>soft(prodStart()),700);else if(hs==='#solo')setTimeout(()=>{initAudio();fade(1,.3).then(()=>soft(soloIntro()))},700)}

// ---- Moving cases ----
// A case’s own position is the truth; the mesh follows. On the ramp it tips to match the slope.
function setCase(id,x,z,y){const S=PROD.items[id],it=IT[id],c=S.c;S.x=x;S.z=z;
 if(y===undefined){const hd=it.sz[2]/2,yb=prodY(x,z-hd),yf=prodY(x,z+hd);S.y=(yb+yf)/2;c.rotation.x=Math.atan2(yb-yf,it.sz[2])}else{S.y=y;c.rotation.x=0}
 c.position.set(x,S.y,z);c.rotation.y=0}
async function showCase(id,x,z,y){const S=PROD.items[id],c=S.c,rid=run.id;setCase(id,x,z,y);S.dl.visible=true;S.dl.position.set(0,0,0);c.scale.setScalar(.01);c.visible=true;S.vis=true;
 await tween(dur(.3),k=>c.scale.setScalar(Math.max(.01,k)),rid);c.scale.set(1,1,1)}
function hideCase(id){const S=PROD.items[id];S.c.visible=false;S.vis=false;S.c.scale.set(1,1,1)}
const letGo=h=>{freeHand(h,0);freeHand(h,1)};
// Hands on a case face, next to where someone stands: both hands, or one (0 is the left).
function gripFace(h,id,n,which,hy=1.1){const S=PROD.items[id],it=IT[id],t=[-n[1],n[0]];
 const pt=s=>()=>[h.pos.x-n[0]*.3+t[0]*s,S.y+Math.min(it.sz[1]+.06,hy),h.pos.z-n[1]*.3+t[1]*s];
 if(which==='both'){h.ov.hand[0]={p:pt(.22),space:'w',rate:16};h.ov.hand[1]={p:pt(-.22),space:'w',rate:16}}else h.ov.hand[which]={p:pt(0),space:'w',rate:16}}
// A spot just off a case face (n is the face’s outward direction); lat slides along the face.
function spotOn(id,n,lat=0,gap=.32){const S=PROD.items[id],[w,,d]=IT[id].sz,e=Math.abs(n[0])*w/2+Math.abs(n[1])*d/2;return[S.x+n[0]*(e+gap)-n[1]*lat,S.z+n[1]*(e+gap)+n[0]*lat]}
function rectOf(id,pad=0){const S=PROD.items[id],[w,,d]=IT[id].sz;return[S.x-w/2-pad,S.x+w/2+pad,S.z-d/2-pad,S.z+d/2+pad]}
// Ways to hold a case. Each says where the person stands, which way they face, and where their hands go.
const onFace=(h,id,n,lat=0,hy)=>({h,n,re:o=>onFace(o,id,n,lat,hy),at:()=>spotOn(id,n,lat),yaw:()=>yawOf([-n[0],-n[1]]),grip:()=>gripFace(h,id,n,'both',hy)});
const handFor=(dir,n)=>(-dir[1])*-n[0]+dir[0]*-n[1]>0?1:0;
const beside=(h,id,n,lat,dir)=>({h,n,re:o=>beside(o,id,n,lat,dir),at:()=>spotOn(id,n,lat),yaw:()=>yawOf(dir),grip:()=>gripFace(h,id,n,handFor(dir,n),.95)});
const inAisle=(h,id,lat,dir)=>{const S=PROD.items[id],n=[0,IT[id].row==='A'?1:-1];return{h,n,re:o=>inAisle(o,id,lat,dir),at:()=>[S.x+lat,AISLE],yaw:()=>yawOf(dir),grip:()=>gripFace(h,id,n,handFor(dir,n),.9)}};
// Two people, two spots: whoever is closer takes each.
function pairUp(a,b){const P=player,Tr=crew.tre,d=(h,m)=>{const p=m.at();return Math.hypot(h.pos.x-p[0],h.pos.z-p[1])};
 const x=[a(P),b(Tr)],y=[a(Tr),b(P)];return d(P,x[0])+d(Tr,x[1])<=d(Tr,y[0])+d(P,y[1])?x:y}
// Put someone at their spot on a moving case.
function holdOn(m,v,moving){const h=m.h,p=m.at();h.path=[];h.onArrive=null;h.pos.x=p[0];h.pos.z=p[1];h.yawT=m.yaw();h.speed=v;h.state=moving?'walk':'idle'}
// Getting into position: people walk round a case on the line where they hold it, 0.32 out from its faces,
// measured as distance along that loop. Two people go the same way round, and whoever is ahead takes the spot
// further along, so nobody walks through anybody.
function loopOf(id){const R=rectOf(id,.32),[x0,x1,z0,z1]=R,W=x1-x0,H=z1-z0,P=2*(W+H),m=v=>((v%P)+P)%P;
 const at=p=>{const x=clamp(p[0],x0,x1),z=clamp(p[1],z0,z1),d=[z-z0,x1-x,z1-z,x-x0],k=d.indexOf(Math.min(...d));return[x-x0,W+z-z0,W+H+x1-x,2*W+H+z1-z][k]};
 const C=[[x0,z0,0],[x1,z0,W],[x1,z1,W+H],[x0,z1,2*W+H]];
 const len=(a,b,s)=>s>0?m(at(b)-at(a)):m(at(a)-at(b));
 const path=(a,b,s)=>{const sa=at(a),L=len(a,b,s),on=[clamp(a[0],x0,x1),clamp(a[1],z0,z1)],pts=[];if(Math.hypot(a[0]-on[0],a[1]-on[1])>.04)pts.push(on);
  pts.push(...C.map(c=>[c[0],c[1],s>0?m(c[2]-sa):m(sa-c[2])]).filter(c=>c[2]>1e-6&&c[2]<L-1e-6).sort((p,q)=>p[2]-q[2]).map(c=>[c[0],c[1]]));pts.push(b);return pts};
 // Does walking from a, direction s, for L metres pass the point q on the loop?
 const passes=(a,L,s,q)=>{const d=s>0?m(at(q)-at(a)):m(at(a)-at(q));return d>.05&&d<L+.3};
 return{at,len,path,passes,m,P}}
const walkSpeed=h=>h===player?PSPD.walk:PSPD.crew;
// Walk off from a case to a spot nearby, round the case rather than through it.
function stepOff(h,id,to){const L=loopOf(id),p=[h.pos.x,h.pos.z],[x0,x1,z0,z1]=rectOf(id,.32),on=[clamp(to[0],x0,x1),clamp(to[1],z0,z1)],s=L.len(p,on,1)<=L.len(p,on,-1)?1:-1;
 return walk(h,[...L.path(p,on,s),to],'idle',walkSpeed(h))}
async function formUp(id,team){const rid=run.id,L=loopOf(id),pos=h=>[h.pos.x,h.pos.z];team.forEach(m=>letGo(m.h));
 const goals=team.map(m=>m.at());let plan;
 if(team.length===1){const h=team[0].h,b=goals[0],s=L.len(pos(h),b,1)<=L.len(pos(h),b,-1)?1:-1;plan=[[h,b,s,0]]}
 else{let best=null;const[A,B]=team.map(m=>m.h);
  for(const s of[1,-1]){const ahead=L.m(s*(L.at(pos(B))-L.at(pos(A))))<L.P/2,lead=ahead?B:A,tail=ahead?A:B;
   const far=L.len(pos(tail),goals[0],s)>=L.len(pos(tail),goals[1],s)?0:1,cost=Math.max(L.len(pos(lead),goals[far],s),L.len(pos(tail),goals[1-far],s));
   if(!best||cost<best.cost)best={cost,s,lead,tail,far}}
  const{s,lead,tail,far}=best;if(team[far].h!==lead){team[far]=team[far].re(lead);team[1-far]=team[1-far].re(tail)}
  plan=[[lead,goals[far],s,0],[tail,goals[1-far],s,1]]}
 await Promise.all(plan.map(([h,b,s,k])=>{if(Math.hypot(h.pos.x-b[0],h.pos.z-b[1])<.03)return null;const p=Math.hypot(h.pos.x-b[0],h.pos.z-b[1])<.5?[b]:L.path(pos(h),b,s);return sleep(k*dur(.4)).then(()=>walk(h,p,'idle',team.length>1?PSPD.crew:walkSpeed(h)))}));guard(rid);
 for(const m of team){m.h.yawT=m.yaw();m.grip()}await sleep(dur(.25));guard(rid)}
// Roll a case in a straight line. Each frame the case moves first, then everyone holding it is set to their spot.
async function roll(id,to,team,v){const S=PROD.items[id],x0=S.x,z0=S.z,dx=to[0]-x0,dz=to[1]-z0,L=Math.hypot(dx,dz),rid=run.id;if(L<.005)return;
 const ta=Math.min(.35,L/v/2)+.001,T=L/v+ta;rumble(T);
 await tween(T,k=>{const f=trap(k*T,T,ta);setCase(id,x0+dx*f,z0+dz*f);for(const m of team)holdOn(m,v,k<1)},rid);setCase(id,to[0],to[1]);for(const m of team){holdOn(m,v,false)}}
// Who holds the case on one leg. Deck lane: walk beside it on the upstage side. Pull: walk backwards on the leading face.
function crewFor(id,dir,kind){const heavy=IT[id].w==='heavy',side=[0,-1],back=[-dir[0],-dir[1]],face=kind==='pull'?dir:back;
 if(kind==='lane')return heavy?pairUp(h=>beside(h,id,side,-LIFT,dir),h=>beside(h,id,side,LIFT,dir)):[beside(player,id,side,0,dir)];
 if(heavy&&kind!=='solo')return pairUp(h=>onFace(h,id,face,-LIFT),h=>onFace(h,id,face,LIFT));
 return[onFace(player,id,face,0)]}
// Take a case along a list of points, one straight leg at a time. kindOf names each leg.
async function trip(id,pts,kindOf){const S=PROD.items[id],it=IT[id],v=PSPD[it.w],rid=run.id;
 for(let i=0;i<pts.length;i++){const p=pts[i],a=[S.x,S.z],dx=p[0]-a[0],dz=p[1]-a[1],L=Math.hypot(dx,dz);if(L<.01)continue;
  const dir=[dx/L,dz/L],kind=kindOf(i,a,p,pts.length),team=crewFor(id,dir,kind);
  if(kind==='solo'&&it.w==='heavy')await treAside(id,i===pts.length-1?it.tre:null);
  if(PROD.job&&p[0]<-7.05&&lvlOf(p[0],p[1])==='deck'){await PROD.job;guard(rid)}
  await formUp(id,team);await roll(id,p,team,v);guard(rid)}}
// Tre lets go for the last push and steps to where he’s needed next.
async function treAside(id,spot){const t=crew.tre,S=PROD.items[id],rid=run.id;letGo(t);
 const to=spot||[clamp(t.pos.x+(Math.sign(t.pos.x-player.pos.x)||1)*.35,-6.85,6.85),-15.55],L=loopOf(id),p=[t.pos.x,t.pos.z],me=[player.pos.x,player.pos.z];
 const s=[1,-1].sort((a,b)=>(L.passes(p,L.len(p,to,a),a,me)-L.passes(p,L.len(p,to,b),b,me))||(L.len(p,to,a)-L.len(p,to,b)))[0];
 await walk(t,Math.hypot(to[0]-p[0],to[1]-p[1])<.6?[to]:L.path(p,to,s),'idle',PSPD.crew);guard(rid);faceTo(t,S.x,S.z)}
// The truck aisle: walk a case between its slot and the dock with one hand on it, from beside it.
async function aisleRoll(id,toX,ppl){const S=PROD.items[id],dir=[Math.sign(toX-S.x),0],team=ppl.map(([h,lat])=>inAisle(h,id,lat,dir));
 for(const m of team){m.h.yawT=m.yaw();m.grip()}await sleep(dur(.3));await roll(id,[toX,S.z],team,PSPD[IT[id].w]*.9);for(const m of team)letGo(m.h)}
// Into the aisle beside a case in the truck: whoever goes deeper walks in first, so nobody has to squeeze past.
async function aisleIn(id,ppl){const S=PROD.items[id],rid=run.id;const order=ppl.slice().sort((p,q)=>p[1]-q[1]);
 for(let i=0;i<order.length;i++){const[h,lat]=order[i],to=[S.x+lat,AISLE],w=go(h,to);if(i===order.length-1)await w;else await until(()=>h.pos.x<to[0]+1.2||!h.path.length,8);guard(rid)}
 await until(()=>ppl.every(([h])=>!h.path.length),12);guard(rid)}
const until=(fn,max=10)=>new Promise(res=>{const t0=gt;const f=()=>{if(fn()||gt-t0>max)res();else sleep(0).then(f)};f()});
// Lou walks a light case out to the dock, then goes back to his spot by the door.
async function louOut(id){const S=PROD.items[id],it=IT[id],L=crew.lou,lat=it.sz[0]/2-.3,rid=run.id;
 say(L,pick(['Coming out!','Rolling!','Got it, coming to you.']),2.4);await go(L,[S.x+lat,AISLE]);guard(rid);
 await aisleRoll(id,HX,[[L,lat]]);guard(rid);S.st='out';say(L,'All yours.',2);PROD.job=louHome();await PROD.job;PROD.job=null}
async function louHome(){const L=crew.lou;await walk(L,[[L.pos.x,AISLE],[-11.75,AISLE],CREW.lou.p],'idle',PSPD.crew);L.yawT=CREW.lou.yaw}
// Lou takes a case from the dock into its slot. PROD.job settles once the dock is clear; PROD.lou once he’s back by the door.
function louIn(id){const S=PROD.items[id],it=IT[id],L=crew.lou,lat=-(it.sz[0]/2-.3),prev=PROD.lou;let clear,me;const job=new Promise(r=>clear=r);PROD.job=job;
 me=(async()=>{try{if(prev)await prev;await walk(L,[[-11.75,AISLE],[S.x+lat,AISLE]],'idle',PSPD.crew);until(()=>S.x<-12.3,20).then(clear);
  await aisleRoll(id,it.slot[0],[[L,lat]]);setCase(id,it.slot[0],it.slot[1]);sfx('thunk');await louHome()}catch(e){if(e!==CANCEL)console.error(e)}
  finally{clear();if(PROD.job===job)PROD.job=null;if(PROD.lou===me)PROD.lou=null}})();PROD.lou=me;return me}
// Two people lift a top sub onto the bottom one on a count, then slide it home. Run backwards, it comes down.
async function stack(id,up){const S=PROD.items[id],it=IT[id],rid=run.id,top=DECK+1.4,zBack=it.at[1],zOn=IT[it.stack].at[1],team=pairUp(h=>onFace(h,id,[0,-1],-LIFT,.16),h=>onFace(h,id,[0,-1],LIFT,.16));
 const dl=S.dl,moveTo=(z,y)=>{setCase(id,S.x,z,y);dl.position.set(0,DECK-y,zBack-z);for(const m of team)holdOn(m,1.2,false)};
 if(up){await formUp(id,team);say(crew.tre,'On three. One, two, three!',2.4);await sleep(dur(1.2));guard(rid);
  await tween(dur(1.1),k=>moveTo(zBack,lerp(DECK,top+.03,smooth(k))),rid);sfx('thump');
  await tween(dur(.9),k=>{moveTo(lerp(zBack,zOn,smooth(k)),top+.03);for(const m of team)m.h.state=k<1?'walk':'idle'},rid);moveTo(zOn,top);sfx('thunk')}
 else{dl.visible=false;moveTo(zOn,top);for(const m of team){m.h.yawT=m.yaw();m.grip()}say(crew.tre,'Slide it to us. Easy.',2.2);await sleep(dur(.6));guard(rid);
  await tween(dur(.9),k=>{moveTo(lerp(zOn,zBack,smooth(k)),top+.03);for(const m of team)m.h.state=k<1?'walk':'idle'},rid);dl.visible=true;
  say(crew.tre,'Down on three. Legs, not back.',2.4);await sleep(dur(.9));guard(rid);await tween(dur(1.1),k=>moveTo(zBack,lerp(top+.03,DECK,smooth(k))),rid);moveTo(zBack,DECK);dl.position.set(0,0,0);sfx('thump')}
 for(const m of team)letGo(m.h)}

// ---- Setting up and striking ----
// What happens when a case reaches its spot.
async function setUp(id){const it=IT[id],S=PROD.items[id],rid=run.id,G=it.gear?GEAR[it.gear]:null;letGo(player);
 if(!G){sfx('thunk');return}
 if(it.back){await walk(player,[spotOn(id,[0,-1],0,.32+it.back)],'idle',PSPD.walk);guard(rid);faceTo(player,S.x,S.z)}
 if(isArr(it)){const s=it.gear==='arrL'?1:-1,t=crew.tre;
  await tween(dur(.3),k=>S.c.scale.setScalar(Math.max(.01,1-k)),rid);hideCase(id);G.g.visible=G.ch.visible=true;G.y=1.95;sfx('thunk');
  reach(t,0,[7.55*s,1.95,-11.35],0);reach(t,1,[7.55*s,1.95,-11.1],0);say(t,'Bumper’s pinned. Safety’s on.',2.4);await sleep(dur(1.4));guard(rid);letGo(t);faceTo(t,8*s,-11.3);
  speak('rosa','Clear underneath! Bringing it up.');motor();await tween(dur(4.4),k=>{G.y=1.95+5*smooth(k)},rid);sfx('thunk');return}
 hideCase(id);G.visible=true;
 if(it.gear==='riser'){sfx('thump');await tween(dur(.6),k=>{const e=smooth(k);G.scale.set(lerp(.42,1,e),1,1);G.position.y=-.55*(1-e)},rid)}
 else if(it.gear==='lz'){speak('marco','Hanging them now.');motor();await tween(dur(1.4),k=>{G.position.y=-1.2*(1-smooth(k))},rid);PROD.lzTest=gt+2.6;SHOW.force={pat:'fan',cols:['green','white'],I:.75,until:gt+2.6}}
 else if(it.gear.startsWith('pa')){sfx('thump');speak('tre',pick(['That’s seated.','Square. Nice.','Locked in.']))}
 else{if(it.gear==='decks'){const k=crew.kev;reach(k,0,[.95,2.3,-12.55],0);reach(k,1,[.95,2.3,-12.75],0)}
  await tween(dur(.4),k=>{G.position.y=.3*(1-smooth(k))},rid);sfx('thunk');if(it.gear==='decks'){letGo(crew.kev);speak('kev','I’ll cable it. Thank you.')}
  if(it.gear==='sfx'){co2Blast([0,1,2,3],.35);speak('marco','CO2 works. Pyro waits for the fire marshal.')}}
 G.position.y=0;G.scale.set(1,1,1)}
// Striking: everyone takes their spot, the gear comes down, and the case shows up where it goes.
async function strike(id){const it=IT[id],S=PROD.items[id],G=it.gear?GEAR[it.gear]:null,rid=run.id,heavy=it.w==='heavy',[ax,az]=it.at;
 setCase(id,ax,it.stack?IT[it.stack].at[1]:az,it.stack?DECK+1.4:undefined);
 const nx=routeOut(id)[0],d=[nx[0]-ax,nx[1]-az],L=Math.hypot(d[0],d[1])||1,n=[d[0]/L,d[1]/L];
 const team=heavy?pairUp(h=>onFace(h,id,n,-LIFT),h=>onFace(h,id,n,LIFT)):[onFace(player,id,n,0)],spot=m=>{const p=m.at();return it.back?[p[0]+n[0]*it.back,p[1]+n[1]*it.back]:p};
 // Tre walks first, then you, so two people never cross paths.
 const arr=isArr(it);for(const m of team.slice().sort((a,b)=>(a.h===player)-(b.h===player))){await go(m.h,m.h===crew.tre&&arr?it.tre:spot(m));guard(rid)}
 for(const m of team)if(!(m.h===crew.tre&&arr))m.h.yawT=m.yaw();
 if(!G)return;// kegs are already in their case
 if(arr){const s=it.gear==='arrL'?1:-1,t=crew.tre;faceTo(t,8*s,-11.3);speak('rosa','Clear underneath! Bringing it down.');motor();await tween(dur(4.4),k=>{G.y=6.95-5*smooth(k)},rid);
  reach(t,0,[7.55*s,1.95,-11.35],0);reach(t,1,[7.55*s,1.95,-11.1],0);say(t,'Safety’s off. Bumper’s free.',2.4);await sleep(dur(1.2));guard(rid);letGo(t);
  await tween(dur(.3),k=>{G.g.scale.setScalar(Math.max(.01,1-k))},rid);G.g.visible=G.ch.visible=false;G.g.scale.set(1,1,1)}
 else if(it.gear==='riser'){await tween(dur(.5),k=>{const e=smooth(k);G.scale.set(lerp(1,.42,e),1,1);G.position.y=-.55*e},rid);G.visible=false}
 else if(it.gear==='lz'){motor();await tween(dur(1.2),k=>{G.position.y=-1.2*smooth(k)},rid);G.visible=false}
 else if(it.gear.startsWith('pa')){G.visible=false}
 else{await tween(dur(.35),k=>{G.position.y=.3*smooth(k)},rid);G.visible=false}
 if(!arr){G.position.y=0;G.scale.set(1,1,1)}
 await showCase(id,S.x,S.z,it.stack?DECK+1.4:undefined);guard(rid);sfx('thunk');
 if(it.back){const m=team[0];await walk(player,[m.at()],'idle',PSPD.walk);guard(rid);player.yawT=m.yaw()}
 if(it.stack)await stack(id,false)}

// ---- Turning the venue between a working room (house lights, no crowd, no show) and a show ----
const SET=['riser','decks','paL','paL2','paR','paR2','sfx','lz','foh'];
function gearAll(on){for(const k of SET){GEAR[k].visible=on;GEAR[k].position.y=0;GEAR[k].scale.set(1,1,1)}for(const k of['arrL','arrR']){const A=GEAR[k];A.g.visible=A.ch.visible=on;A.y=on?6.95:1.95;A.g.scale.set(1,1,1)}}
function prodShowState(on){for(const c of crowd)c.g.visible=on;for(const k of FAR.fk?['glow']:['body','head','arm','glow'])if(FAR[k])FAR[k].visible=on;if(FAR.fk)for(const f of FAR.fk)f.m.visible=on;FAR.off=!on;if(PPH)PPH.o.visible=on;dj.g.visible=on;
 for(const s of spinners){s.baseY=on?1.1:-30;setPoiVis(s,on)}
 for(const n of npcs){if(on){place(n,NPCS[n.i].pos,0);faceTo(n,-7.6,21.1);n.yaw=n.yawT}else{stopSmoke(n);place(n,[-60,60])}n.g.visible=on}
 PROD.lights=!on;SHOW.manual=!on;if(PROD.hemi){PROD.hemi.intensity=on?1.35:2.9;PROD.hemi.color.setHex(on?0x8c8cff:0xfff3e2);PROD.hemi.groundColor.setHex(on?0x221418:0x5a5048)}if(LZ.im)LZ.im.visible=on;workLights(!on)}
// the house lights: long fixtures up in the ceiling, only on while there's work to do
function workLights(on){if(!PROD.wl){const g=PROD.wl=new T.Group();scene.add(g);const m=new T.MeshBasicMaterial({color:new T.Color(3.2,3.1,2.9),fog:false});for(const z of[-9,-3,3,9])for(const x of[-7.5,0,7.5]){const f=mesh(box(3,.05,.16),m,x,7.55,z,g);f.userData.mir=1;f.layers.enable(1);mesh(box(3.05,.09,.24),lam(0x24242a),x,7.63,z,g)}for(const x of[-14.2,-18.4])mesh(box(1.4,.04,.14),m,x,3.76,-13.55,g)}if(PROD.wl.visible!==on||PROD.wlE===undefined){PROD.wl.visible=on;PROD.wlE=1;scene.fog.density=on?.009:.027;envShot()}}
function crewHome(){for(const k in crew){const h=crew[k],C=CREW[k];letGo(h);h.baseY=prodY(...C.p);place(h,C.p,C.yaw);h.state='idle';h.g.visible=k!=='fm'}barT.nick='Dani';bouncer.nick='Ray'}
function prodReset(){Object.assign(PROD,{ph:'',min:840,calls:[],carry:null,busy:false,miss:{in:0,out:0,check:0},tips:[],checks:{sound:false,marshal:false},mq:0,late:0,show:false,doors:null,fmHere:false,ready:false,strapped:false,noPyro:false,lzTest:0,late8:false,job:null,lou:null});
 for(const id in IT){const it=IT[id],S=PROD.items[id];S.st='truck';S.c.visible=true;S.vis=true;S.c.scale.set(1,1,1);S.dl.visible=true;S.dl.position.set(0,0,0);setCase(id,it.slot[0],it.slot[1])}
 gearAll(false);for(const k in MARKS)MARKS[k].m.visible=true;for(const z in ZONES)ZONES[z].m.visible=false;
 crewHome();player.prodY=true;PROD.dockT=1;letGo(player);closeBooth();notes.length=0;$('#tipc').hidden=true;$('#bOut').hidden=true}
function prodRestore(){if(!PROD.ph&&!PROD.show)return;PROD.ph='';PROD.show=false;PROD.calls=[];PROD.carry=null;PROD.busy=false;PROD.noPyro=false;PROD.job=null;PROD.lou=null;
 gearAll(true);for(const id in PROD.items)hideCase(id);for(const k in MARKS)MARKS[k].m.visible=false;for(const z in ZONES)ZONES[z].m.visible=false;for(const k in crew){letGo(crew[k]);crew[k].g.visible=false}
