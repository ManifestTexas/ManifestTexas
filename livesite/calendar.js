// The Calendar screen of the control room and the studio: a month of shows, soundchecks and open prime-time nights. Tap a day to see it, tap a time to
// book it. It also turns the lineup box on the show form into rows with set times, and gives the link that puts every booking on a phone's calendar.
// It draws itself when #cal is open, next to the menu admin.js draws. Everything here is Texas time: these are Manifest's nights.
// Shows save through /api/admin, soundchecks through /api/schedule; calendar files come from /api/calendar.
import { $, $$, api, esc, copy, store, billing } from './common.js';
import { ic } from './icons.js';
import { showMenu, DOTS } from './sheets.js';

const DJ = location.pathname.startsWith('/studio');
const TK = DJ ? 'mtl:dj' : 'mtl:admin';
const app = $('#app');
const auth = () => ({ headers: { authorization: 'Bearer ' + store.get(TK) } });
const A = (a, body = {}) => api('/api/admin', { a, ...body }, auth());
const SCH = body => api('/api/schedule', body, auth());
const LF = String.fromCharCode(10);

/* ---------- Central time ---------- */
const TXZ = 'America/Chicago', MIN = 6e4, HOUR = 36e5, DAY = 864e5;
const pad2 = n => String(n).padStart(2, '0');
const LRE = /^([0-9]{4})-([0-9]{2})-([0-9]{2})T([0-9]{2}):([0-9]{2})/;
const txFmt = new Intl.DateTimeFormat('en-US', { timeZone: TXZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
const txParts = ms => Object.fromEntries(txFmt.formatToParts(new Date(ms)).map(x => [x.type, x.value]));
const msToTx = ms => { const p = txParts(ms); return `${p.year}-${p.month}-${p.day}T${pad2(+p.hour % 24)}:${p.minute}` };
function txToMs(local) {
  const m = LRE.exec(local || ''); if (!m) return NaN;
  const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  const off = t => { const p = txParts(t); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute) - Math.floor(t / MIN) * MIN };
  const t = wall - off(wall); return wall - off(t);
}
const addDays = (ymd, n) => new Date(Date.parse(ymd + 'T12:00:00Z') + n * DAY).toISOString().slice(0, 10);
const dowOf = ymd => new Date(ymd + 'T12:00:00Z').getUTCDay();
const clock = ms => new Intl.DateTimeFormat('en-US', { timeZone: TXZ, hour: 'numeric', minute: '2-digit' }).format(new Date(ms)).replace(':00', '');
const dayLong = ymd => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(ymd + 'T12:00:00Z'));
const monthName = (y, m) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(new Date(Date.UTC(y, m, 15)));
const hm12 = hm => { const [h, m] = hm.split(':').map(Number); return `${h % 12 || 12}:${pad2(m)} ${h < 12 ? 'AM' : 'PM'}` };   // how a set time is saved, and read by lineup.js
const ymdOf = ms => msToTx(ms).slice(0, 10);
const today = () => ymdOf(Date.now());
function rel(ms) {
  const d = ms - Date.now(), a = Math.abs(d);
  if (a < MIN) return 'now';
  const m = Math.round(a / MIN), h = Math.floor(m / 60), dd = Math.round(h / 24);
  const t = h >= 36 ? dd + ' days' : h >= 1 ? h + ' hr' + (h < 6 && m % 60 ? ' ' + (m % 60) + ' min' : '') : m + ' min';
  return d > 0 ? 'in ' + t : t + ' ago';
}

