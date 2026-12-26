// The ticket itself. Right after someone gets in: "You're in", the ticket, and the ways back to the show (their calendar, a reminder, a friend); then it steps
// aside for the room, which has been opening behind it. "Your ticket" in the room opens the same screen again. Nothing here changes a ticket.
import { esc, money, toast, modal, busy, store, over, copy, billing } from './common.js';
import { showTime, setTimes } from './time.js';
import { ic } from './icons.js';
import { alertsOn, pushReady, needsApp } from './alerts.js';
import { inApp } from './app-mode.js';
import { textRow } from './textme.js';
import { nameBox, going, sign, bring, link as myLink, send, me, GOLD } from './list.js';

const native = () => typeof window.mtlNative === 'function', app = () => native() || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const iphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const link = s => `${location.origin}/watch/${encodeURIComponent(s.slug)}`, ics = s => '/api/calendar?a=ics&for=fan&slug=' + encodeURIComponent(s.slug);
export const reminded = slug => !!store.get('mtl:remind:' + slug);

/* ---------- the calendar: an iPhone opens the file by itself, everyone else picks theirs ---------- */
function google(s) {
  const st = Date.parse(s.startsAt || ''), sets = setTimes(s.startsAt, s.lineup || []).filter(x => x.b), end = sets.length ? Math.max(st + 9e5, ...sets.map(x => x.b)) : st + 72e5, z = ms => new Date(ms).toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: `${billing(s)[0]}, live on Manifest`, dates: `${z(st)}/${z(end)}`, details: `Your ticket is saved on your phone. Watch here: ${link(s)}`, location: link(s) });
}
const real = () => iphone() ? 'Safari' : 'your browser';
export function calendar(s) {
  if (inApp()) return modal(`<h3>Add to calendar</h3><p class="steel">${inApp()} opened this page in a browser of its own, and that one can’t reach your calendar. Open the show in ${real()} for that, or use Google Calendar.</p><div class="yn"><button type="button" class="btn block" data-cp>Copy the show’s link</button><a class="btn block" href="${esc(google(s))}" target="_blank" rel="noopener" data-close>Google Calendar</a></div>`,
    { onOpen: (m, close) => m.querySelector('[data-cp]').addEventListener('click', () => { close(); copy(link(s), `Copied. Paste it in ${real()}.`) }) });
  if (iphone() && !native()) { location.href = ics(s); return }
  modal(`<h3>Add to calendar</h3><p class="steel">${esc(showTime(s.startsAt).line)}. Apple and Outlook remind you an hour before, and again ten minutes before. Google Calendar uses your own reminder setting.</p><div class="yn">
    <a class="btn block" href="${esc(google(s))}" target="_blank" rel="noopener" data-close>Google Calendar</a><a class="btn block" href="${esc(ics(s))}" data-close>Apple or Outlook</a></div>`);
}

/* ---------- a reminder for this show. Gives back true once it's set ---------- */
export async function remind(W, b) {
  const s = W.show;
  // an iPhone's browser can't take alerts, but its calendar can do the reminding, right now
  if (needsApp() || !pushReady()) { if (iphone()) toast('Your calendar does the reminding on an iPhone: an hour before, and ten minutes before. Tap Add.'); calendar(s); return false }
  busy(b, true);
  try { if (await alertsOn({ slug: s.slug, remind: true })) { store.set('mtl:remind:' + s.slug, 1); toast('Done. You’ll get an alert 15 minutes before it starts.'); return true } }
  catch (e) { toast(e.message, true) }
  finally { busy(b, false) }
  return false;
}

/* ---------- inviting friends: someone on Social picks people there; anyone can simply send the show ---------- */
const social = () => { const b = document.createElement('button'); b.id = 'bringBtn'; b.hidden = true; document.body.append(b); b.click(); b.remove() };   // around.js opens the friends panel for it
export function invite(W) {
  const s = W.show; if ((store.get('mtl:me') || {}).tok && !W.gift) return social();
  modal(`<h3>Invite friends</h3><p class="steel">${s.free ? 'Send them the show. Their ticket is free too.' : 'Send them the show, or buy their tickets yourself.'}</p><div class="yn">
    <button type="button" class="btn primary block" data-send>Send the show</button>${!s.free && W.gift ? '<button type="button" class="btn block" data-gift>Buy tickets for friends</button>' : ''}
    <button type="button" class="btn block" data-soc>Watch together on Social</button></div>`, {
    onOpen: (sh, close) => { let url = link(s); myLink(s.slug).then(d => { url = d.url }).catch(() => { }); sh.addEventListener('click', async e => {
      const t = k => e.target.closest(`[data-${k}]`);
      if (t('gift')) { close(); W.gift() } else if (t('soc')) { close(); setTimeout(social, 30) }
      else if (t('send')) { close(); send(s, url) }
    }) }
  });
}

