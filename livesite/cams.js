// Crowd cams in the room: when creators are filming the show from their phones, ticket holders get a row of them under the picture. Tap one for the whole
// screen while the main stage's sound keeps playing, shrink it to a small window above the chat to watch both, swipe or tap Next to go from one to another.
// Plays both kinds: in-app cams (WebRTC, under a second behind) and cams from Moblin, Larix or OBS (Mux). After the show the same row holds the replays, for
// VIP and people who kept the show (keep.js sells it), in parts if a cam reconnected. showroom.js opens it with mountCams(W, { vip }).
import { $, api, esc, toast, every, onBack, VIP } from './common.js';
import { ic } from './icons.js';
import { mount } from './whep.js';

let W = null, goVip = null, timers = [], cams = [], locked = 0, replay = false, keepOffer = false, strip = null, sig = '';
let view = null, off = null, openId = '', openPid = '', tear = null, part = 0, camSound = false, mainWasMuted = null, wideT = null;
const srcKey = s => (s && (s.playbackId || s.url)) || '', dur = sec => { sec = Math.round(sec || 0); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60); return h ? `${h} h ${m} min` : `${Math.max(1, m)} min` };
const box = () => $('#player');

export function mountCams(w, o = {}) {
  timers.forEach(clearInterval); if (view) closeCam(); W = w; goVip = o.vip; cams = []; locked = 0; sig = ''; strip = null;
  timers = [every(15000, poll)]; setTimeout(poll, 900);
}
export const camsNow = () => { sig = ''; paintStrip(); return poll() };

/* ---------- the row under the picture ---------- */
function paintStrip() {
  const at = $('#camsAt'), more = locked && (replay ? VIP || keepOffer : VIP); if (!at || (!cams.length && !more)) { if (strip) strip.remove(); strip = null; sig = ''; return }
  if (!strip || !strip.isConnected) { strip = document.createElement('div'); strip.id = 'camstrip'; strip.className = 'camstrip'; strip.addEventListener('click', tap); at.append(strip); sig = '' }
  const n = locked, now = JSON.stringify([replay, locked, keepOffer, openId, cams.map(c => [c.id, c.name, c.angle, c.src && c.src.tile])]); if (now === sig) return; sig = now;
  strip.innerHTML = n && more ? replay ? `<p>${n === 1 ? 'One crowd cam was' : `${n} crowd cams were`} recorded. ${keepOffer ? 'Keep the show to watch them.' : 'They come with VIP.'}</p>${keepOffer ? '<button type="button" class="btn sm" data-gokeep>Keep the show</button>' : ''}`
    : `<p>${n === 1 ? 'A cam in the crowd is on.' : `${n} cams in the crowd are on.`} VIP can switch to ${n === 1 ? 'it' : 'them'}.</p><button type="button" class="btn sm" data-govip>Go VIP</button>`
    : `<small>${replay ? 'Crowd cam replays' : 'Crowd cams'}</small>${cams.map(c => `<button type="button" class="cstile${c.id === openId ? ' on' : ''}" data-cam="${esc(c.id)}" aria-label="Watch ${esc(c.name)}, ${esc(c.angle || 'crowd cam')}"><span class="csimg"></span><span><b>${esc(c.name)}</b><span>${esc(c.replay ? [c.angle, dur(c.dur)].filter(Boolean).join(', ') : c.angle || '')}</span></span></button>`).join('')}`;
  for (const c of cams) { const i = $(`[data-cam="${CSS.escape(c.id)}"] .csimg`, strip); if (i && c.src && c.src.tile) i.style.backgroundImage = `url(${JSON.stringify(c.src.tile)})` }
}
function tap(e) {
  if (e.target.closest('[data-govip]')) return goVip && goVip(); if (e.target.closest('[data-gokeep]')) return document.dispatchEvent(new CustomEvent('mtl:keep'));
  const t = e.target.closest('[data-cam]'), c = t && cams.find(x => x.id === t.dataset.cam); if (c) openCam(c, 'full');
}

