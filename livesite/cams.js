// Crowd cams on the watch page: when creators are filming the show from their phones, ticket holders see live tiles under the player.
// Tap one for a full screen view while the main stage sound keeps playing, shrink it to a mini window to watch both at once,
// swipe or tap Next to flip between cams. Also credits ticket sales to the creator whose fan link (?ref=CODE) brought the fan in.
// Plays both kinds of crowd cam: in-app cams (WebRTC, under a second behind) and cams from Moblin, Larix or OBS (Mux).
// After the show, the same strip holds crowd cam replays for VIP and Keep the show (keep.js sells it), in parts if a cam reconnected.
// Sits beside watch.js the way lineup.js does, so watch.js does not change.
import { $, $$, api, esc, toast, store, deviceId, every } from './common.js';
import { ic } from './icons.js';
import { mount } from './whep.js';

const slug = decodeURIComponent(location.pathname.split('/')[2] || new URLSearchParams(location.search).get('show') || '');
const PK = 'mtl:pass:' + slug, RK = 'mtl:ref:' + slug;
const app = $('#app');
const dev = deviceId();
const ticket = () => store.get(PK);
const hostTok = () => store.get('mtl:admin');
const isHost = () => !!hostTok() && !ticket();
const C = (a, body) => api('/api/creator', { a, slug, ...body }, isHost() ? { headers: { 'x-admin': hostTok() } } : {});

let cams = [], locked = 0, strip = null, sig = '', timer = null, stopped = false, replay = false, keepOffer = false, part = 0;
let view = null, openId = '', openPid = '', tear = null, camSound = false, mainWasMuted = null, wideTimer = null;
const srcKey = s => (s && (s.playbackId || s.url)) || '';
const dur = sec => { sec = Math.round(sec || 0); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60); return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${Math.max(1, m)} min` };
const badge = c => c.replay ? dur(c.dur) : ic('users') + (+c.watching || 0);

/* ---------- fan links: credit the creator who brought this fan in ---------- */
(function refFromUrl() {
  if (!slug) return;
  const qs = new URLSearchParams(location.search), ref = String(qs.get('ref') || '').toUpperCase();
  if (!/^[A-Z0-9]{4,10}$/.test(ref)) return;
  let seen = false;
  try { seen = sessionStorage.getItem('mtl:refc:' + ref) === '1'; sessionStorage.setItem('mtl:refc:' + ref, '1') } catch { }
  if (!seen) api('/api/creator', { a: 'click', slug, ref }).catch(() => { });
  if (!ticket()) store.set(RK, { ref, at: Date.now() });
  qs.delete('ref');
  history.replaceState(history.state, '', location.pathname + (qs.toString() ? '?' + qs : '') + location.hash);
})();
function creditSale() {
  const p = store.get(RK), t = ticket();
  if (!p || !t || !t.pass) return;
  store.del(RK);
  if (Date.now() - p.at > 7 * 864e5) return;
  api('/api/creator', { a: 'sale', slug, ref: p.ref, pass: t.pass }).catch(() => { });
}

/* ---------- the cam strip under the player ---------- */
const tileBg = (node, url) => { if (url) node.style.backgroundImage = 'url(' + JSON.stringify(url) + ')' };
function goVip() { const up = $('#upBtn'); if (up) up.click(); else { const t = $('[data-tab=vip]'); if (t) { t.click(); t.scrollIntoView({ block: 'center', behavior: 'smooth' }) } } }
function tileHtml(c) {
  return `<button type='button' class='cstile${c.id === openId ? ' on' : ''}' data-cam='${esc(c.id)}' aria-label='Watch ${esc(c.name)} · ${esc(c.angle)}'>
    <span class='csimg'></span><span class='cslive${c.replay ? ' rp' : ''}'>${c.replay ? 'Replay' : 'Live'}</span><span class='csn'>${badge(c)}</span>
    <span class='csmeta'><b>${esc(c.name)}</b><span>${esc(c.angle)}${c.sponsor ? ' · ' + esc(c.sponsor) : ''}</span></span></button>`;
}
function paintStrip() {
  const player = $('#player', app);
  if (!player || (!cams.length && !locked)) { if (strip && strip.isConnected) strip.remove(); sig = ''; return }
  if (!strip) { strip = document.createElement('div'); strip.id = 'camstrip'; strip.addEventListener('click', onStrip) }
  if (strip.previousElementSibling !== player) player.after(strip);
  const next = (replay ? 'R' : '') + (locked ? 'L' + locked : cams.map(c => c.id).join(','));
  if (next !== sig) {
    sig = next;
    strip.className = 'camstrip' + (locked ? ' locked' : '');
    strip.innerHTML = locked && replay
      ? `<div class='cshead'><b>${ic('live')}${locked} crowd cam ${locked === 1 ? 'angle' : 'angles'} recorded</b><span class='pill vip'>Keep the show</span></div>
         <p>Rewatch the night from the crowd, every creator's angle. Included with Keep the show and VIP.</p>${keepOffer ? `<button class='btn vip sm' type='button' data-gokeep>${ic('keep')}Keep the show to unlock</button>` : ''}`
      : locked
      ? `<div class='cshead'><b>${ic('live')}${locked} crowd ${locked === 1 ? 'cam is' : 'cams are'} live</b><span class='pill vip'>VIP</span></div>
         <p>VIP ticket holders can switch to cameras in the crowd and backstage.</p><button class='btn vip sm' type='button' data-govip>${ic('vip')}Go VIP to unlock</button>`
      : `<div class='cshead'><b>${ic('live')}${replay ? 'Crowd cam replays' : 'Crowd cams'}</b><span class='pill ${replay ? '' : 'live'}'>${cams.length} ${replay ? (cams.length === 1 ? 'angle' : 'angles') : 'live'}</span><span class='cshint'>Tap to switch</span></div><div class='csrow'>${cams.map(tileHtml).join('')}</div>`;
  }
  for (const c of cams) {
    const t = strip.querySelector(`[data-cam='${c.id}']`); if (!t) continue;
    t.classList.toggle('on', c.id === openId);
    const n = t.querySelector('.csn'), bd = badge(c); if (n && n.dataset.b !== bd) { n.dataset.b = bd; n.innerHTML = bd }
    tileBg(t.querySelector('.csimg'), c.src && c.src.tile);
  }
}
function onStrip(e) {
  if (e.target.closest('[data-govip]')) return goVip();
  if (e.target.closest('[data-gokeep]')) return document.dispatchEvent(new CustomEvent('mtl:keep'));
  const t = e.target.closest('[data-cam]'); if (!t) return;
  const c = cams.find(x => x.id === t.dataset.cam);
  if (c) openCam(c, 'full');
}