/* ---------- set times: lineup lines like 8:00 PM – 9:00 PM · TRYPT ---------- */
const SET_RE = /^([0-9]{1,2}):([0-9]{2}) ?([ap])[.]?m[.]? ?[–—-] ?([0-9]{1,2}):([0-9]{2}) ?([ap])[.]?m[.]? ?(?:·|[|]) ?(.*)$/i;
const ONE_RE = /^([0-9]{1,2}):([0-9]{2}) ?([ap])[.]?m[.]? ?(?:·|[|]|[–—-]) ?(.*)$/i;
const to24 = (h, m, ap) => `${pad2((+h % 12) + (ap.toLowerCase() === 'p' ? 12 : 0))}:${m}`;
const toMin = hm => { const [h, m] = hm.split(':').map(Number); return h * 60 + m };
const between = (a, b) => { let d = toMin(b) - toMin(a); if (d <= 0) d += 1440; return d };
const plusMin = (hm, n) => { const t = ((toMin(hm) + n) % 1440 + 1440) % 1440; return `${pad2(Math.floor(t / 60))}:${pad2(t % 60)}` };
function parseLine(line) {
  const t = String(line || '').trim();
  let m = SET_RE.exec(t);
  if (m) { const a = to24(m[1], m[2], m[3]); return { name: m[7].trim(), start: a, mins: between(a, to24(m[4], m[5], m[6])) } }
  m = ONE_RE.exec(t);
  if (m) return { name: m[4].trim(), start: to24(m[1], m[2], m[3]), mins: 60 };
  return { name: t, start: '', mins: 60 };
}
const lineOf = r => r.start ? `${hm12(r.start)} – ${hm12(plusMin(r.start, r.mins))} · ${r.name}` : r.name;
function setsOf(s) {
  const day = ymdOf(s.startMs), out = [];
  for (const line of s.lineup) {
    const r = parseLine(line); if (!r.start) continue;
    let a = txToMs(day + 'T' + r.start); if (a < s.startMs - 6 * HOUR) a += DAY;
    out.push({ name: r.name, a, b: a + r.mins * MIN });
  }
  return out;
}

/* ---------- data: streams from /api/admin, soundchecks and open slots from /api/schedule ---------- */
let D = null, loading = null;
function norm(s, sc) {
  const st = Date.parse(s.startsAt || '') || txToMs(s.startsLocal || '');
  const o = {
    raw: s, id: s.id, name: s.practice ? 'Practice session' : (DJ || s.owner ? s.title || s.artist : billing(s)[0]) || 'Show', title: DJ || s.practice ? '' : s.owner ? '' : billing(s)[1],
    dj: s.owner ? (s.djName || '') : '', status: s.status || 'scheduled', hidden: s.published === false,
    venue: [s.venue, s.city].filter(Boolean).join(', '), lineup: Array.isArray(s.lineup) ? s.lineup : [], startMs: isFinite(st) ? st : 0
  };
  o.sets = o.startMs ? setsOf(o) : [];
  o.endMs = o.sets.length ? Math.max(o.startMs + 15 * MIN, ...o.sets.map(x => x.b)) : o.startMs + 2 * HOUR;
  o.scMs = (sc && Date.parse(sc.at)) || 0;
  o.scEnd = o.scMs + ((sc && sc.mins) || 15) * MIN;
  return o;
}
async function load(force) {
  if (D && !force && Date.now() - D.at < 20000) return D;
  if (loading) return loading;
  loading = (async () => {
    const [list, slots] = await Promise.all([A('shows'), api('/api/schedule?a=slots').catch(() => null)]);
    const raw = (list.shows || []).filter(s => s && s.id);
    const recent = raw.filter(s => { const t = Date.parse(s.startsAt || '') || txToMs(s.startsLocal || ''); return !(t < Date.now() - 120 * DAY) });
    const sc = {};
    for (let i = 0; i < recent.length; i += 50) { try { Object.assign(sc, (await SCH({ a: 'get', ids: recent.slice(i, i + 50).map(s => s.id) })).soundchecks || {}) } catch { } }
    const shows = raw.map(s => norm(s, sc[s.id])).filter(s => s.startMs);
    const mine = shows.map(s => s.startMs), myScs = shows.filter(s => s.scMs).map(s => s.scMs);
    const near = (list, t) => list.some(x => Math.abs(x - t) < MIN);
    D = {
      at: Date.now(), shows,
      prime: (slots && slots.prime) || { days: [4, 5, 6, 0], from: '19:00', to: '21:00', step: 30 },
      scMins: (slots && slots.scMins) || 15,
      taken: ((slots && slots.streams) || []).map(x => Date.parse(x)).filter(t => t && !near(mine, t)),
      takenSc: ((slots && slots.soundchecks) || []).map(x => Date.parse(x.at)).filter(t => t && !near(myScs, t))
    };
    return D;
  })().finally(() => { loading = null });
  return loading;
}
function evts(d) {
  const out = [];
  for (const s of d.shows) { out.push({ k: 'show', ms: s.startMs, end: s.endMs, s }); if (s.scMs) out.push({ k: 'sc', ms: s.scMs, end: s.scEnd, s }) }
  if (DJ) { for (const t of d.taken) out.push({ k: 'taken', ms: t, end: t + 2 * HOUR }); for (const t of d.takenSc) out.push({ k: 'takensc', ms: t, end: t + d.scMins * MIN }) }
  return out.sort((a, b) => a.ms - b.ms);
}
function openSlots(d, ymd) {
  if (!d.prime.days.includes(dowOf(ymd))) return [];
  const out = [], [fh, fm] = d.prime.from.split(':').map(Number), [th, tm] = d.prime.to.split(':').map(Number);
  const all = [...d.shows.filter(s => s.status !== 'ended').map(s => s.startMs), ...d.taken];
  for (let t = fh * 60 + fm; t <= th * 60 + tm; t += d.prime.step) {
    const hm = `${pad2(Math.floor(t / 60))}:${pad2(t % 60)}`, ms = txToMs(ymd + 'T' + hm);
    if (!(ms > Date.now() + 10 * MIN)) continue;
    out.push({ hm, ms, taken: all.some(o => Math.abs(o - ms) < 15 * MIN) });
  }
  return out;
}
const isNow = e => Date.now() >= e.ms - 5 * MIN && Date.now() <= e.end + 10 * MIN;
const isLive = e => e.k === 'show' && (e.s.status === 'live' || (e.s.status !== 'ended' && Date.now() >= e.ms && Date.now() <= e.end));

