 faceTo(player,...SPOT.vip.f);if(wd)faceTo(date,...SPOT.vip.f);busy=false;hud()}
async function serveBottle(bid,id){
 const B=bottleOf(bid),s=server,spot=[9.85,-5.75],bp=[10.2,VIPT.top,-6.45];
 s.g.visible=true;place(s,[8.3,-1.4],0);s.state='present';
 const bt=makeBottle(hex(B.c));hold(s,1,bt);
 ledMsg={a:'BOTTLE SERVICE',b:isOwner?'THE HOST HAS ARRIVED':'VIP  ·  MANIFEST',until:gt+8};sfx('cheer');sparkler.visible=true;sparkFollow=()=>propPoint(s,1,bt,[0,.3,0]);
 const fresh=[];
 try{
  await walk(s,[[9.9,-3.2],[9.9,-4.6],spot],'present',1.9);guard(id);
  faceTo(s,VIPT.x,VIPT.z);await sleep(.4);guard(id);s.state='idle';
  await reach(s,1,()=>pointFor(s,1,[0,0,0,1],bt,[0,0,0],bp),.45);guard(id);setOn(bt,bp);freeHand(s,1);sfx('clink');
  sparkFollow=()=>[bp[0],bp[1]+.32,bp[2]];sleep(5).then(()=>{sparkler.visible=false;sparkFollow=null});
  const ty=B.id==='champ'||B.id==='cider'?'flute':'rocks';
  for(const[x,z]of[[10.45,-6.5],[10.7,-6.5]]){const g=makeGlass('water',0,B.c,ty);setOn(g,[x,VIPT.top,z]);fresh.push(g)}
  await reach(s,0,V.add(bp,[0,bt.gy,0]),.35);guard(id);hold(s,0,bt);
  for(const g of fresh)await pourInto(s,0,bt,g,.7,2.2,id,B.c);
  await reach(s,0,()=>pointFor(s,0,[0,0,0,1],bt,[0,0,0],bp),.35);guard(id);setOn(bt,bp);freeHand(s,0);
  const guests=[withDate()?date:null,player].filter(Boolean);
  await walk(s,[[9.85,-6.9]],'idle',1.4);guard(id);
  for(let k=0;k<guests.length;k++){const gst=guests[k],f=fresh[k];
   faceTo(s,VIPT.x,-6.5);await sleep(.25);guard(id);
   await reach(s,1,()=>V.add(f.posWorld(),[0,f.gy,0]),.38);guard(id);hold(s,1,f);freeHand(s,1);
   faceTo(s,gst.pos.x,gst.pos.z);faceTo(gst,s.pos.x,s.pos.z);await sleep(.35);guard(id);
   const mid=V.lerp(shoulderWorld(s,1),shoulderWorld(gst,1),.5);mid[1]-=.2;
   await reach(s,1,mid,.4);guard(id);
   await reach(gst,1,()=>V.add(f.posWorld(),[0,f.gy,0]),.38,{rate:16});guard(id);
   if(gst.held)removeProp(gst.held);hold(gst,1,f);freeHand(gst,1);freeHand(s,1);gst.nextSip=gt+rnd(3,6)}
 }finally{
  for(const g of fresh)if(!g.holder||g.holder.h===s)removeProp(g);
  for(const a of s.arms)if(a.prop&&a.prop!==bt)removeProp(a.prop);
  if(bt.holder)setOn(bt,bp);sleep(40).then(()=>removeProp(bt));
  freeHand(s,0);freeHand(s,1);s.state='idle';
  walk(s,[[9.9,-4.6],[9.9,-3.2],[8.3,-1.4]],'idle',2.2).then(()=>{if(!s.path.length)s.g.visible=false});
 }
}

/* ===== 16. Cups: trash cans, throwing, security ===== */
function cupItems(){const it=[],pg=player.held,wd=withDate();
 if(pg||(wd&&date.held))it.push({id:'toss',name:'Toss in the trash',sub:'Walk to the trash can',c:'#6b6f78'});
 if(pg&&pg.fill>.05&&wd)it.push({id:'face',name:`Drink in ${cfg.name}'s face`,sub:'Ends the night',c:pg.col});
 if(pg&&wd)it.push({id:'cup',name:`Throw the cup at ${cfg.name}`,sub:'Ends the night',c:'#e8f1f6'});
 if(pg&&pg.fill>.05)it.push({id:'crowd',name:'Drink into the crowd',sub:'Security is watching',c:pg.col});
 return it}
async function doCup(){const items=cupItems();if(!items.length){toast("You're not holding anything.");return}
 const id=run.id,c=await openMenu('Your cup',[...items,{id:'cancel',name:'Never mind',c:'#2a2a30'}]);guard(id);
 if(c==='toss')return doToss();if(c==='face'||c==='cup'||c==='crowd')return throwAt(c)}
function nearestCan(){const P=player.pos;return TRASH.find(t=>t.zone===where)||TRASH.reduce((a,b)=>Math.hypot(b.x-P.x,b.z-P.z)<Math.hypot(a.x-P.x,a.z-P.z)?b:a)}
async function tossInto(h,can){
 await reach(h,1,[-.22,.6,-.1],.22,{space:'s'});await reach(h,1,[-.1,.5,.45],.1,{space:'s',rate:40});
 const gl=h.held;if(!gl)return freeHand(h,1);const p0=gl.posWorld();setOn(gl,p0);
 fly(gl,p0,[can.x,.7,can.z],.45,.35,9,()=>{removeProp(gl);sfx('thunk')});stats.tossed++;await sleep(.2);freeHand(h,1)}
