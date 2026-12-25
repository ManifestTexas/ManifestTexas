// Keep the show, on a show's page (/admin#show/ID, Post-show): switch it on or off, set the price, see who kept it and what it made, and download the
// full show yourself. A ticket gets the replay free for 48 hours. Server: api/public.js {a: 'keep', do: 'admin'}.
import { $, api, esc, money, toast, store, busy, every } from './common.js';
import { ic } from './icons.js';
import { plural } from './sheets.js';

const app = $('#app'), auth = () => ({ headers: { authorization: 'Bearer ' + store.get('mtl:admin') } }), KP = body => api('/api/public', { a: 'keep', do: 'admin', ...body }, auth());
const showIdNow = () => { const m = /^#show[/]([A-Za-z0-9_-]+)$/.exec(location.hash); return m ? m[1] : null };
const day = iso => new Date(iso).toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
let el = null, cur = null, data = null, saving = false, timer = null;

function render() {
  if (!el) return;
  if (!data) { el.innerHTML = `<h2>Keep the show</h2><div class='empty ld'></div>`; return }
  const d = data, warn = !d.payments ? 'Card payments are off, so it isn’t on sale.' : !d.recorded ? 'Only shows streamed from a phone or OBS have a recording to keep.' : !d.replay ? 'Turn on Replay under Edit, and this goes on sale.' : '';
  const win = d.status === 'ended' ? (d.freeOpen ? `The free replay for ticket holders ends ${esc(day(d.freeUntil))}.` : 'The free replay is over, so this is how people watch it now.') : `A ticket gets the replay free for ${d.freeHours} hours after the show.`;
  el.innerHTML = `<h2>Keep the show</h2><p class='sub'>Fans pay once for the replay for good, every crowd cam and a download. ${win}</p>${warn ? `<p class='sub hot'>${esc(warn)}</p>` : ''}
    ${d.kept ? `<div class='kpis'><div class='kpi'><b>${d.kept}</b><span>Kept it</span></div><div class='kpi'><b>${esc(money(d.revenue))}</b><span>Made</span></div></div>` : ''}
    <form id='kpform' style='margin-top:12px'><label class='check'><input type='checkbox' name='on' ${d.on ? 'checked' : ''}> <span>Sell it for this show</span></label>
      <label class='field' style='margin-top:18px'><span>Price</span><span class='two'><span class='pre'><i>$</i><input type='number' name='price' min='1' max='500' step='1' inputmode='decimal' value='${d.price / 100}'></span><button class='btn'>Save</button></span><small>People without a ticket pay the ticket price plus this.</small></label></form>
    ${d.status === 'ended' && d.recorded ? `<button class='btn' type='button' data-kdl>${ic('down')}Download the full show</button>` : ''}
    ${d.sales.length ? `<details class='fold' style='margin-top:20px'><summary>Who kept it<small>${plural(d.sold, 'person', 'people')}</small></summary><div class='in'><div class='lns'>${d.sales.map(x => `<div class='ln'><div class='g'><b>${esc(x.name || x.email)}</b><small>${esc(x.email)}${x.ticket ? '' : ', with their ticket in it'}</small></div><span class='amt'>${esc(money(x.amount))}</span></div>`).join('')}</div></div></details>` : ''}`;
}
async function load() {
  const id = cur;
  try { const r = await KP({ id }); if (id !== cur) return; const changed = JSON.stringify(r) !== JSON.stringify(data); data = r; if (changed && !(el && el.contains(document.activeElement) && document.activeElement.name === 'price')) render() }
  catch (e) { if (id === cur && el && !data) el.innerHTML = `<h2>Keep the show</h2><p class='err'>${esc(e.message)}</p>` }
}
async function save(body, msg) { if (saving) return; saving = true; try { data = await KP({ id: cur, ...body }); render(); toast(msg) } catch (x) { toast(x.message, true); render() } saving = false }
function onSubmit(e) { if (!e.target.matches('#kpform')) return; e.preventDefault(); const v = +e.target.price.value; if (!(v >= 1)) return toast('Put in a price.', true); save({ price: v }, `Keep the show is ${money(Math.round(v * 100))}`) }
function onChange(e) { if (e.target.matches('#kpform [name=on]')) save({ on: e.target.checked }, e.target.checked ? 'Keep the show is on sale' : 'Keep the show is off for this show') }
async function onClick(e) {
  const b = e.target.closest('[data-kdl]'); if (!b) return; busy(b, true, 'Getting the file…');
  try { const r = await api('/api/public', { a: 'keep', do: 'download', slug: data.slug }, auth()); busy(b, false); if (r.url) location.href = r.url; else toast('The file is being made. A long show takes a few minutes. Try again soon.') } catch (x) { toast(x.message, true); busy(b, false) }
}
// under the show's page as admin.js redraws; css/35-studio.css puts it in its place
function sync() {
  const id = showIdNow(), cr = $('#cr', app); if (!id || !cr) { if (el && el.isConnected) el.remove(); clearInterval(timer); timer = null; return }
  if (!el) { el = document.createElement('section'); el.id = 'keepcard2'; el.className = 'card'; el.addEventListener('submit', onSubmit); el.addEventListener('change', onChange); el.addEventListener('click', onClick) }
  if (cur !== id) { cur = id; data = null; render(); load() }
  const after = $('#camcard', app) || $('#repcard', app) || cr; if (el.previousElementSibling !== after || el.parentNode !== after.parentNode) after.after(el);
  if (!timer) timer = every(30000, () => { if (el.isConnected && el.offsetParent) return load() });   // only while its tab is open
}
let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; sync() }) }).observe(app, { childList: true, subtree: true });
window.addEventListener('hashchange', () => queueMicrotask(sync));
window.addEventListener('mtl:crtab', () => { if (el && el.isConnected && el.offsetParent && cur) load() });   // fresh when you open its tab
sync();
