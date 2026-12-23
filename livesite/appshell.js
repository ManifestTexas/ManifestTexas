// The Manifest Texas Live app home (/app): what's live, your tickets, finding tickets by email, upcoming streams,
// and how to put the app on your home screen. Tickets are the same ones the watch page saves on this phone.
// Opens instantly from the last list it saw (even offline), then refreshes quietly. Times are shown in the fan's own time zone.
import { $, $$, api, esc, money, toast, modal, busy, store, every, billing } from '/assets/common.js';
import { ic } from './icons.js';
import { isApp, isIOS, passes, bringTickets, mirrorTickets, canPrompt, promptInstall } from '/assets/app-mode.js';

const CACHE = 'mtl:app:shows', SEEN_LIVE = 'mtl:app:live';
let shows = store.get(CACHE, []) || [];
let sig = '';
const bySlug = () => Object.fromEntries(shows.map(s => [s.slug, s]));
const priceOf = s => s.free ? 'Free' : s.ga && s.ga.nyp ? `From ${money(Math.max(s.ga.price, 100))}` : money((s.ga && s.ga.price) || 0);
const watchUrl = slug => '/watch/' + encodeURIComponent(slug);
const remindUrl = slug => '/api/calendar?a=ics&for=fan&slug=' + encodeURIComponent(slug);
const local = iso => new Date(iso).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
function until(iso) {
  const ms = Date.parse(iso) - Date.now();
  if (!(ms > 6e4)) return 'Starting any minute';
  const m = Math.round(ms / 6e4); if (m < 60) return `Starts in ${m} min`;
  const h = Math.floor(m / 60); if (h < 24) return `Starts in ${h} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}`;
  const d = Math.round(h / 24); return `Starts in ${d} ${d === 1 ? 'day' : 'days'}`;
}
const nameOf = (s, slug) => s ? (billing(s)[0]) : slug.replace(/-/g, ' ').replace(/[a-z]+/g, w => w[0].toUpperCase() + w.slice(1));
const paintPosters = root => $$('[data-poster]', root).forEach(d => { const u = d.dataset.poster; if (u && !d.style.backgroundImage) d.style.backgroundImage = 'url(' + JSON.stringify(u) + ')' });
const SHARE_ICON = `<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true'><path d='M12 3v12'/><path d='M7 8l5-5 5 5'/><path d='M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7'/></svg>`;

/* ---------- install ---------- */
function renderInstall() {
  const box = $('#install');
  if (isApp()) { box.innerHTML = ''; return }
  const head = `<div class='top2'><img src='https://manifesttexas.com/assets/img/mtl-app-180.png' alt='Manifest Live app icon' width='64' height='64'><div><h2>Get the app</h2><p>Your tickets, the live show and the virtual crowd, full screen with no browser bars. Free, no app store needed.</p></div></div>`;
  const safari = isIOS() && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(navigator.userAgent);
  if (isIOS()) {
    box.innerHTML = `<div class='inst'>${head}<ol class='steps'>
      <li>${safari ? 'In Safari, tap' : 'Tap'} the Share button ${SHARE_ICON}${safari ? ' (on some iPhones it is under the ••• button)' : ''}.</li>
      <li>Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.</li>
      <li>Open <b>Manifest Live</b> from your home screen. Your tickets come with you. If one is missing, tap <b>Find my tickets</b>.</li></ol></div>`;
  } else if (canPrompt()) {
    box.innerHTML = `<div class='inst'>${head}<button class='btn primary block' type='button' id='instBtn' style='margin-top:14px'>Install the app</button></div>`;
    $('#instBtn').addEventListener('click', async () => { if (await promptInstall()) box.innerHTML = ''; else renderInstall() });
  } else {
    box.innerHTML = `<div class='inst'>${head}<ol class='steps'>
      <li>Open your browser menu (⋮ or •••).</li>
      <li>Tap <b>Install app</b> or <b>Add to Home screen</b>.</li>
      <li>Open <b>Manifest Live</b> from your home screen.</li></ol></div>`;
  }
  mirrorTickets();
}
document.addEventListener('mtl:caninstall', renderInstall);
window.addEventListener('appinstalled', () => { $('#install').innerHTML = ''; toast('Installed. Open Manifest Live from your home screen.') });

