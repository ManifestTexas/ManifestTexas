 if(heart.visible){heart.position.set((player.pos.x+date.pos.x)/2,2.4+player.rootY+Math.sin(gt*3)*.06,(player.pos.z+date.pos.z)/2);const s=.42+Math.max(0,Math.sin(gt*6))*.06;heart.scale.set(s,s,1)}}

/* ===== 11. Game state and UI ===== */
let soloStart=false;
let mode='loading',where='outside',busy=false,dancing=false,dateAway=false,showT=0,mood=80,press=0,nextChat=0,movieCam=false,lastSec='',spin=0,skipFn=null,isOwner=false,flags={},dateSmokeCd=0;
const N={thirst:90,bladder:85,fun:75},stats={},run={id:0};
let gt=0;const timers=[];
const sleep=s=>new Promise(r=>timers.push({at:gt+s,r}));
const guard=id=>{if(id!==undefined&&id!==run.id)throw CANCEL};
const soft=p=>p.catch(e=>{if(e!==CANCEL)console.error(e)});
const lowest=()=>['thirst','bladder','fun'].reduce((a,b)=>N[b]<N[a]?b:a);
const inGame=()=>mode==='play'||mode==='solo'||mode==='free';
const withDate=()=>date.g.visible&&(mode==='play'||mode==='free');
const needEl={};['thirst','bladder','fun'].forEach(k=>{const d=$('#n-'+k);needEl[k]={d,i:d.querySelector('i')}});
const actBtn={};document.querySelectorAll('#acts button').forEach(b=>actBtn[b.dataset.a]=b);
let vrMode='hud',vrDirty=true,capState={who:'',txt:'',sub:''};
function setUI(){const m=mode,ig=inGame();
 $('#select').hidden=$('#selTitle').hidden=m!=='select';
 $('#cine').classList.toggle('on',m==='cine');
 $('#hud').hidden=$('#acts').hidden=!ig;
 $('#end').hidden=m!=='end';
 $('#needs').hidden=$('#moodM').hidden=m!=='play';
 $('#soloRow').hidden=!(m==='solo'||m==='free');
 actBtn.rest.hidden=m==='solo';$('#face').style.display=m==='solo'?'none':'';$('#face i').style.backgroundPosition=facePos(cfg.id);
 $('#dname').textContent=m==='solo'?'Just you':cfg.name;
 if(m==='solo')$('#dstat').textContent=soloStart?'Flying solo tonight':'Enjoying the show alone';
 $('#backVR').hidden=!(onLive&&m==='select');$('#bLeave').hidden=!onLive;if(m==='free')$('#dstat').textContent='Encore mode, no timer';
 if(m!=='cine')caption('');
 if(!ig){$('#dance').hidden=true;$('#menu').hidden=true;$('#chat').hidden=true;gameEl.hidden=true}
 vrMode=m==='cine'?'caption':m==='end'?'end':'hud';vrDirty=true;resizeView();hud()}
function caption(txt,who='',sub=''){$('#capTxt').textContent=txt;$('#capWho').textContent=who;$('#capSub').textContent=sub;$('#cap').style.visibility=txt?'visible':'hidden';capState={who,txt,sub};vrDirty=true}
let bub={text:'',until:0,h:null};
function say(h,text,dur=3.4){bub={text,until:gt+dur,h};$('#btext').textContent=text;$('#bname').textContent=h.nick||(h===date?cfg.name:h===barT?'Bartender':h===bouncer?'Security':'');h.talk=Math.min(dur,2.2);h.lookAt=player;h.lookUntil=gt+dur;if(vrOn)drawVRBubble()}
const bubEl=$('#bubble');
function updBubble(){const h=bub.h,on=h&&gt<bub.until&&h.g.visible&&!vrOn&&mode!=='select'&&mode!=='end'&&!(mode==='cine'&&capState.txt);
 if(!on){bubEl.classList.remove('on');return}tv.set(h.pos.x,h.rootY+2.05*h.sc,h.pos.z).project(camera);
 if(tv.z>1||Math.abs(tv.x)>1.2){bubEl.classList.remove('on');return}const bw=bubEl.offsetWidth/2+8;bubEl.style.left=clamp((tv.x+1)/2*innerWidth,bw,innerWidth-bw)+'px';bubEl.style.top=Math.max(150,(1-tv.y)/2*innerHeight)+'px';bubEl.classList.add('on')}
let toastT=0;function toast(m,ms=2600){const el=$('#toast');el.textContent=m;el.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove('on'),ms)}
let fadeV=1;function fade(v,s=.35){const el=$('#fade');el.style.transitionDuration=s+'s';el.style.opacity=v;fadeV=v;return sleep(s)}
function flash(){if(vrOn||reduce)return;const f=$('#flash');f.style.transition='none';f.style.opacity=.5;requestAnimationFrame(()=>requestAnimationFrame(()=>{f.style.transition='opacity .6s';f.style.opacity=0}))}
function hud(){if(!inGame())return;const over=mode==='play'&&showT>=SHOW_LEN;
 for(const k in actBtn)actBtn[k].disabled=busy||over;
 actBtn.cup.disabled=busy||over||!(player.held||(withDate()&&date.held));
 actBtn.cup.classList.toggle('need',!!((player.held&&player.held.fill<.05)||(withDate()&&date.held&&date.held.fill<.05)));
 $('#timer').textContent=mode==='play'?fmt(SHOW_LEN-showT):mode==='free'?'Encore':'Solo';
 $('#patioLbl').textContent=where==='patio'?'Chat':'Patio';$('#patioSub').textContent=where==='patio'?'Open chat':'Smoke, chat';
 if(mode!=='play')return;
 $('#moodI').style.width=mood.toFixed(1)+'%';$('#moodM').classList.toggle('low',mood<35);$('#moodM').setAttribute('aria-valuenow',Math.round(mood));
 for(const k in needEl){needEl[k].i.style.width=N[k].toFixed(1)+'%';needEl[k].d.classList.toggle('low',N[k]<35)}
 actBtn.drink.classList.toggle('need',N.thirst<35);actBtn.rest.classList.toggle('need',N.bladder<35);actBtn.dance.classList.toggle('need',N.fun<35);
 $('#dstat').textContent=dateAway?'In the restroom':mood>72?'Having the best time':mood>48?'Vibing':mood>25?'Getting annoyed':'About to leave';
 $('#face').style.setProperty('--mood',mood>60?'#d9b978':mood>30?'#ff9a3d':'#ff4d5e')}
