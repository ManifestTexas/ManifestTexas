// The judges' panel in the board room (/judge/SLUG?k=…): after the mixes the judges talk it over live, like a video call, and when
// the host puts the panel on air, fans see and hear them on the show page, on the VR big screen and in the Judges' Chamber.
//   - Join: this phone's front camera and mic go to Cloudflare Stream (WebRTC); the other judges play back with under a second of delay.
//   - Light on data: a small talking-head stream (480x360, 15 fps, about 300 kbps, voice-grade sound) that WebRTC turns down by itself
//     on a weak signal. Sound only (on by itself when the signal looks weak): your camera off and the other judges as sound.
//   - Mute, camera off, leave. The page checks in every 5 seconds (jbeat), which also says who else is in and whether you're on air.
// The server side is the live site's api/panel.js (jview, jcam, jbeat); the player for fans is stage.js (kind 'panel').
import { api, esc, toast, net } from './common.js';
import { ic } from './icons.js';
import { publishWhip, mountWhep } from './whep.js';

const BEAT = 5000, VIDEO = { kbps: 300, audioKbps: 32 };
const P = { box: null, slug: '', key: '', off: () => 0, view: null, joined: false, joining: false, stream: null, pub: null, mic: true, cam: true, lite: false,
  tiles: new Map(), beat: null, wake: null, bad: 0, retry: null, drawn: '' };

export function initPanel(box, { slug, key, offset }) {
  P.box = box; P.slug = slug; P.key = key; P.off = offset || (() => 0);
  box.addEventListener('click', onClick);
  box.addEventListener('change', e => { if (e.target && e.target.name === 'lite') { P.lite = !!e.target.checked; if (P.joined) applyLite() } });
  document.addEventListener('click', unmuteAll);   // a tap anywhere lets the other judges' sound play
  window.addEventListener('pagehide', () => { if (P.joined) beacon(false) });
  setInterval(paintAir, 1000); refresh(); setInterval(refresh, 15000);
}

// the panel's view: from jview (every 15 s), jcam (joining) and jbeat (every 5 s while you're in)
export function updatePanel(view) {
  if (!view || !P.box) return;
  P.view = view; paint(); syncTiles();
}

/* ---------- drawing ---------- */
function airText(v) {
  if (!v || !P.joined) return '';
  if (v.air === 'on') return v.seat >= 0 ? `<span class='pdot on'></span><b>On air</b> · fans see and hear you` : `<span class='pdot'></span>The screens fit four judges, so fans can't see or hear you right now. The panel still can.`;
  if (v.air === 'soon') { const s = Math.max(0, Math.ceil((v.at - (Date.now() + P.off())) / 1000)); return `<span class='pdot soon'></span><b>On air in ${s}</b>` }
  return `<span class='pdot'></span>Not on air yet · only the judges can hear you`;
}
function paintAir() { const el = P.box && P.box.querySelector('[data-p=air]'); if (!el) return; const h = airText(P.view); if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h } }
function paint() {
  const v = P.view; if (!v) return;
  const others = v.others || [], inNow = others.filter(o => o.live);
  if (!v.ready) { set(`<h3>${ic('mic')}The judges' panel</h3><p class='fine'>The judges' cameras aren't set up yet. Ask the host.</p>`); return }
  if (!P.liteSet) { P.liteSet = true; P.lite = net.lite }   // a weak signal starts you on sound only; the box is yours after that
  if (!P.joined) {
    const lite = P.lite;
    set(`<h3>${ic('mic')}The judges' panel</h3>
      <p class='sub'>After the mixes, talk it over live with the other judges, like a video call. When the host puts the panel on air, fans see and hear you on the show and in the VR Judges' Chamber.</p>
      <button type='button' class='btn primary pjoin' data-x='join'${P.joining ? ' disabled' : ''}>${P.joining ? 'Joining…' : 'Join the panel'}</button>
      <label class='check plite'><input type='checkbox' name='lite'${lite ? ' checked' : ''}><span>Sound only: your camera off and the other judges as sound. For a weak signal.</span></label>
      <p class='fine pwho'>${inNow.length ? `In the panel now: ${inNow.map(o => esc(o.n)).join(', ')}` : 'Nobody is in the panel yet.'}</p>`);
    return;
  }
  // in the booth: the tiles stay put (a camera can't be redrawn), only the bits around them change
  if (!P.box.querySelector('.pgrid')) {
    set(`<h3>${ic('mic')}The judges' panel</h3><p class='pair' data-p='air' role='status'></p>
      <div class='pgrid' data-p='grid'><div class='ptile me' data-id='me'><video muted playsinline autoplay></video><span class='pname'>You</span><span class='poff'>Camera off</span></div></div>
      <div class='pctl'>
        <button type='button' class='btn sm' data-x='mic' aria-pressed='false'></button>
        <button type='button' class='btn sm' data-x='cam' aria-pressed='false'></button>
        <label class='check plite'><input type='checkbox' name='lite'${P.lite ? ' checked' : ''}><span>Sound only</span></label>
        <button type='button' class='btn sm ghost' data-x='leave'>Leave the panel</button>
      </div>`);
    const me = P.box.querySelector('.ptile.me video'); if (me && P.stream) { me.srcObject = P.stream; me.play().catch(() => { }) }
  }
  const mic = P.box.querySelector('[data-x=mic]'), cam = P.box.querySelector('[data-x=cam]');
  if (mic) { mic.innerHTML = P.mic ? ic('mic') + 'Mute' : ic('mute') + 'Unmute'; mic.setAttribute('aria-pressed', String(!P.mic)) }
  if (cam) { cam.innerHTML = P.cam && !P.lite ? ic('camera') + 'Camera off' : ic('camera') + 'Camera on'; cam.setAttribute('aria-pressed', String(!P.cam || P.lite)); cam.disabled = P.lite }
  const meT = P.box.querySelector('.ptile.me'); if (meT) meT.classList.toggle('dark', !P.cam || P.lite);
  paintAir();
}
function set(html) { if (P.drawn === html) return; P.drawn = html; P.box.innerHTML = html }

