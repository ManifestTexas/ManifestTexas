// The control room: reported shows and channels, on the Shows page. What's on hold, who said what, and three choices. Strikes are listed under it.
// Server: api/flag.js. A module of its own, so admin.js does not change.
import { api, esc, store, toast, busy } from './common.js';
import { ic } from './icons.js';

const app = document.getElementById('app'), F = b => api('/api/flag', b, { headers: { authorization: 'Bearer ' + store.get('mtl:admin') } }), day = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago' });
let el = null, d = null, at = 0, busyNow = false;
const OUT = { fine: 'Nothing wrong', down: 'Taken down', strike: 'Got a strike' }, btn = (t, r, a, c = '') => `<button class="btn sm ${c}" data-fl="${a}" data-k="${esc(r.key)}">${t}</button>`;
const item = r => `<div class="li" style="display:block;margin-top:12px"><b>${esc(r.name)}</b>${r.k === 'show' && r.artist ? ` · ${esc(r.artist)}` : r.k === 'channel' ? ' · channel' : ''} ${r.held ? '<span class="pill warn">Sales on hold</span>' : ''}<small>${r.people} ${r.people === 1 ? 'person' : 'people'}${r.artist ? ` · ${r.strikes} of 3 strikes` : ''}</small>
  ${r.by.map(x => `<p class="small steel" style="margin:8px 0 0;overflow-wrap:anywhere"><b>${esc(x.why)}</b> · ${esc(day(x.at))}${x.t ? `<br>${esc(x.t)}` : ''}${x.email ? `<br>${esc(x.name || '')} <a href="mailto:${esc(x.email)}">${esc(x.email)}</a>` : ''}${x.good ? '<br>Signed copyright notice' : ''}</p>`).join('')}
  <div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap"><a class="btn sm" href="/${r.k === 'show' ? 'watch' : 'artist'}/${esc(r.slug)}" target="_blank">Look at it</a>${btn(r.held ? 'It’s fine, turn sales on' : 'It’s fine', r, 'fine')}${r.held ? '' : btn('Hold sales', r, 'hold')}${btn(r.k === 'show' ? r.artist ? 'Take it down + strike' : 'Take it down' : 'Give a strike', r, r.k === 'show' ? 'down' : 'strike', 'primary')}</div></div>`;
function draw() {
  if (!el || !d) return; el.innerHTML = `<h2 style="margin:0">Reported shows and channels</h2><p class="small steel" style="margin:6px 0 0">${d.open.length ? `${d.open.length} to look at, within 24 hours.` : 'Nothing to look at.'} Three people reporting the same one pauses its sales and tips by itself. Three strikes suspends a channel.</p>${d.open.map(item).join('')}
    ${d.strikes.length ? `<details><summary>${ic('ban')}Strikes · ${d.strikes.length}</summary>${d.strikes.map(s => `<div class="li"><div class="grow"><b>${esc(s.name)}</b> · ${s.list.length} of 3${s.status === 'suspended' ? ' · suspended' : ''}<small>${s.list.map(x => `${esc(x.why)} (${esc(x.what)}, ${esc(day(x.at))})`).join('<br>')}</small></div><button class="btn sm" data-un="${esc(s.id)}">Take one off</button></div>`).join('')}</details>` : ''}
    ${d.past.length ? `<details><summary>${ic('check')}Decided · ${d.past.length}</summary>${d.past.map(r => `<div class="li"><div class="grow"><b>${esc(r.name)}</b><small>${OUT[r.out] || ''} · ${esc(day(r.doneAt))}</small></div>${r.held ? btn('Turn sales on', r, 'fine') : ''}</div>`).join('')}</details>` : ''}`;
}
async function load() { if (busyNow || !store.get('mtl:admin')) return; busyNow = true; at = Date.now(); try { d = await F({ a: 'list' }); draw(); place() } catch (e) { console.error(e) } finally { busyNow = false } }
function place() {
  const L = ['', '#', '#shows'].includes(location.hash) && document.getElementById('list'); if (!L) { if (el && el.isConnected) el.remove(); return }
  if (!el) { el = document.createElement('section'); el.className = 'card'; el.id = 'flagcard'; el.style.marginBottom = '14px'; el.addEventListener('click', tap) }
  if (Date.now() - at > 60000) load(); if (!d || el.isConnected) return; d.open.length ? L.before(el) : L.parentElement.appendChild(el);
}
async function tap(e) {
  const b = e.target.closest('[data-fl],[data-un]'); if (!b) return; const a = b.dataset.fl, r = a && [...d.open, ...d.past].find(x => x.key === b.dataset.k);
  const ask = a === 'down' ? `Take down ${r.name}? The video stops, it leaves the site${r.artist ? `, and ${r.artist} gets a strike${r.strikes >= 2 ? '. That’s the third, so the channel is suspended' : ''}` : ''}.` : a === 'strike' ? `Give ${r.name} a strike?${r.strikes >= 2 ? ' That’s the third, so the channel is suspended.' : ''}` : ''; if (ask && !confirm(ask)) return;
  busy(b, true); try { d = await F(a ? { a: 'act', key: b.dataset.k, do: a } : { a: 'unstrike', dj: b.dataset.un }); toast(d.suspended ? 'Done. The channel is suspended.' : 'Done'); el.remove(); draw(); place() } catch (x) { toast(x.message, true); busy(b, false) }
}
if (app) new MutationObserver(place).observe(app, { childList: true, subtree: true }); window.addEventListener('hashchange', () => queueMicrotask(place)); place();
