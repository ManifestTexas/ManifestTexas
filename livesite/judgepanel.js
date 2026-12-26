// The judges' panel on the judge's page (/judge/SLUG?k=…): after the mixes the judges talk it over live, like a video call, and when the host puts
// the panel on air, fans see and hear them on the show page, on the VR big screen and in the Judges' Chamber.
//   - Join turns on this phone's mic and front camera, and only this judge sees it: a look at yourself and a bar that moves when the mic hears you.
//     Go in connects. The panel may be on air already, so it says so first.
//   - Their picture goes to Cloudflare Stream (WebRTC); the other judges play back with under a second of delay (whep.js).
//   - Light on data: a small talking-head stream (480x360, 15 fps, about 300 kbps, voice-grade sound) that turns itself down on a weak signal. Sound
//     only (on by itself when the signal looks weak): no camera is asked for, and the other judges come in as sound.
//   - Camera off really turns it off (the light goes out): a dark picture goes out instead, and the others and the fans see a name card.
//   - It looks after itself: a dropped signal, a locked phone, a call that took the microphone. A second phone with the same link takes the seat,
//     and this one says so. The page checks in every 5 seconds (jbeat), which also says who else is in and whether the panel is on air.
// The server side is the live site's api/panel.js (jview, jcam, jbeat); the player for fans is stage.js (kind 'panel').
import { api, esc, toast, net } from './common.js';
import { ic } from './icons.js';
import { awake } from './awake.js';
import { publishWhip, mountWhep, loud } from './whep.js';

const BEAT = 5000, SEND = { kbps: 300, audioKbps: 32, voice: true }, MIC = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
const CAM = { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 360 }, frameRate: { ideal: 15, max: 20 } }, IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// at: '' (not in), 'ask' (waiting for the phone's permission), 'ready' (seeing themselves), 'go' (connecting), 'in'
const P = { box: null, slug: '', key: '', off: () => 0, view: null, at: '', sid: Math.random().toString(36).slice(2, 12), mt: null, vt: null, pub: null, mic: true, cam: true, lite: false, down: false, why: '', bad: 0, retry: null, beat: null, tiles: new Map() };
const inIt = () => P.at === 'in', camOn = () => P.cam && !P.lite && !!P.vt, me = () => ({ sid: P.sid, cam: camOn(), mic: P.mic });
const mic = on => { if (P.open !== on) { P.open = on; dispatchEvent(new CustomEvent('mtl:mic', { detail: on })) } };   // an iPhone changes its whole sound over when a mic opens or closes: a mix that's playing cuts out and slams back in, so judge.js rests it
const WAS = () => 'mtl:panel:' + P.slug, was = v => { try { if (v === undefined) return sessionStorage.getItem(WAS()); v ? sessionStorage.setItem(WAS(), '1') : sessionStorage.removeItem(WAS()) } catch { } };

export function initPanel(box, { slug, key, offset, demo }) {   // demo: the rehearsal answers instead of the server, and nothing leaves this phone
  P.demo = demo || null; P.box = box; P.slug = slug; P.key = key; P.off = offset || (() => 0); P.lite = net.lite;
  box.addEventListener('click', onClick);
  document.addEventListener('click', unmute);   // a tap anywhere lets the other judges' sound play
  addEventListener('pagehide', () => { if (inIt()) bye() }); addEventListener('pageshow', e => { if (e.persisted && inIt()) { beat(); heal() } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (inIt()) { beat(); heal() } else refresh() });
  addEventListener('online', () => { if (inIt() && P.down) { clearTimeout(P.retry); P.retry = null; P.bad = 0; rejoin() } });
  setInterval(tick, 250); refresh(); setInterval(refresh, 15000);
}
const call = body => P.demo ? P.demo(body) : api('/api/panel', { slug: P.slug, k: P.key, ...body });
// not in yet: who is, and whether the panel is on air, every 15 seconds (every 5 once you're in, from the check-ins)
async function refresh() { if (P.at && P.at !== 'ready') return; try { see(await call({ a: 'jview' })) } catch { } }
function see(r) {
  if (!r || !r.panel) return; if (r.taken && inIt()) return out('You’ve joined from another phone, so this one stepped out.');
  const was = P.view && P.view.air; P.view = r.panel; if (was !== undefined && was !== r.panel.air) dispatchEvent(new CustomEvent('mtl:air')); paint(); syncTiles(); if (r.panel.fresh) renew();
}

