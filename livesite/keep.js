// Keep the show: the replay for good, every crowd cam angle and the full show to download. watch.js and showroom.js give it a place:
//   keepReturn(W)      coming back from paying (?kept=)
//   gateKeep(W, gate)  the ticket page of a show that's over: buy it to keep, without having had a ticket
//   mountKeep(W, el)   in the room: the offer, or what keeping it gives you
//   locked(W, card)    in the picture's place, once the free replay has ended
import { $, api, esc, money, toast, store, busy, inIos } from './common.js';
import { ic } from './icons.js';

const PERKS = 'the replay for good, every crowd cam angle, and the full show to download', Up = s => s[0].toUpperCase() + s.slice(1), wait = ms => new Promise(r => setTimeout(r, ms));
const ask = (W, d, body = {}) => api('/api/public', { a: 'keep', do: d, slug: W.slug, pass: W.ticket ? W.ticket.pass : undefined, ...body }, W.isHost() ? { headers: { 'x-admin': W.host } } : {});
// the price a fan pays (with the streaming fee, except in the iPhone app, where Apple sets it)
const one = st => inIos() ? st.base : st.price, both = st => inIos() ? st.baseTotal : st.total, fee = (all, base) => all > base ? `Includes a ${money(all - base)} streaming fee.` : '';

/* ---------- coming back from paying: the receipt stays on the phone until the show is kept ---------- */
export async function keepReturn(W) {
  const K = 'mtl:kept:' + W.slug, u = new URL(location.href), cs = u.searchParams.get('kept');
  if (cs) { store.set(K, { s: cs, at: Date.now() }); u.searchParams.delete('kept'); history.replaceState(history.state, '', u.pathname + u.search + u.hash) }
  const due = store.get(K) || (cs ? { s: cs, at: Date.now() } : null); if (!due || !due.s || Date.now() - due.at > 14 * 864e5) { store.del(K); return false }
  const claim = async tries => {
    for (let n = 0; n < tries; n++) {
      try { W.save(await ask(W, 'claim', { pass: undefined, session: due.s })); store.del(K); return true }
      catch (e) { if (e.status >= 400 && e.status < 500 && ![402, 408, 429].includes(e.status)) { store.del(K); toast(e.message, true); return false } if (n + 1 < tries) await wait(Math.min(30000, 2200 * 1.4 ** n)) }
    }
    return null;
  };
  const r = await claim(3); if (r) { toast('It’s yours to keep.'); return true } if (r === false) return false;
  toast('You’ve paid. Your show opens as soon as the signal is back.'); claim(14).then(ok => { if (ok) location.reload() }); return false;
}

