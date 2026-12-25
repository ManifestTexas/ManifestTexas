// The judge's page (/judge/SLUG?k=…). No login: the link is their key.
//   - Before the show: the Judges' Chamber, the date, and what happens on the night.
//   - While a set is on: whose it is, ten numbers, and (for a mix) a button to hear it on this phone, in sync with everyone.
//   - Every set that has played, with your score. Tap it to change it, tap the same number to clear it.
// The host sees the board's average and each judge's score. Fans see one only when the host puts it on screen. The server side is api/lesson.js
// (jinfo, score). The judges' panel (judgepanel.js), a live call with the other judges, waits below: it never competes with the numbers.
import { $, api, esc, toast, every } from './common.js';
import { showTime } from './time.js';
import { put } from './bigscreen.js';
import { deck, offsetFrom } from './lessonplay.js';
import { initPanel } from './judgepanel.js';

const slug = decodeURIComponent(location.pathname.split('/')[2] || new URLSearchParams(location.search).get('show') || '');
const key = new URLSearchParams(location.search).get('k') || '', root = $('#br'), D = deck();
let data = null, off = 0, sound = false, open = '', note = {}, lastF = null, begun = false;
const drawn = {}, part = (id, html) => { const el = $(id); if (!el || drawn[id] === html) return; drawn[id] = html; el.innerHTML = html };
const grid = (fid, mine) => `<div class='brgrid' role='group' aria-label='Score from 1 to 10'>${Array.from({ length: 10 }, (_, i) => i + 1).map(v => `<button type='button' data-fid='${esc(fid)}' data-v='${v}' class='${mine === v ? 'on' : ''}' aria-pressed='${mine === v}'>${v}</button>`).join('')}</div>`;
const split = w => w >= .95 ? 'The judges decide who wins.' : w <= .05 ? 'The crowd decides who wins, and your scores show how the board saw it.' : w === .5 ? 'The judges and the crowd each count for half.' : `The judges count for ${Math.round(w * 100)}%, the crowd for ${100 - Math.round(w * 100)}%.`;
const apple = /iP(hone|ad|od)|Macintosh/.test(navigator.userAgent), stamp = ms => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, '');

async function load(body) {
  try {
    const t0 = Date.now(), r = await api('/api/lesson', { a: 'jinfo', slug, k: key, ...body });
    off = offsetFrom(t0, r); data = r; lastF = r.st && r.st.m === 'flip' ? r.st.f : null; paint(); follow(); return r;
  } catch (e) {
    if (body) throw e; if (!data) stop(e.status === 401 || e.status === 404 ? 'This link doesn’t open the board' : 'We couldn’t load this', e.message, e.status !== 401 && e.status !== 404);
  }
}
function stop(h, p, again) {
  put('Judges'); part('#jWhen', esc(h)); part('#jSub', esc(p)); part('#jAct', again ? `<button type='button' class='btn primary' data-x='again'>Try again</button>` : '');
}
// what's on changes when the host taps: the shared state is cheap (cached a second at the edge), so it's checked often
async function poll() {
  if (!data) return; const r = await fetch('/api/lesson?a=st&slug=' + encodeURIComponent(slug)).then(x => x.ok ? x.json() : null).catch(() => null); if (!r) return;
  if ((r.m === 'flip' ? r.f : null) !== lastF) return load();   // another set is on: fetched with my score for it
  data.st = r; follow();
}
function follow() {
  const st = data && data.st; if (!sound || !st || st.m !== 'flip' || !st.fu || (data.contest || {}).status === 'ended') return D.stop();
  D.tracks([{ id: st.f, u: st.fu, d: st.fd }]); D.follow(st, off);
}

