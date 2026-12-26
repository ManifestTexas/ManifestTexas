// The venue partner page (/venue). A venue opens the link Manifest sends them once; it stays signed in on that phone. They set up Stripe payouts, see
// their share of every show, and cash out. Server: api/payouts.js {a: 'venue'}.
import { $, api, esc, money, when, toast, store, busy } from './common.js';
import { mountCash } from './cashout.js';
import { plural } from './sheets.js';

const app = $('#app'), q = new URLSearchParams(location.search), back = q.get('connect'), HELP = 'anthonyjones@manifesttexas.com', m0 = c => c ? money(c) : '$0';
if (q.get('t')) store.set('mtl:venue', q.get('t'));
if (q.get('t') || back) history.replaceState(null, '', location.pathname);
let token = store.get('mtl:venue');
const V = body => api('/api/payouts', { a: 'venue', ...body }, { headers: { authorization: 'Bearer ' + token } }), STATUS = { live: 'live now', scheduled: 'coming up' };

const noLink = msg => { app.innerHTML = `<div class="enter"><h1>Venue payouts</h1><p class="lead">${esc(msg || 'This page opens from the private link Manifest sent you. It keeps you signed in on this phone.')}</p><a class="btn" href="mailto:${HELP}?subject=${encodeURIComponent('My venue payouts link')}&body=${encodeURIComponent('Please send me the payouts link for my venue.\n\nVenue: ')}">Email us for your link</a><p class="fine" style="margin-top:16px">Or write to ${HELP}</p></div><section class="sec"><div class="lrows"><a href="/book"><b>New here?</b><span>See what it costs to put a night at your venue online.</span></a><a href="/demo#venues"><b>See how it works</b><span>Each part of Manifest in a short film.</span></a></div></section>` };
async function load() {
  if (!token) return noLink();
  try { render(await V({ do: 'me' })) } catch (e) {
    if (e.status === 401) { store.del('mtl:venue'); token = null; return noLink('That link doesn’t work anymore. Ask us for a new one.') }
    app.innerHTML = `<div class="enter"><h1>Venue payouts</h1><p class="lead">${esc(e.message)}</p><button type="button" class="btn" id="again">Try again</button></div>`; $('#again').addEventListener('click', load);
  }
}
function render(r) {
  const v = r.venue, e = r.earnings, p = r.payouts, ready = p.state === 'ready', started = p.state === 'started';
  app.innerHTML = `<div class="pagehead"><h1 class="nm">${esc(v.name)}</h1><p>Your share of what shows here sell online${v.share ? `, usually ${v.share}%` : ''}.</p></div>
    ${ready ? '<div id="vcash"></div>' : `<section class="first"><h2>${started ? 'Almost there' : 'Get paid'}</h2>${!r.payments ? '<p class="sub">Manifest is still switching on payments. Check back soon.</p>' : `<p class="sub">${e.owed ? `<b>${esc(money(e.owed))}</b> is waiting for you. It goes out as soon as this is done. ` : ''}${started ? (p.due ? `Stripe needs ${plural(p.due, 'more thing')} from you.` : 'Stripe is checking your info.') : 'Your share goes to your bank through Stripe. It asks for the business details, a tax ID and the bank or debit card to pay, and takes about 5 minutes. Payouts go to US bank accounts for now.'}</p><button type="button" class="btn primary block" id="setup">${started ? 'Finish the setup' : 'Set up payouts'}</button>`}</section>`}
    <section class="sec"><h2>So far</h2><div class="kpis"><div class="kpi"><b>${esc(m0(e.earned))}</b><span>Your share</span></div><div class="kpi"><b>${esc(m0(e.paid))}</b><span>Sent to you</span></div><div class="kpi"><b>${esc(m0(e.owed))}</b><span>Waiting</span></div></div></section>
    <section class="sec"><h2>Shows</h2>${e.shows.length ? `<div class="lns">${e.shows.map(x => `<div class="ln"><div class="g"><span class="n">${esc(x.title)}</span><small>${esc([when(x.startsAt), STATUS[x.status]].filter(Boolean).join(', '))}</small><small>${esc([plural(x.sales, 'sale'), x.pct ? `${x.pct}% is yours` : ''].filter(Boolean).join(', '))}</small></div><span class="amt">${esc(m0(x.earned))}</span></div>`).join('')}</div>` : '<p class="sub" style="margin-top:-6px">None yet. When Manifest puts your venue on a show, it shows up here with your share.</p>'}</section>
    ${p.state !== 'none' ? '<section class="sec"><h2>Your bank and tax forms</h2><p class="sub" style="margin:-6px 0 14px">Change your bank or debit card, and see every deposit.</p><button type="button" class="btn" id="dash">Open the payout dashboard</button></section>' : ''}
    <p class="fine" style="margin-top:38px">Questions? <a href="mailto:${HELP}">${HELP}</a></p>`;
  if (ready) { let first = r.wallet; mountCash($('#vcash'), { load: async () => { if (first) { const x = first; first = null; return x } return (await V({ do: 'me' })).wallet }, cash: dest => V({ do: 'cash', dest }), dash: async () => (await V({ do: 'dash' })).url }) }
  const go = (sel, what) => { const b = $(sel); if (b) b.addEventListener('click', async () => { busy(b, true, 'Opening Stripe…'); try { location.href = (await V({ do: what })).url } catch (x) { toast(x.message, true); busy(b, false) } }) };
  go('#setup', 'connect'); go('#dash', 'dash');
}
if (back === 'done') toast('Saved. Stripe may take a minute to finish checking.');
load();
