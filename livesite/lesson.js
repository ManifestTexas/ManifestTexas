// The show page's extra tab (/watch/SLUG), beside Chat and Crowd, for ticket holders. It's one of three things:
//   - Contest (a mix competition, drawn by contest.js): whose set it is, your vote, the crowd's energy, the baton, the scores and the winner. What matters
//     right now is also a line under the picture, whatever tab is open. A mix plays on every phone at once: while one is on and this phone is silent, a
//     line says so, with the button. DJs apply on /compete. A mix can go in from here only where the host doesn't pick each DJ.
//   - Lesson: the producer's stems on your own phone (follow their mix or make your own), a raised hand, the stem pack, and your flip.
//   - Flip night: each flip plays on every phone at once, and you vote for the one playing.
// Sits beside watch.js like cams.js and keep.js; the server side is api/lesson.js.
import { $, $$, api, esc, toast, store, busy, modal, every, deviceId } from './common.js';
import { row, pane as contest, HOW } from './contest.js';
import { guestSound } from './stage.js';
import { deck, offsetFrom, mmss } from './lessonplay.js';
import { showTime, endOfDay } from './time.js';

const slug = decodeURIComponent(location.pathname.split('/')[2] || new URLSearchParams(location.search).get('show') || '');
const app = $('#app');
const ticket = () => store.get('mtl:pass:' + slug);
const hostTok = () => store.get('mtl:admin');
const asHost = () => !!hostTok() && !ticket();
const LS = body => api('/api/lesson', { slug, pass: (ticket() || {}).pass, ...body }, asHost() ? { headers: { 'x-admin': hostTok() } } : {});
const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let info = null, st = null, off = 0, tab = null, pane = null, on = false, mine = false, myMix = {}, duck = !IOS, ducked = null, voted = new Set();
let land = null, taps = 0, boost = 0, sending = false, lastPx = 0, boomUntil = 0;
const bvPick = id => (store.get('mtl:bv:' + slug) || {})[id];
const drawn = {};
const flipsOnly = () => info && (info.night || info.kind === 'contest');   // one track at a time, played for everyone
const lastDay = ymd => { const t = showTime(endOfDay(ymd)); return t.same ? t.day : `${t.day}, ${t.at}` };
const part = (sel, html) => { const el = pane && pane.querySelector(sel); if (!el || drawn[sel] === html) return; drawn[sel] = html; el.innerHTML = html };
const D = deck({ onPlaying: p => duckStream(p), onBlocked: () => { if (!on) return; on = false; D.stop(); paint() } });   // the phone won't play without a tap: the button comes back
// the show has ended: whoever was on at that moment isn't playing any more (the host may not have stopped them first). showroom.js says when
let over = false; const still = r => over && r && flipsOnly() ? { ...r, m: '', p: 0, f: '', bv: null } : r;
addEventListener('mtl:stage', e => { const v = (e.detail || {}).status === 'ended'; if (v === over) return; over = v; if (!info || !info.lesson) return; if (!v) return loadInfo(); st = still(st); follow(); paint() });

/* ---------- the stream steps back while the stems or a mix play ---------- */
// A phone's own buttons decide how loud a video is on an iPhone, so there the stream goes silent instead, and comes back after
function duckStream(p) {
  const pl = $('#player mux-player') || $('#player video'), quiet = IOS ? info && info.kind === 'contest' : duck; document.documentElement.classList.toggle('mixon', !!p && flipsOnly());
  if (!pl) return;
  if (p && quiet && ducked === null) { ducked = IOS ? !pl.muted : pl.volume; try { if (IOS) pl.muted = true; else pl.volume = Math.min(ducked, 0.25) } catch { } }
  else if ((!p || !quiet) && ducked !== null) { try { if (!IOS) pl.volume = ducked; else if (ducked) { pl.muted = false; const q = pl.play(); if (q && q.catch) q.catch(() => { pl.muted = true; pl.play().catch(() => { }) }) } } catch { } ducked = null }
}
// one tap for all of it: the mix, and the stream it plays over
function streamOn() {
  const g = guestSound(), pl = $('#player mux-player') || $('#player video'); if (g) return g.on(); if (!pl || !pl.muted) return;
  try { pl.muted = false; const q = pl.play(); if (q && q.catch) q.catch(() => { pl.muted = true; pl.play().catch(() => { }) }) } catch { }
}

