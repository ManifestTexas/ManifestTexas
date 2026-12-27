 faceTo(date,player.pos.x,player.pos.z);faceTo(player,date.pos.x,date.pos.z);setFace(date,'mad');date.state='cross';date.look=player;
 const dx=player.pos.x-date.pos.x,dz=player.pos.z-date.pos.z,d=Math.hypot(dx,dz)||1,ux=dx/d,uz=dz/d,yy=1.62+date.rootY;
 const dh=[date.pos.x,yy-.04,date.pos.z];shot({dur:8.6,from:[date.pos.x+ux*1.7-uz*.55,yy,date.pos.z+uz*1.7+ux*.55],to:[date.pos.x+ux*1.25-uz*.45,yy,date.pos.z+uz*1.25+ux*.45],look:dh,lookTo:dh,ease:false});
 const L=TELL[reason]||['Wow. Okay.',LINES.tell[stats.low],"You know what? I'm out. Enjoy the show by yourself."];
 caption(L[0],cfg.name);await sleep(2);guard(id);
 date.state='point';caption(L[1],cfg.name);await sleep(3.4);guard(id);
 date.state='cross';caption(L[2],cfg.name);await sleep(3.2);guard(id);
 caption('');date.look=null;let gone=false;const outside=where==='patio';
 const path=outside?[[-3.2,18.6],[1.5,21.5],[7,28]]:[...(ENTRY[where]||[]).slice().reverse(),...(date.pos.z<.5?[[1.2,1.4]]:[]),[.3,12.6],[0,15.3],[0,19.6]];
 walk(date,path,'idle',3).then(()=>{gone=true});
 if(outside)shot({dur:99,pos:()=>[-2,2,25],lookF:()=>[date.pos.x,1.3,date.pos.z]});
 else shot({dur:99,pos:()=>[date.pos.x+2.4,2+date.rootY,date.pos.z-3.4],lookF:()=>[date.pos.x,1.35+date.rootY,date.pos.z+1]});
 let s2=false;while(!gone){await sleep(.1);guard(id);if(!outside&&!s2&&date.pos.z>5.5){s2=true;shot({dur:99,pos:()=>[2.8,1.8,12.4],lookF:()=>[date.pos.x,1.3,date.pos.z]})}}
 date.g.visible=false;caption(`${cfg.name} left the show.`);await sleep(2.2);guard(id);
 await fade(1,.35);guard(id);place(player,SPOT.floor.p,Math.PI);where='floor';player.state='watch';
 shot({dur:4.5,from:[.9,1.7,-2.4],to:[.9,1.9,-1.6],look:[.9,1.5,-5.6],lookTo:[.9,1.6,-6]});caption("You're enjoying the show alone.");audioTo('inside');
 await fade(0,.4);guard(id);await sleep(3.2);guard(id);showEnd('left')}
async function winEnd(){const id=++run.id;mode='cine';endDance(true);endGame(true);closeMenu();closeChat();busy=false;setUI();skipFn=()=>{run.id++;showEnd('win')};stats.lasted=SHOW_LEN;
 if(where!=='floor'){await fade(1,.3);guard(id);place(player,SPOT.floor.p,Math.PI);place(date,SPOT.floor.d,Math.PI);where='floor';await fade(0,.3);guard(id)}
 sfx('yay');sfx('cheer');flash();confetti(1.4,-5.6);setFace(date,'happy');date.state='cheer';player.state='cheer';
 const mx=(player.pos.x+date.pos.x)/2,mz=player.pos.z,a0=gt;
 shot({dur:99,pos:()=>{const a=(gt-a0)*.35+.6;return[mx+Math.sin(a)*3,1.6,mz+Math.cos(a)*3]},lookF:()=>[mx,1.45,mz]});
 caption("That's the set!");await sleep(2.4);guard(id);
 faceTo(date,player.pos.x,player.pos.z);faceTo(player,date.pos.x,date.pos.z);date.state='idle';player.state='idle';heart.visible=true;
 caption('Best. Night. Ever.',cfg.name);await sleep(2.6);guard(id);caption('Same time next show?',cfg.name);await sleep(2.6);guard(id);showEnd('win')}
