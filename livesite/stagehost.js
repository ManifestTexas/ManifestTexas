// The stage switcher in the control room (/admin#show/ID), and the green room.
// Live tab: who's on stage, a countdown to the next switch, and a strip of everyone who can go on: the main stream, green room
// guests (DJs, co-hosts, competition booths) and crowd cams. Tap Put on: after the countdown every fan's player, the VR big screen
// and the venue screen switch to them, and their booth page counts them in. Preview anyone muted first, or send them a cue.
// Pre-show tab: the green room itself. Add guests by name (email optional), send each their own link: they go live from it and
// wait out of sight until you put them on. Each guest also gets a ticket link that credits sales to them.
// A collective's own shows have it too, in the Artist Studio (/studio#show/ID, opened by admin.js): there it goes through api/roster.js,
// and the green room lists everyone on the channel, one tap to put them on the show.
// The data is the creator cams API (api/creator.js: list, add, stage, hold, cue, deck, remove, reset; lib/stage.js).
import { $, $$, api, esc, toast, copy, share, store, every, billing } from './common.js';
import { ic } from './icons.js';
import { ask, menu, plural, DOTS } from './sheets.js';
import { mount } from './whep.js';

const app = $('#app');
const DJ = location.pathname.startsWith('/studio');
const auth = () => ({ headers: { authorization: 'Bearer ' + store.get(DJ ? 'mtl:dj' : 'mtl:admin') } });
const C = (a, body = {}) => DJ ? api('/api/roster', { a: 'room', show: cur, do: a, ...body }, auth()) : api('/api/creator', { a, showId: cur, ...body }, auth());
const showIdNow = () => { const m = /^#show[/]([A-Za-z0-9_-]+)$/.exec(location.hash); return m ? m[1] : null };
const CDS = [[0, 'Cut'], [5, '5s'], [10, '10s'], [15, '15s']];
const CUES = ["You're next", '2 minutes', 'Wrap it up', 'Great set!'];
let cur = null, data = null, live = null, room = null, timer = null, off = 0, pv = null, cueFor = '', busyOn = '';
const cd = () => { const v = store.get('mtl:stage:cd'); return v != null && CDS.some(([s]) => s === +v) ? +v : 10 };   // 10 seconds unless they picked another
const srv = () => Date.now() + off;
const first = n => String(n || '').split(' ')[0];
// an answer from the cams API, with safe defaults (an older API, or a show that never used the stage)
const norm = r => ({ ...r, cams: (r && r.cams) || [], show: (r && r.show) || {}, stage: { on: 'main', next: null, cues: {}, deck: '', ...((r && r.stage) || {}) } });

/* ---------- drawing: the Live tab's switcher ---------- */
const guests = () => (data ? data.cams : []).filter(c => c.role === 'guest');
const crowd = () => (data ? data.cams : []).filter(c => c.role !== 'guest' && c.on);
function sources() {
  const st = data.stage, g = guests(), cams = crowd().filter(c => c.live || st.on === c.id || (st.next && st.next.id === c.id));
  return [{ id: 'main', name: 'Main stage', sub: 'Your own video', live: true, main: true },
    ...g.map(c => ({ id: c.id, name: c.name, sub: c.fid ? 'Competition booth' : c.handle ? '@' + c.handle : 'Green room', live: c.live, src: c.src, guest: true })),
    ...cams.map(c => ({ id: c.id, name: c.name, sub: 'Crowd cam, ' + c.angle, live: c.live, src: c.src }))];
}
function liveHtml() {
  return `<h2>Stage</h2><p class='sub'>What every fan sees and hears.</p><div data-p='on'></div><div data-p='next'></div>
    <div class='sgrow'><span>Countdown</span><div class='chips' role='radiogroup' aria-label='Countdown before a switch'>${CDS.map(([s, l]) => `<button type='button' data-cd='${s}' class='${cd() === s ? 'on' : ''}'>${l}</button>`).join('')}</div></div>
    <div data-p='pv'></div><div data-p='cue'></div><div class='sgstrip' data-p='strip'></div><p class='fine' data-p='hint'></p>`;
}
const part = (el, sel, html) => { const n = el.querySelector(sel); if (n && n.dataset.h !== html) { n.dataset.h = html; n.innerHTML = html } };
function paintLive() {
  if (!live || !data) return;
  const st = data.stage, t = srv(), n = st.next && st.next.at > t - 1500 ? st.next : null;
  const onG = st.on !== 'main' ? data.cams.find(c => c.id === st.on) : null;
  const since = st.on !== 'main' && st.at ? Math.max(0, Math.floor((t - st.at) / 1000)) : 0;
  const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const S = sources(); live.toggleAttribute('data-solo', S.length < 2 && !n);   // nobody else could go on: one line, no switcher
  part(live, '[data-p=on]', `<div class='ln'><div class='g'><small>On now</small><span class='n'>${esc(st.on === 'main' ? 'Main stage' : (onG ? onG.name : st.name) || 'Guest')}</span>${st.until && st.on !== 'main' ? '<small>Goes back to the main stage by itself</small>' : ''}</div>
    ${st.on !== 'main' ? `<span class='amt' data-p='since'>${mmss(since)}</span><button type='button' class='btn sm' data-on='main'>Back to main</button>` : ''}</div>`);
  part(live, '[data-p=next]', n ? `<div class='ln'><span class='sgcd' data-p='cdn'>${Math.max(0, Math.ceil((n.at - t) / 1000))}</span><div class='g'><small class='hot'>Going on next</small><span class='n'>${esc(n.id === 'main' ? 'Main stage' : n.name || 'Guest')}</span></div><button type='button' class='btn sm' data-x='hold'>Call it off</button></div>` : '');
  const tiles = S.map(s => {
    const on = st.on === s.id, up = !!n && n.id === s.id;
    const img = s.main ? (data.show.poster ? `style="background-image:url('${esc(data.show.poster)}')"` : '') : s.src && s.src.tile ? `style="background-image:url('${esc(s.src.tile)}')"` : '';
    const tag = on ? `<i class='lv'>On stage</i>` : up ? `<i>Up next</i>` : s.live ? `<i>${s.guest ? 'Ready' : 'Live'}</i>` : `<i>Not connected</i>`;
    const btn = on ? `<button type='button' class='btn sm' disabled>On stage</button>` : up ? `<button type='button' class='btn sm' disabled>Up next</button>`
      : `<button type='button' class='btn sm primary' data-on='${esc(s.id)}' ${s.live ? '' : 'disabled'}>${cd() ? 'Put on' : 'Cut to'}</button>`;
    const sub = s.main ? '' : `<div class='sgsub'><button type='button' class='btn sm quiet' data-pv='${esc(s.id)}' ${s.live && s.src ? '' : 'disabled'}>Preview</button>${s.guest ? `<button type='button' class='btn sm quiet' data-cuefor='${esc(s.id)}'>Cue</button>` : '<span></span>'}</div>`;
    return `<div class='sgt ${on ? 'on' : up ? 'up' : s.live ? '' : 'off'}'><div class='sgimg' ${img}>${img ? '' : esc(s.main ? 'Main stage' : s.live ? 'Camera on' : 'Waiting for their camera')}${tag}</div>
      <div><b>${esc(s.name)}</b><small>${esc(s.sub)}</small></div>${btn}${sub}</div>`;
  }).join('');
  part(live, '[data-p=strip]', tiles);
  part(live, '[data-p=hint]', guests().length ? 'Guests say Ready when their camera is on. Fans don’t see them until you put them on.'
    : 'Add DJs and guests to the green room under Pre-show, and you can switch to them from here.');
  // the cue box for one guest
  const g = cueFor && data.cams.find(c => c.id === cueFor);
  part(live, '[data-p=cue]', g ? `<div class='sgcue'><div class='ln'><div class='g'><b>A note to ${esc(first(g.name))}</b><small>It shows on their booth</small></div><button type='button' class='btn sm quiet' data-x='cueclose'>Close</button></div>
      <div class='chips'>${CUES.map(c => `<button type='button' data-cue='${esc(c)}'>${esc(c)}</button>`).join('')}<button type='button' data-deck='${esc(g.id)}'>${st.deck === g.id ? 'Off deck' : 'On deck'}</button></div>
      <form data-f='cue' class='say1'><input type='text' name='t' maxlength='80' placeholder='Your own note' aria-label='Your own note'><button class='btn sm'>Send</button></form>
      ${data.stage.cues && data.stage.cues[g.id] ? `<p class='fine' style='margin-top:10px'>On their booth now: “${esc(data.stage.cues[g.id].t)}”</p>` : ''}</div>` : '');
}
function tickLive() {   // the countdown numbers, every 250 ms, without redrawing the strip
  if (!live || !data || !live.isConnected) return;
  const st = data.stage, t = srv();
  if (st.next && t >= st.next.at) { load(); return }
  const c = live.querySelector('[data-p=cdn]'); if (c && st.next) c.textContent = Math.max(0, Math.ceil((st.next.at - t) / 1000));
  const s = live.querySelector('[data-p=since]'); if (s && st.at) { const x = Math.max(0, Math.floor((t - st.at) / 1000)); s.textContent = `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}` }
  if (st.until && t >= st.until) load();
}

/* ---------- drawing: the Pre-show tab's green room ---------- */
function roomHtml() {
  return `<h2>Green room</h2><p class='sub'>${DJ ? 'Tap who’s playing. They open their booth from their own page and wait here, where fans can’t see them, until you put them on from the Live tab.' : 'Guest DJs, co-hosts, a competition’s finalists. They go live from their own link and wait here, where fans can’t see them, until you put them on from the Live tab.'}</p>
    ${DJ ? `<div data-p='crew'></div>` : ''}<div data-p='list'></div>
    <details class='fold' style='margin-top:18px'><summary>${DJ ? 'Add someone who isn’t on your channel' : 'Add a guest'}</summary><div class='in'><form data-f='guest'><label class='field'><span>Name</span><input type='text' name='name' maxlength='60' required placeholder='DJ name'></label>
      <div class='grid2'><label class='field'><span>Instagram (optional)</span><input type='text' name='handle' maxlength='40' placeholder='@handle' autocapitalize='none'></label><label class='field'><span>Email (optional)</span><input name='email' type='email' maxlength='120'></label></div>
      <button class='btn sm primary'>Add to the green room</button></form></div></details>`;
}
function paintRoom() {
  if (!room || !data) return;
  const g = guests();
  if (DJ) part(room, '[data-p=crew]', (data.artists || []).length ? `<div class='chips' role='group' aria-label='Your artists on this show'>${data.artists.map(m => `<button type='button' data-crew='${esc(m.id)}' class='${m.on ? 'on' : ''}' aria-pressed='${!!m.on}'>${ic(m.on ? 'check' : 'plus')}${esc(m.name)}</button>`).join('')}</div>` : `<p class='sub'><a class='linkish' href='#artists'>Add your artists</a> first, then tap who’s playing here.</p>`);
  part(room, '[data-p=list]', g.length ? `<div class='lns' style='margin-top:14px'>${g.map(c => `<div class='ln'><div class='g'><b>${esc(c.name)}</b><small class='${c.live ? 'ok' : ''}'>${c.live ? 'Camera on, ready to go on' : c.setup ? 'Set up, camera off' : 'Hasn’t opened their link yet'}</small><small>${esc([c.fid ? 'Competition booth' : c.handle ? '@' + c.handle : '', c.tickets ? `${plural(c.tickets, 'ticket')} from their link` : ''].filter(Boolean).join(', '))}</small></div>
      <button type='button' class='btn sm' data-send='${esc(c.id)}'>Send link</button><button type='button' class='btn ic1' data-gmore='${esc(c.id)}' aria-haspopup='menu' aria-expanded='false' aria-label='More for ${esc(c.name)}'>${DOTS}</button></div>`).join('')}</div>` : `<p class='sub'>Nobody yet.</p>`);
}

/* ---------- actions ---------- */
async function act(a, body, btn) {
  if (busyOn) return; busyOn = a;
  if (btn) btn.disabled = true;
  try { data = norm(await C(a, body)); off = (data.now || Date.now()) - Date.now(); paintLive(); paintRoom(); return data }
  catch (e) { toast(e.message, true); if (btn) btn.disabled = false; return null }
  finally { busyOn = '' }
}
function closePv() { if (pv) { try { pv.tear && pv.tear() } catch { } pv = null } if (live) part(live, '[data-p=pv]', '') }
async function openPv(id) {
  closePv();
  const c = data.cams.find(x => x.id === id); if (!c || !c.src) return;
  part(live, '[data-p=pv]', `<div class='sgpv'><div class='cmpv' id='sgpvbox'></div><div class='ln'><div class='g'><b>${esc(c.name)}</b><small>Only you see this. It’s muted.</small></div><button type='button' class='btn sm quiet' data-x='pvclose'>Close</button></div></div>`);
  pv = { id, tear: null };
  try { const t = await mount($('#sgpvbox', live), c.src, { title: c.name }); if (pv && pv.id === id) pv.tear = t; else t() } catch (e) { const b = $('#sgpvbox', live); if (b) b.innerHTML = `<p class='muted' style='padding:20px;text-align:center'>${esc(e.message)}</p>` }
}
function inviteText(c) {
  const sh = data.show, name = billing(sh)[0] || 'the show';
  return `You're in the green room for ${name} on Manifest Live. Open this on the phone you'll stream from: it sets up your camera, then you wait there until you're put on stage. Keep it private, it logs you in.`;
}
async function onClick(e) {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.cd !== undefined) { store.set('mtl:stage:cd', +d.cd); $$('[data-cd]', live).forEach(x => x.classList.toggle('on', x === b)); paintLive(); return }
  if (d.on) return act('stage', { to: d.on, cd: cd() }, b);
  if (d.x === 'hold') return act('hold', {}, b);
  if (d.pv) return openPv(d.pv);
  if (d.x === 'pvclose') return closePv();
  if (d.cuefor) { cueFor = cueFor === d.cuefor ? '' : d.cuefor; paintLive(); return }
  if (d.x === 'cueclose') { cueFor = ''; paintLive(); return }
  if (d.cue) return act('cue', { id: cueFor, t: d.cue }, b).then(r => r && toast('Cue sent'));
  if (d.crew) {   // one of the channel's own artists, on or off this show
    const on = b.getAttribute('aria-pressed') !== 'true', m = (data.artists || []).find(x => x.id === d.crew) || {}; b.disabled = true;
    try { await api('/api/roster', { a: 'put', id: d.crew, show: cur, on }, auth()); await load(); toast(on ? `${m.name} is on. Their page has the booth now.` : `${m.name} is off this show`) } catch (er) { toast(er.message, true) }
    b.disabled = false; return;
  }
  if (d.deck) return act('deck', { id: d.deck, off: data.stage.deck === d.deck }, b);
  if (d.gmore) {
    const c = data.cams.find(x => x.id === d.gmore); if (!c) return;
    return menu(b, [{ i: 'qr', t: 'Their link as a QR code', s: 'They scan it with the phone they’ll stream from', on: () => import('./setupqr.js').then(m => m.linkQR(c.fid || /booth/i.test(c.angle || '') ? 'booth' : 'cam', c.link, first(c.name), billing(data.show)[0])).catch(() => toast('The QR code didn’t load. Check your connection.', true)) },
      { i: 'ticket', t: 'Their ticket link', s: 'Sales from it count as theirs', on: () => share(`Tickets for ${billing(data.show)[0]}`, c.refLink) }, '-', { i: 'trash', t: 'Take them off this show', on: () => drop(c) }], { title: c.name });
  }
  if (d.send) {
    const c = data.cams.find(x => x.id === d.send); if (!c) return;
    try { if (navigator.share) { await navigator.share({ title: 'Your green room link', text: inviteText(c), url: c.link }); return } } catch (er) { if (er && er.name === 'AbortError') return }
    return copy(c.link, 'Link copied. Send it to ' + first(c.name));
  }
}
async function drop(c) {
  if (!(await ask({ title: `Take ${c.name} off this show?`, text: `Their link stops working.${data.stage.on === c.id ? ' They come off the stage now.' : ''}`, yes: 'Take them off', no: 'Keep them', kind: 'quiet' }))) return;
  try { await (DJ ? C('remove', { id: c.id }) : api('/api/creator', { a: 'remove', id: c.id }, auth())); await load() } catch (er) { toast(er.message, true) }
}
async function onSubmit(e) {
  e.preventDefault();
  const f = e.target, btn = f.querySelector('button:not([type=button])') || f.querySelector('button');
  if (f.dataset.f === 'cue') { const t = f.t.value.trim(); if (!t) return; const r = await act('cue', { id: cueFor, t }, btn); if (r) { f.reset(); toast('Cue sent') } if (btn) btn.disabled = false; return }
  if (f.dataset.f === 'guest') {
    const r = await act('add', { role: 'guest', name: f.name.value, handle: f.handle.value, email: f.email.value }, btn);
    if (btn) btn.disabled = false;
    if (r && r.added) { f.reset(); toast('Added. Send them their link.') }
  }
}