let menuRes=null,menuItems=[];
function openMenu(title,items){return new Promise(res=>{menuRes=res;$('#mtitle').textContent=title;const l=$('#mlist');l.textContent='';
 for(const it of items){if(it.head){const p=document.createElement('p');p.className='mh';p.textContent=it.head;l.append(p);continue}
  const b=document.createElement('button');b.dataset.v=it.id;const g=document.createElement('span');g.className='glass';g.style.setProperty('--c',it.c||'#888');const s=document.createElement('span');s.textContent=it.name;
  if(it.sub){const sm=document.createElement('small');sm.textContent=it.sub;s.append(sm)}b.append(g,s);l.append(b)}
 menuItems=items.filter(i=>!i.head);$('#menu').hidden=false;$('#acts').hidden=true;$('#menu').scrollTop=0;if(vrOn){vrMode='menu';vrDirty=true}})}
function chooseMenu(id){if(!menuRes)return;const r=menuRes;closeMenu();sfx('click');r(id)}
function closeMenu(){menuRes=null;$('#menu').hidden=true;if(inGame()&&$('#chat').hidden&&$('#dance').hidden)$('#acts').hidden=false;if(vrMode==='menu'){vrMode='hud';vrDirty=true}}
$('#mlist').addEventListener('click',e=>{const b=e.target.closest('button');if(b)chooseMenu(b.dataset.v)});
const drinkItems=none=>[{head:'Cocktails and beer'},...DRINKS.filter(d=>d.alc).map(d=>({id:d.id,name:d.name,c:d.c,sub:'$'+d.price})),{head:'Zero-proof'},...DRINKS.filter(d=>!d.alc).map(d=>({id:d.id,name:d.name,c:d.c,sub:'$'+d.price})),...(none?[{head:' '},{id:'none',name:'Nothing for me',c:'#2a2a30'}]:[])];

/* ===== 12. Picker =====
   Two tabs: who you're bringing, and who you are. Everyone is a ready-made person from the avatar maker; an outfit other than their own is put on here, on the phone. */
let selTab='date';const FACE_N={m:FK_M0(),f:FK_W0()};
function FK_M0(){return['02','04','06','08','10','12','14','16','18','20','22','24','26','30','32','34','36','38','40','42','44','46','48']}
function FK_W0(){return['01','03','05','07','09','11','13','15','17','19','21','23','25','27','29','31','33','35','37','39','41','43','45']}
const FITS=[['own','Their own'],['dress','Going out'],['tee','Tee and jeans'],['western','Western'],['festival','Festival']];
const ROWS=[{k:'gender',label:'Your date',opts:[['m','Him'],['f','Her']]},{k:'id',label:'Who',type:'faces'},{k:'name',label:'Name',type:'name'},{k:'fit',label:'Outfit',opts:FITS},{k:'outfitColor',label:'Outfit color',type:'sw',opts:OUTC},
 {k:'drink',label:'Favorite drink',opts:DRINKS.map(d=>[d.id,d.name,d.alc?'':'Zero-proof'])},{k:'smoke',label:'Smoke break',opts:SMOKE},{k:'vibe',label:'Vibe',opts:Object.entries(VIBES).map(([k,v])=>[k,v.n,v.s])}];
const facePos=id=>{const n=+id-1;return`${n%8/7*100}% ${Math.floor(n/8)/5*100}%`};
const faceStrip=(ids,on,k)=>`<div class="faces" role="group">${ids.map(id=>`<button class="fc" data-k="${k}" data-v="${id}" aria-label="Person ${+id}" aria-pressed="${on===id}"><i style="background-position:${facePos(id)}"></i></button>`).join('')}</div>`;
const chipRow=(r,v0)=>`<div class="chips">${r.opts.map(([v,l,s])=>`<button class="chip" data-k="${r.k}" data-v="${v}" aria-pressed="${v0===v}">${l}${s?`<small>${s}</small>`:''}</button>`).join('')}</div>`;
function renderSel(){const b=$('#selBody'),st=b.scrollTop,sx=[...b.querySelectorAll('.faces')].map(f=>f.dataset.s?f.scrollLeft:null);
 const date_=()=>ROWS.filter(r=>r.k!=='outfitColor'||cfg.fit!=='own').map(r=>`<div class="row"><p class="lbl">${r.label}${r.k==='fit'?'<em id="fitMsg" role="status"></em>':''}</p>${r.type==='name'?`<div class="namebox"><input id="nameIn" maxlength="14" autocomplete="off" aria-label="Your date's name"><button class="chip" id="bName">New name</button></div>`:
  r.type==='faces'?faceStrip(FACE_N[cfg.gender],cfg.id,'id'):r.type==='sw'?`<div class="chips">${r.opts.map((v,i)=>`<button class="sw" style="--c:${v}" data-k="${r.k}" data-v="${v}" aria-label="${r.label} ${i+1}" aria-pressed="${cfg[r.k]===v}"></button>`).join('')}</div>`:chipRow(r,cfg[r.k])}</div>`).join('');
 const you_=()=>`<div class="row"><p class="lbl">Your avatar<em id="fitMsg" role="status"></em></p>${YOUA.L?`<div class="youa"><button class="chip" data-k="mine" data-v="1" aria-pressed="${!!myLook.L}">Use my avatar</button><a class="chip" href="/vr?do=avatar">Change it</a></div>`:`<p class="youp">Make your own avatar and it walks in here with you.</p><a class="chip" href="/vr?do=avatar">Make my avatar</a>`}</div>
  <div class="row"><p class="lbl">${YOUA.L?'Or go':'For now, go'} as someone else</p>${faceStrip(FACE_N.m,myLook.L?'':myLook.id,'me')}${faceStrip(FACE_N.f,myLook.L?'':myLook.id,'me')}</div>`;
 b.innerHTML=`<div class="tabs" role="tablist"><button role="tab" data-t="date" aria-selected="${selTab==='date'}">Your date</button><button role="tab" data-t="you" aria-selected="${selTab==='you'}">You</button></div>`+(selTab==='you'?you_():date_());
 if($('#nameIn'))$('#nameIn').value=cfg.name;b.scrollTop=st;const F=[...b.querySelectorAll('.faces')];F.forEach((f,i)=>{if(sx[i]!=null&&F.length===sx.length)f.scrollLeft=sx[i];else{const o=f.querySelector('[aria-pressed=true]');if(o)f.scrollLeft=o.offsetLeft-f.offsetLeft-f.clientWidth/2+o.offsetWidth/2}if(f.clientWidth)f.dataset.s=1});selMsg()}
