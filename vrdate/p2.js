 delete barT.nick;delete bouncer.nick;player.prodY=false;player.baseY=0;letGo(player);PROD.dockT=0;prodShowState(true);closeBooth();ledMsg=null;
 notes.length=0;$('#tipc').hidden=true;$('#bOut').hidden=true;$('#psheet').hidden=true;if(sheetRes){sheetRes(null);sheetRes=null}pUI()}

// ---- The day ----
const START=[-9.6,-13.9];
async function prodStart(){if(vrOn){toast('Production day runs on phones and computers for now.');return}
 initAudio();const rid=++run.id;mode='cine';resetNight();date.g.visible=false;setUI();prodReset();prodShowState(false);PROD.ph='in';where='prod';pUI();
 player.baseY=DECK;place(player,START,-Math.PI/2);player.g.visible=true;player.state='idle';
 skipFn=()=>{prodGo();fade(0,.3)};
 shot({dur:7.4,from:[-6.5,3.2,-6.5],to:[-8.4,2.6,-9.6],look:[-13,2,-13.6],lookTo:[-15.5,1.8,-13.6]});
 await fade(0,.6);guard(rid);caption('2:00 PM. Load-in.','Production day','Doors at 8. The crew calls it, you and Tre move it.');sfx('door');
 await sleep(3.4);guard(rid);caption('Read the stencils. Learn the stage.','','Stage left is the performer’s left, facing the crowd.');
 await sleep(3.6);guard(rid);await fade(1,.3);guard(rid);prodGo();await fade(0,.35)}
function prodGo(){run.id++;mode='prod';cine.shot=null;setUI();caption('');PROD.ph='in';place(player,START,-Math.PI/2);player.state='idle';
 camYaw=1.3;camPitch=.32;camDist=coarse?4.6:4.2;snapCam=true;pUI();renderCalls();sleep(.6).then(()=>{if(mode==='prod')nextCalls()})}

// Calls: up to two crew members at a time, each asking for one thing, in an order the truck allows.
const callOf=it=>PROD.ph==='out'?it.out:it.in;
const sameRow=(id,f)=>PACK.filter(j=>IT[j].row===IT[id].row&&f(IT[j].pos,IT[id].pos));
const dependsOn=id=>Object.keys(IT).filter(j=>IT[j].stack===id||IT[j].needs===id);
function wantOK(id){const it=IT[id],st=j=>PROD.items[j].st;
 if(PROD.ph==='out')return st(id)==='placed'&&sameRow(id,(a,b)=>a>b).every(j=>st(j)==='gone')&&dependsOn(id).every(j=>st(j)==='gone');
 return st(id)==='truck'&&sameRow(id,(a,b)=>a<b).every(j=>st(j)!=='truck')&&(!it.needs||st(it.needs)==='placed')&&(!it.stack||st(it.stack)==='placed')}
function nextCalls(){if(PROD.ph!=='in'&&PROD.ph!=='out')return;const order=PROD.ph==='out'?ORDER_OUT:PACK;
 while(PROD.calls.length<2){const who=PROD.calls.map(c=>c.who),id=order.find(i=>wantOK(i)&&!PROD.calls.some(c=>c.id===i)&&!who.includes(callOf(IT[i])[0]));if(!id)break;
  const[w,text]=callOf(IT[id]);PROD.calls.push({id,who:w,text});speak(w,text)}
 renderCalls();pUI()}
function speak(w,text){const h=w==='dani'?barT:w==='ray'?bouncer:crew[w];if(!h)return;if(h!==barT&&h!==bouncer&&h.state!=='walk'&&!h.ov.hand[0]&&!h.ov.hand[1])faceTo(h,player.pos.x,player.pos.z);say(h,text,Math.min(6.5,2.4+text.length/24))}
function renderCalls(){const L=$('#pCalls');L.textContent='';
 for(const c of PROD.calls){const W=WHO[c.who],it=IT[c.id],li=document.createElement('li'),i=document.createElement('i'),d=document.createElement('div'),sm=document.createElement('small'),q=document.createElement('q'),sp=document.createElement('span'),mine=PROD.carry===c.id;
  if(W.f){i.className='pf';i.style.backgroundPosition=facePos(W.f)}else i.textContent=W.n[0];i.style.setProperty('--c',W.c);sm.textContent=`${W.n} · ${W.r}`;q.textContent=c.text;
  sp.textContent=PROD.ph==='out'?(mine?'At the dock. Which part of the truck?':'Strike it, case it, roll it to the dock.'):(mine?'Off the truck. Where does it go?':it.w==='heavy'?`Heavy: walk ${it.sten} out with Tre.`:`Ask Lou for the case stenciled ${it.sten}.`);
  li.classList.toggle('go',mine);d.append(sm,q,sp);li.append(i,d);L.append(li)}
 if(!PROD.calls.length){const li=document.createElement('li');
  li.textContent=PROD.ph==='check'?`Sound check: ${PROD.checks.sound?'done':'to do'} · Fire marshal: ${PROD.checks.marshal?'signed off':PROD.fmHere?'waiting on you':'on the way'} · Doors when you’re ready`:PROD.ph==='out'&&outDone()?'Truck’s loaded. Strap it down.':'Waiting on the next call…';L.append(li)}}
const outDone=()=>Object.values(PROD.items).every(s=>s.st==='gone');
const countSt=st=>Object.values(PROD.items).filter(s=>s.st===st).length;

// Notes: crew corrections and pro tips, one card at a time.
const notes=[];let noteT=0;
function note(h,t,bad){notes.push({h,t,bad});if(notes.length>2)notes.splice(0,notes.length-2);if($('#tipc').hidden)nextNote()}
function nextNote(){const n=notes.shift(),el=$('#tipc');clearTimeout(noteT);if(!n){el.hidden=true;return}$('#tipH').textContent=n.h;$('#tipT').textContent=n.t;el.classList.toggle('bad',!!n.bad);el.hidden=false;noteT=setTimeout(nextNote,Math.max(4000,n.t.length*50))}
$('#tipc').onclick=nextNote;
function learn(t){if(!t||PROD.tips.includes(t))return;PROD.tips.push(t);note('Pro tip',t);$('#pTipsN').textContent=PROD.tips.length}
function mistake(kind,w,text,tip){PROD.miss[kind]++;PROD.min+=5;speak(w,text);note(`${WHO[w].n} · ${WHO[w].r}`,text,true);sfx('miss');if(tip)learn(TIPX[tip]||tip);pUI()}

// The list sheet: a stand-in for tapping things in the 3D view.
let sheetRes=null;
function sheet(title,sub,items,read){return new Promise(res=>{if(sheetRes)sheetRes(null);sheetRes=res;$('#psT').textContent=title;$('#psS').textContent=sub||'';$('#psS').hidden=!sub;const L=$('#psL');L.textContent='';
 for(const it of items){const b=document.createElement(read?'div':'button');if(read)b.className='ptip';else b.dataset.v=it.id;
  if(it.sten){const s=document.createElement('span');s.className='sten';s.textContent=it.sten;b.append(s)}
  const t=document.createElement('span');t.textContent=it.txt||'';if(it.sub){const sm=document.createElement('small');sm.textContent=it.sub;t.append(sm)}b.append(t);L.append(b)}
 const x=document.createElement('button');x.className='x';x.dataset.v='';x.textContent=read?'Close':'Never mind';L.append(x);
 $('#psheet').hidden=false;$('#psheet').scrollTop=0;pUI()})}
