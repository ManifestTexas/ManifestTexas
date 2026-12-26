// The judge's page (/judge/SLUG?k=…). No login: the link is their key.
//   - Before the show: the Judges' Chamber, the date, and what happens on the night.
//   - Once the show is live: its picture (judgewatch.js), whose set it is, ten numbers, and (for a mix) a button to hear it on this phone, in sync with everyone.
//   - Every set that has played, with your score. Tap it to change or clear it. A score counts on this phone the moment it's tapped, and goes to the server
//     until it's there: a weak signal, a locked phone or a reload never loses one.
// The host sees the board's average and each judge's score. Fans see one only when the host puts it on screen. The server side is api/lesson.js
// (jinfo, score). The judges' panel (judgepanel.js), a live call with the other judges, waits below: it never competes with the numbers.
// /judge/demo is a rehearsal anyone can open: the same page with a made-up competition behind it (judgedemo.js).
import { $, api, esc, toast, every } from './common.js';
import { showTime } from './time.js';
import { put } from './bigscreen.js';
import { deck, offsetFrom } from './lessonplay.js';
import { initPanel } from './judgepanel.js';
import { awake } from './awake.js';

const slug = decodeURIComponent(location.pathname.split('/')[2] || new URLSearchParams(location.search).get('show') || '');
const key = new URLSearchParams(location.search).get('k') || '', root = $('#br'), D = deck({ onBlocked: () => { if (sound) { sound = false; follow(); paint() } } });   // the phone wants a tap first: the button comes back
const J = slug === 'demo' ? await import('./judgedemo.js') : null;
let W = null, pic = false, data = null, off = 0, sound = false, open = '', note = {}, lastF = null, begun = false;
const drawn = {}, part = (id, html) => { const el = $(id); if (!el || drawn[id] === html) return; drawn[id] = html; el.innerHTML = html };
const grid = (fid, mine) => `<div class='brgrid' role='group' aria-label='Score from 1 to 10'>${Array.from({ length: 10 }, (_, i) => i + 1).map(v => `<button type='button' data-fid='${esc(fid)}' data-v='${v}' class='${mine === v ? 'on' : ''}' aria-pressed='${mine === v}'>${v}</button>`).join('')}</div>`;
const split = w => w >= .95 ? 'The judges decide who wins.' : w <= .05 ? 'The crowd decides who wins, and your scores show how the board saw it.' : w === .5 ? 'The judges and the crowd each count for half.' : `The judges count for ${Math.round(w * 100)}%, the crowd for ${100 - Math.round(w * 100)}%.`;
const apple = /iP(hone|ad|od)|Macintosh/.test(navigator.userAgent), stamp = ms => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, '');

// scores on their way (set -> score, null to clear), kept on this phone until the server has them
const WK = 'mtl:jscore:' + slug + key.slice(-8), want = (() => { try { return (!J && JSON.parse(localStorage.getItem(WK))) || {} } catch { return {} } })(), going = new Set(), fade = {};
const keep = () => { if (!J) try { Object.keys(want).length ? localStorage.setItem(WK, JSON.stringify(want)) : localStorage.removeItem(WK) } catch { } };
const mineOf = e => e.id in want ? want[e.id] : e.mine;
const say = (fid, html, ms) => { clearTimeout(fade[fid]); note[fid] = html; if (ms) fade[fid] = setTimeout(() => { delete note[fid]; paint() }, ms) };
async function send(fid) {
  if (going.has(fid)) return; going.add(fid);
  while (fid in want) {
    const v = want[fid];
    try { await load({ a: 'score', fid, v }); if (want[fid] === v) { delete want[fid]; say(fid, v == null ? 'Score cleared.' : `Saved. Your score is ${v}.`, 3000) } }
    catch (x) {
      if (x.status >= 400 && x.status < 500 && x.status !== 429) { delete want[fid]; say(fid, `<span class='err'>${esc(x.message)} That score wasn’t saved.</span>`, 8000); toast(x.message, true) }
      else { say(fid, 'No signal. Your score is safe on this phone and goes in by itself.'); paint(); await new Promise(r => { const t = setTimeout(r, 3000); addEventListener('online', () => { clearTimeout(t); r() }, { once: true }) }) }
    }
    keep(); paint();
  }
  going.delete(fid);
}

