// Booking calendar for DJ Studio (/studio) and the control room (/admin).
// Adds a Calendar tab (a month of streams, soundchecks and open prime-time nights, tap a time to book it), an Up next
// list with Join buttons on the streams page, set times in the Schedule a stream form, and phone calendar alerts.
// Runs next to admin.js and schedule.js and watches the page the way schedule.js does, so neither file changes.
// Streams still save through /api/admin, soundchecks through /api/schedule; calendar files come from /api/calendar.
import { $, $$, api, esc, toast, copy, store, billing } from './common.js';
import { ic } from './icons.js';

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
const clock = ms => new Intl.DateTimeFormat('en-US', { timeZone: TXZ, hour: 'numeric', minute: '2-digit' }).format(new Date(ms));
const dayLong = ymd => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(ymd + 'T12:00:00Z'));
const dayShort = ymd => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(ymd + 'T12:00:00Z'));
const monthName = (y, m) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(new Date(Date.UTC(y, m, 15)));
const hm12 = hm => { const [h, m] = hm.split(':').map(Number); return `${h % 12 || 12}:${pad2(m)} ${h < 12 ? 'AM' : 'PM'}` };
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
    id: s.id, slug: s.slug || '', name: billing(s)[0] || 'Stream', title: billing(s)[1],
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

/* ---------- styles ---------- */
{
  const st = document.createElement('style');
  st.textContent = `
body.calmode #app > :not(.navtabs):not(#calview) { display: none !important; }
.calbar { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin: 0 0 12px; }
.calbar h1 { font-size: 30px; }
.calbar .row { gap: 6px; }
.calgrid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
.calgrid .dow { font-size: 11px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); text-align: center; padding: 0 0 4px; }
.cday { min-height: 84px; padding: 5px 4px 4px; border-radius: var(--r); border: 1px solid var(--line); background: var(--panel); color: var(--chrome); text-align: left; display: flex; flex-direction: column; gap: 3px; min-width: 0; overflow: hidden; }
.cday.prime { background: linear-gradient(180deg, rgba(217,185,120,.09), rgba(217,185,120,0) 70%), var(--panel); }
.cday.out { opacity: .32; }
.cday.past { opacity: .55; }
.cday.sel { border-color: var(--chrome); box-shadow: inset 0 0 0 1px var(--chrome); opacity: 1; }
.cday .n { font: 600 13px/1 var(--body); width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; flex: none; }
.cday.today .n { background: var(--gold); color: var(--vip-ink); }
.cday .ev { display: block; font-size: 10.5px; line-height: 1.2; font-weight: 700; padding: 2px 4px; border-radius: 5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ev.show { background: rgba(230,43,76,.2); color: #ffb3c1; }
.ev.live { background: var(--live); color: #fff; }
.ev.sc { background: rgba(233,237,241,.1); color: var(--chrome); }
.ev.tk { background: var(--panel3); color: var(--muted); }
.ev.open { background: transparent; color: var(--vip); padding-left: 0; }
.ev.more { background: transparent; color: var(--muted); padding-left: 0; }
.callegend { display: flex; flex-wrap: wrap; gap: 6px 14px; margin: 10px 0 0; font-size: 12px; color: var(--steel); }
.callegend i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 6px; vertical-align: -1px; }
@media (max-width: 600px) {
  .cday { min-height: 54px; padding: 4px 3px; gap: 2px; }
  .cday .ev { font-size: 0; padding: 0; height: 5px; border-radius: 3px; }
  .cday .ev.open { height: 5px; background: rgba(217,185,120,.55); }
  .cday .ev.more { display: none; }
  .calbar h1 { font-size: 24px; }
}
.calday { margin-top: 14px; }
.calday h2 { margin-bottom: 4px; }
.crow { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 10px; padding: 12px 0; border-bottom: 1px solid var(--line); }
.crow:last-of-type { border-bottom: 0; }
.crow .ct b { display: block; font: 600 15px/1.1 var(--body); }
.crow .ct small { display: block; color: var(--muted); font-size: 12px; line-height: 1.3; margin-top: 2px; }
.crow h3 { font-size: 20px; margin: 6px 0 2px; }
.crow .cb { grid-column: 2; display: flex; flex-wrap: wrap; gap: 6px; margin-top: 2px; }
.crow.now { background: linear-gradient(90deg, rgba(217,185,120,.12), transparent); border-radius: var(--r); padding-left: 8px; padding-right: 8px; }
.crow.muted h3 { color: var(--muted); }
.crow .sets { margin: 6px 0 0; padding: 0; list-style: none; display: grid; gap: 2px; font-size: 13px; color: var(--steel); }
.crow .sets b { color: var(--chrome); font-weight: 700; }
.slots { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0 4px; }
.slots button { min-height: 38px; padding: 7px 12px; border-radius: var(--r-sm); border: 1px solid rgba(217,185,120,.55); background: rgba(217,185,120,.08); color: var(--vip); font-weight: 600; }
.slots button[disabled] { opacity: .4; text-decoration: line-through; border-color: var(--line2); color: var(--muted); background: none; }
.upnext { margin: 0 0 14px; }
.upnext .tip { margin: 10px 0 0; padding: 10px 12px; border-radius: var(--r); background: rgba(217,185,120,.08); border: 1px solid rgba(217,185,120,.35); font-size: 13.5px; color: var(--chrome); }
.alerts .row { margin-top: 10px; }
.field.sets small { line-height: 1.4; }
.setrows { display: grid; gap: 8px; margin: 4px 0; }
.setrow { display: grid; grid-template-columns: minmax(0, 1fr) 118px 104px 44px; gap: 6px; align-items: center; }
.setrow input[type=time] { width: 100%; min-height: 46px; padding: 9px 10px; border-radius: var(--r-sm); border: 1px solid var(--line2); background: #09090a; color: var(--chrome); font-size: 16px; color-scheme: dark; }
.setrow select { padding: 9px 8px; }
.setrow .rm { padding: 0; width: 44px; }
@media (max-width: 560px) { .setrow { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 44px; } .setrow .sn { grid-column: 1 / -1; } }
.setmsg { color: var(--warn) !important; }
`;
  document.head.appendChild(st);
}

