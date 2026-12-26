// Joining a channel (/artist/HANDLE): a monthly membership with what you get, how to cancel, and your membership on another phone.
// The phone that joined keeps a token (mtl:mem:HANDLE); watch.js uses it to open that channel's shows. Back from Stripe it keeps the checkout's number
// (mtl:memwait:HANDLE) until the membership is really here, and asks again on every visit and whenever the signal is back. Server: lib/members.js, api/pay.js.
import { $, api, esc, money, toast, modal, busy, store, inIos, slip } from './common.js';
import { ic } from './icons.js';
import { fill, remember } from './whoami.js';

const MK = h => 'mtl:mem:' + h, WK = h => 'mtl:memwait:' + h, P = b => api('/api/pay', b), day = t => t ? new Date(t).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) : '';
let d = null, mine = null;
// a new membership is a digital purchase, which Apple only allows through its own checkout, so the iPhone app shows the button to members only
const words = (c, on) => !on && store.get(WK(c.handle)) ? ['Your membership is on its way', 'Your payment is still going through. It opens here by itself, and we email it to you too.'] : on ? ['You’re a member', 'Your perks, your next charge, and how to cancel.'] : [`Become a member, ${money(c.join.price)} a month`, 'Every regular show free, every replay, and a member tag in the chat.'];
export const joinRow = c => { const on = !!store.get(MK(c.handle)); if (!on && !store.get(WK(c.handle)) && !(c.join && !inIos())) return ''; const [t, s] = words(c, on); return `<div class="lrows"><button type="button" data-join><b>${t}</b><span>${s}</span></button></div>` };
const paint = () => { const el = document.getElementById('joinSec'); if (el) el.innerHTML = joinRow(d) };
const PERKS = [['ticket', 'Every regular show free', 'Your ticket opens by itself'], ['keep', 'Every replay', 'Watch shows back anytime while you’re a member'], ['chat', 'A member tag in the chat', 'So they know who shows up']];
const perks = `<ul class="mperks">${PERKS.map(([i, t, s]) => `<li>${ic(i)}<span><b>${t}</b><small>${s}</small></span></li>`).join('')}</ul>`;