async function doToss(){const id=run.id,wd=withDate()&&!!date.held,zone=where;if(!player.held&&!wd)return;busy=true;hud();
 const can=nearestCan(),S=SPOT[zone]||{p:[player.pos.x,player.pos.z],d:[date.pos.x,date.pos.z]};
 const appr=(p,side)=>{const d=V.norm([p[0]-can.x,0,p[1]-can.z]),s=[-d[2],0,d[0]];return[can.x+d[0]*.62+s[0]*side,can.z+d[2]*.62+s[2]*side]};
 const via=can.via||[],back=via.slice().reverse(),pP=appr([player.pos.x,player.pos.z],player.held?0:-.5),pD=appr([date.pos.x,date.pos.z],.55);
 where='moving';
 await Promise.all([walk(player,[...via,pP],'idle',2),wd?walk(date,[...via.map(v=>[v[0]+.5,v[1]+.3]),pD],'idle',2):null]);guard(id);
 faceTo(player,can.x,can.z);if(wd)faceTo(date,can.x,can.z);await sleep(.3);guard(id);
 const jobs=[];if(player.held)jobs.push(tossInto(player,can));if(wd)jobs.push(sleep(.3).then(()=>tossInto(date,can)));await Promise.all(jobs);guard(id);
 await Promise.all([walk(player,[...back,S.p],'idle',2),wd||withDate()?walk(date,[...back.map(v=>[v[0]+.5,v[1]+.3]),S.d],'idle',2):null]);guard(id);
 where=zone;faceTo(player,...(S.f||[player.pos.x,player.pos.z-1]));if(withDate())faceTo(date,...(S.f||[date.pos.x,date.pos.z-1]));
 const st=zone==='floor'?'watch':'idle';player.state=st;if(withDate())date.state=st;busy=false;hud()}
function crowdTarget(){const pool=where==='patio'?npcs:crowd.filter(c=>c.base==='crowd'),P=player.pos;return pool.reduce((a,b)=>Math.hypot(b.pos.x-P.x,b.pos.z-P.z)<Math.hypot(a.pos.x-P.x,a.pos.z-P.z)?b:a)}
async function throwAt(kind){const id=run.id,gl=player.held;if(!gl)return;busy=true;hud();
 const tgt=kind==='crowd'?crowdTarget():date;
 faceTo(player,tgt.pos.x,tgt.pos.z);await sleep(.35);guard(id);
 await reach(player,1,[-.24,.72,-.16],.24,{space:'s'});guard(id);         // wind up
 await reach(player,1,[-.1,.62,.5],.1,{space:'s',rate:40});guard(id);    // let it go
 const head=headWorld(tgt);stats.throws++;
 if(kind==='cup'){const p0=gl.posWorld();setOn(gl,p0);fly(gl,p0,head,.36,.25,14,()=>{sfx('bonk');fly(gl,head,[head[0]+rnd(-.6,.6),.04,head[2]+rnd(-.6,.6)],.5,.3,10,()=>sleep(4).then(()=>removeProp(gl)))})}
 else{splash(gl.topWorld(),head,gl.col,28);gl.setFill(0);sfx('splash')}
 await sleep(.15);guard(id);freeHand(player,1);await sleep(.25);guard(id);
 if(kind==='crowd')return crowdHit(tgt,gl.col);
 tgt.state='shock';tgt.look=player;setFace(tgt,'mad');sfx('boo');if(kind==='face')soft(drips(tgt,4,gl.col));
 await sleep(1.1);guard(id);soft(tellOff(kind==='cup'?'cup':'drink'))}
async function crowdHit(t,color){
 const id=run.id;t.state='shock';t.look=player;faceTo(t,player.pos.x,player.pos.z);soft(drips(t,2.5,color));sfx('boo');stats.crowdHits++;
 for(const c of crowd)if(c!==t&&Math.hypot(c.pos.x-t.pos.x,c.pos.z-t.pos.z)<1.7){c.look=player;sleep(3).then(()=>{c.look=null})}
 await sleep(.8);t.state='angry';say(t,pick(['Bro!','Are you serious?!','Yo, what the heck!','My fit, man!']),2.6);
 if(withDate()&&mode==='play'){mood=Math.max(0,mood-28);setFace(date,'mad');say(date,pick(["What is wrong with you?!","Oh my god. Why would you do that?"]),3)}
 busy=false;hud();
 sleep(3).then(()=>{t.state=t.base||'idle';t.look=null;t.yawT=t.yaw0??t.yaw});
 if(id!==run.id||!inGame())return;
 if(stats.crowdHits===1)soft(bouncerWarn());else soft(kickOut())}
async function bouncerWarn(){const b=bouncer,P=player.pos,inside=P.z<16;
 const near=[P.x+(inside?.8:.9),P.z+(inside?1.1:-.8)];
 b.state='idle';await walk(b,inside?[[.7,16.6],[.6,13.6],near]:[[.9,18.4],near],'idle',2.4);
 faceTo(b,P.x,P.z);b.look=player;b.state='point';say(b,"That's your one warning. Next one and you're out.",3);await sleep(3);
 b.look=null;b.state='idle';await walk(b,inside?[[.6,13.6],[.7,16.6],b.post]:[[.9,18.4],b.post],'idle',2.4);b.yawT=0;b.state='cross'}
