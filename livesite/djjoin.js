// DJ invites, on the DJ Studio (/studio?invite=KEY): shows who invited them, fills in the sign-up form, approves them
// as soon as they sign up or log in, then opens a new stream with the invite's date, title and venue filled in.
// Sits beside admin.js on /studio, so admin.js does not change.
import { $, api, esc, toast, store } from './common.js';
import { ic } from './icons.js';

const IK = 'mtl:djinv', FK = 'mtl:djinv:fill', TK = 'mtl:dj';
const app = $('#app');
const qs = new URLSearchParams(location.search);
if (qs.get('invite')) store.set(IK, qs.get('invite'));
let t = store.get(IK) || '';
let inv = null, bar = null, redeeming = false, filledForm = false, tabbed = false;

function banner(html, tone) {
  if (!bar) { bar = document.createElement('div'); bar.id = 'djinvbar'; app.before(bar) }
  bar.className = 'djinvbar' + (tone ? ' ' + tone : '');
  bar.innerHTML = html;
}
async function peek() {
  try { inv = await api('/api/creator?x=djinv', { a: 'peek', t }) }
  catch (e) { if (e.status === 404) { store.del(IK); t = ''; banner(`<b>This invite link no longer works.</b><span>Ask Manifest Texas to send you a new one.</span>`, 'bad') } return }
  if (inv.kit) return kitBanner();
  const show = [inv.title, inv.when, [inv.venue, inv.city].filter(Boolean).join(', ')].filter(Boolean).join(' · ');
  banner(`<span class='djk'>${ic('headphones')}You're invited</span><b>Stream on Manifest Texas Live${inv.title ? ': ' + esc(inv.title) : ''}</b>
    ${show ? `<span>${esc(show)}</span>` : ''}${inv.note ? `<span class='djn'>${esc(inv.note)}</span>` : ''}
    <span>${store.get(TK) ? 'Hang tight, setting you up…' : 'Sign up below and you are approved right away. Already have an artist account? Log in and the invite applies.'}</span>`);
  tick();
}
// a collective or label: the channel comes with its artists already on it (lib/djinvite.js), so this says what's inside
function kitBanner() {
  const P = inv.kit.artists || [], n = P.length;
  banner(`<span class='djk'>${ic('users')}Your channel is ready</span><b>Set up ${esc(inv.name)}</b>
    <span>${store.get(TK) ? 'Hang tight, setting you up…' : `Pick a password below and you're in: approved right away${n ? `, with ${n === 1 ? 'your artist' : `your ${n} artists`} already on the channel` : ''}.`}</span>
    ${n ? `<span class='djl'>${P.map(p => `<i>${esc(p)}</i>`).join('')}</span>` : ''}`);
  tick();
}
async function redeem() {
  if (redeeming || !t || !store.get(TK)) return;
  redeeming = true;
  try {
    const r = await api('/api/creator?x=djinv', { a: 'redeem', t }, { headers: { authorization: 'Bearer ' + store.get(TK) } });
    store.del(IK); t = '';
    store.set(FK, { ...r.fill, at: Date.now(), kit: r.kit });
    if (r.kit) {
      banner(`<span class='djk'>${ic('check')}You're approved</span><b>Your channel is live</b><span>Next: send each artist their private link.</span>`, 'ok');
      toast(`You're approved`); if (location.hash === '#artists') location.hash = '#shows';
      setTimeout(() => { location.hash = '#artists' }, 50); setTimeout(() => { if (bar) { bar.remove(); bar = null } }, 20000);
      return;
    }
    banner(`<span class='djk'>${ic('check')}You're approved</span><b>Your show is ready to set up</b><span>Check the details, pick your soundcheck time, and tap Save.</span>`, 'ok');
    toast(`You're approved`);
    if (location.hash === '#edit/new') location.hash = '#shows';
    setTimeout(() => { location.hash = '#edit/new' }, 50);
    setTimeout(() => { if (bar) { bar.remove(); bar = null } }, 20000);
  } catch (e) {
    if (e.status === 401) { redeeming = false; return }
    store.del(IK); t = '';
    banner(`<b>${esc(e.message)}</b>`, 'bad');
  }
}
// Fill the sign-up form with the name and email from the invite (only empty fields).
function fillApply() {
  const f = $('#af');
  if (!f || !inv || filledForm) return;
  filledForm = true;
  if (!f.name.value) { f.name.value = inv.name; f.name.dispatchEvent(new Event('input', { bubbles: true })) }
  if (!f.email.value) f.email.value = inv.email;
  if (inv.kit) {
    f.name.closest('.grid2').style.alignItems = 'start';
    const k = inv.kit, put = (n, v) => { if (v && f[n] && !f[n].value) { f[n].value = v; f[n].dispatchEvent(new Event('input', { bubbles: true })) } };
    if (k.handle && f.handle) { f.handle.value = k.handle; f.handle.dispatchEvent(new Event('input', { bubbles: true })) }
    put('kind', k.kind); put('city', k.city); put('genres', k.genres); put('instagram', k.instagram);
    const l = f.name.closest('.field').querySelector('span'); if (l) l.textContent = 'Channel name';
    const b = f.querySelector('button.primary'); if (b) b.textContent = 'Create our channel';
    const m = f.mix && f.mix.closest('.field'); if (m) m.hidden = true;   // they're already approved
  }
}
// Fill a new stream with the invite's details, once.
function fillEditor() {
  const fill = store.get(FK), f = $('#ef');
  if (!fill || !f || location.hash !== '#edit/new') return;
  store.del(FK);
  if (Date.now() - fill.at > (fill.kit ? 30 : 1) * 864e5) return;
  const set = (n, v) => { if (v && f[n] && !f[n].value) { f[n].value = v; f[n].dispatchEvent(new Event('input', { bubbles: true })); f[n].dispatchEvent(new Event('change', { bubbles: true })) } };
  set('title', fill.title); set('startsLocal', fill.startsLocal); set('venue', fill.venue); set('city', fill.city);
  toast('Your invite details are filled in. Check them and tap Save.');
}
function tick() {
  if (t && !store.get(TK) && inv && !tabbed) { const b = document.querySelector('.seg button[data-m=apply]'); if (b) { tabbed = true; if (!b.classList.contains('on')) b.click() } }
  fillApply();
  if (t && store.get(TK)) redeem();
  fillEditor();
}