$('#psL').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!sheetRes)return;const r=sheetRes;sheetRes=null;$('#psheet').hidden=true;pUI();sfx('click');r(b.dataset.v||null)});

function wrongSpot(it,k){const want=MARKS[it.mark],got=MARKS[k];
 if(want.lbl===got.lbl){const sl=it.mark.endsWith('SL');return `Other side! Stage ${sl?'left':'right'} is the performer’s ${sl?'left':'right'} when they face the crowd. From the floor, that’s your ${sl?'right':'left'}.`}
 return `That’s ${got.desc}. ${it.sten} goes to ${want.desc}.`}
// Which kind of hold each leg uses, going in and coming out.
const kIn=id=>(i,a,b,n)=>i===n-1?(IT[id].stack?'push':'solo'):isLane(id,a,b)?'lane':(IT[id].lvl==='deck'&&IT[id].row==='B'&&i===0)?'pull':'push';
const kOut=id=>(i,a,b)=>i===0?'pull':isLane(id,a,b)?'lane':'push';

// Load-in, step 1: call a case off the truck. Lou walks light ones out; heavy ones, you and Tre walk out together.
async function grabIn(id){if(PROD.busy||PROD.carry)return;const it=IT[id],S=PROD.items[id],rid=run.id;if(S.st!=='truck')return;
 if(!PROD.calls.some(c=>c.id===id)){const c=PROD.calls[0];mistake('in',c?c.who:'rosa',c?`Not that one. That case says ${it.sten}. I need ${IT[c.id].sten}.`:'Hold up. Nobody called for that one yet.','stencil');return}
 PROD.busy=true;pUI();
 try{if(it.w==='heavy'){const lat=it.sz[0]/2-.3,me=it.row==='A'?-lat:lat,ppl=[[player,me],[crew.tre,-me]];
   say(crew.lou,'That’s a two-person case. Tre’s on his way.',2.6);await aisleIn(id,ppl);guard(rid);
   say(crew.tre,'Got my end. Walk it out with me.',2.6);await aisleRoll(id,HX,ppl);guard(rid);S.st='out';learn(TIPX.team)}
  else{say(player,`Lou! ${it.sten}, please.`,2.2);await Promise.all([louOut(id),go(player,it.row==='A'?W_A:W_B)]);guard(rid)}
  PROD.carry=id;faceTo(player,S.x,S.z);renderCalls();toast(`${it.sten} is off the truck. Tap Place, or tap the tape where it goes.`)}
 finally{PROD.busy=false;pUI()}}
// Load-in, step 2: say where it goes. Wrong spot? The crew stops you before you roll.
async function placeIn(k){if(PROD.busy)return;if(!PROD.carry){toast('Call a case off the truck first.');return}
 const id=PROD.carry,it=IT[id],rid=run.id;
 if(k!==it.mark){const c=PROD.calls.find(c=>c.id===id);mistake('in',c?c.who:'rosa',wrongSpot(it,k),MARKS[it.mark].lbl===MARKS[k].lbl?'sides':null);return}
 PROD.busy=true;PROD.items[id].st='moving';pUI();
 try{if(PROD.job){await PROD.job;guard(rid)}
  await trip(id,routeIn(id),kIn(id));guard(rid);
  if(it.stack){await stack(id,true);guard(rid)}
  await setUp(id);guard(rid);finish(id)}
 finally{PROD.busy=false;pUI()}}
// Load-out, step 1: strike a piece, case it, and roll it back to the dock.
async function grabOut(id){if(PROD.busy||PROD.carry)return;const it=IT[id],S=PROD.items[id],rid=run.id;if(S.st!=='placed')return;
 if(!PROD.calls.some(c=>c.id===id)){const c=PROD.calls[0];mistake('out',c?c.who:'rosa',c?`Not yet. ${IT[c.id].sten} goes on the truck first.`:'Hold up. Nobody called for that one yet.','order');return}
 PROD.busy=true;pUI();
 try{if(PROD.job){await PROD.job;guard(rid)}await strike(id);guard(rid);S.st='moving';await trip(id,routeOut(id),kOut(id));guard(rid);
  S.st='dock';PROD.carry=id;letGo(player);letGo(crew.tre);renderCalls();toast(`${it.sten} is at the dock. Tap Load, or tap where it rides in the truck.`)}
 finally{PROD.busy=false;pUI()}}
// Load-out, step 2: tell Lou where it rides. Heavy cases, you and Tre walk into the truck yourselves.
async function placeOut(z){if(PROD.busy)return;if(!PROD.carry){toast('Strike something and roll it to the dock first.');return}
 const id=PROD.carry,it=IT[id],S=PROD.items[id],rid=run.id;
 if(it.zone!==z){mistake('out','lou',`Not there. ${ZTIP[it.zone]}`,null);return}
 PROD.busy=true;pUI();
 try{if(it.w==='heavy'){if(PROD.lou){await PROD.lou;guard(rid)}const lat=it.sz[0]/2-.3,dir=[-1,0];say(crew.lou,`${ZONES[z].n}. Walk it in, I’ll call your clearance.`,2.6);
   const team=pairUp(h=>inAisle(h,id,-lat,dir),h=>inAisle(h,id,lat,dir));await formUp(id,team);guard(rid);const lead=team[0].h,tail=team[1].h;await aisleRoll(id,it.slot[0],[[lead,-lat],[tail,lat]]);guard(rid);setCase(id,it.slot[0],it.slot[1]);sfx('thunk');S.st='gone';
   const out=go(tail,tail===player?CLR:CREW.tre.p);await until(()=>tail.pos.x>lead.pos.x+1.1,6);guard(rid);await Promise.all([out,go(lead,lead===player?CLR:CREW.tre.p)]);guard(rid)}
  else{await stepOff(player,id,CLR);guard(rid);S.st='gone';louIn(id)}
  finish(id)}
 finally{PROD.busy=false;pUI()}}
function finish(id){const it=IT[id],i=PROD.calls.findIndex(c=>c.id===id),w=i>=0?PROD.calls[i].who:callOf(it)[0];if(i>=0)PROD.calls.splice(i,1);PROD.carry=null;
 if(PROD.ph==='in'){PROD.items[id].st='placed';speak(w,pick(['Perfect.','That’s it, thank you.','Nice. Right where it goes.','Good hustle.']));learn(it.tip);
  if(!Object.keys(IT).some(j=>IT[j].mark===it.mark&&PROD.items[j].st!=='placed'))MARKS[it.mark].m.visible=false;
  if(countSt('placed')===PACK.length){toCheck();return}}
 else{speak(w,pick(['On the truck. Thank you.','Good, next.','That’s how you pack a truck.']));learn(ZTIP[it.zone]);if(outDone())sleep(1.4).then(()=>{if(PROD.ph==='out')speak('rosa','That’s the last case. Strap it down and we’re out of here.')})}
 renderCalls();pUI();sleep(1.2).then(()=>{if(mode==='prod')nextCalls()})}

