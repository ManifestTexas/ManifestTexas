// Venue partners and instant cash-outs, in the control room.
//   /admin#venues   add venues, text them their payouts link, see what each has earned and is owed, every instant cash-out with the fee you made, and
//                   the one-time payouts setup. It draws itself there, next to the menu admin.js draws.
//   a show's page   the Venue partner card: which venue gets a share of this show, and how much
import { $, api, esc, money, toast, store, busy, copy, when, modal } from './common.js';
import { ic } from './icons.js';
import { ask, menu, plural, DOTS } from './sheets.js';

const app = $('#app');
const P = body => api('/api/payouts', { a: 'admin', ...body }, { headers: { authorization: 'Bearer ' + store.get('mtl:admin') } });
const PAY = { ready: 'Payouts on', started: 'Setting up payouts', none: 'No payouts yet' };

/* ---------- the Venues screen ---------- */
const isVn = () => location.hash === '#venues';
let view = null, data = null, failed = '';
function venueRow(v) {
  const st = v.off ? 'Paused' : v.owed ? `Owed ${money(v.owed)}` : PAY[v.payouts] || PAY.none;
  return `<div class='ln'><div class='g'><span class='n'>${esc(v.name)}</span><small${!v.off && v.owed ? " class='hot'" : ''}>${esc([st, v.share ? `gets ${v.share}%` : '', v.city].filter(Boolean).join(', '))}</small><small>${esc([v.shows ? `${plural(v.shows, 'show')}, ${money(v.earned)} earned` : 'No shows yet', v.payouts === 'started' && v.due ? `Stripe needs ${plural(v.due, 'more thing')} from them` : ''].filter(Boolean).join('. '))}</small></div>
    ${v.owed && v.payouts === 'ready' && !v.off ? `<button type='button' class='btn sm' data-vpay='${v.id}'>Send it</button>` : ''}<button type='button' class='btn ic1' data-vmore='${v.id}' aria-haspopup='menu' aria-expanded='false' aria-label='More for ${esc(v.name)}'>${DOTS}</button></div>`;
}
function render() {
  if (!view) return;
  const top = `<div class='pagehead'><h1>Venues</h1><button type='button' class='btn primary' data-vadd>${ic('plus')}Add a venue</button><p>Give a venue a share of what a show there sells. They set up Stripe once from their own link, then cash out whenever they want.</p></div>`;
  if (!data) { view.innerHTML = top + (failed ? `<div class='empty'>${esc(failed)}</div>` : `<div class='empty ld' style='min-height:220px'></div>`); return }
  const d = data, c = d.cash, todo = (ok, t, s, btn = '') => `<div class='ln'>${ic(ok === true ? 'done' : ok === false ? 'alert' : 'todo')}<div class='g'><b>${t}</b><small>${s}</small></div>${btn}</div>`;
  view.innerHTML = `${top}${d.venues.length ? `<div class='lns'>${d.venues.map(venueRow).join('')}</div>` : `<div class='empty'>No venues yet. Add the first one, then pick it on a show’s page.</div>`}
    <section class='sec'><h2>Instant cash-outs</h2><p class='sub' style='margin-top:0'>Artists, their teams and venues can move their money to a card in minutes, for a small fee you set.</p>
      ${c.count ? `<div class='kpis'><div class='kpi'><b>${c.count}</b><span>Cash-outs</span></div><div class='kpi'><b>${esc(money(c.amount))}</b><span>Sent</span></div><div class='kpi'><b>${esc(money(c.fees))}</b><span>Your fees</span></div></div>
      <details class='fold'><summary>Latest cash-outs</summary><div class='in'><div class='lns'>${c.list.slice(0, 25).map(x => `<div class='ln'><div class='g'><b>${esc(x.name || x.id)}</b><small>${esc([x.kind === 'venue' ? 'Venue' : x.kind === 'team' ? 'Manager or agent' : 'Artist', when(new Date(x.at).toISOString()), 'to ' + x.to].join(', '))}</small></div><span class='amt'>${esc(money(x.amount))}<small>${esc(money(x.fee))} fee</small></span></div>`).join('')}</div></div></details>` : `<p class='sub'>None yet.</p>`}</section>
    <section class='sec'><h2>Turn payouts on, once</h2>${d.payments ? '' : `<p class='err'>Card payments are off. Add the Stripe key in Setup first.</p>`}<div class='lns'>
      ${todo(d.hook, d.hook ? 'Payment alerts from Stripe are on' : 'Payment alerts from Stripe are off', 'So every sale counts and venues get paid, even if a fan closes the page before coming back.', d.hook ? '' : `<button type='button' class='btn sm' data-hook>Turn on</button>`)}
      ${todo(null, 'Set your cash-out fee', `${esc(d.suggestedFee)} is what Stripe suggests.${c.count && !c.fees ? ' It isn’t on yet: cash-outs so far were free to them, and you paid Stripe’s 1%.' : ''}`, `<a class='btn sm' href='${esc(d.pricingUrl)}' target='_blank' rel='noopener'>Open Stripe</a>`)}
      ${todo(null, 'Let people add a debit card', 'Most instant cash-outs need one. In Stripe, turn on Allow debit cards.', `<a class='btn sm' href='${esc(d.cardsUrl)}' target='_blank' rel='noopener'>Open Stripe</a>`)}</div></section>`;
}
let loading = null;
const load = () => loading ||= P({ do: 'list' }).then(r => { data = r; failed = '' }).catch(e => { failed = e.message }).finally(() => { loading = null; render() });
function edit(v) {
  modal(`<h2>${v ? 'Edit ' + esc(v.name) : 'Add a venue'}</h2><form id='vform' style='margin-top:18px'>
      <label class='field'><span>Venue name</span><input type='text' name='name' maxlength='80' required value='${esc(v ? v.name : '')}'></label>
      <div class='grid2'><label class='field'><span>City</span><input type='text' name='city' maxlength='60' value='${esc(v ? v.city : '')}'></label><label class='field'><span>Who to talk to</span><input type='text' name='contact' maxlength='60' value='${esc(v ? v.contact : '')}'></label></div>
      <label class='field'><span>Their email, for Stripe</span><input name='email' type='email' value='${esc(v ? v.email : '')}'></label>
      <label class='field'><span>Their usual share</span><span class='pre end'><input name='share' type='number' min='0' max='${data ? data.shareMax : 90}' step='1' inputmode='numeric' placeholder='30' value='${v && v.share ? v.share : ''}'><i>%</i></span><small>You can change it on each show.</small></label>
      <div class='acts'><button class='btn primary'>${v ? 'Save' : 'Add the venue'}</button></div><p class='err' role='alert'></p></form>`, {
    onOpen: (sh, close) => sh.querySelector('#vform').addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target, b = f.querySelector('button'), body = Object.fromEntries(new FormData(f)); busy(b, true);
      try { const r = await P({ do: 'save', id: v ? v.id : undefined, ...body }); close(); if (r.link) copy(location.origin + r.link, `${body.name} is in. Their payouts link is copied: text it to them.`); else toast('Saved'); await load() } catch (x) { f.querySelector('.err').textContent = x.message; busy(b, false) }
    })
  });
}
async function act(b, body, after) { busy(b, true); try { await after(await P(body)) } catch (x) { toast(x.message, true) } busy(b, false) }
function onClick(e) {
  const t = e.target.closest('button'); if (!t || !data) return;
  if (t.dataset.vadd !== undefined) return edit();
  if (t.dataset.hook !== undefined) return act(t, { do: 'hook' }, async () => { toast('Payment alerts are on'); await load() });
  if (t.dataset.vpay) return act(t, { do: 'pay', id: t.dataset.vpay }, async r => { toast(r.sent ? `Sent ${plural(r.sent, 'payment')}` : 'Nothing could be sent yet. Their sales may still be clearing.'); await load() });
  const v = data.venues.find(x => x.id === t.dataset.vmore); if (!v) return;
  menu(t, [
    { i: 'link', t: 'Copy their payouts link', s: 'Text it to them. It’s theirs only.', on: () => act(null, { do: 'link', id: v.id }, r => copy(location.origin + r.link, `Link for ${r.name} copied`)) },
    { i: 'edit', t: 'Edit', on: () => edit(v) },
    { i: 'repeat', t: 'Make a new link', s: 'The old one stops working', on: async () => { if (await ask({ title: `A new link for ${v.name}?`, text: 'The old link stops working right away.', yes: 'Make a new link', kind: 'quiet' })) act(null, { do: 'link', id: v.id, fresh: true }, r => copy(location.origin + r.link, `New link for ${r.name} copied. The old one is off.`)) } },
    { i: v.off ? 'play' : 'pause', t: v.off ? 'Turn their share back on' : 'Pause their share', s: v.off ? '' : 'New sales stop giving them a cut', on: () => act(null, { do: 'pause', id: v.id, off: !v.off }, async r => { toast(r.off ? 'Paused' : 'Back on'); await load() }) }
  ], { title: v.name });
}