/* ---------- live now ---------- */
function renderLive(mine) {
  const live = shows.filter(s => s.status === 'live');
  $('#liveSec').hidden = !live.length;
  $('#live').innerHTML = live.map(s => `<a class='livecard' href='${watchUrl(s.slug)}' data-poster='${esc(s.poster || '')}'><div class='shade'></div><div class='in'>
    <div class='row'><span class='pill live'>Live</span>${s.watching ? `<span class='pill count'>${ic('users')}${s.watching} watching</span>` : ''}</div>
    <h3>${esc(billing(s)[0])}</h3><p>${esc([billing(s)[1], s.venue].filter(Boolean).join(' · '))}</p>
    <span class='btn ${mine.has(s.slug) ? 'live' : 'primary'}'>${mine.has(s.slug) ? ic('play') + 'Watch now' : 'Get a ticket'}</span></div></a>`).join('');
}

/* ---------- my tickets ---------- */
function ticketRow(t, s) {
  const name = nameOf(s, t.slug);
  const live = s && s.status === 'live', soon = s && s.status === 'scheduled';
  const line = !s ? 'Saved on this phone' : live ? 'Live now' : s.status === 'ended' ? (s.replay ? 'Replay is up' : 'Show ended') : local(s.startsAt);
  return `<div class='tk ${t.tier === 'vip' ? 'isvip' : ''} ${live ? 'islive' : ''}' data-tk='${esc(t.slug)}'>
    <a class='tkmain' href='${watchUrl(t.slug)}'><div class='ph' data-poster='${esc((s && s.poster) || '')}'>${s && s.poster ? '' : esc(name.slice(0, 2).toUpperCase())}</div>
      <div class='tkt'><div class='row' style='gap:6px'>${t.tier === 'vip' ? `<span class='pill vip'>${ic('vip')}VIP</span>` : `<span class='pill count'>${ic('ticket')}Ticket</span>`}${live ? `<span class='pill live'>Live</span>` : ''}</div>
      <h3>${esc(name)}</h3><div class='s'>${esc(line)}</div>${soon ? `<div class='cd' data-until='${esc(s.startsAt)}'>${esc(until(s.startsAt))}</div>` : ''}<div class='kp' data-kp></div></div></a>
    <div class='tka'><a class='btn sm ${live ? 'live' : 'primary'}' href='${watchUrl(t.slug)}'>${live ? ic('play') + 'Watch' : s && s.status === 'ended' && s.replay ? ic('play') + 'Replay' : 'Open'}</a>${soon ? `<a class='btn sm ghost' href='${remindUrl(t.slug)}' data-remind>${ic('clock')}Remind me</a>` : ''}</div>
  </div>`;
}
function renderTickets() {
  const map = bySlug(), mine = passes();
  const rank = s => !s ? 3 : s.status === 'live' ? 0 : s.status === 'scheduled' ? 1 : 2;
  mine.sort((a, b) => rank(map[a.slug]) - rank(map[b.slug]) || String((map[a.slug] || {}).startsAt || '').localeCompare(String((map[b.slug] || {}).startsAt || '')));
  const done = t => { const s = map[t.slug]; return s && s.status === 'ended' && !s.replay };
  const now = mine.filter(t => !done(t)), past = mine.filter(done);
  $('#tix').innerHTML = (now.length ? now.map(t => ticketRow(t, map[t.slug])).join('') : `<div class='empty'>No tickets on this phone yet. Grab one from an upcoming stream, or tap <b>Find my tickets</b> if you already bought one.</div>`)
    + (past.length ? `<details class='pastt'><summary>Past tickets (${past.length})</summary><div class='tix'>${past.map(t => ticketRow(t, map[t.slug])).join('')}</div></details>` : '');
}

