import { $, $$, api, esc, money, when, toast, modal, busy, store, shrinkImage, copy, emotify, plain, every, billing } from './common.js';
import { ic } from './icons.js';
import { mountPlayer } from './player.js';
import { artistTeam, memberTeam, watchFree, joinTeam } from './team.js';

// One control room for two kinds of people: Manifest Texas (at /admin) and approved artists (at /studio, their own streams only).
// Managers and agents on an artist's team sign in at /studio too and see that artist's streams.
const DJ = location.pathname.startsWith('/studio');
const TK = DJ ? 'mtl:dj' : 'mtl:admin';
const app = $('#app');
let token = store.get(TK);
let me = null; // an artist's own account (or a team member's view of it): profile, payouts, stream key
const setToken = t => { token = t; store.set(TK, t) };
// A manager or agent without "Run the shows" only looks: hide the edit, booking and stream-key buttons everywhere
// (the calendar and soundcheck scripts add some of their own). The server refuses them anyway.
document.head.insertAdjacentHTML('beforeend', '<style>body[data-look] [data-go^="#edit"], body[data-look] [data-book], body[data-look] #loadStream { display: none !important }</style>');
let timer = null, teardownPreview = null;
let showsCache = [];

const A = (a, body = {}) => api('/api/admin', { a, ...body }, { headers: { authorization: 'Bearer ' + token } }).catch(e => { if (e.status === 401 && a !== 'login') { logout(); } throw e });
function logout() { store.del(TK); token = null; me = null; document.body.removeAttribute('data-look'); $('#logout').classList.add('hidden'); clearInterval(timer); loginView() }
$('#logout').addEventListener('click', logout);

/* ---------- login ---------- */
const SEAL = `<div class="seal" aria-hidden="true"><div class="ring"></div><img src="/assets/img/logo-manifest-texas-sm.png" alt=""></div>`;
function loginView() {
  if (DJ) return djLoginView();
  app.innerHTML = `<div class="door">${SEAL}<h1>Control room</h1><p>Your shows, the virtual crowd and your email blasts.</p>
    <form id="lf"><label class="field"><span>Password</span><input type="password" name="pw" autocomplete="current-password" required></label><button class="btn primary block">Log in</button><p class="err"></p></form></div>`;
  $('#lf').addEventListener('submit', async e => {
    e.preventDefault(); const b = e.target.querySelector('button'); busy(b, true);
    try { const r = await api('/api/admin', { a: 'login', password: e.target.pw.value }); token = r.token; store.set('mtl:admin', token); route() }
    catch (err) { e.target.querySelector('.err').textContent = err.message; busy(b, false) }
  });
}

