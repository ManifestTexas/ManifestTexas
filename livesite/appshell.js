// Tickets (/app): every ticket on this phone as an object (.tk2 in css/31-fans.css, the same one the show page draws), with who's going on it (list.js) and a main
// button that changes with the night: Bring your people (the calendar is by the date), then Walk in, then Watch now. Under them: finding a ticket by email, go-live alerts (alerts.js puts its row in #app), getting the app,
// what's coming up, and the calendar (/app#calendar). Tickets are the ones the show page saves on this phone.
// Opens at once from the last list it saw (even offline), then refreshes quietly. Every time is the fan's own (time.js).
import { $, $$, api, esc, money, toast, modal, store, every, copy, billing, priceOf, inIos, toCome, VIP } from './common.js';
import { showTime, day, clock, both, setTimes } from './time.js';
import { ic } from './icons.js';
import { isApp, isIOS, inApp, passes, bringTickets, mirrorTickets, canPrompt, promptInstall } from './app-mode.js';
import { calendar } from './ticket.js';
import { addSteps } from './homestep.js';

const CACHE = 'mtl:app:shows', SEEN_LIVE = 'mtl:app:live', DOORS = 36e5;   // the last hour before a show, the ticket's button walks you into its room
let shows = store.get(CACHE, []) || [], fresh = false, sig = '';
const bySlug = () => Object.fromEntries(shows.map(s => [s.slug, s]));
const url = slug => '/watch/' + encodeURIComponent(slug), room = slug => '/vr/' + encodeURIComponent(slug);
const at = iso => `${day(iso)}, ${clock(iso)}`, ms = s => Date.parse((s && s.startsAt) || '') || 0;
const nameOf = (s, slug) => s ? billing(s)[0] : slug.replace(/-/g, ' ').replace(/[a-z]+/g, w => w[0].toUpperCase() + w.slice(1));
const native = () => typeof window.mtlNative === 'function';

/* ---------- a ticket, and where its night is ---------- */
const phase = s => !s ? 'kept' : s.status === 'live' ? 'live' : s.status === 'ended' ? s.replay ? 'replay' : 'over' : !toCome(s) ? 'over' : ms(s) - Date.now() < DOORS ? 'door' : 'soon';
const seal = s => { const t = s && showTime(s.startsAt).tile; return t ? `<b>${esc(t.big)}</b><span>${esc(t.top.split(/,?\s+/).pop())}</span>` : ic('ticket') };
const wait = s => { const t = showTime(s.startsAt), h = t.home; return t.soon + (h ? `. That’s ${h}` : '') };
function ticket(t, s, gold) {
  const p = phase(s), href = p === 'door' ? room(t.slug) : url(t.slug), first = String(t.name || '').trim().split(/\s+/)[0], vip = VIP && t.tier === 'vip', b = `btn${gold ? ' primary' : ''}`;
  const L = p === 'live' ? ['<span class="pill live">Live</span>On right now'] : p === 'kept' ? [fresh ? 'Saved on this phone' : '&nbsp;'] : p === 'replay' ? [`${esc(day(s.startsAt))}, the replay`, '<span data-kp></span>'] : [esc(at(s.startsAt)), `<span data-wait="${esc(s.slug)}">${esc(wait(s))}</span>`];
  L.push(`${first ? `${esc(first)}<em class="tk2-pl"></em>, ` : ''}${first ? '' : '<em class="tk2-pl"></em>'}${vip ? 'VIP' : first ? 'virtual ticket' : 'Virtual ticket'}`); const near = p === 'soon' || p === 'door' || p === 'live';
  const act = `${near ? '<button type="button" class="tk2-w" data-who hidden></button>' : ''}<div class="tk2-a">${p === 'soon' ? `<button type="button" class="${b}" data-bring>Bring your people</button>` : `<a class="${b}" href="${href}">${{ live: 'Watch now', door: 'Walk in', replay: 'Watch the replay', kept: 'Open the show' }[p]}</a>${near ? `<button type="button" class="btn sq" data-bring aria-label="Bring your people">${ic('invite')}</button>` : ''}`}</div>`;
  return `<article class="tk2${vip ? ' vip' : ''}${p === 'live' ? ' live' : ''}" data-tk="${esc(t.slug)}"><div class="tk2-seal" aria-hidden="true">${seal(s)}</div><div class="tk2-body"><h3><a href="${url(t.slug)}">${esc(nameOf(s, t.slug))}</a></h3>${p === 'soon' ? `<button type="button" class="tk2-cal" data-cal="${esc(t.slug)}" aria-label="Add to calendar">${ic('calendar')}</button>` : ''}${L.map(x => `<p>${x}</p>`).join('')}${act}</div></article>`;
}
function renderTickets() {
  const map = bySlug(), R = { live: 0, door: 1, soon: 2, kept: 3, replay: 4, over: 5 }, all = passes().map(t => ({ t, s: map[t.slug], p: phase(map[t.slug]) })).sort((a, b) => R[a.p] - R[b.p] || (a.p === 'replay' || a.p === 'over' ? ms(b.s) - ms(a.s) : ms(a.s) - ms(b.s)));
  const now = all.filter(x => x.p !== 'over'), past = all.filter(x => x.p === 'over');
  $('#tix').innerHTML = now.length ? now.map((x, i) => ticket(x.t, x.s, !i && (x.p === 'live' || x.p === 'door'))).join('')
    : `<article class="tk2 nil"><div class="tk2-seal" aria-hidden="true"></div><div class="tk2-body"><h3>No tickets here yet</h3><p>When you get one, it’s kept here.</p><button type="button" class="btn primary" data-find>Find my ticket</button></div></article>`;
  $('#findRow').hidden = !now.length; const old = $('#pastTix'); if (old) old.remove();
  if (past.length) $('#tickets').insertAdjacentHTML('beforeend', `<div class="i-folds" id="pastTix"><details><summary>Past tickets</summary><div class="lrows">${past.map(x => `<a href="${url(x.t.slug)}"><b>${esc(nameOf(x.s, x.t.slug))}</b><span>${esc(day(x.s.startsAt))}${x.s.status === 'scheduled' ? '. It didn’t stream' : ''}</span></a>`).join('')}</div></details></div>`);
}