/* ---------- the other judges ---------- */
function syncTiles() {
  if (!P.joined) return;
  const grid = P.box.querySelector('.pgrid'); if (!grid) return;
  const want = new Map((P.view.others || []).filter(o => o.live && o.url).map(o => [o.id, o]));
  for (const [id, t] of P.tiles) if (!want.has(id) || want.get(id).url !== t.url) { drop(t); P.tiles.delete(id) }
  for (const [id, o] of want) if (!P.tiles.has(id)) P.tiles.set(id, tile(grid, o));
}
function tile(grid, o) {
  const el = document.createElement('div'); el.className = 'ptile'; el.dataset.id = o.id;
  el.innerHTML = `<div class='pwait'>Connecting…</div><span class='pname'>${esc(o.n)}</span>`;
  grid.appendChild(el);
  const t = { id: o.id, url: o.url, n: o.n, el, tear: null, dead: false, tries: 0, audioOnly: P.lite };
  connect(t);
  return t;
}
async function connect(t) {
  if (t.dead) return;
  try {
    const tear = await mountWhep(t.el, { kind: 'whep', url: t.url }, { title: t.n, audioOnly: t.audioOnly });
    if (t.dead) { tear(); return }
    t.tear = tear; t.tries = 0;
    const v = t.el.querySelector('video');
    if (v) { v.muted = false; v.play().catch(() => { v.muted = true; v.play().catch(() => { }); toast('Tap the page to hear the other judges') }) }
    const w = t.el.querySelector('.pwait'); if (w) w.innerHTML = t.audioOnly ? ic('sound') + 'Sound only' : 'Connecting…';
    if (v && !t.audioOnly) v.addEventListener('playing', () => { const x = t.el.querySelector('.pwait'); if (x) x.remove() }, { once: true });
  } catch {
    // not live this second (they just joined, or stepped out): try again, slower each time
    const w = t.el.querySelector('.pwait'); if (w) w.textContent = 'Stepped out';
    t.tries++; setTimeout(() => connect(t), Math.min(15000, 2500 * t.tries));
  }
}
function drop(t) { t.dead = true; try { if (t.tear) t.tear() } catch { } t.el.remove() }
function unmuteAll() { for (const t of P.tiles.values()) { const v = t.el.querySelector('video'); if (v && v.muted) { v.muted = false; v.play().catch(() => { }) } } }