let endBtns=[];
function showEnd(kind){mode='end';setUI();const avg=stats.moodT?stats.moodAcc/stats.moodT:mood,stars=kind==='win'?(avg>80?5:avg>62?4:3):kind==='kicked'?1:(stats.lasted>180?2:1);
 $('#eKick').textContent=kind==='win'?'Set complete':'Night over';
 $('#eTitle').textContent=kind==='win'?'Second date: locked in.':kind==='kicked'?'Security walked you out.':`${cfg.name} left the show.`;
 $('#eSub').textContent=kind==='win'?`${cfg.name} had the best time at Manifest Live.`:kind==='kicked'?'Two drinks into the crowd is the limit at Manifest Live.':`You lasted ${fmt(stats.lasted)} of the ${fmt(SHOW_LEN)} set. Final straw: ${LINES.short[stats.low].toLowerCase()}`;
 $('#stars').innerHTML=[1,2,3,4,5].map(i=>`<span class="${i<=stars?'on':''}">★</span>`).join('');$('#stars').setAttribute('aria-label',`${stars} of 5 stars`);
 const rows=[['Bar tab','$'+stats.tab.toLocaleString()+(isOwner&&stats.bottles?' (bottles comped)':'')],['Rounds and bottles',`${stats.drinks} and ${stats.bottles}`],['Restroom runs',stats.rest],['Dance hits',`${stats.hits} (best streak ${stats.best})`],['Cups in the trash',stats.tossed],['Drinks thrown',stats.throws],['Smoke breaks shared',stats.smokes],['Games played',stats.games],['Average mood',Math.round(avg)+'%']];
 const dl=$('#eStats');dl.textContent='';for(const[k,v]of rows){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=v;dl.append(dt,dd)}
 endBtns=kind==='win'?[['Keep partying',freeMode,'gold'],['Run it back',runBack,'ghost'],['New date',newDate,'ghost']]:kind==='kicked'?[['Run it back',runBack,'gold'],['New date',newDate,'ghost']]:[['Keep watching solo',soloMode,'gold'],['Run it back',runBack,'ghost'],['New date',newDate,'ghost']];
 const eb=$('#eBtns');eb.textContent='';for(const[l,fn,c]of endBtns){const b=document.createElement('button');b.className=c;b.textContent=l;b.onclick=()=>{sfx('click');fn()};eb.append(b)}vrDirty=true}
function soloMode(){run.id++;mode='solo';confettiOff();cine.shot=null;date.g.visible=false;heart.visible=false;busy=false;if(where!=='floor'){place(player,SPOT.floor.p,Math.PI);where='floor'}player.state='watch';snapCam=true;setUI();pushPresence()}
function freeMode(){run.id++;mode='free';confettiOff();cine.shot=null;heart.visible=false;busy=false;player.state=date.state='watch';faceTo(player,...SPOT.floor.f);faceTo(date,...SPOT.floor.f);snapCam=true;setUI();pushPresence()}
function runBack(){fade(1,.3).then(()=>soft(soloStart?soloIntro():intro()))}
function newDate(){fade(1,.3).then(goSelect)}
function goSelect(){run.id++;soloStart=false;mode='select';cine.shot=null;resetNight();place(date,[0,22.6],0);date.g.visible=true;selTab='date';player.g.visible=false;date.state='idle';where='outside';renderSel();setUI();audioTo('outside');fade(0,.4);pushPresence()}
$('#skip').onclick=()=>{if(mode==='cine'&&skipFn){sfx('click');skipFn()}};

/* ===== 19. Patio, chat and the live room ===== */
let room=null,myPeer=null,peersAll=[],chatSel=null,lastSend=-9,sayN=0,offerN=0,myOffer=null,npcNext=0,offerQ=[];
const seenSay={},seenOffer={},peerAv=new Map(),chatLines=[];
let nick='Fan '+(1000+Math.floor(Math.random()*9000));$('#nickIn').value=nick;
const okv=(v,arr,d)=>arr.includes(v)?v:d;
function cleanLook(l){l=l&&typeof l==='object'?l:{};return{id:okv(l.id,[...FACE_N.m,...FACE_N.f],''),L:/^3[A-Za-z0-9_-]{40,160}$/.test(l.L||'')?l.L:'',gender:okv(l.gender,['m','f'],'m'),skin:okv(l.skin,SKIN,SKIN[2]),hair:okv(l.hair,HAIR.map(h=>h[0]),'short'),hairColor:okv(l.hairColor,HAIRC,HAIRC[0]),outfit:okv(l.outfit,OUTFIT.map(o=>o[0]),'tee'),outfitColor:okv(l.outfitColor,OUTC,OUTC[0]),acc:okv(l.acc,['none','hat','shades','glow','chain'],'none')}}
const cleanName=v=>String(v||'').replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,18)||'Guest';
function pushPresence(extra){if(!room||!player)return;const p={v:1,name:nick,look:myLook,at:where,st:dancing||gaming?'dance':'idle',smoke:player.smoking?player.smokeItem:null};if(extra)Object.assign(p,extra);room.presence(p).catch(()=>{})}
function logChat(who,text,kind){const li=document.createElement('li');li.className=kind;if(kind==='npc'||kind==='live'){const e=document.createElement('em');e.textContent=kind==='npc'?'NPC':'live';li.append(e)}
 if(who){const b=document.createElement('b');b.textContent=who;li.append(b)}li.append(document.createTextNode(text));const l=$('#chLog');l.append(li);while(l.children.length>40)l.firstChild.remove();l.scrollTop=l.scrollHeight;
 chatLines.push({who,text,kind});if(chatLines.length>6)chatLines.shift();vrDirty=true}
const livePeers=()=>peersAll.filter(p=>!p.sameTab&&p.kind==='viewer');
function patioPeople(){const a=[];if(withDate())a.push({key:'date',name:cfg.name,tag:'your date'});npcs.forEach((n,i)=>a.push({key:'npc:'+i,name:n.nick,tag:'NPC'}));
 for(const p of livePeers())if(p.presence&&p.presence.at==='patio')a.push({key:'peer:'+p.peer,name:cleanName(p.presence.name),tag:'live'});return a}