/* ---------- the cam view: full screen, or a mini window over the stage ---------- */
const mainPlayer = () => $('#player mux-player') || $('#player video');
const camPlayer = () => view && (view.querySelector('mux-player') || view.querySelector('video'));
function setCamSound(on) {
  camSound = on;
  const cp = camPlayer(); if (cp) cp.muted = !on;
  const mp = mainPlayer();
  if (mp) { if (on) { if (mainWasMuted === null) mainWasMuted = mp.muted; mp.muted = true } else if (mainWasMuted !== null) { mp.muted = mainWasMuted; mainWasMuted = null } }
  paintView();
}
function paintView() {
  if (!view) return;
  const c = cams.find(x => x.id === openId); if (!c) return;
  view.querySelector('.cvname').textContent = c.name;
  view.querySelector('.cvsub').textContent = [c.angle, c.sponsor ? 'presented by ' + c.sponsor : ''].filter(Boolean).join(' · ');
  const parts = (c.parts || []).length;
  view.querySelector('.cvn').innerHTML = c.replay ? dur(c.dur) + (parts > 1 ? ` · part ${part + 1} of ${parts}` : '') : ic('users') + (+c.watching || 0);
  const pill = view.querySelector('.cvpill'); pill.textContent = c.replay ? 'Replay' : 'Live'; pill.classList.toggle('live', !c.replay);
  const pb = view.querySelector('[data-part]'); pb.hidden = parts < 2; pb.textContent = part + 1 < parts ? `Part ${part + 2} ›` : 'Part 1 ‹';
  view.querySelector('[data-sound]').innerHTML = camSound ? ic('mic') + 'Cam mic on' : ic('sound') + 'Main stage sound';
  view.querySelector('[data-next]').hidden = cams.length < 2;
}
function buildView() {
  view = document.createElement('div');
  view.className = 'camview';
  view.setAttribute('role', 'dialog'); view.setAttribute('aria-label', 'Crowd cam');
  view.innerHTML = `<div class='cvtop'><button type='button' class='cvx' data-close aria-label='Back to the stage'>×</button>
      <div class='cvt'><div><b class='cvname'></b> <span class='pill live cvpill'>Live</span> <span class='cvn'></span></div><div class='cvsub'></div></div></div>
    <div class='cvplayer'></div>
    <button type='button' class='cvexpand' data-expand aria-label='Full screen'></button>
    <button type='button' class='cvminix' data-close aria-label='Close'>×</button>
    <div class='cvbar'><button type='button' class='btn sm' data-sound></button><button type='button' class='btn sm' data-mini>${ic('screen')}Mini</button><button type='button' class='btn sm' data-part hidden></button><button type='button' class='btn sm' data-next>Next cam ›</button></div>`;
  view.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) return closeCam();
    if (e.target.closest('[data-sound]')) return setCamSound(!camSound);
    if (e.target.closest('[data-mini]')) return setMode('mini');
    if (e.target.closest('[data-expand]')) return setMode('full');
    if (e.target.closest('[data-next]')) return nextCam(1);
    if (e.target.closest('[data-part]')) return nextPart();
  });
  let x0 = null;
  view.addEventListener('touchstart', e => { x0 = view.classList.contains('mini') ? null : e.touches[0].clientX }, { passive: true });
  view.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 70 && cams.length > 1) nextCam(dx < 0 ? 1 : -1) }, { passive: true });
  document.body.appendChild(view);
}
function setMode(m) {
  if (!view) return;
  view.classList.toggle('mini', m === 'mini');
  document.documentElement.classList.toggle('cvlock', m === 'full');
}
async function openCam(c, mode, keepPart) {
  if (!view) buildView();
  setMode(mode || (view.classList.contains('mini') ? 'mini' : 'full'));
  if (openId === c.id && tear && keepPart === undefined) { paintView(); return }
  if (tear) { try { tear() } catch { } tear = null }
  if (openId !== c.id) part = 0;
  if (keepPart !== undefined) part = keepPart;
  openId = c.id; openPid = srcKey(c.src);
  view.classList.remove('wide');
  paintView(); paintStrip();
  const box = view.querySelector('.cvplayer');
  try {
    const src = c.replay && c.parts && c.parts[part] ? c.parts[part] : c.src;
    tear = await mount(box, src, { title: c.name + ' · crowd cam' });
    const p = camPlayer(); if (p) p.muted = !camSound;
    if (p && c.replay) p.addEventListener('ended', () => { if (part + 1 < (c.parts || []).length) nextPart() });
    clearInterval(wideTimer);
    let n = 0;
    wideTimer = setInterval(() => { const q = camPlayer(); const w = q && q.videoWidth, h = q && q.videoHeight; if (w && h) { view.classList.toggle('wide', w > h); clearInterval(wideTimer) } else if (++n > 20) clearInterval(wideTimer) }, 700);
  } catch (e) { box.innerHTML = `<div class='waitcard'><div><h2>Stand by</h2><p>${esc(e.message)}</p></div></div>` }
  poll();
}
function nextPart() {
  const c = cams.find(x => x.id === openId); if (!c || !(c.parts && c.parts.length > 1)) return;
  openCam(c, null, (part + 1) % c.parts.length);
}
function nextCam(dir) {
  if (cams.length < 2) return;
  const i = cams.findIndex(c => c.id === openId);
  openCam(cams[(i + dir + cams.length) % cams.length]);
}
function closeCam() {
  clearInterval(wideTimer);
  if (camSound) setCamSound(false);
  if (tear) { try { tear() } catch { } tear = null }
  if (view) { view.remove(); view = null }
  document.documentElement.classList.remove('cvlock');
  openId = ''; openPid = '';
  paintStrip();
}