const css = document.createElement('style');
css.textContent = `
.djinvbar { max-width: 560px; margin: 16px auto 0; padding: 14px 16px; border-radius: var(--r); border: 1px solid var(--vip); background: linear-gradient(160deg, rgba(217,185,120,.14), rgba(217,185,120,0) 60%), var(--panel); display: grid; gap: 4px; text-align: center; }
.djinvbar .djk { font: 600 12px/1.2 var(--body); letter-spacing: .16em; text-transform: uppercase; color: var(--vip); }
.djinvbar b { font: 400 22px/1.1 var(--display); text-transform: uppercase; letter-spacing: .02em; }
.djinvbar span { font-size: 14px; color: var(--steel); }
.djinvbar .djn { color: var(--chrome); font-style: italic; }
.djinvbar .djl { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; margin-top: 8px; } .djinvbar .djl i { font-style: normal; font-size: 13.5px; color: var(--gold2); border: 1px solid var(--gold3); border-radius: 2px; padding: 5px 10px; }
.djinvbar.ok { border-color: var(--ok); background: linear-gradient(160deg, rgba(126,240,168,.12), rgba(126,240,168,0) 60%), var(--panel); }
.djinvbar.ok .djk { color: var(--ok); }
.djinvbar.bad { border-color: var(--bad); background: var(--panel); }
@media (max-width: 600px) { .djinvbar { margin: 12px 12px 0; } }
`;
document.head.appendChild(css);

let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; tick() }) }).observe(app, { childList: true, subtree: true });
window.addEventListener('hashchange', () => setTimeout(tick, 0));
if (t) { peek(); setInterval(() => { if (t) tick() }, 1500) }
else if (store.get(FK)) tick();
