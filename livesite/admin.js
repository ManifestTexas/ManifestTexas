import { $, $$, api, esc, money, when, soon, toast, modal, busy, store, copy, emotify, plain, every, billing, toCome, VIP } from './common.js';
import { ic } from './icons.js';
import { menu, closeMenu, ask, showMenu, goTo, icon, DOTS, plural } from './sheets.js';
import { needs, needsBox, lastNeeds, forgetNeeds, nameOf } from './needs.js';

// One control room for two kinds of people: Manifest (at /admin) and approved artists (at /studio, their own shows only).
// Managers and agents on an artist's team sign in at /studio too and see that artist's shows.
// This file is the frame: signing in and out, the menu, the list of shows, and one show's own page. Each other screen is its own file, loaded when
// it's opened: door.js (log in, start a channel), showform.js (new and edit), chanadmin.js, emailpage.js, money.js, people.js, setup2.js (control
// room), channel.js, roster.js, team.js, earn.js, profile.js, streamkit.js (studio). calendar.js, bookings.js and venues.js draw their own.
const DJ = location.pathname.startsWith('/studio');
const TK = DJ ? 'mtl:dj' : 'mtl:admin';
const app = $('#app');
let token = store.get(TK);
let me = null; // an artist's own account (or a team member's view of it): profile, payouts, stream key
const setToken = t => { token = t; store.set(TK, t) };
let timer = null, stopPreview = null, shows = [], nd = lastNeeds(), ndAt = 0;
const auth = () => ({ headers: { authorization: 'Bearer ' + token } });
const A = (a, body = {}) => api('/api/admin', { a, ...body }, auth()).catch(e => { if (e.status === 401 && a !== 'login') timedOut(); throw e });
const BACK = 'mtl:backto' + (DJ ? ':dj' : ''), timedOut = () => { if (!token) return; try { sessionStorage.setItem(BACK, location.hash) } catch { } logout(); toast('Your login timed out. Log in and you’re back where you were.', true) };   // in the middle of a show, say
function logout() {
  store.del(TK); if (DJ) { store.del('mtl:mychan'); store.del('mtl:myshows') } token = null; me = null; shows = []; nd = null; forgetNeeds(); closeMenu(); document.body.removeAttribute('data-look'); $('#logout').classList.add('hidden'); clearInterval(timer);
  if (location.hash) history.replaceState(null, '', location.pathname + location.search); titled(''); route();
}
$('#logout').addEventListener('click', logout);
function signIn(t, hash = '') { setToken(t); if (!hash) try { hash = sessionStorage.getItem(BACK) || ''; sessionStorage.removeItem(BACK) } catch { } history.replaceState(null, '', location.pathname + hash); route() }
// Managers and agents without "Run the shows" only look. The server refuses the rest anyway.
const canRun = () => !DJ || !me || !me.member || me.member.run;
// A collective or label (KLERGY, say): one channel with every artist on it. Any other channel can turn its own crew on from the Channel page.
const crewOn = () => !!(DJ && me && me.dj && me.dj.crew && me.dj.status === 'approved');

/* ---------- the menu: the site's dock on a phone (four places and More), a rail on a computer ---------- */
function places() {
  if (!DJ) return [['shows', 'Shows', 'shows'], ['stats', 'Analytics', 'chart'], ['cal', 'Calendar', 'calendar'], ['djs', 'Channels', 'chan'], ['bookings', 'Bookings', 'clipboard'], ['money', 'Money', 'tip'], ['email', 'Email', 'mail'], ['people', 'People', 'users'], ['venues', 'Venues', 'temple'], ['safety', 'Safety', 'flag'], ['health', 'Health', 'done'], ['setup', 'Setup', 'sliders']];
  if (!me || !me.member && me.dj.status !== 'approved') return [];   // waiting for a yes: nothing to go to yet
  const crew = crewOn() ? [['artists', !me.member && me.dj.kind !== 'Collective' ? 'Crew' : 'Artists', 'mic']] : [];
  if (me.member) return [['shows', 'Shows', 'shows'], ['stats', 'Analytics', 'chart'], ...(me.member.run ? crew : []), ['cal', 'Calendar', 'calendar'], ['team', 'My team', 'users'], ...(me.member.run ? [['setup', 'Setup', 'sliders']] : [])];
  return [['channel', 'Channel', 'chan'], ['shows', 'Shows', 'shows'], ['stats', 'Analytics', 'chart'], ...crew, ['me', 'Earn', 'wallet'], ['cal', 'Calendar', 'calendar'], ['team', 'Team', 'users'], ['me/profile', 'Profile', 'user'], ['setup', 'Setup', 'sliders']];
}
const badge = k => (nd && nd.counts[k]) || 0;
function nav(active) {
  const P = places(); if (!P.length) return '';
  const n = P.length > 5 ? 4 : P.length, more = P.slice(n), hid = more.reduce((t, [k]) => t + badge(k), 0), em = v => v ? `<em>${v > 99 ? '99+' : v}</em>` : '';
  return `<nav class="snav" aria-label="${DJ ? 'Studio' : 'Control room'}">${P.map(([k, l, i], x) => `<button type="button" data-go="#${k}" class="${k === active ? 'on' : ''}${x >= n ? ' ov' : ''}"${k === active ? ' aria-current="page"' : ''}>${icon(i)}<span>${l}</span>${em(badge(k))}</button>`).join('')}${more.length ? `<button type="button" class="nvm${more.some(([k]) => k === active) ? ' on' : ''}" data-navmore aria-haspopup="menu" aria-expanded="false">${icon('dots')}<span>More</span>${em(hid)}</button>` : ''}</nav>`;
}
const active = () => { const b = $('.snav [aria-current]', app); return b ? b.dataset.go.slice(1) : '' };
const repaintNav = () => { const n = $('.snav', app); if (n) n.outerHTML = nav(active()) };
addEventListener('mtl:count', e => { if (!nd) nd = { at: 0, rows: [], counts: {} }; if (nd.counts[e.detail.k] !== e.detail.n) { nd.counts[e.detail.k] = e.detail.n; repaintNav() } });   // a page that knows a newer number (bookings.js)

app.addEventListener('click', e => {
  const mo = e.target.closest('[data-navmore]');
  if (mo) { const P = places().slice(4), at = active(); return menu(mo, P.map(([k, l, i]) => ({ i, t: l, go: '#' + k, n: badge(k), on1: k === at })), { label: 'More places' }) }
  const g = e.target.closest('[data-go]'); if (!g) return;
  // a shortcut into one part of a show's page (the DJs waiting on you, say): lessonhost.js opens on that part, and room.js goes to it
  if (g.dataset.sub) try { const id = g.dataset.go.slice(6); sessionStorage.setItem('mtl:crsub:' + id, g.dataset.sub); sessionStorage.setItem('mtl:crtab:' + id, JSON.stringify({ st: g.dataset.st || 'scheduled', tab: 'setup' })); sessionStorage.setItem('mtl:crgo:' + id, 'sub:' + g.dataset.sub) } catch { }
  if (location.hash === g.dataset.go) route(true); else location.hash = g.dataset.go;
});
// + New: opens and closes, and closes when you tap anywhere else
document.addEventListener('click', e => {
  const m = $('.newmenu'); if (!m) return;
  const b = e.target.closest('#newBtn'), on = b ? !m.classList.contains('open') : false;
  if (b || !e.target.closest('.newlist')) openNew(on);
});
function openNew(on) { const m = $('.newmenu'); if (!m) return; m.classList.toggle('open', on); $('#newBtn', m).setAttribute('aria-expanded', String(on)) }
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('.newmenu.open')) { openNew(false); $('#newBtn').focus() } });