/* ---------- routing ---------- */
// A collective or label (KLERGY, say): one channel with every artist on it. Its own Artists tab and green room (roster.js, stagehost.js).
// Any other channel can turn its own crew on from the Channel tab (channel.js).
const crewOn = () => !!(DJ && me && me.dj && me.dj.crew && me.dj.status === 'approved');
async function crewView(navHtml, artist) {
  app.innerHTML = `${navHtml}<div class="empty ld">Loading artists…</div>`;
  try { const m = await import('./roster.js'); await m.rosterView({ app, token, nav: navHtml, artist, practice: artist ? null : practice }) }
  catch { if (/^#artists/.test(location.hash)) app.innerHTML = `${navHtml}<div class="empty">This page couldn't load. Check your connection, then open it again.</div>` }
}
function nav(active) {
  const mem = DJ && me && me.member;
  const items = !DJ ? [['shows', 'Shows'], ['cal', 'Calendar', 'cal'], ['bookings', 'Bookings', 'bk'], ['djs', 'Channels'], ['people', 'People'], ['money', 'Money'], ['venues', 'Venues', 'vn'], ['email', 'Email'], ['setup', 'Setup']]
    : mem ? [['shows', 'Streams'], ...(crewOn() && mem.run ? [['artists', 'Artists']] : []), ['cal', 'Calendar', 'cal'], ['team', 'My team'], ...(mem.run ? [['setup', 'Setup']] : [])]
    : [['channel', 'Channel'], ['shows', 'Streams'], ...(crewOn() ? [['artists', me.dj.kind === 'Collective' ? 'Artists' : 'Crew']] : []), ['cal', 'Calendar', 'cal'], ['team', 'Team'], ['me', 'Earn'], ['setup', 'Setup']];
  return `<div class="navtabs">${items.map(([k, l, own]) => `<button data-go="#${k}" ${own ? `data-${own}="1"` : ''} class="${active === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
}
app.addEventListener('click', e => {
  const g = e.target.closest('[data-go]'); if (!g) return;
  // a shortcut into one part of a show's control room (the sign-ups waiting on you, say): lessonhost.js opens on that part
  if (g.dataset.sub) try { const id = g.dataset.go.slice(6); sessionStorage.setItem('mtl:crsub:' + id, g.dataset.sub); sessionStorage.setItem('mtl:crtab:' + id, JSON.stringify({ st: g.dataset.st || 'scheduled', tab: 'setup' })) } catch { }
  location.hash = g.dataset.go;
});
// + New: opens and closes, and closes when you tap anywhere else
document.addEventListener('click', e => {
  const m = document.querySelector('.newmenu'); if (!m) return;
  const b = e.target.closest('#newBtn'), on = b ? !m.classList.contains('open') : false;
  if (b || !e.target.closest('.newlist')) { m.classList.toggle('open', on); m.querySelector('#newBtn').setAttribute('aria-expanded', String(on)) }
});
document.addEventListener('keydown', e => { const m = e.key === 'Escape' && document.querySelector('.newmenu.open'); if (m) { m.classList.remove('open'); m.querySelector('#newBtn').focus() } });
window.addEventListener('hashchange', route);
// nine tabs don't fit on a phone: the bar slides, keeps its place from screen to screen, and always shows the one you're on
let navX = 0; new MutationObserver(() => {
  const n = $('.navtabs', app), on = n && n.querySelector('.on'); if (!n || n.dataset.x || n.scrollWidth <= n.clientWidth + 1) return; n.dataset.x = 1; n.scrollLeft = navX;
  if (on && (on.offsetLeft < n.scrollLeft + 8 || on.offsetLeft + on.offsetWidth > n.scrollLeft + n.clientWidth - 8)) n.scrollLeft = on.offsetLeft - (n.clientWidth - on.offsetWidth) / 2; navX = n.scrollLeft; n.addEventListener('scroll', () => { navX = n.scrollLeft }, { passive: true });
}).observe(app, { childList: true });
function route() {
  clearInterval(timer); timer = null; delete app.dataset.crtab;
  if (teardownPreview) { teardownPreview(); teardownPreview = null }
  const hash = location.hash.slice(1);
  if (DJ && hash.startsWith('reset=')) return resetView(decodeURIComponent(hash.slice(6)));
  const invite = DJ && new URLSearchParams(location.search).get('team');
  if (invite) return joinTeam({ app, t: invite, signIn });
  if (!token) return loginView();
  $('#logout').classList.remove('hidden');
  const [view, id] = hash.split('/');
  if (DJ) return djRoute(view, id);
  if (view === 'djs') return djsView();
  if (view === 'people') { app.innerHTML = `${nav('people')}<div class="empty ld" style="min-height:260px"></div>`; import('./people.js').then(m => m.peopleView({ app, token, nav: nav('people') })).catch(() => { if (location.hash === '#people') app.innerHTML = `${nav('people')}<div class="empty">This page couldn't load. Check your connection, then open it again.</div>` }); return }
  if (view === 'money') return moneyTab();
  if (view === 'team' && id) return artistTeam({ app, token, nav: nav('djs'), artist: id });
  if (view === 'artists' && id) return crewView(nav('djs'), id);
  if (view === 'show' && id) return controlView(id);
  if (view === 'edit') return editView(id);
  if (view === 'email') return emailView(id);
  if (view === 'setup') return setupView();
  if (['cal', 'bookings', 'venues'].includes(view)) return opening(view);
  return showsView();
}
// the calendar, bookings and venues draw themselves (calendar.js, bookings.js, venues.js); this holds their place until they do
function opening(view) { app.innerHTML = `${nav(view)}<div class="empty ld" style="min-height:220px"></div>` }

/* ---------- shows list ---------- */
// + New: everything you can make. The recording session, lesson and competition rows come from host2.js and lessonhost.js.
const newMenu = () => `<div class="newmenu"><button class="btn primary" type="button" id="newBtn" aria-expanded="false" aria-controls="newList">${ic('plus')}New</button>
  <div class="newlist" id="newList"><button class="btn" type="button" data-go="#edit/new">${ic('shows')}<span>${DJ ? 'Stream' : 'Show'}</span><small>Pick a night, set the tickets, add a flyer</small></button>
  <button class="btn" type="button" id="practiceBtn">${ic('eye')}<span>Practice session</span><small>Private: try everything before the real night</small></button></div></div>`;
let waiting = {};   // DJs who applied and wait for your yes, per show (api/compete.js)
const showRow = s => {
  const [name, sub] = billing(s), n = waiting[s.id] || 0, vip = s.vip && s.vip.enabled;
  return `<article class="item go" data-go="#show/${s.id}">
      <div class="thumb${s.poster ? '' : ' none'}" ${s.poster ? `style="background-image:url('${esc(s.poster)}')"` : ''}></div>
      <div class="grow"><div class="row" style="gap:6px">${pill(s.status)}${s.practice ? '<span class="pill vip">Practice</span>' : ''}${!DJ && s.owner ? `<span class="pill">Artist: ${esc(s.djName || '')}</span>` : ''}${s.published === false && !s.practice ? '<span class="pill warn">Hidden</span>' : ''}${s.watching ? `<span class="pill count">${ic('users')}${s.watching}</span>` : ''}</div>
        <h3>${esc(name)}</h3><div class="small steel">${esc(s.when)} · ${s.ga.price ? money(s.ga.price) : 'Free'}${vip ? ` · VIP ${money(s.vip.price)}` : ''}</div>${sub ? `<div class="small muted">${esc(sub)}</div>` : ''}
        ${n ? `<button type="button" class="needs" data-go="#show/${s.id}" data-sub="signups" data-st="${esc(s.status)}">${ic('headphones')}${n} DJ${n === 1 ? '' : 's'} waiting for your yes</button>` : ''}</div>
      <div class="itacts"><button class="btn sm primary" data-go="#show/${s.id}">Control room</button>${canRun() ? `<button class="btn sm" data-go="#edit/${s.id}">Edit</button>` : ''}${DJ && !s.practice && s.status !== 'ended' ? `<button class="btn sm ghost" data-watch="${s.id}">Watch free</button>` : ''}</div>
    </article>`;
};
// live first, then what's coming up (soonest first), then past shows (newest first, three at a time)
let allPast = false;
function drawShows() {
  const el = $('#list'); if (!el) return;
  const t = s => Date.parse(s.startsAt) || 0, live = showsCache.filter(s => s.status === 'live'), up = showsCache.filter(s => s.status !== 'live' && s.status !== 'ended').sort((a, b) => t(a) - t(b)), past = showsCache.filter(s => s.status === 'ended').sort((a, b) => t(b) - t(a));
  const group = (title, rows) => rows.length ? `<div class="listhead kick">${title}</div>${rows.map(showRow).join('')}` : '', few = allPast ? past : past.slice(0, 3);
  el.innerHTML = group('Live now', live) + group('Coming up', up) + group('Past', few) + (past.length > few.length ? `<button type="button" class="btn" id="morePast">Show all ${past.length} past shows</button>` : '');
  $$('[data-watch]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); watchFree(token, b.dataset.watch, b) }));
  $('#morePast') && $('#morePast').addEventListener('click', () => { allPast = true; drawShows() });
  const dot = $('.navtabs [data-go="#shows"]'), n = Object.values(waiting).reduce((a, x) => a + x, 0);
  if (dot && n) dot.innerHTML = `Shows<span class="bkn">${n}</span>`;
}
// Go live now: a free stream with tips on, starting right away
async function goQuick(b) { busy(b, true); try { const r = await A('quick'); toast('Stream made. Start OBS or your phone app, then press Go live.'); location.hash = '#show/' + r.show.id } catch (err) { toast(err.message, true); busy(b, false) } }
async function showsView() {
  app.innerHTML = `${nav('shows')}${DJ ? payoutBanner() : ''}<div class="pagehead"><h1>${!DJ ? 'Shows' : me.member ? esc(me.dj.name) + "'s streams" : 'My streams'}</h1>${canRun() ? `<div class="row" style="gap:8px">${DJ ? `<button class="btn live" id="quickLive">${ic('live')}Go live now</button>` : ''}${newMenu()}</div>` : ''}${me && me.member && !canRun() ? '<p>You can watch every stream free and see sales. To run the shows, ask the artist to turn on <b>Run the shows</b> for you.</p>' : ''}</div>
    <div class="list" id="list"><div class="empty ld">Loading…</div></div>`;
  $('#practiceBtn') && $('#practiceBtn').addEventListener('click', practice);
  if (DJ && canRun()) $('#quickLive').addEventListener('click', e => goQuick(e.currentTarget));
  try {
    showsCache = (await A('shows')).shows; allPast = false;
    if (showsCache.length) drawShows();
    else $('#list').innerHTML = DJ ? (canRun() ? `<div class="empty">No streams yet. Tap <b>Go live now</b> to stream right away (free, tips on), or <b>New</b> to schedule one or practice privately first.<br><br>First time? Read <a href="#setup">Stream setup</a>.</div>` : `<div class="empty">No streams yet.</div>`) : `<div class="empty">No shows yet. Tap <b>New</b> to set up your first one.<br><br>New here? Check <a href="#setup">Setup</a> first.</div>`;
  } catch (e) { if ($('#list')) $('#list').innerHTML = `<div class="empty">${esc(e.message)}<br><br><a href="#setup">Open Setup</a></div>`; return }
  // who's waiting on an answer: asked for after the list is up, so the list never waits for it
  if (canRun() && showsCache.length) try { const w = (await api('/api/compete', { a: 'waiting' }, { headers: { authorization: 'Bearer ' + token } })).waiting || {}; if (JSON.stringify(w) !== JSON.stringify(waiting)) { waiting = w; drawShows() } } catch { }
}
// Managers and agents without "Run the shows" only look.
const canRun = () => !DJ || !me || !me.member || me.member.run;

/* ---------- practice session: a private stream to try everything exactly as fans see it ---------- */
async function practice(e) {
  const b = e && e.currentTarget; if (b) busy(b, true);
  let r;
  try { r = await A('practice') } catch (err) { toast(err.message, true); if (b) busy(b, false); return }
  if (b) busy(b, false);
  modal(`<h2>Practice session</h2>
    <p class="small steel">A private stream nobody can find or buy. Stream to it like a real show, then open the link on another phone to see what fans see: the crowd, chat, waves and cams. Send the link to anyone you want in the practice crowd. Tips and tickets are off, and it ends by itself.</p>
    <div class="copybox" style="margin:10px 0"><code style="word-break:break-all">${esc(r.link)}</code></div>
    <div style="display:grid;gap:8px"><button class="btn primary" data-copylink>Copy practice link</button><a class="btn" href="${esc(r.link)}" target="_blank" rel="noopener">Open as a fan</a><button class="btn" data-ctl>Open control room</button></div>
    <p class="fine">${DJ ? 'It uses your usual stream key from Stream setup.' : 'It uses one practice stream key that stays the same every time (in the control room).'} The link works for 2 days.</p>`, {
    onOpen: (sh, close) => {
      sh.querySelector('[data-copylink]').addEventListener('click', () => copy(r.link, 'Practice link copied'));
      sh.querySelector('[data-ctl]').addEventListener('click', () => { close(); location.hash = '#show/' + r.show.id });
    }
  });
}
const pill = st => st === 'live' ? '<span class="pill live">Live</span>' : st === 'ended' ? '<span class="pill">Ended</span>' : '<span class="pill ok">Scheduled</span>';

/* ---------- create / edit ---------- */
async function editView(id) {
  let s = null;
  if (id && id !== 'new') {
    if (!showsCache.length) try { showsCache = (await A('shows')).shows } catch { }
    s = showsCache.find(x => x.id === id);
    if (!s) { app.innerHTML = `${nav('shows')}<div class="empty">Show not found.</div>`; return }
  }
  const v = s || { artist: DJ && me ? me.dj.name : '', ga: { price: DJ ? 0 : 1000 }, vip: { enabled: false, price: 4000, cap: 20, perks: '' }, source: { type: 'mux' }, published: true, waves: true, tips: true, replay: true };
  let posterData = '', artists = [];
  if (!DJ) try { artists = (await A('djs')).djs.filter(d => d.status === 'approved') } catch { }
  app.innerHTML = `${nav('shows')}<h1>${s ? (DJ ? 'Edit stream' : 'Edit show') : (DJ ? 'New stream' : 'New show')}</h1>${DJ ? payoutBanner() : ''}
  <form id="ef" class="panelgrid" style="margin-top:14px">
    <div class="card">
      <h2>The show</h2>
      <label class="field"><span>Artist</span><input type="text" name="artist" maxlength="80" value="${esc(v.artist || '')}" ${DJ ? 'readonly' : 'required'}></label>
      ${!DJ && artists.length ? `<label class="field"><span>Artist account (optional)</span><select name="owner"><option value="">None: Manifest Texas runs it</option>${artists.map(d => `<option value="${esc(d.id)}" ${v.owner === d.id ? 'selected' : ''}>${esc(d.name)} (@${esc(d.handle)})</option>`).join('')}</select><small>Put it on an artist's account: they and their manager or agent see it in their studio, and ticket money splits like their own streams.</small></label>` : ''}
      <label class="field"><span>Show title (optional)</span><input type="text" name="title" maxlength="90" value="${esc(v.title || '')}" placeholder="Holla Gang Takeover"></label>
      <label class="field"><span>Date &amp; start time (Texas time)</span><input type="datetime-local" name="startsLocal" value="${esc(v.startsLocal || '')}" required></label>
      <div class="grid2"><label class="field"><span>Venue</span><input type="text" name="venue" maxlength="80" value="${esc(v.venue || '')}"></label><label class="field"><span>City</span><input type="text" name="city" maxlength="60" value="${esc(v.city || '')}" placeholder="Austin, TX"></label></div>
      <label class="field"><span>Flyer</span>
        <div class="row"><div id="posterPrev" class="thumb" style="width:72px;height:90px;border-radius:8px;background:#0b0c0e center/cover;${v.poster ? `background-image:url('${esc(v.poster)}')` : ''}"></div>
        <div class="grow"><label class="btn sm">Upload flyer<input type="file" accept="image/*" id="posterFile" hidden></label><input type="url" name="posterUrl" placeholder="or paste an image link (https://…)" value="${esc(/^https:/.test(v.poster || '') ? v.poster : '')}" style="margin-top:8px"></div></div></label>
      <label class="field"><span>About</span><textarea name="about" maxlength="1500">${esc(v.about || '')}</textarea></label>
      <label class="field"><span>Lineup (one per line)</span><textarea name="lineup" maxlength="1600">${esc((v.lineup || []).join('\n'))}</textarea></label>
    </div>
    <div style="display:grid;gap:14px;align-content:start">
      <div class="card">
        <h2>Virtual tickets</h2>
        <label class="field"><span>Ticket price (USD, 0 = free with email${DJ ? `; paid streams start at ${money(me.minPrice)}` : ''})</span><input type="number" name="gaPrice" min="0" step="0.01" inputmode="decimal" value="${(v.ga.price || 0) / 100}"></label>
        <label class="check"><input type="checkbox" name="nyp" ${v.ga.nyp ? 'checked' : ''}> <span>Pay what you want (the price above is the minimum)</span></label>
        <p class="fine" id="priceNote" style="margin:4px 0 0"></p>
        <div class="sep"></div>
        <label class="check"><input type="checkbox" name="vipOn" id="vipOn" ${v.vip && v.vip.enabled ? 'checked' : ''}> <span><b>Sell VIP tickets</b>: VIP badge, virtual meet &amp; greet with the artist, priority on the venue screen</span></label>
        <div id="vipBox">
          <div class="grid2"><label class="field"><span>VIP price (USD)</span><input type="number" name="vipPrice" min="0.5" step="0.01" inputmode="decimal" value="${((v.vip && v.vip.price) || 4000) / 100}"></label><label class="field"><span>How many VIP (0 = no limit)</span><input type="number" name="vipCap" min="0" step="1" inputmode="numeric" value="${(v.vip && v.vip.cap) || 0}"></label></div>
          <label class="field"><span>VIP perks (shown to fans)</span><textarea name="vipPerks" maxlength="300" placeholder="Meet the artist on a video call · VIP badge in chat · Your wave on the venue screen">${esc((v.vip && v.vip.perks) || '')}</textarea></label>
          <p class="fine">To give VIP away free, make guest-list codes in the show's control room.</p>
        </div>
      </div>
      <div class="card">
        <h2>Stream</h2>
        <label class="check"><input type="radio" name="sourceType" value="mux" ${(v.source || {}).type === 'mux' ? 'checked' : ''}> <span><b>Go live from OBS or a phone app</b> (built in, recommended). ${DJ ? 'Uses your stream key from Stream setup.' : 'You get a stream key.'} Only ticket holders can play it.</span></label>
        <label class="check"><input type="radio" name="sourceType" value="link" ${(v.source || {}).type === 'link' ? 'checked' : ''}> <span><b>Use a stream link</b>: YouTube Live (unlisted), Twitch, Kick, Vimeo, or an .m3u8 link</span></label>
        <label class="field" id="linkBox"><input type="url" name="sourceUrl" placeholder="https://youtube.com/live/…" value="${esc((v.source || {}).url || '')}"></label>
        <label class="check"><input type="radio" name="sourceType" value="none" ${!['mux', 'link'].includes((v.source || {}).type) ? 'checked' : ''}> <span>Decide later</span></label>
      </div>
      <div class="card">
        <h2>Extras</h2>
        <label class="check"><input type="checkbox" name="tips" ${v.tips !== false ? 'checked' : ''}> <span>Tips (show up in chat and on the venue screen)</span></label>
        <label class="check"><input type="checkbox" name="waves" ${v.waves !== false ? 'checked' : ''}> <span>Waves: fans send a selfie to the venue screen (you approve each one)</span></label>
        <label class="check"><input type="checkbox" name="replay" ${v.replay ? 'checked' : ''}> <span>Replay for ticket holders after the show</span></label>
        <label class="check"><input type="checkbox" name="published" ${v.published !== false ? 'checked' : ''}> <span>Show it on the site</span></label>
      </div>
      ${s ? `<button type="button" class="btn danger" id="delBtn">${ic('trash')}Delete ${DJ ? 'stream' : 'show'}</button>` : ''}
    </div>
    <div class="savebar"><p class="err" id="saveErr" role="alert"></p><button type="button" class="btn" data-go="${s ? '#show/' + s.id : '#shows'}">Cancel</button><button class="btn primary" id="saveBtn">Save ${DJ ? 'stream' : 'show'}</button></div>
  </form>`;
  const f = $('#ef');
  f.owner && f.owner.addEventListener('change', () => { const d = artists.find(x => x.id === f.owner.value); if (d && !f.artist.value.trim()) f.artist.value = d.name });
  const sync = () => { $('#vipBox').classList.toggle('hidden', !f.vipOn.checked); $('#linkBox').classList.toggle('hidden', f.sourceType.value !== 'link') };
  priceNote(f);
  f.addEventListener('change', sync); sync();
  $('#posterFile').addEventListener('change', async e => {
    try { posterData = await shrinkImage(e.target.files[0], 1200, 0.82); $('#posterPrev').style.backgroundImage = `url('${posterData}')`; f.posterUrl.value = '' } catch (err) { toast(err.message, true) }
  });
  f.addEventListener('submit', async e => {
    e.preventDefault(); const b = $('#saveBtn'); busy(b, true); $('#saveErr').textContent = '';
    const show = {
      id: s && s.id, artist: f.artist.value, title: f.title.value, startsLocal: f.startsLocal.value, venue: f.venue.value, city: f.city.value,
      about: f.about.value, lineup: f.lineup.value, gaPrice: f.gaPrice.value, nyp: f.nyp.checked, vipOn: f.vipOn.checked, vipPrice: f.vipPrice.value,
      vipCap: f.vipCap.value, vipPerks: f.vipPerks.value, sourceType: f.sourceType.value, sourceUrl: f.sourceUrl.value,
      tips: f.tips.checked, waves: f.waves.checked, replay: f.replay.checked, published: f.published.checked
    };
    if (!DJ && f.owner) show.owner = f.owner.value;
    if (posterData) show.posterData = posterData; else if (f.posterUrl.value || !s || /^https:/.test(s.poster || '')) show.posterUrl = f.posterUrl.value;
    try { const r = await A('save', { show }); if (r.note) toast(r.note.replace('(Payouts & profile)', 'in the Earn tab')); else toast('Saved'); showsCache = []; location.hash = '#show/' + r.show.id }
    catch (err) { $('#saveErr').textContent = err.message; busy(b, false) }
  });
  $('#delBtn') && $('#delBtn').addEventListener('click', async () => { if (!confirm('Delete this show? Tickets already sold stay in Stripe.')) return; try { await A('remove', { id: s.id }); showsCache = []; location.hash = '#shows' } catch (e) { toast(e.message, true) } });
}

/* ---------- a show's control room ----------
   Three tabs, so a phone shows one job at a time (in the code they're setup, live and after):
   - Pre-show: links and screens, the stream, guest list codes, the recording session, creator cams, venue partner, ticket reports.
   - Live: waves for the venue screen, chat, the virtual crowd, the VIP room, and Show extras (tip goal, now playing, merch).
   - Post-show: sales and results, Keep the show (the replay), the Vinyl Room record, the recording email.
   It opens on Pre-show before the show, Live while it's on and Post-show once it ends, until you pick a tab yourself.
   Each part redraws only when its own content changes, so typing, scrolling and the stream preview are never interrupted.
   Cards other scripts add under the control room are sorted into tabs by their id in app.css (anything new shows in Pre-show).
   Scripts can also put a card at the top of a tab: #crMountLive, #crMountSetup, #crMountAfter (they're never redrawn). */
const CR_TABS = [['setup', 'Pre-show'], ['live', 'Live'], ['after', 'Post-show']];
const crTabFor = st => st === 'live' ? 'live' : st === 'ended' ? 'after' : 'setup';
const m0 = c => '$' + Math.round((c || 0) / 100).toLocaleString('en-US');
async function controlView(id) {
  app.innerHTML = `${nav('shows')}<div id="cr"><div class="empty ld">Loading the control room…</div></div>`;
  let data = null, streamInfo = null, lastH = '', built = false, tab = null, roomSeen = null;
  const photos = {};   // fans' wave photos already here: the server sends each one once
  const drawn = {};    // what each part of the page showed last time
  const TABKEY = 'mtl:crtab:' + id;
  const picked = () => { try { return JSON.parse(sessionStorage.getItem(TABKEY) || 'null') } catch { return null } };
  const load = async () => {
    try {
      const body = { id, h: lastH, have: Object.keys(photos) };
      // the light poll (api/control.js); the full one in api/admin.js if this deploy doesn't have it yet
      const r = await api('/api/control', body, { headers: { authorization: 'Bearer ' + token }, timeout: 15000 }).catch(e => { if (e.status === 404) return A('control', body); if (e.status === 401) logout(); throw e });
      if (r.same && data) return;             // nothing changed since the last look: no download, no redraw
      lastH = r.h || '';
      for (const w of r.waves || []) { if (w.img) photos[w.id] = w.img; else if (w.kept) w.img = photos[w.id] || '' }
      for (const k of Object.keys(photos)) if (!(r.waves || []).some(w => String(w.id) === k && w.st === 'pending')) delete photos[k];
      data = r; paint();
    }
    catch (e) { if (!data) $('#cr').innerHTML = `<div class="empty">${esc(e.message)}</div>` }
  };
  // redraw one part only if what it shows changed (returns true when it did)
  const part = (pid, html) => { if (drawn[pid] === html) return false; const el = document.getElementById(pid); if (!el) return false; drawn[pid] = html; el.innerHTML = html; return true };
  const setTab = (t, byHand) => {
    if (byHand) try { sessionStorage.setItem(TABKEY, JSON.stringify({ st: data.show.status, tab: t })) } catch { }
    if (t === tab) return;
    tab = t; app.dataset.crtab = t;
    for (const b of $$('#crtabs [data-crtab]')) { const on = b.dataset.crtab === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false') }
    // the stream preview lives on Pre-show: leaving the tab stops it, so it never plays (or uses data) out of sight
    if (t !== 'setup' && teardownPreview) { teardownPreview(); teardownPreview = null; const mini = $('#mini'); if (mini) { mini.innerHTML = ''; mini.classList.add('hidden') } }
    window.dispatchEvent(new CustomEvent('mtl:crtab', { detail: t }));
  };
  // the parts that stay put while you're on this show: tabs, forms, the stream card
  const build = () => {
    $('#cr').innerHTML = `
      <div id="crHead"></div>
      <div class="crstats" id="crStats"></div>
      <div class="crtabs" id="crtabs" role="tablist" aria-label="Control room">${CR_TABS.map(([k, l]) => `<button type="button" role="tab" data-crtab="${k}" aria-selected="false">${l}<i class="crbadge" data-badge="${k}"></i></button>`).join('')}</div>
      <div class="crquick" data-tab="live" id="crQuick"></div>
      <div class="crmount" data-tab="live" id="crMountLive"></div><div class="crmount" data-tab="setup" id="crMountSetup"></div><div class="crmount" data-tab="after" id="crMountAfter"></div>
      <div class="panelgrid crgrid">
        <div class="card" data-tab="live">
          <h2>Waves for the venue screen</h2>
          <p class="small steel" style="margin:-4px 0 10px">Approve a wave and it pops up big on the projector.</p>
          <div class="scroll" id="crWaves"></div>
          <div id="crShown"></div>
        </div>
        <div class="card" data-tab="live">
          <h2>Chat</h2>
          <div class="row" style="margin-bottom:8px" id="crSlow"></div>
          <div class="scroll" style="max-height:300px" id="crChat"></div>
          <form id="hostChat" class="row" style="margin-top:10px"><input class="grow" type="text" id="hostMsg" maxlength="200" placeholder="Message the crowd as the host"><button class="btn sm primary">Send</button></form>
        </div>
        <div class="card" data-tab="live">
          <h2 id="crCrowdH">Virtual crowd</h2>
          <p class="small steel" style="margin:-4px 0 10px" id="crCrowdP"></p>
          <button class="btn sm vip" id="allShout">${ic('megaphone')}Shoutout to everyone watching</button>
          <div class="scroll" style="margin-top:10px" id="crCrowd"></div>
          <div id="crCities"></div>
        </div>
        <div class="card" data-tab="live">
          <h2>${ic('vip')}VIP meet &amp; greet</h2>
          <p class="small steel" style="margin:-4px 0 10px">Paste a Zoom, Google Meet or FaceTime link. When you open the room, only VIP ticket holders get the Join button. To show the VIP fans at the venue, join the same call from the venue computer and put it on the projector.</p>
          <label class="field"><input type="url" id="roomUrl" placeholder="https://zoom.us/j/…"></label>
          <div id="crRoom"></div>
        </div>
        <div class="card" data-tab="setup">
          <h2>Links &amp; screens</h2>
          <div class="crlinks" id="crLinks"></div>
        </div>
        <div class="card" data-tab="setup">
          <h2>Stream</h2>
          <div id="streamBox"><button class="btn sm" id="loadStream">Show stream settings</button></div>
          <div class="sep"></div>
          <div class="row"><button class="btn sm" id="prevBtn">${ic('play')}Preview stream</button><span class="small muted">Only you see this. Use it to check before you go live.</span></div>
          <div class="minipl hidden" id="mini" style="margin-top:10px"></div>
        </div>
        <div class="card" data-tab="setup">
          <h2>Guest list &amp; giveaways</h2>
          <p class="small steel" style="margin:-4px 0 10px">Make free GA or VIP codes. One-use codes for winners, or one code with many uses to post on socials.</p>
          <form id="codeForm"><div class="grid2"><label class="field"><span>Gives</span><select name="tier"><option value="vip">VIP</option><option value="ga">Virtual ticket</option></select></label><label class="field"><span>Uses</span><input type="number" name="max" min="1" value="1" inputmode="numeric"></label></div>
            <div class="grid2"><label class="field"><span>For (note)</span><input type="text" name="label" maxlength="60" placeholder="IG giveaway winner"></label><label class="field"><span>Code (optional)</span><input type="text" name="code" maxlength="24" placeholder="Auto" autocapitalize="characters"></label></div>
            <button class="btn sm primary">Make code</button></form>
          <div class="sep"></div>
          <div id="crCodes"></div>
        </div>
        <div class="card" data-tab="after">
          <h2>Sales &amp; results</h2>
          <div class="kpis" id="crResults"></div>
          <div class="scroll" style="max-height:260px" id="crSales"></div>
          <div class="row" style="margin-top:10px"><button class="btn sm" id="syncSales">Check Stripe for missed sales</button>${DJ ? '' : '<button class="btn sm ghost" id="revokeBtn">Cancel a ticket</button>'}</div>
        </div>
      </div>`;
  };
  const paint = () => {
    if (!built) { build(); built = true }
    const s = data.show, sales = data.sales;
    const site = location.origin, watchUrl = `${site}/watch/${s.slug}`, screenUrl = site + data.screenUrl;
    const pending = data.waves.filter(w => w.st === 'pending'), shown = data.waves.filter(w => w.st === 'approved');
    // Go live stays quiet until it's nearly time (or video is coming in), so nobody taps a big red button three weeks early
    const near = s.status !== 'ended' && (Date.parse(s.startsAt) - Date.now() < 3 * 36e5 || data.streaming === true || !!s.practice);
    part('crHead', `<div class="crhead"><button type="button" class="crback" data-go="#shows">${ic('up')}${DJ ? 'All streams' : 'All shows'}</button>
      <div class="crtitle"><div class="thumb${s.poster ? '' : ' none'}" ${s.poster ? `style="background-image:url('${esc(s.poster)}')"` : ''}></div>
        <div style="min-width:0"><div class="row" style="gap:6px">${pill(s.status)}${s.published === false && !s.practice ? '<span class="pill warn">Hidden</span>' : ''}${data.streaming === true ? '<span class="pill ok">Receiving video</span>' : data.streaming === false && (near || s.status === 'live') ? '<span class="pill warn">No video coming in</span>' : ''}</div><h1>${esc(billing(s)[0])}</h1><div class="small steel">${esc(s.when)}${s.venue ? ' · ' + esc(s.venue) : ''}</div></div></div>
      <div class="cractions">${!canRun() ? '<span class="pill">View only</span>' : s.status !== 'live' ? `<button class="btn ${near ? 'live' : 'golater'}" data-status="live">${ic('live')}Go live</button>` : `<button class="btn" data-status="ended">${ic('stop')}End show</button>`}${s.status === 'ended' && canRun() ? '<button class="btn" data-status="scheduled">Reset to scheduled</button>' : ''}${canRun() && s.status !== 'live' ? `<button class="btn" data-go="#edit/${s.id}">${ic('edit')}Edit</button>` : ''}<a class="btn" href="/watch/${esc(s.slug)}" target="_blank">${ic('eye')}Fan view</a></div></div>`);
    part('crStats', `<div><b>${data.count}</b><span>Watching</span></div><div><b>${sales.tickets}</b><span>Tickets</span></div><div><b>${m0(sales.gross)}</b><span>Sales</span></div><div><b>${m0(sales.tips)}</b><span>Tips</span></div>`);
    const badge = $('#crtabs [data-badge="live"]'); if (badge) badge.textContent = pending.length ? String(pending.length) : '';
    part('crQuick', `<button class="btn sm" data-copy="${esc(watchUrl)}">Copy fan link</button>${DJ ? `<a class="btn sm" href="/watch/${esc(s.slug)}" target="_blank">Open watch page</a>` : `<button class="btn sm" data-go="#email/live-${s.id}">${ic('mail')}Email fans: we're live</button>`}`);
    // live
    part('crWaves', pending.map(w => `<div class="wavecard"><div class="ph" ${w.img ? `style="background-image:url('${esc(w.img)}')"` : ''}>${w.img ? '' : ic('hand')}</div><div><b>${esc(w.n)}</b> ${w.t === 'vip' ? '<span class="pill vip">VIP</span>' : ''} <span class="muted small">${esc(w.city || '')}</span><div class="small" style="margin:4px 0 8px">${esc(w.msg || '')}</div><div class="row"><button class="btn sm primary" data-wave="${esc(w.id)}" data-ok="1">Put on screen</button><button class="btn sm" data-wave="${esc(w.id)}">Skip</button></div></div></div>`).join('') || '<p class="muted">No waves waiting.</p>');
    part('crShown', shown.length ? `<p class="small steel">On screen so far: ${shown.map(w => esc(w.n)).join(', ')}</p>` : '');
    part('crSlow', `<span class="small steel">Slow mode</span>${[0, 3, 10, 30].map(n => `<button class="btn sm ${data.slow === n ? 'primary' : ''}" data-slow="${n}">${n ? n + 's' : 'Off'}</button>`).join('')}`);
    // chat keeps its place: the newest message stays in view unless you scrolled up to read
    const chat = $('#crChat'), first = !drawn.crChat, atEnd = first || chat.scrollHeight - chat.scrollTop - chat.clientHeight < 48;
    if (part('crChat', data.chat.slice(-40).map(m => m.b === 'sys' ? `<div class="msg sys">${esc(emotify(plain(m.t)))}</div>` : `<div class="crowdrow"><div class="grow small">${m.b === 'tip' ? `<b style="color:var(--vip)">${money(m.amt)}</b> ` : ''}<b style="color:${esc(m.c || '#fff')}">${esc(m.n)}</b>: ${esc(emotify(m.t))}</div>${m.uk && m.uk !== 'host' ? `<button class="btn sm ghost ic1" data-del="${m.id}" title="Delete" aria-label="Delete this message">${ic('trash')}</button><button class="btn sm ghost ic1" data-ban="${esc(m.uk)}" title="Mute this person" aria-label="Mute this person">${ic('ban')}</button>` : ''}</div>`).join('') || '<p class="muted">No messages yet.</p>') && atEnd) chat.scrollTop = chat.scrollHeight;
    part('crCrowdH', `Virtual crowd · ${data.count}`);
    part('crCrowdP', `Peak ${data.peak} · ${data.cityCount || 0} ${data.cityCount === 1 ? 'city' : 'cities'}. Tap ${ic('megaphone')}to send a fan a shoutout that pops up on their phone and on the venue screen.`);
    part('crCrowd', data.crowd.length ? data.crowd.map(p => `<div class="crowdrow"><span>${p.t === 'vip' ? ic('vip') : ic('ticket')}</span><div class="grow"><b>${esc(p.n)}</b> <span class="muted">${esc([p.city, p.region].filter(Boolean).join(', '))}</span>${p.screens > 1 ? ` <span class="muted">· ${p.screens} screens</span>` : ''}</div><button class="btn sm ic1" data-shout="${esc(p.uk)}" aria-label="Send ${esc(p.n)} a shoutout" data-name="${esc(p.n)}" data-city="${esc(p.city || '')}">${ic('megaphone')}</button></div>`).join('') : '<p class="muted">Nobody watching yet. When fans open the stream they show up here.</p>');
    part('crCities', data.cities.length ? `<div class="sep"></div><div class="small steel">${data.cities.slice(0, 12).map(c => `${esc(c.label)} (${c.n})`).join(' · ')}</div>` : '');
    const ru = $('#roomUrl'), srv = (s.vipRoom || {}).url || '';    // the room link follows the server unless you're editing it
    if (ru && document.activeElement !== ru && (roomSeen === null || ru.value === roomSeen)) ru.value = srv;
    roomSeen = srv;
    part('crRoom', `<div class="row"><button class="btn sm ${s.vipRoom && s.vipRoom.open ? '' : 'vip'}" id="roomBtn">${s.vipRoom && s.vipRoom.open ? 'Close the room' : 'Open the room'}</button>${s.vipRoom && s.vipRoom.open ? '<span class="pill vip">Room is open</span>' : ''}</div>
      <p class="small muted" style="margin-top:8px">VIP sold: ${sales.vipsold}${s.vip && s.vip.cap ? ` of ${s.vip.cap}` : ''}</p>`);
    // setup
    part('crLinks', `<a class="btn sm" href="/watch/${esc(s.slug)}" target="_blank">Open watch page</a>
        <button class="btn sm" data-copy="${esc(watchUrl)}">Copy fan link</button>
        ${DJ ? '' : `<a class="btn sm" href="${esc(data.screenUrl)}" target="_blank">Open venue screen</a>
        <button class="btn sm" data-copy="${esc(screenUrl)}" data-msg="Venue screen link copied. Open it on the projector computer.">Copy venue screen link</button>`}
        <button class="btn sm" data-copy="${esc(site + data.overlayUrl)}" data-msg="Overlay link copied. In OBS: + Browser source, paste it, 1920 x 1080.">Copy OBS overlay link</button>
        ${DJ ? '' : `<button class="btn sm" data-go="#email/live-${s.id}">${ic('mail')}Email fans: we're live</button>`}
        <button class="btn sm ghost" data-go="#edit/${s.id}">Edit show</button>`);
    part('crCodes', data.codes.map(c => `<div class="crowdrow"><div class="grow"><b>${esc(c.code)}</b> ${c.tier === 'vip' ? '<span class="pill vip">VIP</span>' : '<span class="pill">GA</span>'} <span class="muted small">${c.used}/${c.max} used${c.label ? ' · ' + esc(c.label) : ''}</span></div><button class="btn sm" data-copy="${esc(`${site}/watch/${s.slug}?code=${encodeURIComponent(c.code)}`)}" data-msg="Code link copied">Copy link</button><button class="btn sm ghost ic1" data-rmcode="${esc(c.code)}" aria-label="Delete the code ${esc(c.code)}">${ic('close')}</button></div>`).join('') || '<p class="muted small">No codes yet.</p>');
    // after the show
    part('crResults', `<div class="kpi"><b>${data.peak}</b><span>Peak crowd</span></div>
        <div class="kpi"><b>${data.cityCount || 0}</b><span>Cities</span></div>
        <div class="kpi"><b>${sales.tickets}</b><span>Tickets sold${sales.vip ? ` · ${sales.vip} VIP` : ''}</span></div>
        <div class="kpi"><b>${money(sales.gross)}</b><span>Ticket sales</span></div>
        <div class="kpi"><b>${money(sales.tips)}</b><span>${sales.tipCount} tips</span></div>
        ${sales.dj ? `<div class="kpi"><b>${money(sales.gross + sales.tips - sales.fee)}</b><span>${DJ && !me.member ? 'Your share' : 'Artist share'}</span></div><div class="kpi"><b>${money(sales.fee)}</b><span>Manifest Texas cut</span></div>` : ''}`);
    part('crSales', sales.recent.map(x => `<div class="crowdrow small"><div class="grow">${x.kind === 'tip' ? ic('flame') + 'Tip' : x.tier === 'vip' ? (x.upgrade ? ic('vip') + 'VIP upgrade' : ic('vip') + 'VIP') : ic('ticket') + 'Ticket'} · ${esc(x.name || '')} <span class="muted">${esc(x.email || '')}</span>${x.msg ? `<div class="muted">"${esc(x.msg)}"</div>` : ''}</div><b>${money(x.amount)}</b></div>`).join('') || '<p class="muted small">No sales yet.</p>');
    // which tab: the one you picked for this part of the show, or the one that fits where the show is
    const pk = picked();
    setTab(pk && pk.st === s.status && CR_TABS.some(([k]) => k === pk.tab) ? pk.tab : crTabFor(s.status));
    window.mtlControl = data; window.dispatchEvent(new CustomEvent('mtl:control', { detail: data }));   // room.js: the show checklist (it may load after this)
  };
  const paintStream = () => {
    const si = streamInfo, box = $('#streamBox'); if (!box) return;
    if (si.type === 'mux') {
      if (si.error) { box.innerHTML = `<p class="err">${esc(si.error)}</p><a class="btn sm" href="#setup">Open Setup</a>`; return }
      box.innerHTML = `<p class="small steel" style="margin-top:0">In <b>OBS</b>: Settings → Stream → Service: Custom. On a phone, use <b>Larix Broadcaster</b> (free) with the full URL.</p>
        <label class="field"><span>Server</span><div class="copybox"><code>${esc(si.server)}</code><button type="button" class="btn sm" data-copy="${esc(si.server)}">Copy</button></div></label>
        <label class="field"><span>Stream key (keep it secret)</span><div class="copybox"><code id="sk">••••••••••••••••</code><button type="button" class="btn sm" id="revealKey">Show</button><button type="button" class="btn sm" data-copy="${esc(si.streamKey)}" data-msg="Stream key copied">Copy</button></div></label>
        <label class="field"><span>Phone apps (one URL)</span><div class="copybox"><code>${esc(si.server)}/••••</code><button type="button" class="btn sm" data-copy="${esc(si.server + '/' + si.streamKey)}" data-msg="Full stream URL copied">Copy</button></div></label>
        <p class="fine">Status from Mux: ${esc(si.status || 'unknown')}. ${si.signed ? 'Stream links are signed, so copied links expire.' : ''} Video shows as "Receiving video" above once you start streaming. Fans only see it after you press Go live.</p>`;
      $('#revealKey').addEventListener('click', () => { $('#sk').textContent = si.streamKey });
    } else if (si.type === 'link') box.innerHTML = `<p class="small">Playing this link for ticket holders:</p><div class="copybox"><code>${esc(si.url)}</code></div><p class="fine">Tip: on YouTube, set the stream to <b>Unlisted</b> so it's not public.</p>`;
    else box.innerHTML = '<p class="muted small">No stream picked yet.</p><button class="btn sm" data-go="#edit/' + data.show.id + '">Pick a stream</button>';
  };
  $('#cr').addEventListener('click', async e => {
    const tb = e.target.closest('#crtabs [data-crtab]'); // only the tab buttons: #app carries data-crtab too (for the CSS), so a bare [data-crtab] matched every tap
    if (tb) { setTab(tb.dataset.crtab, true); const bar = $('#crtabs'); const head = $('.top'), top = head ? head.offsetHeight : 0; if (bar && bar.getBoundingClientRect().top <= top + 1) scrollTo({ top: $('#crStats').getBoundingClientRect().bottom + scrollY - top }); return }
    const t = e.target.closest('button'); if (!t) return;
    const s = data && data.show;
    try {
      if (t.dataset.copy) return copy(t.dataset.copy, t.dataset.msg || 'Copied');
      if (t.dataset.status) {
        const st = t.dataset.status;
        if (st === 'live' && !confirm('Go live now? Ticket holders will see the stream right away.')) return;
        if (st === 'ended' && !confirm('End the show for everyone?')) return;
        busy(t, true); await A('status', { id, status: st }); toast(st === 'live' ? "You're LIVE " : st === 'ended' ? 'Show ended' : 'Back to scheduled'); return load();
      }
      if (t.id === 'loadStream') { busy(t, true); streamInfo = await A('stream', { id }); return paintStream() }
      if (t.id === 'prevBtn') {
        const mini = $('#mini'); mini.classList.remove('hidden');
        if (teardownPreview) { teardownPreview(); teardownPreview = null }
        const src = await A('preview', { id });
        if (src.kind === 'none') { mini.innerHTML = `<div class="blocker"><p>${esc(src.reason)}</p></div>`; return }
        teardownPreview = await mountPlayer(mini, src, { title: 'Preview' });
        return;
      }
      if (t.dataset.shout !== undefined) return shoutModal({ uk: t.dataset.shout, name: t.dataset.name, city: t.dataset.city });
      if (t.id === 'allShout') return shoutModal({ all: true });
      if (t.dataset.wave) { busy(t, true); await A('wave', { id, wave: t.dataset.wave, approve: !!t.dataset.ok }); toast(t.dataset.ok ? 'On the big screen ' : 'Skipped'); return load() }
      if (t.dataset.slow !== undefined) { await A('slow', { id, seconds: +t.dataset.slow }); return load() }
      if (t.dataset.del) { await A('chatdel', { id, msg: +t.dataset.del }); toast('Message deleted'); return load() }
      if (t.dataset.ban) { if (!confirm('Mute this person in chat for this show?')) return; await A('chatban', { id, uk: t.dataset.ban }); toast('Muted'); return load() }
      if (t.id === 'roomBtn') { const open = !(s.vipRoom && s.vipRoom.open); busy(t, true); await A('room', { id, url: $('#roomUrl').value, open }); toast(open ? 'VIP room is open ' : 'VIP room closed'); return load() }
      if (t.dataset.rmcode) { if (!confirm('Delete this code? People who already used it keep their access.')) return; await A('code', { id, remove: t.dataset.rmcode }); return load() }
      if (t.id === 'syncSales') { busy(t, true); const r = await A('syncsales', { id }); toast(`Checked Stripe: ${r.checked} sales for this show`); await load(); return busy(t, false) }
      if (t.id === 'revokeBtn') { const em = prompt('Email on the ticket to cancel (refund it in Stripe too):'); if (!em) return; await A('revoke', { id, email: em }); toast('Ticket cancelled'); return load() }
    } catch (err) { toast(err.message, true); busy(t, false) }
  });
  $('#cr').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, b = f.querySelector('button');
    try {
      if (f.id === 'hostChat') { const msg = $('#hostMsg').value.trim(); if (!msg) return; busy(b, true); await A('chatpost', { id, text: msg }); $('#hostMsg').value = ''; busy(b, false); return load() }
      if (f.id === 'codeForm') { busy(b, true); const r = await A('code', { id, tier: f.tier.value, max: f.max.value, label: f.label.value, code: f.code.value }); copy(location.origin + r.link, `Code ${r.code.code} made. Link copied.`); f.reset(); busy(b, false); return load() }
    } catch (err) { toast(err.message, true); busy(b, false) }
  });
  function shoutModal(p) {
    const s = data.show;
    const def = p.all ? `Thank you to everyone watching from home!` : `${p.name}${p.city ? ' in ' + p.city : ''}, we see you!`;
    modal(`<h3>${ic('megaphone')}Shoutout${p.all ? ' to everyone' : ' to ' + esc(p.name)}</h3><p class="steel">${p.all ? 'Pops up on every phone in the virtual crowd.' : 'Pops up full-screen on their phone.'}</p>
      <form id="sf"><label class="field"><span>Message</span><textarea name="msg" maxlength="160" required>${esc(def)}</textarea></label>
      <label class="field"><span>From</span><input type="text" name="from" maxlength="60" value="${esc(s.artist || 'Manifest Texas')}"></label>
      <label class="check"><input type="checkbox" name="screen" checked> <span>Also show it on the venue screen</span></label>
      ${p.all ? '' : '<label class="check"><input type="checkbox" name="chat" checked> <span>Also post it in chat</span></label>'}
      <button class="btn vip block">Send shoutout</button><p class="err"></p></form>`, {
      onOpen: (m, close) => m.querySelector('#sf').addEventListener('submit', async e => {
        e.preventDefault(); const f = e.target, b = f.querySelector('button'); busy(b, true);
        try {
          if (p.all) { const r = await A('announce', { id, message: f.msg.value, screen: f.screen.checked }); toast(`Sent to ${r.sent} ${r.sent === 1 ? 'person' : 'people'}`) }
          else { await A('shoutout', { id, uk: p.uk, name: p.name, city: p.city, message: f.msg.value, from: f.from.value, screen: f.screen.checked, chat: f.chat.checked }); toast(`Shoutout sent to ${p.name}`) }
          close(); load();
        } catch (err) { f.querySelector('.err').textContent = err.message; busy(b, false) }
      })
    });
  }
  await load();
  // every 5 s on a good signal (every 15 s on a weak one), never two at once
  timer = every(5000, load);   // forms and the preview are never redrawn, so this keeps going while you type
}