/* ---------- your people at each show (list.js): who's going, and a plus by your name for everyone who came with your link ---------- */
const GO = 'mtl:app:going'; let goMap = store.get(GO, {}) || {}, goAt = 0, LL = null;
function paintGo() {
  for (const row of LL ? $$('[data-tk]') : []) {
    const d = goMap[row.dataset.tk], el = $('[data-who]', row); if (!el) continue; const pl = (d && d.me && d.me.pl) || 0, on = d && d.on && LL.total(d), D = on && d.me && d.me.on ? { ...d, list: [{ me: 1, n: '' }, ...d.list] } : d;
    const h = on ? `${d.list.length ? LL.faces(d.list, 3, 30) : ''}<span>${LL.say(D, { are: '', is: '' })}</span>` : ''; if (el._h !== h) { el._h = h; el.innerHTML = h; el.hidden = !h } $('.tk2-pl', row).textContent = pl ? ` +${pl}` : ''; row.classList.toggle('gold', pl >= LL.GOLD);
  }
}
async function going(force) {
  const map = bySlug(), items = passes().filter(t => ['soon', 'door', 'live'].includes(phase(map[t.slug]))).map(t => ({ slug: t.slug, pass: t.pass })).slice(0, 12); if (!items.length) return; if (!LL) LL = await import('./list.js').catch(() => null); if (!LL) return; paintGo();
  if (!force && Date.now() - goAt < 9e4) return; goAt = Date.now(); try { const r = await LL.ask('tickets', { items }); goMap = r.shows || {}; store.set(GO, goMap); goneOff(r.off || {}) } catch { goAt = 0 } paintGo();
}

// tickets that don't open their show anymore: refunded, or given to a friend. They come off the phone, and it says so once
function goneOff(off) {
  const L = passes().filter(p => off[p.slug]); if (!L.length) return; const map = bySlug(); for (const p of L) store.del('mtl:pass:' + p.slug); mirrorTickets(); renderAll(true);
  toast(L.length > 1 ? `${L.length} tickets came off this phone: they were refunded, or given to a friend.` : `Your ticket to ${nameOf(map[L[0].slug], L[0].slug)} was ${off[L[0].slug] === 'given' ? 'given to a friend' : 'refunded'}, so it came off this phone.`);
}