let seq = 0, told = 0;   // an answer that was asked for before the last score went in is older than it, and never paints over it
async function load(body) {
  const n = ++seq;
  try {
    const t0 = Date.now(), r = J ? J.answer(body) : await api('/api/lesson', { a: 'jinfo', slug, k: key, ...body });
    if (body) told = seq; else if (n <= told) return data;
    off = offsetFrom(t0, r); data = r; lastF = r.st && r.st.m === 'flip' ? r.st.f : null; paint(); picture(); follow(); return r;
  } catch (e) {
    if (body) throw e; if (!data || e.status === 401) stop(e.status === 401 || e.status === 404 ? 'This link doesn’t open the board' : 'We couldn’t load this', e.message, e.status !== 401 && e.status !== 404);
  }
}
function stop(h, p, again) {
  data = null; D.stop(); awake(false, 'page'); $('#jRoom').hidden = false; $('#jHead').hidden = $('#jMain').hidden = $('#jRest').hidden = true;
  put('Judges'); part('#jWhen', esc(h)); part('#jSub', esc(p)); part('#jAct', again ? `<button type='button' class='btn primary' data-x='again'>Try again</button>` : `<a class='btn primary' href='/judge/demo'>Try the scorecard</a>${slug ? `<a class='btn' href='/compete/${encodeURIComponent(slug)}'>The competition</a>` : ''}`);
}
// what's on changes when the host taps: the shared state is cheap (cached a second at the edge), so it's checked often
async function poll() {
  if (!data) return; if (J) { data.st = J.state(); return follow() } const r = await fetch('/api/lesson?a=st&slug=' + encodeURIComponent(slug)).then(x => x.ok ? x.json() : null).catch(() => null); if (!r) return;
  if ((r.m === 'flip' ? r.f : null) !== lastF || !!r.nx !== !!(data.st || {}).nx || !!r.w !== !!(data.st || {}).w) return load();   // another set is on, or about to be, or it's decided: fetched with my scores and who's on the stage
  data.st = r; follow();
}
// the show's picture comes in once the show is live, and stays out of a rehearsal nobody streams
async function picture() {
  const c = data.contest || {}, st = data.st || {}, box = $('#jWatch'), want = !J && !!box && (c.status === 'live' || (!!st.test && !!data.stg && data.stg.on !== 'main')); if (!box) return;
  box.hidden = !want; if (!want) { if (W) W.show({ stg: null, status: 'ended' }); return }
  if (!pic) { pic = true; try { W = await import('./judgewatch.js'); W.watchShow(box, { ask: async () => (await api('/api/lesson', { a: 'jinfo', slug, k: key, play: 1 })).watch, offset: () => off }) } catch { pic = false; box.hidden = true; return } }
  if (W && data) W.show({ stg: data.stg, status: c.status, test: !!st.test });
}
// While this phone's mic is open (the judges' panel) the mix rests: out of the speaker it would go into the mic, and an iPhone cuts it off and slams it back in.
// With headphones a judge can play it anyway. It comes back by itself a moment after the mic closes
let micOn = false, anyway = false;
addEventListener('mtl:mic', e => { micOn = !!e.detail; anyway = false; if (micOn) { follow(); paint() } else setTimeout(() => { if (!micOn) { follow(); paint() } }, 900) });
function follow() {
  const st = data && data.st, on = sound && (!micOn || anyway); if (W) W.mix(!!(on && st && st.m === 'flip' && st.fu && !st.over)); if (!on || !st || st.m !== 'flip' || !st.fu || (data.contest || {}).status === 'ended') return D.stop();
  D.tracks([{ id: st.f, u: st.fu, d: st.fd }]); D.follow(st, off);
}