/* ---------- shared row markup ---------- */
const watchLink = s => s.slug ? `<a class='btn sm' href='/watch/${encodeURIComponent(s.slug)}' target='_blank' rel='noopener'>Watch page</a>` : '';
const icsLink = (s, label) => `<a class='btn sm ghost' href='/api/calendar?a=ics&amp;id=${encodeURIComponent(s.id)}${DJ ? '' : '&amp;for=host'}'>${label}</a>`;
const statusPill = s => s.status === 'live' ? `<span class='pill live'>Live</span>` : s.status === 'ended' ? `<span class='pill'>Ended</span>` : `<span class='pill ok'>Scheduled</span>`;
function rowHtml(e, withDate) {
  const s = e.s, when = `<div class='ct'><b>${withDate ? esc(dayShort(ymdOf(e.ms))) : esc(clock(e.ms))}</b><small>${withDate ? esc(clock(e.ms)) + ' · ' : ''}${esc(rel(e.ms))}</small></div>`;
  if (e.k === 'taken' || e.k === 'takensc') return `<div class='crow muted'>${when}<div><span class='pill'>${e.k === 'taken' ? 'Booked' : ic('deck') + 'Soundcheck'}</span><h3>Another artist</h3><div class='small muted'>${e.k === 'taken' ? 'Pick a start at least 15 minutes away.' : 'This soundcheck slot is taken.'}</div></div></div>`;
  const now = isNow(e) && s.status !== 'ended', live = isLive(e);
  if (e.k === 'sc') {
    const btns = `<button class='btn sm primary' data-go='#show/${esc(s.id)}'>${DJ ? 'Open control room' : 'Join soundcheck'}</button>${icsLink(s, DJ ? 'Add to my calendar' : 'Add to calendar')}`;
    return `<div class='crow ${now ? 'now' : ''}'>${when}<div><div class='row' style='gap:6px'><span class='pill'>${ic('deck')}Soundcheck</span>${now ? `<span class='pill vip'>Happening now</span>` : ''}</div>
      <h3>${esc(s.name)}</h3><div class='small steel'>${esc(clock(e.ms))} to ${esc(clock(e.end))} Central time${s.dj && !DJ ? ' · DJ ' + esc(s.dj) : ''}</div></div><div class='cb'>${btns}</div></div>`;
  }
  const sets = s.sets.length ? `<ul class='sets'>${s.sets.map(x => `<li>${esc(clock(x.a))} to ${esc(clock(x.b))} · <b>${esc(x.name)}</b></li>`).join('')}</ul>` : '';
  const btns = `<button class='btn sm ${live ? 'live' : 'primary'}' data-go='#show/${esc(s.id)}'>Control room</button>${watchLink(s)}<button class='btn sm' data-go='#edit/${esc(s.id)}'>Edit</button>${s.status !== 'ended' ? icsLink(s, DJ ? 'Add to my calendar' : 'Add to calendar') : ''}`;
  const sub = [`${clock(e.ms)} to ${clock(e.end)} Central time`, s.dj && !DJ ? 'DJ ' + s.dj : '', s.venue].filter(Boolean).join(' · ');
  const warn = s.status !== 'scheduled' || s.scMs ? '' : `<div class='small' style='color:var(--warn);margin-top:4px'>${DJ ? 'No soundcheck booked yet. Tap Edit to add one.' : 'No soundcheck booked'}</div>`;
  return `<div class='crow ${live ? 'now' : ''}'>${when}<div><div class='row' style='gap:6px'>${statusPill(s)}${s.hidden ? `<span class='pill warn'>Hidden</span>` : ''}</div>
    <h3>${esc(s.name)}</h3><div class='small steel'>${esc(sub)}</div>${s.title ? `<div class='small muted'>${esc(s.title)}</div>` : ''}${sets}${warn}</div><div class='cb'>${btns}</div></div>`;
}

