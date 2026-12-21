// Production lessons on the watch page (/watch/SLUG): a "🎓 Lesson" tab beside Chat and Crowd, for ticket holders.
//   - The stems on your own phone: follow the producer's mix (in sync with everyone) or make your own (solo, mute, scrub).
//   - ✋ Ask: raise a hand with a question; when the producer picks you, you're in the chair.
//   - The stem pack to download, and your flip to send in before the deadline.
//   - On a flip night: each flip plays on every phone at once, and you vote 🔥 for the one playing.
//   - In a mix competition: the same, for each entry (a mix on every phone, or a DJ live on the stream), and you can enter yours.
//     The Handoff: a blind round (Mix #1, #2… and the big reveal of who made it), the baton vote (pick the track the DJ on stage
//     lands on and the next DJ opens with), the judges' scores flipping up, and the energy meter: tap ⚡ with the crowd, and when
//     it maxes out the pyro goes off in the VR venue.
// Sits beside watch.js like cams.js and keep.js; the server side is api/lesson.js.
import { $, $$, api, esc, toast, store, busy, modal, every } from './common.js';
import { ic } from './icons.js';
import { deck, offsetFrom, mmss } from './lessonplay.js';

const slug = decodeURIComponent(location.pathname.split('/')[2] || new URLSearchParams(location.search).get('show') || '');
const app = $('#app');
const ticket = () => store.get('mtl:pass:' + slug);
const hostTok = () => store.get('mtl:admin');
const asHost = () => !!hostTok() && !ticket();
const LS = body => api('/api/lesson', { slug, pass: (ticket() || {}).pass, ...body }, asHost() ? { headers: { 'x-admin': hostTok() } } : {});
const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let info = null, st = null, off = 0, tab = null, pane = null, on = false, mine = false, myMix = {}, duck = !IOS, ducked = null, voted = new Set();
let taps = 0, boost = 0, sending = false, lastPx = 0, boomUntil = 0;
const bvPick = id => (store.get('mtl:bv:' + slug) || {})[id];
const css = document.createElement('style');
css.textContent = `
.lsen { margin-top: 12px; }
.lsen .enrow { display: flex; align-items: center; gap: 10px; }
.lsen .enbar { position: relative; flex: 1; height: 14px; border-radius: 2px; background: var(--panel3, #1d2025); overflow: hidden; }
.lsen .enbar i { position: absolute; inset: 0 auto 0 0; width: 0; border-radius: 2px; background: linear-gradient(90deg, var(--gold), #ff7a1a 60%, var(--live)); transition: width .25s ease; }
.lsen .enpct { flex: none; min-width: 44px; text-align: right; font: 400 18px/1 var(--display); font-variant-numeric: tabular-nums; }
.lsen .hype { margin-top: 10px; width: 100%; min-height: 56px; font-size: 18px; touch-action: manipulation; user-select: none; -webkit-user-select: none; }
.lsen .boom { display: none; margin-top: 10px; padding: 10px 12px; border-radius: var(--r); text-align: center; font: 400 20px/1.1 var(--display); text-transform: uppercase; letter-spacing: .03em; background: linear-gradient(90deg, rgba(255,122,26,.25), rgba(230,43,76,.25)); border: 1px solid rgba(255,122,26,.6); }
.lsen .boom.on { display: block; animation: lsBoom .6s ease-out; }
@keyframes lsBoom { 0% { transform: scale(.85); opacity: 0 } 60% { transform: scale(1.04); opacity: 1 } 100% { transform: scale(1) } }
.lsbaton .chips { display: grid; gap: 8px; grid-template-columns: 1fr; }
.lsbaton .chips button { display: flex; justify-content: space-between; align-items: center; min-height: 48px; padding: 0 14px; text-align: left; }
.lsbaton .chips button.mine { border-color: var(--vip, var(--gold)); box-shadow: 0 0 0 1px var(--vip, var(--gold)); }
.lsrv { margin: 0 0 12px; padding: 16px; border-radius: var(--r); text-align: center; background: radial-gradient(circle at 50% 0%, rgba(217,185,120,.25), rgba(217,185,120,.04) 70%); border: 1px solid rgba(217,185,120,.5); }
.lsrv small { display: block; font: 600 12px/1 var(--body); letter-spacing: .16em; text-transform: uppercase; color: var(--steel); }
.lsrv b { display: block; margin-top: 8px; font: 400 34px/1 var(--display); text-transform: uppercase; animation: lsBoom .7s .3s ease-out both; }
.lssr { margin: 0 0 12px; padding: 14px; border-radius: var(--r); background: var(--panel2, #15171b); border: 1px solid var(--line2, #2a2e34); }
.lssr .pads { display: grid; grid-template-columns: repeat(auto-fit, minmax(74px, 1fr)); gap: 8px; margin: 10px 0; }
.lssr .pad { padding: 10px 6px; border-radius: var(--r); text-align: center; background: #f4f4f2; color: #0b0c0e; animation: lsPad .5s ease-out both; }
.lssr .pad b { display: block; font: 400 30px/1 var(--display); }
.lssr .pad small { display: block; margin-top: 4px; font: 600 11px/1.1 var(--body); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lssr .tot { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; font-size: 14px; animation: lsPad .5s ease-out both; }
.lssr .tot b { font: 400 30px/1 var(--display); color: var(--vip, var(--gold)); }
@keyframes lsPad { from { transform: rotateX(90deg); opacity: 0 } to { transform: none; opacity: 1 } }`;
document.head.appendChild(css);
const drawn = {};
const flipsOnly = () => info && (info.night || info.kind === 'contest');   // one track at a time, played for everyone
const SPLIT = w => w >= 0.95 ? 'the judges decide' : w <= 0.05 ? 'the crowd decides' : `judges ${Math.round(w * 100)}%, crowd ${Math.round((1 - w) * 100)}%`;
const part = (sel, html) => { const el = pane && pane.querySelector(sel); if (!el || drawn[sel] === html) return; drawn[sel] = html; el.innerHTML = html };
const D = deck({ onPlaying: p => duckStream(p) });

