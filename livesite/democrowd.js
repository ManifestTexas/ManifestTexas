// The crowd's side of a DJ competition (/demo/crowd), for anyone, no ticket: a night that runs by itself in about two minutes. The line under the picture
// and the Contest tab are the real ones (contest.js), the mixes come through the real player (lessonplay.js), and the sums are the real sums (lib/score.js:
// half the judges' average, half the share of the room that voted). Only the people are made up. Nothing is sent and nothing is saved.
//   walk in -> a set plays, you vote -> last call -> the scores turn over and you find out who it was -> after three, the winner
import { $, esc } from './common.js';
import { row, pane, HOW } from './contest.js';
import { deck } from './lessonplay.js';
import { bigName } from './bigname.js';

const HERE = 214, r2 = x => Math.round(x * 100) / 100, JUDGES = ['Tess', 'Omar', 'Lena'];
const SETS = () => [
  { id: 's1', num: 1, n: 'Glass Elevator', ft: 'After Hours', u: '/media/rehearsal-1c.m4a', d: 26, js: [7, 8, 8], like: .72 },
  { id: 's2', num: 2, n: 'Nora Quill', ft: 'Ninth Street', u: '/media/rehearsal-2c.m4a', d: 17, js: [8, 9, 7], like: .66 },
  { id: 's3', num: 3, n: 'Velvet Static', ft: 'Last Train', u: '/media/rehearsal-3c.m4a', d: 27, js: [9, 8, 9], like: .81 }
].map(s => ({ ...s, v: 0, mine: 0, sc: null }));
// who says what, and how many seconds into it. {n} is the set's name on the screens
const SAYS = {
  door: [[1, 'ava', 'Ava', 'made it'], [2.4, 'marcus', 'Marcus', 'who’s up first?']],
  s1: [[3, 'nia', 'Nia', 'ok this one’s smooth'], [7, 'jay', 'Jay', 'volume up'], [12, 'ava', 'Ava', 'voted'], [18, 'marcus', 'Marcus', 'my whole living room is dancing']],
  s2: [[2.5, 'jay', 'Jay', 'oh this is different'], [7, 'nia', 'Nia', 'those bells'], [12, 'marcus', 'Marcus', 'harder to call than I thought']],
  s3: [[3, 'ava', 'Ava', 'HERE we go'], [8, 'jay', 'Jay', 'tap the energy, everybody'], [14, 'nia', 'Nia', 'this is the one for me'], [20, 'marcus', 'Marcus', 'voted for two of them, no shame']],
  scores: [[4.5, 'nia', 'Nia', 'the judges heard it too'], [7.5, 'jay', 'Jay', 'so THAT’s who it was']],
  win: [[2, 'ava', 'Ava', 'deserved'], [4, 'marcus', 'Marcus', 'same time next month?']]
};

const app = $('#app');
app.innerHTML = `<div class='dc-top'><div class='dn-s'><img src='/assets/img/room/judges-w1.webp' alt=''><div class='dn-c' aria-live='polite'></div><small></small><button type='button' class='dc-sk' data-x='skip' hidden>Skip ahead</button></div><div id='dcRow'></div></div>
  <div id='dcDoor'><span class='tag'>Sample</span><h1>You’re in the crowd</h1><p>A DJ competition the way a fan sees it, on your own phone. Three mixes play, you vote for the ones you like, and the judges’ scores turn over. It takes about two minutes, and the people are made up.</p>
    <button type='button' class='btn primary block' data-x='in'>Walk in</button><p class='fine'>Turn your sound on. The first mix eases in.</p></div>
  <div id='dcIn' hidden><div class='tabs' role='tablist'><button type='button' class='on' data-tab='c'>Contest</button><button type='button' data-tab='t'>Chat <span class='n' data-p='n' hidden></span></button></div>
    <div data-pane='c' class='lsp'>${['win', 'now', 'last', 'rvl', 'sr', 'energy', 'sound'].map(p => `<div data-p='${p}'></div>`).join('')}<p class='lsp-how'>${HOW(.5)}</p></div>
    <div data-pane='t' hidden><div class='dc-ch' data-p='chat' role='log' aria-live='polite'></div><form class='dc-f'><input type='text' name='t' maxlength='200' placeholder='Say something' aria-label='Say something' autocomplete='off'><button class='btn'>Send</button></form></div></div>
  <div class='dn-e' id='dcEnd' hidden><h2>That’s the crowd’s side</h2><p>On a real night this is the show’s own page, with the live picture on top. The scores and the winner reach every phone, the venue’s screen and the VR room at the same moment.</p><div class='i-go'><button type='button' class='btn primary' data-x='again'>Again</button><a class='btn' href='/compete'>See the next competition</a><a class='btn' href='/judge/demo'>Take a judge’s seat</a><a class='btn' href='/demo/night'>Run the night</a></div></div>`;