/* ---------- one line of a day ---------- */
function rowHtml(e) {
  const s = e.s, at = `<div class='ct'><b>${esc(clock(e.ms))}</b><small>${esc(rel(e.ms))}</small></div>`;
  if (e.k === 'taken' || e.k === 'takensc') return `<div class='ln crow off'>${at}<div class='g'><span class='n'>Another artist</span><small>${e.k === 'taken' ? 'Pick a start at least 15 minutes away' : 'This soundcheck slot is taken'}</small></div></div>`;
  const live = isLive(e), sc = e.k === 'sc', link = `<a class='n' href='#show/${esc(s.id)}'>${esc(s.name)}</a>`;
  if (sc) return `<div class='ln crow'>${at}<div class='g'>${link}<small${isNow(e) && s.status !== 'ended' ? " class='hot'" : ''}>Soundcheck${isNow(e) && s.status !== 'ended' ? ' now' : `, until ${esc(clock(e.end))}`}</small></div>${ic('deck')}</div>`;
  const sub = [s.sets.length ? `Until ${clock(e.end)}` : '', !DJ && s.dj ? `${s.dj}’s channel` : s.title, s.venue].filter(Boolean).join(', ');
  return `<div class='ln crow'>${at}<div class='g'>${s.status === 'live' ? `<span class='pill live'>Live</span> ` : s.hidden && s.status !== 'ended' && !s.raw.practice ? `<span class='pill warn'>Hidden from fans</span> ` : ''}${link}${sub ? `<small>${esc(sub)}</small>` : ''}${s.sets.length ? `<small>${s.sets.map(x => `${esc(clock(x.a))} ${esc(x.name)}`).join(', ')}</small>` : ''}${s.status === 'scheduled' && !s.scMs && !s.raw.practice ? '<small>No soundcheck booked</small>' : ''}</div><button type='button' class='btn ic1' data-calmore='${esc(s.id)}' aria-haspopup='menu' aria-expanded='false' aria-label='More for ${esc(s.name)}'>${DOTS}</button></div>`;
}

