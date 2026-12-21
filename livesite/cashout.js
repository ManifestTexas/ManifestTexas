// Cash out now: the instant payout card. Used in the DJ Studio (Payouts & profile) and on the venue page (/venue).
// Every number comes from Stripe: what is ready, Manifest Texas's instant fee, and which card or bank it goes to.
// The button needs two taps, so nobody sends money by accident.
import { $, api, esc, money, toast, store, busy, when } from './common.js';

const css = document.createElement('style');
css.textContent = `
.cashcard { border-color: rgba(217,185,120,.5); }
.cashcard .cbig { margin: 10px 0 2px; font: 400 44px/1 var(--display); letter-spacing: .01em; overflow-wrap: anywhere; }
.cashcard .csub { color: var(--steel); font-size: 14px; margin: 0 0 12px; }
.cashcard .cdest { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 12px; }
.cashcard .cdest label { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 8px 12px; border-radius: var(--r); border: 1px solid var(--line); background: var(--panel2); font-size: 14px; cursor: pointer; }
.cashcard .cdest input { accent-color: var(--gold, var(--gold)); }
.cashcard .cnums { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin: 14px 0 4px; }
.cashcard .cnums div { padding: 10px 12px; border-radius: var(--r); background: var(--panel2); border: 1px solid var(--line); min-width: 0; }
.cashcard .cnums b { display: block; font: 400 22px/1 var(--display); }
.cashcard .cnums span { display: block; margin-top: 4px; font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: var(--steel); }
.cashcard .cgo.armed { box-shadow: 0 0 0 3px rgba(217,185,120,.45); }
.cashcard .crow { display: flex; justify-content: space-between; gap: 10px; padding: 9px 0; border-bottom: 1px solid var(--line); font-size: 14px; }
.cashcard .crow small { display: block; color: var(--steel); }
.cashcard details summary { cursor: pointer; font-weight: 700; font-size: 14px; color: var(--steel); margin-top: 12px; }
`;
document.head.appendChild(css);

const STATUS = { paid: 'Arrived', pending: 'On the way', in_transit: 'On the way', failed: 'Failed', canceled: 'Canceled' };

// el: an element to fill. load(): resolves to a wallet from /api/payouts. cash(dest): sends it. dash(): payout dashboard URL.
export function mountCash(el, { load, cash, dash }) {
  let w = null, pick = '', armed = 0, timer = null, sending = false;
  el.classList.add('card', 'cashcard');

  function render() {
    if (!w) { el.innerHTML = `<h2>Cash out</h2><div class='empty'>Checking your balance…</div>`; return }
    if (w.error) { el.innerHTML = `<h2>Cash out</h2><p class='err'>${esc(w.error)}</p><button class='btn sm' data-cre>Try again</button>`; return }
    const opt = w.options.find(o => o.dest === pick) || w.options[0];
    if (opt) pick = opt.dest;
    const ready = opt && opt.net >= w.min;
    const recent = (w.payouts || []).slice(0, 6);
    el.innerHTML = `<h2 style='margin:0'>Cash out</h2>
      ${ready ? `<div class='cbig'>${esc(money(opt.net))}</div>
        <p class='csub'>Ready now${opt.fee ? ` · ${esc(money(opt.fee))} instant fee` : ''} · to ${esc(opt.label)}</p>
        ${w.options.length > 1 ? `<div class='cdest' role='radiogroup' aria-label='Send to'>${w.options.map(o => `<label><input type='radio' name='cdest' value='${esc(o.dest)}' ${o.dest === pick ? 'checked' : ''}><span>${esc(o.label)} · ${esc(money(o.net))}</span></label>`).join('')}</div>` : ''}
        <button class='btn vip block cgo' data-cgo>Cash out ${esc(money(opt.net))} now</button>
        <p class='fine' style='margin:8px 0 0'>Usually lands within 30 minutes, any day of the week.</p>`
      : `<p class='csub' style='margin-top:8px'>${w.instant && !w.instantDest
          ? 'Add a debit card in your payout dashboard to cash out instantly.'
          : w.instant ? `You need at least ${esc(money(w.min))} after the fee to cash out instantly.`
          : 'Nothing is ready to cash out yet. Money from new sales shows up here right after each sale.'}</p>
        ${w.instant && !w.instantDest && dash ? `<button class='btn block' data-cdash>Add a debit card</button>` : ''}`}
      <div class='cnums'><div><b>${esc(money(w.available))}</b><span>Cleared</span></div><div><b>${esc(money(w.pending))}</b><span>Clearing</span></div></div>
      <p class='fine' style='margin:6px 0 0'>No rush? Stripe sends your balance to your bank free on its normal schedule, about 2 business days.</p>
      ${recent.length ? `<details><summary>Recent payouts</summary><div>${recent.map(p => `<div class='crow'><span>${p.method === 'instant' ? 'Instant' : 'Standard'} · ${esc(STATUS[p.status] || p.status)}<small>${esc(when(new Date(p.at).toISOString()))}</small></span><b>${esc(money(p.amount))}</b></div>`).join('')}</div></details>` : ''}`;
  }
  async function refresh() {
    try { w = await load() } catch (e) { w = { error: e.message } }
    if (w && w.wallet !== undefined) w = w.wallet;
    if (w) render(); else el.remove();
  }
  function disarm() { armed = 0; clearTimeout(timer); const b = el.querySelector('[data-cgo]'); if (b && !sending) { b.classList.remove('armed'); render() } }

  el.addEventListener('change', e => { if (e.target.name === 'cdest') { pick = e.target.value; disarm() } });
  el.addEventListener('click', async e => {
    if (e.target.closest('[data-cre]')) { w = null; render(); refresh(); return }
    const d = e.target.closest('[data-cdash]');
    if (d) { busy(d, true, 'Opening Stripe…'); try { location.href = await dash() } catch (x) { toast(x.message, true); busy(d, false) } return }
    const b = e.target.closest('[data-cgo]');
    if (!b || sending) return;
    const opt = w.options.find(o => o.dest === pick) || w.options[0];
    if (!armed) {
      armed = 1; b.classList.add('armed'); b.textContent = `Tap again to send ${money(opt.net)}`;
      timer = setTimeout(disarm, 4000); return;
    }
    clearTimeout(timer); sending = true; busy(b, true, 'Sending…');
    try {
      const r = await cash(opt.dest);
      toast(`Sent ${money(r.amount)} to ${r.to}. It usually lands within 30 minutes.`);
    } catch (x) { toast(x.message, true) }
    sending = false; armed = 0; w = null; render(); refresh();
  });
  render(); refresh();
  return { refresh };
}