/* ---------- drawing ---------- */
const dot = c => `<span class='pdot${c ? ' ' + c : ''}'></span>`;
function airText() {
  const v = P.view || {}, on = v.air === 'on'; if (P.demo && inIt()) return on ? `${dot('on')}<span><b>You’re on air.</b> A pretend turn: nobody is watching. When this is red on the night, fans see and hear you.</span>` : v.air === 'soon' ? `${dot('soon')}<span><b>On air in ${Math.max(0, Math.ceil((v.at - Date.now()) / 1000))}</b></span>` : `${dot()}<span>You’re in, with two made-up judges. The host puts everyone on air when the sets are done.</span>`;
  if (P.at === 'ready' || P.at === 'go') return on ? `${dot('on')}<span><b>The panel is on air.</b> Fans see and hear you as soon as you go in.</span>` : `${dot()}<span>Only you can see this. Check your light and your sound, then go in.</span>`;
  if (P.down) return `${dot('soon')}<span><b>Your signal dropped.</b> Stay here, it comes back by itself.</span>`;
  if (on && v.out) return `${dot()}<span>The host has taken you off the screens for now. The other judges still hear you.</span>`;
  if (on) return v.seat < 0 ? `${dot()}<span>The screens fit four judges, so fans can’t see or hear you right now. The panel still can.</span>` : `${dot('on')}<span><b>You’re on air${P.mic ? '' : ', on mute'}.</b> ${P.mic ? camOn() ? 'Fans see and hear you.' : 'Fans hear you and see your name.' : 'Unmute before you talk.'}</span>`;
  if (v.air === 'soon') return `${dot('soon')}<span><b>On air in ${Math.max(0, Math.ceil((v.at - (Date.now() + P.off())) / 1000))}</b></span>`;
  return `${dot()}<span>Not on air. Only the other judges can hear you.</span>`;
}
const q = s => P.box.querySelector(s), names = L => L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1];
let drawn = '';
function paint() {
  const v = P.view; if (!v || !P.box) return;
  if (!v.ready) return set(`<h3>The judges’ panel</h3><p class='sub'>The cameras for the judges aren’t set up yet. The host can turn them on.</p>`);
  if (!P.at || P.at === 'ask') {
    const now = (v.others || []).filter(o => o.live).map(o => esc(o.n)), on = v.air === 'on', busy = P.at === 'ask' ? ' disabled' : '';
    return set(`<h3>The judges’ panel</h3>
      <p class='sub'>${on ? '<b>It’s on air right now.</b> ' : ''}After the sets, talk it over with the other judges, like a video call. When the host puts the panel on air, fans see and hear you on the show and in the Judges’ Chamber in VR.</p>
      ${P.why ? `<p class='perr' role='alert'>${esc(P.why)}</p>` : ''}
      <div class='pgo'><button type='button' class='btn' data-x='join'${busy}>${P.at === 'ask' ? 'Allow it when your phone asks' : was() ? 'Join the panel again' : 'Join the panel'}</button><button type='button' class='btn ghost' data-x='sound'${busy}>Sound only</button></div>
      <p class='fine pwho'>${P.demo ? 'In the rehearsal your camera and mic stay on this phone.' : `${now.length ? `In the panel now: ${names(now)}.` : 'Nobody is in the panel yet.'} Headphones keep the sound clean.`}</p>`);
  }
  // the tiles stay put (a camera can't be redrawn), only the bits around them change
  if (!q('.pgrid')) {
    set(`<h3>The judges’ panel</h3><div class='jpair' data-p='air' role='status'></div>
      <div class='pgrid'><div class='ptile jme' data-id='me'><video muted playsinline autoplay></video><div class='pwait'></div><span class='pname'></span></div></div>
      <div class='pmeter' data-p='meter'><span>Your mic</span><i><em></em></i></div>
      <div class='pctl'><button type='button' data-x='mic'></button><button type='button' data-x='cam'></button><button type='button' data-x='lite'></button><button type='button' data-x='leave'>${ic('close')}<span>Leave</span></button></div>
      <div class='pgo' data-p='go'><button type='button' class='btn primary' data-x='go'>Go in</button><button type='button' class='btn ghost' data-x='no'>Not now</button></div>`);
    mine();
  }
  const ready = P.at !== 'in', btn = (x, icon, text, on) => { const b = q(`[data-x=${x}]`), h = ic(icon) + `<span>${text}</span>`; if (b.dataset.h !== h) { b.dataset.h = h; b.innerHTML = h } b.setAttribute('aria-pressed', String(on)) };
  P.box.dataset.at = P.at; q('[data-p=go]').hidden = q('[data-p=meter]').hidden = !ready; q('[data-x=leave]').hidden = ready;
  const g = q('[data-x=go]'); g.disabled = P.at === 'go'; g.textContent = P.at === 'go' ? 'Connecting…' : v.air === 'on' ? 'Go in, on air' : 'Go in';
  btn('mic', P.mic ? 'mic' : 'mute', P.mic ? 'Mute' : 'Unmute', !P.mic); btn('cam', 'camera', camOn() ? 'Camera off' : 'Camera on', !camOn()); btn('lite', P.lite ? 'camera' : 'sound', P.lite ? 'Turn video on' : 'Sound only', P.lite); q('[data-x=cam]').hidden = P.lite;   // on sound only, one button brings the picture back, not two
  q('.pgrid').classList.toggle('air', inIt() && v.air === 'on' && v.seat >= 0 && !P.down);
  const my = q('.jme'); cover(my, camOn() ? '' : `<b>${esc(v.n || 'You')}</b><small>Your camera is off${P.mic ? '' : ', and you’re on mute'}</small>`); q('.jme .pname').innerHTML = (P.mic ? '' : ic('mute')) + 'You';
  tick();
}
function set(html) { if (drawn === html) return; drawn = html; P.box.innerHTML = html; if (P.box.dataset) P.box.dataset.at = P.at }
const cover = (el, html) => { const w = el.querySelector('.pwait'); if (w.dataset.h !== html) { w.dataset.h = html; w.innerHTML = html; w.hidden = !html } };
// (a new picture gets a new <video>: an iPhone drew the second one shrunken inside the box of the first)
const mine = () => { const o = q('.jme video'); if (!o) return; const v = o.cloneNode(false); v.muted = true; if (P.vt) v.srcObject = new MediaStream([P.vt]); o.srcObject = null; o.replaceWith(v); if (P.vt) v.play().catch(() => { }) };
// four times a second: the line on top, the mic bar, a light on whoever is talking, and what each tile shows
const hot = new Map(), lit = (el, id, n) => { if (n > .02) hot.set(id, Date.now()); el.classList.toggle('talk', Date.now() - (hot.get(id) || 0) < 700) };
function tick() {
  if (!P.at || !P.box) return; const a = q('[data-p=air]'); if (!a) return; const h = airText(); if (a.dataset.h !== h) { a.dataset.h = h; a.innerHTML = h }
  if (P.an) { P.an.getByteTimeDomainData(P.buf); let m = 0; for (const x of P.buf) m = Math.max(m, Math.abs(x - 128) / 128); if (!P.mic) m = 0; P.lvl = Math.max(m, (P.lvl || 0) * .7); const e = q('[data-p=meter] em'); if (e) e.style.width = Math.min(100, Math.round(P.lvl * 220)) + '%'; if (inIt()) lit(q('.jme'), 'me', P.lvl / 3) }
  const sv = q('.jme video'); if (sv && sv.videoWidth > 2) q('.jme').classList.toggle('tall', sv.videoHeight > sv.videoWidth);   // a phone held upright: the whole picture, not a slice of it
  for (const t of P.tiles.values()) {
    const o = (P.view.others || []).find(x => x.id === t.id) || {}, v = t.el.querySelector('video'), big = v && v.videoWidth > 2 && v.readyState > 1, dark = big && v.videoWidth === v.videoHeight, who = `<b>${esc(t.n)}</b>`, mute = o.mic === false ? ', on mute' : '';
    cover(t.el, t.gone ? `${who}<small>Their signal dropped</small>` : !t.tear ? `${who}<small>${t.tries > 1 ? 'Stepped out for a moment' : 'Connecting…'}</small>` : P.demo ? `${who}<small>Made up</small>` : t.quiet ? `${who}<small>Sound only${mute}</small>` : dark || (o.cam === false && !big) ? `${who}<small>Camera off${mute}</small>` : big ? '' : `${who}<small>Connecting…</small>`);
    const n = t.el.querySelector('.pname'), nh = (o.mic === false ? ic('mute') : '') + esc(t.n); if (n.dataset.h !== nh) { n.dataset.h = nh; n.innerHTML = nh } if (t.pc) lit(t.el, t.id, o.mic === false ? 0 : loud(t.pc));
  }
}

