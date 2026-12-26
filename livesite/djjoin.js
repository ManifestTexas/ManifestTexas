// An invite, on the Studio (/studio?invite=KEY): says who it's for and what happens next, fills in the sign-up form, approves them as soon as they
// sign up or log in, then opens a new show with the invite's night, name and venue filled in. Sits beside admin.js on /studio, so admin.js
// doesn't know about it. Its look is in 35-studio.css (.djinvbar). Server: lib/djinvite.js.
import { $, api, esc, toast, store, when } from './common.js';

const IK = 'mtl:djinv', FK = 'mtl:djinv:fill', TK = 'mtl:dj';
const app = $('#app');
const qs = new URLSearchParams(location.search);
if (qs.get('invite')) store.set(IK, qs.get('invite'));
let t = store.get(IK) || '';
let inv = null, bar = null, redeeming = false, tabbed = false;

// The strip over the page: a word on what this is, the title, then what to know. extra is markup (the names on a collective's channel).
function banner(kick, title, lines = [], extra = '') {
  if (!bar) { bar = document.createElement('section'); bar.id = 'djinvbar'; bar.className = 'djinvbar'; app.before(bar) }
  bar.innerHTML = `<div>${kick ? `<p class="lbl">${esc(kick)}</p>` : ''}<h2>${esc(title)}</h2>${lines.filter(Boolean).map(x => `<p>${esc(x)}</p>`).join('')}${extra}</div>`;
}
const unbar = () => { if (bar) { bar.remove(); bar = null } };
async function peek() {
  try { inv = await api('/api/creator?x=djinv', { a: 'peek', t }) }
  catch (e) { if (e.status === 404) { store.del(IK); t = ''; banner('', 'This invite link no longer works', ['Ask Manifest to send you a new one.']) } return }
  if (inv.kit) kitBanner();
  else banner('You’re invited', inv.title ? `Play ${inv.title}` : 'Play a show on Manifest', [[inv.startsAt ? when(inv.startsAt, { both: true }) : String(inv.when || '').replace(':00', ''), [inv.venue, inv.city].filter(Boolean).join(' in ')].filter(Boolean).join(', '), inv.note,
    store.get(TK) ? 'One moment, setting you up.' : 'Start a channel here and you’re approved right away. Already have one? Log in and the invite still counts.']);
  tick();
}
// a collective or label: the channel comes with its artists already on it (lib/djinvite.js), so this says who's on it
function kitBanner() {
  const P = inv.kit.artists || [], n = P.length;
  banner('Your channel is ready', `Set up ${inv.name}`, [store.get(TK) ? 'One moment, setting you up.' : `Pick a password and you’re in: approved right away${n ? `, with ${n === 1 ? 'your artist' : `your ${n} artists`} already on the channel` : ''}.`],
    n ? `<p class="djnames">${P.map(p => `<b>${esc(p)}</b>`).join('')}</p>` : '');
}
async function redeem() {
  if (redeeming || !t || !store.get(TK)) return;
  redeeming = true;
  try {
    const r = await api('/api/creator?x=djinv', { a: 'redeem', t }, { headers: { authorization: 'Bearer ' + store.get(TK) } });
    store.del(IK); t = '';
    store.set(FK, { ...r.fill, at: Date.now(), kit: r.kit });
    if (r.kit) banner('You’re approved', 'Your channel is up', ['Next, send each artist their private link.']);
    else banner('You’re approved', 'Your show is ready to save', ['Check the details, pick a soundcheck time and tap Save show.']);
    toast('You’re approved');
    const to = r.kit ? '#artists' : '#edit/new';
    if (location.hash === to) location.hash = '#shows';   // so the page draws again
    setTimeout(() => { location.hash = to; setTimeout(() => addEventListener('hashchange', unbar, { once: true }), 400) }, 50);   // it stays while they're on that page
  } catch (e) {
    if (e.status === 401) { redeeming = false; return }
    store.del(IK); t = '';
    banner('', e.message);
  }
}
// Fill the sign-up form with the name and email from the invite (only empty boxes). The form is drawn again when they switch to Log in and back.
function fillApply() {
  const f = $('#af');
  if (!f || !inv || f.dataset.inv) return;
  f.dataset.inv = 1;
  const put = (n, v) => { if (v && f[n] && !f[n].value) { f[n].value = v; f[n].dispatchEvent(new Event('input', { bubbles: true })) } };
  put('name', inv.name); put('email', inv.email);
  if (inv.kit) {
    const k = inv.kit;
    if (k.handle && f.handle) { f.handle.value = k.handle; f.handle.dispatchEvent(new Event('input', { bubbles: true })) }
    put('kind', k.kind); put('city', k.city); put('genres', k.genres); put('instagram', k.instagram);
    const m = f.mix && f.mix.closest('.field'); if (m) m.hidden = true;   // they're already approved
  }
}
// Fill a new show with the invite's details, once.
function fillEditor() {
  const fill = store.get(FK), f = $('#ef');
  if (!fill || !f || location.hash !== '#edit/new') return;
  store.del(FK);
  if (Date.now() - fill.at > (fill.kit ? 30 : 1) * 864e5) return;
  const set = (n, v) => { if (v && f[n] && !f[n].value) { f[n].value = v; f[n].dispatchEvent(new Event('input', { bubbles: true })); f[n].dispatchEvent(new Event('change', { bubbles: true })) } };
  set('title', fill.title); set('startsLocal', fill.startsLocal); set('venue', fill.venue); set('city', fill.city);
  if (fill.title || fill.startsLocal) toast('Your invite’s details are filled in');
}
function tick() {
  if (t && !store.get(TK) && inv && !tabbed) { const b = document.querySelector('.seg button[data-m=apply]'); if (b) { tabbed = true; if (!b.classList.contains('on')) b.click() } }
  fillApply();
  if (t && store.get(TK)) redeem();
  fillEditor();
}

let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; tick() }) }).observe(app, { childList: true, subtree: true });
window.addEventListener('hashchange', () => setTimeout(tick, 0));
if (t) { peek(); setInterval(() => { if (t) tick() }, 1500) }
else if (store.get(FK)) tick();