let sets, st, voted, phase, i, t0, lines, unread, energy, boost, heard, on = false, gone = 0, hid = 0, tab = 'c', drawn = {}, was = '', loop = null;
const clock = () => (hid || Date.now()) - gone, into = () => (clock() - t0) / 1000;   // it waits while the phone is on something else
const D = deck({ onBlocked: () => { if (on) { on = false; D.stop(); draw() } } });
const part = (k, h) => { const el = app.querySelector(`[data-p=${k}]`); if (el && drawn[k] !== h) { drawn[k] = h; el.innerHTML = h } };
const X = () => ({ st, info: {}, t: clock(), voted, title: 'The sample night', over: false }), said = s => st.told.has(s.id) ? s.n : 'Mix #' + s.num;

function fresh() { sets = SETS(); st = { m: '', f: '', told: new Set() }; voted = new Set(); lines = []; unread = 0; energy = .3; boost = 0; heard = new Set(); i = -1; go('door') }
function go(p) {
  phase = p; t0 = clock(); const s = sets[i];
  if (p === 'next') { i++; const n = sets[i]; st = { ...st, m: '', f: '', sr: null, last: null, nx: { f: n.id, n: said(n), at: t0 + 4000 } } }
  if (p === 'set') st = { ...st, m: 'flip', f: s.id, fn: said(s), blind: 1, num: s.num, p: 1, at: t0, fu: s.u, fd: s.d, fv: 0, nx: null, rvl: null };
  if (p === 'call') st = { ...st, m: '', f: '', p: 0, last: { f: s.id, n: said(s), until: t0 + 7000 } };
  if (p === 'scores') {
    s.v = Math.round(HERE * s.like) + s.mine; s.sc = r2(s.js.reduce((a, x) => a + x, 0) / s.js.length * .5 + s.v / (HERE + 1) * 5); const done = sets.filter(x => x.sc !== null);
    st = { ...st, m: '', f: '', p: 0, last: null, sr: { fid: s.id, n: said(s), js: s.js.map((v, k) => ({ n: JUDGES[k], v })), total: s.sc, rank: 1 + done.filter(x => x.sc > s.sc).length, of: done.length, v: s.v, h: HERE + 1, at: t0 } };
  }
  if (p === 'win') { const all = sets.slice().sort((a, b) => b.sc - a.sc); for (const x of sets) st.told.add(x.id); st = { ...st, sr: null, rvl: null, w: { n: all[0].n, t: all[0].ft, c: 'the sample night', all: all.map((x, k) => ({ r: k + 1, n: x.n, s: x.sc })) } }; if (!typing()) tabTo('c') }
  heard = new Set(); play(); draw(); if ((p === 'next' && !i) || (p === 'win' && !typing())) { const m = document.querySelector('.dd-b'); scrollTo({ top: m ? m.offsetHeight + 14 : 0, behavior: 'smooth' }) }
}
const typing = () => document.activeElement === app.querySelector('.dc-f input');
const skip = () => go({ door: 'next', next: 'set', set: 'scores', call: 'scores', scores: i < sets.length - 1 ? 'next' : 'win' }[phase] || 'win');
function play() { if (on && st.m === 'flip') { D.tracks([{ id: st.f, u: st.fu, d: st.fd }]); D.follow({ p: 1, at: st.at }, -gone) } else D.stop() }