function paint() {
  if (!data) return; const c = data.contest || {}, es = data.entries || [], over = c.status === 'ended', now = over ? null : es.find(e => e.now), done = es.filter(e => e !== now), t = showTime(c.startsAt), show = J && J.room(), idle = J ? !!show : !now && !es.length && c.status !== 'live', shut = data.locked, w = (data.st || {}).w, nx = (data.st || {}).nx;
  document.title = `${now ? 'Score ' + now.n : 'Judging'}: ${c.title || 'the competition'} · Manifest Live`;
  // nothing has played yet: the chamber. Once something has, the numbers come first and the room makes way
  $('#jRoom').hidden = !idle; $('#jHead').hidden = $('#jMain').hidden = idle; document.documentElement.classList.toggle('stuck', !idle || scrollY > innerHeight * .4);
  const cards = $('#jCards'), up = show && show.cards; if (cards) { if (!up) { cards.hidden = true; drawn['#jCards'] = '' } else if (cards.hidden || cards.dataset.k !== show.key) { cards.dataset.k = show.key; cards.hidden = false; part('#jCards', show.cards) } $('#dTitle').hidden = !!up; $('.dr-now').classList.toggle('jturning', !!up) }   // the words wait for the last card
  if (show) { document.title = 'The judges’ rehearsal · Manifest Live'; if (show.big) put(show.big); part('#jWhen', esc(show.when)); part('#jSub', esc(show.sub)); part('#jAct', show.act) }
  else if (idle) {
    put(c.title || 'The competition'); part('#jWhen', over ? 'The show is over' : t.ok ? esc(`${t.day}, ${t.at}`) : 'Date to come');
    part('#jSub', esc(over ? `Thanks for judging, ${data.judge.n}.` : `${t.home ? `That’s ${t.home}. ` : ''}You’re judging, ${data.judge.n}. Open this link again on the night: the show plays here, and your scorecard comes with every set.`));
    const s = Date.parse(c.startsAt); part('#jAct', over || !t.ok ? '' : `<a class='btn primary' href='${esc(apple ? '/api/compete?a=ics&slug=' + encodeURIComponent(slug) : 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: 'Judging ' + c.title, dates: `${stamp(s)}/${stamp(s + 72e5)}`, details: 'Open the judge’s link you were sent.' }))}' ${apple ? '' : `target='_blank' rel='noopener'`}>Add to calendar</a><a class='btn' href='/judge/demo' data-reh>Rehearse</a>`);
  } else {
    part('#jHead', J ? J.head() : `<h1>${esc(c.title || 'The competition')}</h1><p>You’re judging, ${esc(data.judge.n)}. ${over ? 'The show is over. Thank you.' : es.length ? `You’ve scored ${es.filter(mineOf).length} of the ${es.length} ${es.length === 1 ? 'set' : 'sets'} so far.` : 'Nobody has played yet.'}${(data.st || {}).test ? ' This is a rehearsal: it’s cleared when the show goes live.' : ''}</p>${w && shut === 'winner' ? `<p class='brwin'>${esc(w.n)} won it. The scores are locked now.</p>` : ''}`);
    $('#jMain').classList.toggle('mixing', !!now && !now.live);   // a mix has nothing to see: the numbers come first, the show's picture after
    part('#jNow', now ? `<p class='brk'>${now.live ? 'Playing live now' : 'Playing now'}</p><h2>${esc(now.n)}</h2>${now.live ? '' : now.title ? `<p class='brt'>“${esc(now.title)}”</p>` : now.blind ? `<p class='brt'>A blind round: the name shows once the host reveals it.</p>` : ''}
      ${shut ? (mineOf(now) ? `<p class='brt'>Your score is ${mineOf(now)}.</p>` : '') : `${grid(now.id, mineOf(now))}<p class='brsaved' role='status'>${note[now.id] || (mineOf(now) ? `Your score is ${mineOf(now)}. Tap another number to change it.` : 'Tap a number to score it.')}</p>`}${nx && nx.f ? `<p class='brt'>${esc(nx.n)} is next. You can still change this score after.</p>` : ''}
      ${now.live || (data.st || {}).over ? '' : `<div class='brhear'><button type='button' class='btn' data-x='${sound && (!micOn || anyway) ? 'mute' : 'sound'}'>${micOn && !anyway ? 'Play it anyway' : sound ? 'Stop the sound here' : 'Hear it here'}</button><p>${micOn && !anyway ? `Your mic is on, so the mix is quiet here.${sound ? ' It comes back when you leave the panel.' : ''} Play it if you have headphones on.` : sound ? 'It’s playing here, in step with the crowd.' : 'The mix plays on your phone, in step with everybody else’s.'}</p></div>`}${J ? J.next(now) : ''}`
      : `<h2 class='brwait'>${over ? 'That was the last one' : shut ? 'That’s the night' : es.length ? 'Nobody is on right now' : 'It’s about to start'}</h2><p class='brt'>${shut ? 'Thank you for judging.' : over ? 'You can still change a score below, until the winner is named.' : `${es.length ? 'The next set' : 'The first set'} shows here by itself, with your scorecard.`}</p>`);
    part('#jList', done.length ? `<div class='sech'><h2>Sets you’ve heard</h2></div><div class='brows'>${done.map(e => `<div class='brrow'><div><b>${esc(e.n)}</b><span>${e.live ? 'Played live' : e.blind ? 'A blind mix' : e.title ? `“${esc(e.title)}”` : 'A mix'}</span></div>
      <button type='button' class='brbadge${mineOf(e) ? '' : ' none'}' data-open='${esc(e.id)}' ${shut ? 'disabled' : ''} aria-expanded='${open === e.id}' aria-label='${esc(e.n)}: ${mineOf(e) ? `your score is ${mineOf(e)}, change it` : 'score it'}'>${mineOf(e) || (shut ? '–' : 'Score it')}</button>
      ${open === e.id ? `<div class='bropen'>${grid(e.id, mineOf(e))}<p class='brsaved' role='status'>${note[e.id] || (mineOf(e) ? `Tap another number to change it. <button type='button' class='linkish' data-clear='${esc(e.id)}'>Take my score off</button>` : 'Tap a number to score it.')}</p></div>` : ''}</div>`).join('')}</div>` : '');
  }
  part('#jHow', `<div><b>Your scores</b><span>Score every set from 1 to 10. You can change one until the winner is named. Fans see it only when the host puts it on the screens.</span></div><div><b>Who wins</b><span>${split(c.weight == null ? .5 : c.weight)}${c.weight >= .95 ? '' : ' The crowd’s score is the share of the people here who vote for a set. The same total goes to the judges.'}</span></div>${c.blind ? `<div><b>A blind round</b><span>Mixes play as Mix #1, Mix #2 and so on, until the host reveals who made them.</span></div>` : ''}`);
  awake(!J && c.status === 'live', 'page');   // the screen stays on while the competition is live
  $('#jRest').hidden = false; if (!begun) { begun = true; initPanel($('#jPanel'), { slug, key, offset: () => off, demo: J && J.panel }) }
}

root.addEventListener('click', async ev => {
  if (ev.target.closest('[data-reh]')) try { sessionStorage.setItem('mtl:board', location.pathname + location.search) } catch { }   // the rehearsal has a way back here
  const b = ev.target.closest('button'); if (!b || b.closest('#jPanel')) return; const d = b.dataset;
  if (d.x === 'again') { b.disabled = true; return start() }
  if (J && /^d-/.test(d.x || '')) { J.tap(d.x); note = {}; open = ''; await load(); return scrollTo({ top: 0 }) }
  if (d.x === 'sound') { sound = true; anyway = micOn; if (J) { J.fromTop(); if (data) data.st = J.state() } D.unlock(); follow(); return paint() } if (d.x === 'mute') { sound = anyway = false; follow(); return paint() }
  if (d.open) { open = open === d.open ? '' : d.open; return paint() }
  if (d.v || d.clear) {   // tapping the number that's already yours changes nothing: a double tap must never clear a score
    const fid = d.fid || d.clear, e = (data.entries || []).find(x => x.id === fid), v = d.clear ? null : +d.v; if (!e || (v && mineOf(e) === v)) return;
    want[fid] = v; keep(); say(fid, v ? `Your score is ${v}. Saving…` : 'Taking it off…'); try { navigator.vibrate && navigator.vibrate(12) } catch { } paint(); send(fid);
  }
});
addEventListener('scroll', () => { if (!$('#jRoom').hidden) document.documentElement.classList.toggle('stuck', scrollY > innerHeight * .4) }, { passive: true });
if (J && new URLSearchParams(location.search).has('look')) { const o = document.createElement('p'); o.className = 'fine'; o.style.cssText = 'white-space:pre-line;margin:18px 0 0;overflow-wrap:anywhere'; $('#jMain').append(o); every(500, () => { o.textContent = `Safari ${(/Version\/([\d.]+)/.exec(navigator.userAgent) || [])[1] || '?'}\n${D.look()}` }) }
let beats = false; addEventListener('mtl:air', () => { if (!J) load() });   // the panel went on or off the air: the stage changed
async function start() { const r = await load(); if (!r || beats) return; beats = true; every(2000, poll); every(15000, () => load(), 2); for (const f in want) send(f) }
if (!J && (!slug || !key)) stop('This link is missing its key', 'Open the link the host sent you.'); else start();
