// Music links: Spotify and SoundCloud play right on an artist's channel page (/artist/handle), and Instagram sits beside them.
//   /admin#djs   a "Music links" box on each artist's card, so Manifest Texas can fill them in for an artist
//   /studio      a reminder on the artist's home page until they've added Spotify or SoundCloud, which opens the right boxes
// Artists still edit them themselves in Payouts & profile. Sits beside what admin.js draws, so admin.js does not change.
import { $, $$, api, esc, toast, store, busy } from './common.js';

const app = $('#app');
const STUDIO = location.pathname.startsWith('/studio');
const A = body => api('/api/admin', body, { headers: { authorization: 'Bearer ' + store.get(STUDIO ? 'mtl:dj' : 'mtl:admin') } });
const SET = body => api('/api/links', { a: 'set', ...body }, { headers: { authorization: 'Bearer ' + store.get('mtl:admin') } });
const HIDE_KEY = 'mtl:linksnudge', HIDE_DAYS = 7;

const css = document.createElement('style');
css.textContent = `
.mlinks { margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--line); }
.mlinks > summary { cursor: pointer; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; min-height: 40px; font-weight: 700; font-size: 14px; list-style: none; }
.mlinks > summary::-webkit-details-marker { display: none; }
.mlinks > summary::before { content: '▸'; color: var(--steel); }
.mlinks[open] > summary::before { content: '▾'; }
.mlinks > summary small { font-weight: 400; color: var(--steel); font-size: 12.5px; }
.mlinks form { display: grid; gap: 10px; margin-top: 8px; }
.mlinks .field { margin: 0; }
.mlinks .row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
.mlinks .row .fine { flex: 1 1 180px; margin: 0; }
.mlinks .btn { flex: none; min-height: 44px; }
#linksnudge { margin: 0 0 14px; border-color: rgba(240,199,102,.45); }
#linksnudge h2 { margin: 0; font-size: 22px; }
#linksnudge p { margin: 6px 0 12px; }
#linksnudge .row { display: flex; flex-wrap: wrap; gap: 8px; }
#linksnudge .btn { min-height: 44px; }
`;
document.head.appendChild(css);

/* ---------- Manifest Texas: the Artists tab ---------- */
let list = null, loading = null;
function loadList() {
  if (list) return Promise.resolve(list);
  if (!loading) loading = A({ a: 'djs' }).then(r => { list = {}; for (const d of r.djs) list[d.id] = d; return list }).catch(() => null).finally(() => { loading = null });
  return loading;
}
const have = L => [L.spotify && 'Spotify', L.soundcloud && 'SoundCloud', L.instagram && 'Instagram'].filter(Boolean);
function box(d) {
  const L = d.links || {}, on = have(L);
  return `<details class='mlinks' data-mlfor='${esc(d.id)}'><summary>Music links <small>${on.length ? esc(on.join(' · ')) : 'None yet: add Spotify and SoundCloud'}</small></summary>
    <form data-ml='${esc(d.id)}'>
      <label class='field'><span>Spotify</span><input type='text' name='spotify' maxlength='300' inputmode='url' autocapitalize='off' autocorrect='off' spellcheck='false' placeholder='Paste their Spotify link' value='${esc(L.spotify || '')}'></label>
      <label class='field'><span>SoundCloud</span><input type='text' name='soundcloud' maxlength='300' inputmode='url' autocapitalize='off' autocorrect='off' spellcheck='false' placeholder='soundcloud.com/name or just the name' value='${esc(L.soundcloud || '')}'></label>
      <label class='field'><span>Instagram</span><input type='text' name='instagram' maxlength='40' autocapitalize='off' autocorrect='off' spellcheck='false' placeholder='@handle' value='${esc(L.instagram || '')}'></label>
      <div class='row'><p class='fine'>Spotify and SoundCloud play right on their channel page. Leave a box empty to take it off.</p><button class='btn sm primary' type='submit'>Save links</button></div>
    </form></details>`;
}
// Each artist card in the Artists tab: approved ones have a password-reset button, waiting ones an Approve button.
function cardsNow() {
  const dv = $('#dv', app);
  if (!dv) return [];
  const out = [];
  for (const b of $$('[data-reset], .card [data-set="approved"][data-dj]', dv)) {
    const card = b.closest('.card'), id = b.dataset.reset || b.dataset.dj;
    if (card && id && !out.some(x => x.card === card)) out.push({ card, id });
  }
  return out;
}
async function adminSync() {
  const cards = cardsNow();
  if (!cards.length || cards.every(c => $('.mlinks', c.card))) return;
  const L = await loadList();
  if (!L) return;
  for (const { card, id } of cardsNow()) if (!$('.mlinks', card) && L[id]) card.insertAdjacentHTML('beforeend', box(L[id]));
}
async function onSave(e) {
  const f = e.target.closest('form[data-ml]');
  if (!f) return;
  e.preventDefault();
  const b = f.querySelector('button');
  busy(b, true, 'Saving…');
  try {
    const r = await SET({ dj: f.dataset.ml, spotify: f.spotify.value, soundcloud: f.soundcloud.value, instagram: f.instagram.value });
    if (list && list[r.dj]) list[r.dj].links = r.links;
    toast(`Saved. They're on ${r.name}'s channel now.`);
    list = null;
    window.dispatchEvent(new HashChangeEvent('hashchange'));   // admin.js redraws the Artists tab with the new buttons
  } catch (err) { toast(err.message, true); busy(b, false) }
}