async function doGrab(){if(PROD.carry){toast(PROD.ph==='out'?'Load the case at the dock first.':'Place the case you’ve got first.');return}
 if(PROD.ph==='in'){const ids=PACK.filter(i=>PROD.items[i].st==='truck'),free=i=>sameRow(i,(a,b)=>a<b).every(j=>PROD.items[j].st!=='truck');
  const v=await sheet('On the truck','Every case is stenciled. Read it before you call for it.',ids.map(i=>({id:i,sten:IT[i].sten,txt:`${ZONES[IT[i].zone].n} of the truck`,sub:free(i)?(IT[i].w==='heavy'?'At the doors · two-person lift':'At the doors'):'Behind other cases'})));if(v)soft(grabIn(v))}
 else if(PROD.ph==='out'){const ids=ORDER_OUT.filter(i=>PROD.items[i].st==='placed');
  const v=await sheet('Still set up','Strike it, case it, then roll it to the dock.',ids.map(i=>({id:i,sten:IT[i].sten,txt:IT[i].name})));if(v)soft(grabOut(v))}}
async function doPlace(){if(!PROD.carry){toast(PROD.ph==='out'?'Strike something and roll it to the dock first.':'Call a case off the truck first.');return}
 if(PROD.ph==='in'){const ks=Object.keys(MARKS).filter(k=>MARKS[k].m.visible);const v=await sheet(`Where does ${IT[PROD.carry].sten} go?`,'Pick the tape mark. The crew already told you where they want it.',ks.map(k=>({id:k,sten:MARKS[k].lbl,txt:MARKS[k].tag})));if(v)soft(placeIn(v))}
 else{const v=await sheet(`Where does ${IT[PROD.carry].sten} ride?`,'Last on, first off. Think about the next load-in.',Object.keys(ZONES).map(z=>({id:z,sten:ZONES[z].n.toUpperCase(),txt:ZONES[z].sub})));if(v)soft(placeOut(v))}}
function repeatCalls(){PROD.calls.forEach((c,i)=>sleep(i*2.6).then(()=>{if(mode==='prod')speak(c.who,c.text)}));if(!PROD.calls.length)toast('No open calls right now.')}
function showTips(){sheet(`Pro tips: ${PROD.tips.length} of ${TIP_TOTAL}`,PROD.tips.length?'':'Tips show up as you work. Mistakes teach them too.',PROD.tips.map(t=>({txt:t})),true)}

// ---- Sound check, the fire marshal, doors ----
const FOH_SEAT=[-5.5,7.6];
function toCheck(){PROD.ph='check';PROD.calls=[];speak('rosa','That’s the load-in. FOH is live: sound check with Kev, then walk the fire marshal.');
 note('Rosa · Stage manager','Load-in’s done. Next: sound check at FOH, the fire marshal walkthrough, then doors.');sfx('yay');
 const fm=crew.fm;fm.baseY=0;place(fm,CREW.fm.p,Math.PI);fm.g.visible=true;
 walk(fm,[[.6,11.5],[.9,-9.4]],'idle',2.2).then(()=>{if(PROD.ph!=='check')return;PROD.fmHere=true;speak('fm','Fire marshal. I’ll walk your pyro and CO2 whenever you’re ready.');renderCalls();pUI()});
 renderCalls();pUI()}
async function goBooth(){if(PROD.busy)return;const rid=run.id;PROD.busy=true;pUI();try{await go(player,FOH_SEAT);guard(rid);faceTo(player,-5.5,6);await sleep(.2);guard(rid)}finally{PROD.busy=false;pUI()}openBooth(true)}
async function doMarshal(){if(PROD.busy)return;const rid=run.id,fm=crew.fm;PROD.busy=true;pUI();
 try{await go(player,[fm.pos.x+1.1,fm.pos.z+.2]);guard(rid);faceTo(player,fm.pos.x,fm.pos.z);faceTo(fm,player.pos.x,player.pos.z)}finally{PROD.busy=false;pUI()}
 let first=0;
 for(const q of MQ){let tries=0;for(;;){speak('fm',q.q);const v=await sheet('Fire marshal walkthrough',q.q,shuf(q.a.map((a,i)=>({id:String(i),txt:a}))));guard(rid);if(v===null)return;
   if(v==='0'){if(!tries)first++;sfx('good');break}tries++;mistake('check','fm',q.why,null)}learn(q.why)}
 PROD.checks.marshal=true;PROD.mq=first;speak('fm',first===MQ.length?'Cleanest walkthrough I’ve had all month. You’re signed off.':'You’re signed off. Pyro is a go.');sfx('yay');checkReady();renderCalls();pUI()}
function checkReady(){if(PROD.checks.sound&&PROD.checks.marshal&&!PROD.ready){PROD.ready=true;sleep(1.5).then(()=>{if(PROD.ph==='check')speak('ray','Line’s around the block. Doors whenever you say.')})}}
async function doDoors(){if(PROD.ph!=='check')return;
 if(!PROD.checks.sound||!PROD.checks.marshal){const v=await sheet('Open doors now?',!PROD.checks.marshal?'The fire marshal hasn’t signed off, so the pyro stays off tonight.':'You skipped the sound check. The first drop might squeal.',[{id:'go',sten:'DOORS',txt:'Open them anyway'},{id:'no',sten:'WAIT',txt:'Finish the checks first'}]);if(v!=='go')return}
 soft(openDoors())}
async function openDoors(){const rid=++run.id;mode='cine';setUI();pUI();closeBooth();PROD.doors=PROD.min;PROD.late=Math.max(0,Math.round(PROD.min-1200));PROD.noPyro=!PROD.checks.marshal;PROD.ph='show';
 await fade(1,.4);guard(rid);prodShowState(true);for(const k in crew){letGo(crew[k]);crew[k].g.visible=false}delete barT.nick;delete bouncer.nick;PROD.dockT=0;
 place(player,SPOT.floor.p,Math.PI);player.prodY=false;player.baseY=0;letGo(player);player.state='cheer';where='floor';audioTo('inside');
 const until=clamp(jumpToDrop(),5,9);shot({dur:until+1,from:[0,3.2,-10.6],to:[0,4.2,-9],look:[0,1.4,4],lookTo:[0,1.5,8]});
 caption(`${fmtClock(PROD.min)}. Doors.`,'Production day',PROD.late?`${PROD.late} minutes late, but the room is full.`:'Right on time. The room is full.');
 await fade(0,.4);guard(rid);await sleep(until+.6);guard(rid);await fade(1,.3);guard(rid);startSolo();PROD.show=true;$('#bOut').hidden=false;$('#dstat').textContent='Your production. Load out when the night’s done.';await fade(0,.4);
 if(!PROD.checks.sound)sleep(9).then(()=>{if(PROD.show&&audioOK){tone(actx.currentTime+.01,2650,1.5,.07,'sine',2700);toast('Feedback! That’s what the sound check is for.',3400)}})}