async function kickOut(){const id=++run.id,b=bouncer;mode='cine';endDance(true);endGame(true);closeMenu();closeChat();busy=false;setUI();
 skipFn=()=>{run.id++;showEnd('kicked')};stats.lasted=showT;audioTo('duck');
 caption('Security.');const P=player.pos;
 shot({dur:99,pos:()=>[P.x+2.6,2.1,P.z+2.6],lookF:()=>[(P.x+b.pos.x)/2,1.4,(P.z+b.pos.z)/2]});
 place(b,where==='patio'?[1.2,18.6]:[.6,13.6]);b.state='idle';
 await walk(b,[[P.x+.6,P.z+.5]],'idle',2.8);guard(id);faceTo(b,P.x,P.z);
 b.ov.hand[0]={p:()=>V.add(shoulderWorld(player,1),[0,.02,0]),space:'w',rate:12};
 if(withDate()){say(date,pick(['Wow.','Bye, I guess.']),2.4);date.state='cross'}
 caption("You're out.",'Security',"Two drinks into the crowd. That's the limit.");
 const out=where==='patio'?[[-3.2,18.6],[1.5,21.2],[4,24]]:[...(ENTRY[where]||[]).slice().reverse(),...(P.z<.5?[HUB]:[]),[.3,13.6],[.2,15.5],[.3,18.2],[2.8,21.8]];
 walk(player,out,'idle',1.9);walk(b,out.map(p=>[p[0]+.55,p[1]-.45]),'idle',1.9);player.state='walk';
 shot({dur:99,pos:()=>[P.x-2.2,2,P.z+3.2],lookF:()=>[P.x,1.3,P.z]});
 while(player.path.length){await sleep(.1);guard(id)}
 freeHand(b,0);await sleep(.8);guard(id);showEnd('kicked');
 place(b,b.post,0);b.state='cross'}

/* ===== 17. Dance ===== */
const D={on:false},pulseEl=$('#pulse'),dlEl=$('#dl'),judgeEl=$('#judge'),comboEl=$('#combo');
function startDance(){const g=musicState().gbeat;Object.assign(D,{on:true,s:Math.ceil(g+.75),hits:0,combo:0,best:0,j:new Set()});D.e=D.s+16;D.chk=D.s-1;dancing=true;player.state='dance';player.danceK=.8;
 if(withDate()){date.state='dance';date.danceK=.8;faceTo(date,player.pos.x,player.pos.z);faceTo(player,date.pos.x,date.pos.z)}
 $('#dance').hidden=false;$('#acts').hidden=true;judgeEl.textContent='Get ready';judgeEl.className='';comboEl.textContent='';if(vrOn){vrMode='dance';vrDirty=true}pushPresence()}
function judge(t,c){judgeEl.textContent=t;judgeEl.className=c;D.jt=t;vrDirty=true}
function danceTap(){if(!D.on)return;const g=musicState().gbeat,n=Math.round(g),dt=(g-n)*SPB;if(n<D.s||n>=D.e||D.j.has(n))return;D.j.add(n);const a=Math.abs(dt);
 if(a<.09){D.combo++;D.hits++;N.fun=Math.min(100,N.fun+6+Math.min(D.combo,8)*.4);judge('Perfect','p');sfx('perfect')}
 else if(a<.17){D.combo++;D.hits++;N.fun=Math.min(100,N.fun+3.5);judge('Good','g');sfx('good')}
 else{D.combo=0;N.fun=Math.max(0,N.fun-1);judge('Off beat','m');sfx('miss')}
 D.best=Math.max(D.best,D.combo);player.danceK=date.danceK=.8+Math.min(D.combo,8)*.07;comboEl.textContent=D.combo>2?`${D.combo} in a row`:''}
function updDance(){if(!D.on)return;const g=musicState().gbeat,fr=g-Math.floor(g);
 pulseEl.style.transform=`scale(${(1+(1-fr)*.7).toFixed(3)})`;pulseEl.style.opacity=(.25+.75*fr).toFixed(2);
 dlEl.textContent=g<D.s-.5?'Ready':clamp(D.e-Math.ceil(g-.001),0,16);
 while(D.chk<Math.floor(g-.5)){D.chk++;if(D.chk>=D.s&&D.chk<D.e&&!D.j.has(D.chk)&&D.combo){D.combo=0;comboEl.textContent=''}}
 if(g>=D.e-.4)endDance(false)}
function endDance(cancel){if(!D.on)return;D.on=false;dancing=false;$('#dance').hidden=true;if(vrMode==='dance'){vrMode='hud';vrDirty=true}pushPresence();if(cancel)return;
 $('#acts').hidden=false;stats.dances++;stats.hits+=D.hits;stats.best=Math.max(stats.best,D.best);player.state='watch';faceTo(player,...SPOT.floor.f);
 if(withDate()){date.state='watch';faceTo(date,...SPOT.floor.f);say(date,D.hits>=12?pick(['Okay, you can move!','Look at you!','We should do this every weekend.']):D.hits>=7?pick(['Not bad at all!','That was fun.']):pick(["We'll work on it.",'Cute. Kind of.']),3);if(D.hits>=12)mood=Math.min(100,mood+5);nextChat=gt+6}
 toast(`${D.hits} of 16 on the beat`);busy=false;hud()}