const selMsg=()=>{const m=$('#fitMsg'),b=!!(selTab==='you'?player:date)?.fkBusy;if(m)m.textContent=b?'Getting dressed':'';document.querySelectorAll('#selBody .fc').forEach(x=>x.classList.toggle('busy',b&&x.getAttribute('aria-pressed')==='true'))};
const saveSel=()=>{try{localStorage.setItem('mtl:date',JSON.stringify({c:cfg,me:myLook.L?'':myLook.id}))}catch(e){}};
function pressSel(k,v){document.querySelectorAll(`#selBody [data-k="${k}"]`).forEach(x=>x.setAttribute('aria-pressed',x.dataset.v===v))}
// what someone wears when it isn't their own: a look for the avatar maker's bodies
const FITW={dress:(w,c,d)=>w?{top:6,topF:25,topC:c,shoes:7,shoeC:d,hoops:1}:{top:7,topF:25,topC:c,bottom:4,bottomC:'1c1c1f',shoes:3,shoeC:'121114',chain:1},tee:(w,c)=>({top:w?22:0,topC:c,bottom:w?0:1,botF:1,bottomC:'3d5f94',shoes:0,shoeC:'f1ede4'}),
 western:(w,c)=>({top:13,topF:22,topC:c,top2C:'f1ede4',accC:'f1ede4',bottom:w?0:8,botF:1,bottomC:'27466e',shoes:4,shoeC:w?'f1ede4':'6a4a30',hat:4,hatC:'121114',waist:2}),
 festival:(w,c)=>w?{top:8,topF:9,topC:c,bottom:10,botF:1,bottomC:'8fa7c4',shoes:5,shoeC:'f1ede4',legs:2,accC:c,arms:1,gem:1,chain:5}:{top:23,topC:c,bottom:9,botF:1,bottomC:'5f7fa8',shoes:8,shoeC:'f1ede4',hat:5,hatC:c,arms:1,specs:3}};
let fitN=0;async function dressDate(){const n=++fitN;if(cfg.fit==='own'){cfg.L='';rebuildDate();return selMsg()}
 try{date.fkBusy=true;selMsg();if(!await FK.ready)return;const Y=await import(A_+'vr-you.js');if(n!==fitN)return;const L=Y.dec(FK.by[cfg.id].look),plain=Object.fromEntries(Y.WEAR.map(k=>[k,Y.BASE[k]])),c=cfg.outfitColor.slice(1),dk=['111114','c9ccd3','f2f2f2'].includes(c)?'121114':c;
  cfg.L=Y.enc({...L,...plain,...(L.specs===1||L.specs===2?{specs:L.specs}:{}),...FITW[cfg.fit](cfg.gender==='f',c,dk)});rebuildDate()}catch(e){console.warn('outfit',e);cfg.fit='own';cfg.L='';rebuildDate();renderSel()}selMsg()}
// your own avatar, if you've made one on this phone
const YOUA={L:'',g:'m',ready:null};
YOUA.ready=(async()=>{await 0;if(!await FK.ready)return;const Y=await import(A_+'vr-you.js');if(!Y.YOU.look)return;const F=(await import(A_+'vr-faces.js')).FACES,f=F[Y.YOU.look.who-1];YOUA.g=f&&f.g==='w'?'f':'m';YOUA.L=Y.enc(Y.YOU.look)})().catch(e=>console.warn('you',e));
function setMe(o){myLook={...myLook,...o};if(player){rebuildPlayer();player.g.visible=mode!=='select'||selTab==='you'}saveSel();selMsg()}
// the camera in the picker looks at whoever's tab is open
function selShow(){if(mode!=='select')return;const y=selTab==='you';if(player&&date){place(y?player:date,[0,22.6],0);player.state=date.state='idle';player.g.visible=y;date.g.visible=!y}$('#select').setAttribute('aria-label',y?'You':'Pick your date')}
{const sv=(()=>{try{return JSON.parse(localStorage.getItem('mtl:date')||'null')}catch(e){return null}})(),c=sv&&sv.c;
 if(c&&typeof c==='object'){const ok=(k,l)=>{if(l.includes(c[k]))cfg[k]=c[k]};ok('gender',['m','f']);if(FACE_N[cfg.gender].includes(c.id))cfg.id=c.id;else cfg.id=cfg.gender==='f'?'13':'24';ok('drink',DRINKS.map(d=>d.id));ok('smoke',SMOKE.map(d=>d[0]));ok('vibe',Object.keys(VIBES));ok('fit',FITS.map(f=>f[0]));ok('outfitColor',OUTC);if(typeof c.name==='string'&&c.name.trim())cfg.name=c.name.trim().slice(0,14)}
 if(sv&&/^\d\d$/.test(sv.me||'')){myLook.id=sv.me;myLook.gender=FACE_N.f.includes(sv.me)?'f':'m';YOUA.other=true}}