/* ---------- the stream steps back while the stems play (not on iPhone: its video volume can't be changed) ---------- */
function duckStream(p) {
  const pl = $('#player mux-player') || $('#player video');
  if (!pl) return;
  if (p && duck && ducked === null) { ducked = pl.volume; try { pl.volume = Math.min(ducked, 0.25) } catch { } }
  else if ((!p || !duck) && ducked !== null) { try { pl.volume = ducked } catch { } ducked = null }
}

/* ---------- data ---------- */
async function loadInfo() {
  if (!ticket() && !asHost()) return;
  try { const t0 = Date.now(), r = await LS({ a: 'info' }); off = offsetFrom(t0, r); info = r; if (r.lesson) { st = r.st; mount(); paint(); follow() } }
  catch (e) { if (e.status === 401) info = null }
}
async function poll() {
  if (!info || !info.lesson) return;
  const r = await fetch('/api/lesson?a=st&slug=' + encodeURIComponent(slug)).then(x => x.ok ? x.json() : null).catch(() => null);
  if (!r) return;
  const was = st; st = r;
  if (!was || was.r !== r.r) { follow(); paint(); if (r.m && r.p && (!was || !was.p || was.m !== r.m) && !on) nudge() }
  else { paintPos(); if (flipsOnly() && r.fv !== undefined) { const v = pane && pane.querySelector('[data-p=fv]'); if (v) v.textContent = r.fv } if (info.kind === 'contest') paintContest() }   // votes, energy and the baton count keep coming in
}
function nudge() {
  if (tab && !tab.classList.contains('on')) toast(st.m === 'flip' ? (info.kind === 'contest' ? 'An entry is on. Open the Contest tab to vote.' : 'A flip is playing. Open the Flip night tab and turn on the sound.') : 'The producer is playing the stems. Open the Lesson tab to hear them on your phone.');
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
  on = true;
  if (flipsOnly()) { if (st && st.m === 'flip' && st.fu) D.tracks([{ id: st.f, u: st.fu, d: st.fd }]) } else D.tracks(stems());
  D.unlock(); follow(); paint();
  if (b) toast(info.kind === 'contest' ? 'Sound on. Each mix plays here as it plays for everyone.' : info.night ? 'Sound on. Each flip plays here as it plays for everyone.' : 'Stems on. You hear the producer\'s mix; tap a stem to make your own.');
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
  tab.innerHTML = (info.kind === 'contest' ? ic('trophy') + 'Contest' : info.night ? ic('flame') + 'Flip night' : ic('cap') + 'Lesson') + `<span class='lsdot' hidden></span>`;
  if (!pane || !pane.isConnected) {
    pane = document.createElement('div'); pane.className = 'pane hidden'; pane.id = 'pane-lesson';
    pane.innerHTML = `<div class='crowdpane' style='overflow:auto'>${info.kind === 'contest' ? `<h3 style='margin:0 0 8px' data-p='ct'></h3><div data-p='rvl'></div><div data-p='sr'></div><div data-p='now'></div><div data-p='energy'></div><div data-p='baton'></div><div data-p='win'></div><div data-p='sound'></div><div data-p='pack'></div><div data-p='flip'></div><p class='fine' data-p='how'></p>`
      : info.night ? `<div data-p='now'></div><div data-p='win'></div><div data-p='sound'></div>`
      : `<h3 style='margin:0 0 6px'>${ic('headphones')}The stems</h3><div data-p='sound'></div><div data-p='deck'></div>
        <div class='sep'></div><h3 style='margin:0 0 6px'>${ic('hand')}Ask the producer</h3><div data-p='hand'></div>
        <div data-p='pack'></div><div data-p='flip'></div>`}</div>`;
    pane.addEventListener('click', onClick); pane.addEventListener('change', onChange); pane.addEventListener('input', onInput); pane.addEventListener('submit', onSubmit);
    side.appendChild(pane); for (const k of Object.keys(drawn)) delete drawn[k];
  }
  const bar = $('#sessBar b'); if (bar && info.kind !== 'contest' && bar.textContent !== (info.night ? 'FLIP NIGHT' : 'PRODUCTION LESSON')) {
    bar.textContent = info.night ? 'FLIP NIGHT' : 'PRODUCTION LESSON';
    const sub = bar.nextElementSibling; if (sub) sub.textContent = info.night ? 'Fans\u2019 flips, played live and voted on' : 'Learn how this track was made, live from the studio';
  }
}
function paint() {
  if (!pane || !info) return;
  const live = st && st.m && st.p, dot = tab && tab.querySelector('.lsdot'); if (dot) dot.hidden = !live;
  if (info.kind === 'contest') { paintContest(); return }
  if (info.night) {
    part('[data-p=now]', st && st.m === 'flip' && st.f ? `<div class='lsnow'><small class='steel'>NOW PLAYING</small><b>${esc(st.ft)}</b><span class='steel'>by ${esc(st.fn)} · ${ic('flame')}<span data-p='fv'>${st.fv || 0}</span></span>
        <div style='margin-top:10px'><button type='button' class='btn sm ${voted.has(st.f) ? '' : 'primary'}' data-vote='${esc(st.f)}' ${voted.has(st.f) ? 'disabled' : ''}>${voted.has(st.f) ? ic('flame') + 'Voted' : ic('flame') + 'Vote for this flip'}</button></div></div>`
      : `<p class='muted'>Flip night: when the producer plays a flip, it shows here and plays on your phone. Vote ${ic('flame')}for your favorites.</p>`);
    part('[data-p=win]', st && st.w ? `<div class='lswin'>${ic('trophy')}<b>${esc(st.w.t)}</b> by ${esc(st.w.n)} won flip night</div>` : '');
    part('[data-p=sound]', on ? `<p class='fine'>Sound is on: flips play here as they play for everyone.</p>` : `<button type='button' class='btn block primary' data-x='on'>${ic('sound')}Turn on the sound</button><p class='fine'>Each flip plays on your phone at the same moment as everyone else's.</p>`);
    return;
  }
  const ss = info.stems || [];
  part('[data-p=sound]', !ss.length ? `<p class='muted small'>The producer hasn't added stems yet.</p>`
    : on ? `<div class='chips' role='radiogroup'><button type='button' data-mode='follow' class='${mine ? '' : 'on'}'>Follow the producer</button><button type='button' data-mode='mine' class='${mine ? 'on' : ''}'>My own mix</button></div>`
    : `<button type='button' class='btn block primary' data-x='on'>${ic('headphones')}Turn on the stems</button><p class='fine'>Hear each part of the track on your phone: follow the producer's mix as they explain it, or solo and mute the stems yourself.</p>`);
  const mix = mine ? myMix : (st && st.m === 'stems' && st.mix) || {};
  part('[data-p=deck]', !on || !ss.length ? '' : `<div class='chips'>${ss.map(t => `<button type='button' data-stem='${esc(t.id)}' class='${mix[t.id] === 0 ? 'mute' : 'on'}'>${esc(t.t)}</button>`).join('')}</div>
    ${mine ? `<input type='range' class='lsseek' data-p='seek' min='0' max='${Math.ceil(D.length()) || 1}' step='1' value='${Math.floor(D.position())}' aria-label='Scrub'>
      <div class='lsrow'><button type='button' class='btn sm primary' data-x='${D.playing() ? 'pause' : 'play'}'>${D.playing() ? ic('pause') + 'Pause' : ic('play') + 'Play'}</button><span class='lspos' data-p='pos'></span></div>`
    : `<p class='small steel' data-p='pos' style='margin:4px 0 0'></p>`}
    ${IOS ? '' : `<label class='check' style='margin-top:10px'><input type='checkbox' data-x='duck' ${duck ? 'checked' : ''}><span>Turn the stream down while the stems play</span></label>`}`);
  const h = info.hand;
  part('[data-p=hand]', h ? (h.chair ? `<div class='lswin'>${ic('cap')}<b>You're in the chair!</b> ${h.q ? 'Your question is on screen.' : 'Ask yours in chat.'}</div><button type='button' class='btn sm ghost' data-x='lower'>Done</button>`
      : `<p class='small'>${ic('hand')}Your hand is up${h.n ? ` · #${h.n} in line` : ''}${h.q ? `<br><span class='steel'>"${esc(h.q)}"</span>` : ''}</p><button type='button' class='btn sm ghost' data-x='lower'>Lower my hand</button>`)
    : `<button type='button' class='btn' data-x='hand'>${ic('hand')}Raise my hand</button><p class='fine'>Add your question. When the producer picks you, it goes on screen and you're in the chair.</p>`);
  part('[data-p=pack]', info.pack ? `<div class='sep'></div><h3 style='margin:0 0 6px'>${ic('down')}Stem pack</h3><a class='btn' href='${esc(info.pack)}' target='_blank' rel='noopener'>Download the stem pack</a>` : '');
  const f = info.flip, dl = info.deadline ? new Date(info.deadline + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : '';
  part('[data-p=flip]', !info.pack && !ss.length ? '' : `<div class='sep'></div><h3 style='margin:0 0 6px'>${ic('repeat')}Flip it</h3>
    ${f ? `<p class='small'>Your flip: <b>${esc(f.title)}</b> · ${f.ok ? ic('check') + 'in' : f.err ? ic('alert') + 'the upload failed, send it again' : 'processing…'}</p>` : ''}
    ${info.open ? `<p class='fine' style='margin:0 0 8px'>Make your own version with the stems${dl ? ` and send it in by ${esc(dl)}` : ''}. The best ones get played live at a flip night.</p>
      <form data-f='flip'><label class='field'><span>Title</span><input type='text' name='title' maxlength='60' placeholder='My flip' required></label>
        <label class='field'><span>Your flip (MP3, WAV or M4A)</span><input name='file' type='file' accept='audio/*,.wav,.mp3,.m4a,.aif,.aiff,.flac' required></label>
        <label class='check'><input type='checkbox' name='rights' required><span>I made this flip and it's OK to play it live</span></label>
        <button class='btn sm primary'>${f ? 'Replace my flip' : 'Send my flip'}</button><p class='small steel' data-p='up'></p></form>`
      : `<p class='fine'>Flips are closed.</p>`}`);
  paintPos();
}
function paintContest() {
  const now = st && st.m === 'flip' && st.f, ct = info.title || 'The competition', mineE = info.flip, t = Date.now() + off;
  part('[data-p=ct]', `${ic('trophy')}${esc(ct)}`);
  // the blind round's reveal, and the judges' scores flipping up
  part('[data-p=rvl]', st && st.rvl ? `<div class='lsrv'><small>${ic('hidden')}Mix #${st.rvl.num} was…</small><b>${esc(st.rvl.n)}</b></div>` : '');
  part('[data-p=sr]', st && st.sr ? `<div class='lssr'><small class='steel'>${ic('chart')}THE SCORES · ${esc(st.sr.n)}</small><div class='pads'>${st.sr.js.map((j, i) => `<div class='pad' style='animation-delay:${0.2 + i * 0.7}s'><b>${j.v == null ? '–' : j.v}</b><small>${esc(j.n)}</small></div>`).join('')}</div>
      <div class='tot' style='animation-delay:${0.4 + st.sr.js.length * 0.7}s'><span>Crowd ${st.sr.crowd} · #${st.sr.rank} of ${st.sr.of}</span><b>${st.sr.total}</b></div></div>` : '');
  part('[data-p=now]', now ? `<div class='lsnow'><small class='steel'>${st.live ? 'ON NOW · LIVE ON THE STREAM' : 'NOW PLAYING'}</small><b>${esc(st.fn)}</b><span class='steel'>${st.live || st.blind ? '' : esc(st.ft) + ' · '}${ic('flame')}<span data-p='fv'>${st.fv || 0}</span></span>
      ${st.blind ? `<p class='fine' style='margin:6px 0 0'>${ic('hidden')}Blind round: who made it is revealed after the judges score.</p>` : ''}
      <div style='margin-top:10px'><button type='button' class='btn sm ${voted.has(st.f) ? '' : 'primary'}' data-vote='${esc(st.f)}' ${voted.has(st.f) ? 'disabled' : ''}>${voted.has(st.f) ? ic('flame') + 'Voted' : ic('flame') + 'Vote for this one'}</button></div></div>`
    : `<p class='muted'>When an entry is on, it shows here. Vote ${ic('flame')}for the ones you love.</p>`);
  // the energy meter: tap with the crowd. When it maxes out, the pyro goes off in the VR venue
  if (st && st.px && st.px !== lastPx) { if (lastPx && t - st.px < 10000) boomUntil = Date.now() + 4000; lastPx = st.px }
  part('[data-p=energy]', now ? `<div class='lsen'><div class='enrow'><small class='steel'>${ic('energy')}CROWD ENERGY</small><div class='enbar'><i data-p='enbar'></i></div><span class='enpct' data-p='enpct'>0%</span></div>
      <button type='button' class='btn primary hype' data-x='hype'>${ic('energy')}Hype it</button><div class='boom' data-p='boom'>${ic('flame')}Maxed out! The pyro is going off in the VR venue</div></div>` : '');
  paintEnergy();
  // the baton vote
  const bv = st && st.bv, pick = bv ? bvPick(bv.id) : undefined, total = bv ? bv.counts.reduce((a, b) => a + b, 0) : 0;
  part('[data-p=baton]', !bv ? '' : bv.done ? (bv.win ? `<div class='lswin'>${ic('music')}The baton: <b>${esc(bv.win)}</b><br><small class='steel'>The DJ on stage lands on it, and the next DJ opens with it.</small></div>` : '')
    : `<div class='lswin lsbaton'><b>${ic('music')}Pick the baton</b><p class='fine' style='margin:4px 0 8px'>The DJ on stage has to land on it, and the next DJ opens with it. <span data-p='bvleft'>${Math.max(0, Math.ceil((bv.end - t) / 1000))}</span>s left.</p>
      <div class='chips'>${bv.opts.map((o, i) => `<button type='button' data-bv='${i}' class='${pick === i ? 'mine' : ''}' ${pick !== undefined ? 'disabled' : ''}><span>${esc(o)}</span><span class='steel'>${total ? Math.round(bv.counts[i] / total * 100) + '%' : ''}</span></button>`).join('')}</div></div>`);
  part('[data-p=win]', st && st.w ? `<div class='lswin'>${ic('trophy')}<b>${esc(st.w.n)}</b>${st.w.live ? '' : ` with ${esc(st.w.t)}`} won ${esc(st.w.c || ct)}</div>` : '');
  part('[data-p=sound]', now && st.live ? `<p class='fine'>This DJ is live on the stream above.</p>`
    : on ? `<p class='fine'>Sound is on: each mix plays here as it plays for everyone.</p>` : `<button type='button' class='btn block primary' data-x='on'>${ic('sound')}Turn on the sound</button><p class='fine'>Each uploaded mix plays on your phone at the same moment as everyone else's.</p>`);
  part('[data-p=pack]', info.pack ? `<div class='sep'></div><h3 style='margin:0 0 6px'>${ic('down')}Contest pack</h3><a class='btn' href='${esc(info.pack)}' target='_blank' rel='noopener'>Download the contest pack</a>` : '');
  const dl = info.deadline ? new Date(info.deadline + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : '';
  part('[data-p=flip]', !info.open && !mineE ? '' : `<div class='sep'></div><h3 style='margin:0 0 6px'>${ic('headphones')}Enter the competition</h3>
    ${mineE ? `<p class='small'>Your entry: <b>${esc(mineE.title)}</b> · ${mineE.ok ? ic('check') + 'in' : mineE.err ? ic('alert') + 'the upload failed, send it again' : 'processing…'}</p>` : ''}
    ${info.open ? `<p class='fine' style='margin:0 0 8px'>Send in your mix${dl ? ` by ${esc(dl)}` : ''}. It gets played for the crowd and the judges.</p>
      <form data-f='flip'><label class='field'><span>DJ name</span><input type='text' name='dj' maxlength='30' value='${esc((mineE && mineE.n) || (info.me && info.me.n) || '')}' required></label>
        <label class='field'><span>Mix title</span><input type='text' name='title' maxlength='60' placeholder='My mix' required></label>
        <label class='field'><span>Your mix (MP3, WAV or M4A)</span><input name='file' type='file' accept='audio/*,.wav,.mp3,.m4a,.aif,.aiff,.flac' required></label>
        <label class='check'><input type='checkbox' name='rights' required><span>This is my mix and it's OK to play it live</span></label>
        <button class='btn sm primary'>${mineE ? 'Replace my entry' : 'Enter my mix'}</button><p class='small steel' data-p='up'></p></form>` : `<p class='fine'>Entries are closed.</p>`}`);
  part('[data-p=how]', `How the winner is picked: ${SPLIT(info.weight == null ? 0.5 : info.weight)}. Your ${ic('flame')}votes are the crowd's part.`);
}
function paintPos() {
  const el = pane && pane.querySelector('[data-p=pos]'); if (!el) return;
  if (mine) { el.textContent = `${mmss(D.position())} / ${mmss(D.length())}`; const sk = pane.querySelector('[data-p=seek]'); if (sk && document.activeElement !== sk) sk.value = Math.floor(D.position()); return }
  el.textContent = st && st.m === 'stems' ? (st.p ? `Playing with the producer · ${mmss((Date.now() + off - st.at) / 1000)}` : `The producer paused at ${mmss(st.pos)}`) : 'Waiting for the producer to play the stems…';
}

/* ---------- taps ---------- */
async function onClick(e) {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.x === 'on') return soundOn(b);
  if (d.mode) {
    mine = d.mode === 'mine';
    if (mine) { myMix = { ...((st && st.m === 'stems' && st.mix) || {}) }; D.tracks(stems()); const at = st && st.m === 'stems' ? (st.p ? (Date.now() + off - st.at) / 1000 : st.pos) : 0; if (st && st.p && st.m === 'stems') D.playFrom(at, myMix); else { D.playFrom(at, myMix); D.pause() } }
    else follow();
    return paint();
  }
  if (d.stem) {
    if (!mine) { mine = true; myMix = { ...((st && st.m === 'stems' && st.mix) || {}) }; const at = st && st.m === 'stems' ? (st.p ? (Date.now() + off - st.at) / 1000 : st.pos) : 0; D.tracks(stems()); D.playFrom(at, myMix); if (!(st && st.p && st.m === 'stems')) D.pause(); toast('Your own mix. Tap Follow the producer to go back.') }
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
    try { const r = await LS({ a: 'vote', fid: d.vote }); voted.add(d.vote); if (st) st.fv = r.v; for (const k of Object.keys(drawn)) delete drawn[k]; paint(); toast('Voted') }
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
setInterval(() => { if (boost > 0) { boost = Math.max(0, boost - 0.01); paintEnergy() } const l = pane && pane.querySelector('[data-p=bvleft]'); if (l && st && st.bv) l.textContent = Math.max(0, Math.ceil((st.bv.end - Date.now() - off) / 1000)) }, 150);
setInterval(sendTaps, 1200);
function onInput(e) { if (e.target.matches('[data-p=seek]')) { const p = +e.target.value || 0; if (D.playing()) D.playFrom(p, myMix); else { D.playFrom(p, myMix); D.pause() } paintPos() } }
function raise() {
  modal(`<h3>${ic('hand')}Raise your hand</h3><p class='steel'>Ask the producer anything about the track. When they pick you, your question goes on screen.</p>
    <form id='hf'><label class='field'><span>Your question (optional)</span><textarea name='q' maxlength='140' placeholder='How do you get the 808 to hit on phone speakers?'></textarea></label><button class='btn primary block'>Raise my hand</button><p class='err'></p></form>`, {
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
  if (!file) return toast(info.kind === 'contest' ? 'Pick your mix file.' : 'Pick your flip file.', true);
  if (file.size > 200 * 1024 * 1024) return toast('That file is too big (200 MB most). Try an MP3.', true);
  busy(b, true);
  try {
    const r = await LS({ a: 'flip', title: f.title.value, rights: f.rights.checked, ...(f.dj ? { dj: f.dj.value } : {}) });
    await new Promise((res, rej) => {
      const x = new XMLHttpRequest(); x.open('PUT', r.url);
      x.upload.onprogress = ev => { if (ev.lengthComputable) say(`Uploading ${Math.round(ev.loaded / ev.total * 100)}%`) };
      x.onload = () => x.status < 300 ? res() : rej(new Error('The upload stopped. Try again.'));
      x.onerror = () => rej(new Error('The upload stopped. Check your connection and try again.'));
      x.send(file);
    });
    toast(info.kind === 'contest' ? 'You\'re entered. It shows here once it finishes processing.' : 'Your flip is in. It shows here once it finishes processing.');
    await loadInfo();
  } catch (x) { toast(x.message, true); say(''); busy(b, false) }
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