/* ---------- Keep the show: which tickets are kept, and when free replays end ---------- */
let keepMap = {}, keepAt = 0, keepBusy = false;
function keepLeft(iso) { const ms = Date.parse(iso) - Date.now(); if (!(ms > 0)) return ''; const h = Math.floor(ms / 36e5), m = Math.floor(ms % 36e5 / 6e4); return h ? `${h}h ${m}m` : `${m} min` }
function paintKeep() {
  $$('[data-tk]').forEach(row => {
    const k = keepMap[row.dataset.tk], el = row.querySelector('[data-kp]'); if (!el) return;
    let txt = '', cls = '';
    if (k && k.kept && k.status === 'ended' && k.replay) { txt = k.vip ? 'VIP: yours to keep' : 'Kept · watch anytime'; cls = 'ok' }
    else if (k && k.kept && !k.vip && k.status !== 'ended') { txt = 'You are keeping this show'; cls = 'ok' }
    else if (k && !k.kept && k.status === 'ended' && k.replay) {
      const l = k.freeOpen ? keepLeft(k.freeUntil) : '';
      txt = l ? `Free replay ends in ${l}${k.offer ? ' · keep it for ' + money(k.price) : ''}` : k.offer ? `Free replay ended · keep it for ${money(k.price)}` : 'Free replay ended';
      cls = l ? 'warn' : 'gone';
    }
    if (el.textContent !== txt) el.textContent = txt;
    el.className = 'kp ' + cls;
  });
}
async function loadKeep(force) {
  const mine = passes().map(p => ({ slug: p.slug, pass: p.pass }));
  if (!mine.length || keepBusy || (!force && Date.now() - keepAt < 60000)) return paintKeep();
  keepBusy = true;
  try { const r = await api('/api/public', { a: 'keep', do: 'mine', items: mine }); keepMap = Object.fromEntries((r.items || []).map(x => [x.slug, x])); keepAt = Date.now() } catch { }
  keepBusy = false;
  paintKeep();
}

/* ---------- upcoming and replays ---------- */
function card(s) {
  const tags = [s.status === 'live' ? `<span class='pill live'>Live</span>` : '', s.status === 'ended' && s.replay ? `<span class='pill'>Replay</span>` : '', s.vip ? `<span class='pill vip'>VIP</span>` : ''].join('');
  return `<a class='showcard' href='${watchUrl(s.slug)}'><div class='art' data-poster='${esc(s.poster || '')}'>${s.poster ? '' : `<div class='ph'>${esc(billing(s)[0])}</div>`}<div class='tags'>${tags}</div></div>
    <div class='meta'><h3>${esc(billing(s)[0])}</h3>${s.dj ? `<p class='djtag'>Artist stream</p>` : ''}<p>${esc([billing(s)[1], s.venue].filter(Boolean).join(' · '))}</p><p>${esc(local(s.startsAt))} · ${esc(priceOf(s))}</p></div></a>`;
}
function renderShows() {
  const up = shows.filter(s => s.status === 'scheduled'), past = shows.filter(s => s.status === 'ended' && s.replay);
  $('#up').innerHTML = up.length ? up.map(card).join('') : `<div class='empty'>No streams on the calendar yet. Check back soon.</div>`;
  $('#pastSec').hidden = !past.length; $('#past').innerHTML = past.map(card).join('');
}

/* ---------- live alerts, the app badge, instant opens ---------- */
function liveAlerts(mine) {
  const liveMine = shows.filter(s => s.status === 'live' && mine.has(s.slug));
  const seen = new Set(store.get(SEEN_LIVE, []) || []);
  const fresh = liveMine.filter(s => !seen.has(s.slug));
  store.set(SEEN_LIVE, liveMine.map(s => s.slug));
  try { if ('setAppBadge' in navigator) liveMine.length ? navigator.setAppBadge(liveMine.length) : navigator.clearAppBadge() } catch { }
  const box = $('#alert');
  const s = liveMine.find(x => !store.get('mtl:app:closed:' + x.slug));
  if (!s) { box.innerHTML = ''; box.dataset.slug = ''; return }
  if (box.dataset.slug === s.slug) return;
  box.dataset.slug = s.slug;
  box.innerHTML = `<div class='livealert'><span class='pill live'>Live</span><div class='grow'><b>${esc(billing(s)[0])} is live</b><span>Your ticket is ready</span></div><a class='btn sm live' href='${watchUrl(s.slug)}'>${ic('play')}Watch now</a><button type='button' aria-label='Close'>×</button></div>`;
  box.querySelector('button').addEventListener('click', () => { store.set('mtl:app:closed:' + s.slug, Date.now()); box.innerHTML = ''; box.dataset.slug = '' });
  if (fresh.some(x => x.slug === s.slug)) try { if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate([90, 50, 90]) } catch { }
}
let prefetched = '';
function prefetch(mine) {
  const urls = shows.filter(s => mine.has(s.slug) && s.status !== 'ended').map(s => watchUrl(s.slug)).slice(0, 4);
  const key = urls.join('|'); if (!urls.length || key === prefetched) return; prefetched = key;
  try {
    if (HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules')) {
      const sr = document.createElement('script'); sr.type = 'speculationrules';
      sr.textContent = JSON.stringify({ prefetch: [{ source: 'list', urls }] }); document.head.appendChild(sr);
    }
  } catch { }
}

