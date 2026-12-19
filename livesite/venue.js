// The venue partner page (/venue). A venue opens the link Manifest Texas sends them once; it stays signed in on that
// phone. They set up Stripe payouts, see their share of every show, and cash out instantly.
import { $, api, esc, money, when, toast, store, busy } from './common.js';
import { mountCash } from './cashout.js';

const app = $('#app');
const q = new URLSearchParams(location.search);
if (q.get('t')) store.set('mtl:venue', q.get('t'));
const back = q.get('connect');
if (q.get('t') || back) history.replaceState(null, '', location.pathname);
let token = store.get('mtl:venue');
const V = body => api('/api/payouts', { a: 'venue', ...body }, { headers: { authorization: 'Bearer ' + token } });
const STATUS = { live: 'Live', ended: 'Ended', scheduled: 'Upcoming' };

function noLink(msg) {
  app.innerHTML = `<div class='card' style='max-width:460px;margin:40px auto'><h1>Venue payouts</h1>
    <p class='steel'>${esc(msg || 'Open the link Manifest Texas sent you. It signs you in on this phone.')}</p>
    <p class='fine'>Need a link? Text or email Manifest Texas and ask for your venue payouts link.</p></div>`;
}

async function load() {
  if (!token) return noLink();
  let r;
  try { r = await V({ do: 'me' }) }
  catch (e) {
    if (e.status === 401) { store.del('mtl:venue'); token = null; return noLink(e.message) }
    app.innerHTML = `<div class='card'><p class='err'>${esc(e.message)}</p><button class='btn' id='again'>Try again</button></div>`;
    $('#again').addEventListener('click', load);
    return;
  }
  render(r);
}

function render(r) {
  const v = r.venue, e = r.earnings, p = r.payouts, ready = p.state === 'ready';
  const setup = ready ? '' : `<div class='card'><h2>Get paid</h2>
    ${!r.payments ? `<p class='err'>Manifest Texas is still switching on payments. Check back soon.</p>` : `
    <p class='small steel'>Your share of virtual tickets, tips and Keep the show sales for shows at ${esc(v.name)} goes to your bank through Stripe. Stripe asks for the business details, a tax ID and the bank or debit card to pay. It takes about 5 minutes.</p>
    ${p.state === 'started' ? `<p><span class='pill warn'>Almost there</span> <span class='small steel'>${p.due ? `Stripe needs ${p.due} more thing${p.due === 1 ? '' : 's'}.` : 'Stripe is checking your info.'}</span></p>` : ''}
    ${e.owed ? `<p class='small'><b>${esc(money(e.owed))}</b> is waiting for you. It goes out as soon as setup is done.</p>` : ''}
    <button class='btn vip block' id='setup'>${p.state === 'started' ? 'Finish payout setup' : 'Set up payouts with Stripe'}</button>`}</div>`;
  const shows = e.shows.length ? e.shows.map(x => `<div class='crowdrow small'><div class='grow'><b>${esc(x.title)}</b>
      <div class='muted'>${esc(when(x.startsAt))}${x.pct ? ` · ${x.pct}% share` : ''} · ${x.sales} sale${x.sales === 1 ? '' : 's'}${x.status ? ` · ${esc(STATUS[x.status] || x.status)}` : ''}</div></div><b>${esc(money(x.earned))}</b></div>`).join('')
    : `<p class='muted small'>No shows yet. When Manifest Texas puts your venue on a show, it shows up here with your share.</p>`;
  app.innerHTML = `<h1>${esc(v.name)}</h1><p class='steel' style='margin-top:-6px'>Your share of Manifest Texas Live virtual sales${v.share ? ` · usually ${v.share}%` : ''}.</p>
    <div class='panelgrid' style='margin-top:14px'>
      <div style='display:grid;gap:14px;align-content:start'>${setup}<div id='vcash'></div>
        <div class='card'><h2>Earnings</h2>
          <div class='kpis'><div class='kpi'><b>${esc(money(e.earned))}</b><span>Your share</span></div><div class='kpi'><b>${esc(money(e.paid))}</b><span>Sent to you</span></div><div class='kpi'><b>${esc(money(e.owed))}</b><span>Waiting</span></div></div>
          <p class='fine'>Your share moves to your Stripe balance with each sale. Cash out instantly above, or Stripe sends it to your bank on its normal schedule.</p></div>
      </div>
      <div style='display:grid;gap:14px;align-content:start'>
        <div class='card'><h2>Shows</h2>${shows}</div>
        ${p.state !== 'none' ? `<div class='card'><h2>Payout dashboard</h2><p class='small steel'>Change your bank or debit card, and see every deposit and tax form.</p><button class='btn block' id='dash'>Open payout dashboard</button></div>` : ''}
      </div>
    </div>`;
  if (ready && r.wallet) {
    let first = r.wallet;
    mountCash($('#vcash'), {
      load: async () => { if (first) { const x = first; first = null; return x } return (await V({ do: 'me' })).wallet },
      cash: dest => V({ do: 'cash', dest }),
      dash: async () => (await V({ do: 'dash' })).url
    });
  } else $('#vcash').remove();
  const go = (sel, what) => { const b = $(sel); if (b) b.addEventListener('click', async () => { busy(b, true, 'Opening Stripe…'); try { location.href = (await V({ do: what })).url } catch (x) { toast(x.message, true); busy(b, false) } }) };
  go('#setup', 'connect'); go('#dash', 'dash');
}

if (back === 'done') toast('Saved. Stripe may take a minute to finish checking.');
load();