/* ---------- the artist: a reminder on their Studio home ---------- */
let me = null, meAt = 0, focusNext = false;
async function loadMe() {
  if (me && Date.now() - meAt < 30000) return me;
  try { me = await A({ a: 'me' }); meAt = Date.now() } catch { me = null }
  return me;
}
function hidden() { try { return +localStorage.getItem(HIDE_KEY) > Date.now() } catch { return false } }
function hide() { try { localStorage.setItem(HIDE_KEY, String(Date.now() + HIDE_DAYS * 864e5)) } catch { } }
const onHome = () => /^#?(shows)?$/.test(location.hash) && !!$('.navtabs [data-go="#shows"].on', app) && !$('#cr', app);
async function studioSync() {
  // Arrived from the reminder: open the profile form at the music boxes.
  const pf = $('#pf', app);
  if (focusNext && pf && pf.spotify) {
    focusNext = false;
    pf.spotify.scrollIntoView({ block: 'center', behavior: 'smooth' });
    setTimeout(() => { try { pf.spotify.focus({ preventScroll: true }) } catch { } }, 350);
  }
  const old = $('#linksnudge', app);
  if (!onHome() || hidden()) { if (old) old.remove(); return }
  if (old) return;
  const m = await loadMe();
  if (!m || m.member || !m.dj || m.dj.status !== 'approved') return;
  const L = m.dj.links || {};
  if (L.spotify || L.soundcloud || !onHome() || $('#linksnudge', app)) return;
  const tabs = $('.navtabs', app);
  if (!tabs) return;
  tabs.insertAdjacentHTML('afterend', `<section class='card' id='linksnudge'><h2>Let fans hear you between shows</h2>
    <p class='steel small'>Add your Spotify and SoundCloud. They play right on your channel page, so new fans can listen before they buy a ticket.</p>
    <div class='row'><button class='btn primary' type='button' data-nudge='go'>Add my music</button><button class='btn ghost' type='button' data-nudge='later'>Later</button></div></section>`);
}
function onNudge(e) {
  const b = e.target.closest('[data-nudge]');
  if (!b) return;
  if (b.dataset.nudge === 'later') { hide(); const n = $('#linksnudge', app); if (n) n.remove(); return }
  focusNext = true; me = null;
  location.hash = '#me';
}

/* ---------- keep up as admin.js redraws ---------- */
let queued = false;
const sync = () => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; (STUDIO ? studioSync() : adminSync()).catch(() => {}) }) };
new MutationObserver(sync).observe(app, { childList: true, subtree: true });
window.addEventListener('hashchange', () => { if (STUDIO) me = null; sync() });
app.addEventListener('submit', e => { if (!STUDIO) onSave(e) });
app.addEventListener('click', e => { if (STUDIO) onNudge(e) });
sync();