/* ---------- drawing, only when something changed ---------- */
function renderAll(force) {
  const mine = new Set(passes().map(p => p.slug));
  const next = JSON.stringify([shows, [...mine].sort()]);
  if (next !== sig || force) {
    sig = next;
    renderLive(mine); renderTickets(); renderShows(); loadKeep();
    paintPosters(document);
    if (location.hash === '#calendar') renderCal();
  }
  liveAlerts(mine); prefetch(mine); tick();
}
function tick() { $$('[data-until]').forEach(el => { const t = until(el.dataset.until); if (el.textContent !== t) el.textContent = t }); paintKeep() }
async function load() {
  try {
    const list = (await api('/api/public?a=shows')).shows || [];
    shows = list; store.set(CACHE, list.map(s => ({ slug: s.slug, artist: s.artist, title: s.title, status: s.status, startsAt: s.startsAt, poster: s.poster, venue: s.venue, watching: s.watching, free: s.free, ga: s.ga, vip: !!s.vip, replay: !!s.replay, dj: !!s.dj, lineup: Array.isArray(s.lineup) ? s.lineup.slice(0, 20) : [] })));
    $('#offline').hidden = true;
  } catch (e) {
    if (e.status === 0) $('#offline').hidden = false;
    else if (!shows.length) $('#up').innerHTML = `<div class='empty'>${esc(e.message)}</div>`;
  }
  renderAll();
}

/* ---------- creator cams saved on this phone (from a creator's invite link) ---------- */
function renderCreator() {
  const out = {};
  try { for (let i = 0; i < localStorage.length; i++) { const key = localStorage.key(i); if (key && key.startsWith('mtl:creator:c')) { const v = store.get(key); if (v && v.k) out[key.slice(12)] = v } } } catch { }
  try {
    const m = document.cookie.split('; ').find(x => x.startsWith('mtl_cam='));
    if (m) for (const [id, v] of Object.entries(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m.slice(8)), c => c.charCodeAt(0)))))) if (!out[id] && v && v.k) { out[id] = v; store.set('mtl:creator:' + id, v) }
  } catch { }
  const list = Object.values(out).sort((a, b) => String(a.startsAt || '').localeCompare(String(b.startsAt || '')));
  $('#camSec').hidden = !list.length;
  $('#camList').innerHTML = list.map(v => `<a class='tk camtk' href='/creator?k=${encodeURIComponent(v.k)}'><div class='tkmain'><div class='ph'>${ic('live')}</div>
    <div class='tkt'><span class='pill live'>Creator</span><h3>${esc(v.artist || 'Show')}</h3><div class='s'>${esc(v.startsAt ? local(v.startsAt) : '')}</div></div></div>
    <div class='tka'><span class='btn sm primary'>Open my cam</span></div></a>`).join('');
}

/* ---------- the host: every back office in one place ---------- */
function renderHost() {
  const on = !!store.get('mtl:admin');
  $('#hostSec').hidden = !on;
  if (!on) return;
  $('#hostBox').innerHTML = `<p class='steel' style='margin:0'>Your shows, bookings and teams across Manifest Texas Live and manifesttexas.com.</p>
    <div class='acts'><a class='btn primary' href='/admin#shows'>Control room</a><a class='btn' href='/admin#cal'>${ic('calendar')}Booking calendar</a><a class='btn' href='/admin#bookings'>Venue stream bookings</a><a class='btn' href='/admin#djs'>Artists &amp; teams</a><a class='btn' href='/admin#venues'>Venues &amp; payouts</a><a class='btn' href='/admin#email'>Fans &amp; email</a><a class='btn' href='https://manifesttexas.com/#hq'>Manifest Texas HQ</a></div>`;
}

/* ---------- artists (and their teams): apply, log in, or finish an invite ---------- */
function renderDj() {
  const dj = store.get('mtl:dj'), inv = store.get('mtl:djinv');
  $('#djBox').innerHTML = `<p class='steel' style='margin:0'>${inv ? 'You have an invite to stream on Manifest Live. Finish signing up to book your show.' : dj ? 'Your Studio: your followers, streams, soundchecks, stream key and payouts.' : 'Your own page on Manifest Live: go live, sell tickets, take tips and build a following. Artists, DJs, crews, venues and creators. Managers and agents log in here too.'}</p>
    <div class='acts'>${inv ? `<a class='btn primary' href='/studio'>Finish your invite</a>` : dj ? `<a class='btn primary' href='/studio#shows'>Open Artist Studio</a><a class='btn' href='/studio#cal'>${ic('calendar')}Book on my calendar</a>` : `<a class='btn primary' href='/studio?apply=1'>Apply to stream</a><a class='btn' href='/studio'>Artist or team login</a>`}</div>`;
}