/* ---------- Keep the show: which tickets are kept, and when free replays end ---------- */
let keepMap = {}, keepAt = 0, keepBusy = false;
const keepFor = k => money(inIos() && k.base ? k.base : k.price);
function keepLeft(iso) { const t = Date.parse(iso) - Date.now(); if (!(t > 0)) return ''; const h = Math.floor(t / 36e5); return h > 1 ? `another ${h} hours` : h ? 'another hour' : `another ${Math.max(1, Math.floor(t / 6e4))} min` }
function paintKeep() {
  for (const el of $$('[data-kp]')) {
    const row = el.closest('[data-tk]'), k = keepMap[row.dataset.tk], b = $('.btn', row); let t = '', w = 'Watch the replay';
    if (k && k.replay && k.status === 'ended') { const l = k.freeOpen ? keepLeft(k.freeUntil) : ''; t = k.kept ? 'Yours to keep' : l ? `Free for ${l}${k.offer ? `. Keep it for ${keepFor(k)}` : ''}` : 'The free replay is over'; if (!k.kept && !l) w = k.offer ? `Keep it, ${keepFor(k)}` : '' }
    if (el.textContent !== t) el.textContent = t; if (b.textContent !== w) { b.textContent = w; b.hidden = !w }
  }
}
async function loadKeep(force) {
  const mine = passes().map(p => ({ slug: p.slug, pass: p.pass })); if (!mine.length || keepBusy || (!force && Date.now() - keepAt < 60000)) return paintKeep(); keepBusy = true;
  try { const r = await api('/api/public', { a: 'keep', do: 'mine', items: mine }); keepMap = Object.fromEntries((r.items || []).map(x => [x.slug, x])); keepAt = Date.now() } catch { }
  keepBusy = false; paintKeep();
}

/* ---------- what's coming up ---------- */
const card = (s, mine) => `<a class="showcard${s.status === 'live' ? ' is-live' : ''}" href="${url(s.slug)}" data-art><div class="art"${s.poster ? ` data-bg="${esc(s.poster)}"` : ''}>${s.poster ? '' : `<div class="ph">${esc(billing(s)[0])}</div>`}${s.status === 'live' ? '<div class="tags"><span class="pill live">Live</span></div>' : ''}</div>
    <div class="meta"><h3>${esc(billing(s)[0])}</h3><p>${s.status === 'live' ? 'On right now' : esc(at(s.startsAt))}</p><p>${mine.has(s.slug) ? 'You have a ticket' : esc(priceOf(s))}</p></div></a>`;
function renderUp(mine) {
  const up = shows.filter(s => s.status === 'live' || toCome(s)).sort((a, b) => (b.status === 'live') - (a.status === 'live') || ms(a) - ms(b));
  $('#up').innerHTML = up.length ? up.slice(0, 12).map(s => card(s, mine)).join('') : '<p class="f-none">Nothing on the calendar yet. <a href="/channels">See who plays here</a></p>';
}

/* ---------- when your show goes live: a buzz, and a number on the app's icon ---------- */
function alive(mine) {
  const L = shows.filter(s => s.status === 'live' && mine.has(s.slug)), seen = new Set(store.get(SEEN_LIVE, []) || []), news = L.some(s => !seen.has(s.slug)); store.set(SEEN_LIVE, L.map(s => s.slug));
  try { if ('setAppBadge' in navigator) L.length ? navigator.setAppBadge(L.length) : navigator.clearAppBadge() } catch { }
  if (news) try { if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate([90, 50, 90]) } catch { }
}

