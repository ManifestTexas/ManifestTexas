// Venue partners and instant cash-outs, in the control room.
// Venues tab (/admin#venues, added to the tabs from here): add venues, text them their payouts link, see what each has earned and is owed, every instant cash-out
// and the fees you made, and the one-time payouts setup. Each show's page: pick the venue partner and its share.
// Sits beside what admin.js draws, so admin.js does not change.
import { $, api, esc, money, toast, store, busy, copy, when } from './common.js';
import { ic } from './icons.js';

const app = $('#app');
const P = body => api('/api/payouts', { a: 'admin', ...body }, { headers: { authorization: 'Bearer ' + store.get('mtl:admin') } });
const PILL = { ready: `<span class='pill ok'>Payouts on</span>`, started: `<span class='pill warn'>Setting up payouts</span>`, none: `<span class='pill'>No payouts yet</span>` };

const css = document.createElement('style');
css.textContent = `
body.vnmode #app > :not(.navtabs):not(#vnview) { display: none !important; }
#vnview > p.steel { margin: 6px 0 14px; }
#venuesec { margin-bottom: 18px; }
#venuesec .vrow { padding: 12px 0; border-bottom: 1px solid var(--line); }
#venuesec .vrow:last-of-type { border-bottom: 0; }
#venuesec .vrow .row { gap: 6px; flex-wrap: wrap; }
#venuesec .vtop { display: flex; justify-content: space-between; gap: 10px; align-items: baseline; }
#venuesec .vtop b { font-size: 16px; }
#venuesec .vnums, #vpshow .vnums { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 12px 0; }
#venuesec .vnums div, #vpshow .vnums div { padding: 10px 12px; border-radius: var(--r); background: var(--panel2); border: 1px solid var(--line); min-width: 0; }
#venuesec .vnums b, #vpshow .vnums b { display: block; font: 400 clamp(17px, 5vw, 22px)/1 var(--display); white-space: nowrap; }
#venuesec .vnums span, #vpshow .vnums span { display: block; margin-top: 4px; font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: var(--steel); }
#venuesec .vform { display: grid; gap: 0; margin-top: 10px; }
#venuesec .vform .grid2 { gap: 10px; }
#venuesec .chk { display: flex; gap: 10px; align-items: flex-start; padding: 10px 0; border-bottom: 1px solid var(--line); font-size: 14px; }
#venuesec .chk:last-child { border-bottom: 0; }
#venuesec .chk i { font-style: normal; flex: none; width: 22px; text-align: center; }
#venuesec .cx { display: flex; justify-content: space-between; gap: 10px; padding: 8px 0; border-bottom: 1px solid var(--line); font-size: 14px; }
#venuesec .cx small { display: block; color: var(--steel); }
#vpshow { margin-top: 14px; }
#vpshow .vprow { display: grid; grid-template-columns: minmax(0, 1fr) 96px auto; gap: 10px; align-items: end; }
#vpshow .vprow .field { margin: 0; }
#vpshow .vprow .btn { min-height: 46px; }
@media (max-width: 420px) { #vpshow .vprow { grid-template-columns: minmax(0, 1fr) 84px; } #vpshow .vprow .btn { grid-column: 1 / -1; } }
`;
document.head.appendChild(css);

/* ---------- Venues tab ---------- */
let sec = null, data = null, editing = null, loading = false;