/* ---------- the show calendar (/app#calendar): every stream by day, with set times and reminders ---------- */
const MYTZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || '' } catch { return '' } })();
const pad2 = n => String(n).padStart(2, '0');
const ymdOf = ms => { const d = new Date(ms); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}` };
const SET_RE = /^([0-9]{1,2}):([0-9]{2}) ?([ap])[.]?m[.]? ?[–—-] ?([0-9]{1,2}):([0-9]{2}) ?([ap])[.]?m[.]? ?(?:·|[|]) ?(.*)$/i;
const ONE_RE = /^([0-9]{1,2}):([0-9]{2}) ?([ap])[.]?m[.]? ?(?:·|[|]|[–—-]) ?(.*)$/i;
function setsOf(s) {
  return (s.lineup || []).map(l => String(l || '').trim()).filter(Boolean).map(t => {
    let m = SET_RE.exec(t);
    if (m) return { time: `${+m[1]}:${m[2]} ${m[3].toUpperCase()}M – ${+m[4]}:${m[5]} ${m[6].toUpperCase()}M`, name: m[7].trim() };
    m = ONE_RE.exec(t);
    if (m) return { time: `${+m[1]}:${m[2]} ${m[3].toUpperCase()}M`, name: m[4].trim() };
    return { time: '', name: t };
  });
}
let calY = 0, calM = 0, calSel = '', wasCal = null;
const clockLocal = ms => new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const tzShort = ms => new Date(ms).toLocaleTimeString('en-US', { timeZoneName: 'short' }).split(' ').pop() || '';
const calShows = () => shows.map(s => ({ ...s, ms: Date.parse(s.startsAt || '') })).filter(s => s.ms).sort((a, b) => a.ms - b.ms);
function calStart() {
  const list = calShows(), now = Date.now(), t = ymdOf(now);
  const next = list.find(s => s.ms > now - 6 * 36e5);
  calSel = list.some(s => ymdOf(s.ms) === t) || !next ? t : ymdOf(next.ms);
  calY = +calSel.slice(0, 4); calM = +calSel.slice(5, 7) - 1;
}
function showRow(s, mine) {
  const live = s.status === 'live', sets = setsOf(s), timed = sets.some(x => x.time);
  const pills = [live ? `<span class='pill live'>Live</span>` : s.status === 'ended' ? `<span class='pill'>${s.replay ? 'Replay' : 'Ended'}</span>` : '', mine ? `<span class='pill vip'>${ic('ticket')}Your ticket</span>` : '', s.dj ? `<span class='pill'>Artist stream</span>` : ''].join('');
  const btn = mine ? `<a class='btn sm ${live ? 'live' : 'primary'}' href='${watchUrl(s.slug)}'>${live ? ic('play') + 'Watch now' : s.status === 'ended' && s.replay ? ic('play') + 'Replay' : 'Open'}</a>`
    : s.status === 'ended' && !s.replay ? '' : `<a class='btn sm ${live ? 'live' : 'primary'}' href='${watchUrl(s.slug)}'>${live ? ic('play') + 'Watch' : s.status === 'ended' ? ic('play') + 'Replay' : 'Get a ticket · ' + esc(priceOf(s))}</a>`;
  return `<div class='cs${live ? ' live' : ''}'><div class='ct'><b>${esc(clockLocal(s.ms))}</b><small>${esc(tzShort(s.ms))}</small></div>
    <div style='min-width:0'>${pills ? `<div class='row' style='gap:6px'>${pills}</div>` : ''}<h3>${esc(billing(s)[0])}</h3><div class='s'>${esc([billing(s)[1], s.venue].filter(Boolean).join(' · '))}</div>
      ${sets.length ? `<ul class='sets'>${sets.map(x => `<li>${x.time ? esc(x.time) + ' · ' : ''}<b>${esc(x.name)}</b></li>`).join('')}</ul>${timed && MYTZ !== 'America/Chicago' ? `<div class='fine' style='margin-top:4px'>Set times are Texas time.</div>` : ''}` : ''}</div>
    <div class='acts'>${btn}${s.status === 'scheduled' ? `<a class='btn sm ghost' href='${remindUrl(s.slug)}' data-remind>${ic('clock')}Remind me</a>` : ''}</div></div>`;
}
function renderCal() {
  const box = $('#calView'); if (!box) return;
  if (!calSel) calStart();
  const list = calShows(), mine = new Set(passes().map(p => p.slug)), t = ymdOf(Date.now());
  const byDay = new Map();
  for (const s of list) { const k = ymdOf(s.ms); if (!byDay.has(k)) byDay.set(k, []); byDay.get(k).push(s) }
  const first = new Date(calY, calM, 1), start = new Date(calY, calM, 1 - first.getDay());
  let cells = '';
  for (let i = 0; i < 42; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i), ymd = ymdOf(d.getTime()), out = d.getMonth() !== calM;
    if (i === 35 && out) break;
    const day = byDay.get(ymd) || [];
    const dots = day.slice(0, 4).map(s => `<i class='${s.status === 'live' ? 'live' : mine.has(s.slug) ? 'mine' : ''}'></i>`).join('');
    const label = d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) + (day.length ? ', ' + day.length + (day.length === 1 ? ' stream' : ' streams') : '');
    cells += `<button type='button' class='mday${out ? ' out' : ''}${ymd < t ? ' past' : ''}${ymd === t ? ' today' : ''}${ymd === calSel ? ' sel' : ''}' data-cday='${ymd}' aria-label='${esc(label)}'>${d.getDate()}<span class='dots'>${dots}</span></button>`;
  }
  const sel = byDay.get(calSel) || [], selDate = new Date(+calSel.slice(0, 4), +calSel.slice(5, 7) - 1, +calSel.slice(8, 10));
  const upcoming = list.filter(s => s.status !== 'ended' && ymdOf(s.ms) !== calSel && s.ms > Date.now() - 4 * 36e5).slice(0, 6);
  const dj = store.get('mtl:dj'), host = store.get('mtl:admin');
  const note = host ? `<div class='calnote'><b>Your booking calendar</b><p>Open nights, every artist's soundcheck and set times, and alerts on your phone.</p><a class='btn sm primary' href='/admin#cal'>Open the control room calendar</a></div>`
    : dj ? `<div class='calnote'><b>Book a time, see your soundchecks</b><p>Pick an open night, book your soundcheck, and add your set times.</p><a class='btn sm primary' href='/studio#cal'>Open my calendar</a></div>` : '';
  box.innerHTML = `<div class='calhead'><h1>${esc(first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }))}</h1>
      <div class='row'><button class='btn sm' type='button' data-cmon='-1' aria-label='Previous month'>‹</button><button class='btn sm' type='button' data-cmon='0'>Today</button><button class='btn sm' type='button' data-cmon='1' aria-label='Next month'>›</button></div></div>
    <div class='mgrid'>${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(x => `<div class='dow'>${x}</div>`).join('')}${cells}</div>
    <div class='calleg'><span><i style='background:var(--steel)'></i>Stream</span><span><i style='background:var(--vip)'></i>You have a ticket</span><span><i style='background:var(--live)'></i>Live now</span></div>
    ${note}
    <div class='calday'><h2>${esc(selDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }))}</h2>
      ${sel.length ? sel.map(s => showRow(s, mine.has(s.slug))).join('') : `<p class='muted' style='margin:0'>No streams this day.</p>`}</div>
    ${upcoming.length ? `<div class='calday'><h2>Coming up</h2>${upcoming.map(s => `<div class='cdate'>${esc(new Date(s.ms).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }))}</div>` + showRow(s, mine.has(s.slug))).join('')}</div>` : ''}`;
}
$('#calView').addEventListener('click', e => {
  const d = e.target.closest('[data-cday]');
  if (d) { calSel = d.dataset.cday; calY = +calSel.slice(0, 4); calM = +calSel.slice(5, 7) - 1; renderCal(); return }
  const mo = e.target.closest('[data-cmon]');
  if (mo) {
    const n = +mo.dataset.cmon, t = ymdOf(Date.now());
    if (!n) { calSel = t; calY = +t.slice(0, 4); calM = +t.slice(5, 7) - 1 }
    else { const x = new Date(calY, calM + n, 1); calY = x.getFullYear(); calM = x.getMonth(); calSel = t.slice(0, 7) === `${calY}-${pad2(calM + 1)}` ? t : `${calY}-${pad2(calM + 1)}-01` }
    renderCal();
  }
});
function setView() {
  const cal = location.hash === '#calendar';
  $('.amain').classList.toggle('cal', cal);
  if (cal) renderCal();
  if (wasCal !== null && wasCal !== cal) window.scrollTo(0, 0);
  wasCal = cal;
}
window.addEventListener('hashchange', setView);