/* ===== 17b. Games: LED poi, spinning hanky, run the show, kandi trade ===== */
const GM={on:false,ptr:null},gameEl=$('#game'),gcv=$('#gcv'),gx=gcv.getContext('2d'),gJudge=$('#gJudge'),gHint=$('#gHint'),padsEl=$('#pads');
const GSUB={poi:'Trace the light around the ring',hanky:'Spin it up, toss it, catch it',show:'Hit the lit pad on the beat',kandi:'Peace, love, unity, respect'};
const KANDI=['PEACE','LOVE','UNITY','RESPECT'];
let gaming=false,gW=1,gH=1;
padsEl.innerHTML=PADS.map(([id,l,c])=>`<button data-p="${id}" style="--c:${c}">${l}</button>`).join('');
function resizeGame(){const d=Math.min(devicePixelRatio||1,2);gW=innerWidth;gH=innerHeight;gcv.width=Math.round(gW*d);gcv.height=Math.round(gH*d);gx.setTransform(d,0,0,d,0,0)}
function gjudge(t,c){gJudge.textContent=t;gJudge.className=c;GM.jt=t;GM.jtT=gt;vrDirty=true}
const hueRGB=h=>{tc.setHSL(mod(h,1),1,.55);return[tc.r,tc.g,tc.b]};
const hsl=(h,a=1)=>`hsla(${Math.round(mod(h,1)*360)},100%,62%,${a})`;
function stash(h,on){h.stashed=on;if(h.held)h.held.g.visible=!on;if(h.kit)h.kit.k.visible=!on&&h.smoking}
function kandiPartner(){if(withDate())return date;const P=player.pos,pool=(where==='patio'?npcs:crowd).filter(c=>c.g.visible&&!c.totem&&!c.hk);if(!pool.length)return null;
 return pool.reduce((a,b)=>Math.hypot(b.pos.x-P.x,b.pos.z-P.z)<Math.hypot(a.pos.x-P.x,a.pos.z-P.z)?b:a)}
async function doGames(){const id=run.id,g=await openMenu('Games in the venue',[...GAMES,{id:'cancel',name:'Never mind',c:'#2a2a30'}]);guard(id);if(!g||g==='cancel')return;
 busy=true;hud();
 if(g==='kandi'){const pt=kandiPartner(),d=pt?Math.hypot(pt.pos.x-player.pos.x,pt.pos.z-player.pos.z):99;
  if(!pt||d>4.5){busy=false;hud();toast('Head to the floor or the patio to trade kandi.');return}
  faceTo(pt,player.pos.x,player.pos.z);
  if(d>1.3){const u=[(player.pos.x-pt.pos.x)/d,(player.pos.z-pt.pos.z)/d],to=[pt.pos.x+u[0]*.85,pt.pos.z+u[1]*.85];if(vrOn){place(player,to);placeRig()}else{await walk(player,[to],'idle',1.8);guard(id)}}
  faceTo(player,pt.pos.x,pt.pos.z);faceTo(pt,player.pos.x,player.pos.z);await sleep(.3);guard(id);GM.partner=pt}
 else{await moveBoth('floor');guard(id)}
 startGame(g)}
function startGame(kind){const s=Math.ceil(musicState().gbeat+1.6),len={poi:32,hanky:24,show:24,kandi:8}[kind];
 Object.assign(GM,{on:true,kind,s,e:s+len,score:0,qs:0,qn:0,flow:0,hits:0,miss:0,catches:0,spin:.25,air:null,j:new Set(),trail:[],jt:'',cue:null,cues:[],flowT:-99,lastRound:-1,prompt:'',hy:0,rot:0,fcd:{},txt:''});
 if(kind==='show'){let last='';for(let c=0;c<12;c++){const p=c===11?'all':pick(PADS.map(x=>x[0]).filter(x=>x!==last));last=p;GM.cues.push({beat:s+c*2,pad:p,done:false,missed:false})}}
 gaming=true;busy=true;SHOW.manual=kind==='show';
 gameEl.hidden=false;$('#acts').hidden=true;$('#hud').hidden=true;padsEl.hidden=kind!=='show';$('#gTitle').textContent=GAMES.find(x=>x.id===kind).name;$('#gSub').textContent=GSUB[kind];gJudge.textContent='';gHint.textContent='';
 for(const b of padsEl.children)b.classList.remove('cue');
 resizeGame();if(kind!=='show')stash(player,true);
 if(kind==='poi'){player.state='poi';player.ppat=0;player.pa=[Math.PI/2,-Math.PI/2];poiHeads(player,'led');setPoiVis(player,true);for(const H of player.heads)H.p=null}
 if(kind==='hanky'){player.state='hanky';if(!player.myHk)player.myHk=makeHanky(HKC[0]);hold(player,1,player.myHk);player.myHk.spin.position.y=.09}
 if(kind==='show'){player.state='watch';ledMsg={a:'SHOW CONTROL',b:nick.toUpperCase()+' ON THE DESK',until:gt+5}}
 if(kind==='kandi'){player.state='idle';const pt=GM.partner;if(pt&&pt!==date){pt.prevState=pt.state;pt.state='idle'}}
 if(withDate()&&kind!=='kandi'&&!dateAway){date.state='dance';date.danceK=.9}
 if(vrOn){vrMode='game';vrDirty=true}pushPresence()}
function gScore(){const k=GM.kind;return k==='poi'?`Flow ${GM.qn?Math.round(GM.qs/GM.qn*100):0}%`:k==='hanky'?`${GM.score} · ${GM.catches} caught`:k==='show'?`Hype ${GM.score}`:`${GM.hits} of 4`}
function updGame(dt){if(!GM.on)return;const ms=musicState(),g=ms.gbeat,rel=g-GM.s;
 if(GM.kind==='poi')updPoiGame(dt,g,rel);else if(GM.kind==='hanky')updHanky(dt,g,rel);else if(GM.kind==='show')updShowGame(g,rel);else updKandi(rel);
 const tx=gScore()+'|'+(rel<0?'Starting…':`${Math.max(0,Math.ceil(GM.e-g))} beats left`);
 if(tx!==GM.txt){GM.txt=tx;const[a,b]=tx.split('|');$('#gScore').textContent=a;$('#gLeft').textContent=b;vrDirty=true}
 if(GM.jt&&gt-GM.jtT>1.1){GM.jt='';gJudge.textContent=''}
 if(!vrOn)drawGame(g,rel);
 if(g>=GM.e)endGame(false)}
function gameTap(){if(!GM.on)return;const g=musicState().gbeat,rel=g-GM.s;if(GM.kind==='hanky')hankyTap(g,rel);else if(GM.kind==='kandi')kandiTap(rel)}

