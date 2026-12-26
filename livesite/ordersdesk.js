// Everything sold at one show's merch table (/admin#orders/ID): who it goes to and where. What still has to be sent is on top, the one who has waited
// longest first. The server is api/host.js (merch, do: orders | ship).
import { $, api, esc, money, toast, busy, copy } from './common.js';
import { ic } from './icons.js';
import { plural } from './sheets.js';
import { saveFile } from './ticketdesk.js';

const day = t => new Date(t).toLocaleDateString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric' });
const where = o => o.ship ? [(o.ship.name || o.name), [o.ship.line1, o.ship.line2].filter(Boolean).join(', '), [o.ship.city, [o.ship.state, o.ship.postal_code].filter(Boolean).join(' ')].filter(Boolean).join(', '), o.ship.country && o.ship.country !== 'US' ? o.ship.country : ''].filter(Boolean) : [];
export async function ordersPage({ app, nav, A, token, id }) {
  const H = b => api('/api/host', { a: 'merch', id, ...b }, { headers: { authorization: 'Bearer ' + token } }); let L = [], few = true;
  app.innerHTML = `${nav}<div class="crbar"><button type="button" class="crback" data-go="#show/${esc(id)}">${ic('up')}Back to the show</button></div><div class="pagehead"><h1>Merch orders</h1><p id="odSum"></p></div><div id="odRows"><div class="empty ld" style="min-height:220px"></div></div>`;
  const box = $('#odRows'), alive = () => box.isConnected, owed = o => o.status !== 'shipped' && o.status !== 'refunded';
  const row = o => `<div class="ln odr${owed(o) ? '' : ' off'}"><div class="g"><b>${o.qty > 1 ? `${o.qty} × ` : ''}${esc(o.itemName)}${o.size ? `, ${esc(o.size)}` : ''}</b>${o.over ? '<span class="pill warn">Sold out before it</span>' : ''}<small>${esc(where(o).join(', ') || o.name || '')}</small><small>${esc([o.email, o.phone].filter(Boolean).join(', '))}</small><small>${money(o.amount || 0)}, ${day(o.at)}</small></div>
    <div class="odb">${o.ship ? `<button type="button" class="btn sm" data-ad="${esc(o.cs)}">Copy address</button>` : ''}${o.status === 'refunded' ? '<span class="pill">Refunded</span>' : `<button type="button" class="btn sm${owed(o) ? ' primary' : ''}" data-sent="${esc(o.cs)}">${owed(o) ? 'Mark as sent' : `Sent${ic('check')}`}</button>`}</div></div>`;
  function draw() {
    const a = L.filter(owed), b = L.filter(o => !owed(o)), m = L.reduce((t, o) => t + (o.amount || 0), 0), show = few ? b.slice(0, 5) : b;
    $('#odSum').textContent = L.length ? `${a.length ? `${plural(a.length, 'order')} to send` : 'Every order is sent'}${a.length && a.length < L.length ? ` of ${L.length.toLocaleString('en-US')}` : ''}. ${money(m)} in all.` : 'Nothing sold yet.';
    box.innerHTML = `${a.length ? `<div class="lns">${a.map(row).join('')}</div>` : ''}${b.length ? `<h2 style="margin-top:32px">Done</h2><div class="lns">${show.map(row).join('')}</div>${b.length > show.length ? `<button type="button" class="btn" data-all style="margin-top:14px">Show all ${b.length}</button>` : ''}` : ''}${L.length ? `<button type="button" class="btn quiet" data-file style="margin-top:18px">${ic('upload')}Save the orders as a file</button>` : '<div class="empty">When a fan buys something, the order is here with their address.</div>'}`;
  }
  const load = async () => { try { L = (await H({ do: 'orders' })).orders; if (alive()) draw() } catch (e) { if (alive()) box.innerHTML = `<div class="empty">${esc(e.message)}<br><button type="button" class="btn" data-again style="margin-top:14px">Try again</button></div>` } };
  box.addEventListener('click', async e => {
    const b = e.target.closest('[data-ad],[data-sent],[data-all],[data-file]'); if (!b) return; const o = L.find(x => x.cs === (b.dataset.ad || b.dataset.sent));
    if (b.dataset.all !== undefined) { few = false; return draw() }
    if (b.dataset.file !== undefined) { busy(b, true); try { const r = await H({ do: 'orders', csv: 1 }); saveFile(`${r.name} merch orders`, r.csv) } catch (x) { toast(x.message, true) } return busy(b, false) }
    if (!o) return; if (b.dataset.ad) return copy(where(o).join('\n'), 'Address copied');
    busy(b, true); try { await H({ do: 'ship', order: o.cs }); const now = owed(o); o.status = now ? 'shipped' : 'new'; if (alive()) draw(); toast(now ? 'Marked as sent. Tap Sent to undo it.' : 'Back on the list to send'); dispatchEvent(new Event('mtl:changed')) } catch (x) { toast(x.message, true); busy(b, false) }
  });
  await load();
}