/* ---------- in the room ---------- */
function left(iso) { const ms = Date.parse(iso) - Date.now(); if (!(ms > 0)) return ''; const h = Math.floor(ms / 36e5), m = Math.floor(ms % 36e5 / 6e4); return h ? `${h} h ${m} min` : `${m} min` }
function html(st) {
  const over = st.status === 'ended'; if (st.host) return '';
  if (st.kept) return `<div class="xr"><b>${over ? 'Yours to keep' : 'You’re keeping this show'}</b><p>${over ? `Watch it anytime, with every crowd cam angle.` : `After it ends: ${PERKS}.`}${st.vip ? ' It comes with your ticket.' : ''}</p>
    ${over && st.recorded ? `<button class="btn" type="button" data-kdl>${ic('down')}Download the full show</button><p class="fine">The first download takes a few minutes to get ready. Please don’t repost it without the artist’s OK.</p>` : ''}</div>`;
  if (!st.offer || !st.ticket) return '';
  const when = st.member ? 'You can watch this replay for as long as you’re a member.' : st.status !== 'ended' ? `Your ticket’s replay lasts ${st.freeHours} hours after the show.` : st.freeOpen ? `Your free replay ends in <span data-kleft>${esc(left(st.freeUntil))}</span>.` : 'Your free replay has ended.';
  return `<div class="xr"><b>Keep the show</b><p>${when} Keep it and you get ${PERKS}.</p><button class="btn" type="button" data-kbuy>Keep the show, ${money(one(st))}</button>${one(st) > st.base ? `<p class="fine">${fee(one(st), st.base)}</p>` : ''}</div>`;
}
async function buy(W, b, extra) { busy(b, true, 'Opening checkout…'); try { location.href = (await ask(W, 'checkout', extra)).url } catch (e) { toast(e.message, true); busy(b, false) } }
async function download(W, b) {
  busy(b, true, 'Getting your file…');
  try { const r = await ask(W, 'download'); busy(b, false); if (r.url) { location.href = r.url; return } toast('Your file is being made. A long show takes a few minutes. Tap Download again soon.') } catch (e) { toast(e.message, true); busy(b, false) }
}
export async function mountKeep(W, el) {
  if (!el) return; let st; try { st = await ask(W, 'status') } catch { return } if (!el.isConnected) return;
  const h = html(st); if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h }
  el.onclick = e => { const b = e.target.closest('[data-kbuy]'), d = e.target.closest('[data-kdl]'); if (b) buy(W, b); else if (d) download(W, d) };
  clearInterval(el.mtlT); if ($('[data-kleft]', el)) el.mtlT = setInterval(() => { const t = $('[data-kleft]', el); if (!t || !el.isConnected) return clearInterval(el.mtlT); const l = left(st.freeUntil); if (l) t.textContent = l; else mountKeep(W, el) }, 30000);
}
export async function locked(W, box) {
  let st = null; try { st = await ask(W, 'status') } catch { } if (!box.isConnected) return;
  box.innerHTML = `<h2>Your free replay is over</h2><p>${st && st.offer ? 'Keep the show, and watch it anytime.' : 'Thanks for being here.'}</p>${st && st.offer ? `<button class="btn primary" type="button">Keep it, ${money(one(st))}</button>` : ''}`;
  const b = $('button', box); if (b) b.addEventListener('click', () => buy(W, b));
}

/* ---------- no ticket on this phone, and the show is over ---------- */
// In the first 48 hours a ticket still plays the replay; after that the only thing to buy is the show itself.
export async function gateKeep(W, g) {
  let st; try { st = await ask(W, 'status') } catch { return } const f = $('#buy', g); if (!f || !f.isConnected || !st.offer || st.status !== 'ended') return;
  const say = st.freeOpen && left(st.freeUntil) && $('.tone p, [data-tier=ga] .perks', f); if (say) say.textContent = `${say.textContent.trim()} A ticket plays it for another ${left(st.freeUntil)}.`;   // nobody pays for a replay without knowing it ends
  // after that the show itself is what's for sale: said on the page, with its price and what it is, not only on the button
  if (!st.freeOpen && $('.tone', f)) $('.tone', f).innerHTML = `<h2>Keep the show</h2><b>${esc(money(both(st)))}</b><p>The free replay is over. Keep the show, and you get ${PERKS}. ${fee(both(st), st.baseTotal)}</p>`;
  const main = $('#buyBtn', f), only = !st.freeOpen && !$('[data-tier=vip]', f), b = document.createElement('button'), p = document.createElement('p');
  b.type = 'button'; b.id = 'keepBuy'; b.className = 'btn block' + (only ? ' primary' : ''); b.textContent = `Keep the show, ${money(both(st))}`; p.className = 'fine'; p.id = 'keepinfo'; p.textContent = `${st.freeOpen ? `${Up(PERKS)}. ${fee(both(st), st.baseTotal)} ` : ''}Had a ticket? Open it first with “Already have a ticket?”, and keeping it is ${money(one(st))}.`;
  b.addEventListener('click', () => { const err = $('#buyErr', f); err.textContent = ''; if (!f.email.value.trim() || !f.email.checkValidity()) { err.textContent = 'Check your email address.'; return f.email.focus() } buy(W, b, { email: f.email.value, name: f.name.value }) });
  if (!st.freeOpen) { const ga = $('[data-tier=ga]', f), vip = $('button[data-tier=vip]', f); if (ga && !ga.matches('.tone')) ga.hidden = true; if (vip) vip.click(); if (only) { main.hidden = true; const n = $('#nypField', f); if (n) n.hidden = true; g.keep = { price: money(both(st)), what: 'Keep the show' }; if (g.relabel) g.relabel(b) } }
  main.after(b, p);
}