/* ---------- the other judges ---------- */
function syncTiles() {
  const grid = inIt() && q('.pgrid'); if (!grid) return;
  const want = new Map((P.view.others || []).filter(o => o.live && o.url).map(o => [o.id, o]));
  for (const [id, t] of P.tiles) if (!want.has(id) || want.get(id).url !== t.url) drop(t);
  for (const [id, o] of want) if (!P.tiles.has(id)) P.tiles.set(id, tile(grid, o));
  grid.dataset.n = Math.min(4, P.tiles.size + 1); tick();
}
function tile(grid, o) {
  const el = document.createElement('div'); el.className = 'ptile'; el.dataset.id = o.id; el.innerHTML = `<div class='pwait'></div><span class='pname'>${esc(o.n)}</span>`; grid.append(el);
  const t = { id: o.id, url: o.url, n: o.n, el, tear: null, dead: false, gone: false, tries: 0, quiet: P.lite, pc: null }; connect(t); return t;
}
async function connect(t) {
  if (t.dead) return;
  try {
    if (t.url.startsWith('demo:')) { t.tear = () => { }; return tick() }
    const tear = await mountWhep(t.el, { kind: 'whep', url: t.url }, { title: t.n, audioOnly: t.quiet, onPc: pc => { t.pc = pc }, onState: on => { t.gone = !on; tick() } });
    if (t.dead) return tear(); t.tear = tear; t.tries = 0; const v = t.el.querySelector('video'); if (!v) return;
    v.muted = false; v.play().catch(() => { v.muted = true; v.play().catch(() => { }); toast('Tap the page to hear the other judges') });
  } catch { t.tries++; setTimeout(() => connect(t), Math.min(15000, 2500 * t.tries)) }   // not live this second (they just joined, or stepped out): again, slower each time
  tick();
}
function drop(t) { t.dead = true; try { if (t.tear) t.tear() } catch { } t.el.remove(); P.tiles.delete(t.id) }
function unmute() { for (const t of P.tiles.values()) { const v = t.el.querySelector('video'); if (v && v.muted) { v.muted = false; v.play().catch(() => { }) } } }