// ---- Load-out and the report ----
async function startLoadOut(){const rid=++run.id;PROD.show=false;$('#bOut').hidden=true;mode='cine';setUI();endGame(true);closeMenu();closeChat();endDance(true);busy=false;
 await fade(1,.4);guard(rid);prodShowState(false);PROD.ph='out';PROD.min=1425;PROD.calls=[];PROD.carry=null;PROD.strapped=false;PROD.job=null;PROD.lou=null;
 for(const id in PROD.items){const S=PROD.items[id];S.st='placed';if(IT[id].gear)hideCase(id);else{setCase(id,...IT[id].at);S.c.visible=true;S.vis=true}}
 gearAll(true);for(const k in MARKS)MARKS[k].m.visible=false;for(const z in ZONES)ZONES[z].m.visible=true;crewHome();
 if(player.held)removeProp(player.held);stopSmoke(player);letGo(player);player.prodY=true;player.baseY=0;place(player,[-2.4,-9.4],Math.PI);player.state='idle';where='prod';PROD.dockT=1;
 shot({dur:6.5,from:[3.5,3.6,-2],to:[1.5,3,-5],look:[0,2.5,-13],lookTo:[-4,2,-13]});caption('11:45 PM. Load-out.','Production day','The crowd went home. The crew didn’t.');
 await fade(0,.4);guard(rid);await sleep(4.4);guard(rid);await fade(1,.3);guard(rid);
 run.id++;mode='prod';cine.shot=null;setUI();caption('');camYaw=.3;camPitch=.3;camDist=coarse?4.6:4.2;snapCam=true;pUI();renderCalls();await fade(0,.35);sleep(.4).then(()=>{if(mode==='prod')nextCalls()})}
async function doStrap(){if(PROD.busy||!outDone()||PROD.strapped)return;const rid=run.id,L=crew.lou;PROD.busy=true;pUI();
 try{if(PROD.lou){await PROD.lou;guard(rid)}
  await go(L,[-12.95,AISLE]);guard(rid);await go(player,[-12.15,AISLE]);guard(rid);faceTo(player,-17,AISLE);faceTo(L,-17,AISLE);
  for(let i=0;i<3;i++){reach(player,1,[-12.7,1.85+i*.45,-12.22],0);reach(L,0,[-13.25,1.85+i*.45,-14.88],0);await sleep(dur(.45));guard(rid);sfx('tap')}letGo(player);letGo(L);
  PROD.strapped=true;learn(TIPX.strap);speak('rosa','Strapped. That’s a clean load-out.');await sleep(dur(1.2));guard(rid);
  const out=go(player,START);await until(()=>player.pos.x>-11.4,5);guard(rid);await Promise.all([out,go(L,CREW.lou.p)]);guard(rid);
  PROD.dockT=0;sfx('door');await sleep(dur(1.4));guard(rid)}
 finally{PROD.busy=false}
 prodEnd()}
function prodEnd(){run.id++;mode='end';PROD.ph='done';setUI();pUI();const T0=PROD,miss=T0.miss.in+T0.miss.out+T0.miss.check,truck=Math.round(T0.min),lateOut=Math.max(0,truck-1530);
 let st=5;if(T0.late>0)st--;if(miss>3)st--;if(miss>7)st--;if(!T0.checks.sound)st--;if(!T0.checks.marshal)st--;if(lateOut>0)st--;st=clamp(st,1,5);
 shot({dur:99,from:[-9.6,3,-9.4],to:[-9.9,2.8,-10.4],look:[-15,1.8,-13.6],lookTo:[-16,1.8,-13.6]});
 $('#eKick').textContent='Production report';$('#eTitle').textContent=st>=5?'Clean show day.':st>=3?'Show’s in, show’s out.':'Rough day at the office.';
 $('#eSub').textContent=st>=5?'On time, signed off, and the truck’s packed right. Book this crew again.':'The show happened. The report says where the day got away from you.';
 const sEl=$('#stars');sEl.textContent='';for(let i=1;i<=5;i++){const s=document.createElement('span');s.className=i<=st?'on':'';s.textContent='★';sEl.append(s)}sEl.setAttribute('aria-label',`${st} of 5 stars`);
 const rows=[['Doors opened',T0.doors?`${fmtClock(T0.doors)}${T0.late?` (${T0.late} min late)`:' (on time)'}`:'Never'],['Load-in mistakes',T0.miss.in],['Sound check',T0.checks.sound?'Done':'Skipped'],['Fire marshal',T0.checks.marshal?`Signed off, ${T0.mq} of ${MQ.length} first try`:'Skipped, no pyro'],['Load-out mistakes',T0.miss.out],['Truck rolled',fmtClock(truck)+(lateOut?` (${lateOut} min over)`:'')],['Pro tips learned',`${T0.tips.length} of ${TIP_TOTAL}`]];
 const dl=$('#eStats');dl.textContent='';for(const[k,v]of rows){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=v;dl.append(dt,dd)}
 endBtns=[['Run it again',()=>{fade(1,.3).then(()=>soft(prodStart()))},'gold'],['Back to the show',()=>{prodRestore();startSolo()},'ghost'],['Main menu',()=>{fade(1,.3).then(goSelect)},'ghost']];
 const eb=$('#eBtns');eb.textContent='';for(const[l,fn,c]of endBtns){const b=document.createElement('button');b.className=c;b.textContent=l;b.onclick=()=>{sfx('click');fn()};eb.append(b)}vrDirty=true}

// ---- The production HUD ----
const pb={};document.querySelectorAll('#pbar button').forEach(b=>pb[b.dataset.p]=b);
const setBtn=(b,top,sub)=>{const B=b.querySelector('b'),S=b.querySelector('small');if(B)B.textContent=top;if(S)S.textContent=sub};
function pUI(){const on=mode==='prod',ph=PROD.ph,c=!!PROD.carry,w=ph==='in'||ph==='out';$('#prod').hidden=!on||BOOTH.open;$('#pbar').hidden=!on||!$('#psheet').hidden||BOOTH.open;setPicks();if(!on)return;
 pb.grab.hidden=!w||c;pb.place.hidden=!w||!c;pb.again.hidden=!w;pb.booth.hidden=ph!=='check';pb.marshal.hidden=!(ph==='check'&&PROD.fmHere&&!PROD.checks.marshal);pb.doors.hidden=ph!=='check';pb.strap.hidden=!(ph==='out'&&outDone()&&!PROD.strapped);
 for(const k in pb)pb[k].disabled=PROD.busy;pb.place.classList.add('hot');pb.strap.classList.add('hot');pb.booth.classList.toggle('hot',!PROD.checks.sound);pb.marshal.classList.add('hot');pb.doors.classList.toggle('hot',PROD.checks.sound&&PROD.checks.marshal);
 $('#pBoothS').textContent=PROD.checks.sound?'Done':'Sound check';
 if(ph==='out'){setBtn(pb.grab,'Strike','Case it up');setBtn(pb.place,'Load','Which zone')}else{setBtn(pb.grab,'Grab','Off the truck');setBtn(pb.place,'Place','Where it goes')}
 $('#pPhase').textContent=ph==='out'?`Load-out · ${countSt('gone')} of ${PACK.length}`:ph==='check'?'Sound check and safety':`Load-in · ${countSt('placed')} of ${PACK.length}`;$('#pTipsN').textContent=PROD.tips.length;clockUI()}