/* ---------- in the Artist Studio: Payouts & profile (and a manager's or agent's own page, for their cut) ---------- */
if (location.pathname.startsWith('/studio')) {
  const P = (body) => api('/api/payouts', { a: 'dj', ...body }, { headers: { authorization: 'Bearer ' + store.get('mtl:dj') } });
  let card = null;
  const place = () => {
    if (location.hash !== '#me' && location.hash !== '#team') { card = null; return }
    const pay = document.getElementById('payDash');
    if (!pay || document.getElementById('cashcard')) return;
    const host = pay.closest('.card');
    if (!host) return;
    card = document.createElement('div'); card.id = 'cashcard';
    host.after(card);
    mountCash(card, {
      load: async () => { const r = await P({ do: 'wallet' }); return r.ready ? r.wallet : null },
      cash: dest => P({ do: 'cash', dest }),
      dash: async () => (await P({ do: 'dash' })).url
    });
  };
  new MutationObserver(place).observe(document.getElementById('app') || document.body, { childList: true, subtree: true });
  window.addEventListener('hashchange', place);
  place();
}

/* ---------- in the DJ Studio: delete my account (accounts made in the app can be deleted in the app) ---------- */
if (location.pathname.startsWith('/studio')) {
  const placeDel = () => {
    if (location.hash !== '#me' || document.getElementById('delcard')) return;
    const pf = document.getElementById('pf'); // the profile form: there for new and approved DJs
    if (!pf) return;
    const el = document.createElement('div'); el.id = 'delcard'; el.className = 'card';
    el.innerHTML = `<h2>Delete my artist account</h2><p class='small steel'>Removes your profile, channel page, photo, email and password. Sales records stay with Manifest Texas for taxes, and your Stripe account stays yours. Finish or delete any upcoming shows first.</p><button class='btn ghost block' type='button' data-deldj>Delete my account</button>`;
    pf.after(el);
  };
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-deldj]'); if (!b) return;
    const pw = prompt('Type your password to delete your artist account. This cannot be undone.');
    if (!pw) return;
    busy(b, true, 'Deleting…');
    try {
      await api('/api/studio', { a: 'delete', password: pw }, { headers: { authorization: 'Bearer ' + store.get('mtl:dj') } });
      store.del('mtl:dj'); alert('Your artist account is deleted.'); location.href = '/';
    } catch (x) { toast(x.message, true); busy(b, false) }
  });
  new MutationObserver(placeDel).observe(document.getElementById('app') || document.body, { childList: true, subtree: true });
  window.addEventListener('hashchange', placeDel);
  placeDel();
}