/* ---------- this phone's mic and camera ---------- */
const media = o => { const d = navigator.mediaDevices; if (!d || !d.getUserMedia) throw Object.assign(new Error(), { name: 'NoMedia' }); return d.getUserMedia(o) };
const stopT = t => { if (t) { t.onended = null; t.stop() } };
function setMic(t) { stopT(P.mt); P.mt = t; t.enabled = P.mic; t.onended = heal; meter() }
function setCam(t) { stopT(P.vt); P.vt = t; if (t) t.onended = heal; mine() }
function meter() { try { if (!P.ac || !P.mt) return; P.ac.resume(); P.an = P.ac.createAnalyser(); P.an.fftSize = 256; P.buf = new Uint8Array(256); P.ac.createMediaStreamSource(new MediaStream([P.mt])).connect(P.an) } catch { P.an = null } }
// what goes out when the camera is off: a small dark square, once a second (a camera's picture is never square, so the others know at once)
function blank() {
  if (P.dark && P.dark.readyState === 'live') return P.dark; const c = document.createElement('canvas'); c.width = c.height = 144; const x = c.getContext('2d'), d = () => { x.fillStyle = '#0c0a08'; x.fillRect(0, 0, 144, 144) };
  d(); clearInterval(P.dt); P.dt = setInterval(d, 1000); return P.dark = c.captureStream(2).getVideoTracks()[0];
}
const says = e => {
  const n = e && e.name; if (n === 'NoMedia') return 'This browser can’t use the microphone. Copy your link and open it in Safari or Chrome.';
  if (n === 'NotAllowedError') return `Your phone is blocking the microphone for this page. ${IOS ? 'Tap the button beside the address, then the settings for this website, and allow the camera and the microphone.' : 'Tap the icon beside the address, then Permissions, and allow the camera and the microphone.'} Then tap Join again.`;
  return n === 'NotFoundError' ? 'No microphone was found. Plug one in, or join from your phone.' : 'The microphone didn’t start. Close any other app that’s using it, then tap Join again.';
};
async function join(quiet) {
  if (P.at) return; P.at = 'ask'; P.why = ''; P.lite = !!quiet || net.lite; P.mic = true; P.cam = !P.lite; mic(true);
  try { const C = window.AudioContext || window.webkitAudioContext; if (!P.ac) P.ac = new C(); P.ac.resume() } catch { }   // made in the tap, or the phone won't let it run
  paint();
  try {
    let s; const video = !P.lite;
    try { s = await media({ audio: MIC, ...(video ? { video: CAM } : {}) }) }
    catch (e) { if (!video || e.name === 'NoMedia') throw e; s = await media({ audio: MIC }); P.cam = false; toast('Your camera didn’t start, so it’s sound only for now') }   // no camera, or it's in use, or not allowed: the mic still counts
    if (P.at !== 'ask') { s.getTracks().forEach(t => t.stop()); return }
    P.at = 'ready'; setMic(s.getAudioTracks()[0]); paint(); setCam(s.getVideoTracks()[0] || null); paint(); P.box.scrollIntoView({ block: 'start', behavior: 'smooth' });
  } catch (e) { P.at = ''; P.why = says(e); stopAll(); paint() }
}