function second() {
  if (hid || !st) return; const s = sets[i], t = into();
  if (phase === 'next' && t >= 4) return go('set'); if (phase === 'set' && t >= s.d) return go('call'); if (phase === 'call' && t >= 7) return go('scores'); if (phase === 'scores' && t >= 12) return go(i < sets.length - 1 ? 'next' : 'win');
  if (phase === 'set' || phase === 'call') { s.v = Math.round(HERE * s.like * (phase === 'call' ? .94 + Math.min(1, t / 5) * .06 : .94 * (1 - Math.exp(-t / 6)))) + s.mine; st.fv = s.v }
  if (phase === 'scores' && t > 6 && !st.rvl) { st.told.add(s.id); st.rvl = { num: s.num, n: s.n } }
  if (phase === 'set') { boost = Math.max(0, boost - .02); energy = Math.min(1, Math.max(.12, .3 + t / s.d * .34 + Math.sin(t * .9) * .07 + boost)) }
  for (const l of SAYS[phase === 'set' ? s.id : phase] || []) if (phase !== 'door' && t >= l[0] && !heard.has(l[0])) { heard.add(l[0]); say(l[1], l[2], l[3]) }
  draw();
}
function say(face, n, text, me) { lines.push({ face, n, text, me }); if (lines.length > 40) lines.shift(); if (tab !== 't' && !me) unread++ }