// LED poi: a light runs round the ring at one lap every two beats and turns back every eight. Keep your finger on it.
function ghostA(rel){if(rel<0)return Math.PI/2;const b=Math.floor(rel/8),u=rel-b*8;return Math.PI/2+(b%2?-1:1)*Math.PI*u}
function vrPoi(dt){const H=player.heads,out=[];let qs=0,n=0;const g=musicState().gbeat;
 for(let i=0;i<2;i++){const c=ctrls[i],h=H[i];if(!c){out.push(null);continue}_p.setFromMatrixPosition(c.matrixWorld);const hand=[_p.x,_p.y,_p.z];
  if(!h.p){h.p=V.add(hand,[0,-.5,0]);h.v=[0,0,0]}
  const pv=V.add(h.p,V.mul(V.add(h.v,[0,-9.8*dt,0]),dt)),d=V.sub(pv,hand),L=V.len(d)||1e-4,p=V.add(hand,V.mul(d,.5/L));
  h.v=V.mul(V.sub(p,h.p),.996/Math.max(dt,1e-3));h.p=p;out.push({hand,p});
  const sp=V.len(h.v),tg=Math.PI/(SPB*2);qs+=clamp(1-Math.abs(sp/tg-1)*1.1,0,1);n++;h.c=hueRGB(g*.125+i*.5);h.c2=h.c.map(v=>v*.15)}
 updPoi(player,dt,'led',out);return n?qs/n:0}
function updPoiGame(dt,g,rel){let q=0;const th=ghostA(rel);
 if(vrOn&&ctrls.length)q=vrPoi(dt);
 else{const P=GM.ptr;let a=th;
  if(P){a=Math.atan2(-(P.y-gH*.5),P.x-gW/2);q=clamp(1-Math.abs(mod(a-th+Math.PI,TAU)-Math.PI)/(Math.PI/2.4),0,1);GM.trail.push({x:P.x,y:P.y,t:gt})}
  while(GM.trail.length&&gt-GM.trail[0].t>.55)GM.trail.shift();
  player.pa=[Math.PI-a,-a];   // the camera sits behind you, so screen right is your right hand side
  player.heads.forEach((H,i)=>{H.c=hueRGB(g*.125+i*.5);H.c2=H.c.map(v=>v*.15)});updPoi(player,dt,'led')}
 if(rel>=0){GM.qs+=q*dt;GM.qn+=dt}
 GM.flow=lerp(GM.flow,rel>=0?q:0,1-Math.exp(-dt*2.5));
 if(GM.flow>.72){const c=hueRGB(g*.125);tc.setRGB(c[0],c[1],c[2]);SHOW.force={pat:'tunnel',cols:[tc.getHex(),0xffffff],I:.95,until:gt+.4}}
 if(GM.flow>.8&&gt-GM.flowT>SPB*8){GM.flowT=gt;ledMsg={a:'FLOW STATE',b:nick.toUpperCase(),until:gt+3};sparkFount([1,2],1.6);gjudge('Flow state','p');sfx('yay')}
 const rb=Math.floor(rel/8);if(rel>=0&&rb!==GM.lastRound){if(rb>0)gjudge('Reverse!','g');GM.lastRound=rb}
 GM.prompt=vrOn?'Swing your controllers in circles':!GM.ptr?'Put a finger on the light':rel<0?'Get ready':'';gHint.textContent=vrOn?'':'Hold and circle. Stay on the light; it turns back every 8 beats.'}

// Spinning hanky: per round of 8 beats, tap to spin on beats 1 to 4, toss on 5, catch on 7.
function hankyTap(g,rel){const n=Math.round(rel);if(n<0||rel>=GM.e-GM.s)return;const k=mod(n,8),r=Math.floor(n/8),a=Math.abs(rel-n)*SPB;if(GM.j.has(n))return;
 if(k<=3){GM.j.add(n);if(a<.09){GM.spin=Math.min(1,GM.spin+.25);GM.score+=10;gjudge('Perfect','p');sfx('perfect')}else if(a<.17){GM.spin=Math.min(1,GM.spin+.15);GM.score+=6;gjudge('Good','g');sfx('good')}else{gjudge('Off beat','m');sfx('miss')}}
 else if(k===4){GM.j.add(n);if(GM.air&&GM.air.r===r)return;const q=a<.09?1:a<.17?.75:.4;GM.air={r,t0:GM.s+r*8+4,H:.3+(.8+1.7*GM.spin)*q,caught:false,dropped:false};GM.score+=a<.17?12:4;gjudge(a<.17?'Toss!':'Late toss','g');sfx('pop')}
 else if(k===6){GM.j.add(n);const A=GM.air;if(!A||A.r!==r||A.caught||A.dropped)return;
  if(a<.17){A.caught=true;GM.catches++;GM.score+=Math.round((a<.09?40:26)+A.H*6);gjudge(a<.09?'Clean catch':'Caught it','p');sfx('catch');crowdCheer(.12);if(withDate()){date.state='cheer';sleep(1.2).then(()=>{if(GM.on&&date.state==='cheer')date.state='dance'})}}
  else{A.dropped=true;gjudge('Dropped it','m');sfx('drop')}}}