function clockUI(){const m=PROD.min;$('#pClock').textContent=PROD.ph==='out'?`${fmtClock(m)} · Truck rolls at 1:30 AM`:`${fmtClock(m)} · Doors at 8:00 PM${m>1200?` · ${Math.round(m-1200)} min late`:''}`}
// What a tap in the 3D view can pick right now.
function setPicks(){const P=[];if(mode==='prod'&&!PROD.busy){
  if(PROD.ph==='in'){if(PROD.carry){for(const k in MARKS)if(MARKS[k].m.visible)P.push(MARKS[k].m)}else for(const id in PROD.items)if(PROD.items[id].st==='truck')P.push(PROD.items[id].c)}
  else if(PROD.ph==='out'){if(PROD.carry){for(const z in ZONES)P.push(ZONES[z].m)}else for(const id in PROD.items){const g=IT[id].gear,S=PROD.items[id];if(S.st==='placed')P.push(g?(isArr(IT[id])?GEAR[g].g:GEAR[g]):S.c)}}}
 PROD.pick=P}
$('#pbar').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||PROD.busy||mode!=='prod')return;initAudio();sfx('click');
 ({grab:()=>soft(doGrab()),place:()=>soft(doPlace()),again:repeatCalls,booth:()=>soft(goBooth()),marshal:()=>soft(doMarshal()),doors:()=>soft(doDoors()),strap:()=>soft(doStrap())})[b.dataset.p]()});
$('#pTipsB').onclick=()=>{sfx('click');showTips()};
$('#pQuit').onclick=()=>{sfx('click');fade(1,.3).then(goSelect)};
$('#bProd').onclick=()=>{initAudio();sfx('click');fade(1,.35).then(()=>soft(prodStart()))};
$('#bOut').onclick=()=>{sfx('click');soft(startLoadOut())};
// Tap the 3D view: a case on the truck, a tape mark, a truck zone, or gear to strike.
const _v2=new T.Vector2();let pDown=null;
canvas.addEventListener('pointerdown',e=>{pDown={x:e.clientX,y:e.clientY,t:performance.now()}});
canvas.addEventListener('pointerup',e=>{const d=pDown;pDown=null;if(!d||mode!=='prod'||PROD.busy||sheetRes||BOOTH.open)return;if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>10||performance.now()-d.t>650)return;
 const r=canvas.getBoundingClientRect();_v2.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(_v2,camera);
 const hits=ray.intersectObjects(PROD.pick,true);if(!Array.isArray(hits))return;
 for(const h of hits){let o=h.object;while(o&&!(o.userData&&o.userData.pk))o=o.parent;if(!o)continue;const k=o.userData.pk;initAudio();
  if(k.t==='case')soft(PROD.ph==='out'?grabOut(k.id):grabIn(k.id));else if(k.t==='mark')soft(placeIn(k.k));else if(k.t==='zone')soft(placeOut(k.z));else if(k.t==='gear')soft(grabOut(k.id));return}});

// ---- Every frame ----
let pClockT=0,audT=0;
function updProd(dt){
 PROD.dock=lerp(PROD.dock,PROD.dockT,1-Math.exp(-dt*2.2));if(PROD.door)PROD.door.position.y=2.7+3.1*PROD.dock;
 for(const k of['arrL','arrR']){const A=GEAR[k];if(!A)continue;A.g.position.y=A.y;A.ch.position.y=(8+A.y)/2;A.ch.scale.y=Math.max(.01,8-A.y)}
 if(PROD.lights){for(const l of stageLights){l.color.setHex(0xfff2dc);l.intensity=105}for(const b of beams)b.m.opacity=0;for(const o of lasers)o.l.visible=false;
  for(let i=0;i<48;i++)tiles.setColorAt(i,tc.setHex(0x0d0d10));tiles.instanceColor.needsUpdate=true;if(SHOW.pyroL)SHOW.pyroL.intensity=0;if(LZ.im)LZ.im.visible=PROD.lzTest>gt;
  ledMsg={a:PROD.ph==='out'||PROD.ph==='done'?'THANK YOU, AUSTIN':PROD.ph==='check'?'SOUND CHECK':'LOAD-IN',b:PROD.ph==='out'||PROD.ph==='done'?'SEE YOU NEXT SHOW':'DOORS 8:00 PM',until:gt+1}}
 if(PROD.show&&mode!=='solo'&&mode!=='free'&&mode!=='end'&&mode!=='cine'){prodRestore()}
 if(!PROD.ph||PROD.ph==='show')return;
 const ms=musicState();
 for(const k in crew){const h=crew[k];if(!h.g.visible)continue;h.baseY=prodY(h.pos.x,h.pos.z);moveHuman(h,dt);animate(h,dt,ms)}
 if(player.prodY)player.baseY=prodY(player.pos.x,player.pos.z);
 if(mode!=='prod')return;
 // One game minute passes every 2.4 s at load-in and every 5.5 s at load-out.
 PROD.min+=dt/(PROD.ph==='out'?5.5:2.4);if(PROD.ph!=='out'&&PROD.min>=1200&&!PROD.late8){PROD.late8=true;speak('rosa','It’s eight o’clock. The line is waiting on us!');note('Rosa · Stage manager','Doors were due at 8:00. Every minute now goes on the report.',true)}
 if((pClockT-=dt)<=0){pClockT=.5;clockUI()}
 if((audT-=dt)<=0){audT=1;audioTo(PROD.ph==='check'?'inside':'duck')}
 if(performance.now()-lastDrag>2600){const z=lvlOf(player.pos.x,player.pos.z);camYaw=lerpA(camYaw,z==='truck'?1.57:z==='deck'?.2:.25,1-Math.exp(-dt*1.4));camDist=lerp(camDist,z==='truck'?3.6:(coarse?4.6:4.2),1-Math.exp(-dt*2))}}