/* ---------- keep the cards in their tabs as admin.js redraws ---------- */
async function load() {
  const id = cur; if (!id) return;
  try {
    const r = await C('list');
    if (id !== cur) return;
    data = norm(r); off = (r.now || Date.now()) - Date.now();
    paintLive(); paintRoom();
  } catch (e) { if (id === cur && live && !data) part(live, '[data-p=strip]', `<p class='err'>${esc(e.message)}</p>`) }
}
const wire = el => { el.addEventListener('click', onClick); el.addEventListener('submit', onSubmit) };
function sync() {
  const id = showIdNow(), cr = $('#cr', app);
  if (!id || !cr) { if (live) live.remove(); if (room) room.remove(); live = room = null; if (cur) { cur = null; data = null; closePv(); clearInterval(timer); timer = null } return }
  if (cur !== id) {
    cur = id; data = null; cueFor = ''; closePv();
    if (live) live.remove(); live = document.createElement('section'); live.id = 'stagecard'; live.className = 'card'; live.innerHTML = liveHtml(); wire(live);
    if (room) room.remove(); room = document.createElement('section'); room.id = 'greenroom'; room.className = 'card'; room.innerHTML = roomHtml(); wire(room);
    load();
    clearInterval(timer); timer = every(3000, () => { if (cur && $('#cr', app) && !document.hidden) return load() });
  }
  const ml = $('#crMountLive', app), ms = $('#crMountSetup', app);
  if (ml && live.parentNode !== ml) ml.prepend(live); else if (ml && ml.firstElementChild !== live) ml.prepend(live);
  if (ms && room.parentNode !== ms) ms.appendChild(room);
}
let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; sync() }) }).observe(app, { childList: true, subtree: true });
window.addEventListener('hashchange', () => queueMicrotask(sync));
document.addEventListener('visibilitychange', () => { if (!document.hidden && cur) load() });
setInterval(tickLive, 250);
sync();