/* ---------- data ---------- */
async function loadInfo() {
  if (!ticket() && !asHost()) return;
  try { const t0 = Date.now(), r = await LS({ a: 'info' }); off = offsetFrom(t0, r); info = r; if (r.lesson) { for (const f of r.voted || []) voted.add(f); st = still(r.st); mount(); paint(); follow() } }
  catch (e) { if (e.status === 401) info = null }
}
async function poll() {
  if (!info || !info.lesson) return;
  const r = still(await fetch('/api/lesson?a=st&slug=' + encodeURIComponent(slug)).then(x => x.ok ? x.json() : null).catch(() => null));
  if (!r) return;
  const was = st; st = r; if (r.nx) clearTimeout(land), land = setTimeout(poll, Math.max(300, r.nx.at - Date.now() - off + 250));   // a countdown: look again the moment it lands
  if (!was || was.r !== r.r) { follow(); paint(); if (r.m && r.p && (!was || !was.p || was.m !== r.m) && !on) nudge() }
  else { bell(); paintPos(); if (flipsOnly() && r.fv !== undefined) { const v = pane && pane.querySelector('[data-p=fv]'); if (v) v.textContent = r.fv } if (info.kind === 'contest') paintContest() }   // votes, energy and the baton count keep coming in
}
function nudge() {
  if (tab && !tab.classList.contains('on') && !$('#lsSound') && info.kind !== 'contest') toast(st.m === 'flip' ? 'A flip is playing. Vote in the Flip night tab' : 'The producer is playing the stems. Open the Lesson tab to hear them on your phone');
}
// the competition's line under the picture (contest.js): who's on and your vote, the scores as they go up, the winner
const X = () => ({ st, info, t: Date.now() + off, voted, title: info.title || 'The competition', over });
function line() {
  const tabs = $('.watch .tabs', app), r = tabs && info && info.kind === 'contest' ? row(X()) : null; let el = $('#ctRow'); document.documentElement.classList.toggle('ctnow', !!(r && st.m === 'flip' && st.f && st.live));
  if (!r) { if (el) el.remove(); return }
  if (!el) { el = document.createElement('div'); el.id = 'ctRow'; el.setAttribute('role', 'status'); el.addEventListener('click', e => { if (e.target.closest('[data-vote]')) { if (Date.now() - +el.dataset.at > 450) onClick(e) } else if (e.target.closest('[data-x=tab], .ctk, .ctn') && tab) tab.click() }) }
  const [html, cls] = r; if (el.dataset.h !== html.replace(/data-ctcd>\d+/, '')) { el.dataset.h = html.replace(/data-ctcd>\d+/, ''); const f = (/data-vote='([^']*)/.exec(html) || [])[1] || ''; if (f !== el.dataset.f) { el.dataset.f = f; el.dataset.at = Date.now() } el.className = 'ctrow ' + cls; el.innerHTML = html } else { const c = el.querySelector('[data-ctcd]'), n = /data-ctcd>(\d+)/.exec(html); if (c && n) c.textContent = n[1] }
  const at = $('#lsSound') || tabs; if (el.nextElementSibling !== at) at.before(el);
}
// something is playing on everyone's phone and this one is silent: said right under the picture, whatever tab is open
function bell() {
  line();
  const tabs = $('.watch .tabs', app), want = tabs && info && info.lesson && !on && st && st.p && (st.m === 'flip' ? !st.live && st.fu && !st.over : st.m === 'stems' && stems().length); let el = $('#lsSound');
  if (!want) { if (el) el.remove(); return }
  const html = `<p><b>${esc(st.m === 'flip' ? st.fn : 'The stems')}</b>${st.m === 'flip' ? 'is playing now' : 'are playing now'}</p><button type='button' class='btn primary'>Turn on the sound</button>`;
  if (!el) { el = document.createElement('div'); el.id = 'lsSound'; el.className = 'lsound'; el.setAttribute('role', 'status'); el.addEventListener('click', e => { if (e.target.closest('button')) soundOn(true) }) }
  if (el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html } if (el.nextElementSibling !== tabs) tabs.before(el);
}