/* ===== 23. Sound booth: meters, room level, EQ, ring-out, your own music ===== */
const EQF=[63,160,400,1000,2500,6300],EQL=['63 Hz','160 Hz','400 Hz','1 kHz','2.5 kHz','6.3 kHz'],CHN=['CDJ 1','CDJ 2','DJ mic','Aux'],SPL0=134;
const BOOTH={ready:false,open:false,src:'house',trim:0,mast:0,eq:[0,0,0,0,0,0],an:[],pk:[-90,-90],hold:[-90,-90],holdT:[0,0],rms:-90,spl:0,slowSpl:0,playing:false,extOn:false,ringDuck:false,check:null,sc:null};
const boothEl=$('#booth'),bcv=$('#bMeter'),bx=bcv.getContext('2d'),rTrim=$('#rTrim'),rMast=$('#rMast');
const dBv=g=>20*Math.log10(Math.max(1e-6,g)),undB=d=>Math.pow(10,d/20);
const links=(()=>{try{return JSON.parse(localStorage.getItem('mtl:booth')||'{}')||{}}catch(e){return{}}})();
function saveLinks(){try{localStorage.setItem('mtl:booth',JSON.stringify(links))}catch(e){}}
// The house set, your files and the ring-out tone all run through one channel: trim, six-band EQ, master. The meters read the master.
function boothAudio(){if(BOOTH.ready)return true;if(!actx||!musicBus)return false;try{const B=BOOTH,a=actx;
 B.house=a.createGain();B.trimG=a.createGain();B.fileG=a.createGain();B.fbG=a.createGain();B.fbG.gain.value=0;B.mastG=a.createGain();
 musicBus.disconnect();musicBus.connect(B.house);B.house.connect(B.trimG);B.fileG.connect(B.trimG);B.fbG.connect(B.trimG);
 let n=B.trimG;B.eqN=EQF.map(f=>{const q=a.createBiquadFilter();q.type='peaking';q.frequency.value=f;q.Q.value=1.6;q.gain.value=0;n.connect(q);n=q;return q});
 n.connect(B.mastG);B.mastG.connect(lp);
 const up=a.createGain();up.channelCount=2;up.channelCountMode='explicit';up.channelInterpretation='speakers';B.mastG.connect(up);
 const sp=a.createChannelSplitter(2);up.connect(sp);B.an=[0,1].map(i=>{const an=a.createAnalyser();an.fftSize=2048;an.smoothingTimeConstant=.55;sp.connect(an,i);return an});
 B.td=new Float32Array(2048);B.fd=new Uint8Array(1024);B.ready=true;boothApply();return true}catch(e){console.error(e);return false}}
function boothApply(){const B=BOOTH;if(!B.ready)return;const t=actx.currentTime,houseOn=!(B.playing||B.extOn);
 B.trimG.gain.setTargetAtTime(undB(B.trim),t,.03);B.mastG.gain.setTargetAtTime(B.mast<=-40?0:undB(B.mast),t,.03);B.eqN.forEach((q,i)=>q.gain.setTargetAtTime(B.eq[i],t,.03));
 B.house.gain.setTargetAtTime(houseOn?(B.ringDuck?.2:1):0,t,.08);if(B.sc)try{B.sc.setVolume(Math.round(clamp(undB(B.mast),0,1)*100))}catch(e){}}
$('#bEq').innerHTML=EQF.map((f,i)=>`<label>${EQL[i]}<input type='range' min='-12' max='12' step='1' value='0' data-i='${i}' aria-label='EQ ${EQL[i]}'><output>0 dB</output></label>`).join('');
const eqIn=[...document.querySelectorAll('#bEq input')];
const sgn=v=>(v>0?'+':'')+v+' dB';
function boothLbl(){const B=BOOTH;$('#oTrim').textContent=sgn(B.trim);$('#oMast').textContent=B.mast<=-40?'Off':sgn(B.mast);eqIn.forEach((e,i)=>e.nextElementSibling.textContent=sgn(B.eq[i]))}
function syncSliders(){const B=BOOTH;rTrim.value=B.trim;rMast.value=B.mast;eqIn.forEach((e,i)=>e.value=B.eq[i]);boothLbl()}
rTrim.oninput=()=>{BOOTH.trim=+rTrim.value;boothApply();boothLbl()};rMast.oninput=()=>{BOOTH.mast=+rMast.value;boothApply();boothLbl()};
eqIn.forEach((e,i)=>e.oninput=()=>{BOOTH.eq[i]=+e.value;boothApply();boothLbl()});
function openBooth(fromProd){initAudio();if(!boothAudio()){toast('Tap anywhere once to wake up the sound, then open the booth again.');return}
 BOOTH.open=true;boothEl.hidden=false;$('#acts').hidden=true;$('#hud').hidden=true;$('#bSub').textContent=fromProd?'Sound check with Kev':'Sound booth: levels, EQ and your music';
 if(fromProd&&!PROD.checks.sound&&!BOOTH.check)startCheck();syncSliders();renderSrc();stepUI();pUI();boothEl.scrollTop=0;sfx('click')}
function closeBooth(){if(BOOTH.check)stopCheck();if(!BOOTH.open)return;BOOTH.open=false;boothEl.hidden=true;if(inGame()){$('#hud').hidden=false;if($('#menu').hidden&&$('#chat').hidden&&!D.on&&!GM.on)$('#acts').hidden=false}pUI()}
$('#bDone').onclick=()=>{sfx('click');closeBooth()};
$('#bBooth').onclick=()=>{if(D.on||GM.on||busy){toast('Finish what you’re doing first.');return}openBooth(false)};

// Sound check: line check, gain staging, ring-out.
function startCheck(){const B=BOOTH;B.check={step:0,seq:shuf([0,1,2,3]),i:0,good:0,round:0,fb:null,used:[]};B.trim=0;B.mast=0;B.eq=[0,0,0,0,0,0];B.src='house';playFile(false);B.extOn=false;boothApply();speak('kev',`Line check. Give me ${CHN[B.check.seq[0]]}.`)}
function stopCheck(){const C=BOOTH.check;if(C&&C.fb)stopRing();BOOTH.check=null;BOOTH.ringDuck=false;boothApply();stepUI()}
function stepUI(){const C=BOOTH.check;$('#bCheck').hidden=!C;if(!C)return;$('#bCh').hidden=C.step!==0;
 $('#bStep').textContent=['Step 1 of 3 · Line check','Step 2 of 3 · Gain staging','Step 3 of 3 · Ring out the mic'][C.step];
 $('#bInstr').textContent=C.step===0?`Kev: “Give me ${CHN[C.seq[C.i]]}.” Tap that channel.`:C.step===1?'It’s clipping. Bring the trim down until the peaks sit in the gold zone, then use the master to put the room between 96 and 102 dB.':'The mic is ringing. Find it on the analyzer and pull that EQ band down.'}
$('#bCh').addEventListener('click',e=>{const b=e.target.closest('button'),C=BOOTH.check;if(!b||!C||C.step!==0)return;const c=+b.dataset.c,want=C.seq[C.i];
 if(c!==want){mistake('check','kev',`That’s ${CHN[c]}. I asked for ${CHN[want]}.`,'labels');return}
 chSound(c);b.classList.add('lit');setTimeout(()=>b.classList.remove('lit'),600);C.i++;
 if(C.i>=4){C.step=1;BOOTH.trim=9;syncSliders();boothApply();speak('kev','All four channels pass. Now it’s way too hot. Gain it down.');learn(TIPX.labels)}else speak('kev',`Good. ${CHN[C.seq[C.i]]}.`);stepUI()});