/* ---------- find my tickets by email ---------- */
function findModal() {
  modal(`<h3>Find my tickets</h3><p class='steel'>Enter the email you used at checkout. Every ticket on that email opens in this app.</p>
    <form id='ff'><label class='field'><span>Email</span><input type='email' name='email' autocomplete='email' inputmode='email' required></label><button class='btn primary block'>Find my tickets</button><p class='err'></p></form>`, {
    onOpen: (m, close) => m.querySelector('#ff').addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target, b = f.querySelector('button'); busy(b, true, 'Looking…');
      if (!shows.length) await load();
      const look = shows.filter(s => s.status !== 'ended' || s.replay), email = f.email.value.trim();
      let found = 0, r;
      try { r = await api('/api/public', { a: 'restoreall', email }) }
      catch (err) { f.querySelector('.err').textContent = err.message; busy(b, false); return }
      for (const t of r.tickets || []) { store.set('mtl:pass:' + t.slug, { pass: t.pass, tier: t.tier, name: t.name || '' }); found++ }
      if (found) { close(); toast(found === 1 ? 'Found your ticket' : `Found ${found} tickets`); mirrorTickets(); renderAll(true); $('#tickets').scrollIntoView({ block: 'start', behavior: 'smooth' }) }
      else { f.querySelector('.err').textContent = look.length ? 'No tickets found for that email. Check it is the one you used at checkout.' : 'There are no shows on sale right now.'; busy(b, false) }
    })
  });
}
$('#findBtn').addEventListener('click', findModal);
document.addEventListener('click', e => { if (e.target.closest('[data-remind]')) toast('Opening your calendar. Tap Add to get reminders.') });