/* ---------- the ticket, as an object (.tk2: the same one as on the Tickets page) ---------- */
export function ticketHtml(W) {
  const s = W.show, t = showTime(s.startsAt), n = String((W.ticket || {}).pass || '').replace(/[^A-Za-z0-9]/g, '').slice(-6).toUpperCase(), me = W.fan(), tl = t.tile || { big: '', top: '' };
  return `<article class="tk2${W.vip() ? ' vip' : W.plus >= GOLD ? ' gold' : ''}${s.status === 'live' ? ' live' : ''}"><div class="tk2-seal" aria-hidden="true"><b>${esc(tl.big)}</b><span>${esc(tl.top.split(/,?\s+/).pop())}</span></div>
    <div class="tk2-body"><h3>${esc(billing(s)[0])}</h3><p>${s.status === 'live' ? 'On right now' : esc(t.short)}</p>${t.home && s.status !== 'live' ? `<p>${esc(t.home)}</p>` : ''}<p>${esc(me)}<em class="tk2-pl">${W.plus ? ` +${W.plus}` : ''}</em>${me ? ', ' : ''}${W.vip() ? 'VIP' : me ? 'virtual ticket' : 'Virtual ticket'}</p>${n ? `<p>No. ${esc(n)}</p>` : ''}</div></article>`;
}