/* ---------- the cam itself ---------- */
const media = root => root && (root.querySelector(':scope > mux-player') || root.querySelector(':scope > video')), mainPlayer = () => media(box()), camPlayer = () => view && media($('.cvplayer', view));
function setSound(on) {
  camSound = on; const cp = camPlayer(), mp = mainPlayer(); if (cp) cp.muted = !on;
  if (mp) { if (on) { if (mainWasMuted === null) mainWasMuted = mp.muted; mp.muted = true } else if (mainWasMuted !== null) { mp.muted = mainWasMuted; mainWasMuted = null } }
  paintView();
}
function paintView() {
  const c = view && cams.find(x => x.id === openId); if (!c) return; const parts = (c.parts || []).length;
  $('.cvt b', view).textContent = c.name; $('.cvsub', view).textContent = [c.angle, c.sponsor ? `presented by ${c.sponsor}` : '', c.replay ? `replay, ${dur(c.dur)}${parts > 1 ? `, part ${part + 1} of ${parts}` : ''}` : +c.watching > 1 ? `${+c.watching} watching` : ''].filter(Boolean).join(', ');
  const put = (sel, icon, text, hide) => { const b = $(sel, view); b.hidden = !!hide; b.innerHTML = ic(icon) + text };
  put('[data-sound]', camSound ? 'mic' : 'sound', camSound ? 'Their mic' : 'Stage sound'); put('[data-mini]', 'screen', 'Small window'); put('[data-part]', 'next', part + 1 < parts ? `Part ${part + 2}` : 'Part 1', parts < 2); put('[data-next]', 'next', 'Next cam', cams.length < 2);
}
function build() {
  view = document.createElement('div'); view.className = 'camview'; view.setAttribute('role', 'dialog'); view.setAttribute('aria-label', 'Crowd cam');
  view.innerHTML = `<div class="cvtop"><div class="cvt"><b></b><div class="cvsub"></div></div><button type="button" class="cvx" data-close aria-label="Back to the stage">${ic('close', 'alone')}</button></div><div class="cvplayer"></div>
    <button type="button" class="cvexpand" data-expand aria-label="Make it big again"></button><button type="button" class="cvminix" data-close aria-label="Close this cam">${ic('close', 'alone')}</button>
    <div class="cvbar"><button type="button" data-sound></button><button type="button" data-mini></button><button type="button" data-part></button><button type="button" data-next></button></div>`;
  view.addEventListener('click', e => { const on = k => e.target.closest(`[data-${k}]`); if (on('close')) closeCam(); else if (on('sound')) setSound(!camSound); else if (on('mini')) setMode('mini'); else if (on('expand')) setMode('full'); else if (on('next')) nextCam(1); else if (on('part')) nextPart() });
  let x0 = null; view.addEventListener('touchstart', e => { x0 = view.classList.contains('mini') ? null : e.touches[0].clientX }, { passive: true });
  view.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 70 && cams.length > 1) nextCam(dx < 0 ? 1 : -1) }, { passive: true });
  document.body.appendChild(view);
}
// full: over everything, and Back closes it. mini: a small window that leaves the room (and Back) as they were
function setMode(m) {
  if (!view) return; const full = m === 'full'; view.classList.toggle('mini', !full); document.documentElement.classList.toggle('cvlock', full);
  if (full && !off) off = onBack(closeCam, view); else if (!full && off) { off(); off = null }
}
async function openCam(c, mode, keepPart) {
  if (!view) build(); setMode(mode || (view.classList.contains('mini') ? 'mini' : 'full')); if (openId === c.id && tear && keepPart === undefined) return paintView();
  if (tear) { try { tear() } catch { } tear = null } part = keepPart !== undefined ? keepPart : openId !== c.id ? 0 : part; openId = c.id; openPid = srcKey(c.src); view.classList.remove('wide'); paintView(); paintStrip();
  const at = $('.cvplayer', view);
  try {
    tear = await mount(at, c.replay && c.parts && c.parts[part] ? c.parts[part] : c.src, { title: `${c.name}, crowd cam` }); const p = camPlayer(); if (p) p.muted = !camSound;
    if (p && c.replay) p.addEventListener('ended', () => { if (part + 1 < (c.parts || []).length) nextPart() });
    clearInterval(wideT); let n = 0; wideT = setInterval(() => { const q = camPlayer(), w = q && q.videoWidth, h = q && q.videoHeight; if (w && h) { view.classList.toggle('wide', w > h); clearInterval(wideT) } else if (++n > 20) clearInterval(wideT) }, 700);
  } catch (e) { at.innerHTML = `<div class="waitcard"><h2>This cam isn’t on right now</h2><p>${esc(e.message)}</p></div>` }
  poll();
}
function nextPart() { const c = cams.find(x => x.id === openId); if (c && c.parts && c.parts.length > 1) openCam(c, null, (part + 1) % c.parts.length) }
function nextCam(dir) { if (cams.length > 1) openCam(cams[(cams.findIndex(c => c.id === openId) + dir + cams.length) % cams.length]) }
function closeCam() {
  clearInterval(wideT); if (camSound) setSound(false); if (tear) { try { tear() } catch { } tear = null } const o = off; off = null; if (view) { view.remove(); view = null } if (o) o();
  document.documentElement.classList.remove('cvlock'); openId = ''; openPid = ''; paintStrip();
}

/* ---------- which cams are on ---------- */
async function poll() {
  if (!W || document.hidden || !box() || (!W.ticket && !W.host)) return;
  try {
    const r = await api('/api/creator', { a: 'cams', slug: W.slug, pass: W.ticket && W.ticket.pass, device: W.dev, watching: openId }, W.isHost() ? { headers: { 'x-admin': W.host } } : {});
    cams = r.cams || []; locked = r.locked || 0; replay = !!r.replay; keepOffer = !!r.keep;
    if (openId) { const c = cams.find(x => x.id === openId); if (!c) { toast(`${(view && $('.cvt b', view).textContent) || 'That cam'} went off`); closeCam() } else if (srcKey(c.src) !== openPid) { openId = ''; openCam(c) } else paintView() }
    paintStrip();
  } catch (e) { if (e.status === 401 || e.status === 404) { cams = []; locked = 0; paintStrip() } }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) poll() });
