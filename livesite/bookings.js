// Bookings tab for the control room (/admin): every request sent from the form at /book, newest first.
// Status (new, talking, booked, passed), email or text the person back, schedule the stream, delete.
// Runs next to admin.js and calendar.js and watches the page the same way, so neither file changes.
import { $, $$, api, esc, toast, copy, store } from './common.js';

const app = $('#app');
const auth = () => ({ headers: { authorization: 'Bearer ' + store.get('mtl:admin') } });
const B = (a, body = {}) => api('/api/booking', { a, ...body }, auth());
const NL = String.fromCharCode(10);
const NAMES = { now: 'Stream Now', club: 'Club Cam', main: 'Main Room', big: 'Big Room', share: 'Revenue share', self: 'You stream it' };
const ST = { new: ['New', 'vip'], talking: ['Talking', 'warn'], booked: ['Booked', 'ok'], passed: ['Passed', ''] };
const HAS = { net: 'Wired internet', audio: 'Mixer or FOH feed', cam: 'Camera or video feed', iface: 'USB audio interface', pc: 'Stream computer', screen: 'Projector or TV' };
const ADD = { recap: 'Highlight clip', sponsor: 'Sponsor graphics', cam: 'Extra camera' };
const ROLE = { venue: 'Venue', promoter: 'Promoter', artist: 'Artist or manager', other: '' };
const money = n => '$' + Math.round(n || 0).toLocaleString('en-US');
const isBk = () => location.hash === '#bookings';

let list = null, filter = 'all', loading = null, view = null, delArm = null, failedAt = 0;

/* ---------- formatting ---------- */
function dayLabel(ymd) {
  const d = new Date(ymd + 'T12:00:00Z');
  return isNaN(d) ? ymd : d.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}
function t12(hm) {
  if (!/^[0-9]{2}:[0-9]{2}$/.test(hm || '')) return '';
  const h = +hm.slice(0, 2), m = hm.slice(3);
  return (h % 12 || 12) + (m === '00' ? '' : ':' + m) + (h < 12 ? ' AM' : ' PM');
}
const ago = ms => { const s = (Date.now() - ms) / 1000; return s < 90 ? 'just now' : s < 5400 ? Math.round(s / 60) + ' min ago' : s < 129600 ? Math.round(s / 3600) + ' h ago' : Math.round(s / 86400) + ' days ago' };
function estText(r) {
  const e = r.est; if (!e) return '';
  return (e.total ? money(e.total) + (e.from ? '+' : '') + ' + ' : '') + String(e.plus || '').replace(/^a /, '');
}
function mailto(r) {
  const first = String(r.name || '').split(' ')[0];
  const subj = `Your Manifest Texas Live stream · ${r.venue} · ${dayLabel(r.date)}`;
  const body = [`Hi ${first},`, '', `Thanks for your request to stream ${r.venue} on ${dayLabel(r.date)} (${NAMES[r.pkg] || 'stream'}).`, '', '', 'Anthony Jones', 'Manifest Texas Live', 'manifesttexaslive.com'].join(NL);
  return 'mailto:' + encodeURIComponent(r.email).replace('%40', '@') + '?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(body);
}
const digits = p => String(p || '').replace(/[^0-9+]/g, '');

/* ---------- data ---------- */
async function load(force) {
  if (!store.get('mtl:admin')) return null;
  if (loading && !force) return loading;
  loading = B('list').then(r => { list = r.bookings || []; failedAt = 0; badge(); return list }).catch(e => { failedAt = Date.now(); throw e }).finally(() => { setTimeout(() => { loading = null }, 0) });
  return loading;
}
const fresh = () => (list || []).filter(x => x.status === 'new').length;

/* ---------- the tab ---------- */
function badge() {
  const b = $('.navtabs [data-bk]', app); if (!b) return;
  const n = fresh();
  const want = 'Bookings' + (n ? ` <span class='bkn'>${n}</span>` : '');
  if (b.innerHTML !== want) b.innerHTML = want;
}
function addTab(nav) {
  if (!nav) return;
  let b = $('[data-bk]', nav);
  if (!b) {
    b = document.createElement('button'); b.dataset.go = '#bookings'; b.dataset.bk = '1'; b.textContent = 'Bookings';
    const after = $('[data-cal]', nav) || nav.firstElementChild;
    after ? after.after(b) : nav.appendChild(b);
    badge();
  }
  const on = isBk();
  if (on) { for (const x of nav.children) { const want = x === b; if (x.classList.contains('on') !== want) x.classList.toggle('on', want) } }
  else if (b.classList.contains('on')) b.classList.remove('on');
}