/* ---------- drawing, only when something changed ---------- */
function renderAll(force) {
  const P = passes(), mine = new Set(P.map(p => p.slug)), next = JSON.stringify([shows, fresh, P.map(p => [p.slug, p.tier]), shows.filter(s => mine.has(s.slug)).map(phase)]);
  if (next !== sig || force) { sig = next; renderTickets(); renderUp(mine); loadKeep(); going(); if (cal()) renderCal() }
  alive(mine); tick();
}
function tick() { const map = bySlug(); for (const el of $$('[data-wait]')) { const s = map[el.dataset.wait], t = s && wait(s); if (t && el.textContent !== t) el.textContent = t } paintKeep() }
async function load() {
  try {
    const list = (await api('/api/public?a=shows')).shows || []; shows = list; fresh = true;
    store.set(CACHE, list.map(s => ({ slug: s.slug, artist: s.artist, title: s.title, status: s.status, startsAt: s.startsAt, poster: s.poster, venue: s.venue, free: s.free, ga: s.ga, ff: s.ff, vip: !!s.vip, replay: !!s.replay, lineup: Array.isArray(s.lineup) ? s.lineup.slice(0, 20) : [] })));
    $('#offline').hidden = true;
  } catch (e) { if (e.status === 0) $('#offline').hidden = false; else if (!shows.length) { $('#up').innerHTML = `<p class="f-none">${esc(e.message)}</p>`; if (!passes().length) renderTickets(); return } }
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
  const L = Object.values(out).sort((a, b) => String(a.startsAt || '').localeCompare(String(b.startsAt || ''))); $('#camSec').hidden = !L.length;
  $('#camSec').innerHTML = L.map(v => `<article class="tk2"><div class="tk2-seal" aria-hidden="true">${ic('live')}</div><div class="tk2-body"><h3>${esc(v.artist || 'Show')}</h3>${v.startsAt ? `<p>${esc(at(v.startsAt))}</p>` : ''}<p>${v.booth ? 'You’re playing this one' : 'You’re filming this one'}</p><a class="btn" href="/creator?k=${encodeURIComponent(v.k)}">${v.booth ? 'Open my booth' : 'Open my cam'}</a></div></article>`).join('');
}

/* ---------- the people who run things: the owner, an artist, someone with an invite to finish ---------- */
function renderDesk() {
  const host = store.get('mtl:admin'), dj = store.get('mtl:dj'), inv = store.get('mtl:djinv'), row = ([h, t, s]) => `<a href="${h}"><b>${t}</b><span>${s}</span></a>`;
  const L = [...(host ? [['/admin#shows', 'Control room', 'Your shows, artists, venues and fans.'], ['/admin#cal', 'Booking calendar', 'Open nights, soundchecks and set times.'], ['https://manifesttexas.com/#hq', 'Manifest HQ', 'Everything in person.']] : []), ...(dj ? [['/studio#shows', 'My studio', 'Your shows, your stream key and your money.'], ['/studio#cal', 'My calendar', 'Book a night, a soundcheck or your set times.']] : [])];
  $('#hostSec').hidden = !L.length; $('#hostBox').innerHTML = L.map(row).join('');
  $('#invSec').hidden = !inv; $('#invSec').innerHTML = inv ? row(['/studio', 'Finish your invite', 'You’ve been invited to play on Manifest. Finish signing up to book your show.']) : '';
}

/* ---------- getting the app: the phone's own prompt where there is one, three short steps where there isn't ---------- */
const install = () => promptInstall().then(ok => { if (ok) $('#install').hidden = true });
function getApp(e) {
  if (e && canPrompt()) return install();   // a tap can open the phone's own prompt; arriving at /app#install can't, so that opens the sheet
  const host = inApp(); if (host) return modal(`<h3>Get the app</h3><p class="steel">${host} opened this page in a browser of its own, and that one has no home screen. Copy the address, paste it in ${isIOS() ? 'Safari' : 'Chrome'}, and tap Get the app there.</p><button type="button" class="btn primary block" data-cp>Copy the address</button>`, { onOpen: (m, close) => $('[data-cp]', m).addEventListener('click', () => { close(); copy(location.origin + '/app#install', `Copied. Paste it in ${isIOS() ? 'Safari' : 'Chrome'}.`) }) });
  mirrorTickets();
  modal(`<h3>Get the app</h3><p class="steel">It’s this site on your home screen, full screen. Your tickets come with you.</p><div data-how><ol class="f-steps">${(isIOS()
    ? [...addSteps(ic('share', 'alone')), 'Open Manifest Live from your home screen.']
    : ['Tap the three dots by the address.', 'Tap Install and create shortcut, then Install. On some phones it says Install app, or Add to Home screen.', 'Open Manifest Live from there.']).map(x => `<li>${x}</li>`).join('')}</ol></div><div class="yn"><button type="button" class="btn block" data-film>${ic('play')}Watch how</button><button type="button" class="btn block" data-close>Done</button></div>`, {
    onOpen: (sh, close) => { sh.querySelector('[data-film]').addEventListener('click', () => import('./film.js').then(F => F.film('getapp', 'Get the app')).catch(() => toast('The film didn’t load. Check your signal and try again.', true))); const how = sh.querySelector('[data-how]'), ready = () => { if (canPrompt() && how.isConnected) { how.innerHTML = '<div class="yn"><button type="button" class="btn primary block">Install</button></div>'; how.querySelector('button').addEventListener('click', () => { close(); install() }) } }; ready(); document.addEventListener('mtl:caninstall', ready) }
  });
}
$('#install').hidden = isApp() || native(); $('#instBtn').addEventListener('click', getApp);
addEventListener('appinstalled', () => { $('#install').hidden = true; toast('It’s on your home screen. Open Manifest Live from there.') });

