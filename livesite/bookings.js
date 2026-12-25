// The Bookings screen of the control room (/admin#bookings): every request sent from the form at /book, newest first. Open one to see what they
// asked for, email, text or call them, put it on the calendar, say where it stands, or delete it.
// It draws itself when #bookings is open, next to the menu admin.js draws, and tells the menu how many are new.
import { $, api, esc, toast, copy, store } from './common.js';
import { ic } from './icons.js';
import { ask } from './sheets.js';

const app = $('#app');
const B = (a, body = {}) => api('/api/booking', { a, ...body }, { headers: { authorization: 'Bearer ' + store.get('mtl:admin') } });
const NL = String.fromCharCode(10);
const NAMES = { now: 'Stream Now', club: 'Club Cam', main: 'Main Room', big: 'Big Room', share: 'Revenue share', self: 'You stream it' };
const ST = { new: 'New', talking: 'Talking', booked: 'Booked', passed: 'Passed' };
const HAS = { net: 'Wired internet', audio: 'Mixer or FOH feed', cam: 'Camera or video feed', iface: 'USB audio interface', pc: 'Stream computer', screen: 'Projector or TV' };
const ADD = { recap: 'Highlight clip', sponsor: 'Sponsor graphics', cam: 'Extra camera' };
const ROLE = { venue: 'Venue', promoter: 'Promoter', artist: 'Artist or manager', other: '' };
const money = n => '$' + Math.round(n || 0).toLocaleString('en-US');
const isBk = () => location.hash === '#bookings';

let list = null, filter = 'all', loading = null, view = null, failed = '', open = null;