function chSound(c){if(!audioOK||!BOOTH.ready)return;const t=actx.currentTime+.01,bus=BOOTH.trimG;
 if(c===0){tone(t,150,.35,.9,'sine',42,bus);tone(t+.45,150,.35,.9,'sine',42,bus)}else if(c===1){tone(t,220,.5,.25,'sawtooth',219,bus);tone(t,277,.5,.2,'sawtooth',276,bus)}
 else if(c===2)nz(t,.7,{type:'bandpass',f:1100,q:1.2,v:.35,a:.04,bus});else tone(t,660,.6,.3,'triangle',660,bus)}
function startRing(){const B=BOOTH,C=B.check,ks=[1,2,3,4,5].filter(k=>!C.used.includes(k)),k=pick(ks);C.used.push(k);const o=actx.createOscillator();o.type='sine';o.frequency.value=EQF[k];o.connect(B.fbG);o.start();
 C.fb={k,o,L:.01,t:0,cut:0,warned:new Set(B.eq.map((g,i)=>g<=-6?i:-1).filter(i=>i>=0)),hint:false};B.ringDuck=true;boothApply()}
function stopRing(){const B=BOOTH,f=B.check&&B.check.fb;if(!f)return;try{f.o.stop()}catch(e){}B.fbG.gain.setTargetAtTime(0,actx.currentTime,.03);B.check.fb=null}
function updCheck(dt){const B=BOOTH,C=B.check;
 if(C.step===1){const pk=Math.max(B.hold[0],B.hold[1]),ok=pk>-14&&pk<-4&&B.slowSpl>=96&&B.slowSpl<=102;C.good=ok?C.good+dt:Math.max(0,C.good-dt*.3);
  if(C.good>=4){C.step=2;speak('kev','That’s the spot. Loud, clean, no red. Now my mic’s ringing.');learn(TIPX.gain);startRing();stepUI()}}
 else if(C.step===2&&C.fb){const f=C.fb,cut=B.eq[f.k]<=-6;f.t+=dt;f.L=cut?f.L*Math.exp(-dt*3):Math.min(.2,f.L+dt*.045);if(cut)f.cut+=dt;B.fbG.gain.setTargetAtTime(f.L,actx.currentTime,.05);
  const bad=B.eq.findIndex((g,i)=>i!==f.k&&g<=-6&&!f.warned.has(i));if(bad>=0){f.warned.add(bad);mistake('check','kev',`You cut ${EQL[bad]}. It’s still ringing at ${EQL[f.k]}. Cut only what rings.`,'ring')}
  if(f.t>10&&!f.hint){f.hint=true;note('Kev · DJ tech','Watch the readout over the analyzer. It tells you where it’s ringing.')}
  if(cut&&f.cut>1.2&&f.L<.012){stopRing();C.round++;sfx('good');if(C.round>=2)finishCheck();else{speak('kev','Got it. There’s another one.');startRing()}}}}
function finishCheck(){stopCheck();sfx('yay');if(PROD.ph==='check'){PROD.checks.sound=true;speak('kev','Mic’s clean and the PA’s huge. We’re good to go.');learn(TIPX.ring);checkReady();renderCalls();sleep(1.6).then(()=>{if(BOOTH.open&&mode==='prod')closeBooth()})}pUI()}

function updBooth(dt){const B=BOOTH;if(!B.ready||(!B.open&&!B.check))return;
 for(let c=0;c<2;c++){B.an[c].getFloatTimeDomainData(B.td);let pk=0,s=0;for(let i=0;i<B.td.length;i++){const v=Math.abs(B.td[i]);if(v>pk)pk=v;s+=v*v}
  const p=dBv(pk);B.pk[c]=Math.max(p,B.pk[c]-dt*26);if(p>B.hold[c]||gt>B.holdT[c]){B.hold[c]=p;B.holdT[c]=gt+1.2}if(!c)B.rms=dBv(Math.sqrt(s/B.td.length))}
 B.spl=clamp(B.rms+SPL0,40,130);B.slowSpl=lerp(B.slowSpl,B.spl,1-Math.exp(-dt*1.3));B.an[0].getByteFrequencyData(B.fd);
 if(B.check)updCheck(dt);if(B.open)drawBooth()}
function drawBooth(){const B=BOOTH,W=bcv.clientWidth||320,H=150,d=Math.min(devicePixelRatio||1,2),x=bx;if(bcv.width!==Math.round(W*d)){bcv.width=Math.round(W*d);bcv.height=Math.round(H*d)}
 x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,W,H);const L=18,R=W-92,mw=R-L,px=v=>L+mw*clamp((v+48)/51,0,1);
 if(B.check&&B.check.step===1){x.fillStyle='rgba(212,175,55,.2)';x.fillRect(px(-14),6,px(-4)-px(-14),44);x.fillStyle='#d4af37';x.fillRect(L,50,mw*clamp(B.check.good/4,0,1),3)}
 for(let c=0;c<2;c++){const y=10+c*20,v=B.pk[c];x.fillStyle='#1a1920';x.fillRect(L,y,mw,14);
  for(const[a,b,col]of[[-48,-12,'#7d8a52'],[-12,-3,'#d4af37'],[-3,3,'#ff4d5e']])if(v>a){x.fillStyle=col;x.fillRect(px(a),y,px(Math.min(v,b))-px(a),14)}
  if(B.hold[c]>-48){x.fillStyle='#fff';x.fillRect(px(B.hold[c])-1,y,2,14)}x.fillStyle='#a3a6b0';x.font='600 11px Barlow, sans-serif';x.textAlign='left';x.fillText(c?'R':'L',3,y+11)}
 x.fillStyle='#737680';x.font='11px Barlow, sans-serif';x.textAlign='center';for(const v of[-48,-24,-12,-6,0])x.fillText(String(v),px(v),64);
 x.textAlign='right';x.fillStyle=B.slowSpl>102?'#ff4d5e':'#f4d97c';x.font='400 34px Anton, Impact, sans-serif';x.fillText(B.slowSpl>50?String(Math.round(B.slowSpl)):'–',W-10,40);
 x.font='600 11px Barlow, sans-serif';x.fillStyle='#a3a6b0';x.fillText('dB in the room',W-10,56);if(Math.max(B.hold[0],B.hold[1])>-.5){x.fillStyle='#ff4d5e';x.font='700 12px Barlow, sans-serif';x.fillText('CLIP',W-10,72)}
 const y0=146,hh=62,n=48,sr=actx.sampleRate,bins=B.fd.length,bw=(W-16)/n;let top=0,pf=0;
 for(let i=0;i<n;i++){const f0=40*Math.pow(400,i/n),f1=40*Math.pow(400,(i+1)/n),b0=Math.floor(f0/(sr/2)*bins),b1=Math.max(b0+1,Math.floor(f1/(sr/2)*bins));let m=0;for(let b=b0;b<b1&&b<bins;b++)m=Math.max(m,B.fd[b]);
  x.fillStyle=m>205?'#ff4d5e':'#c9ccd3';x.globalAlpha=.85;x.fillRect(8+i*bw,y0-m/255*hh,Math.max(1,bw-1.5),m/255*hh);x.globalAlpha=1;if(m>top){top=m;pf=Math.sqrt(f0*f1)}}
 x.textAlign='left';x.fillStyle='#c9ccd3';x.font='600 12px Barlow, sans-serif';x.fillText(top>70?`Analyzer · loudest around ${pf>=1000?(pf/1000).toFixed(1)+' kHz':Math.round(pf)+' Hz'}`:'Analyzer',8,y0-hh-6)}