let shown = null;
// fresh: right after getting it. up: it was an upgrade to VIP. A second one takes the place of the first
export function ticketScreen(W, { fresh = false, up = false } = {}) {
  if (shown) shown(true);
  const s = W.show, live = s.status === 'live', ended = s.status === 'ended', t = showTime(s.startsAt), quick = fresh && live, el = document.createElement('div'), hands = matchMedia('(pointer: coarse)').matches, plain = needsApp() || !pushReady();
  el.className = 'tkt' + (fresh ? ' new' : '') + (live || ended ? ' now' : ''); for (const [k, v] of [['role', 'dialog'], ['aria-modal', 'true'], ['aria-labelledby', 'tktH']]) el.setAttribute(k, v);
  const o = W.pass ? W.pass() : {}, paid = o.k === 'paid', dev = hands ? 'phone' : 'computer', app2 = inApp();   // paid: a ticket somebody bought, so it was emailed to them as well
  // whose ticket it is, and where it went: somebody who typed their address wrong sees it here
  const own = o.e ? `<p class="tkt-own">${paid ? `We emailed it to <b>${esc(o.e)}</b>.${(W.ticket || {}).paid ? ` You paid ${esc(money(W.ticket.paid))}.` : ''} <a href="/how-to-buy#refund" target="_blank" rel="noopener">Wrong address?</a>` : `It’s under <b>${esc(o.e)}</b>.`}${W.loose && W.loose() ? ` Your browser isn’t letting this site keep anything, so keep this page open${paid ? ', or open the ticket from your email' : ''}.` : ''}</p>` : '';
  const go = 'Go to the room', rem = () => reminded(s.slug) ? ic('check') + 'Reminder is set' : ic('bell') + 'Remind me';
  el.innerHTML = `<button type="button" class="tkt-x" aria-label="Close" data-go>${ic('close', 'alone')}</button><div class="tkt-i"><h1 id="tktH" tabindex="-1">${up ? 'You’re VIP' : fresh ? 'You’re in' : 'Your ticket'}</h1>${ticketHtml(W)}${own}
    <div class="tkt-d">${live || ended ? `<button type="button" class="btn primary block" data-go>${live ? 'Watch now' : go}</button>` : `<button type="button" class="btn primary block" data-story>${ic('share')}Share that you’re going</button>
      <div class="tkt-2"><button type="button" class="btn" data-cal>${ic('calendar')}${plain ? 'Add to calendar' : 'Calendar'}</button>${plain ? '' : `<button type="button" class="btn" data-rem>${rem()}</button>`}</div>${plain ? '<p class="fine">Your calendar reminds you an hour before, and again ten minutes before.</p>' : ''}<div class="tm" data-tm></div>
      <section class="tkt-n"><h2>Who’s going</h2><div id="tkWho"></div><div data-sg></div></section>
      <section class="tkt-n"><h2>Bring your people</h2><div class="brg" data-br><p>One moment.</p></div>${me() ? `<button type="button" class="btn block" data-inv>${ic('users')}Invite friends on Social</button>` : W.gift && !s.free ? '<button type="button" class="btn block" data-gift2>Buy tickets for friends</button>' : ''}</section>
      <section class="tkt-n"><h2>What happens next</h2><p>The show plays on this page, ${esc(when(t))}. The room is open already, so come in and say hi.${s.replay ? ' The replay is yours for 48 hours after the show.' : ''}</p><p>${app2 ? `${app2} opened this in a browser of its own, and your ticket is kept there. ${paid ? `To have it in ${real()}, open it from your email.` : `To have it in ${real()} too, take its link along.`}` : paid ? 'Open it from your email on any phone or computer, or tap “Already have a ticket?” on this page.' : `Your ticket is saved on this ${dev}. If it isn’t here when you come back, or you’re on another one, open this page, tap “Already have a ticket?” and ${s.free ? 'use the same email' : 'we email you a code'}.`}</p>${app2 && !paid || W.loose && W.loose() ? '<button type="button" class="btn block" data-mv>Copy my ticket’s link</button>' : ''}${hands && !app() && !app2 ? '<p><a href="/app#install">Get the app</a>, and your tickets are one tap away.</p>' : ''}</section>
      <button type="button" class="btn block" data-go>${go}</button>`}</div></div>`;
  let done = () => { }, timer = 0;
  const close = now => {
    if (!el.isConnected || el.classList.contains('bye')) return; clearTimeout(timer); done(); shown = null; document.documentElement.classList.remove('tkton');
    if (now === true || matchMedia('(prefers-reduced-motion: reduce)').matches) return el.remove(); el.classList.add('bye'); setTimeout(() => el.remove(), 260);
  };
  el.addEventListener('click', async e => {
    if (quick || e.target.closest('[data-go]')) return close(); const st = e.target.closest('[data-story]'); if (st) { if (st.disabled) return; st.disabled = true; return import('./storycard.js').then(m => m.storySheet(W)).catch(x => toast(x.message, true)).finally(() => setTimeout(() => { st.disabled = false }, 400)) } if (e.target.closest('[data-gift2]')) { close(); return W.gift() }
    const sg = e.target.closest('[data-sign]'); if (sg) { busy(sg, true); try { const f = el.querySelector('[data-sg] input'); if (f && !f.value.trim()) { busy(sg, false); return f.focus() } await sign(W, sg.dataset.sign === '1', f ? f.value.trim() : '') } catch (x) { busy(sg, false); toast(x.message, true) } return } if (e.target.closest('[data-cal]')) return calendar(s); if (e.target.closest('[data-inv]')) return invite(W);
    if (e.target.closest('[data-mv]')) return copy(`${link(s)}#ticket=${W.ticket.pass}`, `Copied. Paste it in ${real()}, and keep it to yourself.`);
    const r = e.target.closest('[data-rem]'); if (r && await remind(W, r)) r.innerHTML = rem();
  });
  // who's going, whether they're on it, and how many came with their link: three make this ticket gold
  const q = x => el.querySelector(x), gold = n => { W.plus = Math.max(W.plus || 0, n || 0); const k = q('.tk2'), pl = q('.tk2-pl'); if (k && W.plus >= GOLD) k.classList.add('gold'); if (pl && W.plus) pl.textContent = ` +${W.plus}` };
  const people = async () => {
    await W.here; await going(q('#tkWho'), W); const d = W.going, my = d && d.me, sg = q('[data-sg]'); if (!sg) return; sg.closest('section').hidden = !d || !d.on; if (my) gold(my.pl);
    sg.innerHTML = !d || !d.on || !my ? '' : my.on ? `<p class="fine">${my.see === 'friends' ? 'You’re on it. Only your friends see you, because your page is for friends.' : 'You’re on it.'}</p><button type="button" class="linkish" data-sign="0">Take my name off</button>` : `${nameBox(my, W.fan())}<button type="button" class="btn block" data-sign="1">Put my name on the list</button><p class="fine">${me() && ((me().me || {}).see || 'all') !== 'all' ? 'Only your friends will see you, because your page is for friends.' : `Everyone on this page sees ${me() ? 'your page’s name and picture' : my.n ? `“${esc(my.n)}”` : 'that name'}, and that you’re going. Nothing else.`}</p>`;
  };
  document.body.append(el); document.documentElement.classList.add('tkton'); done = over(el, close); shown = close;
  if (q('#tkWho')) { people(); const again = () => el.isConnected ? people() : removeEventListener('mtl:signed', again); addEventListener('mtl:signed', again);   // signed here, or on the list over it (list.js)
    if (q('[data-story]')) import('./storycard.js').then(m => m.warm(s)).catch(() => { });
    Promise.resolve(W.here).then(() => bring(q('[data-br]'), s)).then(d => { if (d) gold(d.pl); else if (d === undefined && q('[data-br]')) q('[data-br]').closest('section').hidden = q('[data-story]').hidden = true }) }
  if (quick) timer = setTimeout(close, 2600);   // the show is on: a look at the ticket, and in you go
  else if (!live && !ended) textRow(el.querySelector('[data-tm]'), s.slug);
  return close;
}
const when = t => { const at = String(t.at || '').replace(' ', '\u00a0'); return t.soon === 'Tonight' ? `tonight at ${at}` : t.soon === 'Today' ? `today at ${at}` : t.soon === 'Tomorrow' ? `tomorrow at ${at}` : t.day && t.soon !== 'Any minute' ? `on ${t.day} at ${at}` : 'any minute now' };