function updHanky(dt,g,rel){const r=Math.floor(rel/8),u=rel-r*8,o=player.myHk;
 if(rel>=0&&r!==GM.lastRound){GM.lastRound=r;if(GM.air&&GM.air.r<r)GM.air=null;GM.spin=.25}
 if(rel>=0){const A=GM.air;
  if(u>4.6&&!(A&&A.r===r)&&!GM.j.has(r*8+4)){GM.j.add(r*8+4);gjudge('Too slow to toss','m');sfx('miss')}
  if(A&&A.r===r&&!A.caught&&!A.dropped&&u>6.5){A.dropped=true;gjudge('Dropped it','m');sfx('drop')}}
 let y=0;const A=GM.air,hy=handWorld(player,1)[1];
 if(A){const tb=g-A.t0;if(A.caught&&tb>=1.6)y=0;else if(tb>0)y=Math.max(.02-hy,A.H*4*(tb/2)*(1-tb/2))}
 GM.hy=y;const flat=A&&A.dropped&&y<=.03-hy,w=flat?0:dt*(3+20*GM.spin);GM.rot+=w;
 if(o){o.spin.position.y=.09+y/player.sc;o.spin.rotation.y+=w}
 GM.prompt=rel<0?'Get ready':u<4?'Spin':u<5?'Toss!':u<6?'Up it goes':u<7?'Catch!':'';
 gHint.textContent='Tap on the beat: four spins, toss, then catch'}

// Run the show: a pad lights up every two beats; the last cue is everything at once.
function updShowGame(g,rel){let cur=null;
 for(const c of GM.cues){if(!c.done&&!c.missed&&g>c.beat+1.5){c.missed=true;GM.miss++;gjudge('Missed the cue','m');sfx('miss')}
  if(!cur&&!c.done&&!c.missed&&g>=c.beat-.6)cur=c}
 GM.cue=cur;for(const b of padsEl.children){const on=!!cur&&(cur.pad===b.dataset.p||cur.pad==='all');if(b.classList.contains('cue')!==on)b.classList.toggle('cue',on)}
 const pr=rel<-.6?'Get ready':cur?(cur.pad==='all'?'Everything. Now!':'Hit '+PADS.find(p=>p[0]===cur.pad)[1]):'';if(pr!==GM.prompt){GM.prompt=pr;vrDirty=true}
 gHint.textContent='Tap the lit pad on the beat.'}
function padHit(p){if(!GM.on||GM.kind!=='show')return;const g=musicState().gbeat,c=GM.cue;
 if(c&&g>=c.beat-.6){c.done=true;const ok=c.pad==='all'||c.pad===p,a=Math.abs(g-c.beat)*SPB;
  if(ok){GM.hits++;GM.score+=a<.12?30:a<.3?20:10;gjudge(a<.12?'Perfect':a<.3?'Good':'Late','p');fireFx(c.pad==='all'?'all':p)}
  else{GM.miss++;gjudge('Wrong pad','m');sfx('miss');fireFx(p)}}
 else if(!(GM.fcd[p]>gt)){GM.fcd[p]=gt+.8;fireFx(p)}
 vrDirty=true}
function fireFx(p){const f={co2:()=>co2Blast([0,1,2,3],.9),confetti:()=>confLaunch(130),pyro:()=>{pyroHit([0,1,2,3],.55);airburst()},lasers:lasersBlast,sparks:()=>sparkFount([0,1,2,3],2.4),blind:blinders,all:fireAll}[p];if(!f)return;f();crowdCheer(.25);
 ledMsg={a:{co2:'CO2',confetti:'CONFETTI',pyro:'PYRO',lasers:'LASERS',sparks:'SPARKS',blind:'BLINDERS',all:'MANIFEST'}[p],b:'SHOW BY '+nick.toUpperCase(),until:gt+1.6}}

// Kandi trade: the PLUR handshake, one move every two beats, then you swap bracelets.
function kandiTap(rel){const k=Math.round(rel/2);if(k<0||k>3||GM.j.has(k))return;const a=Math.abs(rel-k*2)*SPB;GM.j.add(k);
 if(a<.12){GM.hits++;gjudge('Perfect','p');sfx('perfect')}else if(a<.24){GM.hits++;gjudge('Good','g');sfx('good')}else{gjudge('Off beat','m');sfx('miss')}poseKandi(k)}
function updKandi(rel){for(let k=0;k<4;k++)if(rel>k*2+.55&&!GM.j.has(k)){GM.j.add(k);gjudge('Missed','m');poseKandi(k)}
 const n=clamp(Math.round(rel/2),0,3);GM.kIdx=n;const pr=rel<-.5?'Get ready':rel<7?KANDI[n]:'';if(pr!==GM.prompt){GM.prompt=pr;vrDirty=true}
 gHint.textContent='Tap on each move. Hit three of four to swap kandi.'}
function poseKandi(k){const P=player,O=GM.partner;if(!O)return;for(const h of[P,O]){freeHand(h,0);freeHand(h,1)}
 const mid=()=>V.lerp(V.lerp(shoulderWorld(P,0),shoulderWorld(P,1),.5),V.lerp(shoulderWorld(O,0),shoulderWorld(O,1),.5),.5);
 for(const h of[P,O]){
  if(k===0)h.ov.hand[1]={p:[-.2,.86,.2],space:'s',rate:16};
  else if(k===1){h.ov.hand[0]={p:[.05,.52,.3],space:'s',rate:14};h.ov.hand[1]={p:[-.05,.52,.3],space:'s',rate:14}}
  else if(k===2){h.ov.hand[1]={p:()=>V.add(mid(),[0,-.1,0]),space:'w',rate:12};h.ov.hand[0]={p:()=>V.add(mid(),[0,-.2,0]),space:'w',rate:12}}
  else h.ov.hand[1]={p:()=>V.add(mid(),[0,.5,0]),space:'w',rate:20}}
 if(k===3)sleep(.14).then(()=>sfx('clap'))}
function giveKandi(h){h.kandi=(h.kandi||0)+1;if(h.kandi>4)return;const r=mesh(gg('kandi',()=>new T.TorusGeometry(.05,.014,5,14)),bas(pick(KC)),0,-L_FA*.8+h.kandi*.028,0,h.arms[0].E);r.rotation.x=Math.PI/2}

