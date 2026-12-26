// Cash out now: money that's ready, sent to a card in minutes. On the studio's Earn page (earn.js), a manager's or agent's own page (team.js) and the
// venue page (venue.js). Every number comes from Stripe: what's ready, Manifest's instant fee, and which card or bank it goes to. It asks before it sends.
import { api, esc, money, toast, busy, when } from './common.js';
import { ask } from './sheets.js';

const STATUS = { paid: 'Arrived', pending: 'On the way', in_transit: 'On the way', failed: 'Failed', canceled: 'Canceled' }, m0 = c => c ? money(c) : '$0', card = l => String(l || '').replace(/ ?•+ ?/, ' ending in ');

// el: an element to fill. load(): resolves to a wallet from /api/payouts, or null when there isn't one. cash(dest): sends it. dash(): payout dashboard URL.
export function mountCash(el, { load, cash, dash }) {
  let w = null, pick = '', sending = false;
  el.classList.add('cash');
  function render() {
    if (!w) { el.innerHTML = '<div class="empty ld" style="min-height:150px"></div>'; return }
    if (w.error) { el.innerHTML = `<h2>Ready to cash out</h2><p class="err">${esc(w.error)}</p><button type="button" class="btn sm" data-cre>Try again</button>`; return }
    const opt = w.options.find(o => o.dest === pick) || w.options[0], ready = opt && opt.net >= w.min, recent = (w.payouts || []).slice(0, 6); if (opt) pick = opt.dest;
    el.innerHTML = `<p class="lbl">${ready ? 'Ready to cash out' : w.available > 0 ? 'On its way to your bank' : 'Nothing to cash out yet'}</p><b class="big${ready ? '' : ' dn'}">${esc(m0(ready ? opt.net : w.available))}</b>
      ${ready ? `<p class="sub">To ${esc(card(opt.label))}, usually within 30 minutes.${opt.fee ? ` The instant fee of ${esc(money(opt.fee))} is already off.` : ''}</p>
        ${w.options.length > 1 ? `<div class="pays" role="radiogroup" aria-label="Send it to">${w.options.map(o => `<label class="check rd"><input type="radio" name="cdest" value="${esc(o.dest)}" ${o.dest === pick ? 'checked' : ''}> <span>${esc(card(o.label))}<small>${esc(money(o.net))}</small></span></label>`).join('')}</div>` : ''}
        <button type="button" class="btn primary block" data-cgo>Cash out ${esc(money(opt.net))}</button>`
      : `<p class="sub">${w.instant && !w.instantDest ? 'Add a debit card in your payout dashboard to get money in minutes.' : w.instant ? `You need at least ${esc(money(w.min))} after the fee to cash out right away.` : 'Money from new sales shows up here right after each sale.'}</p>
        ${w.instant && !w.instantDest && dash ? '<button type="button" class="btn" data-cdash>Add a debit card</button>' : ''}`}
      <p class="fine" style="margin-top:14px">${w.pending ? `${esc(money(w.pending))} more is still clearing. ` : ''}No rush? Stripe sends your balance to your bank for free, in about 2 business days.</p>
      ${recent.length ? `<details class="fold"><summary>Sent before</summary><div class="in"><div class="lns">${recent.map(p => `<div class="ln"><div class="g"><b>${esc(STATUS[p.status] || p.status)}</b><small>${esc([p.method === 'instant' ? 'Instant' : 'Standard', when(new Date(p.at).toISOString())].join(', '))}</small></div><span class="amt">${esc(money(p.amount))}</span></div>`).join('')}</div></div></details>` : ''}`;
  }
  async function refresh() {
    try { w = await load() } catch (e) { w = { error: e.message } }
    if (w && w.wallet !== undefined) w = w.wallet; if (w) render(); else el.remove();
  }
  el.addEventListener('change', e => { if (e.target.name === 'cdest') { pick = e.target.value; render() } });
  el.addEventListener('click', async e => {
    if (e.target.closest('[data-cre]')) { w = null; render(); return refresh() }
    const d = e.target.closest('[data-cdash]'); if (d) { busy(d, true, 'Opening Stripe…'); try { location.href = await dash() } catch (x) { toast(x.message, true); busy(d, false) } return }
    const b = e.target.closest('[data-cgo]'); if (!b || sending) return; const opt = w.options.find(o => o.dest === pick) || w.options[0];
    if (!(await ask({ title: `Send ${money(opt.net)}?`, text: `It goes to ${esc(card(opt.label))} now, and usually lands within 30 minutes.`, yes: 'Send it', no: 'Not now' }))) return;
    sending = true; busy(b, true, 'Sending…');
    try { const r = await cash(opt.dest); toast(`Sent ${money(r.amount)} to ${card(r.to)}. It usually lands within 30 minutes.`) } catch (x) { toast(x.message, true) }
    sending = false; w = null; render(); refresh();
  });
  render(); refresh(); return { refresh };
}
// the same for whoever is signed in to the studio: the artist, or a manager or agent with a cut
export function studioCash(el, token) {
  const P = body => api('/api/payouts', { a: 'dj', ...body }, { headers: { authorization: 'Bearer ' + token } });
  return mountCash(el, { load: async () => { const r = await P({ do: 'wallet' }); return r.ready ? r.wallet : null }, cash: dest => P({ do: 'cash', dest }), dash: async () => (await P({ do: 'dash' })).url });
}