// Sources: the house DJ, a file from your phone, or your Spotify and SoundCloud links.
function el(t,props,kids){const e=document.createElement(t);if(props)Object.assign(e,props);if(kids)e.append(...kids);return e}
function renderSrc(){const B=BOOTH,s=B.src,b=$('#bSrcBody');b.textContent='';document.querySelectorAll('#bSrc button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.s===s));
 if(s==='house')b.append(el('p',{textContent:'The house DJ set, straight through the desk. Meters, room level and EQ are all live on it.'}));
 else if(s==='file'){const inp=el('input',{type:'file',accept:'audio/*'});inp.setAttribute('aria-label','Choose a music file');inp.onchange=()=>{const f=inp.files&&inp.files[0];if(f)loadFile(f)};
  const row=el('div',{className:'r2'},[el('label',{className:'fbtn ghost'},[el('span',{textContent:B.fileName?'Choose another file':'Choose a music file'}),inp])]);
  if(B.fileBuf){const pl=el('button',{className:B.playing?'ghost':'gold',textContent:B.playing?'Stop':'Play on the PA'});pl.onclick=()=>{initAudio();playFile(!B.playing)};row.append(pl)}b.append(row);
  b.append(el('p',{textContent:B.fileName?`${B.playing?'Playing':'Loaded'}: ${B.fileName}`:'MP3, M4A or WAV from your phone or computer. It plays through the desk, so the meters and EQ work on it.'}))}
 else{const sp=s==='spotify',key=sp?'sp':'sc';
  if(!onLive){b.append(el('p',{textContent:`${sp?'Spotify':'SoundCloud'} players load on the live site. Here, play a music file from your phone instead.`}),el('p',{},[el('a',{href:'https://manifesttexaslive.com/vr/date',target:'_blank',rel:'noopener',textContent:'Open Date night on manifesttexaslive.com'})]));return}
  const inp=el('input',{type:'url',placeholder:sp?'Paste a Spotify track or playlist link':'Paste a SoundCloud track or playlist link',value:links[key]||''});inp.setAttribute('aria-label',sp?'Spotify link':'SoundCloud link');
  const go=el('button',{className:'gold',textContent:'Load'}),box=el('div');go.onclick=()=>{const src=sp?spotifyEmbed(inp.value):scEmbed(inp.value);if(!src){toast(sp?'That doesn’t look like a Spotify link.':'That doesn’t look like a SoundCloud link.');return}links[key]=inp.value.trim();saveLinks();embed(box,src,sp)};
  b.append(el('div',{className:'r2'},[inp,go]),box);const mute=el('button',{className:'ghost',textContent:B.extOn?'Bring the house music back':'Mute the house music'});mute.onclick=()=>{B.extOn=!B.extOn;boothApply();renderSrc()};b.append(mute);
  if(links[key]){const src=sp?spotifyEmbed(links[key]):scEmbed(links[key]);if(src)embed(box,src,sp)}}}
document.querySelector('#bSrc').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;sfx('click');BOOTH.src=b.dataset.s;renderSrc()});
function spotifyEmbed(v){v=String(v||'').trim();let ty,id;
 if(v.startsWith('spotify:')){[,ty,id]=v.split(':')}else{try{const u=new URL(v);if(u.hostname!=='open.spotify.com')return null;const seg=u.pathname.split('/').filter(x=>x&&!x.startsWith('intl-'));if(seg[0]==='embed')seg.shift();[ty,id]=seg}catch(e){return null}}
 if(!['track','album','playlist','artist','episode','show'].includes(ty)||!/^[A-Za-z0-9]+$/.test(id||''))return null;
 return{src:`https://open.spotify.com/embed/${ty}/${id}?utm_source=generator&theme=0`,h:ty==='track'||ty==='episode'?152:352}}
function scEmbed(v){try{const u=new URL(String(v||'').trim());if(!['soundcloud.com','www.soundcloud.com','m.soundcloud.com','on.soundcloud.com'].includes(u.hostname))return null;
 const segs=u.pathname.split('/').filter(Boolean);if(!segs.length)return null;const list=segs.includes('sets')||segs.length===1;
 return{src:`https://w.soundcloud.com/player/?url=${encodeURIComponent(u.hostname==='on.soundcloud.com'?u.href:'https://soundcloud.com'+u.pathname)}&color=%23d4af37&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false&visual=false`,h:list?300:166}}catch(e){return null}}
function embed(box,o,sp){box.textContent='';const fr=el('iframe',{src:o.src,title:sp?'Spotify player':'SoundCloud player',loading:'lazy'});fr.height=o.h;fr.setAttribute('allow','autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture');box.append(fr);
 BOOTH.extOn=true;boothApply();if(!sp)scApi(fr);else BOOTH.sc=null}
function scApi(fr){const go=()=>{try{BOOTH.sc=window.SC.Widget(fr);BOOTH.sc.bind(window.SC.Widget.Events.READY,()=>boothApply())}catch(e){BOOTH.sc=null}};
 if(window.SC&&window.SC.Widget){go();return}if(!BOOTH.scS){BOOTH.scS=document.createElement('script');BOOTH.scS.src='https://w.soundcloud.com/player/api.js';document.head.append(BOOTH.scS)}BOOTH.scS.addEventListener('load',go,{once:true})}
async function loadFile(f){if(!boothAudio())return;try{const ab=await f.arrayBuffer();BOOTH.fileBuf=await actx.decodeAudioData(ab);BOOTH.fileName=f.name.slice(0,60);playFile(true)}catch(e){toast('That file wouldn’t play. Try an MP3, M4A or WAV.')}}
function playFile(on){const B=BOOTH;if(B.fileNode){try{B.fileNode.onended=null;B.fileNode.stop()}catch(e){}B.fileNode=null}B.playing=false;
 if(on&&B.fileBuf&&B.ready){const n=actx.createBufferSource();n.buffer=B.fileBuf;n.connect(B.fileG);n.onended=()=>{if(B.fileNode===n){B.fileNode=null;B.playing=false;boothApply();if(B.open)renderSrc()}};n.start();B.fileNode=n;B.playing=true}
 boothApply();if(B.open)renderSrc()}
addEventListener('resize',()=>{if(BOOTH.open)drawBooth()});

// Hooks: production day builds after the stage, runs after every frame, and cleans up on the way back to the picker.
const tick0=tick;tick=function(dt){tick0(dt);updProd(dt);updBooth(dt)};
const ivr0=initVRObjects;initVRObjects=function(){ivr0();buildProd()};
const goSel0=goSelect;goSelect=function(){prodRestore();goSel0()};
const pyro0=pyroHit;pyroHit=function(ids,dur){if(!PROD.noPyro)pyro0(ids,dur)};