/* ---------- start ---------- */
if (store.get('mtl:admin')) { $('#hostLink').textContent = 'Control room'; $('#hostLink').href = '/admin#shows' }
if (bringTickets()) toast('Your tickets are here');
renderInstall();
renderCreator();
renderHost();
renderDj();
setView();
if (shows.length) renderAll(); else { $('#tix').innerHTML = `<div class='skel'></div><div class='skel'></div>`; $('#up').innerHTML = `<div class='skel tall'></div><div class='skel tall'></div>` }
load();
if (location.hash === '#install') setTimeout(() => $('#install').scrollIntoView({ block: 'start' }), 60);
every(30000, load);
setInterval(() => { if (!document.hidden) tick() }, 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { load(); loadKeep(true); renderCreator(); renderHost(); renderDj() } });
window.addEventListener('online', load);
window.addEventListener('pageshow', e => { if (e.persisted) load() });

/* ---------- channels: live now, the ones you follow, then the most followed (the rest are on /channels) ---------- */
async function loadChannels() {
  try {
    const { channels = [] } = await api('/api/channels?a=list'), mine = (store.get('mtl:following') || {}).h || {}, box = $('#chanRow'); if (!box || !channels.length) return;
    box.innerHTML = channels.slice().sort((a, b) => !!b.live - !!a.live || !!mine[b.handle] - !!mine[a.handle]).slice(0, 12).map(c => `<a href='/artist/${encodeURIComponent(c.handle)}' style='flex:0 0 96px;width:96px;text-align:center;text-decoration:none'><span class='avatar ${c.live ? 'live' : ''}' style="display:grid;margin:0 auto 8px;${c.avatar ? `background-image:url('${esc(c.avatar)}')` : ''}">${c.avatar ? '' : esc((c.name || '?')[0])}</span><b style='display:block;font-size:13.5px;line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap'>${esc(c.name)}</b>${c.live ? `<span class='pill live' style='margin-top:4px'>Live</span>` : mine[c.handle] ? `<small class='steel'>Following</small>` : ''}</a>`).join('');
    $('#chanSec').hidden = false;
  } catch { }
}
loadChannels(); every(60000, loadChannels);