/* ---------- what this phone plays ---------- */
function stems() { return ((info && info.stems) || []).map(t => ({ id: t.id, u: t.u, d: t.d })) }
function follow() {
  if (!on || !st) return;
  if (flipsOnly()) { if (st.m === 'flip' && st.fu) { D.tracks([{ id: st.f, u: st.fu, d: st.fd }]); D.follow(st, off) } else D.stop(); return }
  if (mine) return;
  D.tracks(stems());
  if (st.m === 'stems') D.follow(st, off); else D.stop();
}
function soundOn(b) {
  on = true; if (info.kind === 'contest') streamOn();
  if (flipsOnly()) { if (st && st.m === 'flip' && st.fu) D.tracks([{ id: st.f, u: st.fu, d: st.fd }]) } else D.tracks(stems());
  D.unlock(); follow(); paint();
  if (b) toast(flipsOnly() ? 'Sound on, in step with everyone' : 'Stems on. Tap one to make your own mix');
}

/* ---------- the tab ---------- */
function mount() {
  const tabs = $('.watch .tabs', app), side = tabs && tabs.parentElement;
  if (!tabs) return;
  if (!tab || !tab.isConnected) {
    tab = document.createElement('button'); tab.dataset.tab = 'lesson';
    tab.addEventListener('click', () => { $$('.tabs button').forEach(b => b.classList.toggle('on', b === tab)); $$('.pane').forEach(p => p.classList.toggle('hidden', p !== pane)) });
    tabs.appendChild(tab);
  }
  const word = info.kind === 'contest' ? 'Contest' : info.night ? 'Flip night' : 'Lesson'; if (tab.dataset.w !== word) { tab.dataset.w = word; tab.innerHTML = word + `<span class='lsdot' hidden></span>` }
  if (!pane || !pane.isConnected) {
    pane = document.createElement('div'); pane.className = 'pane hidden'; pane.id = 'pane-lesson';
    pane.innerHTML = `<div class='crowdpane lsp'>${info.kind === 'contest' ? `<div data-p='win'></div><div data-p='now'></div><div data-p='last'></div><div data-p='rvl'></div><div data-p='sr'></div><div data-p='baton'></div><div data-p='energy'></div><div data-p='sound'></div><div data-p='flip'></div><div data-p='pack'></div><p class='lsp-how' data-p='how'></p>`
      : info.night ? `<div data-p='win'></div><div data-p='now'></div><div data-p='sound'></div>`
      : `<h3>The stems</h3><div data-p='sound'></div><div data-p='deck'></div><h3>Ask the producer</h3><div data-p='hand'></div><div data-p='pack'></div><div data-p='flip'></div>`}</div>`;
    pane.addEventListener('click', onClick); pane.addEventListener('change', onChange); pane.addEventListener('input', onInput); pane.addEventListener('submit', onSubmit);
    side.appendChild(pane); for (const k of Object.keys(drawn)) delete drawn[k];
  }
  const bar = $('#sessBar b'); if (bar && info.kind !== 'contest' && bar.textContent !== (info.night ? 'FLIP NIGHT' : 'PRODUCTION LESSON')) {
    bar.textContent = info.night ? 'FLIP NIGHT' : 'PRODUCTION LESSON';   // (the bar's own capitals)
    const sub = bar.nextElementSibling; if (sub) sub.textContent = info.night ? 'Fans\u2019 flips, played live and voted on' : 'Learn how this track was made, live from the studio';
  }
}
const vote = (id, what) => `<button type='button' class='btn ${!voted.has(id) && (on || (st && st.live)) ? 'primary' : ''} lsvote' data-vote='${esc(id)}' ${voted.has(id) ? 'disabled' : ''}>${voted.has(id) ? 'You voted' : `Vote for this ${what}`}</button>`;
const votes = () => `<span class='lsp-v'><b data-p='fv'>${st.fv || 0}</b> ${(st.fv || 0) === 1 ? 'vote' : 'votes'}</span>`;
const soundHtml = what => on ? `<p class='lsp-snd'>Sound is on: each ${what} plays here in step with everyone. <button type='button' class='linkish' data-x='off'>Turn it off</button></p>` : `<p class='lsp-snd'>Each ${what} plays on your phone at the same moment as everyone else’s. <button type='button' class='linkish' data-x='on'>Turn on the sound</button></p>`;
const sendForm = (c, f) => `<form data-f='flip' class='cf' novalidate>${c ? `<label class='field'><span>DJ name</span><input type='text' name='dj' maxlength='30' value='${esc((f && f.n) || (info.me && info.me.n) || '')}'></label>` : ''}<label class='field'><span>Its name</span><input type='text' name='title' maxlength='60' placeholder='${c ? 'My mix' : 'My flip'}'></label>
  <label class='field'><span>The file</span><input name='file' type='file' accept='audio/*,.wav,.mp3,.m4a,.aif,.aiff,.flac'><small>MP3, WAV or M4A, up to 200 MB.</small></label><label class='check'><input type='checkbox' name='rights'><span>${c ? 'I have the rights to play this mix, and it’s OK to play it live here.' : 'I made this flip, and it’s OK to play it live.'}</span></label>
  <p class='err' data-p='up' role='alert'></p><button class='btn block'>${f ? 'Replace it' : c ? 'Send my mix' : 'Send my flip'}</button></form>`;