function renderPeople(){const box=$('#chPeople');box.textContent='';const ppl=patioPeople();
 for(const p of ppl){const b=document.createElement('button');b.className='chip';b.dataset.p=p.key;b.setAttribute('aria-pressed',chatSel===p.key);b.append(document.createTextNode(p.name));const i=document.createElement('i');i.textContent=p.tag;b.append(i);box.append(b)}
 if(chatSel&&!ppl.some(p=>p.key===chatSel))chatSel=null;$('#chActs').hidden=!chatSel;
 const live=livePeers().filter(p=>p.presence&&p.presence.at==='patio').length;$('#chCount').textContent=`Out here: ${ppl.length+1}${live?` · ${live} live`:''}`}
function openChat(){if(where!=='patio'||!inGame())return;renderPeople();$('#chat').hidden=false;$('#acts').hidden=true;if(!flags.chatHello){flags.chatHello=1;logChat('',room?'People at the show can see what you say out here. Be cool.':onLive?'Live patio chat is coming soon. Tonight the regulars out here are NPCs.':'Live chat needs the shared Claude page; the regulars out here are NPCs.','sys')}}
function closeChat(){if($('#chat').hidden)return;$('#chat').hidden=true;if(inGame()&&$('#menu').hidden&&$('#dance').hidden)$('#acts').hidden=false;chatSel=null;$('#chIn').blur()}
$('#chHide').onclick=()=>{sfx('click');closeChat()};
$('#chPeople').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;chatSel=chatSel===b.dataset.p?null:b.dataset.p;renderPeople();sfx('click')});
$('#chActs').addEventListener('click',e=>{const b=e.target.closest('button');if(b&&chatSel)offerTo(chatSel,b.dataset.o)});
$('#chQuick').innerHTML=QUICK.map((q,i)=>`<button class="ghost" data-q="${i}">${q}</button>`).join('');
$('#chQuick').addEventListener('click',e=>{const b=e.target.closest('button');if(b)sendChat(QUICK[+b.dataset.q])});
$('#chForm').addEventListener('submit',e=>{e.preventDefault();const v=$('#chIn').value.replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,140);if(!v)return;$('#chIn').value='';sendChat(v)});
$('#nickIn').addEventListener('change',e=>{nick=cleanName(e.target.value);e.target.value=nick;pushPresence()});
$('#bLook').onclick=()=>{sfx('click');{const g=pick(['m','f']);YOUA.other=true;setMe({L:'',gender:g,id:pick(FACE_N[g])})}player.g.visible=!vrOn&&mode!=='select';pushPresence()};
function sendChat(v){if(gt-lastSend<1.2){toast('Easy, one message at a time.');return}lastSend=gt;logChat(nick,v,'me');pushPresence({say:{t:v,n:++sayN,ts:Date.now()}});if(where==='patio')npcReply(v)}
function npcReply(v){const s=v.toLowerCase(),named=npcs.find(n=>s.includes(n.nick.toLowerCase().split(' ').pop()));const n=named||pick(npcs);
 let r;if(/\b(hi|hey|hello|yo|sup|what's up|whats up)\b/.test(s))r=pick(['Hey! Welcome to the patio.','What up! Pull up.','Hey hey. Good to see a new face.']);
 else if(/from|where/.test(s))r=pick(['Round Rock, born and raised.','San Antonio. Drove up just for this.','Pflugerville, ten minutes away.','Houston. Worth the drive.']);
 else if(/dj|show|music|set|drop|next|bass|song/.test(s))r=pick(['This set has been crazy so far.','The drop at the top of the hour? Insane.','Next one goes even harder, trust me.']);
 else if(/cigar|cig|smoke|lighter|light/.test(s))r=pick(['Got a light if you need it.','Cigar weather for real.','Pass me one and we good.']);
 else if(/first/.test(s))r=pick(['Nah, I come to every Manifest show.','First one for me too. Not the last.']);
 else r=pick(['Ha, facts.','For real.',"That's what I'm saying.",'Love that.']);
 sleep(rnd(1.3,2.6)).then(()=>{if(where!=='patio')return;logChat(n.nick,r,'npc');say(n,r,3)})}
function offerTo(key,item){const nm=key==='date'?cfg.name:key.startsWith('npc:')?npcs[+key.slice(4)].nick:cleanName((livePeers().find(p=>'peer:'+p.peer===key)||{presence:{}}).presence.name);
 sfx('lighter');logChat('',`You offered ${nm} a ${itemName(item)}.`,'sys');chatSel=null;renderPeople();
 if(key==='date'){const z=cfg.smoke;sleep(1.1).then(()=>{if(!withDate())return;let line;
   if(z==='none')line="I don't smoke, but I love hanging out here with you.";else if(z===item){line=pick(['Ooh, thank you.','You get me.']);startSmoke(date,item);startSmoke(player,item);stats.smokes++}else{line=`I'm more of a ${itemName(z)} person, but okay.`;startSmoke(date,item);startSmoke(player,item);stats.smokes++}
   if(mode==='play'&&gt>dateSmokeCd){N.fun=Math.min(100,N.fun+(z===item?22:12));mood=Math.min(100,mood+(z===item?6:3));dateSmokeCd=gt+30}
   say(date,line,3.2);logChat(cfg.name,line,'npc')});return}
 if(key.startsWith('npc:')){const n=npcs[+key.slice(4)];sleep(1.2).then(()=>{let line;if(n.smokes==='none')line="I'm good, I quit. But I'll hang with you.";else{line=n.smokes===item?pick(["Oh, you're a real one. Thank you.",'Appreciate you!']):"Not my usual, but I'll take it.";startSmoke(n,item);startSmoke(player,item);stats.smokes++}logChat(n.nick,line,'npc');say(n,line,3)});return}
 const peer=key.slice(5);myOffer={to:peer,item,n:++offerN,done:false};pushPresence({offer:{to:peer,item,n:offerN}})}
function queueOffer(peer,name,item,n){offerQ.push({peer,name,item,n});showOffer()}
function showOffer(){if(!$('#offerBox').hidden||!offerQ.length)return;const o=offerQ[0];$('#offerTxt').textContent=`${o.name} is offering you a ${itemName(o.item)}.`;$('#offerBox').hidden=false;vrDirty=true}
function answerOffer(yes){const o=offerQ.shift();$('#offerBox').hidden=true;if(!o)return;sfx('click');
 if(yes){pushPresence({acc:{of:o.peer,n:o.n}});startSmoke(player,o.item);stats.smokes++;logChat('',`You took ${o.name}'s ${itemName(o.item)}. Light up.`,'sys');sfx('lighter')}
 else{pushPresence({dec:{of:o.peer,n:o.n}});logChat('',`You passed on ${o.name}'s ${itemName(o.item)}.`,'sys')}showOffer()}
$('#offYes').onclick=()=>answerOffer(true);$('#offNo').onclick=()=>answerOffer(false);
function onPeers(ch){peersAll=ch.peers;const me=ch.peers.find(p=>p.sameTab);if(me)myPeer=me.peer;
 for(const p of livePeers()){const pr=p.presence||{},nm=cleanName(pr.name);
  const s=pr.say;if(s&&typeof s.t==='string'&&s.n!==seenSay[p.peer]){const first=seenSay[p.peer]===undefined;seenSay[p.peer]=s.n;if(!first||Date.now()-(+s.ts||0)<60000)logChat(nm,s.t.replace(/[\u0000-\u001f\u007f]/g,'').slice(0,140),'live')}
  const of=pr.offer;if(of&&myPeer&&of.to===myPeer&&of.n!==seenOffer[p.peer]){seenOffer[p.peer]=of.n;queueOffer(p.peer,nm,of.item==='cigar'?'cigar':'cig',of.n)}
  if(myOffer&&!myOffer.done&&myOffer.to===p.peer){const a=pr.acc,d=pr.dec;
   if(a&&a.of===myPeer&&a.n===myOffer.n){myOffer.done=true;logChat('',`${nm} took your ${itemName(myOffer.item)}. Light up.`,'sys');startSmoke(player,myOffer.item);stats.smokes++}
   else if(d&&d.of===myPeer&&d.n===myOffer.n){myOffer.done=true;logChat('',`${nm} passed on the ${itemName(myOffer.item)}.`,'sys')}}}
 syncPeerAvatars();const n=ch.peers.filter(p=>p.kind==='viewer').length;$('#here').hidden=n<1;$('#here').textContent=`${n} here live`;if(!$('#chat').hidden)renderPeople()}
const SLOT={patio:[[-9.8,19.4],[-10,22.6],[-5,22.9],[-4.2,21.4],[-8.9,23.4],[-3.8,19.8]],vip:[[10.6,-9.3],[10.7,-5.1],[9,-9.7]],floor:[[-5.5,-3.3],[-4.1,-3.3],[-2.7,-3.3],[4.1,-3.3],[5.5,-3.3],[-5,-2.2],[4.8,-2.2],[6.3,-3.3]]};
function nameTag(name){const[c,x]=cnv(256,64);x.fillStyle='rgba(10,9,14,.75)';x.beginPath();x.roundRect?x.roundRect(4,8,248,48,24):x.rect(4,8,248,48);x.fill();x.font='600 30px Barlow, sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillStyle='#f4d97c';x.fillText(name,128,33,236);const s=new T.Sprite(new T.SpriteMaterial({map:tex(c),depthWrite:false,fog:false}));s.scale.set(.8,.2,1);s.renderOrder=9;return s}
function syncPeerAvatars(){const live=livePeers().slice(0,14),seen=new Set(),used={patio:0,vip:0,floor:0};
 for(const p of live){const pr=p.presence||{},look=cleanLook(pr.look),key=JSON.stringify(look),nm=cleanName(pr.name);seen.add(p.peer);let a=peerAv.get(p.peer);
  if(!a||a.key!==key){if(a){scene.remove(a.h.g);fkGone(a.h);scene.remove(a.tag)}const h=makeHuman(look);scene.add(h.g);a={h,key,tag:null,nm:''};peerAv.set(p.peer,a)}
  if(a.nm!==nm){if(a.tag)scene.remove(a.tag);a.tag=nameTag(nm);scene.add(a.tag);a.nm=nm}
  const z=pr.at==='patio'?'patio':pr.at==='vip'?'vip':'floor',sl=SLOT[z][used[z]++%SLOT[z].length];place(a.h,sl);
  faceTo(a.h,...(z==='patio'?[-7,21]:z==='vip'?[3,-13]:[0,-14]));a.h.yaw=a.h.yawT;a.h.state=pr.st==='dance'?'dance':'watch';
  if((pr.smoke==='cig'||pr.smoke==='cigar')&&!a.h.smoking)startSmoke(a.h,pr.smoke,20);if(!pr.smoke&&a.h.smoking)stopSmoke(a.h)}
 for(const[k,a]of peerAv)if(!seen.has(k)){scene.remove(a.h.g);fkGone(a.h);scene.remove(a.tag);peerAv.delete(k)}}
function updPatio(dt){for(const n of npcs){if(n.smokes!=='none'&&!n.smoking&&Math.random()<dt*.02)startSmoke(n,n.smokes,40)}
 if(where==='patio'&&inGame()&&gt>npcNext){npcNext=gt+rnd(10,17);const n=pick(npcs),l=pick(n.lines);logChat(n.nick,l,'npc');say(n,l,3.2)}
 for(const[,a]of peerAv)a.tag.position.set(a.h.pos.x,a.h.rootY+2.15*a.h.sc,a.h.pos.z)}
async function initRoom(){try{const c=window.claude;if(!c||typeof c.use!=='function'){if(onLive){isOwner=liveHost();$('#host').hidden=!isOwner}return}
  c.use('user').then(async u=>{if(!u)return;try{isOwner=!!(await u.isOwner());$('#host').hidden=!isOwner}catch(e){}}).catch(()=>{});
  const r=await c.use('room');if(!r)return;room=r;room.onPeers(onPeers,()=>{room=null;$('#here').hidden=true});pushPresence()}catch(e){room=null}}

/* ===== 20. VR ===== */
let vrOK=false,vrOn=false,vrPanel,vrX,vrTex,vrBtns=[],vrNext=0,vrBubble,vrFade,vrLastBeat=-1;const ctrls=[],ray=new T.Raycaster(),tmpM=new T.Matrix4();
function initVRObjects(){const[c,x]=cnv(1024,560);vrX=x;vrTex=tex(c);
 vrPanel=new T.Mesh(new T.PlaneGeometry(1.1,.6),new T.MeshBasicMaterial({map:vrTex,transparent:true,depthTest:false,fog:false}));vrPanel.renderOrder=10;vrPanel.position.set(0,1.05,-.8);vrPanel.rotation.x=-.45;vrPanel.visible=false;rig.add(vrPanel);
 const[bc]=cnv(512,128);vrBubble=new T.Sprite(new T.SpriteMaterial({map:tex(bc),depthTest:false,fog:false}));vrBubble.userData.c=bc;vrBubble.scale.set(1.1,.275,1);vrBubble.visible=false;vrBubble.renderOrder=11;scene.add(vrBubble);
 vrFade=new T.Mesh(new T.SphereGeometry(.4,16,10),new T.MeshBasicMaterial({color:0,transparent:true,opacity:0,side:T.BackSide,depthTest:false,fog:false}));vrFade.renderOrder=20;vrFade.visible=false;camera.add(vrFade)}
async function checkVR(){try{if(navigator.xr&&await navigator.xr.isSessionSupported('immersive-vr')){vrOK=true;renderer.xr.enabled=true;$('#bSelectVR').hidden=false;$('#bVR').hidden=false}}catch(e){}}
async function enterVR(){if(!vrOK||vrOn)return;try{const s=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor','bounded-floor']});renderer.xr.setReferenceSpaceType('local-floor');await renderer.xr.setSession(s);vrOn=true;
 s.addEventListener('end',()=>{vrOn=false;rig.position.set(0,0,0);rig.rotation.set(0,0,0);vrPanel.visible=false;vrBubble.visible=false;vrFade.visible=false;player.g.visible=mode!=='select';snapCam=true;resizeView()});
 setupCtrls();vrPanel.visible=true;player.g.visible=false;if(mode==='cine'&&cine.shot)vrShot(cine.shot);else placeRig();vrDirty=true}catch(e){toast("VR couldn't start here.")}}
function setupCtrls(){if(ctrls.length)return;for(let i=0;i<2;i++){const c=renderer.xr.getController(i);const ln=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3(0,0,-1)]),new T.LineBasicMaterial({color:0xf4d97c}));ln.scale.z=2.5;c.add(ln);
 c.addEventListener('connected',e=>{c.userData.src=e.data});c.addEventListener('selectstart',()=>vrSelect(c));rig.add(c);ctrls.push(c)}}