/* ---------- the list ---------- */
function card(r) {
  const [sl, sc] = ST[r.status] || ST.new;
  const when = [dayLabel(r.date), [t12(r.start), t12(r.end)].filter(Boolean).join(' – ')].filter(Boolean).join(' · ');
  const facts = [r.cap ? r.cap.toLocaleString('en-US') + ' expected' : '', r.tix ? 'Tickets ' + r.tix : '', r.nights > 1 ? r.nights + ' nights' : '', r.far ? 'More than 60 miles out' : ''].filter(Boolean);
  const has = (r.has || []).map(k => HAS[k]).filter(Boolean), lacks = Object.keys(HAS).filter(k => k !== 'screen' && !(r.has || []).includes(k)).map(k => HAS[k]);
  const venueGear = r.pkg === 'now' || r.pkg === 'self';
  const tel = digits(r.phone);
  return `<div class='bkc${r.status === 'new' ? ' isnew' : ''}' data-id='${esc(r.id)}'>
    <div class='bkh'><span class='pill ${sc}'>${sl}</span><span class='pill count'>${esc(NAMES[r.pkg] || r.pkg)}</span><span class='grow'></span><span class='muted small'>${esc(ago(r.at))}</span></div>
    <h3>${esc(r.venue)}${r.city ? `<small> · ${esc(r.city)}</small>` : ''}</h3>
    <div class='bkw'>${esc(when)}</div>
    <div class='bke'>${esc(estText(r))}</div>
    <div class='bkp'><b>${esc(r.name)}</b>${ROLE[r.role] ? ' · ' + esc(ROLE[r.role]) : ''}${facts.length ? `<span class='muted'> · ${esc(facts.join(' · '))}</span>` : ''}</div>
    <details><summary>Details</summary>
      <div class='bkd'>
        ${r.acts ? `<p><span>Acts</span>${esc(r.acts)}</p>` : ''}
        <p><span>Venue has</span>${has.length ? esc(has.join(', ')) : 'Nothing checked'}</p>
        ${venueGear && lacks.length ? `<p class='warnline'><span>Still needs</span>${esc(lacks.join(', '))}</p>` : ''}
        ${(r.addons || []).length ? `<p><span>Add-ons</span>${esc(r.addons.map(k => ADD[k] || k).join(', '))}</p>` : ''}
        ${r.est && r.est.lines && r.est.lines.length ? `<p><span>Estimate</span>${esc(r.est.lines.map(l => l.label + ' ' + money(l.amt)).join(' · '))}</p>` : ''}
        ${r.notes ? `<p><span>Notes</span>${esc(r.notes)}</p>` : ''}
        <p><span>Contact</span>${esc(r.email)}${r.phone ? ' · ' + esc(r.phone) : ''}</p>
        <p><span>Sent</span>${esc(new Date(r.at).toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))} CT</p>
      </div>
    </details>
    <div class='bka'>
      <a class='btn sm primary' href='${esc(mailto(r))}'>Email</a>
      ${tel ? `<a class='btn sm' href='sms:${esc(tel)}'>Text</a><a class='btn sm' href='tel:${esc(tel)}'>Call</a>` : ''}
      <button class='btn sm' type='button' data-sched>Schedule stream</button>
    </div>
    <div class='bks'>${Object.entries(ST).map(([k, [l]]) => `<button type='button' data-st='${k}' class='${r.status === k ? 'on' : ''}'>${l}</button>`).join('')}<span class='grow'></span><button type='button' class='del' data-del>Delete</button></div>
  </div>`;
}
function render() {
  if (!view) return;
  if (!list) { view.innerHTML = `<div class='empty'>Loading booking requests…</div>`; return }
  const counts = { all: list.length }; for (const k of Object.keys(ST)) counts[k] = list.filter(x => x.status === k).length;
  const shown = filter === 'all' ? list : list.filter(x => x.status === filter);
  const link = location.origin + '/book';
  view.innerHTML = `<div class='bkhead'><div><h2>Booking requests</h2><p class='steel small'>From the form at <a href='/book' target='_blank' rel='noopener'>${esc(link.replace(/^https?:[/][/]/, ''))}</a>. New requests also show on your phone calendar as holds.</p></div>
      <div class='row'><button class='btn sm' type='button' data-copylink>Copy booking link</button><a class='btn sm ghost' href='/book' target='_blank' rel='noopener'>Open the form</a></div></div>
    <div class='chips bkf'>${[['all', 'All'], ...Object.entries(ST).map(([k, [l]]) => [k, l])].map(([k, l]) => `<button type='button' data-f='${k}' class='${filter === k ? 'on' : ''}'>${l}${counts[k] ? ' ' + counts[k] : ''}</button>`).join('')}</div>
    ${shown.length ? `<div class='bklist'>${shown.map(card).join('')}</div>` : `<div class='empty'>${list.length ? 'Nothing here.' : 'No booking requests yet. Share your booking link with venues and promoters.'}</div>`}`;
}
function mount(nav) {
  if (!view) { view = document.createElement('div'); view.id = 'bkview'; render(); load(true).then(render).catch(e => { view.innerHTML = `<div class='empty'>${esc(e.message)}</div>` }) }
  if (view.previousElementSibling !== nav || view.parentNode !== app) nav.after(view);
}