/* ---------- drawing ---------- */
function draw() {
  if (!st) return; const door = phase === 'door', o = pane(X()); $('#dcDoor').hidden = !door; $('#dcIn').hidden = door; $('#dcEnd').hidden = phase !== 'win'; $('.dc-sk').hidden = door || phase === 'win';
  const r = door ? null : row(X()) || (phase === 'next' ? [`<p><small>Up next, <span data-ctcd>${Math.max(1, Math.ceil((st.nx.at - clock()) / 1000))}</span></small><b>${esc(st.nx.n)}</b></p>`, ''] : phase === 'call' ? [`<p><small>The votes are in</small><b>The judges are scoring</b></p>`, ''] : phase === 'scores' && st.rvl ? [`<p><small>Mix #${st.rvl.num} was</small><b>${esc(st.rvl.n)}</b></p>`, ''] : null);
  const h = r ? `<div class='ctrow ${r[1]}' role='status'>${r[0]}</div>` : '', flat = h.replace(/data-ctcd>\d+/, ''); if (drawn.row !== flat) { drawn.row = flat; $('#dcRow').innerHTML = h } else { const c = $('#dcRow [data-ctcd]'), n = /data-ctcd>(\d+)/.exec(h); if (c && n && c.textContent !== n[1]) c.textContent = n[1] }
  for (const k of ['win', 'now', 'last', 'rvl', 'sr']) part(k, o[k].replace(/data-p='fv'>\d+/, "data-p='fv'>")); const fv = app.querySelector('[data-p=fv]'); if (fv) fv.textContent = st.fv || 0;
  part('energy', phase === 'set' ? `<div class='lsp-en'><div class='enrow'><span>Crowd energy</span><b data-p='enpct'></b></div><div class='enbar'><i data-p='enbar'></i></div><button type='button' class='btn block hype' data-x='hype'>Tap to raise it</button><p class='boom' data-p='boom' role='status'>Full. In the VR room, the pyro goes off.</p></div>` : '');
  if (phase === 'set') { app.querySelector('[data-p=enpct]').textContent = Math.round(energy * 100) + '%'; app.querySelector('[data-p=enbar]').style.width = energy * 100 + '%'; app.querySelector('[data-p=boom]').classList.toggle('on', energy > .985) }
  part('sound', phase === 'win' ? '' : `<p class='lsp-snd'>${on ? `Sound is on: each mix plays here in step with everyone. <button type='button' class='linkish' data-x='off'>Turn it off</button>` : `Each mix plays on your phone at the same moment as everyone else’s. <button type='button' class='linkish' data-x='on'>Turn on the sound</button>`}</p>`);
  const k = lines.length + '|' + (lines[lines.length - 1] || {}).text; if (drawn.chat !== k) { drawn.chat = k; const c = app.querySelector('[data-p=chat]'); c.innerHTML = lines.map(l => `<div class='dc-m'>${l.face ? `<img src='/assets/img/social/f_${l.face}.webp' alt='' width='34' height='34'>` : `<i>Y</i>`}<p><b>${esc(l.n)}</b>${esc(l.text)}</p></div>`).join(''); c.scrollTop = c.scrollHeight }
  const n = app.querySelector('[data-p=n]'); n.hidden = !unread; if (n.textContent !== String(unread)) n.textContent = unread;
  screen();
}
// the picture everybody sees: the countdown, who's on, the scores as they turn over, the winner
function screen() {
  const c = $('.dn-c'), s = sets[i], left = phase === 'next' ? Math.max(1, Math.ceil((st.nx.at - clock()) / 1000)) : 0, key = phase + i + left + (phase === 'scores' && st.rvl ? 'r' : ''); if (key === was) return; was = key;
  const name = t => { c.innerHTML = '<b></b>'; bigName(c.firstChild, t) };
  $('.dn-s small').textContent = phase === 'door' ? 'The Judges’ Chamber' : `Sample night, ${HERE + 1} people here`;
  if (phase === 'win') name(st.w.n); else if (phase === 'next') name(String(left)); else if (phase === 'set') name(said(s)); else if (phase === 'door') name('Sample Night'); else if (phase === 'scores' && st.rvl) name(s.n);
  else if (phase === 'call') c.innerHTML = `<div class='dn-k'><p>${esc(said(s))}</p><small>The judges are scoring</small></div>`;
  else c.innerHTML = `<div class='dn-k'><p>${esc(st.sr.n)}</p><div>${s.js.map((v, k) => `<span style='--i:${k}'>${v}</span>`).join('')}<span class='t' style='--i:4'>${s.sc.toFixed(2)}</span></div></div>`;
}
function tabTo(k) { tab = k; if (k === 't') unread = 0; app.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === k)); app.querySelectorAll('[data-pane]').forEach(p => p.hidden = p.dataset.pane !== k); if (k === 't') { const c = app.querySelector('[data-p=chat]'); c.scrollTop = c.scrollHeight } }

/* ---------- taps ---------- */
app.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.tab) { tabTo(d.tab); return draw() }
  if (d.vote) { const s = sets.find(x => x.id === d.vote); voted.add(s.id); s.mine = 1; s.v++; st.fv = s.v; try { navigator.vibrate && navigator.vibrate(12) } catch { } return draw() }
  if (d.x === 'in') { on = true; D.unlock(); return go('next') }
  if (d.x === 'again') { D.stop(); drawn = {}; was = ''; fresh(); on = true; return go('next') }
  if (d.x === 'on') { on = true; D.unlock(); play(); return draw() } if (d.x === 'off') { on = false; D.stop(); return draw() }
  if (d.x === 'hype') { boost = Math.min(.9, boost + .06); energy = Math.min(1, energy + .06); try { navigator.vibrate && navigator.vibrate(8) } catch { } return draw() }
  if (d.x === 'skip') skip();
});
let answered = 0; app.querySelector('.dc-f').addEventListener('submit', e => { e.preventDefault(); const f = e.target.t, t = f.value.trim(); if (!t) return; f.value = ''; say('', 'You', t, true); draw(); if (!answered++) setTimeout(() => { say('nia', 'Nia', 'hey, welcome in'); draw() }, 2200) });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (!hid) { hid = Date.now(); D.stop() } } else if (hid) { gone += Date.now() - hid; hid = 0; play(); draw() } });
fresh(); setInterval(second, 250);