/* ---------- email & fans ---------- */
const TEMPLATES = {
  live: s => ({ subject: `LIVE NOW: ${billing(s)[0]}`, preview: 'Tap in from your phone. The virtual crowd is filling up.', headline: `${billing(s)[0]} is live`, body: `We're live right now${s.venue ? ' from ' + s.venue : ''}. Grab a virtual ticket and join the virtual crowd. Chat with everyone, send a wave to the venue screen, and you might get a shoutout from the stage.\n\nSee you inside.`, button: 'Watch live', link: `${location.origin}/watch/${s.slug}` }),
  onsale: s => ({ subject: `${billing(s)[0]}: virtual tickets are on sale`, preview: `${when(s.startsAt)} · watch from anywhere`, headline: `${billing(s)[0]} · live from your phone`, body: `Can't make it out? Watch ${billing(s)[0]} live${s.venue ? ' from ' + s.venue : ''} on ${when(s.startsAt)}.\n\nVirtual tickets ${s.ga.price ? 'are ' + money(s.ga.price) : 'are free'}${s.vip && s.vip.enabled ? `, and VIP (${money(s.vip.price)}) gets you a virtual meet & greet with the artist` : ''}.`, button: 'Get your ticket', link: `${location.origin}/watch/${s.slug}` }),
  replay: s => ({ subject: `Replay is up: ${billing(s)[0]}`, preview: 'Missed it? Watch it back.', headline: 'The replay is up', body: `Missed ${billing(s)[0]}? Ticket holders can watch the replay now.`, button: 'Watch the replay', link: `${location.origin}/watch/${s.slug}` }),
  custom: () => ({ subject: '', preview: '', headline: '', body: '', button: 'See shows', link: location.origin })
};
async function emailView(arg) {
  app.innerHTML = `${nav('email')}<h1>Email &amp; fans</h1><div id="ev" style="margin-top:14px"><div class="empty">Loading your list…</div></div>`;
  let fans, shows = [];
  try { [fans, shows] = await Promise.all([A('fans'), A('shows').then(r => r.shows)]) }
  catch (e) { $('#ev').innerHTML = `<div class="empty">${esc(e.message)}<br><br><a href="#setup">Open Setup</a></div>`; return }
  const mcx = fans.mailchimp;
  const pre = /^(live|onsale|replay)-(.+)$/.exec(arg || '');
  const draft = store.get('mtl:draft') || {};
  $('#ev').innerHTML = `
  <div class="kpis">
    <div class="kpi"><b>${mcx ? mcx.members : '–'}</b><span>In Mailchimp${mcx ? ' · ' + esc(mcx.audience) : ''}</span></div>
    <div class="kpi"><b>${fans.total}</b><span>Collected on this site</span></div>
    <div class="kpi"><b>${fans.unsynced}</b><span>Not in Mailchimp yet</span></div>
  </div>
  ${fans.mailchimpError ? `<p class="err">Mailchimp: ${esc(fans.mailchimpError)}</p>` : !mcx ? '<p class="err">Mailchimp is not connected. <a href="#setup">Setup</a></p>' : ''}
  <div class="panelgrid">
    <form class="card" id="bf">
      <h2>Send a blast</h2>
      <div class="grid2"><label class="field"><span>Start from</span><select name="tpl"><option value="custom">Blank</option><option value="live">We're live</option><option value="onsale">Tickets on sale</option><option value="replay">Replay is up</option></select></label>
      <label class="field"><span>Show</span><select name="show">${shows.map(s => `<option value="${s.id}">${esc(billing(s)[0])} · ${esc(s.when)}</option>`).join('') || '<option value="">No shows yet</option>'}</select></label></div>
      <label class="field"><span>Send to</span><select name="audience"><option value="all">Everyone on the list${mcx ? ` (${mcx.members})` : ''}</option>${(fans.tags || []).map(t => `<option value="tag:${esc(t.name)}">Tag: ${esc(t.name)} (${t.count})</option>`).join('')}</select></label>
      <label class="field"><span>Subject</span><input type="text" name="subject" maxlength="150" required></label>
      <label class="field"><span>Preview text</span><input type="text" name="preview" maxlength="150"></label>
      <label class="field"><span>Headline</span><input type="text" name="headline" maxlength="120"></label>
      <label class="field"><span>Message</span><textarea name="body" maxlength="5000" style="min-height:140px"></textarea></label>
      <div class="grid2"><label class="field"><span>Button text</span><input type="text" name="button" maxlength="40"></label><label class="field"><span>Button link</span><input type="url" name="link"></label></div>
      <label class="check"><input type="checkbox" name="useImage" checked> <span>Put the show flyer in the email</span></label>
      <details class="card" style="padding-inline:12px;margin-bottom:12px"><summary>From &amp; reply-to</summary>
        <div class="grid2"><label class="field"><span>From name</span><input type="text" name="fromName" placeholder="${esc((mcx && mcx.fromName) || 'Manifest Texas')}"></label><label class="field"><span>Reply-to</span><input type="email" name="replyTo" placeholder="${esc((mcx && mcx.fromEmail) || '')}"></label></div>
        <p class="fine">Blank uses your Mailchimp audience defaults.</p></details>
      <div class="grid2"><label class="field"><span>Send a test to</span><input type="email" name="testTo" value="${esc(store.get('mtl:testTo') || (mcx && mcx.fromEmail) || '')}"></label><div style="align-self:end;margin-bottom:12px"><button type="button" class="btn block" id="testBtn">Send test</button></div></div>
      <button class="btn primary block" id="sendBtn">Send blast</button>
      <p class="err" id="bErr"></p>
    </form>
    <div style="display:grid;gap:14px;align-content:start">
      <div class="card"><h2>Preview</h2><iframe class="preview-frame" id="pv" title="Email preview" sandbox=""></iframe></div>
      <div class="card"><h2>Recent blasts</h2>${fans.blasts.map(x => `<div class="crowdrow small"><div class="grow"><b>${esc(x.subject)}</b><div class="muted">${esc(x.audience)}${x.count ? ` · ${x.count} people` : ''}</div></div><span class="muted">${new Date(x.at).toLocaleDateString()}</span></div>`).join('') || '<p class="muted small">None yet.</p>'}</div>
    </div>
  </div>
  <div class="panelgrid" style="margin-top:14px">
    <div class="card"><h2>Bring in your manifesttexas.com list</h2><p class="small steel" style="margin-top:-4px">Pulls the RSVPs and sign-ups from manifesttexas.com/list into Mailchimp, tagged "manifesttexas.com". Safe to run again: nobody gets added twice, and people who unsubscribed stay unsubscribed.</p>
      <form id="imf" class="row"><input class="grow" type="password" name="passcode" placeholder="Your manifesttexas.com/list passcode" required><button class="btn sm primary">Import</button></form>
      <div class="sep"></div>
      <div class="row"><button class="btn sm" id="syncFans" ${fans.unsynced ? '' : 'disabled'}>Send ${fans.unsynced} to Mailchimp</button><button class="btn sm" id="csvBtn">Download all emails (CSV)</button></div></div>
    <div class="card"><h2>Newest sign-ups</h2><div class="scroll" style="max-height:260px">${fans.recent.map(f => `<div class="crowdrow small"><div class="grow"><b>${esc(f.email)}</b> ${f.name ? esc(f.name) : ''}<div class="muted">${esc((f.tags || []).join(', '))}</div></div>${f.mc ? '<span class="pill ok">Mailchimp</span>' : '<span class="pill warn">Local</span>'}</div>`).join('') || '<p class="muted small">Nobody yet.</p>'}</div></div>
    <div class="card"><h2>Sign-up form for any site</h2><p class="small steel" style="margin-top:-4px">Paste this into manifesttexas.com or any page. Sign-ups land here and in Mailchimp, tagged "manifesttexas.com".</p>
      <textarea readonly id="embedCode" style="font:12px ui-monospace,monospace;min-height:150px">${esc(embedSnippet())}</textarea><button class="btn sm" data-copy-embed style="margin-top:8px">Copy code</button></div>
  </div>`;
  const f = $('#bf');
  const showFor = () => shows.find(s => s.id === f.show.value);
  const fill = tpl => { const s = showFor(); const t = (s || tpl === 'custom') ? TEMPLATES[tpl](s || {}) : TEMPLATES.custom(); for (const k of ['subject', 'preview', 'headline', 'body', 'button', 'link']) f[k].value = t[k] || ''; refresh() };
  f.tpl.addEventListener('change', () => fill(f.tpl.value));
  f.show.addEventListener('change', () => { if (f.tpl.value !== 'custom') fill(f.tpl.value); else refresh() });
  if (pre) { f.tpl.value = pre[1]; if (shows.find(s => s.id === pre[2])) f.show.value = pre[2]; fill(pre[1]); if (pre[1] === 'live') { const s = showFor(); const tag = s && (fans.tags || []).find(t => t.name === 'follower'); if (tag) f.audience.value = 'tag:follower' } }
  else if (draft.subject) { for (const k of ['subject', 'preview', 'headline', 'body', 'button', 'link']) f[k].value = draft[k] || '' }
  const payload = () => { const s = showFor(); return { subject: f.subject.value, preview: f.preview.value, headline: f.headline.value, body: f.body.value, button: f.button.value, link: f.link.value, image: f.useImage.checked && s ? s.poster : '', audience: f.audience.value, fromName: f.fromName.value, replyTo: f.replyTo.value, testTo: f.testTo.value } };
  let pvT, campaign = null;
  async function refresh() {
    clearTimeout(pvT);
    pvT = setTimeout(async () => { try { const p = payload(); store.set('mtl:draft', p); const r = await A('preview_email', p); $('#pv').srcdoc = r.html.replace(/src="\//g, `src="${location.origin}/`) } catch { } }, 350);
  }
  f.addEventListener('input', () => { campaign = null; refresh() });
  refresh();
  $('#testBtn').addEventListener('click', async e => {
    const b = e.target; busy(b, true); $('#bErr').textContent = '';
    try { store.set('mtl:testTo', f.testTo.value); const r = await A('blast', { ...payload(), mode: 'test' }); campaign = r.campaign; toast(`Test sent to ${r.test.join(', ')}`) }
    catch (err) { $('#bErr').textContent = err.message }
    busy(b, false);
  });
  f.addEventListener('submit', async e => {
    e.preventDefault(); const b = $('#sendBtn');
    const label = f.audience.options[f.audience.selectedIndex].text;
    if (!confirm(`Send "${f.subject.value}" to ${label}?\n\nThis goes out right away and can't be undone.`)) return;
    busy(b, true, 'Sending…'); $('#bErr').textContent = '';
    try { const r = await A('blast', { ...payload(), mode: 'send', campaign }); store.del('mtl:draft'); toast(`Blast sent${r.count ? ' to ' + r.count + ' people' : ''}`); emailView() }
    catch (err) { $('#bErr').textContent = err.message; busy(b, false) }
  });
  $('#imf').addEventListener('submit', async e => {
    e.preventDefault(); const b = e.target.querySelector('button'); busy(b, true);
    try { const r = await A('importmain', { passcode: e.target.passcode.value }); toast(`Found ${r.found} emails${r.mailchimp ? `, ${r.mailchimp.added} new in Mailchimp` : ''}`); emailView() }
    catch (err) { toast(err.message, true); busy(b, false) }
  });
  $('#syncFans').addEventListener('click', async e => { const b = e.target; busy(b, true); try { const r = await A('fanssync'); toast(r.note || `Sent ${r.sent} to Mailchimp`); emailView() } catch (err) { toast(err.message, true); busy(b, false) } });
  $('#csvBtn').addEventListener('click', async () => {
    try { const { csv } = await A('fanscsv'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `manifest-texas-fans-${new Date().toISOString().slice(0, 10)}.csv`; a.click() }
    catch (err) { toast(err.message, true) }
  });
  $('[data-copy-embed]').addEventListener('click', () => copy($('#embedCode').value, 'Form code copied'));
}
function embedSnippet() {
  return `<form id="mtl-follow" style="display:flex;gap:8px;flex-wrap:wrap">
  <input name="email" type="email" placeholder="Your email" required style="padding:12px;border-radius:8px;border:1px solid #444;flex:1">
  <button style="padding:12px 18px;border-radius: 2px;border:0;background:#d9b978;color:#161005;font-weight:700">Get show alerts</button>
</form>
<script>
document.getElementById('mtl-follow').addEventListener('submit', function (e) {
  e.preventDefault(); var f = e.target;
  fetch('${location.origin}/api/public', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ a: 'follow', src: 'embed', email: f.email.value }) })
  .then(function (r) { return r.json() }).then(function (d) { f.innerHTML = d.ok ? "You're on the list!" : (d.error || 'Try again') });
});
<\/script>`;
}

/* ---------- setup ---------- */
async function setupView() {
  app.innerHTML = `${nav('setup')}<div class="pagehead"><h1>Setup</h1><p>Each piece turns on part of the site. What needs you comes first; the rest is working.</p></div><div class="card" id="sv"><div class="empty">Checking every connection…</div></div>`;
  let c;
  try { c = await A('check') } catch (e) { $('#sv').innerHTML = `<p class="err">${esc(e.message)}</p>`; return }
  const env = 'https://vercel.com/manifest-texas/manifest-texas-live/settings/environment-variables';
  const row = (ok, title, detail, fix) => `<div class="statusrow"><span class="dot ${ok === true ? 'ok' : ok === 'warn' ? 'warn' : 'bad'}"></span><div class="grow"><b>${title}</b><div class="small steel">${detail}</div>${!ok || ok === 'warn' ? `<div class="small" style="margin-top:6px">${fix}</div>` : ''}</div></div>`;
  $('#sv').innerHTML = [
    row(true, 'Control room password', 'Set.', ''),
    row(c.redis.ok, 'Live storage (Upstash Redis)', c.redis.ok ? 'Connected. Shows, chat, the virtual crowd and waves are on.' : esc(c.redis.error), `In Vercel open the <b>manifest-texas-live</b> project → <b>Storage</b> → <b>Create Database</b> → <b>Upstash for Redis</b> (free plan) → connect it to this project → then <b>Deployments → Redeploy</b>.`),
    row(c.stripe.ok ? (c.stripe.mode === 'live' ? true : 'warn') : false, 'Payments (Stripe)', c.stripe.ok ? `Connected in <b>${esc(c.stripe.mode)}</b> mode.${c.stripe.mode === 'test' ? ' Test mode: no real money moves.' : ''}` : esc(c.stripe.error), `Stripe Dashboard → <b>Developers → API keys</b> → copy the <b>Secret key</b>. In <a href="${env}" target="_blank">Vercel environment variables</a> add <code>STRIPE_SECRET_KEY</code>, then redeploy.`),
    row(c.mailchimp.ok, 'Email blasts (Mailchimp)', c.mailchimp.ok ? `Audience <b>${esc(c.mailchimp.audience)}</b> · ${c.mailchimp.members} people · sends from ${esc(c.mailchimp.fromName)} &lt;${esc(c.mailchimp.fromEmail)}&gt;` : esc(c.mailchimp.error), `Mailchimp → your profile → <b>Extras → API keys</b> → <b>Create a key</b>. Add it in <a href="${env}" target="_blank">Vercel environment variables</a> as <code>MAILCHIMP_API_KEY</code>, then redeploy. Until then, sign-ups are still saved here.`),
    row(c.mux.ok ? (c.mux.signed ? true : 'warn') : false, 'Go live from OBS or your phone (Mux)', c.mux.ok ? (c.mux.signed ? 'Connected, with signed stream links.' : 'Connected. Signed links switch on when you set up your first stream.') : esc(c.mux.error), `Sign up free at <a href="https://dashboard.mux.com/signup" target="_blank">mux.com</a> → <b>Settings → Access Tokens → Generate new token</b> (tick <b>Mux Video</b> and <b>System</b>, Read + Write). Add <code>MUX_TOKEN_ID</code> and <code>MUX_TOKEN_SECRET</code> in <a href="${env}" target="_blank">Vercel</a>, then redeploy. Without Mux you can still paste a YouTube, Twitch or Kick link.`),
    row(c.secret ? true : 'warn', 'Ticket signing key', c.secret ? 'Set.' : 'Using a backup key.', 'Add a long random <code>SESSION_SECRET</code> in Vercel.')
  ].join('') + `<div class="sep"></div><p class="small steel">Site: <b>${esc(c.site)}</b> · <a href="${env}" target="_blank">Open Vercel settings</a></p>`;
}

/* ================= Artist Studio (/studio) ================= */
const KINDS = ['Rapper', 'Singer', 'DJ / producer', 'Band', 'Comedian', 'Collective', 'Venue', 'Promoter', 'Podcast or talk show', 'Content creator', 'Other'];   // Collective: a crew or label, one channel with everyone's own page on it (roster.js)
const kindSelect = (v = '') => `<label class="field"><span>What kind of channel</span><select name="kind"><option value="">Pick one</option>${KINDS.map(k => `<option value="${k}" ${v === k ? 'selected' : ''}>${k === 'Collective' ? 'Collective or label' : k}</option>`).join('')}</select></label>`;
const money0 = c => money(c || 0);
function payoutBanner() {
  if (!DJ || !me || me.member || me.payouts.ready) return '';
  return `<div class="vipbanner" style="margin:0 0 14px">${ic('cash')}<div class="grow"><b>Set up payouts to sell tickets and get tips</b><div class="small steel">Free streams work now. Paid tickets and tips open once Stripe can pay you.</div></div><a class="btn vip sm" href="#me">Set up</a></div>`;
}

function djLoginView() {
  app.innerHTML = `<div class="door wide">${SEAL}
    <h1>Studio</h1><p>Your own channel: go live, sell tickets, take tips and build a following. Artists, DJs, crews, venues, promoters and creators. Managers and agents log in here too.</p>
    <div class="seg"><button data-m="login" class="on">Log in</button><button data-m="apply">Start a channel</button></div>
    <div id="dm"></div></div>`;
  const show = m => { $$('.seg button').forEach(b => b.classList.toggle('on', b.dataset.m === m)); m === 'apply' ? applyForm() : loginForm() };
  $$('.seg button').forEach(b => b.addEventListener('click', () => show(b.dataset.m)));
  show(new URLSearchParams(location.search).get('apply') ? 'apply' : 'login');
}
function loginForm() {
  $('#dm').innerHTML = `<form id="lf"><label class="field"><span>Email</span><input type="email" name="email" autocomplete="email" required></label>
    <label class="field"><span>Password</span><input type="password" name="pw" autocomplete="current-password" required></label>
    <button class="btn primary block">Log in</button><p class="err"></p><p class="fine">Forgot your password? Message Manifest Texas for a reset link. Manager or agent? Use the login you made from your team invite.</p></form>`;
  $('#lf').addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target, b = f.querySelector('button'); busy(b, true);
    try { const r = await api('/api/studio', { a: 'login', email: f.email.value, password: f.pw.value }); signIn(r.token) }
    catch (err) { f.querySelector('.err').textContent = err.message; busy(b, false) }
  });
}
async function applyForm() {
  let fee = 20, open = false;
  try { ({ fee, open } = await api('/api/studio?a=terms')) } catch { }
  $('#dm').innerHTML = `<form id="af">
    ${kindSelect()}
    <div class="grid2" style="align-items:start"><label class="field"><span>Channel name</span><input type="text" name="name" maxlength="40" required></label>
    <label class="field"><span>Handle</span><input type="text" name="handle" maxlength="24" placeholder="yourname" autocapitalize="none" required><small style="overflow-wrap:anywhere">Your page: ${esc(location.host)}/artist/<b id="hp">handle</b></small></label></div>
    <div class="grid2"><label class="field"><span>Email</span><input type="email" name="email" autocomplete="email" required></label>
    <label class="field"><span>Password</span><input type="password" name="password" autocomplete="new-password" minlength="8" required></label></div>
    <div class="grid2"><label class="field"><span>City</span><input type="text" name="city" maxlength="60" placeholder="Austin, TX"></label>
    <label class="field"><span>Instagram</span><input type="text" name="instagram" maxlength="40" placeholder="@you" autocapitalize="none"></label></div>
    <label class="field"><span>A song, set or video we can check out</span><input type="url" name="mix" placeholder="https://…"><small>${open ? 'Optional.' : 'Helps us say yes faster.'}</small></label>
    <details class="card" style="padding-inline:12px;margin-bottom:14px"><summary>Add music links and a bio now (or later)</summary>
    <label class="field"><span>Genres or topics</span><input type="text" name="genres" maxlength="80" placeholder="Hip-hop, R&amp;B, bass"></label>
    <label class="field"><span>Spotify</span><input type="text" name="spotify" maxlength="300" inputmode="url" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Paste your Spotify link"><small>In Spotify: your artist page → ••• → Share → Copy link.</small></label>
    <label class="field"><span>SoundCloud</span><input type="text" name="soundcloud" maxlength="300" inputmode="url" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="soundcloud.com/yourname"><small>Your link or just your SoundCloud name.</small></label>
    <label class="field"><span>About your channel</span><textarea name="bio" maxlength="800" placeholder="What you do, where you play, what fans can expect."></textarea></label></details>
    <input type="text" name="hp" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px">
    <label class="check"><input type="checkbox" name="agree" required> <span>I'm 18 or older, I agree to the <a href="/terms" target="_blank" rel="noopener">terms</a>, and I'll only stream music I have the rights to play. Manifest Texas keeps <b>${esc(fee)}%</b> of my ticket, replay and tip sales, and the rest is paid to my bank through Stripe. My share goes up as my channel grows. <a href="/earn" target="_blank" rel="noopener">How getting paid works</a></span></label>
    <button class="btn primary block">Start my channel</button><p class="err"></p></form>`;
  const f = $('#af');
  const slug = v => String(v || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);
  let touched = false;
  f.handle.addEventListener('input', () => { touched = true; $('#hp').textContent = slug(f.handle.value) || 'handle' });
  f.name.addEventListener('input', () => { if (!touched) { f.handle.value = slug(f.name.value); $('#hp').textContent = f.handle.value || 'handle' } });
  f.addEventListener('submit', async e => {
    e.preventDefault(); const b = f.querySelector('button'); busy(b, true);
    const body = { a: 'apply', agree: f.agree.checked };
    for (const k of ['name', 'handle', 'kind', 'email', 'password', 'city', 'genres', 'instagram', 'spotify', 'soundcloud', 'mix', 'bio', 'hp']) body[k] = f[k].value;
    try { const r = await api('/api/studio', body); signIn(r.token) }
    catch (err) { f.querySelector('.err').textContent = err.message; busy(b, false) }
  });
}
function signIn(tok, hash = '') { token = tok; store.set(TK, tok); history.replaceState(null, '', location.pathname + hash); route() }
function resetView(tok) {
  app.innerHTML = `<div class="door">${SEAL}<h1>New password</h1><p>Pick a new password for your artist account.</p>
    <form id="rf"><label class="field"><span>New password</span><input type="password" name="pw" autocomplete="new-password" minlength="8" required></label><button class="btn primary block">Save and log in</button><p class="err"></p></form></div>`;
  $('#rf').addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target, b = f.querySelector('button'); busy(b, true);
    try { const r = await api('/api/studio', { a: 'reset', token: tok, password: f.pw.value }); toast('Password saved'); signIn(r.token) }
    catch (err) { f.querySelector('.err').textContent = err.message; busy(b, false) }
  });
}