/* ---------- the Calendar tab ---------- */
const isCal = () => /^#cal([/]|$)/.test(location.hash);
let calEl = null, view = null, sel = null, alertsHtml = '';
function startView() { const t = today(); view = { y: +t.slice(0, 4), m: +t.slice(5, 7) - 1 }; sel = t }
function mountCal(nav) {
  if (!calEl) { calEl = document.createElement('div'); calEl.id = 'calview'; calEl.innerHTML = `<div class='empty'>Loading the calendar…</div>`; startView(); renderCal() }
  if (calEl.previousElementSibling !== nav || calEl.parentNode !== app) nav.after(calEl);
}
async function renderCal(force) {
  let d;
  try { d = await load(force) } catch (e) { if (calEl) calEl.innerHTML = `<div class='empty'>${esc(e.message)}</div>`; return }
  if (!calEl) return;
  const first = `${view.y}-${pad2(view.m + 1)}-01`, gridStart = addDays(first, -dowOf(first)), all = evts(d), t = today();
  const byDay = new Map();
  for (const e of all) { const k = ymdOf(e.ms); if (!byDay.has(k)) byDay.set(k, []); byDay.get(k).push(e) }
  let cells = '';
  for (let i = 0; i < 42; i++) {
    const ymd = addDays(gridStart, i), list = byDay.get(ymd) || [], out = +ymd.slice(5, 7) - 1 !== view.m;
    if (i === 35 && out) break;
    const slots = ymd >= t ? openSlots(d, ymd) : [], free = slots.filter(x => !x.taken).length;
    const tags = list.filter(e => e.k !== 'takensc').slice(0, 3).map(e => {
      const cls = e.k === 'sc' ? 'sc' : e.k === 'taken' ? 'tk' : isLive(e) ? 'live' : 'show';
      const label = e.k === 'sc' ? clock(e.ms) : e.k === 'taken' ? clock(e.ms) + ' booked' : clock(e.ms) + ' ' + e.s.name;
      return `<span class='ev ${cls}'>${e.k === 'sc' ? ic('deck') : ''}${esc(label)}</span>`;
    }).join('');
    const shown = list.filter(e => e.k !== 'takensc').length;
    const more = shown > 3 ? `<span class='ev more'>+${shown - 3} more</span>` : '';
    const open = free ? `<span class='ev open'>${free} open</span>` : '';
    cells += `<button type='button' class='cday${out ? ' out' : ''}${ymd < t ? ' past' : ''}${ymd === t ? ' today' : ''}${ymd === sel ? ' sel' : ''}${slots.length ? ' prime' : ''}' data-day='${ymd}' aria-label='${esc(dayLong(ymd))}'><span class='n'>${+ymd.slice(8)}</span>${tags}${more}${open}</button>`;
  }
  const dows = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(x => `<div class='dow'>${x}</div>`).join('');
  calEl.innerHTML = `<div class='calbar'><h1>${esc(monthName(view.y, view.m))}</h1><div class='row'>
      <button class='btn sm' data-mon='-1' aria-label='Previous month'>‹</button><button class='btn sm' data-mon='0'>Today</button><button class='btn sm' data-mon='1' aria-label='Next month'>›</button></div></div>
    <div class='card' style='padding:10px'><div class='calgrid'>${dows}${cells}</div>
      <div class='callegend'><span><i style='background:var(--live)'></i>Stream</span><span><i style='background:var(--panel3);border:1px solid var(--steel)'></i>Soundcheck</span>${DJ ? `<span><i style='background:var(--panel3)'></i>Booked by another artist</span>` : ''}<span><i style='background:rgba(217,185,120,.55)'></i>Open prime time (Thu to Sun, 7 to 9 PM Central)</span></div></div>
    <div class='card calday' id='calday'></div>
    <div class='card alerts' id='calalerts' style='margin-top:14px'>${alertsHtml || alertsCard()}</div>`;
  renderDay(d);
  if (!alertsHtml) loadAlerts();
}
function renderDay(d) {
  const box = $('#calday', calEl); if (!box) return;
  const list = evts(d).filter(e => ymdOf(e.ms) === sel), t = today(), future = sel >= t;
  const slots = future ? openSlots(d, sel) : [];
  const firstOpen = slots.find(x => !x.taken);
  const book = future ? `<div class='sep'></div><p class='small steel' style='margin:0 0 6px'>${slots.length ? 'Open prime-time starts. Tap one to book it' + (DJ ? ' and pick your soundcheck.' : '.') : 'Not a prime-time night, but you can still book any time.'}</p>
      ${slots.length ? `<div class='slots'>${slots.map(x => `<button type='button' data-book='${sel}T${x.hm}' ${x.taken ? 'disabled' : ''}>${esc(hm12(x.hm))}${x.taken ? ' · taken' : ''}</button>`).join('')}</div>` : ''}
      <button class='btn sm' data-book='${sel}T${firstOpen ? firstOpen.hm : '20:00'}' style='margin-top:6px'>+ ${DJ ? 'Schedule a stream' : 'New show'} on this day</button>` : '';
  box.innerHTML = `<h2>${esc(dayLong(sel))}</h2>${list.length ? list.map(e => rowHtml(e, false)).join('') : `<p class='muted' style='margin:6px 0 0'>Nothing booked${future ? ' yet' : ''}.</p>`}${book}`;
}
function alertsCard() {
  return DJ
    ? `<h2>Get alerts on your phone</h2><p class='small steel' style='margin:0'>Add your streams to your phone's calendar once. Every stream and soundcheck you book shows up on its own, with a reminder 15 minutes before and at the start of each soundcheck, and 1 hour and 10 minutes before you go live.</p><div id='feedBtns' class='row'><span class='small muted'>Getting your link…</span></div>
      <p class='fine' style='margin:10px 0 0'>iPhone: tap Add to iPhone calendar, then Subscribe. If you see Remove Alerts, switch it off so the reminders ring. Google Calendar: copy the link, then in Google Calendar on a computer go to Other calendars, + , From URL. Google uses its own reminder settings.</p>`
    : `<h2>Get every booking on your phone</h2><p class='small steel' style='margin:0'>Subscribe once and every stream and soundcheck any artist books shows up in your phone's calendar, with reminders 15 minutes before and at the start of each soundcheck, and 30 and 5 minutes before each show. Each event links straight to its control room.</p><div id='feedBtns' class='row'><span class='small muted'>Getting your link…</span></div>
      <p class='fine' style='margin:10px 0 0'>iPhone: tap Add to iPhone calendar, then Subscribe. If you see Remove Alerts, switch it off so the reminders ring. Google Calendar: copy the link, then on a computer go to Other calendars, + , From URL. Keep this link private: anyone with it can see your bookings. Changing the control room password turns it off.</p>`;
}
async function loadAlerts() {
  try {
    const r = await api('/api/calendar', { a: 'feedurl' }, auth());
    const box = $('#feedBtns', calEl); if (!box) return;
    box.innerHTML = `<a class='btn sm primary' href='${esc(r.webcal)}'>${ic('calendar')}Add to iPhone calendar</a><button class='btn sm' data-copyfeed='${esc(r.url)}'>Copy link for Google Calendar</button>`;
    alertsHtml = $('#calalerts', calEl).innerHTML;
  } catch (e) { const box = $('#feedBtns', calEl); if (box) box.innerHTML = `<span class='small' style='color:var(--bad)'>${esc(e.message)}</span>` }
}