function placeRig(){rig.position.set(player.pos.x,player.rootY,player.pos.z);rig.rotation.y=player.yawT+Math.PI}
function vrShot(s){const p=s.pos?s.pos():(s.to||s.from),l=s.lookF?s.lookF():(s.lookTo||s.look);rig.position.set(p[0],0,p[2]);rig.rotation.y=Math.atan2(l[0]-p[0],l[2]-p[2])+Math.PI;vrFade.material.opacity=1}
function vrSelect(c){if(D.on){danceTap();return}if(GM.on&&(GM.kind==='hanky'||GM.kind==='kandi')){gameTap();return}tmpM.identity().extractRotation(c.matrixWorld);ray.ray.origin.setFromMatrixPosition(c.matrixWorld);ray.ray.direction.set(0,0,-1).applyMatrix4(tmpM);
 const hit=ray.intersectObject(vrPanel)[0];if(!hit||!hit.uv)return;const px=hit.uv.x*1024,py=(1-hit.uv.y)*560,b=vrBtns.find(b=>px>=b.x&&px<=b.x+b.w&&py>=b.y&&py<=b.y+b.h);if(b&&!b.off){sfx('click');b.fn()}}
function rr(x,a,b,w,h,r){x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}
function wrap(x,t,mw){const out=[];let line='';for(const w of String(t).split(' ')){const tt=line?line+' '+w:w;if(x.measureText(tt).width>mw&&line){out.push(line);line=w}else line=tt}if(line)out.push(line);return out}
function drawVR(){const x=vrX,W=1024,H=560;x.clearRect(0,0,W,H);rr(x,8,8,W-16,H-16,36);x.fillStyle='rgba(12,11,16,.92)';x.fill();x.strokeStyle='#d4af37';x.lineWidth=4;x.stroke();vrBtns=[];
 const btn=(l,bx,by,bw,bh,fn,off,hot)=>{rr(x,bx,by,bw,bh,20);x.fillStyle=off?'#2a2a30':hot?'#d4af37':'#1d1c24';x.fill();x.strokeStyle='rgba(201,204,211,.35)';x.lineWidth=2;x.stroke();x.fillStyle=hot?'#1a1406':off?'#777':'#f3f3f6';x.font='600 28px Barlow, sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(l,bx+bw/2,by+bh/2,bw-16);vrBtns.push({x:bx,y:by,w:bw,h:bh,fn,off})};
 const txt=(t,f,c,tx,ty,al='left')=>{x.font=f;x.fillStyle=c;x.textAlign=al;x.textBaseline='alphabetic';x.fillText(t,tx,ty)};
 if(!$('#offerBox').hidden&&offerQ[0]){txt(`${offerQ[0].name} offered you a ${itemName(offerQ[0].item)}`,'40px Anton, Impact','#f4d97c',W/2,200,'center');btn('Accept',W/2-260,280,240,110,()=>answerOffer(true),0,1);btn('No thanks',W/2+20,280,240,110,()=>answerOffer(false))}
 else if(vrMode==='caption'){x.font='48px Anton, Impact';const ls=wrap(x,capState.txt||' ',W-120);txt(capState.who,'700 28px Barlow, sans-serif','#f4d97c',W/2,120,'center');ls.slice(0,3).forEach((l,i)=>txt(l,'48px Anton, Impact','#f3f3f6',W/2,190+i*60,'center'));if(capState.sub)txt(capState.sub,'28px Barlow, sans-serif','#c9ccd3',W/2,400,'center');btn('Skip',W-240,H-130,190,90,()=>{if(skipFn)skipFn()})}
 else if(vrMode==='menu'){txt($('#mtitle').textContent,'38px Anton, Impact','#f3f3f6',44,74);menuItems.forEach((d,i)=>btn(d.name,36+(i%3)*322,100+Math.floor(i/3)*112,306,96,()=>chooseMenu(d.id)))}
 else if(vrMode==='dance'){const g=musicState().gbeat,fr=g-Math.floor(g);x.strokeStyle='#f4d97c';x.lineWidth=10;x.beginPath();x.arc(W/2,240,90,0,TAU);x.stroke();x.strokeStyle='#fff';x.lineWidth=5;x.beginPath();x.arc(W/2,240,90*(1+(1-fr)*.7),0,TAU);x.stroke();
  txt(D.jt||'Get ready','48px Anton, Impact','#f4d97c',W/2,450,'center');txt('Pull the trigger on the beat','28px Barlow, sans-serif','#c9ccd3',W/2,505,'center')}
 else if(vrMode==='end'){txt($('#eKick').textContent,'700 28px Barlow, sans-serif','#f4d97c',W/2,90,'center');txt($('#eTitle').textContent,'56px Anton, Impact','#f3f3f6',W/2,160,'center');txt($('#eSub').textContent.slice(0,70),'28px Barlow, sans-serif','#c9ccd3',W/2,210,'center');endBtns.forEach(([l,fn],i)=>btn(l,60+i*310,320,290,120,fn,0,i===0))}
 else if(vrMode==='game'&&GM.on){txt(GAMES.find(g=>g.id===GM.kind).name,'40px Anton, Impact','#d4af37',44,74);txt(gScore(),'600 28px Barlow, sans-serif','#c9ccd3',W-44,74,'right');
  txt(GM.prompt||' ','52px Anton, Impact','#f3f3f6',W/2,170,'center');if(GM.jt)txt(GM.jt,'40px Anton, Impact','#f4d97c',W/2,232,'center');
  if(GM.kind==='show')PADS.forEach((p,i)=>btn(p[1],60+(i%3)*310,272+Math.floor(i/3)*112,290,96,()=>padHit(p[0]),0,!!GM.cue&&(GM.cue.pad===p[0]||GM.cue.pad==='all')));
  else{if(GM.kind==='poi'){rr(x,200,300,624,22,11);x.fillStyle='rgba(255,255,255,.12)';x.fill();rr(x,200,300,Math.max(22,624*clamp(GM.flow,0,1)),22,11);x.fillStyle='#d4af37';x.fill()}
   txt(GM.kind==='poi'?'Swing your controllers in circles, one lap every two beats':'Pull the trigger on the beat','28px Barlow, sans-serif','#c9ccd3',W/2,380,'center')}
  btn('Done',W-240,H-120,190,84,()=>endGame(false))}
 else{txt(mode==='solo'?'Just you':cfg.name,'40px Anton, Impact','#d4af37',44,74);txt(mode==='play'?'Set '+fmt(SHOW_LEN-showT):mode==='free'?'Encore':'Solo','600 28px Barlow, sans-serif','#c9ccd3',W-44,74,'right');
  const bar=(l,v,by)=>{txt(l,'600 24px Barlow, sans-serif','#c9ccd3',44,by+18);rr(x,200,by,560,20,10);x.fillStyle='rgba(255,255,255,.12)';x.fill();rr(x,200,by,Math.max(20,560*v/100),20,10);x.fillStyle=v<35?'#ff4d5e':'#d4af37';x.fill()};
  if(where==='patio'){chatLines.slice(-5).forEach((c,i)=>txt((c.who?c.who+': ':'')+c.text,'26px Barlow, sans-serif',c.kind==='live'?'#f4d97c':'#e6e6ea',44,120+i*34));
   btn('Say hey',40,300,220,70,()=>sendChat(QUICK[0]));btn('Show is crazy',276,300,220,70,()=>sendChat(QUICK[2]));btn('Offer cigar',512,300,220,70,()=>offerTo('npc:'+npcs.indexOf(pick(npcs)),'cigar'));btn(withDate()?`Offer ${cfg.name} one`:'Offer cigarette',748,300,236,70,()=>offerTo(withDate()?'date':'npc:0',withDate()&&cfg.smoke!=='none'?cfg.smoke:'cig'))}
  else if(mode==='play'){bar('Mood',mood,110);bar('Drink',N.thirst,160);bar('Comfort',N.bladder,205);bar('Fun',N.fun,250)}
  const acts=[['Drinks','drink'],['Restroom','rest'],['Dance','dance'],['Watch','watch'],['Patio','patio'],['Table','vip'],['Cup','cup'],['Games','games']].filter(a=>!(mode==='solo'&&a[1]==='rest')),bw=(W-80-(acts.length-1)*10)/acts.length;
  acts.forEach((a,i)=>btn(a[0],40+i*(bw+10),H-140,bw,100,()=>act(a[1]),busy))}
 vrTex.needsUpdate=true}
function drawVRBubble(){const c=vrBubble.userData.c,x=c.getContext('2d');x.clearRect(0,0,512,128);rr(x,4,4,504,120,30);x.fillStyle='rgba(251,251,253,.95)';x.fill();x.font='600 34px Barlow, sans-serif';x.fillStyle='#121116';x.textAlign='center';x.textBaseline='middle';x.fillText(bub.text,256,64,480);vrBubble.material.map.needsUpdate=true}
function updVR(dt){const fm=vrFade.material;fm.opacity=lerp(fm.opacity,fadeV,1-Math.exp(-dt*10));vrFade.visible=fm.opacity>.01;
 const h=bub.h;if(h&&gt<bub.until&&h.g.visible){vrBubble.visible=true;vrBubble.position.set(h.pos.x,h.rootY+2.3,h.pos.z)}else vrBubble.visible=false;
 vrNext-=dt;if(vrDirty||vrNext<=0){drawVR();vrDirty=false;vrNext=vrMode==='dance'||vrMode==='game'?1/30:.25}
 if(D.on){const b=Math.floor(musicState().gbeat);if(b!==vrLastBeat){vrLastBeat=b;for(const c of ctrls)try{c.userData.src.gamepad.hapticActuators[0].pulse(.35,35)}catch(e){}}}}

/* ===== 21. Input, main loop, boot ===== */
document.querySelectorAll('#acts button').forEach(b=>b.addEventListener('click',()=>act(b.dataset.a)));
$('#dance').addEventListener('pointerdown',e=>{e.preventDefault();danceTap()});
$('#bMovie').onclick=()=>{movieCam=!movieCam;mcs=null;snapCam=true;$('#bMovie').setAttribute('aria-pressed',movieCam);sfx('click')};
$('#bSound').onclick=()=>{initAudio();muted=!muted;if(master)master.gain.value=muted?0:.85;$('#bSound').textContent=muted?'Sound off':'Sound on';$('#bSound').setAttribute('aria-pressed',!muted)};
$('#bRun').onclick=runBack;$('#bNew').onclick=newDate;$('#bVR').onclick=()=>enterVR();
let drag=null;
canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,id:e.pointerId};try{canvas.setPointerCapture(e.pointerId)}catch(err){}});
canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;lastDrag=performance.now();
 if(mode==='select')spin+=dx*.012;else if(!movieCam){camYaw-=dx*.006;camPitch=clamp(camPitch+dy*.004,.02,.95)}});