/* ---------- checking for cams ---------- */
async function poll() {
  if (stopped || document.hidden || !slug) return;
  if (!$('#player', app) || (!ticket() && !hostTok())) { if (strip && strip.isConnected) strip.remove(); return }
  try {
    const r = await C('cams', { pass: ticket() && ticket().pass, device: dev, watching: openId });
    cams = r.cams || []; locked = r.locked || 0; replay = !!r.replay; keepOffer = !!r.keep;
    if (openId) {
      const c = cams.find(x => x.id === openId);
      if (!c) { const was = view && view.querySelector('.cvname'); toast(`${(was && was.textContent) || 'That'}'s cam went offline`); closeCam() }
      else if (srcKey(c.src) !== openPid) { openId = ''; openCam(c) }
      else paintView();
    }
    paintStrip();
  } catch (e) { if (e.status === 401 || e.status === 404) { cams = []; locked = 0; paintStrip() } }
}

/* ---------- styles ---------- */
const css = document.createElement('style');
css.textContent = `
.camstrip { margin: 10px 14px 0; padding: 12px; border-radius: var(--r); border: 1px solid var(--line2); background: var(--panel); min-width: 0; overflow: hidden; }
.camstrip.locked { border-color: rgba(217,185,120,.5); background: linear-gradient(160deg, rgba(217,185,120,.10), rgba(217,185,120,0) 60%), var(--panel); }
.camstrip.locked p { margin: 6px 0 10px; color: var(--steel); font-size: 14px; }
.cshead { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.cshead b { font: 400 18px/1 var(--display); text-transform: uppercase; letter-spacing: .04em; }
.cshint { margin-left: auto; font-size: 12px; color: var(--muted); }
.csrow { display: flex; gap: 10px; overflow-x: auto; scroll-snap-type: x mandatory; margin-top: 10px; padding-bottom: 2px; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
.csrow::-webkit-scrollbar { display: none; }
.cstile { position: relative; flex: 0 0 108px; height: 150px; padding: 0; border-radius: var(--r); overflow: hidden; border: 1px solid var(--line2); background: linear-gradient(160deg, #1e2126, #0b0c0e); color: #fff; text-align: left; scroll-snap-align: start; cursor: pointer; }
.cstile.on { border-color: var(--live); box-shadow: 0 0 0 2px var(--live); }
.csimg { position: absolute; inset: 0; background: center/cover no-repeat; }
.cstile::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(0,0,0,.35) 0%, rgba(0,0,0,0) 35%, rgba(0,0,0,.85) 100%); }
.cslive { position: absolute; z-index: 1; top: 7px; left: 7px; padding: 3px 6px; border-radius: 4px; background: var(--live); font: 600 10px/1 var(--body); letter-spacing: .12em; text-transform: uppercase; }
.cslive.rp { background: rgba(0,0,0,.65); border: 1px solid rgba(255,255,255,.3); }
.csn { position: absolute; z-index: 1; top: 7px; right: 7px; font-size: 11px; font-weight: 600; text-shadow: 0 1px 3px #000; }
.csmeta { position: absolute; z-index: 1; left: 8px; right: 8px; bottom: 8px; }
.csmeta b { display: block; font-size: 14px; line-height: 1.1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.csmeta span { display: block; font-size: 11px; color: #cfd5db; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
html.cvlock, html.cvlock body { overflow: hidden; }
.camview { position: fixed; inset: 0; z-index: 90; display: flex; flex-direction: column; background: #000; animation: up .22s var(--ease); }
.camview .cvtop { position: absolute; z-index: 3; top: 0; left: 0; right: 0; display: flex; align-items: flex-start; gap: 10px; padding: calc(10px + env(safe-area-inset-top)) 12px 18px; background: linear-gradient(180deg, rgba(0,0,0,.8), rgba(0,0,0,0)); pointer-events: none; }
.camview .cvtop > * { pointer-events: auto; }
.camview .cvx { flex: none; width: 44px; height: 44px; border-radius: 50%; border: 1px solid rgba(255,255,255,.25); background: rgba(0,0,0,.5); color: #fff; font-size: 24px; line-height: 1; }
.camview .cvt { min-width: 0; padding-top: 2px; }
.camview .cvt b { font: 400 20px/1.1 var(--display); text-transform: uppercase; letter-spacing: .03em; }
.camview .cvn { font-size: 13px; font-weight: 700; }
.camview .cvsub { font-size: 12.5px; color: #cfd5db; margin-top: 3px; }
.camview .cvplayer { position: relative; flex: 1; min-height: 0; }
.camview .cvplayer mux-player, .camview .cvplayer video { width: 100%; height: 100%; --media-object-fit: contain; object-fit: contain; }
.camview .cvbar { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; padding: 10px 12px calc(12px + env(safe-area-inset-bottom)); background: #000; }
.camview .cvexpand, .camview .cvminix { display: none; }
.camview.mini { inset: auto 10px calc(12px + env(safe-area-inset-bottom)) auto; width: min(40vw, 220px); aspect-ratio: 9/16; border-radius: var(--r); overflow: hidden; box-shadow: 0 12px 40px rgba(0,0,0,.6), 0 0 0 2px var(--live); }
.camview.mini.wide { width: min(58vw, 320px); aspect-ratio: 16/9; }
.camview.mini .cvtop, .camview.mini .cvbar, .camview.mini .mtl-bug { display: none; }
.camview.mini mux-player { --controls: none; }
.camview.mini .cvexpand { display: block; position: absolute; inset: 0; z-index: 4; border: 0; background: transparent; }
.camview.mini .cvminix { display: grid; place-items: center; position: absolute; z-index: 5; top: 6px; right: 6px; width: 30px; height: 30px; border-radius: 50%; border: 0; background: rgba(0,0,0,.65); color: #fff; font-size: 20px; line-height: 1; }
`;
document.head.appendChild(css);

/* ---------- start ---------- */
let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; const had = sig; sig = ''; paintStrip(); if (!had && $('#player', app)) poll() }) }).observe(app, { childList: true });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && view && !view.classList.contains('mini')) closeCam() });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { poll(); creditSale() } });
timer = every(15000, () => { creditSale(); return poll() });
setInterval(creditSale, 4000);
setTimeout(() => { poll(); creditSale() }, 1200);