const sentLine = f => f ? `<p class='lsp-t'>“${esc(f.title)}” ${f.ok ? 'is in.' : f.err ? 'didn’t make it. Send it again.' : 'is on its way. It’s in once it says so here.'}</p>` : '';
function paint() {
  bell(); if (!pane || !info) return;
  const live = st && st.m && st.p, dot = tab && tab.querySelector('.lsdot'); if (dot) dot.hidden = !live;
  if (info.kind === 'contest') { paintContest(); return }
  if (info.night) {
    part('[data-p=now]', st && st.m === 'flip' && st.f ? `<div class='lsp-now'><p class='lsp-k'>Playing now</p><h3>${esc(st.ft)}</h3><p class='lsp-t'>By ${esc(st.fn)}</p><div class='lsp-act'>${vote(st.f, 'flip')}${votes()}</div></div>`
      : `<div class='lsp-now'><h3>Flip night</h3><p class='lsp-t'>When the producer plays a flip, it shows here and plays on your phone. Vote for your favorites.</p></div>`);
    part('[data-p=win]', st && st.w ? `<div class='lsp-win'><p class='lsp-k'>The winner</p><h3>${esc(st.w.t)}</h3><p class='lsp-t'>By ${esc(st.w.n)}</p></div>` : '');
    return part('[data-p=sound]', soundHtml('flip'));
  }
  const ss = info.stems || [];
  part('[data-p=sound]', !ss.length ? `<p class='lsp-t'>The producer hasn’t added stems yet.</p>`
    : on ? `<div class='boseg2' role='radiogroup' aria-label='Whose mix'><button type='button' data-mode='follow' class='${mine ? '' : 'on'}'>The producer’s mix</button><button type='button' data-mode='mine' class='${mine ? 'on' : ''}'>My own mix</button></div>`
    : `<p class='lsp-t'>Hear each part of the track on your phone. Follow the producer’s mix as they explain it, or make your own.</p><button type='button' class='btn block' data-x='on'>Turn on the stems</button>`);
  const mix = mine ? myMix : (st && st.m === 'stems' && st.mix) || {};
  part('[data-p=deck]', !on || !ss.length ? '' : `<div class='chips'>${ss.map(t => `<button type='button' data-stem='${esc(t.id)}' class='${mix[t.id] === 0 ? 'mute' : 'on'}' aria-pressed='${mix[t.id] !== 0}'>${esc(t.t)}</button>`).join('')}</div>
    ${mine ? `<input type='range' class='lsseek' data-p='seek' min='0' max='${Math.ceil(D.length()) || 1}' step='1' value='${Math.floor(D.position())}' aria-label='Where in the track'>
      <div class='lsrow'><button type='button' class='btn' data-x='${D.playing() ? 'pause' : 'play'}'>${D.playing() ? 'Pause' : 'Play'}</button><span class='lspos' data-p='pos'></span></div>`
    : `<p class='lsp-t' data-p='pos'></p>`}
    ${IOS ? '' : `<label class='check'><input type='checkbox' data-x='duck' ${duck ? 'checked' : ''}><span>Turn the stream down while the stems play</span></label>`}`);
  const h = info.hand;
  part('[data-p=hand]', h ? (h.chair ? `<p class='lsp-t'><b>You’re in the chair.</b> ${h.q ? 'Your question is on screen.' : 'Ask yours in chat.'}</p><button type='button' class='btn' data-x='lower'>Done</button>`
      : `<p class='lsp-t'>Your hand is up${h.n ? `, number ${h.n} in line` : ''}.${h.q ? `<br>“${esc(h.q)}”` : ''}</p><button type='button' class='btn' data-x='lower'>Lower my hand</button>`)
    : `<p class='lsp-t'>Add your question. When the producer picks you, it goes on screen.</p><button type='button' class='btn' data-x='hand'>Raise my hand</button>`);
  part('[data-p=pack]', info.pack ? `<h3>The stem pack</h3><a class='btn' href='${esc(info.pack)}' target='_blank' rel='noopener'>Download the stems</a>` : '');
  const f = info.flip, dl = info.deadline ? lastDay(info.deadline) : '';
  part('[data-p=flip]', !info.pack && !ss.length ? '' : `<h3>Flip it</h3>${sentLine(f)}${info.open ? `<p class='lsp-t'>Make your own version with the stems${dl ? `, and send it by ${esc(dl)}` : ''}. The best ones get played at a flip night.</p>${sendForm(false, f)}` : `<p class='lsp-t'>Flips are closed.</p>`}`);
  paintPos();
}
function paintContest() {
  const now = st && st.m === 'flip' && st.f, f = info.flip, t = Date.now() + off, parts = contest(X()); line();
  for (const k of ['win', 'now', 'last', 'rvl', 'sr']) part(`[data-p=${k}]`, parts[k]);
  // the energy meter: tap with the crowd. When it maxes out, the pyro goes off in the VR room
  if (st && st.px && st.px !== lastPx) { if (lastPx && t - st.px < 10000) boomUntil = Date.now() + 4000; lastPx = st.px }
  part('[data-p=energy]', now && !st.over && !st.w ? `<div class='lsp-en'><div class='enrow'><span>Crowd energy</span><b data-p='enpct'>0%</b></div><div class='enbar'><i data-p='enbar'></i></div><button type='button' class='btn block hype' data-x='hype'>Tap to raise it</button><p class='boom' data-p='boom' role='status'>Full. The pyro is going off in the VR room.</p></div>` : '');
  paintEnergy();
  // the baton vote
  const bv = st && st.bv, pick = bv ? bvPick(bv.id) : undefined, total = bv ? bv.counts.reduce((a, b) => a + b, 0) : 0;
  part('[data-p=baton]', !bv || (bv.done && !(now && [bv.f, bv.nf].includes(now))) ? '' : bv.done ? (bv.win ? `<div class='lsp-bv'><p class='lsp-k'>The baton track</p><h3>${esc(bv.win)}</h3><p class='lsp-t'>${bv.f === now ? `${esc(st.fn)} lands on it${bv.nf ? ', and the next DJ opens with it' : ''}.` : `${esc(st.fn)} opened with it.`}</p></div>` : '')
    : `<div class='lsp-bv'><h3>Pick the baton track</h3><p class='lsp-t'>The DJ on stage has to land on it, and the next one opens with it. <span data-p='bvleft'>${Math.max(0, Math.ceil((bv.end - t) / 1000))}</span> seconds left.</p>
      <div class='lsp-opts'>${bv.opts.map((o, i) => `<button type='button' data-bv='${i}' class='${pick === i ? 'mine' : ''}' ${pick !== undefined ? 'disabled' : ''}><span>${esc(o)}</span><span>${pick === i ? 'Your pick, ' : ''}${total ? Math.round(bv.counts[i] / total * 100) + '%' : ''}</span></button>`).join('')}</div></div>`);
  part('[data-p=sound]', over || (st && st.w) ? '' : now && st.live ? `<p class='lsp-snd'>This one is live on the stream above.</p>` : soundHtml('mix'));
  part('[data-p=pack]', info.pack ? `<h3>The contest pack</h3><a class='btn' href='${esc(info.pack)}' target='_blank' rel='noopener'>Download it</a>` : '');
  part('[data-p=flip]', info.apply ? `${sentLine(f)}${info.apply.open ? `<h3>Are you a DJ?</h3><p class='lsp-t'>The host picks the DJs for this one${info.deadline ? `. You can apply until ${esc(lastDay(info.deadline))}` : ''}.</p><a class='btn' href='${esc(info.apply.url)}'>Apply for a spot</a>` : ''}`
    : !info.open && !f ? '' : `<h3>Send in your mix</h3>${sentLine(f)}${info.open ? `<p class='lsp-t'>It plays for the crowd and the judges.${info.deadline ? ` The last day is ${esc(lastDay(info.deadline))}.` : ''}</p>${sendForm(true, f)}` : `<p class='lsp-t'>Mixes are closed.</p>`}`);
  part('[data-p=how]', HOW(info.weight == null ? .5 : info.weight));
}
function paintPos() {
  const el = pane && pane.querySelector('[data-p=pos]'); if (!el) return;
  if (mine) { el.textContent = `${mmss(D.position())} / ${mmss(D.length())}`; const sk = pane.querySelector('[data-p=seek]'); if (sk && document.activeElement !== sk) sk.value = Math.floor(D.position()); return }
  el.textContent = st && st.m === 'stems' ? (st.p ? `Playing with the producer, ${mmss((Date.now() + off - st.at) / 1000)}` : `The producer paused at ${mmss(st.pos)}`) : 'Waiting for the producer to play the stems.';
}