$('#selBody').addEventListener('click',e=>{initAudio();const bt=e.target.closest('button');if(!bt)return;
 if(bt.dataset.t){if(selTab===bt.dataset.t)return;selTab=bt.dataset.t;sfx('click');$('#selBody').scrollTop=0;renderSel();selShow();return}
 if(bt.id==='bName'){cfg.name=pick(NAMES[cfg.gender].filter(n=>n!==cfg.name));$('#nameIn').value=cfg.name;sfx('click');saveSel();return}
 const k=bt.dataset.k,v=bt.dataset.v;if(!k)return;
 if(k==='mine'){sfx('click');YOUA.other=false;setMe({L:YOUA.L,gender:YOUA.g});renderSel();return}
 if(k==='me'){if(!myLook.L&&myLook.id===v)return;sfx('click');YOUA.other=true;setMe({L:'',id:v,gender:FACE_N.f.includes(v)?'f':'m'});document.querySelectorAll('#selBody .fc,#selBody [data-k=mine]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.k==='me'&&x.dataset.v===v));return}
 if(cfg[k]===v)return;cfg[k]=v;sfx('click');
 if(k==='gender'){Object.assign(cfg,DEF[v]);cfg.id=v==='f'?'13':'24';if(NAMES.m.includes(cfg.name)||NAMES.f.includes(cfg.name))cfg.name=pick(NAMES[v]);renderSel()}else if(k==='fit')renderSel();else pressSel(k,v);
 if(['gender','id','fit','outfitColor'].includes(k))dressDate();saveSel()});
$('#selBody').addEventListener('input',e=>{if(e.target.id==='nameIn'){cfg.name=e.target.value.trim().slice(0,14)||NAMES[cfg.gender][0];saveSel()}});
$('#bShuffle').onclick=()=>{initAudio();sfx('click');if(selTab==='you'){const g=pick(['m','f']);YOUA.other=true;setMe({L:'',gender:g,id:pick(FACE_N[g])});renderSel();return}
 cfg.gender=pick(['m','f']);cfg.id=pick(FACE_N[cfg.gender]);cfg.fit='own';cfg.outfitColor=pick(OUTC);cfg.drink=pick(DRINKS).id;cfg.smoke=pick(SMOKE)[0];cfg.name=pick(NAMES[cfg.gender]);renderSel();dressDate();saveSel()};
$('#bSelect').onclick=()=>startNight(false);$('#bSolo').onclick=()=>{initAudio();sfx('click');fade(1,.35).then(()=>soft(soloIntro()))};$('#bSelectVR').onclick=()=>startNight(true);
async function startNight(vr){selTab='date';initAudio();sfx('click');soloStart=false;if(vr)await enterVR();await fade(1,.35);soft(intro())}

/* ===== 13. Camera ===== */
let camYaw=.3,camPitch=.22,camDist=3.8,lastDrag=0,snapCam=true,selDist=6,mcs=null;const camP=[0,2,5],camL=[0,1,0];const cine={shot:null,t:0};
function resizeView(){const W=innerWidth,H=innerHeight;renderer.setSize(W,H,false);camera.aspect=W/H;camera.fov=W/H<.8?66:56;
 if(mode==='select'){const r=$('#select').getBoundingClientRect();if(W>=900){camera.setViewOffset(W,H,r.width/2,0,W,H);selDist=4.8}else{const side=W>H&&H<520,top=side?6:Math.max(0,$('#selTitle').getBoundingClientRect().height-34),vis=Math.max(.2,(H-r.height-top)/H);camera.setViewOffset(W,H,side?-W*.2:0,(r.height-top)/2,W,H);selDist=clamp(1.96/(2*Math.tan(camera.fov*Math.PI/360)*vis),3.5,11)}}
 else camera.clearViewOffset();camera.updateProjectionMatrix()}
function shot(s){cine.shot=s;cine.t=0;if(vrOn)vrShot(s)}
function shotPose(s,t){const k=clamp(t/s.dur,0,1),e=s.ease===false?k:ease(k);const p=s.pos?s.pos():s.to?L3(s.from,s.to,e):s.from;const l=s.lookF?s.lookF():s.lookTo?L3(s.look,s.lookTo,e):s.look;return[p,l]}
const prefYaw=()=>({bar:-1.2,rest:1.7,floor:.3,patio:2.1,vip:.35})[where]??camYaw;
function movieShot(){const P=player.pos,D=withDate()?date.pos:P,mx=(P.x+D.x)/2,mz=(P.z+D.z)/2,o=[];
 if(where==='bar')o.push({from:[10.4,1.7,1.6],to:[10.4,1.7,2.3],look:[mx,1.45,mz]},{from:[8.1,1.45,1.6],to:[8.1,1.45,2],look:[9.2,1.3,2.95]});
 else if(where==='rest')o.push({from:[-6.5,2,.2],to:[-7,1.9,1],look:[-11.5,1.4,3.4]});
 else if(where==='patio')o.push({from:[-3.5,2.2,24.5],to:[-4.2,2,24],look:[-7,1.4,21]},{from:[-10.8,1.6,18.2],to:[-10.4,1.7,18.6],look:[-6.5,1.4,21]});
 else if(where==='vip')o.push({from:[7.4,2.6,-3.4],to:[7.6,2.4,-4],look:[10,1.5,-7.5]},{from:[3,3.5,-9],to:[3.5,3.3,-8.5],look:[10,1.4,-7.4]});
 else o.push({from:[mx+.3,1.5,mz-2.2],to:[mx-.3,1.6,mz-1.9],look:[mx,1.5,mz]},{from:[0,3,-12.2],to:[.6,3.2,-12],look:[mx,1.4,mz]},{from:[mx-2.6,.55,mz+1.2],to:[mx-2.2,.6,mz+.6],look:[0,3,-14]},{from:[-9.5,6.4,7.5],to:[-8.5,6,6],look:[0,1.5,-7]},{from:[mx+3.2,1.7,mz+2.4],to:[mx+2.4,1.8,mz+3],look:[mx,1.4,mz]},{from:[-3.1,1.9,-10.3],to:[-3.5,2.1,-9.9],look:[-4.3,2.3,-13.05]},{from:[5.6,1.35,-10.2],to:[5,1.45,-9.9],look:[0,3.6,-11.7]});
 const s=pick(o);s.dur=rnd(4.5,6.5);s.end=gt+s.dur;s.t=0;return s}
function updCam(dt){if(vrOn)return;let p,l,sm=false;
 if(mode==='select'){p=[0,1,22.6+selDist];l=[0,.98,22.6]}
 else if((mode==='cine'||mode==='end')&&cine.shot){cine.t+=dt;[p,l]=shotPose(cine.shot,cine.t)}
 else if(movieCam&&inGame()){if(!mcs||gt>mcs.end)mcs=movieShot();mcs.t+=dt;[p,l]=shotPose(mcs,mcs.t)}
 else{sm=true;const tx=player.pos.x,tz=player.pos.z,ty=1.45+player.rootY;if(performance.now()-lastDrag>2600)camYaw=lerpA(camYaw,prefYaw(),1-Math.exp(-dt*1.2));
  const cp=Math.cos(camPitch);let x=tx+Math.sin(camYaw)*camDist*cp,z=tz+Math.cos(camYaw)*camDist*cp;const y=ty+Math.sin(camPitch)*camDist;
  if(tz<16.2){x=clamp(x,-11.5,11.5);z=clamp(z,-15.3,15.6)}else{x=clamp(x,-14,14);z=clamp(z,16.8,32)}p=[x,y,z];l=[tx,ty-.1,tz]}
 if(sm&&!snapCam){const k=1-Math.exp(-dt*7);for(let i=0;i<3;i++){camP[i]=lerp(camP[i],p[i],k);camL[i]=lerp(camL[i],l[i],k)}}else{for(let i=0;i<3;i++){camP[i]=p[i];camL[i]=l[i]}snapCam=false}
 const sh=SHOW.shake>0&&!reduce&&mode!=='select'?SHOW.shake*.06:0;
 camera.position.set(camP[0]+rnd(-sh,sh),camP[1]+rnd(-sh,sh),camP[2]+rnd(-sh,sh));camera.lookAt(camL[0],camL[1],camL[2])}

/* ===== 14. Bartender: every drink is made step by step ===== */
const pendingGlasses=new Set();
function reach(h,i,p,dur,o={}){h.ov.hand[i]={p,space:o.space||'w',pole:o.pole||null,rate:o.rate||14};if('tilt' in o)h.ov.tilt[i]=o.tilt;return sleep(dur)}
function freeHand(h,i){h.ov.hand[i]=null;h.ov.tilt[i]=null}
async function tween(dur,fn,id){const t0=gt;for(;;){const k=clamp((gt-t0)/dur,0,1);fn(k);if(k>=1)return;await sleep(0);guard(id)}}
async function walkTo(h,p,yaw,id,speed=2){await walk(h,[p],'idle',speed);guard(id);h.yawT=yaw;await sleep(.18);guard(id)}
const shelfSlot=z=>clamp(Math.round((z+.6)/.48),0,15);
function showShelf(i,on){mtx.compose(new T.Vector3(11.72,1.53,-.6+i*.48),new T.Quaternion(),on?one:zero);shelf.setMatrixAt(i,mtx);shelf.instanceMatrix.needsUpdate=true;const l=shelfLab[i];if(l){shelfLab.m.setMatrixAt(l[0],on?l[1]:mtx);shelfLab.m.instanceMatrix.needsUpdate=true}}
async function fetchBottle(color,id){
 const b=barT,z=BAR.zw+.35,slot=shelfSlot(z),bz=-.6+slot*.48;
 await walkTo(b,[BAR.shelfX,z],Math.PI/2,id);                 // turn to the back bar
 await reach(b,0,[11.7,1.6,bz],.36);guard(id);
 showShelf(slot,false);b.shelfSlot=slot;
 const bt=makeBottle(hex(color));hold(b,0,bt);
 await reach(b,0,[11.25,1.5,bz],.18);guard(id);freeHand(b,0);
 await walkTo(b,[BAR.x,BAR.zw],-Math.PI/2,id);                 // back to the counter
 return bt;
}
async function stashBottle(id){
 const b=barT,a=b.arms[0];await reach(b,0,[BAR.x-.22,.92,BAR.zw+.3],.3);guard(id);
 if(a.prop&&a.prop.kind==='bottle')removeProp(a.prop);freeHand(b,0);
 if(b.shelfSlot!=null){showShelf(b.shelfSlot,true);b.shelfSlot=null}
}
async function newGlass(drinkId,i,slot,id){
 const b=barT;await reach(b,i,[BAR.x-.24,.92,slot[1]],.3);guard(id);      // glass rack under the counter
 const gl=makeGlass(drinkId,0);hold(b,i,gl);pendingGlasses.add(gl);
 await reach(b,i,[slot[0],BAR.top+gl.gy+.015,slot[1]],.32);guard(id);
 setOn(gl,[slot[0],BAR.top,slot[1]],rnd(0,TAU));freeHand(b,i);return gl;
}
// Tip the held source over dest and pour. Left hand tips one way, right hand the other.
async function pourInto(h,i,src,dest,dur,ang,id,color){
 const D=Q.axis(0,0,1,i===0?ang:-ang),top=()=>V.add(dest.topWorld(),[0,.06,0]);
 await reach(h,i,()=>pointFor(h,i,D,src,src.top,top()),.32,{tilt:D});guard(id);
 sfx('pour');
 await tween(dur,k=>{if(dest.setFill)dest.setFill(Math.max(dest.fill,k));streamTo(propPoint(h,i,src,src.top),V.add(dest.topWorld(),[0,-.03,0]),color)},id);
 stream.visible=false;
 await reach(h,i,()=>V.add(pointFor(h,i,[0,0,0,1],src,src.top,top()),[0,.06,0]),.2,{tilt:null});guard(id);
}
async function takeShaker(id){const b=barT;await reach(b,1,V.add(SHAKER_HOME,[0,.08,0]),.3);guard(id);hold(b,1,shaker);await reach(b,1,[BAR.x-.3,1.32,BAR.zw-.05],.28);guard(id)}
async function returnShaker(id){const b=barT;await reach(b,1,V.add(SHAKER_HOME,[0,.08,0]),.32);guard(id);setOn(shaker,SHAKER_HOME);freeHand(b,1)}
async function shakeIt(id){const b=barT,z=BAR.zw-.08;sfx('shake');
 await tween(1.45,k=>{const s=Math.sin(gt*30)*.065,lift=Math.sin(k*Math.PI)*.12;
  b.ov.hand[1]={p:[BAR.x-.26,1.42+lift+s,z],space:'w',rate:40};b.ov.hand[0]={p:[BAR.x-.26,1.58+lift+s,z+.03],space:'w',rate:40}},id);
 freeHand(b,0)}
async function addGarnish(gl,id){const b=barT;await reach(b,0,[9.0,1.21,3.78],.26);guard(id);await reach(b,0,()=>V.add(gl.topWorld(),[0,.04,0]),.28);guard(id);gl.addGarnish();sfx('tap');freeHand(b,0)}
async function slideTo(gl,to,id){const b=barT,from=gl.wp.slice();
 await reach(b,1,()=>V.add(gl.wp,[.06,gl.gy,0]),.24);guard(id);sfx('slide');
 await tween(.42,k=>{const e=ease(k);gl.wp[0]=lerp(from[0],to[0],e);gl.wp[2]=lerp(from[2],to[1],e);gl.g.position.set(gl.wp[0],gl.wp[1],gl.wp[2]);if(k>.55&&b.ov.hand[1])freeHand(b,1)},id);
 freeHand(b,1)}
async function pickUp(h,gl,id){
 if(h.held){const old=h.held;setOn(old,[BAR.cx-.04,BAR.top,h.pos.z+.3]);sleep(5).then(()=>removeProp(old))}
 await reach(h,1,()=>V.add(gl.posWorld(),[0,gl.gy,0]),.38,{rate:16});guard(id);
 hold(h,1,gl);pendingGlasses.delete(gl);freeHand(h,1);h.pose.tilt[1]=0;h.nextSip=gt+rnd(4,7)}
async function tapPour(drinkId,slot,id){
 const b=barT;await walkTo(b,[BAR.x,BAR.tapZ+.12],-Math.PI/2,id);
 await reach(b,1,[BAR.x-.24,.92,BAR.tapZ+.1],.3);guard(id);
 const gl=makeGlass(drinkId,0);hold(b,1,gl);pendingGlasses.add(gl);
 const D=Q.axis(0,0,1,-.35);                                       // pint tilted under the spout
 await reach(b,1,()=>pointFor(b,1,D,gl,[0,gl.topY,0],V.add(TAP.spout,[0,-.05,0])),.34,{tilt:D});guard(id);
 await reach(b,0,TAP.handleTop,.28);guard(id);sfx('pour');
 await tween(1.25,k=>{TAP.handle.rotation.z=-.8*smooth(Math.min(1,k*4));gl.setFill(k);if(k>.6)b.ov.tilt[1]=Q.axis(0,0,1,-.35*(1-(k-.6)/.4));streamTo(TAP.spout,V.add(gl.topWorld(),[0,-.03,0]),gl.d.c)},id);
 stream.visible=false;TAP.handle.rotation.z=0;freeHand(b,0);freeHand(b,1);
 await walkTo(b,[BAR.x,BAR.zw],-Math.PI/2,id);
 await reach(b,1,[slot[0],BAR.top+gl.gy+.015,slot[1]],.3);guard(id);setOn(gl,[slot[0],BAR.top,slot[1]]);freeHand(b,1);return gl}
async function bartend(orders,id,hooks={}){
 const b=barT,step=n=>hooks[n]&&hooks[n]();b.working=true;towel.g.visible=false;b.lookAt=null;
 try{
  const groups=[];for(const o of orders){let g=groups.find(x=>x.d.id===o.drink);if(!g)groups.push(g={d:drinkOf(o.drink),list:[]});g.list.push(o)}
  for(const grp of groups){
   const d=grp.d,n=grp.list.length,slots=grp.list.map((o,k)=>[BAR.gx,n===1?BAR.zw-.15:BAR.zw-.22+.44*k]),glasses=[];
   await walkTo(b,[BAR.x,BAR.zw],-Math.PI/2,id);
   if(d.method==='tap'){step('pour');for(const s of slots)glasses.push(await tapPour(d.id,s,id))}
   else{
    const bottle=await fetchBottle(d.src,id);
    if(d.method==='pour'){
     for(const s of slots)glasses.push(await newGlass(d.id,1,s,id));
     step('pour');for(const gl of glasses)await pourInto(b,0,bottle,gl,.85,2.2,id,d.c);
     await stashBottle(id);
    }else{
     await takeShaker(id);step('pour');
     await pourInto(b,0,bottle,{topWorld:()=>propPoint(b,1,shaker,shaker.top)},.7,2.2,id,d.c);
     await stashBottle(id);
     await reach(b,0,()=>V.add(propPoint(b,1,shaker,shaker.top),[0,.04,0]),.22);guard(id);sfx('tap');
     step('shake');await shakeIt(id);
     for(const s of slots)glasses.push(await newGlass(d.id,0,s,id));
     for(const gl of glasses)await pourInto(b,1,shaker,gl,.75,2.1,id,d.c);
     await returnShaker(id);
    }
   }
   if(d.garnish==='lime'||d.garnish==='salt')for(const gl of glasses)await addGarnish(gl,id);
   step('slide');
   for(let k=0;k<n;k++)await slideTo(glasses[k],[BAR.cx,grp.list[k].who.pos.z],id);
   say(b,n>1?'There you go, you two.':'Here you go.',2.2);
   await Promise.all(grp.list.map((o,k)=>pickUp(o.who,glasses[k],id)));
  }
 }finally{
  stream.visible=false;freeHand(b,0);freeHand(b,1);
  for(const a of b.arms)if(a.prop&&a.prop!==towel&&a.prop!==shaker)removeProp(a.prop);
  if(shaker.holder)setOn(shaker,SHAKER_HOME);
  for(const gl of pendingGlasses)if(!gl.holder||gl.holder.h===b)removeProp(gl);pendingGlasses.clear();
  if(b.shelfSlot!=null){showShelf(b.shelfSlot,true);b.shelfSlot=null}
  TAP.handle.rotation.z=0;b.arms[0].prop=towel;towel.g.visible=true;b.working=false;
  walk(b,[[BAR.x,BAR.zw]],'bartend',1.6).then(()=>{b.yawT=-Math.PI/2});
 }
}
async function cheers(a,b,id){if(!a.held||!b.held)return;faceTo(a,b.pos.x,b.pos.z);faceTo(b,a.pos.x,a.pos.z);await sleep(.3);guard(id);
 const mid=V.lerp(shoulderWorld(a,1),shoulderWorld(b,1),.5);mid[1]-=.08;
 const pa=V.lerp(mid,[a.pos.x,mid[1],a.pos.z],.12),pb=V.lerp(mid,[b.pos.x,mid[1],b.pos.z],.12);
 reach(a,1,()=>pointFor(a,1,[0,0,0,1],a.held,[0,a.held.topY*.75,0],pa),0);await reach(b,1,()=>pointFor(b,1,[0,0,0,1],b.held,[0,b.held.topY*.75,0],pb),.42);guard(id);
 sfx('clink');await sleep(.35);freeHand(a,1);freeHand(b,1)}

/* ===== 15. The night ===== */
function resetNight(){Object.assign(N,{thirst:90,bladder:85,fun:75});mood=82;press=1;showT=0;busy=false;dancing=false;dateAway=false;D.on=false;flags={};
 Object.assign(stats,{drinks:0,tab:0,rest:0,dances:0,hits:0,best:0,bottles:0,smokes:0,tossed:0,throws:0,crowdHits:0,games:0,flow:0,moodAcc:0,moodT:0,lasted:0,low:'thirst'});
 for(const h of[player,date]){if(h.held)removeProp(h.held);stopSmoke(h);h.look=null;h.tap=false;freeHand(h,0);freeHand(h,1)}
 date.g.visible=true;setFace(date,'happy');confettiOff();heart.visible=false;sparkler.visible=false;sparkFollow=null;server.g.visible=false;stream.visible=false;
 for(const d of doors.r)d.target=0;menuRes=null;$('#menu').hidden=true;$('#dance').hidden=true;$('#chat').hidden=true;$('#offerBox').hidden=true;
 for(const c of crowd){c.state=c.base;c.look=null;c.yawT=c.yaw0}place(bouncer,bouncer.post,0);bouncer.state='cross';
 endGame(true);for(const a of[SHOW.co2,SHOW.pyro,SHOW.spark])for(const d of a)d.until=0;SHOW.force=null;SHOW.manual=false;
 $('#restSub').textContent='Walk '+pron().o}
async function intro(){const id=++run.id;mode='cine';resetNight();setUI();skipFn=skipIntro;
 place(player,[.5,28],Math.PI);place(date,[-.5,28],Math.PI);player.g.visible=!vrOn;player.state=date.state='idle';where='outside';
 seq.jump=16;audioTo('outside');
 shot({dur:6.4,from:[4.4,1.1,32.5],to:[1.9,1.65,24.4],look:[0,3.1,16],lookTo:[0,2.1,17]});
 await fade(0,.7);guard(id);
 caption('Tonight at Manifest Live','',`Date night with ${cfg.name}`);
 walk(player,[[.45,17.5]]);walk(date,[[-.45,17.5]]);
 await sleep(3.6);guard(id);bouncer.nod=1.2;
 await sleep(1.3);guard(id);walk(player,[[.4,15.3],[.4,13.6]]);walk(date,[[-.4,15.3],[-.4,13.6]]);
 await sleep(1.2);guard(id);await fade(1,.3);guard(id);
 audioTo('inside');where='moving';place(player,[.45,13.3],Math.PI);place(date,[-.45,13.5],Math.PI);
 shot({dur:6.2,from:[-.8,2.3,15.5],to:[3.4,1.95,7.8],look:[2.4,1.4,6],lookTo:[8.2,1.35,3]});
 walk(player,[[4.7,7.1],SPOT.bar.p]);walk(date,[[4,7.8],SPOT.bar.d]);caption('First stop: the bar.');
 await fade(0,.3);guard(id);await sleep(5.6);guard(id);
 faceTo(player,9.6,SPOT.bar.p[1]);faceTo(date,9.6,SPOT.bar.d[1]);where='bar';
 shot({dur:16,from:[6.15,1.72,.55],to:[6.5,1.7,1.3],look:[9.5,1.35,3.2],lookTo:[9.3,1.3,3],ease:false});
 caption(`Two ${drinkOf(cfg.drink).name}s. Your tab.`);
 const z=BAR.zw;
 await bartend([{drink:cfg.drink,who:date},{drink:cfg.drink,who:player}],id,{
  pour:()=>shot({dur:6,from:[8.02,1.5,z-1.05],to:[8.12,1.45,z-.85],look:[8.95,1.27,z],lookTo:[8.95,1.24,z]}),
  shake:()=>shot({dur:3,from:[7.75,1.62,z-.6],to:[7.82,1.6,z-.5],look:[9.15,1.55,z],lookTo:[9.15,1.5,z]}),
  slide:()=>shot({dur:6,from:[6.3,1.68,z],to:[6.55,1.64,z],look:[8.6,1.28,z],lookTo:[8.4,1.3,z]})});
 guard(id);stats.drinks=1;stats.tab=drinkOf(cfg.drink).price*2;
 await cheers(player,date,id);say(date,'Cheers!',2);
 await sleep(.8);guard(id);
 const until=clamp(jumpToDrop(),5.2,9.5),sp=clamp(13/(until-.6),2.1,3.4);caption('Then the show.');where='moving';
 shot({dur:until,from:[5.6,3.3,4.8],to:[3,1.85,-1.2],look:[3.2,1.3,1.2],lookTo:[.8,2.7,-13]});
 walk(player,[HUB,SPOT.floor.p],'watch',sp);walk(date,[HUBD,SPOT.floor.d],'watch',sp);
 await sleep(until);guard(id);where='floor';faceTo(player,...SPOT.floor.f);faceTo(date,...SPOT.floor.f);
 date.state='cheer';player.state='cheer';
 caption(`Keep ${cfg.name} happy.`,'',`Drinks, restroom runs, dancing. Let ${pron().o} down and ${pron().s}'s gone.`);
 shot({dur:6,from:[1.4,1.55,-3.1],to:[1.6,5.4,.9],look:[.6,2.4,-14],lookTo:[.4,3.6,-14]});
 await sleep(1.8);guard(id);date.state='dance';player.state='dance';
 await sleep(4);guard(id);await fade(1,.35);guard(id);startPlay();await fade(0,.45)}
async function soloIntro(){const id=++run.id;soloStart=true;mode='cine';resetNight();date.g.visible=false;setUI();skipFn=()=>{run.id++;startSolo();fade(0,.3)};
 place(player,[0,28],Math.PI);player.g.visible=!vrOn;player.state='idle';where='outside';seq.jump=16;audioTo('outside');
 shot({dur:6.4,from:[4.4,1.1,32.5],to:[1.9,1.65,24.4],look:[0,3.1,16],lookTo:[0,2.1,17]});
 await fade(0,.7);guard(id);caption('Tonight at Manifest Live','','Flying solo');walk(player,[[.3,17.5]]);
 await sleep(3.6);guard(id);bouncer.nod=1.2;await sleep(1.3);guard(id);walk(player,[[.4,15.3],[.4,13.6]]);
 await sleep(1.2);guard(id);await fade(1,.3);guard(id);
 audioTo('inside');where='moving';place(player,[.45,13.3],Math.PI);
 const until=clamp(jumpToDrop(),5.2,9.5);
 shot({dur:until,from:[-.8,2.3,15.5],to:[3,1.85,-1.2],look:[2.4,1.4,6],lookTo:[.8,2.7,-13]});
 walk(player,[HUB,SPOT.floor.p],'watch',clamp(19.5/(until-.5),2,3.6));caption('The bar, the patio, the tables and the games are all yours.');
 await fade(0,.3);guard(id);await sleep(until);guard(id);where='floor';faceTo(player,...SPOT.floor.f);player.state='cheer';
 caption('Drop.','','CO2, pyro, confetti. Welcome in.');shot({dur:6,from:[1.4,1.55,-3.1],to:[1.6,5.4,.9],look:[.6,2.4,-14],lookTo:[.4,3.6,-14]});
 await sleep(4.4);guard(id);await fade(1,.3);guard(id);startSolo();await fade(0,.4)}
function startSolo(){run.id++;mode='solo';cine.shot=null;date.g.visible=false;heart.visible=false;place(player,SPOT.floor.p,Math.PI);player.state='watch';where='floor';busy=false;
 setUI();audioTo('inside');camYaw=.3;camPitch=.22;camDist=coarse?4.2:3.8;snapCam=true;if(vrOn)placeRig();pushPresence()}
function skipIntro(){run.id++;if(!player.held)giveGlass(player,cfg.drink);if(!date.held)giveGlass(date,cfg.drink);stats.drinks=1;stats.tab=drinkOf(cfg.drink).price*2;startPlay();fade(0,.3)}
function startPlay(){run.id++;mode='play';cine.shot=null;place(player,SPOT.floor.p,Math.PI);place(date,SPOT.floor.d,Math.PI);player.state=date.state='watch';where='floor';busy=false;showT=0;nextChat=gt+7;
 for(const h of[player,date]){freeHand(h,0);freeHand(h,1)}
 setUI();audioTo('inside');camYaw=.3;camPitch=.22;camDist=coarse?4.2:3.8;snapCam=true;if(vrOn)placeRig();pushPresence()}
function route(from,to,off){const a=(ENTRY[from]||[]).slice().reverse(),b=ENTRY[to]||[];return[...a,off?HUBD:HUB,...b].map(p=>off&&p!==HUBD?[p[0]+.6,p[1]+.25]:p)}
async function moveBoth(dest){if(where===dest)return;const from=where,S=SPOT[dest],wd=withDate();where='moving';closeChat();pushPresence();
 if(vrOn){await fade(1,.25);place(player,S.p);if(wd)place(date,S.d)}
 else await Promise.all([walk(player,[...route(from,dest,false),S.p]),wd?walk(date,[...route(from,dest,true),S.d]):null]);
 where=dest;faceTo(player,...S.f);if(wd)faceTo(date,...S.f);const st=dest==='floor'?'watch':'idle';player.state=st;if(wd)date.state=st;pushPresence();
 if(vrOn){placeRig();await fade(0,.25)}}
function act(a){if(busy||!inGame())return;if(mode==='play'&&showT>=SHOW_LEN)return;initAudio();sfx('click');
 if(a==='patio'&&where==='patio'){openChat();return}
 soft({drink:doDrink,rest:doRest,dance:doDance,watch:doWatch,patio:doPatio,vip:doVip,cup:doCup,games:doGames}[a]())}
async function doDrink(){const id=run.id,wd=withDate();busy=true;hud();await moveBoth('bar');guard(id);
 faceTo(player,9.6,player.pos.z);if(wd)faceTo(date,9.6,date.pos.z);
 const orders=[];
 if(wd){say(date,pick(["What are we drinking?","Bar time!","Ooh, the bar."]),2.4);const d=await openMenu(`What's ${cfg.name} having?`,drinkItems(false));guard(id);orders.push({drink:d,who:date})}
 const mine=await openMenu(wd?'And for you?':"What are you having?",drinkItems(wd));guard(id);if(mine!=='none')orders.push({drink:mine,who:player});
 say(barT,pick(['Coming right up.','You got it.','Give me one sec.']),2);
 await bartend(orders,id);guard(id);
 stats.drinks++;for(const o of orders)stats.tab+=drinkOf(o.drink).price;
 const dOrder=orders.find(o=>o.who===date);
 if(dOrder){const got=drinkOf(dOrder.drink),fav=drinkOf(cfg.drink);let line;
  if(got.id===fav.id){N.thirst+=72;mood+=6;line=`A ${got.name}! You remembered.`}
  else if(!fav.alc&&got.alc){N.thirst+=30;mood-=4;line=`I don't drink, remember? ...Thanks, though.`}
  else{N.thirst+=got.alc?42:48;line=`A ${got.name}? I wanted a ${fav.name}... but thanks.`}
  N.thirst=Math.min(100,N.thirst);mood=clamp(mood,0,100);press+=got.alc?1:.6;
  if(player.held&&orders.length>1)await cheers(player,date,id);
  say(date,line,3.4);nextChat=gt+6}
 faceTo(player,9.6,player.pos.z);busy=false;hud()}
async function doRest(){if(!withDate())return;const id=run.id;busy=true;hud();await moveBoth('rest');guard(id);
 const door=doors.r[cfg.gender==='f'?0:1],dz=door.cz;say(date,pick(['Be right back.','Hold my spot.',"Don't go anywhere."]),2.2);
 await walk(date,[[-11.35,dz]],'idle',1.8);guard(id);door.target=door.open;sfx('door');await sleep(.45);guard(id);
 await walk(date,[[-11.9,dz]],'idle',1.2);guard(id);date.g.visible=false;dateAway=true;door.target=0;
 toast('Waiting outside the restroom…',5800);await sleep(4.6);guard(id);sfx('flush');await sleep(1.2);guard(id);
 door.target=door.open;sfx('door');date.g.visible=true;await sleep(.3);guard(id);
 await walk(date,[SPOT.rest.d],'idle',1.6);guard(id);door.target=0;dateAway=false;N.bladder=100;press=0;stats.rest++;
 faceTo(date,player.pos.x,player.pos.z);say(date,pick(LINES.rest()));busy=false;hud()}
async function doWatch(){if(where==='floor'){toast(withDate()?`Watching the show with ${cfg.name}.`:'Watching the show.');return}const id=run.id;busy=true;hud();await moveBoth('floor');guard(id);busy=false;hud()}
async function doDance(){const id=run.id;busy=true;hud();await moveBoth('floor');guard(id);startDance()}
async function doPatio(){const id=run.id;busy=true;hud();await moveBoth('patio');guard(id);busy=false;hud();if(withDate())say(date,pick(['Fresh air!','Ooh, the patio.','I like it out here.']),2.4);openChat()}
async function doVip(){const id=run.id,wd=withDate();busy=true;hud();await moveBoth('vip');guard(id);
 if(isOwner)toast('Welcome back, boss. Your section is ready.');
 const b=await openMenu(wd?`Bottle service for you and ${cfg.name}`:'Bottle service',BOTTLES.map(x=>({...x,sub:(x.alc?'':'Zero-proof · ')+(isOwner?'On the house':'$'+x.price)})));guard(id);
 const B=bottleOf(b);stats.bottles++;if(!isOwner)stats.tab+=B.price;
 await serveBottle(b,id);guard(id);
 if(wd){const favNA=!drinkOf(cfg.drink).alc,fav=FAVB[cfg.drink]===b;let line;
  if(favNA&&B.alc){line="I don't really drink, but this is cute.";N.thirst+=25;N.fun+=15;mood+=3}
  else{N.thirst+=55;N.fun+=fav?40:30;mood+=fav?14:9;line=fav?`A whole bottle of ${B.name}? Okay, big spender.`:'Bottle service? I love this.'}
  N.thirst=Math.min(100,N.thirst);N.fun=Math.min(100,N.fun);mood=Math.min(100,mood);press+=B.alc?1:.6;
  date.state='cheer';say(date,line,3.4);await sleep(2.2);guard(id);date.state='idle';await cheers(player,date,id);nextChat=gt+8}