/* ---------- the words ---------- */
const dayLabel = ymd => { const d = new Date(ymd + 'T12:00:00Z'); return isNaN(d) ? ymd : d.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric', ...(d.getUTCFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) }) };
const t12 = hm => { if (!/^[0-9]{2}:[0-9]{2}$/.test(hm || '')) return ''; const h = +hm.slice(0, 2), m = hm.slice(3); return (h % 12 || 12) + (m === '00' ? '' : ':' + m) + (h < 12 ? ' AM' : ' PM') };
const ago = ms => { const s = (Date.now() - ms) / 1000; return s < 90 ? 'just now' : s < 5400 ? Math.round(s / 60) + ' min ago' : s < 129600 ? Math.round(s / 3600) + ' h ago' : Math.round(s / 86400) + ' days ago' };
const estText = r => { const e = r.est; return !e ? '' : [e.total ? money(e.total) + (e.from ? ' or more' : '') : '', String(e.plus || '').replace(/^a /, '')].filter(Boolean).join(' plus ') };
function mailto(r) {
  const body = [`Hi ${String(r.name || '').split(' ')[0]},`, '', `Thanks for your request to stream ${r.venue} on ${dayLabel(r.date)} (${NAMES[r.pkg] || 'stream'}).`, '', '', 'Anthony Jones', 'Manifest Live', 'manifesttexaslive.com'].join(NL);
  return 'mailto:' + encodeURIComponent(r.email).replace('%40', '@') + '?subject=' + encodeURIComponent(`Your Manifest Live stream: ${r.venue}, ${dayLabel(r.date)}`) + '&body=' + encodeURIComponent(body);
}

/* ---------- data ---------- */
const fresh = () => (list || []).filter(x => x.status === 'new').length;
const tell = () => dispatchEvent(new CustomEvent('mtl:count', { detail: { k: 'bookings', n: fresh() } }));   // the count on the menu
function load() {
  return loading ||= B('list').then(r => { list = r.bookings || []; failed = ''; tell() }).catch(e => { failed = e.message }).finally(() => { loading = null; render() });
}

/* ---------- the screen ---------- */
function card(r) {
  const has = (r.has || []).map(k => HAS[k]).filter(Boolean), lacks = Object.keys(HAS).filter(k => k !== 'screen' && !(r.has || []).includes(k)).map(k => HAS[k]), tel = String(r.phone || '').replace(/[^0-9+]/g, ''), on = open === r.id;
  const row = (t, v) => v ? `<div><dt>${t}</dt><dd>${v}</dd></div>` : '', hours = [t12(r.start), t12(r.end)].filter(Boolean).join(' to ');
  return `<details class='fold bkc' data-id='${esc(r.id)}'${on ? ' open' : ''}><summary><span class='g'><span class='n'>${esc(r.venue)}</span><span class='s'>${esc([dayLabel(r.date), hours].filter(Boolean).join(', '))}</span><span class='s'>${esc([NAMES[r.pkg] || r.pkg, r.city].filter(Boolean).join(', '))}</span></span><small${r.status === 'new' ? " class='hot'" : ''}>${ST[r.status] || 'New'}</small></summary>
    <div class='in'><div class='acts2'><a class='btn' href='${esc(mailto(r))}'>${ic('mail')}Email</a>${tel ? `<a class='btn' href='sms:${esc(tel)}'>${ic('chat')}Text</a><a class='btn' href='tel:${esc(tel)}'>${ic('phone')}Call</a>` : ''}</div>
      <dl class='facts'>${row('From', esc([r.name, ROLE[r.role]].filter(Boolean).join(', ')))}${row('Reach them', esc([r.email, r.phone].filter(Boolean).join(', ')))}${row('Would cost', esc(estText(r)) + (r.est && r.est.lines && r.est.lines.length > 1 ? `<small>${esc(r.est.lines.map(l => `${l.label} ${money(l.amt)}`).join(', '))}</small>` : ''))}
        ${row('The night', esc([r.cap ? r.cap.toLocaleString('en-US') + ' people expected' : '', r.tix ? 'tickets ' + r.tix : '', r.nights > 1 ? r.nights + ' nights' : '', r.far ? 'more than 60 miles out' : ''].filter(Boolean).join(', ')))}${row('Acts', esc(r.acts || ''))}
        ${row('They have', has.length ? esc(has.join(', ')) : 'Nothing checked')}${(r.pkg === 'now' || r.pkg === 'self') && lacks.length ? row('Still need', esc(lacks.join(', '))) : ''}${row('Extras', esc((r.addons || []).map(k => ADD[k] || k).join(', ')))}${row('Notes', esc(r.notes || ''))}${row('Sent', esc(ago(r.at)))}</dl>
      <p class='lbl'>Where it stands</p><div class='chips'>${Object.entries(ST).map(([k, l]) => `<button type='button' data-st='${k}' class='${r.status === k ? 'on' : ''}' aria-pressed='${r.status === k}'>${l}</button>`).join('')}</div>
      <div class='acts2'><button class='btn sm' type='button' data-sched>${ic('calendar')}Put it on the calendar</button><button type='button' class='btn sm quiet' data-del>Delete this request</button></div></div></details>`;
}
function render() {
  if (!view) return;
  const top = `<div class='pagehead'><h1>Bookings</h1><button class='btn' type='button' data-copylink aria-label='Copy the booking link'>${ic('link')}Booking link</button></div>`;
  if (!list) { view.innerHTML = top + (failed ? `<div class='empty'>${esc(failed)}</div>` : `<div class='empty ld' style='min-height:260px'></div>`); return }
  const n = k => list.filter(x => x.status === k).length, shown = filter === 'all' ? list : list.filter(x => x.status === filter);
  view.innerHTML = `${top}${list.length > 3 ? `<div class='chips'>${[['all', 'All'], ...Object.entries(ST)].filter(([k]) => k === 'all' || n(k) || filter === k).map(([k, l]) => `<button type='button' data-f='${k}' class='${filter === k ? 'on' : ''}' aria-pressed='${filter === k}'>${l}${k !== 'all' ? ' ' + n(k) : ''}</button>`).join('')}</div>` : ''}
    ${shown.length ? shown.map(card).join('') : `<div class='empty'>${list.length ? 'Nothing here.' : 'Requests from venues and promoters will be here. Share your booking link to get the first one.'}</div>`}
    <p class='fine' style='margin-top:22px'>These come from <a href='/book' target='_blank' rel='noopener'>${esc(location.host)}/book</a>. New ones show on your phone’s calendar as holds.</p>`;
}
function mount(nav) {
  if (nav.nextElementSibling && nav.nextElementSibling.classList.contains('ld')) nav.nextElementSibling.remove();
  if (!view) { view = document.createElement('div'); view.id = 'bkview'; view.addEventListener('toggle', e => { const d = e.target.closest('.bkc'); if (d) { if (d.open) { open = d.dataset.id; for (const o of view.querySelectorAll('.bkc[open]')) if (o !== d) o.open = false } else if (open === d.dataset.id) open = null } }, true); render(); load() }
  if (view.previousElementSibling !== nav || view.parentNode !== app) nav.after(view);
}
app.addEventListener('click', async e => {
  if (!view || !view.contains(e.target)) return;
  const fb = e.target.closest('[data-f]'); if (fb) { filter = fb.dataset.f; return render() }
  if (e.target.closest('[data-copylink]')) return copy(location.origin + '/book', 'Booking link copied');
  const c = e.target.closest('.bkc'), r = c && (list || []).find(x => x.id === c.dataset.id); if (!r) return;
  const st = e.target.closest('[data-st]');
  try {
    if (st && st.dataset.st !== r.status) { const x = await B('status', { id: r.id, status: st.dataset.st }); Object.assign(r, x.booking || { status: st.dataset.st }); tell(); render(); return toast(`Marked ${ST[r.status].toLowerCase()}`) }
    if (e.target.closest('[data-sched]')) { try { sessionStorage.setItem('mtl:prefill', JSON.stringify({ v: r.date + 'T' + (r.start || '20:00'), venue: r.venue, city: r.city, t: Date.now() })) } catch { } location.hash = '#edit/new'; return }
    if (e.target.closest('[data-del]') && await ask({ title: `Delete the request from ${r.venue}?`, text: 'Their name, email and what they asked for go with it. You can’t undo this.', yes: 'Delete it', no: 'Keep it', kind: 'quiet' })) { await B('delete', { id: r.id }); list = list.filter(x => x.id !== r.id); tell(); render(); toast('Deleted') }
  } catch (x) { toast(x.message, true) }
});

/* ---------- keep it in place as admin.js redraws ---------- */
function sync() { const nav = $('.snav', app); if (isBk() && nav) mount(nav); else if (view && view.isConnected) view.remove() }
let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; sync() }) }).observe(app, { childList: true, subtree: true });
window.addEventListener('hashchange', () => { if (isBk() && view) load(); queueMicrotask(sync) });
document.addEventListener('visibilitychange', () => { if (!document.hidden && isBk() && view) load() });
sync();