/* ---------- the Calendar screen ---------- */
const isCal = () => /^#cal([/]|$)/.test(location.hash);
let calEl = null, view = null, sel = null, feed = null;
function startView() { const t = today(); view = { y: +t.slice(0, 4), m: +t.slice(5, 7) - 1 }; sel = t }
function mountCal(nav) {
  if (!calEl) { calEl = document.createElement('div'); calEl.id = 'calview'; calEl.innerHTML = `<div class='empty ld' style='min-height:420px;margin-top:26px'></div>`; startView(); renderCal() }
  if (calEl.previousElementSibling !== nav || calEl.parentNode !== app) nav.after(calEl);
}
async function renderCal(force) {
  let d;
  try { d = await load(force) } catch (e) { if (calEl) calEl.innerHTML = `<div class='pagehead'><h1>Calendar</h1></div><div class='empty'>${esc(e.message)}</div>`; return }
  if (!calEl) return;
  const first = `${view.y}-${pad2(view.m + 1)}-01`, gridStart = addDays(first, -dowOf(first)), t = today(), byDay = new Map();
  for (const e of evts(d)) { const k = ymdOf(e.ms); if (!byDay.has(k)) byDay.set(k, []); byDay.get(k).push(e) }
  let cells = '';
  for (let i = 0; i < 42; i++) {
    const ymd = addDays(gridStart, i), out = +ymd.slice(5, 7) - 1 !== view.m; if (i === 35 && out) break;
    const list = (byDay.get(ymd) || []).filter(e => e.k !== 'takensc'), slots = ymd >= t ? openSlots(d, ymd) : [], free = slots.filter(x => !x.taken).length;
    // a phone shows a mark for each thing on the day; a computer has room for its name
    const tags = list.slice(0, 3).map(e => `<span class='ev ${e.k === 'sc' ? 'sc' : e.k === 'taken' ? 'tk' : e.s.status === 'live' ? 'live' : 'show'}'>${esc(e.k === 'sc' ? `${clock(e.ms)} soundcheck` : e.k === 'taken' ? `${clock(e.ms)} booked` : `${clock(e.ms)} ${e.s.name}`)}</span>`).join('') + (list.length > 3 ? `<span class='ev more'>and ${list.length - 3} more</span>` : '');
    const says = [list.length ? `${list.length} booked` : '', free ? `${free} prime-time starts open` : ''].filter(Boolean).join(', ');
    cells += `<button type='button' class='cday${out ? ' out' : ''}${ymd < t ? ' past' : ''}${ymd === t ? ' today' : ''}${ymd === sel ? ' sel' : ''}${free ? ' prime' : ''}' data-day='${ymd}'${ymd === sel ? " aria-current='date'" : ''} aria-label='${esc(dayLong(ymd))}${says ? ', ' + says : ''}'><b>${+ymd.slice(8)}</b>${tags}</button>`;
  }
  calEl.innerHTML = `<div class='pagehead calbar'><h1>${esc(monthName(view.y, view.m).replace(/ \d+$/, ''))}${t.startsWith(view.y + '-') ? '' : `<small>${view.y}</small>`}</h1>${t.startsWith(first.slice(0, 7)) ? '' : `<button type='button' class='btn quiet now' data-mon='0'>Today</button>`}<button type='button' class='btn ic1 mback' data-mon='-1' aria-label='Previous month'>${ic('up')}</button><button type='button' class='btn ic1 mnext' data-mon='1' aria-label='Next month'>${ic('up')}</button></div>
    <div class='calgrid'>${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(x => `<span class='dow' aria-hidden='true'>${x}</span>`).join('')}${cells}</div>
    <p class='callegend'><span><i class='ev show'></i>Show</span><span><i class='ev sc'></i>Soundcheck</span>${DJ ? `<span><i class='ev tk'></i>Another artist</span>` : ''}<span><i class='pr'></i>A good night, still free</span><span>Texas time</span></p>
    <section class='sec' id='calday' aria-live='polite'></section>
    <section class='sec'><h2>On your phone’s calendar</h2><p class='sub'>${DJ ? 'Add it once. Every show and soundcheck you book shows up on its own, with a reminder before each one.' : 'Add it once. Every show and soundcheck anyone books shows up on its own, with a reminder before each one and a way into its page.'}</p><div id='feedBtns' class='row' style='margin-top:16px'></div>
      <details class='fold' style='margin-top:18px'><summary>How it works<small>iPhone and Google</small></summary><div class='in'><p class='sub' style='margin:0'><b>iPhone:</b> tap Add to iPhone calendar, then Subscribe. If you see Remove Alerts, switch it off so the reminders ring.</p><p class='sub'><b>Google Calendar:</b> copy the link, then on a computer open Google Calendar, tap the plus beside Other calendars, choose From URL and paste it. Google uses its own reminders.</p>${DJ ? '' : `<p class='sub'>Keep the link private: anyone who has it can see your bookings. Changing the control room password turns it off.</p>`}</div></details></section>`;
  renderDay(d); drawFeed();
}
function renderDay(d) {
  const box = $('#calday', calEl); if (!box) return;
  const list = evts(d).filter(e => ymdOf(e.ms) === sel), slots = sel >= today() ? openSlots(d, sel) : [], run = !document.body.hasAttribute('data-look');
  box.innerHTML = `<h2>${esc(dayLong(sel))}</h2>${list.length ? `<div class='lns'>${list.map(rowHtml).join('')}</div>` : `<p class='sub' style='margin-top:0'>Nothing booked.</p>`}
    ${sel >= today() && run ? `<p class='sub' style='margin-top:18px'>${slots.some(x => !x.taken) ? 'Tap a start time to put a show on this night.' : slots.length ? 'Every prime-time start is taken, but any other time works.' : 'Not a prime-time night (Thursday to Sunday), but any time works.'}</p>
      <div class='chips'>${slots.map(x => `<button type='button' data-book='${sel}T${x.hm}'${x.taken ? ` disabled class='mute'` : ''}>${esc(hm12(x.hm).replace(':00', ''))}${x.taken ? ' taken' : ''}</button>`).join('')}<button type='button' data-book='${sel}T20:00'>${slots.length ? 'Another time' : 'New show'}</button></div>` : ''}`;
}
// the private link a phone's calendar follows
async function drawFeed() {
  const put = () => { const box = $('#feedBtns', calEl); if (box) box.innerHTML = `<a class='btn' href='${esc(feed.webcal)}'>${ic('calendar')}Add to iPhone calendar</a><button type='button' class='btn' data-copyfeed='${esc(feed.url)}'>Copy the link for Google</button>` };
  if (feed) return put();
  try { feed = await api('/api/calendar', { a: 'feedurl' }, auth()); put() } catch (e) { const box = $('#feedBtns', calEl); if (box) box.innerHTML = `<p class='err'>${esc(e.message)}</p>` }
}