function joinSheet() {
  modal(`<h3>Join ${esc(d.name)}</h3>${perks}<form id="jnf"><label class="field"><span>First name</span><input type="text" name="name" maxlength="30" autocomplete="given-name" required></label><label class="field"><span>Email</span><input type="email" name="email" autocomplete="email" autocapitalize="off" spellcheck="false" required></label>
    <p class="small" style="margin:2px 0 12px"><b>${money(d.join.price)} today, then ${money(d.join.price)} every month until you cancel.</b> Cancel anytime on this page. You keep your perks until the end of the month you paid for.</p>
    <button class="btn primary block">Join for ${money(d.join.price)} a month</button><p class="err" role="alert"></p><p class="fine" style="margin:6px 0 0">Secure checkout by Stripe. <a href="/terms#members">Terms</a></p></form><button type="button" class="linkish" data-else style="margin-top:6px">Already a member on another phone?</button>`, { onOpen: (sh, close) => {
    fill(sh.querySelector('#jnf')); sh.querySelector('#jnf').addEventListener('submit', async e => { e.preventDefault(); const f = e.target, b = f.querySelector('.btn'); if (slip(f.email)) return; remember(f); busy(b, true, 'Opening checkout…'); try { location.href = (await P({ a: 'join', handle: d.handle, email: f.email.value, name: f.name.value })).url } catch (x) { f.querySelector('.err').textContent = x.message; busy(b, false) } });
    sh.querySelector('[data-else]').addEventListener('click', () => { close(); otherSheet() });
  } });
}
function otherSheet() {
  modal(`<h3>Your membership on this phone</h3><p class="steel">Enter the email you joined with. We’ll send you a link that opens it here.</p><form id="olf"><label class="field"><span>Email</span><input type="email" name="email" autocomplete="email" required></label><button class="btn primary block">Send me the link</button><p class="err"></p></form>`, { onOpen: (sh, close) => { fill(sh.querySelector('#olf')); sh.querySelector('#olf').addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target, b = f.querySelector('button'); busy(b, true); try { await P({ a: 'memlink', handle: d.handle, email: f.email.value }); remember(f); close(); toast('If that email is a member, the link is on its way') } catch (x) { f.querySelector('.err').textContent = x.message; busy(b, false) }
  }) } });
}
async function memberSheet() {
  try { mine = await P({ a: 'member', tok: store.get(MK(d.handle)) }) } catch (e) { if (e.status !== 401) return toast(e.message, true); store.del(MK(d.handle)); toast(e.message, true); setTimeout(() => location.reload(), 1600); return }
  const m = mine;
  modal(`<h3>You’re a member of ${esc(d.name)}</h3>${perks}<p class="small steel" style="margin:0 0 14px">${m.cancel ? `Your membership ends ${esc(day(m.until))}. You won’t be charged again.` : `${money(m.price)} a month${m.until ? `. Your next charge is ${esc(day(m.until))}` : ''}.`}</p>
    <button type="button" class="btn block${m.cancel ? ' primary' : ''}" data-m="${m.cancel ? 'stay' : 'leave'}">${m.cancel ? 'Stay a member' : 'Cancel my membership'}</button>`, { onOpen: (sh, close) => sh.addEventListener('click', async e => {
    const b = e.target.closest('[data-m]'); if (!b) return; const stay = b.dataset.m === 'stay'; busy(b, true); try { const r = await P({ a: b.dataset.m, tok: store.get(MK(d.handle)) }); close(); toast(stay ? 'You’re staying. See you at the next show' : `Canceled. You have your perks until ${day(r.until)}`) } catch (x) { toast(x.message, true); busy(b, false) }
  }) });
}
// a paid checkout becomes the membership. The bank can take a minute, and the answer can get lost on the way: it's asked again until it's here
let timer = 0, asking = false, tries = 0;
async function arrive(save, said) {
  const k = WK(d.handle), w = store.get(k); if (!w || asking) return; asking = true; clearTimeout(timer); const again = ms => { timer = setTimeout(() => { if (document.hidden || navigator.onLine === false) return again(4000); arrive(save, true) }, ms) };
  try { const r = await P({ a: 'joined', session: w.cs }); store.del(k); if (r.handle !== d.handle) store.del(WK(r.handle)); save(r, r.tok); toast(`You’re a member of ${r.name}. Welcome in`) }
  catch (e) {
    if (e.status === 403 || e.status === 404 || (e.status === 402 && Date.now() - w.at > 864e5)) { store.del(k); paint(); toast(e.message, true) }   // that payment never came through
    else { tries++; paint(); if (!said || tries === 4) toast(e.status === 0 ? 'No signal right now. Your payment is safe, and your membership opens here when you’re back.' : 'Your bank is taking a moment. Your membership opens here by itself.'); again(tries < 8 ? 2500 : 15e3) }
  } finally { asking = false }
}
export async function wireJoin(c) {
  d = c; document.addEventListener('click', e => { if (e.target.closest('[data-join]')) store.get(MK(d.handle)) ? memberSheet() : store.get(WK(d.handle)) ? arrive(save) : joinSheet() });
  const q = new URLSearchParams(location.search), cs = q.get('joined'), link = /^#member=(.+)$/.exec(location.hash), clean = () => history.replaceState(null, '', location.pathname), save = (r, tok) => { store.set(MK(r.handle), tok); if (r.handle === d.handle) paint(); mine = r };
  for (const ev of ['online', 'visibilitychange']) (ev === 'online' ? window : document).addEventListener(ev, () => { if (!document.hidden) arrive(save, true) });
  if (cs) { store.set(WK(d.handle), { cs, at: Date.now() }); clean(); paint(); arrive(save) }
  else if (!link && store.get(WK(d.handle))) arrive(save, true);
  if (link) { const tok = decodeURIComponent(link[1]); clean(); try { save(await P({ a: 'member', tok }), tok); store.del(WK(d.handle)); toast('Your membership is on this phone now') } catch (e) { toast(e.message, true) } }
  else if (q.get('join') && d.join && !inIos()) { clean(); if (!store.get(MK(d.handle)) && !store.get(WK(d.handle))) joinSheet() }
}
