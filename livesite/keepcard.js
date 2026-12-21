// Keep the show, on each show's control room page (/admin#show/ID): switch it on or off, set the price, see who kept it
// and what it made, and download the full show yourself. Regular tickets get the replay free for 48 hours; VIP includes it.
// Sits under the creator cams card the way creators.js sits under the reports, so admin.js does not change.
import { $, api, esc, money, toast, store, busy, every } from './common.js';
import { ic } from './icons.js';

const app = $('#app');
const auth = () => ({ headers: { authorization: 'Bearer ' + store.get('mtl:admin') } });
const KP = (body) => api('/api/public', { a: 'keep', do: 'admin', ...body }, auth());
const showIdNow = () => { const m = /^#show[/]([A-Za-z0-9_-]+)$/.exec(location.hash); return m ? m[1] : null };
const day = iso => new Date(iso).toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' CT';
let el = null, cur = null, data = null, saving = false, timer = null;

function render() {
  if (!el) return;
  if (!data) { el.innerHTML = `<h2>Keep the show</h2><div class='empty ld'>Loading…</div>`; return }
  const d = data;
  const warn = !d.payments ? 'Card payments are off, so Keep the show is not on sale.'
    : !d.recorded ? 'Only shows streamed through Mux have a recording to keep.'
    : !d.replay ? 'Turn on Replay for this show (Edit show) and Keep the show goes on sale.' : '';
  const win = d.status === 'ended' ? (d.freeOpen ? `Free replay for regular tickets ends ${esc(day(d.freeUntil))}.` : 'The free replay has ended. Regular tickets need Keep the show now.')
    : `Regular tickets get the replay free for ${d.freeHours} hours after the show. VIP includes Keep the show.`;
  el.innerHTML = `<h2 style='margin:0'>Keep the show</h2>
    <p class='steel small' style='margin:6px 0 0'>Ticket holders pay once to keep the show: the replay in the app for good, every crowd cam angle, and the full show to download. Fans without a ticket can buy it to keep after the show.</p>
    ${warn ? `<p class='err' style='margin:10px 0 0'>${esc(warn)}</p>` : ''}
    <div class='kpnums'><div><b>${d.kept}</b><span>Kept</span></div><div><b>${esc(money(d.revenue))}</b><span>Keep sales</span></div><div><b>${esc(money(d.price))}</b><span>Price</span></div></div>
    <p class='fine' style='margin:0'>${win}</p>
    <form id='kpform' class='kpform'>
      <label class='check'><input type='checkbox' name='on' ${d.on ? 'checked' : ''}><span>Sell Keep the show for this show</span></label>
      <div class='kprow'><label class='field'><span>Price (USD)</span><input type='number' name='price' min='1' max='500' step='1' inputmode='decimal' value='${d.price / 100}'></label>
        <button class='btn primary' type='submit'>Save</button></div>
      <p class='fine' style='margin:0'>People without a ticket pay the ticket price plus this.</p>
    </form>
    ${d.status === 'ended' && d.recorded ? `<button class='btn block' type='button' data-kdl style='margin-top:12px'>${ic('down')}Download the full show</button>` : ''}
    ${d.sales.length ? `<details class='kpsales'><summary>Who kept it (${d.sold})</summary><div>${d.sales.map(x => `<div class='kps'><span>${esc(x.name || x.email)}<small>${esc(x.email)}${x.ticket ? '' : ' · ticket included'}</small></span><b>${esc(money(x.amount))}</b></div>`).join('')}</div></details>` : ''}`;
}
async function load() {
  const id = cur;
  try { const r = await KP({ id }); if (id !== cur) return; const changed = JSON.stringify(r) !== JSON.stringify(data); data = r; if (changed && !(el && el.contains(document.activeElement) && document.activeElement.name === 'price')) render() }
  catch (e) { if (id === cur && el && !data) el.innerHTML = `<h2>Keep the show</h2><p class='err'>${esc(e.message)}</p>` }
}
async function save(body, msg) {
  if (saving) return; saving = true;
  try { data = await KP({ id: cur, ...body }); render(); toast(msg) } catch (x) { toast(x.message, true); render() }
  saving = false;
}
function onSubmit(e) {
  if (!e.target.matches || !e.target.matches('#kpform')) return;
  e.preventDefault();
  const v = +e.target.price.value;
  if (!(v >= 1)) { toast('Enter a price.', true); return }
  save({ price: v }, 'Keep the show is ' + money(Math.round(v * 100)));
}
function onChange(e) {
  if (!e.target.matches('#kpform [name=on]')) return;
  save({ on: e.target.checked }, e.target.checked ? 'Keep the show is on sale' : 'Keep the show is off for this show');
}
async function onClick(e) {
  const b = e.target.closest('[data-kdl]'); if (!b) return;
  busy(b, true, 'Getting the file…');
  try {
    const r = await api('/api/public', { a: 'keep', do: 'download', slug: data.slug }, auth());
    busy(b, false);
    if (r.url) location.href = r.url; else toast('The file is being made. A long show takes a few minutes. Tap Download again soon.');
  } catch (x) { toast(x.message, true); busy(b, false) }
}

const css = document.createElement('style');
css.textContent = `
#keepcard2 { margin-top: 14px; border-color: rgba(217,185,120,.45); }
#keepcard2 .kpnums { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 14px 0 10px; }
#keepcard2 .kpnums div { padding: 10px 12px; border-radius: var(--r); background: var(--panel2); border: 1px solid var(--line); min-width: 0; }
#keepcard2 .kpnums b { display: block; font: 400 26px/1 var(--display); overflow-wrap: anywhere; }
#keepcard2 .kpnums span { display: block; margin-top: 4px; font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: var(--steel); }
#keepcard2 .kpform { margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--line); }
#keepcard2 .kprow { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 10px; align-items: end; margin-top: 8px; }
#keepcard2 .kprow .field { margin: 0; }
#keepcard2 .kprow .btn { min-height: 46px; }
#keepcard2 .kpsales { margin-top: 12px; }
#keepcard2 .kpsales summary { cursor: pointer; font-weight: 700; font-size: 14px; color: var(--steel); }
#keepcard2 .kps { display: flex; justify-content: space-between; gap: 10px; padding: 8px 0; border-bottom: 1px solid var(--line); font-size: 14px; }
#keepcard2 .kps span { min-width: 0; overflow-wrap: anywhere; }
#keepcard2 .kps small { display: block; color: var(--muted); font-size: 12px; }
`;
document.head.appendChild(css);

/* ---------- keep it under the creator cams card as admin.js redraws ---------- */
function sync() {
  const id = showIdNow(), cr = $('#cr', app);
  if (!id || !cr) { if (el && el.isConnected) el.remove(); clearInterval(timer); timer = null; return }
  if (!el) { el = document.createElement('section'); el.id = 'keepcard2'; el.className = 'card'; el.addEventListener('submit', onSubmit); el.addEventListener('change', onChange); el.addEventListener('click', onClick) }
  if (cur !== id) { cur = id; data = null; render(); load() }
  const after = $('#camcard', app) || $('#repcard', app) || cr;
  if (el.previousElementSibling !== after || el.parentNode !== after.parentNode) after.after(el);
  if (!timer) timer = every(30000, () => { if (el.isConnected && el.offsetParent) return load() });   // only while its tab is open
}
let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; sync() }) }).observe(app, { childList: true, subtree: true });
window.addEventListener('hashchange', () => queueMicrotask(sync));
window.addEventListener('mtl:crtab', () => { if (el && el.isConnected && el.offsetParent && cur) load() });   // fresh when you open its tab
sync();