/* ---------- set times on the show form ---------- */
const LENS = [15, 20, 30, 45, 60, 75, 90, 120, 150, 180, 240];
const lenLabel = n => n < 60 ? n + ' min' : n % 60 ? Math.floor(n / 60) + ' hr ' + (n % 60) : n / 60 + ' hr';
function setTimes(f) {
  const ta = f.lineup, label = ta.closest('label') || ta.parentNode;
  label.style.display = 'none';
  const box = document.createElement('div');
  box.className = 'field sets';
  box.innerHTML = `<span>Lineup and set times</span><small>One row for each act, in Texas time. Fans see it in their own.</small>
    <div class='setrows'></div><div class='row'><button type='button' class='btn sm' data-addset>${ic('plus')}Add an act</button></div><small class='setmsg'></small>`;
  label.after(box);
  const rowsEl = $('.setrows', box), msg = $('.setmsg', box), isNew = /^#edit[/]new/.test(location.hash);
  const startHM = () => (f.startsLocal.value || '').slice(11, 16);
  let rows = ta.value.split(LF).map(x => x.trim()).filter(Boolean).map(parseLine);
  let auto = false, lastStart = f.startsLocal.value, lastArtist = (f.artist && f.artist.value.trim()) || '';
  if (!rows.length) { rows = [{ name: isNew ? lastArtist : '', start: startHM(), mins: 60 }]; auto = isNew }
  const rowHtml1 = (r, i) => {
    const lens = LENS.includes(r.mins) ? LENS : [...LENS, r.mins].sort((a, b) => a - b);
    return `<div class='setrow'><input type='text' class='sn' maxlength='50' placeholder='${i ? 'Next act' : 'First act or headliner'}' value='${esc(r.name)}' aria-label='Act name'>
      <input type='time' class='st' step='60' value='${esc(r.start)}' aria-label='Set starts, Texas time'>
      <select class='sl' aria-label='Set length'>${lens.map(n => `<option value='${n}' ${n === r.mins ? 'selected' : ''}>${lenLabel(n)}</option>`).join('')}</select>
      <button type='button' class='btn ic1 rm' aria-label='Remove this act'>${ic('close')}</button></div>`;
  };
  const paint = () => { rowsEl.innerHTML = rows.map(rowHtml1).join('') };
  const read = () => $$('.setrow', rowsEl).map(el => ({ name: $('.sn', el).value.trim(), start: $('.st', el).value, mins: +$('.sl', el).value || 60 }));
  const relMin = hm => { const base = startHM() || (rows.find(r => r.start) || {}).start || hm; return ((toMin(hm) - toMin(base) + 1440 + 360) % 1440) - 360 };
  function check() {
    const named = rows.filter(r => r.name && r.start).sort((a, b) => relMin(a.start) - relMin(b.start)), probs = [];
    for (let i = 1; i < named.length; i++) if (relMin(named[i].start) < relMin(named[i - 1].start) + named[i - 1].mins) probs.push(`${named[i].name} starts before ${named[i - 1].name} ends.`);
    const noTime = rows.filter(r => r.name && !r.start).map(r => r.name);
    if (noTime.length) probs.push(`Add a start time for ${noTime.join(', ')} so fans know when they play.`);
    msg.textContent = probs.join(' ');
  }
  function write() { rows = read(); ta.value = rows.filter(r => r.name).map(lineOf).join(LF); check() }
  paint(); write();
  rowsEl.addEventListener('input', e => { if (auto && e.target.closest('.setrow') === rowsEl.firstElementChild) auto = false; write() });
  rowsEl.addEventListener('change', write);
  rowsEl.addEventListener('click', e => {
    const b = e.target.closest('.rm'); if (!b) return;
    const i = $$('.setrow', rowsEl).indexOf(b.closest('.setrow'));
    rows = read(); rows.splice(i, 1); if (!rows.length) rows = [{ name: '', start: startHM(), mins: 60 }];
    auto = false; paint(); write();
  });
  $('[data-addset]', box).addEventListener('click', () => {
    rows = read();
    const prev = [...rows].reverse().find(r => r.start);
    rows.push({ name: '', start: prev ? plusMin(prev.start, prev.mins) : startHM(), mins: 60 });
    paint(); write(); const ins = $$('.sn', rowsEl); ins[ins.length - 1].focus();
  });
  // keep the first act on the show's start time (and the artist name) until someone edits it by hand
  const follow = () => {
    const v = f.startsLocal.value, a = (f.artist && f.artist.value.trim()) || '';
    if (v === lastStart && a === lastArtist) return;
    const first = $('.setrow', rowsEl), nv = v.slice(11, 16), old = (lastStart || '').slice(11, 16);
    if (first && v !== lastStart && nv) {
      const st = $('.st', first);
      if (auto || !st.value) st.value = nv;
      else if (old && st.value === old) { const delta = toMin(nv) - toMin(old); $$('.st', rowsEl).forEach(x => { if (x.value) x.value = plusMin(x.value, delta) }) }
    }
    if (first && auto && a !== lastArtist) { const sn = $('.sn', first); if (sn.value.trim() === lastArtist) sn.value = a }
    lastStart = v; lastArtist = a; write();
  };
  f.addEventListener('input', e => { if (!box.contains(e.target)) follow() });
  f.addEventListener('click', e => { if (!box.contains(e.target)) setTimeout(follow, 0) });
}