function renderSec() {
  if (!sec) return;
  if (!data) { sec.innerHTML = `<div class='card'><h2>Venue partners</h2><div class='empty'>Loading…</div></div>`; return }
  const d = data, c = d.cash, ed = editing ? d.venues.find(v => v.id === editing) : null;
  const rows = d.venues.map(v => `<div class='vrow'>
      <div class='vtop'><b>${esc(v.name)}</b><span class='small steel'>${v.share ? `${v.share}% share` : 'No default share'}</span></div>
      <div class='small steel'>${esc([v.city, v.contact, v.email].filter(Boolean).join(' · '))}</div>
      <div class='row small' style='margin-top:6px'>${v.off ? `<span class='pill'>Paused</span>` : PILL[v.payouts]}${v.payouts === 'started' && v.due ? `<span class='pill warn'>Stripe needs ${v.due} thing${v.due === 1 ? '' : 's'}</span>` : ''}<span class='pill count'>Earned ${esc(money(v.earned))}</span>${v.owed ? `<span class='pill warn'>Owed ${esc(money(v.owed))}</span>` : ''}<span class='pill count'>${v.shows} show${v.shows === 1 ? '' : 's'}</span></div>
      <div class='row' style='margin-top:10px'><button class='btn sm' data-vlink='${v.id}'>Copy payouts link</button>${v.owed && v.payouts === 'ready' ? `<button class='btn sm primary' data-vpay='${v.id}'>Send what's owed</button>` : ''}<button class='btn sm ghost' data-vedit='${v.id}'>Edit</button><button class='btn sm ghost' data-vnew='${v.id}'>New link</button><button class='btn sm ghost' data-voff='${v.id}' data-to='${v.off ? '0' : '1'}'>${v.off ? 'Unpause' : 'Pause'}</button></div>
    </div>`).join('');
  const checks = [
    [d.hook, d.hook ? 'Payment webhooks are on. Every sale counts and venues get paid, even if a fan closes the tab.' : `Payment webhooks are off. Turn them on so every sale counts even when a fan closes the tab before coming back. <button class='btn sm primary' data-hook style='margin-top:6px'>Turn on payment webhooks</button>`],
    [null, `Set your instant cash-out fee in Stripe: <b>${esc(d.suggestedFee)}</b> is the suggested rate. <a href='${esc(d.pricingUrl)}' target='_blank' rel='noopener'>Open Stripe platform pricing</a>${c.count && !c.fees ? `<br><span class='err'>Your fee isn't on yet: cash-outs so far were free to them and you paid Stripe's 1%.</span>` : ''}`],
    [null, `Let artists, their teams and venues add a debit card, which most instant cash-outs need. <a href='${esc(d.cardsUrl)}' target='_blank' rel='noopener'>Open payout settings</a> → Allow debit cards → Yes.`]
  ];
  sec.innerHTML = `<div class='panelgrid'>
    <div class='card'><h2>Venue partners</h2>
      <p class='small steel' style='margin-top:-4px'>Give a venue a share of the virtual tickets and Keep the show sales for shows there (tips too, on your own shows). Text them their payouts link: they set up Stripe once, then cash out anytime. Pick the venue on each show's page.</p>
      ${rows || `<p class='muted small'>No venues yet.</p>`}
      <details ${ed || !d.venues.length ? 'open' : ''} style='margin-top:12px'><summary class='small' style='cursor:pointer;font-weight:700'>${ed ? 'Edit ' + esc(ed.name) : '+ Add a venue'}</summary>
        <form class='vform' id='vform'>
          <label class='field'><span>Venue name</span><input name='name' maxlength='80' required value='${esc(ed ? ed.name : '')}'></label>
          <div class='grid2'><label class='field'><span>City</span><input name='city' maxlength='60' value='${esc(ed ? ed.city : '')}'></label><label class='field'><span>Contact name</span><input name='contact' maxlength='60' value='${esc(ed ? ed.contact : '')}'></label></div>
          <div class='grid2'><label class='field'><span>Email for Stripe</span><input name='email' type='email' value='${esc(ed ? ed.email : '')}'></label><label class='field'><span>Usual share (%)</span><input name='share' type='number' min='0' max='${d.shareMax}' step='1' inputmode='numeric' placeholder='30' value='${ed && ed.share ? ed.share : ''}'></label></div>
          <div class='row'><button class='btn primary'>${ed ? 'Save venue' : 'Add venue'}</button>${ed ? `<button class='btn ghost' type='button' data-vcancel>Cancel</button>` : ''}</div>
        </form></details>
    </div>
    <div class='card'><h2>Instant cash-outs</h2>
      <div class='vnums'><div><b>${c.count}</b><span>Cash-outs</span></div><div><b>${esc(money(c.amount))}</b><span>Sent</span></div><div><b>${esc(money(c.fees))}</b><span>Your fees</span></div></div>
      ${c.list.length ? `<details><summary class='small' style='cursor:pointer;font-weight:700'>Recent cash-outs</summary><div>${c.list.slice(0, 25).map(x => `<div class='cx'><span>${esc(x.name || x.id)} · ${x.kind === 'venue' ? 'Venue' : x.kind === 'team' ? 'Manager or agent' : 'Artist'}<small>${esc(when(new Date(x.at).toISOString()))} · to ${esc(x.to)}</small></span><span style='text-align:right'><b>${esc(money(x.amount))}</b><small>fee ${esc(money(x.fee))}</small></span></div>`).join('')}</div></details>` : `<p class='muted small'>No cash-outs yet. Artists and their teams cash out from the Artist Studio, venues from their payouts link.</p>`}
      <h2 style='margin-top:16px;font-size:16px'>Payouts setup</h2>
      ${d.payments ? '' : `<p class='err'>Card payments are off. Add the Stripe key in Setup first.</p>`}
      ${checks.map(([ok, t]) => `<div class='chk'><i>${ok === true ? ic('check') : ok === false ? ic('alert') : ic('todo')}</i><div>${t}</div></div>`).join('')}
    </div>
  </div>`;
}
async function loadSec() {
  if (loading) return; loading = true;
  try { data = await P({ do: 'list' }); renderSec() }
  catch (e) { if (sec) sec.innerHTML = `<div class='card'><h2>Venue partners</h2><p class='err'>${esc(e.message)}</p></div>` }
  loading = false;
}
function onSecClick(e) {
  const t = e.target.closest('button'); if (!t) return;
  const run = async (body, after) => { busy(t, true); try { const r = await P(body); await after(r) } catch (x) { toast(x.message, true) } busy(t, false) };
  if (t.dataset.vlink) run({ do: 'link', id: t.dataset.vlink }, r => copy(location.origin + r.link, `Link for ${r.name} copied. Text it to them.`));
  else if (t.dataset.vnew) { if (confirm('Make a new link? The old link stops working.')) run({ do: 'link', id: t.dataset.vnew, fresh: true }, r => copy(location.origin + r.link, `New link for ${r.name} copied. The old one is off.`)) }
  else if (t.dataset.vpay) run({ do: 'pay', id: t.dataset.vpay }, async r => { toast(r.sent ? `Sent ${r.sent} payment${r.sent === 1 ? '' : 's'}.` : 'Nothing could be sent yet. Their sales may still be clearing.'); await loadSec() });
  else if (t.dataset.voff) run({ do: 'pause', id: t.dataset.voff, off: t.dataset.to === '1' }, async r => { toast(r.off ? 'Paused. New sales stop giving this venue a share.' : 'Back on.'); await loadSec() });
  else if (t.dataset.vedit) { editing = t.dataset.vedit; renderSec(); const f = $('#vform'); if (f) f.scrollIntoView({ behavior: 'smooth', block: 'center' }) }
  else if (t.hasAttribute('data-vcancel')) { editing = null; renderSec() }
  else if (t.hasAttribute('data-hook')) run({ do: 'hook' }, async () => { toast('Payment webhooks are on.'); await loadSec() });
}
async function onSecSubmit(e) {
  if (e.target.id !== 'vform') return;
  e.preventDefault();
  const f = e.target, b = f.querySelector('button'), body = Object.fromEntries(new FormData(f));
  busy(b, true);
  try {
    const r = await P({ do: 'save', id: editing || undefined, ...body });
    if (r.link) copy(location.origin + r.link, `${body.name} added. Their payouts link is copied: text it to them.`); else toast('Saved');
    editing = null; await loadSec();
  } catch (x) { toast(x.message, true); busy(b, false) }
}

/* ---------- each show's page ---------- */
let card = null, cur = null, sd = null;
const showIdNow = () => { const m = /^#show[/]([A-Za-z0-9_-]+)$/.exec(location.hash); return m ? m[1] : null };

function renderCard() {
  if (!card) return;
  if (!sd) { card.innerHTML = `<h2>Venue partner</h2><div class='empty'>Loading…</div>`; return }
  const d = sd, p = d.partner, m = d.mine;
  card.innerHTML = `<h2 style='margin:0'>Venue partner</h2>
    <p class='small steel' style='margin:6px 0 0'>The venue gets this share of every virtual ticket, tip and Keep the show sale for this show, sent to their Stripe as each sale clears.${d.dj ? ` On an artist's stream it comes out of the artist's part, and tips go straight to the artist.` : ''}</p>
    ${m ? `<div class='vnums'><div><b>${esc(money(m.earned))}</b><span>${esc(m.name)}'s share</span></div><div><b>${esc(money(m.paid))}</b><span>Sent</span></div><div><b>${esc(money(m.owed))}</b><span>Waiting</span></div></div>${m.payouts !== 'ready' ? `<p class='fine' style='margin:0 0 8px'>${esc(m.name)} hasn't finished payout setup, so their share waits until they do.</p>` : ''}` : ''}
    ${d.venues.length ? `<form id='vpform' class='vprow' style='margin-top:12px'>
      <label class='field'><span>Venue</span><select name='venue'><option value=''>No venue share</option>${d.venues.map(v => `<option value='${esc(v.id)}' data-share='${v.share}' ${p && p.id === v.id ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>
      <label class='field'><span>Share %</span><input name='pct' type='number' min='0' max='${d.shareMax}' step='1' inputmode='numeric' value='${p ? p.pct : ''}'></label>
      <button class='btn primary'>Save</button></form>
      <p class='fine' style='margin:8px 0 0'>Changes apply to new sales. Sales already made keep the share they had.</p>`
    : `<p class='small' style='margin-top:10px'>No venues yet. Add one in the <a href='#venues'>Venues tab</a>.</p>`}`;
}
async function loadCard(body = {}) {
  const id = cur;
  try { const r = await P({ do: 'show', id, ...body }); if (id === cur) { sd = r; renderCard() } return r }
  catch (e) { if (id === cur && card) card.innerHTML = `<h2>Venue partner</h2><p class='err'>${esc(e.message)}</p>`; throw e }
}

/* ---------- the Venues tab: added beside Artists, like Calendar and Bookings ---------- */
const isVn = () => location.hash === '#venues';
let vn = null, lastNav = null;
function addTab(nav) {
  let b = $('[data-vn]', nav);
  if (!b) {
    b = document.createElement('button'); b.dataset.go = '#venues'; b.dataset.vn = '1'; b.textContent = 'Venues';
    const after = $('[data-go="#djs"]', nav);
    after ? after.after(b) : nav.appendChild(b);
  }
  if (isVn()) { for (const x of nav.children) { const want = x === b; if (x.classList.contains('on') !== want) x.classList.toggle('on', want) } }
  else if (b.classList.contains('on')) b.classList.remove('on');
}
// On a phone the tabs scroll sideways: keep the one you're on in view.
function centerTab(nav) {
  const t = $('.on', nav);
  if (!t || !nav.isConnected || nav.scrollWidth <= nav.clientWidth) return;
  const r = t.getBoundingClientRect(), nr = nav.getBoundingClientRect();
  nav.scrollLeft += r.left - nr.left - (nav.clientWidth - r.width) / 2;
}

/* ---------- keep everything in place as admin.js redraws ---------- */
function sync() {
  const nav = !location.pathname.startsWith('/studio') && store.get('mtl:admin') ? $('.navtabs', app) : null;
  if (nav) addTab(nav);
  const on = isVn() && !!nav;
  if (document.body.classList.contains('vnmode') !== on) document.body.classList.toggle('vnmode', on);
  if (on) {
    if (!vn) { vn = document.createElement('div'); vn.id = 'vnview'; vn.innerHTML = `<h1>Venues &amp; payouts</h1><p class='steel'>Venues that get a share of your stream sales, every instant cash-out, and the one-time payouts setup.</p>` }
    if (!sec) { sec = document.createElement('div'); sec.id = 'venuesec'; sec.addEventListener('click', onSecClick); sec.addEventListener('submit', onSecSubmit); renderSec(); loadSec() }
    if (sec.parentNode !== vn) vn.appendChild(sec);
    if (vn.previousElementSibling !== nav || vn.parentNode !== app) nav.after(vn);
  } else {
    if (vn && vn.isConnected) vn.remove();
    if (sec && !isVn()) { sec.remove(); sec = null; data = null; editing = null }
  }
  if (nav && nav !== lastNav) { lastNav = nav; setTimeout(() => centerTab(nav), 0) }

  const id = showIdNow(), cr = $('#cr', app);
  if (!id || !cr) { if (card && card.isConnected) card.remove(); return }
  if (!card) {
    card = document.createElement('section'); card.id = 'vpshow'; card.className = 'card';
    card.addEventListener('change', e => { if (e.target.name === 'venue') { const o = e.target.selectedOptions[0], pct = card.querySelector('[name=pct]'); if (pct && o && o.value) pct.value = o.dataset.share || ''; else if (pct) pct.value = '' } });
    card.addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target, b = f.querySelector('button');
      busy(b, true);
      try { const r = await loadCard({ set: true, venue: f.venue.value, pct: f.pct.value }); toast(r.partner ? `${r.mine ? r.mine.name : 'Venue'} gets ${r.partner.pct}% of new sales` : 'No venue share on this show') } catch (x) { toast(x.message, true) }
      busy(b, false);
    });
  }
  if (cur !== id) { cur = id; sd = null; renderCard(); loadCard().catch(() => {}) }
  const after = $('#keepcard2', app) || $('#camcard', app) || $('#repcard', app) || cr;
  if (card.previousElementSibling !== after || card.parentNode !== after.parentNode) after.after(card);
}
let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; sync() }) }).observe(app, { childList: true, subtree: true });
window.addEventListener('hashchange', () => queueMicrotask(sync));
sync();