/* ---------- Up next, on the streams page ---------- */
let upTimer = null;
function mountUpNext() {
  const list = $('#list', app);
  if (!list || $('#upnext', app) || isCal()) return;
  const h = location.hash.slice(1).split('/')[0];
  if (h && h !== 'shows') return;
  const card = document.createElement('div');
  card.className = 'card upnext'; card.id = 'upnext';
  card.innerHTML = `<div class='row' style='justify-content:space-between'><h2 style='margin:0'>Up next</h2><button class='btn sm' data-go='#cal'>${ic('calendar')}Open calendar</button></div><div id='upbody'><p class='muted small' style='margin:8px 0 0'>Checking the calendar…</p></div>`;
  list.before(card);
  paintUpNext();
  clearInterval(upTimer);
  upTimer = setInterval(() => { if (!card.isConnected) { clearInterval(upTimer); return } paintUpNext() }, 30000);
}
async function paintUpNext() {
  let d; try { d = await load() } catch { const b = $('#upbody'); if (b) b.innerHTML = ''; return }
  const body = $('#upbody'); if (!body) return;
  const t = Date.now();
  const list = evts(d).filter(e => (e.k === 'show' || e.k === 'sc') && e.s.status !== 'ended' && e.end > t - 5 * MIN && e.ms < t + 7 * DAY)
    .sort((a, b) => (isLive(b) - isLive(a)) || a.ms - b.ms).slice(0, 4);
  const soon = list.find(e => e.k === 'sc' && e.ms - t < 24 * HOUR);
  const tip = !soon ? '' : DJ
    ? `<div class='tip'>${ic('deck')}<b>Before your soundcheck:</b> start OBS or Larix about 5 minutes early (don't press Go live), then open your control room and wait for <b>Receiving video</b>. Manifest joins to check your sound and picture.</div>`
    : `<div class='tip'>${ic('deck')}<b>At soundcheck time:</b> tap Join soundcheck. <b>Receiving video</b> should be green. Tap Preview stream and listen with headphones: level, picture, and sound lined up with the video.</div>`;
  body.innerHTML = list.length ? list.map(e => rowHtml(e, true)).join('') + tip
    : `<p class='muted small' style='margin:8px 0 0'>Nothing booked in the next 7 days. Open the calendar to ${DJ ? 'pick a night' : 'see open nights'}.</p>`;
}