/* ---------- booking from the calendar opens a new show at that time ---------- */
function prefill(f) {
  if (!/^#edit[/]new/.test(location.hash)) return;
  let p = null; try { p = JSON.parse(sessionStorage.getItem('mtl:prefill') || 'null') } catch { }
  try { sessionStorage.removeItem('mtl:prefill') } catch { }
  if (!p || !LRE.test(p.v || '') || Date.now() - p.t > 10 * MIN) return;
  f.startsLocal.value = p.v; if (p.venue) f.venue.value = p.venue; if (p.city) f.city.value = p.city;   // a booking request fills in its venue too
  f.startsLocal.dispatchEvent(new Event('input', { bubbles: true }));
}
function mountForm() {
  const f = $('#ef', app);
  if (!f || !f.lineup || !f.startsLocal || f.dataset.cal) return;
  f.dataset.cal = '1';
  prefill(f);
  setTimes(f);
}

/* ---------- keeping everything in place as admin.js redraws ---------- */
function sync() {
  const nav = $('.snav', app), cal = isCal() && !!nav;
  if (cal) { if (nav.nextElementSibling && nav.nextElementSibling !== calEl && nav.nextElementSibling.classList.contains('ld')) nav.nextElementSibling.remove(); mountCal(nav) } else if (calEl && calEl.isConnected) calEl.remove();
  mountForm();
}
app.addEventListener('click', e => {
  const day = e.target.closest('[data-day]');
  if (day && calEl && calEl.contains(day)) { sel = day.dataset.day; $$('.cday', calEl).forEach(x => { x.classList.toggle('sel', x === day); x === day ? x.setAttribute('aria-current', 'date') : x.removeAttribute('aria-current') }); load().then(renderDay); return }
  const mon = e.target.closest('[data-mon]');
  if (mon) { const n = +mon.dataset.mon; if (!n) startView(); else { const d = new Date(Date.UTC(view.y, view.m + n, 1)); view = { y: d.getUTCFullYear(), m: d.getUTCMonth() }; const t = today(); sel = t.slice(0, 7) === `${view.y}-${pad2(view.m + 1)}` ? t : `${view.y}-${pad2(view.m + 1)}-01` } renderCal(); return }
  const bk = e.target.closest('[data-book]');
  if (bk && !bk.disabled) { try { sessionStorage.setItem('mtl:prefill', JSON.stringify({ v: bk.dataset.book, t: Date.now() })) } catch { } location.hash = '#edit/new'; return }
  const cf = e.target.closest('[data-copyfeed]');
  if (cf) return copy(cf.dataset.copyfeed, 'Calendar link copied. Keep it private.');
  const mo = e.target.closest('[data-calmore]'), s = mo && D && D.shows.find(x => x.id === mo.dataset.calmore);
  if (s) showMenu(s.raw, mo, { DJ, token: store.get(TK), name: s.name, run: !document.body.hasAttribute('data-look'), gone: () => { D = null; renderCal(true) } });
});
let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; sync() }) }).observe(app, { childList: true, subtree: true });
window.addEventListener('hashchange', () => {
  if (isCal()) { D = null; if (calEl) renderCal(true) }
  else if (/^#edit[/]/.test(location.hash)) D = null;
  queueMicrotask(sync);
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && isCal() && calEl) renderCal(true) });
sync();