const endDrag=()=>{drag=null};canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);
canvas.addEventListener('wheel',e=>{camDist=clamp(camDist+e.deltaY*.003,2.2,7)},{passive:true});
addEventListener('pointerdown',()=>initAudio(),{passive:true});
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;if(e.code==='Space'&&D.on){e.preventDefault();danceTap();return}if(e.code==='Space'&&GM.on){e.preventDefault();gameTap();return}
 const n={Digit1:'drink',Digit2:'rest',Digit3:'dance',Digit4:'watch',Digit5:'patio',Digit6:'vip',Digit7:'cup',Digit8:'games'}[e.code];if(n)act(n);if(e.code==='KeyM'&&inGame())$('#bMovie').click()});
addEventListener('resize',()=>{resizeView();if(GM.on)resizeGame()});
document.addEventListener('visibilitychange',()=>{if(!actx)return;if(document.hidden)actx.suspend().catch(()=>{});else actx.resume().catch(()=>{})});
setInterval(seqTick,25);
let last=performance.now(),hudT=0,errs=0;
function tick(dt){seqTick();for(let i=timers.length-1;i>=0;i--)if(timers[i].at<=gt){const r=timers[i].r;timers.splice(i,1);r()}
 const ms=musicState();if(ms.sec!==lastSec){if(ms.sec==='drop'&&lastSec==='build')flash();lastSec=ms.sec}
 updVenue(dt,ms);
 if(mode==='select'){if(performance.now()-lastDrag>1400)spin=lerpA(spin,Math.sin(gt*.42)*.62,1-Math.exp(-dt*1.4));const h=selTab==='you'?player:date;h.yaw=h.yawT=spin}
 for(const h of[player,date,dj,barT,bouncer,server,...npcs,...crowd,...spinners]){moveHuman(h,dt);animate(h,dt,ms)}
 if(bouncer.nod>0){bouncer.nod-=dt;bouncer.head.rotation.x=Math.sin((1.2-bouncer.nod)*7)*.22}
 for(const[,a]of peerAv){moveHuman(a.h,dt);animate(a.h,dt,ms)}
 updShow(dt,ms);
 const ex=doors.exit;let near=false;for(const h of[player,date,bouncer])if((h===player||h.g.visible)&&Math.abs(h.pos.x)<2.2&&Math.abs(h.pos.z-16)<1.9)near=true;
 const tg=near?ex.open:0;if(tg!==ex.target){ex.target=tg;sfx('door')}
 for(const d of[ex,...doors.r]){d.a=lerp(d.a,d.target,1-Math.exp(-dt*6));d.p.rotation.y=d.a}
 updPlay(dt);updDance();updGame(dt);updPatio(dt);updCam(dt);camera.updateMatrixWorld();fkFrame();
 camera.getWorldPosition(tv);fill.position.set(tv.x+1,tv.y+3,tv.z+1);fill.target.position.set(player.pos.x,1,player.pos.z);
 updFx(dt);updBubble();if((hudT-=dt)<=0){hudT=.1;hud()}if(vrOn)updVR(dt)}