/* ---------- the card on a show's page ---------- */
let card = null, cur = null, sd = null;
const showIdNow = () => { const m = /^#show[/]([A-Za-z0-9_-]+)$/.exec(location.hash); return m ? m[1] : null };
function renderCard() {
  if (!card) return;
  if (!sd) { card.innerHTML = `<h2>Venue partner</h2><div class='empty ld'></div>`; return }
  const d = sd, p = d.partner, m = d.mine; card.dataset.sum = p ? `${m ? m.name : 'On'}, ${p.pct}%` : '';
  card.innerHTML = `<h2>Venue partner</h2><p class='sub'>They get this share of every ticket, replay${d.dj ? '' : ' and tip'} for this show, sent as each sale clears.${d.dj ? ' It comes out of the artist’s part. Tips stay with the artist.' : ''}</p>
    ${m ? `<div class='kpis'><div class='kpi'><b>${esc(money(m.earned))}</b><span>${esc(m.name)}’s share</span></div><div class='kpi'><b>${esc(money(m.paid))}</b><span>Sent</span></div><div class='kpi'><b>${esc(money(m.owed))}</b><span>Waiting</span></div></div>${m.payouts !== 'ready' ? `<p class='fine'>${esc(m.name)} hasn’t finished setting up payouts, so their share waits until they do.</p>` : ''}` : ''}
    ${d.venues.length ? `<form id='vpform' style='margin-top:18px'><div class='grid2 vp'><label class='field'><span>Venue</span><select name='venue'><option value=''>No venue share</option>${d.venues.map(v => `<option value='${esc(v.id)}' data-share='${v.share}' ${p && p.id === v.id ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>
      <label class='field'><span>Share</span><span class='pre end'><input name='pct' type='number' min='0' max='${d.shareMax}' step='1' inputmode='numeric' value='${p ? p.pct : ''}'><i>%</i></span></label></div>
      <button class='btn sm primary'>Save</button><p class='fine' style='margin-top:12px'>It counts for new sales. Sales already made keep the share they had.</p></form>`
    : `<p class='sub'>No venues yet. Add one under <a class='linkish' href='#venues'>Venues</a>.</p>`}`;
}
async function loadCard(body = {}) {
  const id = cur;
  try { const r = await P({ do: 'show', id, ...body }); if (id === cur) { sd = r; renderCard() } return r }
  catch (e) { if (id === cur && card) card.innerHTML = `<h2>Venue partner</h2><p class='err'>${esc(e.message)}</p>`; throw e }
}

/* ---------- keep everything in place as admin.js redraws ---------- */
function sync() {
  const nav = !location.pathname.startsWith('/studio') && store.get('mtl:admin') ? $('.snav', app) : null;
  if (isVn() && nav) {
    if (nav.nextElementSibling && nav.nextElementSibling.classList.contains('ld')) nav.nextElementSibling.remove();
    if (!view) { view = document.createElement('div'); view.id = 'vnview'; view.addEventListener('click', onClick); render(); load() }
    if (view.previousElementSibling !== nav || view.parentNode !== app) nav.after(view);
  } else if (view) { view.remove(); view = null; data = null }
  const id = showIdNow(), cr = $('#cr', app);
  if (!id || !cr) { if (card && card.isConnected) card.remove(); return }
  if (!card) {
    card = document.createElement('section'); card.id = 'vpshow'; card.className = 'card';
    card.addEventListener('change', e => { if (e.target.name === 'venue') { const o = e.target.selectedOptions[0], pct = card.querySelector('[name=pct]'); if (pct && o && o.value) pct.value = o.dataset.share || ''; else if (pct) pct.value = '' } });
    card.addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target, b = f.querySelector('button'); busy(b, true);
      try { const r = await loadCard({ set: true, venue: f.venue.value, pct: f.pct.value }); toast(r.partner ? `${r.mine ? r.mine.name : 'The venue'} gets ${r.partner.pct}% of new sales` : 'No venue share on this show') } catch (x) { toast(x.message, true) }
      busy(b, false);
    });
  }
  if (cur !== id) { cur = id; sd = null; renderCard(); loadCard().catch(() => { }) }
  const after = $('#keepcard2', app) || $('#camcard', app) || $('#repcard', app) || cr;
  if (card.previousElementSibling !== after || card.parentNode !== after.parentNode) after.after(card);
}
let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; sync() }) }).observe(app, { childList: true, subtree: true });
window.addEventListener('hashchange', () => queueMicrotask(sync));
sync();