function endGame(cancel){if(!GM.on)return;GM.on=false;gaming=false;SHOW.manual=false;gameEl.hidden=true;GM.ptr=null;const k=GM.kind,pt=GM.partner;
 if(player.heads)setPoiVis(player,false);
 if(player.myHk&&player.myHk.holder){removeProp(player.myHk);if(player.held)player.arms[1].prop=player.held}
 stash(player,false);for(const h of[player,pt].filter(Boolean)){freeHand(h,0);freeHand(h,1)}
 if(pt&&pt!==date){pt.state=pt.prevState||pt.base||'idle';pt.yawT=pt.yaw0??pt.yaw}
 for(const b of padsEl.children)b.classList.remove('cue');
 if(vrMode==='game'){vrMode='hud';vrDirty=true}
 if(inGame())$('#hud').hidden=false;GM.partner=null;if(cancel)return;
 const wd=withDate()&&!dateAway;let r,fun,line,ws;
 if(k==='poi'){r=GM.qn?GM.qs/GM.qn:0;fun=8+30*r;line=r>.7?pick(['You were glowing out there!','Okay, flow artist!']):r>.4?'Those trails were so pretty.':'Cute. Keep practicing.';ws=`Flow ${Math.round(r*100)}%`}
 else if(k==='hanky'){r=GM.catches/3;fun=8+26*r;line=GM.catches===3?'Three for three? Show off.':GM.catches?'Nice catch!':'It happens. Pick it up!';ws=`${GM.catches} of 3 caught · ${GM.score} points`}
 else if(k==='show'){r=GM.hits/12;fun=10+30*r;line=r>.75?'You made the whole place go off!':r>.4?'That pyro was insane.':'At least the confetti was pretty.';ws=`${GM.hits} of 12 cues · Hype ${GM.score}`}
 else{r=GM.hits/4;fun=8+18*r;line=GM.hits>=3?'PLUR! I love this.':"We'll get the handshake down.";
  ws=GM.hits>=3?`You swapped kandi with ${pt===date?cfg.name:(pt&&pt.nick)||'a new friend'}. PLUR.`:`${GM.hits} of 4 on the beat`;if(GM.hits>=3&&pt){giveKandi(player);giveKandi(pt);sfx('yay')}}
 stats.games++;stats.flow=Math.max(stats.flow,Math.round(r*100));
 if(wd&&mode==='play'){N.fun=Math.min(100,N.fun+fun);mood=clamp(mood+r*8,0,100);nextChat=gt+6}
 if(wd){date.state=where==='floor'?'watch':'idle';say(date,line,3)}
 toast(ws,3200);player.state=where==='floor'?'watch':'idle';if(where==='floor'&&k!=='kandi'){faceTo(player,...SPOT.floor.f);if(wd)faceTo(date,...SPOT.floor.f)}
 $('#acts').hidden=false;$('#hud').hidden=false;busy=false;hud();pushPresence()}

function bigText(t,x0,y0,size=42,col='#fff'){if(!t)return;const x=gx;x.font=`400 ${size}px Anton, Impact, sans-serif`;x.textAlign='center';x.textBaseline='middle';x.shadowColor='rgba(0,0,0,.8)';x.shadowBlur=14;x.fillStyle=col;x.fillText(t,x0,y0,gW-40);x.shadowBlur=0}
function drawHankyC(cx,cy,r,rot){const x=gx;x.save();x.translate(cx,cy);x.scale(1,.42);x.rotate(rot);x.fillStyle='#c4222f';x.strokeStyle='#111114';x.lineWidth=7;x.beginPath();
 for(let i=0;i<8;i++){const a=i/8*TAU+Math.PI/8;x.lineTo(Math.cos(a)*r,Math.sin(a)*r)}x.closePath();x.fill();x.stroke();
 x.fillStyle='#111114';for(let i=0;i<10;i++){const a=i/10*TAU;x.beginPath();x.arc(Math.cos(a)*r*.62,Math.sin(a)*r*.62,4.5,0,TAU);x.fill()}x.beginPath();x.arc(0,0,9,0,TAU);x.fill();x.restore()}