function loop(){const n=performance.now(),dt=Math.min(.1,(n-last)/1000)||.016;last=n;gt+=dt;
 try{tick(dt)}catch(e){if(errs++<3)console.error(e)}lookFrame();draw3d(dt)}
async function boot(){
 try{await Promise.race([Promise.all([document.fonts.load('60px Anton'),document.fonts.load('600 20px Barlow')]),new Promise(r=>setTimeout(r,2500))])}catch(e){}
 buildVenue();people();buildFx();buildShow();initVRObjects();pxInit();envShot();
 if(onLive){const l=document.createElement('link');l.rel='icon';l.href='/assets/favicon-gold.svg';document.head.append(l)}seqStart(16);YOUA.ready.then(()=>{if(YOUA.L&&!YOUA.other)setMe({L:YOUA.L,gender:YOUA.g});if(mode==='select')renderSel()});if(cfg.fit!=='own')dressDate();renderSel();
 mode='select';place(date,[0,22.6],0);player.g.visible=false;setUI();renderSel();renderer.setAnimationLoop(loop);
 await Promise.race([Promise.all([fkGet(cfg.id,'main'),fkGet('door','mid')]).catch(()=>{}),new Promise(r=>setTimeout(r,3500))]);
 $('#loading').classList.add('out');fade(0,.6);checkVR();setTimeout(initRoom,0)}
boot().catch(e=>{console.error(e);$('#ldmsg').textContent='Something went wrong loading the venue. Reload to try again.'});
/*DBG*/
}