/* ---------- find my ticket, by email (findticket.js: a ticket that cost money takes the code we email, or the card that paid) ---------- */
const finder = () => import('./findticket.js'), keep = T => { for (const t of T) { store.set('mtl:pass:' + t.slug, { pass: t.pass, tier: t.tier, name: t.name || '' }); if (t.gifts) store.set('mtl:gifts:' + t.slug, [...new Set([...(store.get('mtl:gifts:' + t.slug, []) || []), ...t.gifts])]) } };
async function got(r) {
  const T = r.tickets || []; if (!fresh) await load(); if (!T.length) return shows.some(s => s.status !== 'ended' || s.replay) ? 'No ticket under that email. Try the one you used when you got it.' : 'There are no shows on right now.';
  keep(T); if (!passes().length) return void (location.href = `${url(T[0].slug)}#ticket=${T[0].pass}`);   // a browser that keeps nothing: straight into the show, with the ticket in the address
  toast(T.length === 1 ? 'Here’s your ticket' : `Here are your ${T.length} tickets`); mirrorTickets(); renderAll(true); scrollTo({ top: 0, behavior: 'smooth' });
}
const find = async o => (await finder()).findTicket({ got, ...o });
// a button in the code's email opened this page, or they're back from Mail with the code and the phone had let the page go
async function comeBack() {
  if (!/^#(open|copy)=/.test(location.hash) && !store.get('mtl:find')) return;
  const F = await finder(), l = F.fromLink(), o = !l && F.waiting(), at = async x => { const m = await got(await F.openBy(x)); if (m) throw new Error(m) }; if (l && l.copy) return F.copyCode(l, at);
  if (o) return find({ email: o.email, step: 'code', at: o.at }); if (l) try { await at({ email: l.email, code: l.code }) } catch (x) { find({ email: l.email, step: 'code', err: x.message }) }
}
// signed in to Manifest Social? Then their tickets come by themselves, on any phone they sign in on. Looked up a few times a day, and quietly
async function bringMine() {
  const t = store.get('mtl:me'); if (!t || !t.tok || Date.now() - (store.get('mtl:synced') || 0) < 6 * 36e5) return;
  try { const r = await api('/api/public', { a: 'mytickets' }, { headers: { authorization: 'Bearer ' + t.tok } }), have = new Set(passes().map(p => p.slug)), N = (r.tickets || []).filter(x => !have.has(x.slug)); store.set('mtl:synced', Date.now()); if (N.length) { keep(N); mirrorTickets(); renderAll(true) } } catch { }
}

/* ---------- the calendar (/app#calendar): a month at a time, then the day you picked ---------- */
const cal = () => location.hash === '#calendar', two = n => String(n).padStart(2, '0'), ymd = t => { const d = new Date(t); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}` };
// weeks start on Sunday in the US and a few other places, and on Monday nearly everywhere else: the phone knows
const SUNDAY = (() => { const l = navigator.language || 'en-US'; try { const o = new Intl.Locale(l), w = o.getWeekInfo ? o.getWeekInfo() : o.weekInfo; if (w && w.firstDay) return w.firstDay === 7 } catch { } return !/-/.test(l) ? /^en/i.test(l) : /-(US|CA|MX|BR|CO|PE|VE|PH|JP|KR|TW|HK|IN|IL|ZA)\b/i.test(l) })();
let Y = 0, M = 0, sel = '';
const dated = () => shows.filter(ms).sort((a, b) => ms(a) - ms(b));
function calRow(s, mine, i) {
  const live = s.status === 'live', have = mine.has(s.slug), over = s.status === 'ended', S = setTimes(s.startsAt, s.lineup || []), sub = [billing(s)[1], s.venue].filter(x => x && !/\bpresents?\b/i.test(x)).join(', '), h = both(s.startsAt);
  const b = live ? [url(s.slug), 'Watch now'] : have ? [url(s.slug), over ? 'Watch the replay' : 'Open the show'] : over ? [url(s.slug), 'Watch the replay'] : [url(s.slug), s.free ? 'Get a free ticket' : `Get a ticket, ${priceOf(s).replace('From ', 'from ')}`];
  return `<article class="f-show"><p class="f-show-t">${live ? '<span class="pill live">Live</span>' : esc(clock(s.startsAt))}</p><div><h3><a href="${url(s.slug)}">${esc(billing(s)[0])}</a></h3>${sub ? `<p>${esc(sub)}</p>` : ''}${h && !live ? `<p>${esc(h)}</p>` : ''}${have ? '<p class="f-show-h">You have a ticket</p>' : ''}
    ${S.length ? `<ul>${S.map(x => `<li>${x.a ? `<span>${esc(clock(x.a))} to ${esc(clock(x.b))}</span>` : ''}${esc(x.name)}</li>`).join('')}</ul>` : ''}${over && !s.replay ? '<p>This one’s over</p>' : `<div class="f-show-a"><a class="btn${live && !i ? ' primary' : ''}" href="${b[0]}">${esc(b[1])}</a>${s.status === 'scheduled' ? `<button type="button" class="btn" data-cal="${esc(s.slug)}">Add to calendar</button>` : ''}</div>`}</div></article>`;
}
function renderCal() {
  const L = dated(), mine = new Set(passes().map(p => p.slug)), today = ymd(Date.now()), by = {}; for (const s of L) (by[ymd(ms(s))] = by[ymd(ms(s))] || []).push(s);
  if (!sel) { const next = L.find(s => ms(s) > Date.now() - 6 * 36e5); sel = by[today] || !next ? today : ymd(ms(next)); [Y, M] = [+sel.slice(0, 4), +sel.slice(5, 7) - 1] }
  const first = new Date(Y, M, 1), pad = (first.getDay() - (SUNDAY ? 0 : 1) + 7) % 7, n = new Date(Y, M + 1, 0).getDate(), W = ['S', 'M', 'T', 'W', 'T', 'F', 'S'], D = new Date(+sel.slice(0, 4), +sel.slice(5, 7) - 1, +sel.slice(8));
  let cells = '<i></i>'.repeat(pad), kinds = new Set();
  for (let i = 1; i <= n; i++) {
    const k = `${Y}-${two(M + 1)}-${two(i)}`, S = by[k] || [], has = S.length, my = S.some(s => mine.has(s.slug)), on = S.some(s => s.status === 'live'), c = `f-day${has ? ' has' : ''}${my ? ' my' : ''}${on ? ' on' : ''}${k === today ? ' now' : ''}${k === sel ? ' sel' : ''}`; if (my) kinds.add('my'); if (on) kinds.add('on'); if (S.some(s => !mine.has(s.slug))) kinds.add('has');
    cells += has ? `<button type="button" class="${c}" data-cday="${k}" aria-pressed="${k === sel}" aria-label="${esc(new Date(Y, M, i).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }))}, ${has} show${has === 1 ? '' : 's'}${my ? ', you have a ticket' : ''}">${i}</button>` : `<span class="${c}"${k === today ? ' aria-current="date"' : ''}>${i}</span>`;
  }
  const S = by[sel] || [], up = L.filter(s => s.status !== 'ended' && ymd(ms(s)) !== sel && ms(s) > Date.now() - 4 * 36e5).slice(0, 6), desk = store.get('mtl:admin') ? ['/admin#cal', 'Your booking calendar', 'Open nights, soundchecks and set times.'] : store.get('mtl:dj') ? ['/studio#cal', 'My calendar', 'Book a night, a soundcheck or your set times.'] : null;
  const arrow = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  $('#calendar').innerHTML = `<section class="pt"><h1>${esc(first.toLocaleDateString('en-US', { month: 'long' }))}<span>${Y}</span></h1></section>
    <div class="f-cal"><div><div class="f-cnav"><button type="button" data-cmon="-1" aria-label="The month before">${arrow('m14.5 5-7 7 7 7')}</button><button type="button" data-cmon="0">Today</button><button type="button" data-cmon="1" aria-label="The month after">${arrow('m9.5 5 7 7-7 7')}</button></div>
      <div class="f-cgrid">${(SUNDAY ? W : [...W.slice(1), W[0]]).map(x => `<b aria-hidden="true">${x}</b>`).join('')}${cells}</div>
      ${kinds.size ? `<p class="f-ckey">${kinds.has('has') ? '<span class="has">A show</span>' : ''}${kinds.has('my') ? '<span class="my">You have a ticket</span>' : ''}${kinds.has('on') ? '<span class="on">Live now</span>' : ''}</p>` : ''}</div>
    <div>${S.length ? `<section class="f-cday"><h2>${esc(D.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }))}</h2>${S.map((s, i) => calRow(s, mine, i)).join('')}</section>` : `<p class="f-none">Nothing this month yet.</p>`}</div></div>
    ${up.length ? `<section class="sx"><div class="sech"><h2>After that</h2></div><div class="lrows">${up.map(s => `<a href="${url(s.slug)}"><b>${esc(billing(s)[0])}</b><span>${s.status === 'live' ? 'On right now' : esc(at(s.startsAt))}. ${mine.has(s.slug) ? 'You have a ticket' : esc(priceOf(s))}</span></a>`).join('')}</div></section>` : ''}
    <p class="f-cend"><a href="/app">Your tickets</a>${desk ? `<a href="${desk[0]}">${desk[1]}</a>` : ''}</p>`;
}
$('#calendar').addEventListener('click', e => {
  const d = e.target.closest('[data-cday]'), m = e.target.closest('[data-cmon]'); if (d) { sel = d.dataset.cday; renderCal(); const n = $('.f-cday'); if (n && n.getBoundingClientRect().top > innerHeight - 180) n.scrollIntoView({ block: 'center', behavior: 'smooth' }); return } if (!m) return;
  const n = +m.dataset.cmon, t = new Date(); if (!n) { [Y, M] = [t.getFullYear(), t.getMonth()] } else { const x = new Date(Y, M + n, 1); [Y, M] = [x.getFullYear(), x.getMonth()] }
  const k = `${Y}-${two(M + 1)}`, L = dated().map(s => ymd(ms(s))).filter(x => x.startsWith(k)), today = ymd(Date.now()); sel = L.find(x => x >= today) || L[0] || (today.startsWith(k) ? today : k + '-01'); renderCal(); const b = $(`[data-cmon="${n}"]`); if (b) b.focus({ preventScroll: true });
});
let was = null;
function view() { const c = cal(); document.title = `${c ? 'Calendar' : 'Tickets'} · Manifest Live`; if (c) renderCal();   // which one shows is up to the address (css: #calendar:target)
  if (was !== null && was !== c) scrollTo(0, 0); was = c }
addEventListener('hashchange', view);

/* ---------- start ---------- */
document.addEventListener('click', e => { if (e.target.closest('#findBtn, [data-find]')) return find(); const b = e.target.closest('[data-cal]'), s = b && bySlug()[b.dataset.cal]; if (s) return calendar(s);
  const w = e.target.closest('[data-who], [data-bring]'), S = w && bySlug()[w.closest('[data-tk]').dataset.tk]; if (S) import('./list.js').then(m => w.dataset.who !== undefined ? m.openList({ show: S, slug: S.slug }) : m.bringSheet(S)).catch(x => toast(x.message, true)) });
if (bringTickets()) toast('Your tickets are here');
renderCreator(); renderDesk(); if (shows.length || passes().length) renderAll(); else renderTickets(); view(); load();
if (location.hash === '#install' && !isApp() && !native()) setTimeout(() => getApp(), 300);
comeBack(); bringMine();
every(30000, load); setInterval(() => { if (!document.hidden) renderAll() }, 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { load(); loadKeep(true); going(true); renderCreator(); renderDesk() } });
addEventListener('online', load); addEventListener('pageshow', e => { if (e.persisted) load() });