/* ---------- set times in the Schedule a stream form ---------- */
const LENS = [15, 20, 30, 45, 60, 75, 90, 120, 150, 180, 240];
const lenLabel = n => n < 60 ? n + ' min' : n % 60 ? Math.floor(n / 60) + ' hr ' + (n % 60) : n / 60 + ' hr';
function setTimes(f) {
  const ta = f.lineup, label = ta.closest('label') || ta.parentNode;
  label.style.display = 'none';
  const box = document.createElement('div');
  box.className = 'field sets';
  box.innerHTML = `<span>Lineup &amp; set times</span><small>One row per act, in Central time. Fans see the running order in their own time zone, with an On now marker during the show.</small>
    <div class='setrows'></div><div class='row'><button type='button' class='btn sm' data-addset>+ Add an act</button></div><small class='setmsg'></small>`;
  label.after(box);
  const rowsEl = $('.setrows', box), msg = $('.setmsg', box), isNew = /^#edit[/]new/.test(location.hash);
  const startHM = () => (f.startsLocal.value || '').slice(11, 16);
  let rows = ta.value.split(LF).map(x => x.trim()).filter(Boolean).map(parseLine);
  let auto = false, lastStart = f.startsLocal.value, lastArtist = (f.artist && f.artist.value.trim()) || '';
  if (!rows.length) { rows = [{ name: isNew ? lastArtist : '', start: startHM(), mins: 60 }]; auto = isNew }
  const rowHtml1 = (r, i) => {
    const lens = LENS.includes(r.mins) ? LENS : [...LENS, r.mins].sort((a, b) => a - b);
    return `<div class='setrow'><input type='text' class='sn' maxlength='50' placeholder='${i ? 'Next act' : 'First act or headliner'}' value='${esc(r.name)}' aria-label='Act name'>
      <input type='time' class='st' step='300' value='${esc(r.start)}' aria-label='Set starts (Central time)'>
      <select class='sl' aria-label='Set length'>${lens.map(n => `<option value='${n}' ${n === r.mins ? 'selected' : ''}>${lenLabel(n)}</option>`).join('')}</select>
      <button type='button' class='btn sm ghost rm ic1' aria-label='Remove this act'>${ic('close')}</button></div>`;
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
  // keep the first act on the stream's start time (and the artist name) until someone edits it by hand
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

/* ---------- booking from the calendar opens a new stream at that time ---------- */
function prefill(f) {
  if (!/^#edit[/]new/.test(location.hash)) return;
  let p = null; try { p = JSON.parse(sessionStorage.getItem('mtl:prefill') || 'null') } catch { }
  try { sessionStorage.removeItem('mtl:prefill') } catch { }
  if (!p || !LRE.test(p.v || '') || Date.now() - p.t > 10 * MIN) return;
  f.startsLocal.value = p.v;
  f.startsLocal.dispatchEvent(new Event('input', { bubbles: true }));
}
function mountForm() {
  const f = $('#ef', app);
  if (!f || !f.lineup || !f.startsLocal || f.dataset.cal) return;
  f.dataset.cal = '1';
  prefill(f);
  setTimes(f);
}

/* ---------- nav tab, clicks, keeping everything in place as admin.js re-renders ---------- */
function addTab(nav) {
  if (!nav) return;
  let b = $('[data-cal]', nav);
  if (!b) { b = document.createElement('button'); b.dataset.go = '#cal'; b.dataset.cal = '1'; b.textContent = 'Calendar'; (nav.firstElementChild ? nav.firstElementChild.after(b) : nav.appendChild(b)) }
  const cal = isCal();
  for (const x of nav.children) { const on = x === b ? cal : cal ? false : x.classList.contains('on'); if (x.classList.contains('on') !== on) x.classList.toggle('on', on) }
}
function sync() {
  const nav = $('.navtabs', app);
  addTab(nav);
  const cal = isCal() && !!nav;
  if (document.body.classList.contains('calmode') !== cal) document.body.classList.toggle('calmode', cal);
  if (cal) mountCal(nav); else if (calEl && calEl.isConnected) calEl.remove();
  if (!cal) mountUpNext();
  mountForm();
}
app.addEventListener('click', e => {
  const day = e.target.closest('[data-day]');
  if (day && calEl && calEl.contains(day)) { sel = day.dataset.day; $$('.cday', calEl).forEach(x => x.classList.toggle('sel', x === day)); load().then(renderDay); return }
  const mon = e.target.closest('[data-mon]');
  if (mon) { const n = +mon.dataset.mon; if (!n) startView(); else { const d = new Date(Date.UTC(view.y, view.m + n, 1)); view = { y: d.getUTCFullYear(), m: d.getUTCMonth() }; const t = today(); sel = t.slice(0, 7) === `${view.y}-${pad2(view.m + 1)}` ? t : `${view.y}-${pad2(view.m + 1)}-01` } renderCal(); return }
  const bk = e.target.closest('[data-book]');
  if (bk && !bk.disabled) { try { sessionStorage.setItem('mtl:prefill', JSON.stringify({ v: bk.dataset.book, t: Date.now() })) } catch { } location.hash = '#edit/new'; return }
  const cf = e.target.closest('[data-copyfeed]');
  if (cf) copy(cf.dataset.copyfeed, 'Calendar link copied. Keep it private.');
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