/* ---------- joining, the check-ins, leaving ---------- */
const call = body => api('/api/panel', { slug: P.slug, k: P.key, ...body });
// before you join: who's in and whether the panel is on air, every 15 seconds (5 while you're in, from the check-ins)
async function refresh() { if (P.joined || P.joining) return; try { const r = await call({ a: 'jview' }); updatePanel(r.panel) } catch { } }
async function join() {
  if (P.joining || P.joined) return;
  P.lite = !!(P.box.querySelector('[name=lite]') || {}).checked;
  P.joining = true; paint();
  try {
    P.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 360 }, frameRate: { ideal: 15, max: 20 } }
    });
  } catch (e) {
    P.joining = false; paint();
    return toast(e && e.name === 'NotAllowedError' ? 'Allow the camera and microphone for this page, then tap Join again.' : 'Your camera or microphone could not start. Close other apps using it and try again.', true);
  }
  try {
    const r = await call({ a: 'jcam' });
    await publish(r.whip);
    P.joined = true; P.joining = false; P.mic = true; P.cam = true;
    applyLite(true);
    P.beat = setInterval(beat, BEAT);
    try { P.wake = await navigator.wakeLock.request('screen') } catch { }
    updatePanel(r.panel); unmuteAll();
    toast(P.lite ? 'You\u2019re in the panel, sound only' : 'You\u2019re in the panel');
  } catch (e) {
    stopAll(); P.joining = false; paint();
    toast(e.message || 'Could not join the panel. Try again.', true);
  }
}
async function publish(whip) {
  if (P.pub) { try { P.pub.stop() } catch { } P.pub = null }
  P.pub = await publishWhip(whip, P.stream, { ...VIDEO, voice: true });
  const pc = P.pub.pc; let downAt = 0;
  pc.addEventListener('connectionstatechange', () => {
    const s = pc.connectionState;
    if (s === 'connected') { downAt = 0; P.bad = 0 }
    if ((s === 'failed' || s === 'disconnected') && !downAt) { downAt = Date.now(); setTimeout(() => { if (P.joined && P.pub && P.pub.pc === pc && pc.connectionState !== 'connected') rejoin() }, s === 'failed' ? 500 : 6000) }
  });
}
// the signal dropped: send again on a fresh connection (the same camera link, fetched fresh)
async function rejoin() {
  if (!P.joined || P.retry) return;
  P.bad++; toast('Your signal dropped. Reconnecting…');
  P.retry = setTimeout(async () => {
    P.retry = null;
    try { const r = await call({ a: 'jcam' }); await publish(r.whip); applyLite(true); toast('Back in the panel') }
    catch { if (P.joined) rejoin() }
  }, Math.min(10000, 1500 * P.bad));
}
async function beat() {
  if (!P.joined) return;
  try { const r = await call({ a: 'jbeat', on: true }); updatePanel(r.panel) } catch { }
}
function beacon(on) {
  try { navigator.sendBeacon('/api/panel', new Blob([JSON.stringify({ a: 'jbeat', slug: P.slug, k: P.key, on })], { type: 'application/json' })) } catch { }
}
function stopAll() {
  if (P.beat) { clearInterval(P.beat); P.beat = null }
  if (P.retry) { clearTimeout(P.retry); P.retry = null }
  if (P.pub) { try { P.pub.stop() } catch { } P.pub = null }
  if (P.stream) { for (const t of P.stream.getTracks()) t.stop(); P.stream = null }
  for (const t of P.tiles.values()) drop(t); P.tiles.clear();
  if (P.wake) { try { P.wake.release() } catch { } P.wake = null }
}
async function leave() {
  P.joined = false; stopAll(); P.drawn = ''; paint();
  try { const r = await call({ a: 'jbeat', on: false }); updatePanel(r.panel) } catch { }
  toast('You left the panel');
}
// sound only: your camera stops sending (a dark frame costs next to nothing) and the other judges come in as sound
function applyLite(silent) {
  const vt = P.stream && P.stream.getVideoTracks()[0]; if (vt) vt.enabled = P.cam && !P.lite;
  for (const t of [...P.tiles.values()]) if (t.audioOnly !== P.lite) { const o = { id: t.id, url: t.url, n: t.n }; drop(t); P.tiles.delete(t.id); const grid = P.box.querySelector('.pgrid'); if (grid) P.tiles.set(o.id, tile(grid, o)) }
  paint(); if (!silent) toast(P.lite ? 'Sound only: saving your data' : 'Video back on');
}

function onClick(ev) {
  const b = ev.target.closest('button'); unmuteAll(); if (!b) return;
  const x = b.dataset.x;
  if (x === 'join') return join();
  if (x === 'leave') return leave();
  if (x === 'mic') { P.mic = !P.mic; const at = P.stream && P.stream.getAudioTracks()[0]; if (at) at.enabled = P.mic; paint(); return }
  if (x === 'cam') { P.cam = !P.cam; applyLite(true); return }
}