/* ---------- getting around ---------- */
const oops = (at, e) => { console.error(e); app.innerHTML = `${nav(at)}<div class="empty">This page couldn’t load. Check your connection.<br><button type="button" class="btn" data-again style="margin-top:14px">Try again</button></div>` };
app.addEventListener('click', e => { if (e.target.closest('[data-again]')) route() });
const wait = at => { app.innerHTML = `${nav(at)}<div class="empty ld" style="min-height:260px;margin-top:26px"></div>` };
// a screen in its own file: hold its place, load it, draw it (unless they've gone somewhere else meanwhile)
async function screen(at, file, draw) { const h = location.hash; wait(at); try { const m = await import(file); if (location.hash === h) await draw(m) } catch (e) { if (location.hash === h) oops(at, e) } }
// the browser's own title says which screen this is (a tab, the back list, a screen reader)
const titled = t => { document.title = `${t || (DJ ? 'Studio' : 'Control room')} · Manifest Live` };
const titleOf = (view, id) => { const P = places(), p = P.find(([k]) => k === (id ? `${view}/${id}` : view)) || P.find(([k]) => k === (view || (DJ ? '' : 'shows'))); return p ? p[1] : view === 'edit' ? (id === 'new' ? 'New show' : 'Edit show') : view === 'tickets' ? 'Tickets' : view === 'orders' ? 'Merch orders' : '' };
let was = null, listY = 0;
history.scrollRestoration = 'manual';
window.addEventListener('hashchange', () => route());
function route(again) {
  clearInterval(timer); timer = null; delete app.dataset.crtab; closeMenu();
  if (stopPreview) { stopPreview(); stopPreview = null }
  const hash = location.hash.slice(1), [view, id] = hash.split('/'), here = view + '/' + (id || '');
  // the list keeps its place when you come back from one of its shows
  if (here !== was || again) { if (was === 'shows/' || was === '/') listY = scrollY; else if (!/^(show|edit|tickets|orders)\//.test(was || '')) listY = 0; was = here; scrollTo(0, 0) }
  if (DJ && hash.startsWith('reset=')) return import('./door.js').then(m => m.resetView({ app, signIn, t: decodeURIComponent(hash.slice(6)) })).catch(e => oops('', e));
  const invite = DJ && new URLSearchParams(location.search).get('team');
  if (invite) return import('./team.js').then(m => m.joinTeam({ app, t: invite, signIn })).catch(e => oops('', e));
  if (!token) return import('./door.js').then(m => m.door({ app, DJ, signIn })).catch(e => oops('', e));
  $('#logout').classList.remove('hidden'); titled(titleOf(view, id));
  if (DJ) return djRoute(view, id);
  tally();
  if (view === 'show' && id) return controlView(id);
  if (view === 'tickets' && id) return tickets(id);
  if (view === 'orders' && id) return orders(id);
  if (view === 'edit') return edit(id);
  if (view === 'stats') return screen('stats', './numbers.js', m => m.analytics({ app, nav: nav('stats'), token, DJ, me }));
  if (view === 'djs') return screen('djs', './chanadmin.js', m => m.channelsPage({ app, token, nav: nav('djs'), A }));
  if (view === 'people') return screen('people', './people.js', m => m.peopleView({ app, token, nav: `${nav('people')}<div class="pagehead"><h1>People</h1></div>` }));
  if (view === 'health') return screen('health', './health.js', m => m.healthPage({ app, nav: nav('health'), token, out: logout }));
  if (view === 'money') return screen('money', './money.js', m => { app.innerHTML = `${nav('money')}<div class="pagehead"><h1>Money</h1></div><div data-mny></div>`; return m.moneyView($('[data-mny]'), token) });
  if (view === 'health') return screen('health', './health.js', m => m.healthPage({ app, nav: nav('health'), token, out: logout }));
  if (view === 'team' && id) return screen('djs', './team.js', m => m.artistTeam({ app, token, nav: nav('djs'), artist: id }));
  if (view === 'artists' && id) return screen('djs', './roster.js', m => m.rosterView({ app, token, nav: nav('djs'), artist: id, practice: null }));
  if (view === 'email') return screen('email', './emailpage.js', m => m.emailPage({ app, nav: nav('email'), A, arg: id }));
  if (view === 'setup') return screen('setup', './setup2.js', m => m.setupPage({ app, nav: nav('setup'), A, token }));
  // reports and requests: flags.js and host2.js put their cards in #safehere
  if (view === 'safety') { app.innerHTML = `${nav('safety')}<div class="pagehead"><h1>Safety</h1></div><div id="safehere"></div>`; return }
  if (['cal', 'bookings', 'venues'].includes(view)) return wait(view);   // these draw themselves
  return showsView();
}
const tickets = id => screen('shows', './ticketdesk.js', m => m.ticketsPage({ app, nav: nav('shows'), A, id, DJ, run: canRun(), add: location.hash.endsWith('/add') }));
const orders = id => screen('shows', './ordersdesk.js', m => m.ordersPage({ app, nav: nav('shows'), A, token, id }));
const edit = id => screen('shows', './showform.js', m => m.editView({ app, nav: nav('shows'), A, token, DJ, me, id, saved: r => { shows = []; location.replace('#show/' + r.show.id) }, gone: () => { shows = []; location.hash = '#shows' } }));

/* ---------- the list of shows: what needs you, then every show once ---------- */
// + New: everything you can make. The recording session, lesson and competition rows come from host2.js and lessonhost.js.
const newMenu = () => `<div class="newmenu"><button class="btn primary" type="button" id="newBtn" aria-expanded="false" aria-controls="newList">${ic('plus')}New</button>
  <div class="newlist" id="newList"><button class="btn" type="button" data-go="#edit/new">${ic('shows')}<span>Show</span><small>Pick a night, set the price, add a flyer</small></button>
  <button class="btn" type="button" id="practiceBtn">${ic('eye')}<span>Practice session</span><small>Private: try everything before the real night</small></button></div></div>`;
const price = s => `${s.ga && s.ga.price ? money(s.ga.price) : 'Free'}${VIP && s.vip && s.vip.enabled ? `, VIP ${money(s.vip.price)}` : ''}`;
const under = s => s.practice ? 'Private, only people with the link' : !DJ && s.owner ? `${s.djName || 'A channel'}’s channel` : (DJ ? '' : billing(s)[1]);
const art = s => `<div class="art"${s.poster ? ` data-bg="${esc(s.poster)}"` : ''}>${s.poster ? '' : esc((nameOf(s, DJ) || '?')[0])}</div>`;
const showRow = s => {
  const live = s.status === 'live', past = s.status === 'ended', sc = nd && nd.sc && nd.sc[s.id], off = !past && s.ga && s.ga.price && (DJ ? me && !me.member && !me.payouts.ready : s.owner && nd && nd.pay && nd.pay[s.owner] && nd.pay[s.owner] !== 'ready');
  const note = off ? `Nobody can buy yet: ${DJ ? 'turn on payouts' : 'their payouts are off'}` : sc && !past ? `Soundcheck ${when(sc)}` : '', hidden = s.published === false && !s.practice && !past;
  return `<article class="srow${past ? ' past' : ''}">${art(s)}
    <div>${live ? '<span class="pill live">Live</span>' : ''}${hidden ? '<span class="pill warn">Hidden from fans</span>' : ''}${live || hidden ? '<br>' : ''}<a class="nm" href="#show/${esc(s.id)}">${esc(nameOf(s, DJ))}</a>
      <p>${live && s.watching ? `${plural(s.watching, 'person', 'people')} watching` : esc(when(s.startsAt, { both: !past }))}</p><p>${esc([under(s), s.practice ? '' : price(s)].filter(Boolean).join(', '))}</p>${note ? `<p class="now">${esc(note)}</p>` : ''}</div>
    <div class="end"><a class="btn" href="#show/${esc(s.id)}" tabindex="-1">${live ? 'Run the show' : past ? 'See how it did' : 'Open'}</a><button type="button" class="btn ic1" data-more="${esc(s.id)}" aria-haspopup="menu" aria-expanded="false" aria-label="More for ${esc(nameOf(s, DJ))}">${DOTS}</button></div></article>`;
};
const more = (s, at, from, back) => showMenu(s, at, { DJ, token, name: nameOf(s, DJ), run: canRun(), from, back, over: s.status === 'scheduled' && !s.practice && !toCome(s) && (() => A('status', { id: s.id, status: 'ended' }).then(() => { toast('It’s under Past now'); return loadShows() }).then(() => { if ($('#list')) drawShows(); else route() }).catch(e => toast(e.message, true))), gone: () => { shows = shows.filter(x => x.id !== s.id); if (location.hash === '#shows' || !location.hash) { drawShows(); loadShows().then(drawShows).catch(() => { }); checkNeeds(true) } else goTo('#shows') } });
app.addEventListener('click', e => { const b = e.target.closest('[data-more]'), s = b && shows.find(x => x.id === b.dataset.more); if (s) more(s, b) });

// what's live at the very top, then what needs you, then what's coming up (soonest first) and past shows (newest first, three at a time)
let allPast = false;
function drawShows() {
  const el = $('#list'); if (!el) return;
  const t = s => Date.parse(s.startsAt) || 0, live = shows.filter(s => s.status === 'live'), still = shows.filter(s => s.status !== 'live' && s.status !== 'ended').sort((a, b) => t(a) - t(b)), over = s => !s.practice && !toCome(s), up = still.filter(s => !over(s)), missed = still.filter(over).reverse(), past = shows.filter(s => s.status === 'ended').sort((a, b) => t(b) - t(a)), few = allPast ? past : past.slice(0, 3);
  const group = (title, rows, more = '') => rows.length ? `<section class="sgrp"><h2>${title}</h2>${rows.map(showRow).join('')}${more}</section>` : '';
  $('#now').innerHTML = group('Live now', live);
  el.innerHTML = shows.length || gone.length ? group('Coming up', up) + group('The night passed', missed, `<p class="fine" style="margin-top:14px">${missed.length === 1 ? 'It never went live. Give it a new night, or file it under Past.' : 'They never went live. Give each one a new night, or file it under Past.'} Both are behind the dots.</p>`) + group('Past', few, past.length > few.length ? `<button type="button" class="btn" id="morePast">Show all ${past.length} past shows</button>` : '') + (gone.length ? `<button type="button" class="btn quiet" id="goneBtn" style="margin-top:22px">${plural(gone.length, 'deleted show')}</button>` : '')
    : `<div class="empty">${!canRun() ? 'No shows yet.' : DJ ? 'Your shows will be here. Tap New to put one on the calendar, or run a practice session first: it’s private.' : 'Your shows will be here. Tap New to put up the first one.'}</div>`;
  const b = $('#morePast'); if (b) b.addEventListener('click', () => { allPast = true; drawShows() });
  const g = $('#goneBtn'); if (g) g.addEventListener('click', () => import('./ticketdesk.js').then(m => m.deletedShows({ A, gone, back: r => { shows = []; toast('It’s back, as it was'); location.hash = '#show/' + r.show.id } })).catch(() => toast('That didn’t load. Check your connection.', true)));
}
async function checkNeeds(now) {   // asked for after the list is up, so the list never waits for it
  if (!canRun() || (!now && nd && Date.now() - ndAt < 20000)) return; ndAt = Date.now();
  try { if (!shows.length) await loadShows(); nd = await needs({ token, DJ, me, shows }); const n = $('#needs'); if (n) { n.innerHTML = needsBox(nd); drawShows() } repaintNav() } catch (e) { console.error(e) }
}
// opened straight on another page: the counts on the menu still come, a moment after the page itself
const tally = () => { if (!nd || !nd.at || Date.now() - nd.at > 3e5) setTimeout(() => { if (token) checkNeeds() }, 1500) };
addEventListener('mtl:changed', () => checkNeeds(true));   // a report answered, a DJ let in: the counts on the menu follow
let waited = null; addEventListener('mtl:lesson', e => { const d = e.detail || {}, w = d.su && Array.isArray(d.su.wl) ? d.id + ':' + d.su.wl.filter(x => x.ap && !x.hp).length : null; if (w && waited && w !== waited && w.split(':')[0] === waited.split(':')[0]) checkNeeds(true); if (w) waited = w });   // the DJs waiting on a competition's page
document.addEventListener('visibilitychange', () => { if (!document.hidden && token && $('#needs') && Date.now() - ndAt > 60000) loadShows().then(drawShows).then(() => checkNeeds(true)).catch(() => { }) });
let gone = [];   // shows deleted in the last 60 days, which can come back
const loadShows = async () => { const r = await A('shows'); shows = r.shows; gone = r.gone || []; if (DJ) store.set('mtl:myshows', shows.map(s => s.slug)); return shows };   // tally.js: a channel opening its own shows isn't counted
async function showsView() {
  const run = canRun(), back = listY; allPast = allPast && shows.length > 0;
  app.innerHTML = `${nav('shows')}<div class="pagehead"><h1>Shows</h1>${run ? DJ ? `<div class="pair"><button class="btn" type="button" id="quickLive">${ic('live')}Go live now</button>${newMenu()}</div>` : newMenu() : ''}${me && me.member ? `<p>${esc(me.dj.name)}${run ? '' : '. You can watch every show free and see sales. To run them, ask for Run the shows to be turned on for you.'}</p>` : ''}</div>
    <div id="now"></div><div class="needs" id="needs">${needsBox(nd)}</div><div id="list" data-one></div>`;
  if (run) { $('#practiceBtn').addEventListener('click', practice); if (DJ) $('#quickLive').addEventListener('click', e => goQuick(e.currentTarget)) }
  if (shows.length) { drawShows(); if (back) requestAnimationFrame(() => scrollTo(0, back)) } else $('#list').innerHTML = '<div class="empty ld" style="min-height:300px;margin-top:36px"></div>';
  listY = 0;
  try { await loadShows(); drawShows() }
  catch (e) { if ($('#list') && !shows.length) $('#list').innerHTML = `<div class="empty">${esc(e.message)}<br><button type="button" class="btn" data-again style="margin-top:14px">Try again</button></div>`; return }
  checkNeeds();
}
// Go live now: a free show with tips on, starting right away
async function goQuick(b) { busy(b, true); try { const r = await A('quick'); shows = []; toast('Your show is ready. Start your video, then press Go live.'); location.hash = '#show/' + r.show.id } catch (err) { toast(err.message, true); busy(b, false) } }

/* ---------- practice session: a private show to try everything exactly as fans see it ---------- */
async function practice(e) {
  const b = e && e.currentTarget; if (b) busy(b, true);
  let r; try { r = await A('practice') } catch (err) { toast(err.message, true); if (b) busy(b, false); return }
  if (b) busy(b, false); openNew(false); shows = [];
  modal(`<h2>Practice session</h2>
    <p class="steel">A private show nobody can find or buy. Stream to it like the real thing, then open the link on another phone to see what fans see: the crowd, chat, waves and cams. Tips and tickets are off, and it ends by itself.</p>
    <div class="copybox" style="margin:18px 0 0"><code>${esc(r.link)}</code></div>
    <div class="acts"><button class="btn primary" data-copylink>Copy the practice link</button><button class="btn" data-ctl>Open its control room</button><a class="btn quiet" href="${esc(r.link)}" target="_blank" rel="noopener">See it as a fan</a></div>
    <p class="fine" style="margin-top:16px">Send the link to anyone you want in the practice crowd. It works for 2 days. ${DJ ? 'You stream to it with your usual key.' : 'It has one stream key that stays the same every time.'}</p>`, {
    onOpen: (sh, close) => {
      sh.querySelector('[data-copylink]').addEventListener('click', () => copy(r.link, 'Practice link copied'));
      sh.querySelector('[data-ctl]').addEventListener('click', () => { close(); goTo('#show/' + r.show.id) });
    }
  });
}

/* ---------- one show's page ----------
   Three tabs, so a phone shows one job at a time (in the code they're setup, live and after): Pre-show (checklist, competition, stream and links,
   guest list codes, reports, cams, venue partner), Live (waves, chat, crowd, VIP room, Show extras), Post-show (sales and results, Keep the show,
   the Vinyl Room record, the recording email). It opens on the one that fits, until you pick a tab yourself. Each part redraws only when its own
   content changes. Cards other scripts add under it are sorted into tabs and put in order by their id in css/35-studio.css (anything new shows in
   Pre-show). Scripts can also put a card at the top of a tab: #crMountLive, #crMountSetup, #crMountAfter (they're never redrawn). */
const CR_TABS = [['setup', 'Pre-show'], ['live', 'Live'], ['after', 'Post-show']];
const crTabFor = st => st === 'live' ? 'live' : st === 'ended' ? 'after' : 'setup';
const m0 = c => '$' + Math.round((c || 0) / 100).toLocaleString('en-US');
const rowBtn = (i, label, attr) => `<button type="button" class="btn ic1" ${attr} aria-label="${label}">${ic(i)}</button>`;
const backRow = s => `<div class="crbar"><button type="button" class="crback" data-go="#shows">${ic('up')}All shows</button>${s ? `<button type="button" class="btn ic1" data-crmore aria-haspopup="menu" aria-expanded="false" aria-label="More for this show">${DOTS}</button>` : ''}</div>`;
const titleRow = (s, tags) => `<div class="crtitle">${art(s)}<div><div class="tags">${tags}</div><h1 class="nm">${esc(nameOf(s, DJ))}</h1><p>${esc(when(s.startsAt, { both: true }))}</p><p>${esc([under(s), s.venue, s.city].filter(Boolean).join(', '))}</p></div></div>`;
async function controlView(id) {
  const quick = shows.find(x => x.id === id);   // the name and flyer are known from the list, so they're there at once
  app.innerHTML = `${nav('shows')}<div id="cr">${quick ? `<div class="crhead">${backRow(quick)}${titleRow(quick, '')}</div>` : ''}<div class="empty ld" style="min-height:260px;margin-top:24px"></div></div>`;
  let data = null, streamInfo = null, lastH = '', built = false, tab = null, roomSeen = null;
  const photos = {};   // fans' wave photos already here: the server sends each one once
  const drawn = {};    // what each part of the page showed last time
  const TABKEY = 'mtl:crtab:' + id;
  const picked = () => { try { return JSON.parse(sessionStorage.getItem(TABKEY) || 'null') } catch { return null } };
  // the signal dropped: the numbers stay up, with the time they're from, and Watching isn't taken for now. It goes the moment an answer comes back
  let okAt = Date.now(), reps = 0; const clock = t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const stale = on => { const el = $('#crStale'), t = on ? `No connection. This page is from ${clock(okAt)}. It keeps trying.` : ''; if (el && el.textContent !== t) el.textContent = t };
  let seen = Date.now(); const slow = () => { if (data && !document.hidden && Date.now() - Math.max(okAt, seen) > 35e3) stale(true) }, back = () => { if (!document.hidden) { seen = Date.now(); if (data) load() } }, off = () => { if (data) stale(true) }, onReps = e => { if (e.detail && e.detail.id === id && e.detail.n !== reps) { reps = e.detail.n; if (built) paint() } };
  addEventListener('offline', off); addEventListener('online', back); document.addEventListener('visibilitychange', back); addEventListener('mtl:chatreps', onReps); const watch = setInterval(slow, 5000);
  addEventListener('hashchange', () => { removeEventListener('offline', off); removeEventListener('online', back); document.removeEventListener('visibilitychange', back); removeEventListener('mtl:chatreps', onReps); clearInterval(watch) }, { once: true });
  const badges = waves => { const bd = $('#crtabs [data-badge="live"]'), n = waves + reps; if (bd) bd.textContent = n ? String(n) : '' };
  const justEnded = s => s.endedAt && Date.now() - Date.parse(s.endedAt) < 2 * 36e5;   // End tapped by mistake: one tap back, and nobody gets a second alert
  const placeOf = p => { let c = ''; if (p.country && p.country !== 'US') try { c = new Intl.DisplayNames(['en'], { type: 'region' }).of(p.country) } catch { } return [p.city, c || p.region].filter(Boolean).join(', ') };
  let undoT = null; const undo = (n, t, msg) => { const el = $('#crUndo'); clearTimeout(undoT); if (!el) return; el.innerHTML = msg ? `<div class="ln undo"><div class="g"><small>Deleted from ${esc(n)}: “${esc(t.slice(0, 60))}${t.length > 60 ? '…' : ''}”</small></div><button type="button" class="btn sm" data-undel="${msg}">Put it back</button></div>` : ''; if (msg) undoT = setTimeout(() => undo(), 30000) };
  const load = async () => {
    try {
      const body = { id, h: lastH, have: Object.keys(photos) };
      const r = await api('/api/control', body, { ...auth(), timeout: 15000 }).catch(e => { if (e.status === 404) return A('control', body); if (e.status === 401) timedOut(); throw e });
      okAt = Date.now(); stale(false);
      if (r.same && data) return;             // nothing changed since the last look: no download, no redraw
      lastH = r.h || '';
      for (const w of r.waves || []) { if (w.img) photos[w.id] = w.img; else if (w.kept) w.img = photos[w.id] || '' }
      for (const k of Object.keys(photos)) if (!(r.waves || []).some(w => String(w.id) === k && w.st === 'pending')) delete photos[k];
      data = r; if ($('#cr')) { titled(nameOf(r.show, DJ)); paint() }
    }
    catch (e) { if (data && !e.status && Date.now() - okAt > 9000) stale(true); if (!data && $('#cr')) $('#cr').innerHTML = `<div class="crhead">${backRow()}</div><div class="empty">${esc(e.message)}</div>` }
  };
  const part = (pid, html) => { if (drawn[pid] === html) return false; const el = document.getElementById(pid); if (!el) return false; drawn[pid] = html; el.innerHTML = html; return true };
  const setTab = (t, byHand) => {
    if (byHand) try { sessionStorage.setItem(TABKEY, JSON.stringify({ st: data.show.status, tab: t })) } catch { }
    if (t === tab) return;
    tab = t; app.dataset.crtab = t;
    for (const b of $$('#crtabs [data-crtab]')) { const on = b.dataset.crtab === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false') }
    // the preview lives on Pre-show: leaving the tab stops it, so it never plays (or uses data) out of sight
    if (t !== 'setup' && stopPreview) { stopPreview(); stopPreview = null; const mini = $('#mini'); if (mini) { mini.innerHTML = ''; mini.classList.add('hidden') } }
    window.dispatchEvent(new CustomEvent('mtl:crtab', { detail: t }));
  };
  const build = () => {
    $('#cr').innerHTML = `
      <div id="crHead"></div>
      <div class="crstats" id="crStats"></div>
      <div class="crtabs" id="crtabs" role="tablist" aria-label="This show">${CR_TABS.map(([k, l]) => `<button type="button" role="tab" data-crtab="${k}" aria-selected="false">${l}<i class="crbadge" data-badge="${k}"></i></button>`).join('')}<p class="stale" id="crStale" role="status"></p></div>
      <div class="crquick" data-tab="live" id="crQuick"></div>
      <div class="crmount" data-tab="live" id="crMountLive"></div><div class="crmount" data-tab="setup" id="crMountSetup"></div><div class="crmount" data-tab="after" id="crMountAfter"></div>
      <section class="card" data-tab="live" id="cWaves"><h2>Waves for the venue screen</h2><p class="sub">Fans send a selfie. Say yes and it comes up big on the projector.</p><div class="scroll" id="crWaves"></div><div id="crShown"></div></section>
      <div class="lvside" data-tab="live">
        <section class="card" id="cChat"><h2>Chat</h2><div class="scroll" id="crChat"></div>
          <form id="hostChat" class="say1"><input type="text" id="hostMsg" maxlength="200" placeholder="Message the crowd as the host" aria-label="Message the crowd"><button class="btn sm primary">Send</button></form><div id="crUndo"></div><div class="slowrow" id="crSlow"></div><div id="crMuted"></div></section>
        <section class="card" id="cCrowd"><h2 id="crCrowdH">The crowd</h2><p class="sub" id="crCrowdP"></p><button type="button" class="btn block" id="allShout">${ic('megaphone')}Shoutout to everyone watching</button><div class="scroll" id="crCrowd"></div><div id="crCities"></div></section>
      </div>
      ${!VIP ? '' : `<section class="card" data-tab="live" id="cVip"><h2>VIP video meet &amp; greet</h2><p class="sub">Paste a Zoom, Google Meet or FaceTime link. When you open the room, only VIP ticket holders get the Join button. To show them at the venue, join the same call from the venue computer.</p>
        <label class="field" style="margin-top:16px"><span>Meeting link</span><input type="url" id="roomUrl" placeholder="https://zoom.us/j/…"></label><div id="crRoom"></div></section>`}
      <p class="crg g1" data-tab="setup">The stream</p>
      <section class="card" data-tab="setup" id="cStream"><h2>Send your video</h2><div id="streamBox"></div>
        <div class="prev"><button type="button" class="btn" id="prevBtn">${ic('play')}Preview the stream</button><p class="fine">Only you see this. Check it before you go live.</p><div class="minipl hidden" id="mini"></div></div></section>
      <section class="card" data-tab="setup" id="cLinks"><h2>Links and screens</h2><div class="lns" id="crLinks"></div></section>
      <p class="crg g2" data-tab="setup">Tickets and people</p>
      <section class="card" data-tab="setup" id="cCodes"><h2>Guest list and giveaways</h2><p class="sub">Make free tickets. One code for one winner, or one code with many uses to post on socials.</p>${DJ || !canRun() ? '' : `<button type="button" class="btn sm" data-go="#tickets/${esc(id)}/add" style="margin-top:16px">Add a guest by email</button>`}
        <form id="codeForm" style="margin-top:18px"><div class="grid2">${VIP ? '<label class="field"><span>It gives</span><select name="tier"><option value="vip">VIP</option><option value="ga">A ticket</option></select></label>' : '<input type="hidden" name="tier" value="ga">'}<label class="field"><span>How many can use it</span><input type="number" name="max" min="1" value="1" inputmode="numeric"></label></div>
          <div class="grid2"><label class="field"><span>Note to yourself</span><input type="text" name="label" maxlength="60" placeholder="IG winner"></label><label class="field"><span>Code (optional)</span><input type="text" name="code" maxlength="24" placeholder="Made for you" autocapitalize="characters"></label></div>
          <button class="btn sm primary">Make the code</button></form><div id="crCodes" style="margin-top:20px"></div></section>
      <section class="card" data-tab="after" id="cSales"><h2>Sales and results</h2><div class="kpis" id="crResults"></div><div class="scroll" id="crSales"></div>
        <div class="row" style="margin-top:14px"><button type="button" class="btn sm" data-go="#tickets/${esc(id)}">Everyone with a ticket</button><button type="button" class="btn sm quiet" id="syncSales">Check Stripe for missed sales</button></div></section>`;
  };
  const paint = () => {
    if (!built) { build(); built = true }
    const s = data.show, sales = data.sales, site = location.origin, watchUrl = `${site}/watch/${s.slug}`, screenUrl = site + data.screenUrl, run = canRun();
    const pending = data.waves.filter(w => w.st === 'pending'), shown = data.waves.filter(w => w.st === 'approved');
    // Go live stays quiet until it's nearly time (or video is coming in), so nobody taps it three weeks early
    const near = s.status !== 'ended' && (Date.parse(s.startsAt) - Date.now() < 3 * 36e5 || data.streaming === true || !!s.practice);
    const tags = `${s.status === 'live' ? '<span class="pill live">Live</span>' : s.status === 'ended' ? '<span class="pill">Ended</span>' : `<span class="pill">${esc(soon(s.startsAt))}</span>`}${s.practice ? '<span class="pill">Practice</span>' : ''}${s.published === false && !s.practice ? '<span class="pill warn">Hidden from fans</span>' : ''}${data.streaming === true ? s.status === 'ended' ? '<span class="pill warn">Video is still coming in</span>' : '<span class="pill ok">Video is coming in</span>' : data.streaming === false && (near || s.status === 'live') ? '<span class="pill warn">No video coming in</span>' : ''}`;
    part('crHead', `<div class="crhead">${backRow(s)}${titleRow(s, tags)}
      <div class="cractions">${!run ? '<p class="fine">You can look, but not change anything here.</p>' : s.status === 'live' ? `<button type="button" class="btn" data-status="ended">${ic('stop')}End the show</button>` : s.status === 'ended' ? justEnded(s) ? `<button type="button" class="btn" data-status="live" data-back>${ic('live')}Back to live</button>` : '' : `<button type="button" class="btn ${near ? 'primary' : ''}" data-status="live">${ic('live')}Go live</button>`}${run && s.status !== 'live' ? `<button type="button" class="btn" data-go="#edit/${esc(s.id)}">${ic('edit')}Edit</button>` : ''}<a class="btn" href="/watch/${esc(s.slug)}${DJ ? '' : '?fan=1'}" target="_blank" rel="noopener">${ic('eye')}Fan view</a></div></div>`);
    part('crStats', `<div><b>${data.count}</b><span>Watching</span></div>${s.practice ? `<div><b>${sales.tickets}</b><span>Tickets</span></div>` : `<button type="button" data-go="#tickets/${esc(s.id)}" aria-label="${plural(sales.tickets, 'ticket')}. See who has one"><b>${sales.tickets}</b><span>Tickets${ic('up', 'go')}</span></button>`}<div><b>${m0(sales.gross)}</b><span>Sales</span></div><div><b>${m0(sales.tips)}</b><span>Tips</span></div>`);
    badges(pending.length);
    part('crQuick', `<button type="button" class="btn" data-copy="${esc(watchUrl)}" data-msg="Fan link copied">${ic('link')}Copy the link</button>${DJ ? '' : `<button type="button" class="btn" data-go="#email/live-${esc(s.id)}">${ic('mail')}Email fans</button>`}${reps ? `<button type="button" class="btn" data-reps>${ic('flag')}${plural(reps, 'chat report')} to look at</button>` : ''}`);
    // live
    part('crWaves', pending.map(w => `<div class="wv"><div class="ph"${w.img ? ` style="background-image:url('${esc(w.img)}')"` : ''}>${w.img ? '' : ic('hand')}</div><div class="g"><b>${esc(w.n)}</b><small>${esc([VIP && w.t === 'vip' ? 'VIP' : '', w.city].filter(Boolean).join(', '))}</small>${w.msg ? `<p>${esc(w.msg)}</p>` : ''}<div class="row"><button type="button" class="btn sm primary" data-wave="${esc(w.id)}" data-ok="1">Put on screen</button><button type="button" class="btn sm quiet" data-wave="${esc(w.id)}">Skip</button></div></div></div>`).join('') || '<p class="muted">None waiting. They show up here the moment a fan sends one.</p>');
    part('crShown', shown.length ? `<p class="fine" style="margin-top:12px">On screen so far: ${shown.map(w => esc(w.n)).join(', ')}</p>` : '');
    part('crSlow', `<span>Slow mode</span><div class="chips">${[0, 3, 10, 30].map(n => `<button type="button" class="${data.slow === n ? 'on' : ''}" aria-pressed="${data.slow === n}" data-slow="${n}">${n ? n + 's' : 'Off'}</button>`).join('')}</div>`);
    part('crMuted', run && (data.muted || []).length ? `<div class="lns" style="margin-top:12px">${data.muted.map(m => `<div class="ln"><div class="g"><b>${esc(m.n)}</b><small>Can’t write here</small></div><button type="button" class="btn sm" data-unban="${esc(m.uk)}" data-name="${esc(m.n)}">Let them write</button></div>`).join('')}</div>` : '');
    const chat = $('#crChat'), first = !drawn.crChat, atEnd = first || chat.scrollHeight - chat.scrollTop - chat.clientHeight < 48;
    if (part('crChat', data.chat.slice(-40).map(m => m.b === 'sys' ? `<div class="cl sys">${esc(emotify(plain(m.t)))}</div>` : `<div class="cl"><p>${m.b === 'tip' ? `<b class="amt">${money(m.amt)}</b> ` : ''}<b style="color:${esc(m.c || '#fff')}">${esc(m.n)}</b> ${esc(emotify(m.t))}</p>${run && m.uk && m.uk !== 'host' ? rowBtn('trash', 'Delete this message', `data-del="${m.id}"`) + rowBtn('ban', 'Mute this person', `data-ban="${esc(m.uk)}" data-name="${esc(m.n)}"`) : ''}</div>`).join('') || '<p class="muted">No messages yet.</p>') && atEnd) chat.scrollTop = chat.scrollHeight;
    part('crCrowdH', data.count ? `The crowd, ${data.count}` : 'The crowd');
    part('crCrowdP', `${data.peak ? `${data.peak} at the peak${data.cityCount ? `, from ${plural(data.cityCount, 'city', 'cities')}` : ''}. ` : ''}A shoutout pops up full screen on a fan’s phone, and on the venue screen.`);
    part('crCrowd', data.crowd.length ? data.crowd.map(p => `<div class="cl"><p><b>${esc(p.n)}</b> <span class="muted">${esc([VIP && p.t === 'vip' ? 'VIP' : '', placeOf(p), p.screens > 1 ? p.screens + ' screens' : ''].filter(Boolean).join(', '))}</span></p>${run ? rowBtn('megaphone', `Send ${esc(p.n)} a shoutout`, `data-shout="${esc(p.uk)}" data-name="${esc(p.n)}" data-city="${esc(p.city || '')}"`) : ''}</div>`).join('') : '<p class="muted">Nobody yet. Fans show up here when they open the show.</p>');
    part('crCities', data.cities.length > 1 ? `<p class="fine" style="margin-top:14px">${data.cities.slice(0, 12).map(c => `${esc(c.label)} (${c.n})`).join(', ')}</p>` : '');
    const ru = $('#roomUrl'), srv = (s.vipRoom || {}).url || '';    // the room link follows the server unless you're editing it
    if (ru && document.activeElement !== ru && (roomSeen === null || ru.value === roomSeen)) ru.value = srv;
    roomSeen = srv; const open = !!(s.vipRoom && s.vipRoom.open);
    if (VIP) part('crRoom', `<button type="button" class="btn sm ${open ? '' : 'primary'}" id="roomBtn">${open ? 'Close the room' : 'Open the room'}</button><p class="fine" style="margin-top:12px">${open ? 'The room is open now. ' : ''}${sales.vipsold ? plural(sales.vipsold, 'VIP ticket') + ' sold' : 'No VIP tickets sold yet'}${s.vip && s.vip.cap ? ` of ${s.vip.cap}` : ''}.</p>`);
    // before the show
    const lk = (i, t, sm, copyUrl, msg, open) => `<div class="ln">${ic(i)}<div class="g"><b>${t}</b><small>${sm}</small></div>${open ? `<a class="btn sm" href="${esc(open)}" target="_blank" rel="noopener">Open</a>` : ''}<button type="button" class="btn sm" data-copy="${esc(copyUrl)}" data-msg="${esc(msg)}">Copy</button></div>`;
    part('crLinks', lk('link', 'Fan link', 'The page to share', watchUrl, 'Fan link copied') + (DJ ? '' : lk('screen', 'Venue screen', 'For the projector: the crowd, waves and tips', screenUrl, 'Venue screen link copied. Open it on the projector computer.', data.screenUrl)) + lk('expand', 'Overlay for OBS', 'Tips and shoutouts on top of your video', site + data.overlayUrl, 'Overlay link copied. In OBS, add a Browser source and paste it, 1920 by 1080.'));
    part('crCodes', data.codes.length ? `<div class="lns">${data.codes.map(c => `<div class="ln"><div class="g"><b>${esc(c.code)}</b><small>${esc([VIP && c.tier === 'vip' ? 'VIP' : 'Ticket', `${c.used} of ${c.max} used`, c.label].filter(Boolean).join(', '))}</small></div><button type="button" class="btn sm" data-copy="${esc(`${site}/watch/${s.slug}?code=${encodeURIComponent(c.code)}`)}" data-msg="Code link copied">Copy link</button>${rowBtn('close', `Delete the code ${esc(c.code)}`, `data-rmcode="${esc(c.code)}"`)}</div>`).join('')}</div>` : '');
    // after the show
    part('crResults', `<div class="kpi"><b>${data.peak}</b><span>Most watching at once</span></div>${data.cityCount ? `<div class="kpi"><b>${data.cityCount}</b><span>${data.cityCount === 1 ? 'City' : 'Cities'}</span></div>` : ''}<div class="kpi"><b>${sales.tickets}</b><span>Tickets${VIP && sales.vip ? `, ${sales.vip} VIP` : ''}</span></div><div class="kpi"><b>${money(sales.gross)}</b><span>Ticket sales</span></div><div class="kpi"><b>${money(sales.tips)}</b><span>${plural(sales.tipCount, 'tip')}</span></div>${sales.dj ? `<div class="kpi"><b>${money(sales.gross + sales.tips - sales.fee)}</b><span>${DJ && !me.member ? 'Your share' : 'Artist’s share'}</span></div><div class="kpi"><b>${money(sales.fee)}</b><span>${DJ ? 'Manifest’s share' : 'Your share'}</span></div>` : ''}`);
    part('crSales', sales.recent.map(x => `<div class="cl"><p><b>${esc(x.name || 'A fan')}</b> <span class="muted">${x.kind === 'tip' ? 'Tip' : VIP && x.tier === 'vip' ? (x.upgrade ? 'VIP upgrade' : 'VIP') : 'Ticket'}${x.email ? ', ' + esc(x.email) : ''}</span>${x.msg ? `<br><span class="steel">“${esc(x.msg)}”</span>` : ''}</p><span class="amt">${money(x.amount)}</span></div>`).join('') || '<p class="muted">No sales yet.</p>');
    const pk = picked();
    setTab(pk && pk.st === s.status && CR_TABS.some(([k]) => k === pk.tab) ? pk.tab : crTabFor(s.status));
    // room.js (the checklist) and the other show tools hear what's known (they may load after this)
    window.mtlControl = { ...data, near, sc: nd && nd.sc && nd.sc[s.id], unpaid: !!(DJ && me && !me.member && !me.payouts.ready && (s.ga.price || s.ga.nyp || (s.vip && s.vip.enabled))) }; window.dispatchEvent(new CustomEvent('mtl:control', { detail: window.mtlControl }));
  };
  // the stream card fills in when it's opened (room.js says when): that's also when a new show gets its key
  const openStream = async () => {
    const box = $('#streamBox'); if (!box || !data || box.dataset.on || !canRun()) return; box.dataset.on = 1; box.innerHTML = '<div class="empty ld"></div>';
    try {
      const [si, m] = await Promise.all([A('stream', { id }), import('./streamkit.js')]); streamInfo = si; if (!box.isConnected) return;
      if (si.type === 'mux' && !si.error) return m.streamKit(box, { server: si.server, key: si.streamKey, show: DJ ? '' : id, token, name: DJ ? 'studio' : id, overlay: location.origin + data.overlayUrl });
      box.innerHTML = si.type === 'link' ? `<p class="sub">Ticket holders watch this link:</p><div class="copybox" style="margin-top:12px"><code>${esc(si.url)}</code></div><p class="fine" style="margin-top:12px">On YouTube, set it to Unlisted so only ticket holders find it.</p>` : `<p class="sub">${si.error ? esc(si.error) : 'You haven’t picked how to stream this one.'}</p><button type="button" class="btn sm primary" data-go="${si.error ? '#setup' : '#edit/' + esc(id)}" style="margin-top:14px">${si.error ? 'Open Setup' : 'Pick how you’ll stream'}</button>`;
    } catch (e) { delete box.dataset.on; box.innerHTML = `<p class="err">${esc(e.message)}</p>` }
  };
  const onFold = e => { if (e.detail === 'cStream') openStream() }; addEventListener('mtl:opened', onFold); addEventListener('hashchange', () => removeEventListener('mtl:opened', onFold), { once: true });
  // going live with nothing to show is the one mistake every fan sees, so it says so first
  async function goLive() {
    const s = data.show, src = (s.source || {}).type;
    if (!s.practice && Date.parse(s.startsAt) - Date.now() > 12 * 36e5 && !(await ask({ title: `It’s not until ${when(s.startsAt, { noTime: true })}`, text: 'Going live now opens the show to every fan, and everyone who asked for alerts gets one. To try things out, use a practice session: it’s under New, on Shows.', yes: 'Go live anyway', no: 'Not now', kind: 'quiet' }))) return false;
    if (src === 'mux' && data.streaming !== true) {
      if (await ask({ title: 'No video is coming in yet', text: 'If you go live now, fans get a black screen. Start your video first: this page says <b>Video is coming in</b> when it arrives.', yes: 'Go live anyway', no: 'Wait for my video', kind: 'quiet' })) return true;
      load(); return false;
    }
    if (src !== 'mux' && src !== 'link') return ask({ title: 'There’s nothing to play yet', text: 'This show has no stream picked, so fans get an empty screen. Pick how you’ll stream under Edit.', yes: 'Go live anyway', no: 'Not yet', kind: 'quiet' });
    return s.practice || ask({ title: 'Go live now?', text: 'Everyone with a ticket sees it right away, and people who asked for alerts get one.', yes: 'Go live', no: 'Not yet' });
  }
  $('#cr').addEventListener('click', async e => {
    const tb = e.target.closest('#crtabs [data-crtab]'); // only the tab buttons: #app carries data-crtab too (for the CSS)
    if (tb) { setTab(tb.dataset.crtab, true); const bar = $('#crtabs'), top = parseFloat(getComputedStyle(bar).top) || 0; if (bar.getBoundingClientRect().top <= top + 1) scrollTo({ top: $('#crStats').getBoundingClientRect().bottom + scrollY - top }); return }
    const t = e.target.closest('button'); if (!t || !data) return; const s = data.show;
    try {
      if (t.dataset.crmore !== undefined) return more(s, t, 'show', s.status === 'ended' && (() => A('status', { id, status: 'scheduled' }).then(() => { shows = []; toast('Back on the calendar'); load() }).catch(err => toast(err.message, true))));
      if (t.dataset.copy) return copy(t.dataset.copy, t.dataset.msg || 'Copied');
      if (t.dataset.status) {
        const st = t.dataset.status;
        if (st === 'live' && t.dataset.back === undefined && !(await goLive())) return;
        if (st === 'ended' && !(await ask({ title: 'End the show for everyone?', text: `${data.count ? `${plural(data.count, 'person is', 'people are')} watching. ` : ''}The video stops for them${s.replay ? ', and the replay gets made' : ''}.`, yes: 'End it', no: 'Keep going', kind: 'quiet' }))) return;
        busy(t, true); await A('status', { id, status: st }); shows = []; toast(st === 'live' ? t.dataset.back === undefined ? 'You’re live' : 'You’re live again. Everyone still on the page is back in.' : 'It’s over. Nice work. Ended it by mistake? Tap Back to live.'); return load();
      }
      if (t.id === 'prevBtn') {
        const mini = $('#mini'); mini.classList.remove('hidden'); mini.innerHTML = ''; if (stopPreview) { stopPreview(); stopPreview = null }
        if ((s.source || {}).type === 'mux' && data.streaming === false) { mini.innerHTML = '<div class="blocker"><p>No video is coming in yet. Start it on your phone or laptop, then tap Preview the stream again.</p></div>'; return }
        const [src, m] = await Promise.all([A('preview', { id }), import('./player.js')]);
        if (src.kind === 'none') { mini.innerHTML = `<div class="blocker"><p>${esc(src.reason)}</p></div>`; return }
        stopPreview = await m.mountPlayer(mini, src, { title: 'Preview' }); return;
      }
      if (t.dataset.shout !== undefined) return shoutModal({ uk: t.dataset.shout, name: t.dataset.name, city: t.dataset.city });
      if (t.id === 'allShout') return shoutModal({ all: true });
      if (t.dataset.wave) { busy(t, true); await A('wave', { id, wave: t.dataset.wave, approve: !!t.dataset.ok }); toast(t.dataset.ok ? 'It’s on the big screen' : 'Skipped'); return load() }
      if (t.dataset.slow !== undefined) { await A('slow', { id, seconds: +t.dataset.slow }); return load() }
      if (t.dataset.del) { const m = data.chat.find(x => +x.id === +t.dataset.del) || {}; await A('chatdel', { id, msg: +t.dataset.del }); undo(m.n || 'A fan', plain(m.t || ''), +t.dataset.del); return load() }
      if (t.dataset.undel) { busy(t, true); await A('chatdel', { id, msg: +t.dataset.undel, undo: true }); undo(); toast('It’s back in the chat'); return load() }
      if (t.dataset.unban) { busy(t, true); await A('chatban', { id, uk: t.dataset.unban, unban: true }); toast(`${t.dataset.name} can write again`); return load() }
      if (t.dataset.reps !== undefined) return dispatchEvent(new Event('mtl:showreps'));
      if (t.dataset.ban) { if (!(await ask({ title: `Mute ${t.dataset.name || 'this person'}?`, text: 'They keep watching, but they can’t write in this chat, and it tells them so. You can let them write again, under the chat.', yes: 'Mute them', kind: 'quiet' }))) return; await A('chatban', { id, uk: t.dataset.ban, n: t.dataset.name }); toast('Muted'); return load() }
      if (t.id === 'roomBtn') { const open = !(s.vipRoom && s.vipRoom.open); busy(t, true); await A('room', { id, url: $('#roomUrl').value, open }); toast(open ? 'The VIP room is open' : 'The VIP room is closed'); return load() }
      if (t.dataset.rmcode) { if (!(await ask({ title: `Delete the code ${t.dataset.rmcode}?`, text: 'Nobody else can use it. People who already did keep their ticket.', yes: 'Delete it', no: 'Keep it', kind: 'quiet' }))) return; await A('code', { id, remove: t.dataset.rmcode }); return load() }
      if (t.id === 'syncSales') { busy(t, true); const r = await A('syncsales', { id }); toast(r.missed ? `Found ${plural(r.missed, 'missed sale')}. ${r.missed === 1 ? 'It’s in now, and the ticket was emailed.' : 'They’re in now, and each ticket was emailed.'}` : r.missed === 0 ? 'Nothing was missed. Stripe and the site agree.' : `Checked Stripe: ${plural(r.checked, 'sale')} for this show`); await load(); return busy(t, false) }
    } catch (err) { toast(err.message, true); if (t.isConnected && t.disabled) busy(t, false) }
  });
  $('#cr').addEventListener('submit', async e => {
    const f = e.target, b = f.querySelector('button'); if (!['hostChat', 'codeForm'].includes(f.id)) return; e.preventDefault();
    try {
      if (f.id === 'hostChat') { const msg = $('#hostMsg').value.trim(); if (!msg) return; busy(b, true); await A('chatpost', { id, text: msg }); $('#hostMsg').value = ''; busy(b, false); return load() }
      busy(b, true); const r = await A('code', { id, tier: f.tier.value, max: f.max.value, label: f.label.value, code: f.code.value }); copy(location.origin + r.link, `Code ${r.code.code} is ready. Its link is copied.`); f.reset(); busy(b, false); return load();
    } catch (err) { toast(err.message, true); busy(b, false) }
  });
  function shoutModal(p) {
    const s = data.show, def = p.all ? 'Thank you to everyone watching from home!' : `${p.name}${p.city ? ' in ' + p.city : ''}, we see you!`;
    modal(`<h2>${p.all ? 'Shoutout to everyone' : 'Shoutout to ' + esc(p.name)}</h2><p class="steel">${p.all ? 'It pops up on every phone in the crowd.' : 'It pops up full screen on their phone.'}</p>
      <form id="sf" style="margin-top:18px"><label class="field"><span>Message</span><textarea name="msg" maxlength="160" required>${esc(def)}</textarea></label>
      ${p.all ? '' : `<label class="field"><span>From</span><input type="text" name="from" maxlength="60" value="${esc(s.artist || 'Manifest')}"></label>`}
      <label class="check"><input type="checkbox" name="screen" checked> <span>Show it on the venue screen too</span></label>
      ${p.all ? '' : '<label class="check"><input type="checkbox" name="chat" checked> <span>Post it in the chat too</span></label>'}
      <div class="acts"><button class="btn primary">Send the shoutout</button></div><p class="err" role="alert"></p></form>`, {
      onOpen: (m, close) => m.querySelector('#sf').addEventListener('submit', async e => {
        e.preventDefault(); const f = e.target, b = f.querySelector('button'); busy(b, true);
        try {
          if (p.all) { const r = await A('announce', { id, message: f.msg.value, screen: f.screen.checked }); toast(`Sent to ${plural(r.sent, 'person', 'people')}`) }
          else { await A('shoutout', { id, uk: p.uk, name: p.name, city: p.city, message: f.msg.value, from: f.from.value, screen: f.screen.checked, chat: f.chat.checked }); toast(`Shoutout sent to ${p.name}`) }
          close(); load();
        } catch (err) { f.querySelector('.err').textContent = err.message; busy(b, false) }
      })
    });
  }
  await load();
  if (location.hash.slice(6) !== id) return;
  // every 5 s on a good signal (every 15 s on a weak one), never two at once. Forms and the preview are never redrawn, so this keeps going while you type
  clearInterval(timer); timer = every(5000, load);
}

/* ================= the studio (/studio) ================= */
// Manifest's share on this channel (its level or its own deal)
let cutP = null;
const myCut = () => cutP ||= api('/api/pay', { a: 'cut' }, auth()).then(r => r.cut).catch(() => (cutP = null));
async function djRoute(view, id) {
  const h = location.hash, first = !me; if (first) app.innerHTML = '<div class="empty ld" style="min-height:300px;margin-top:40px"></div>';
  try { const [m, cut] = await Promise.all([A('me'), myCut()]); me = m; if (cut != null) me.fee = cut }
  catch (e) { if (e.status === 401) return; if (first) app.innerHTML = `<div class="empty">${esc(e.message)}<br><button type="button" class="btn" data-again style="margin-top:14px">Try again</button></div>`; else toast(e.message, true); return }
  if (location.hash !== h) return;
  const back = new URLSearchParams(location.search).get('connect');
  if (back) {
    history.replaceState(null, '', location.pathname + (me.member ? '#team' : location.hash));
    if (me.member) view = 'team'; else if (back === 'done') toast(me.payouts.ready ? 'Payouts are on. You can sell tickets and take tips.' : 'Saved. Stripe may still need a little more from you.');
  }
  document.body.toggleAttribute('data-look', !canRun()); if (places().length) tally(); titled(titleOf(view, id));
  const mem = me.member, profile = at => screen(at, './profile.js', m => m.profilePage({ app, nav: nav(at), A, token, me, setToken, again: () => route() }));
  if (!mem && me.dj.status !== 'approved') return view === 'me' ? profile('') : import('./door.js').then(m => m.pendingView({ app, me })).catch(e => oops('', e));
  if (crewOn() && canRun()) { import('./stagehost.js').catch(() => { }); if (view === 'artists') return screen('artists', './roster.js', m => m.rosterView({ app, token, nav: nav('artists'), practice, title: me.dj.kind === 'Collective' ? 'Artists' : 'Crew' })) }
  store.set('mtl:mychan', me.dj.handle);   // their own visits to their page aren't counted (tally.js)
  if (view === 'stats') return screen('stats', './numbers.js', m => m.analytics({ app, nav: nav('stats'), token, DJ, me }));
  if (view === 'show' && id) return controlView(id);
  if (view === 'tickets' && id) return tickets(id);
  if (view === 'edit' && canRun()) return edit(id);
  if (view === 'setup' && canRun()) return screen('setup', './streamkit.js', m => m.setupScreen({ app, nav: nav('setup'), A, me, token, practice }));
  if (view === 'team' || (mem && view === 'me')) return screen('team', './team.js', m => mem ? m.memberTeam({ app, token, nav: nav('team'), setToken }) : m.artistTeam({ app, token, nav: nav('team'), fee: me.fee }));
  if (view === 'cal') return wait('cal');
  if (mem || view === 'shows') return showsView();
  if (view === 'me') return id === 'profile' ? profile('me/profile') : screen('me', './earn.js', m => m.earnPage({ app, nav: nav('me'), token, me, A }));
  return screen('channel', './channel.js', m => m.channelView({ app, token, nav: nav('channel'), me, practice, quick: goQuick }));
}
route();