/* ---------- going in, the check-ins, leaving ---------- */
async function go() {
  if (P.at !== 'ready') return; P.at = 'go'; paint();
  try {
    const r = await call({ a: 'jcam', ...me() }); await publish(r.whip); if (P.at !== 'go') return stopPub();
    P.at = 'in'; P.down = false; P.bad = 0; was(true); clearInterval(P.beat); P.beat = setInterval(beat, BEAT); awake(true); see(r); unmute();
  } catch (e) { if (P.at !== 'go') return; stopPub(); P.at = 'ready'; paint(); toast(e.message || 'You couldn’t get in. Try again.', true) }
}
const stopPub = () => { if (P.pub) { const p = P.pub; P.pub = null; try { p.stop() } catch { } } };
async function publish(whip) {
  stopPub(); if (P.demo) return; const pub = P.pub = await publishWhip(whip, new MediaStream([P.mt, camOn() ? P.vt : blank()]), SEND), pc = pub.pc;
  pc.addEventListener('connectionstatechange', () => {
    const s = pc.connectionState, still = () => inIt() && P.pub === pub && pc.connectionState !== 'connected';
    if (s === 'connected') { P.bad = 0; if (P.down) { P.down = false; tick() } } else if (s === 'failed' || s === 'disconnected') setTimeout(() => { if (still()) rejoin() }, s === 'failed' ? 300 : 3500);
  });
}
// Off the air again. Every phone in the crowd had this camera's link while it was on, so it gets a new one, and the talk is private again. The new picture is up
// before the old one goes, and the others follow to the new link by themselves
async function renew() {
  if (P.fresh || P.demo || !inIt() || P.down) return; P.fresh = true; const old = P.pub;
  try { const r = await call({ a: 'jcam', fresh: true, ...me() }); P.pub = null; await publish(r.whip); if (old) setTimeout(() => { try { old.stop() } catch { } }, 1200); see(r) } catch { if (!P.pub) P.pub = old }
  setTimeout(() => { P.fresh = false }, 8000);
}
// the signal dropped: send again on a fresh connection, slower each time it can't
function rejoin() {
  if (!inIt() || P.retry) return; P.down = true; P.bad++; paint();
  P.retry = setTimeout(async () => {
    P.retry = null; if (!inIt()) return;
    try { const r = await call({ a: 'jcam', again: true, ...me() }); if (r.taken) return see(r); await publish(r.whip); if (!inIt()) return stopPub(); P.down = false; see(r) } catch { rejoin() }
  }, Math.min(10000, 1500 * (P.bad - 1)));
}
async function beat() { if (!inIt()) return; try { see(await call({ a: 'jbeat', on: true, ...me() })) } catch { } }
const bye = () => { if (P.demo) return; try { navigator.sendBeacon('/api/panel', new Blob([JSON.stringify({ a: 'jbeat', slug: P.slug, k: P.key, on: false, hide: true, sid: P.sid })], { type: 'application/json' })) } catch { } };
// a phone call, another app or a lock can end the mic or the camera for good: ask for it again as soon as the page is back
async function heal() {
  if (!P.at || P.at === 'ask' || document.hidden || P.healing) return; P.healing = true;
  try {
    if (P.mt && P.mt.readyState === 'ended') { setMic((await media({ audio: MIC })).getAudioTracks()[0]); await swap('audio', P.mt) }
    if (P.cam && !P.lite && P.vt && P.vt.readyState === 'ended') { setCam((await media({ video: CAM })).getVideoTracks()[0]); await swap('video', P.vt) }
  } catch { P.why = ''; toast('Your phone took the microphone back. Leave the panel and join again.', true) } finally { P.healing = false; paint() }
}
async function swap(kind, track) { const s = P.pub && P.pub.pc.getSenders().find(x => x.track && x.track.kind === kind); if (s) await s.replaceTrack(track) }
function stopAll() {
  clearInterval(P.beat); clearInterval(P.dt); clearTimeout(P.retry); P.beat = P.retry = null; stopPub(); stopT(P.mt); stopT(P.vt); stopT(P.dark); P.mt = P.vt = P.dark = P.an = null; mic(false);
  for (const t of [...P.tiles.values()]) drop(t); if (P.ac) { try { P.ac.close() } catch { } P.ac = null } P.down = false; awake(false);
}
function out(why) { P.at = ''; P.why = why || ''; stopAll(); was(false); paint() }
async function leave() { out(''); try { see(await call({ a: 'jbeat', on: false, sid: P.sid })) } catch { } }
// camera on and off. Off stops the camera itself and sends the dark picture
async function camera(on) {
  P.cam = on; const want = on && !P.lite;
  if (want && !P.vt) { try { setCam((await media({ video: CAM })).getVideoTracks()[0]) } catch { P.cam = false; paint(); return toast('Your camera didn’t start. Allow it for this page, or close the app that’s using it.', true) } }
  if (!want && P.vt) setCam(null);
  paint(); try { await swap('video', camOn() ? P.vt : blank()) } catch { } beat();
}
async function sound(on) {   // sound only: your camera off, and the other judges come in as sound
  P.lite = on; for (const t of [...P.tiles.values()]) if (t.quiet !== on) drop(t);
  await camera(P.cam); syncTiles();
}
function onClick(ev) {
  const b = ev.target.closest('button'); unmute(); if (!b) return; const x = b.dataset.x;
  if (x === 'join') return join(); if (x === 'sound') return join(true); if (x === 'go') return go(); if (x === 'no') return out(''); if (x === 'leave') return leave();
  if (x === 'mic') { P.mic = !P.mic; if (P.mt) P.mt.enabled = P.mic; paint(); return beat() } if (x === 'cam') { if (!P.lite) return camera(!camOn()); P.cam = true; return sound(false) } if (x === 'lite') return sound(!P.lite);
}