// Manifest Texas's cut on this channel (its level or its own deal), and the streaming fee fans pay on top (api/pay.js)
let cutP = null, ffP = null;
const myCut = () => cutP ||= api('/api/pay', { a: 'cut' }, { headers: { authorization: 'Bearer ' + token } }).then(r => r.cut).catch(() => (cutP = null));
const fanFee = () => ffP ||= api('/api/pay?a=plan').then(r => r.ff).catch(() => (ffP = null));
// under the ticket price on the show form: what the fan pays in all, and what a channel keeps
async function priceNote(f) {
  const ff = await fanFee(), el = $('#priceNote'); if (!el) return;
  const usd = c => '$' + (c / 100).toFixed(2), line = (c, what) => `${what}fans pay <b>${usd(c + (ff ? Math.round(c * ff.pct / 100) + ff.flat : 0))}</b>${DJ && !me.member ? `, you keep <b>${usd(c - Math.round(c * me.fee / 100))}</b>` : ''}`;
  const say = () => { const g = Math.round(+f.gaPrice.value * 100) || 0, v = f.vipOn.checked ? Math.round(+f.vipPrice.value * 100) || 0 : 0, L = [g > 0 ? line(g, f.nyp.checked ? 'At the minimum, ' : v ? 'Ticket: ' : '') : '', v > 0 ? line(v, 'VIP: ') : ''].filter(Boolean).join('. '); el.innerHTML = L ? L[0].toUpperCase() + L.slice(1) + `.${ff ? ' That includes the streaming fee, which pays for streaming the show and running the site.' : ''}` : 'Free with an email. Tips stay on.' };
  f.addEventListener('input', say); say();
}
async function djRoute(view, id) {
  try { const [m, cut] = await Promise.all([A('me'), myCut()]); me = m; if (cut != null) me.fee = cut } catch (e) { if (e.status !== 401) app.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return }
  const back = new URLSearchParams(location.search).get('connect');
  if (back) {
    history.replaceState(null, '', location.pathname + (me.member ? '#team' : location.hash));
    if (me.member) view = 'team';
    else if (back === 'done') toast(me.payouts.ready ? 'Payouts are on. You can sell tickets and get tips.' : 'Saved. Stripe may still need a little more info.');
  }
  document.body.toggleAttribute('data-look', !!(me.member && !me.member.run));
  if (crewOn() && canRun()) { if (view === 'artists') return crewView(nav('artists')); import('./stagehost.js').catch(() => { }) }
  if (me.member) {
    // A manager or agent: the artist's streams, their own team page, and stream setup if they run the shows.
    if (view === 'show' && id) return controlView(id);
    if (view === 'edit' && canRun()) return editView(id);
    if (view === 'setup' && canRun()) return djSetupView();
    if (view === 'team' || view === 'me') return memberTeam({ app, token, nav: nav('team'), setToken });
    return view === 'cal' ? opening(view) : showsView();
  }
  if (me.dj.status !== 'approved') return view === 'me' ? meView() : pendingView();
  if (!view || view === 'channel') return channelTab();
  if (view === 'team') return artistTeam({ app, token, nav: nav('team'), fee: me.fee });
  if (view === 'show' && id) return controlView(id);
  if (view === 'edit') return editView(id);
  if (view === 'me') return meView();
  if (view === 'setup') return djSetupView();
  return view === 'cal' ? opening(view) : showsView();
}
// the owner's front page: followers, invites, what's left to set up and everything the channel can run (channel.js)
async function channelTab() {
  app.innerHTML = `${nav('channel')}<div class="empty ld" style="min-height:260px"></div>`;
  try { const m = await import('./channel.js'); await m.channelView({ app, token, nav: nav('channel'), me, practice, quick: goQuick }) }
  catch (e) { console.error(e); if (/^(#channel)?$/.test(location.hash)) app.innerHTML = `${nav('channel')}<div class="empty">This page couldn't load. Check your connection, then open it again.</div>` }
}
function pendingView() {
  app.innerHTML = `<div class="card" style="max-width:560px;margin:24px auto;text-align:center">
    <div class="avatar" style="margin:0 auto 12px;${me.dj.avatar ? `background-image:url('${esc(me.dj.avatar)}')` : ''}">${me.dj.avatar ? '' : esc((me.dj.name || '?')[0])}</div>
    <h1>Thanks, ${esc(me.dj.name)}!</h1>
    <p class="steel">Your channel is made. Manifest Texas takes a look at each new one, usually within a day or two. Log back in here to check. After that you get your stream key, your page goes up and you can go live.</p>
    <span class="pill warn">Waiting for approval</span>
    <div class="sep"></div><a class="btn" href="#me">Add a photo and finish your page</a></div>`;
}

async function meView() {
  const d = me.dj, approved = d.status === 'approved', e = me.earnings;
  const p = me.payouts;
  const payCard = !approved ? '' : `<div class="card"><h2>Payouts</h2>
    ${!me.paymentsOn ? '<p class="err">Manifest Texas is still switching on payments. Check back soon.</p>'
      : p.ready ? `<p><span class="pill ok">Payouts are on</span></p><p class="small steel">Fans pay by card. ${esc(100 - me.fee)}% of every ticket and tip goes to your bank through Stripe; Manifest Texas keeps ${esc(me.fee)}%.</p><button class="btn" id="payDash">Open my payout dashboard</button>`
      : `<p class="small steel">Fans pay by card and <b>${esc(100 - me.fee)}%</b> of every ticket and tip goes straight to your bank. Stripe needs your name, birthday, the last 4 of your SSN and your bank. It takes about 5 minutes.</p>
         ${p.started ? `<p><span class="pill warn">Almost there</span> <span class="small steel">${p.due ? `Stripe needs ${p.due} more thing${p.due === 1 ? '' : 's'}.` : 'Stripe is checking your info.'}</span></p>` : ''}
         <button class="btn vip block" id="paySetup">${p.started ? 'Finish payout setup' : 'Set up payouts with Stripe'}</button>`}
    </div>`;
  const earnCard = !approved || !e ? '' : `<div class="card"><h2>Earnings</h2>
    <div class="kpis"><div class="kpi"><b>${money0(e.gross)}</b><span>Fans paid</span></div><div class="kpi"><b>${money0(e.share)}</b><span>Your share</span></div><div class="kpi"><b>${money0(e.fee)}</b><span>Manifest Texas</span></div></div>
    ${e.shows.length ? e.shows.map(x => `<div class="crowdrow small"><div class="grow"><b>${esc(x.title)}</b><div class="muted">${esc(when(x.startsAt))} · ${x.tickets} tickets · ${x.tips} tips</div></div><b>${money0(x.share)}</b></div>`).join('') : '<p class="muted small">No streams yet.</p>'}
    <p class="fine">Stripe pays your share out to your bank on its normal schedule. Open your payout dashboard to see deposits.</p></div>`;
  if (approved) import('./earn.js').then(m => { const b = $('[data-earn]'); if (b) return m.earnView(b, token, d) }).catch(x => console.error(x));
  app.innerHTML = `${approved ? nav('me') : ''}<h1>${approved ? 'Earn' : 'Your channel'}</h1>${approved ? '<div data-earn></div>' : ''}
  <div class="panelgrid" style="margin-top:14px">
    <div style="display:grid;gap:14px;align-content:start">${payCard}${earnCard}
      ${approved ? `<div class="card"><h2>Your channel</h2><div class="copybox"><code>${esc(location.origin)}/artist/${esc(d.handle)}</code><button class="btn sm" data-copychan>Copy</button></div><p class="fine">Share it in your bio. Fans can follow you there and see when you're live.</p></div>` : ''}
    </div>
    <form class="card" id="pf"><h2>Profile</h2>
      <div class="row" style="margin-bottom:12px"><div class="avatar" id="av" style="${d.avatar ? `background-image:url('${esc(d.avatar)}')` : ''}">${d.avatar ? '' : esc((d.name || '?')[0])}</div><label class="btn sm">Change photo<input type="file" accept="image/*" id="avFile" hidden></label></div>
      <label class="field"><span>Channel name</span><input type="text" name="name" maxlength="40" value="${esc(d.name)}" required></label>
      ${kindSelect(d.kind || '')}
      <div class="grid2"><label class="field"><span>City</span><input type="text" name="city" maxlength="60" value="${esc(d.city)}"></label><label class="field"><span>Genres</span><input type="text" name="genres" maxlength="80" value="${esc(d.genres)}"></label></div>
      <label class="field"><span>Instagram</span><input type="text" name="instagram" maxlength="40" autocapitalize="none" value="${esc((d.links || {}).instagram || '')}"></label>
      <label class="field"><span>Spotify</span><input type="text" name="spotify" maxlength="300" inputmode="url" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Paste your Spotify link" value="${esc((d.links || {}).spotify || '')}"><small>In Spotify: your artist page → ••• → Share → Copy link.</small></label>
      <label class="field"><span>SoundCloud</span><input type="text" name="soundcloud" maxlength="300" inputmode="url" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="soundcloud.com/yourname" value="${esc((d.links || {}).soundcloud || '')}"><small>Your link or just your SoundCloud name.</small></label>
      <p class="fine" style="margin:-4px 0 12px">Both play right on your channel page, so fans can listen between shows.</p>
      <label class="field"><span>Website or other link</span><input type="url" name="other" value="${esc((d.links || {}).other || '')}"></label><input type="hidden" name="listen" value="${esc((d.links || {}).listen || '')}">
      <label class="field"><span>A song, set or video</span><input type="url" name="mix" value="${esc(d.mix || '')}"></label>
      <label class="field"><span>About you</span><textarea name="bio" maxlength="800">${esc(d.bio)}</textarea></label>
      <details class="card" style="padding-inline:12px;margin-bottom:12px"><summary>Change password</summary>
        <label class="field"><span>Current password</span><input type="password" name="oldpw" autocomplete="current-password"></label><label class="field"><span>New password</span><input type="password" name="newpw" autocomplete="new-password" minlength="8"></label></details>
      <button class="btn primary block">Save profile</button><p class="err"></p></form>
  </div>`;
  let avatarData = '';
  $('#avFile').addEventListener('change', async ev => { try { avatarData = await shrinkImage(ev.target.files[0], 480, 0.8); $('#av').style.backgroundImage = `url('${avatarData}')`; $('#av').textContent = '' } catch (err) { toast(err.message, true) } });
  $('[data-copychan]') && $('[data-copychan]').addEventListener('click', () => copy(`${location.origin}/artist/${d.handle}`, 'Channel link copied'));
  $('#paySetup') && $('#paySetup').addEventListener('click', async ev => { busy(ev.target, true, 'Opening Stripe…'); try { location.href = (await A('payouts')).url } catch (err) { toast(err.message, true); busy(ev.target, false) } });
  $('#payDash') && $('#payDash').addEventListener('click', async ev => { busy(ev.target, true); try { location.href = (await A('payoutlogin')).url } catch (err) { toast(err.message, true); busy(ev.target, false) } });
  $('#pf').addEventListener('submit', async ev => {
    ev.preventDefault(); const f = ev.target, b = f.querySelector('button:last-of-type'); busy(b, true);
    const profile = {}; for (const k of ['name', 'kind', 'city', 'genres', 'instagram', 'spotify', 'soundcloud', 'other', 'listen', 'mix', 'bio']) profile[k] = f[k].value;
    try {
      const r = await A('profile', { profile, avatarData: avatarData || undefined, password: f.newpw.value || undefined, oldPassword: f.oldpw.value || undefined });
      if (r.token) { token = r.token; store.set(TK, r.token) }
      toast('Profile saved'); route();
    } catch (err) { f.querySelector('.err').textContent = err.message; busy(b, false) }
  });
}

function djSetupView() {
  const st = me.stream;
  const key = st ? `<label class="field"><span>Server</span><div class="copybox"><code>${esc(st.server)}</code><button type="button" class="btn sm" data-c="${esc(st.server)}">Copy</button></div></label>
      <label class="field"><span>Stream key (keep it secret)</span><div class="copybox"><code id="sk">••••••••••••</code><button type="button" class="btn sm" id="showKey">Show</button><button type="button" class="btn sm" data-c="${esc(st.key)}">Copy</button></div></label>
      <label class="field"><span>Phone apps (one URL)</span><div class="copybox"><code>${esc(st.server)}/••••</code><button type="button" class="btn sm" data-c="${esc(st.server + '/' + st.key)}">Copy</button></div></label>
      <p class="small steel">Your key stays the same for every stream, like a Twitch channel. Status right now: <b>${st.status === 'active' ? 'receiving video' : 'waiting for video'}</b>.</p>`
    : `<p class="err">${esc(me.streamError || 'Your stream key is not ready yet.')}</p>`;
  app.innerHTML = `${nav('setup')}<h1>Stream setup</h1>
  <div class="panelgrid" style="margin-top:14px">
    <div class="card"><h2>Your stream key</h2>${key}</div>
    <div class="card guide"><h2>Home or studio setup</h2>
      <p class="small steel" style="margin-top:-4px">You need: a laptop, your sound (a mic into an audio interface, your mixer or your controller), a webcam (or a phone), and internet with at least 6 Mbps upload. Plug into your router if you can.</p>
      <ol>
        <li>Install <b>OBS Studio</b> (free) from obsproject.com.</li>
        <li>OBS <b>Settings → Stream</b>: Service <b>Custom</b>. Paste the <b>Server</b> and <b>Stream key</b> from here.</li>
        <li><b>Settings → Output</b>: video bitrate <b>4500</b> for 1080p (3000 for 720p), audio bitrate <b>320</b>, keyframe interval <b>2</b>. <b>Settings → Video</b>: 1920×1080 (or 1280×720), <b>30</b> fps.</li>
        <li><b>Sources → +</b>: <b>Video Capture Device</b> for your webcam. Then <b>Audio Input Capture</b> and pick your audio interface, mixer or controller, so fans hear your mic and your beat or mix the way you do. Mute <b>Mic/Aux</b> (the laptop's own mic) so room noise stays out.</li>
        <li>Want tips and shoutouts to pop up on your stream? <b>Sources → + → Browser</b>, paste the <b>OBS overlay link</b> from your stream's control room, size 1920×1080.</li>
        <li>Hit <b>Start Streaming</b> in OBS. When your control room says <b>Receiving video</b>, press <b>Go live</b>.</li>
      </ol>
      <p class="small steel"><b>Phone instead of a laptop?</b> Use the free <b>Larix Broadcaster</b> app: new connection, paste the one-URL link above.</p>
      <p class="fine">Only stream music you have the rights to play. Before your first real show, run a <b>Practice session</b> (on My streams): a private stream where you can check everything on a second phone.</p>
    </div>
  </div>`;
  $$('[data-c]').forEach(b => b.addEventListener('click', () => copy(b.dataset.c, 'Copied')));
  $('#showKey') && $('#showKey').addEventListener('click', () => { $('#sk').textContent = st.key });
}

// what came in, what it cost and who keeps what (money.js)
async function moneyTab() {
  app.innerHTML = `${nav('money')}<h1>Money</h1><div data-mny style="margin-top:14px"><div class="empty ld" style="min-height:320px"></div></div>`;
  try { const m = await import('./money.js'), b = $('[data-mny]'); if (b) await m.moneyView(b, token) } catch (e) { console.error(e); if (location.hash === '#money') $('[data-mny]').innerHTML = `<div class="empty">This page couldn't load. Check your connection, then open it again.</div>` }
}

/* ================= artist approvals (admin) ================= */
async function djsView() {
  app.innerHTML = `${nav('djs')}<h1>Channels</h1><div id="dv" style="margin-top:14px"><div class="empty ld" style="min-height:220px"></div></div>`;
  let r;
  try { r = await A('djs') } catch (e) { $('#dv').innerHTML = `<div class="empty">${esc(e.message)}</div>`; return }
  const by = st => r.djs.filter(d => d.status === st);
  const pend = by('pending'), ok = by('approved'), off = r.djs.filter(d => d.status === 'rejected' || d.status === 'suspended');
  const head = d => `<div class="row" style="align-items:flex-start"><div class="avatar sm" style="${d.avatar ? `background-image:url('${esc(d.avatar)}')` : ''}">${d.avatar ? '' : esc((d.name || '?')[0])}</div><div class="grow"><b>${esc(d.name)}</b> <span class="muted">@${esc(d.handle)}</span><div class="small steel">${esc([d.kind, d.city, d.genres].filter(Boolean).join(' · '))}</div><div class="small muted">${esc(d.email)}</div></div></div>`;
  const links = d => [d.links.instagram ? `<a class="btn sm" href="https://instagram.com/${encodeURIComponent(d.links.instagram)}" target="_blank">Instagram</a>` : '', d.links.spotify ? `<a class="btn sm" href="${esc(d.links.spotify)}" target="_blank">Spotify</a>` : '', d.links.soundcloud ? `<a class="btn sm" href="${esc(d.links.soundcloud)}" target="_blank">SoundCloud</a>` : '', d.mix ? `<a class="btn sm" href="${esc(d.mix)}" target="_blank">${ic('play')}Listen</a>` : ''].join('');
  $('#dv').innerHTML = `
  <section ${pend.length ? '' : 'hidden'}><h2>Waiting for your yes ${pend.length ? `<span class="pill warn">${pend.length}</span>` : ''}</h2>
  <div class="list">${pend.map(d => `<div class="card">${head(d)}${d.bio ? `<p class="small" style="white-space:pre-line">${esc(d.bio)}</p>` : ''}<div class="links">${links(d)}</div><div class="row" style="margin-top:12px"><button class="btn sm primary" data-set="approved" data-dj="${d.id}">Approve</button><button class="btn sm ghost" data-set="rejected" data-dj="${d.id}">Decline</button></div></div>`).join('') || '<p class="muted small">Nobody waiting.</p>'}</div></section>
  <div data-board style="margin:${pend.length ? 20 : 0}px 0 16px"></div>
  <div class="panelgrid">
    <div class="card"><h2>Your cut</h2><p class="small steel" style="margin-top:-4px">You keep ${esc(r.fee)}% of what a new channel sells, less as it moves up, plus the streaming fee fans pay on top. The rest goes straight to the artist's bank (and their manager's or agent's cut to theirs) through Stripe.</p>
      <button type="button" class="btn sm primary" data-go="#money">Levels, cuts and fees</button></div>
    <div class="card"><h2>Bring people in</h2><p class="small steel" style="margin-top:-4px">Send this link to anyone who should have a channel: artists, crews, venues, promoters. Then add their manager or agent from <b>Team</b>.</p>
      <div class="copybox"><code>${esc(location.origin)}/studio?apply=1</code><button class="btn sm" data-c="${esc(location.origin)}/studio?apply=1">Copy</button></div>
      <p class="fine" style="margin-top:10px">Before artists can get paid, turn on Stripe Connect once: Stripe Dashboard → <b>Connect</b> → <b>Get started</b> → pick <b>Express</b> accounts.</p></div>
    <form class="card" id="pitchF"><h2>Sample show to pitch</h2><p class="small steel" style="margin-top:-4px">A demo show with made-up fans and the money split for the artist, their manager and their agent. Put the artist's name on it and send it.</p>
      <div class="row"><input type="text" name="artist" maxlength="40" placeholder="Artist name" style="flex:1;min-width:0"><button class="btn sm primary">Copy link</button><a class="btn sm" href="/sample" target="_blank" rel="noopener">Open</a></div></form>
  </div>
  <h2 style="margin-top:18px">Every channel</h2>
  <div class="list">${ok.map(d => `<div class="card">${head(d)}<div class="row small" style="margin-top:8px;gap:6px">${d.payouts === 'ready' ? '<span class="pill ok">Payouts on</span>' : d.payouts === 'started' ? '<span class="pill warn">Payouts in progress</span>' : '<span class="pill">No payouts yet</span>'}${d.earnings ? `<span class="pill count">${d.earnings.streams} streams</span><span class="pill count">Fans paid ${money0(d.earnings.gross)}</span><span class="pill count">Your cut ${money0(d.earnings.fee)}</span>` : ''}</div>
    <div class="row" style="margin-top:12px"><a class="btn sm" href="/artist/${esc(d.handle)}" target="_blank">Channel</a><button class="btn sm primary" data-go="#team/${d.id}">Team</button>${d.crew ? `<button class="btn sm" data-go="#artists/${d.id}">Their crew</button>` : ''}<button class="btn sm" data-reset="${d.id}">Password reset link</button><button class="btn sm ghost" data-set="suspended" data-dj="${d.id}">Pause</button></div></div>`).join('') || '<p class="muted small">None yet.</p>'}</div>
  ${off.length ? `<h2 style="margin-top:18px">Declined or paused</h2><div class="list">${off.map(d => `<div class="item"><div class="grow">${head(d)}</div><span class="pill">${d.status === 'suspended' ? 'Paused' : 'Declined'}</span><button class="btn sm" data-set="approved" data-dj="${d.id}">Approve</button></div>`).join('')}</div>` : ''}`;
  import('./board.js').then(m => { const b = $('[data-board]'); if (b) return m.boardView(b, token) }).catch(e => console.error(e));
  $$('[data-c]').forEach(b => b.addEventListener('click', () => copy(b.dataset.c, 'Link copied')));
  $('#pitchF').addEventListener('submit', e => { e.preventDefault(); const n = e.target.artist.value.trim(); copy(`${location.origin}/sample${n ? '?artist=' + encodeURIComponent(n) : ''}`, 'Sample show link copied') });
  $$('[data-set]').forEach(b => b.addEventListener('click', async () => {
    const st = b.dataset.set;
    if (st !== 'approved' && !confirm(st === 'suspended' ? 'Pause this channel? They and their team get signed out and their upcoming streams are hidden.' : 'Decline this channel?')) return;
    busy(b, true);
    try { await A('djset', { dj: b.dataset.dj, status: st }); toast(st === 'approved' ? 'Approved. They can log in and go live.' : st === 'suspended' ? 'Paused' : 'Declined'); djsView() } catch (err) { toast(err.message, true); busy(b, false) }
  }));
  $$('[data-reset]').forEach(b => b.addEventListener('click', async () => {
    try { const x = await A('djreset', { dj: b.dataset.reset }); copy(location.origin + x.link, `Reset link for ${x.name} copied. Text it to them; it works once, for 3 days.`) } catch (err) { toast(err.message, true) }
  }));
}

route();