function paint() {
  if (!data) return; const c = data.contest || {}, es = data.entries || [], over = c.status === 'ended', now = over ? null : es.find(e => e.now), done = es.filter(e => e !== now), t = showTime(c.startsAt), idle = !now && !es.length;
  document.title = `${now ? 'Score ' + now.n : 'Judging'}: ${c.title || 'the competition'} · Manifest Live`;
  // nothing has played yet: the chamber. Once something has, the numbers come first and the room makes way
  $('#jRoom').hidden = !idle; $('#jHead').hidden = $('#jMain').hidden = idle; document.documentElement.classList.toggle('stuck', !idle || scrollY > innerHeight * .4);
  if (idle) {
    put(c.title || 'The competition'); part('#jWhen', over ? 'The show is over' : t.ok ? esc(`${t.day}, ${t.at}`) : 'Date to come');
    part('#jSub', esc(over ? `Thanks for judging, ${data.judge.n}.` : `${t.home ? `That’s ${t.home}. ` : ''}You’re judging, ${data.judge.n}. Open this link again on the night: when a set starts, it shows here with your scorecard.`));
    const s = Date.parse(c.startsAt); part('#jAct', over || !t.ok ? '' : `<a class='btn primary' href='${esc(apple ? '/api/compete?a=ics&slug=' + encodeURIComponent(slug) : 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: 'Judging ' + c.title, dates: `${stamp(s)}/${stamp(s + 72e5)}`, details: 'Open the judge’s link you were sent.' }))}' ${apple ? '' : `target='_blank' rel='noopener'`}>Add to calendar</a>`);
  } else {
    part('#jHead', `<h1>${esc(c.title || 'The competition')}</h1><p>You’re judging, ${esc(data.judge.n)}. ${over ? 'The show is over. Thank you.' : `${es.filter(e => e.mine).length} of ${data.total} scored.`}</p>`);
    part('#jNow', now ? `<p class='brk'>${now.live ? 'Playing live now' : 'Playing now'}</p><h2>${esc(now.n)}</h2>${now.live ? `<p class='brt'>Watch and listen on the stream.</p>` : now.title ? `<p class='brt'>“${esc(now.title)}”</p>` : now.blind ? `<p class='brt'>A blind round: the name shows once the host reveals it.</p>` : ''}
      ${grid(now.id, now.mine)}<p class='brsaved' role='status'>${note[now.id] || (now.mine ? `Your score is ${now.mine}. Tap another number to change it.` : 'Tap a number to score it.')}</p>
      ${now.live ? '' : `<div class='brhear'><button type='button' class='btn' data-x='${sound ? 'mute' : 'sound'}'>${sound ? 'Stop the sound here' : 'Hear it here'}</button><p>${sound ? 'It’s playing here, in step with the crowd.' : 'Leave this off if you’re watching the stream.'}</p></div>`}`
      : `<h2 class='brwait'>${over ? 'That was the last one' : 'Nothing on right now'}</h2><p class='brt'>${over ? 'You can still change a score below.' : 'The next set shows here by itself, with your scorecard.'}</p>`);
    part('#jList', done.length ? `<div class='sech'><h2>Sets you’ve heard</h2></div><div class='brows'>${done.map(e => `<div class='brrow'><div><b>${esc(e.n)}</b><span>${e.live ? 'Played live' : e.blind ? 'A blind mix' : e.title ? `“${esc(e.title)}”` : 'A mix'}</span></div>
      <button type='button' class='brbadge${e.mine ? '' : ' none'}' data-open='${esc(e.id)}' aria-expanded='${open === e.id}' aria-label='${esc(e.n)}: ${e.mine ? `your score is ${e.mine}, change it` : 'score it'}'>${e.mine || 'Score it'}</button>
      ${open === e.id ? `<div class='bropen'>${grid(e.id, e.mine)}<p class='brsaved' role='status'>${note[e.id] || (e.mine ? 'Tap the same number again to clear it.' : 'Tap a number to score it.')}</p></div>` : ''}</div>`).join('')}</div>` : '');
  }
  part('#jHow', `<div><b>Your scores</b><span>Score every set from 1 to 10. You can change one later. Fans see it only when the host puts it on screen.</span></div><div><b>Who wins</b><span>${split(c.weight == null ? .5 : c.weight)}</span></div>${c.blind ? `<div><b>A blind round</b><span>Mixes play as Mix #1, Mix #2 and so on, until the host reveals who made them.</span></div>` : ''}`);
  if (!begun) { begun = true; $('#jRest').hidden = false; initPanel($('#jPanel'), { slug, key, offset: () => off }) }
}

root.addEventListener('click', async ev => {
  const b = ev.target.closest('button'); if (!b || b.closest('#jPanel')) return; const d = b.dataset;
  if (d.x === 'again') { b.disabled = true; return start() }
  if (d.x === 'sound') { sound = true; D.unlock(); follow(); return paint() } if (d.x === 'mute') { sound = false; follow(); return paint() }
  if (d.open) { open = open === d.open ? '' : d.open; return paint() }
  if (d.v) {
    const e = (data.entries || []).find(x => x.id === d.fid); if (!e) return; const v = +d.v, clear = e.mine === v, all = root.querySelectorAll(`[data-fid='${CSS.escape(d.fid)}']`);
    for (const x of all) x.disabled = true;
    try { await load({ a: 'score', fid: d.fid, v: clear ? null : v }); note[d.fid] = clear ? 'Score cleared.' : `Saved. Your score is ${v}.`; paint(); setTimeout(() => { delete note[d.fid]; paint() }, 2600) }
    catch (x) { note[d.fid] = `<span class='err'>${esc(x.message)} That score wasn’t saved.</span>`; toast(x.message, true); paint(); setTimeout(() => { delete note[d.fid]; paint() }, 6000) }
    for (const x of all) x.disabled = false;
  }
});
addEventListener('scroll', () => { if (!$('#jRoom').hidden) document.documentElement.classList.toggle('stuck', scrollY > innerHeight * .4) }, { passive: true });
let beats = false;
async function start() { const r = await load(); if (!r || beats) return; beats = true; every(2000, poll); every(15000, () => load(), 2) }
if (!slug || !key) stop('This link is missing its key', 'Open the link the host sent you.'); else start();