/* ---------- taps ---------- */
async function onClick(e) {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.x === 'on') return soundOn(b);
  if (d.x === 'off') { on = false; mine = false; D.stop(); return paint() }
  if (d.mode) {
    mine = d.mode === 'mine';
    if (mine) { myMix = { ...((st && st.m === 'stems' && st.mix) || {}) }; D.tracks(stems()); const at = st && st.m === 'stems' ? (st.p ? (Date.now() + off - st.at) / 1000 : st.pos) : 0; if (st && st.p && st.m === 'stems') D.playFrom(at, myMix); else { D.playFrom(at, myMix); D.pause() } }
    else follow();
    return paint();
  }
  if (d.stem) {
    if (!mine) { mine = true; myMix = { ...((st && st.m === 'stems' && st.mix) || {}) }; const at = st && st.m === 'stems' ? (st.p ? (Date.now() + off - st.at) / 1000 : st.pos) : 0; D.tracks(stems()); D.playFrom(at, myMix); if (!(st && st.p && st.m === 'stems')) D.pause(); toast('Your own mix now') }
    myMix[d.stem] = myMix[d.stem] === 0 ? 1 : 0; D.mix(myMix); return paint();
  }
  if (d.x === 'play') { D.playFrom(D.position() >= D.length() - 0.2 ? 0 : D.position(), myMix); return paint() }
  if (d.x === 'pause') { D.pause(); return paint() }
  if (d.x === 'hand') return raise();
  if (d.x === 'lower') { busy(b, true); try { await LS({ a: 'lower' }); info.hand = null; paint() } catch (x) { toast(x.message, true); busy(b, false) } return }
  if (d.x === 'hype') { taps++; boost = Math.min(1, boost + 0.04); try { navigator.vibrate && navigator.vibrate(8) } catch { } paintEnergy(); return }
  if (d.bv !== undefined) {
    const bv = st && st.bv; if (!bv) return;
    busy(b, true);
    try { const r = await LS({ a: 'bvote', i: +d.bv }); const m = store.get('mtl:bv:' + slug) || {}; m[bv.id] = r.mine; store.set('mtl:bv:' + slug, m); if (r.fresh) bv.counts[+d.bv]++; delete drawn['[data-p=baton]']; paintContest(); toast('Picked') }
    catch (x) { toast(x.message, true); busy(b, false) }
    return;
  }
  if (d.vote) {
    busy(b, true);
    try { const r = await LS({ a: 'vote', fid: d.vote, d: deviceId() }); voted.add(d.vote); if (st && st.f === d.vote) st.fv = r.v; for (const k of Object.keys(drawn)) delete drawn[k]; paint(); if (r.held) toast('Your vote is in. A lot of votes came from this connection, so the host looks at these first'); else if (info.kind !== 'contest') toast('Voted') }
    catch (x) { toast(x.message, true); busy(b, false) }
  }
}
function onChange(e) { if (e.target.matches('[data-x=duck]')) { duck = e.target.checked; duckStream(D.playing()) } }
// the energy bar: the crowd's level from the server, plus your own taps right away
function paintEnergy() {
  const bar = pane && pane.querySelector('[data-p=enbar]'); if (!bar) return;
  const lvl = Math.min(1, Math.max((st && st.en) || 0, 0) + boost), pct = Math.round(lvl * 100);
  bar.style.width = pct + '%';
  const p = pane.querySelector('[data-p=enpct]'); if (p) p.textContent = pct + '%';
  const bm = pane.querySelector('[data-p=boom]'); if (bm) bm.classList.toggle('on', Date.now() < boomUntil);
}
async function sendTaps() {
  if (!taps || sending || !st || st.m !== 'flip') return;
  const n = Math.min(15, taps); taps -= n; sending = true;
  try { const r = await LS({ a: 'energy', n }); if (r && typeof r.en === 'number' && st) { st.en = r.en; if (r.px) { boomUntil = Date.now() + 4000 } } } catch { }
  finally { sending = false }
}
setInterval(() => { if (info && info.kind === 'contest' && st && (st.nx || st.last || st.sr)) { line(); const c = pane && pane.querySelector('[data-p=lcleft]'); if (c && st.last) c.textContent = Math.max(0, Math.ceil((st.last.until - Date.now() - off) / 1000)) } }, 500);
setInterval(() => { if (boost > 0) { boost = Math.max(0, boost - 0.01); paintEnergy() } const l = pane && pane.querySelector('[data-p=bvleft]'); if (l && st && st.bv) l.textContent = Math.max(0, Math.ceil((st.bv.end - Date.now() - off) / 1000)) }, 150);
setInterval(sendTaps, 1200);
function onInput(e) { if (e.target.matches('[data-p=seek]')) { const p = +e.target.value || 0; if (D.playing()) D.playFrom(p, myMix); else { D.playFrom(p, myMix); D.pause() } paintPos() } }
function raise() {
  modal(`<h3>Raise your hand</h3><p class='steel'>Ask the producer anything about the track. When they pick you, your question goes on screen.</p>
    <form id='hf'><label class='field'><span>Your question, if you have one</span><textarea name='q' maxlength='140' placeholder='How do you get the 808 to hit on phone speakers?'></textarea></label><button class='btn primary block'>Raise my hand</button><p class='err'></p></form>`, {
    onOpen: (m, close) => m.querySelector('#hf').addEventListener('submit', async ev => {
      ev.preventDefault(); const f = ev.target, b = f.querySelector('button'); busy(b, true);
      try { await LS({ a: 'hand', q: f.q.value }); close(); toast('Your hand is up'); await loadInfo() }
      catch (x) { f.querySelector('.err').textContent = x.message; busy(b, false) }
    })
  });
}
async function onSubmit(e) {
  const f = e.target; if (f.dataset.f !== 'flip') return; e.preventDefault();
  const file = f.file.files && f.file.files[0], b = f.querySelector('button'), say = t => { const s = f.querySelector('[data-p=up]'); if (s) s.textContent = t };
  if (f.dj && !f.dj.value.trim()) return say('Add your DJ name.');
  if (!f.title.value.trim()) return say('Give it a name.');
  if (!file) return say('Pick the file first.');
  if (file.size > 200 * 1024 * 1024) return say('That file is over 200 MB. Save it as an MP3 and it will fit.');
  if (!f.rights.checked) return say('Tick the box to send it.');
  say('');
  busy(b, true);
  try {
    const r = await LS({ a: 'flip', title: f.title.value, rights: f.rights.checked, ...(f.dj ? { dj: f.dj.value } : {}) });
    await new Promise((res, rej) => {
      const x = new XMLHttpRequest(); x.open('PUT', r.url);
      x.upload.onprogress = ev => { if (ev.lengthComputable) say(`${Math.round(ev.loaded / ev.total * 100)}% sent`) };
      x.onload = () => x.status < 300 ? res() : rej(new Error('The upload stopped. Try again.'));
      x.onerror = () => rej(new Error('The upload stopped. Check your connection and try again.'));
      x.send(file);
    });
    toast('All of it arrived. It’s in once it says so here');
    await loadInfo();
  } catch (x) { say(x.message); busy(b, false); if (x.data && x.data.apply) loadInfo() }
}

/* ---------- start ---------- */
let started = false;
function start() {
  if (started || !slug || !$('.watch .tabs', app)) return;
  started = true;
  loadInfo().then(() => {
    if (!info || !info.lesson) return;
    every(2000, poll);                                        // the shared state (cached at the edge), slower on a weak signal
    every(20000, loadInfo, 2);                                // my hand, my flip, and the clock
    setInterval(() => { if (pane && !pane.classList.contains('hidden')) paintPos() }, 1000);
  });
}
new MutationObserver(() => { if (!started) start(); else if (info && info.lesson && (!tab || !tab.isConnected)) { mount(); paint() } }).observe(app, { childList: true, subtree: true });
start();