/* ---------- clicks ---------- */
app.addEventListener('click', async e => {
  if (!view || !view.contains(e.target)) return;
  const fb = e.target.closest('[data-f]');
  if (fb) { filter = fb.dataset.f; render(); return }
  if (e.target.closest('[data-copylink]')) { copy(location.origin + '/book', 'Booking link copied'); return }
  const c = e.target.closest('.bkc'); if (!c) return;
  const r = (list || []).find(x => x.id === c.dataset.id); if (!r) return;
  const st = e.target.closest('[data-st]');
  if (st && st.dataset.st !== r.status) {
    try { const res = await B('status', { id: r.id, status: st.dataset.st }); Object.assign(r, res.booking || { status: st.dataset.st }); badge(); render(); toast('Marked ' + ST[r.status][0].toLowerCase()) }
    catch (x) { toast(x.message, true) }
    return;
  }
  if (e.target.closest('[data-sched]')) {
    try { sessionStorage.setItem('mtl:prefill', JSON.stringify({ v: r.date + 'T' + (r.start || '20:00'), t: Date.now() })) } catch { }
    location.hash = '#edit/new';
    return;
  }
  const del = e.target.closest('[data-del]');
  if (del) {
    if (delArm !== r.id) { delArm = r.id; del.textContent = 'Tap again to delete'; del.classList.add('armed'); setTimeout(() => { if (delArm === r.id) { delArm = null; if (del.isConnected) { del.textContent = 'Delete'; del.classList.remove('armed') } } }, 3500); return }
    delArm = null;
    try { await B('delete', { id: r.id }); list = list.filter(x => x.id !== r.id); badge(); render(); toast('Request deleted') }
    catch (x) { toast(x.message, true) }
  }
});

/* ---------- styles ---------- */
const css = document.createElement('style');
css.textContent = `
body.bkmode #app > :not(.navtabs):not(#bkview) { display: none !important; }
.navtabs .bkn { display: inline-grid; place-items: center; min-width: 20px; height: 20px; margin-left: 6px; padding: 0 6px; border-radius: 999px; background: var(--vip); color: var(--vip-ink); font-size: 12px; font-weight: 900; }
#bkview .bkhead { display: flex; gap: 12px; align-items: flex-end; justify-content: space-between; flex-wrap: wrap; margin: 6px 0 10px; }
#bkview .bkhead h2 { margin: 0 0 4px; }
#bkview .bkhead p { margin: 0; }
#bkview .bklist { display: grid; gap: 12px; }
.bkc { padding: 14px; border-radius: var(--r); background: var(--panel); border: 1px solid var(--line); }
.bkc.isnew { border-color: rgba(240,199,102,.6); box-shadow: 0 0 0 1px rgba(240,199,102,.25); }
.bkc .bkh { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.bkc .bkh .grow { flex: 1; }
.bkc h3 { font-size: 26px; margin: 10px 0 2px; }
.bkc h3 small { font: 700 15px/1 var(--body); color: var(--steel); text-transform: none; letter-spacing: 0; }
.bkc .bkw { font-weight: 800; }
.bkc .bke { color: var(--vip); font-weight: 700; font-size: 14px; margin-top: 2px; }
.bkc .bkp { font-size: 14px; color: var(--chrome); margin-top: 6px; }
.bkc details { margin-top: 8px; }
.bkc summary { cursor: pointer; color: var(--steel); font-size: 13px; font-weight: 700; }
.bkc .bkd { margin-top: 8px; display: grid; gap: 6px; font-size: 14px; color: var(--chrome); }
.bkc .bkd p { margin: 0; display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 10px; white-space: pre-wrap; word-break: break-word; }
.bkc .bkd span { color: var(--muted); font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; padding-top: 2px; }
.bkc .bkd .warnline { color: var(--warn); }
.bkc .bka { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
.bkc .bks { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--line); }
.bkc .bks .grow { flex: 1; }
.bkc .bks button { min-height: 34px; padding: 6px 12px; border-radius: 999px; border: 1px solid var(--line2); background: var(--panel2); color: var(--steel); font-weight: 800; font-size: 13px; }
.bkc .bks button.on { background: var(--chrome); color: #000; border-color: var(--chrome); }
.bkc .bks .del { background: none; border-color: transparent; color: var(--muted); }
.bkc .bks .del.armed { color: var(--bad); border-color: var(--bad); }
`;
document.head.appendChild(css);

/* ---------- keep it in place as admin.js re-renders ---------- */
function sync() {
  const nav = $('.navtabs', app);
  addTab(nav);
  const on = isBk() && !!nav;
  if (document.body.classList.contains('bkmode') !== on) document.body.classList.toggle('bkmode', on);
  if (on) mount(nav); else if (view && view.isConnected) view.remove();
  if (nav && list === null && !loading && Date.now() - failedAt > 60000 && store.get('mtl:admin')) load().catch(() => { });
}
let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; sync() }) }).observe(app, { childList: true, subtree: true });
window.addEventListener('hashchange', () => { if (isBk() && view) { render(); load(true).then(render).catch(() => { }) } queueMicrotask(sync) });
document.addEventListener('visibilitychange', () => { if (!document.hidden && store.get('mtl:admin')) load(true).then(() => { if (isBk()) render() }).catch(() => { }) });
sync();