function beatRing(cx,cy,r,fr){const x=gx;x.lineWidth=3;x.strokeStyle=`rgba(255,255,255,${(.2+.6*fr).toFixed(2)})`;x.beginPath();x.arc(cx,cy,r*(1+(1-fr)*.7),0,TAU);x.stroke();x.lineWidth=4;x.strokeStyle='#f4d97c';x.beginPath();x.arc(cx,cy,r,0,TAU);x.stroke()}
function drawGame(g,rel){const x=gx,W=gW,H=gH,fr=g-Math.floor(g);x.clearRect(0,0,W,H);
 if(GM.kind==='poi'){const cx=W/2,cy=H*.5,R=Math.min(W,H)*.3,th=ghostA(rel),col=hsl(g*.125);
  x.lineWidth=3;x.strokeStyle='rgba(255,255,255,.22)';x.beginPath();x.arc(cx,cy,R,0,TAU);x.stroke();
  x.fillStyle='rgba(255,255,255,.14)';x.fillRect(cx-R,cy+R+30,2*R,8);x.fillStyle='#f4d97c';x.fillRect(cx-R,cy+R+30,2*R*clamp(GM.flow,0,1),8);
  x.save();x.globalCompositeOperation='lighter';x.lineCap='round';
  for(let i=1;i<GM.trail.length;i++){const a=GM.trail[i-1],b=GM.trail[i],k=clamp(1-(gt-b.t)/.55,0,1);x.strokeStyle=hsl(g*.125+i*.006,k);x.lineWidth=3+10*k;x.beginPath();x.moveTo(a.x,a.y);x.lineTo(b.x,b.y);x.stroke()}
  const px=cx+Math.cos(th)*R,py=cy-Math.sin(th)*R,pr=15+10*Math.pow(1-fr,3);x.shadowColor=col;x.shadowBlur=30;x.fillStyle=col;x.beginPath();x.arc(px,py,pr,0,TAU);x.fill();x.fillStyle='#fff';x.beginPath();x.arc(px,py,pr*.45,0,TAU);x.fill();x.restore();
  bigText(GM.prompt,cx,cy,30,'#f3f3f6')}
 else if(GM.kind==='hanky'){const cx=W/2,by=H*.7,py=by-clamp(GM.hy,-1.4,3.2)*Math.min(105,H*.12),u=rel-Math.floor(rel/8)*8;
  beatRing(cx,by,46,fr);drawHankyC(cx,py,64,GM.rot);
  for(let i=0;i<8;i++){x.fillStyle=rel>=0&&Math.floor(u)===i?'#f4d97c':'rgba(255,255,255,.28)';x.beginPath();x.arc(cx-105+i*30,by+84,i===4||i===6?9:6,0,TAU);x.fill()}
  bigText(GM.prompt,cx,H*.28,48,GM.prompt==='Catch!'||GM.prompt==='Toss!'?'#f4d97c':'#fff')}
 else if(GM.kind==='show'){const c=GM.cue;bigText(GM.prompt,W/2,H*.3,46,c&&c.pad==='all'?'#f4d97c':'#fff');
  if(c){const k=clamp((g-(c.beat-.6))/2.1,0,1);x.lineWidth=6;x.strokeStyle='#f4d97c';x.beginPath();x.arc(W/2,H*.3+56,18,-Math.PI/2,-Math.PI/2+TAU*(1-k));x.stroke()}}
 else{const n=GM.kIdx||0,cy=H*.42;KANDI.forEach((w,i)=>{x.font='400 26px Anton, Impact, sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillStyle=rel>=-.5&&i===n?'#f4d97c':GM.j.has(i)?'rgba(255,255,255,.45)':'rgba(255,255,255,.75)';x.fillText(w,W*(.14+i*.24),cy)});
  beatRing(W/2,H*.62,44,fr);bigText(GM.prompt,W/2,H*.28,48)}}
gameEl.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;e.preventDefault();GM.ptr={x:e.clientX,y:e.clientY,id:e.pointerId};try{gameEl.setPointerCapture(e.pointerId)}catch(_){}gameTap()});
gameEl.addEventListener('pointermove',e=>{if(GM.ptr&&GM.ptr.id===e.pointerId){GM.ptr.x=e.clientX;GM.ptr.y=e.clientY}});
const gUp=e=>{if(GM.ptr&&GM.ptr.id===e.pointerId)GM.ptr=null};gameEl.addEventListener('pointerup',gUp);gameEl.addEventListener('pointercancel',gUp);
padsEl.addEventListener('pointerdown',e=>{const b=e.target.closest('button');if(!b)return;e.preventDefault();e.stopPropagation();padHit(b.dataset.p)});
$('#gQuit').onclick=()=>{sfx('click');endGame(false)};

/* ===== 18. Play loop and endings ===== */
function updPlay(dt){if(inGame())audioTo(wantArea());if(mode!=='play')return;showT+=dt;const k=VIBES[cfg.vibe].k;
 if(!dateAway){N.thirst-=(.72+(dancing?.9:0))*k*dt;N.bladder-=(.3+.24*Math.min(4,press))*k*dt;if(!dancing&&!gaming)N.fun-=(({floor:.6,patio:.5,vip:.35})[where]??1.15)*k*dt;
  for(const n in N)N[n]=clamp(N[n],0,100);
  let dm=dancing||gaming?.5:0;for(const n in N){const v=N[n];dm+=v<15?-3.2*k:v<35?-1.1*k:v>65?.55:0}mood=clamp(mood+dm*dt,0,100)}
 stats.moodAcc+=mood*dt;stats.moodT+=dt;setFace(date,mood>60?'happy':mood>30?'meh':'mad');
 if(!busy&&!dancing&&!dateAway&&date.state!=='shock'){const s=mood<30?'cross':(where==='floor'?'watch':'idle');if(date.state!=='cheer')date.state=s;date.tap=mood<30}
 if(gt>nextChat&&!dancing&&!gaming&&!dateAway&&!menuRes){const lo=lowest();if(N[lo]<40){say(date,pick(LINES[lo]()));nextChat=gt+rnd(7,10)}else{if(Math.random()<.55)say(date,pick(LINES.happy()));nextChat=gt+rnd(12,18)}}
 if(!flags.t30&&showT>SHOW_LEN-30){flags.t30=1;toast('30 seconds left in the set')}
 if(mood<=0){soft(tellOff('needs'));return}
 if(showT>=SHOW_LEN){if(busy&&!flags.last){flags.last=1;toast('Last song!')}if(!busy)soft(winEnd())}}
const TELL={drink:["Are you kidding me?!","You just threw a drink in my face.","We're done. Enjoy the show by yourself."],cup:["Ow! Did you just throw a cup at me?!","Unbelievable.","I'm out. Enjoy the show by yourself."]};
async function tellOff(reason){const id=++run.id;mode='cine';endDance(true);endGame(true);closeMenu();closeChat();busy=false;setUI();
 skipFn=()=>{run.id++;date.g.visible=false;showEnd('left')};
 audioTo('duck');sfx('scratch');stats.low=reason==='needs'?lowest():reason;stats.lasted=showT;
 place(player,[player.pos.x,player.pos.z]);place(date,[date.pos.x,date.pos.z]);player.state='idle';freeHand(player,1);
