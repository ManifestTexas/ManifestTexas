// A show's page (/watch/SLUG), up to the moment you're in: the flyer, the ticket, coming back from paying, guest codes. Then showroom.js takes over (the
// video, the chat, the crowd) with ticket.js in between ("You're in"). W is what they share: the show, this phone's ticket, and who it belongs to.
import { $, $$, api, esc, money, billing, toast, modal, busy, share, store, deviceId, every, allIn, feeOn, onBack, toCome, VIP } from './common.js';
import { showTime, day as dayOf } from './time.js';
import { ic } from './icons.js';
import { mark, upNext, fanInfo } from './upnext.js';
import { mountSets, countdown } from './lineup.js';
import { chanRow, wireFollow } from './follow.js';
import { fill, remember } from './whoami.js';
import { going, invited, arrived, face, me } from './list.js';
import { mood } from './mood.js';

const app = $('#app'), html = document.documentElement, q = new URLSearchParams(location.search), slug = window.mtlSlug || '';   // watch.html tidies the address first
const PK = 'mtl:pass:' + slug, OLD = 'mtl:pass0:' + slug, PAY = 'mtl:paid:' + slug, CO = 'mtl:co:' + slug, HELP = '/how-to-buy#refund', NM = 'mtl:name:' + slug, wait = ms => new Promise(r => setTimeout(r, ms));
// a show that isn't up yet opens for the control room, or its own channel, signed in
const getShow = () => { const t = W.host || (FAN ? null : store.get('mtl:dj')); return api(`/api/public?a=show&slug=${encodeURIComponent(slug)}${t ? '&preview=1&t=' + Date.now() : ''}`, undefined, t ? { headers: { authorization: 'Bearer ' + t } } : {}) };

// ?fan=1: Manifest's own login looking at the page the way a fan does, tickets and all (the Tickets button in showroom.js)
const FAN = q.has('fan');
const W = {
  slug, dev: deviceId(), s0: null, get show() { return this.s0 }, set show(s) { if (s && !VIP) s.vip = null; this.s0 = s },   // one ticket per show while VIP is off (common.js)
  ticket: store.get(PK) || window.mtlTicket || null, host: FAN ? null : store.get('mtl:admin'),   // ticket: { pass, tier, name }. host: Manifest's own login can watch without one
  isHost: () => !!W.host && !W.ticket, vip: () => VIP && !!W.ticket && W.ticket.tier === 'vip',
  name: () => billing(W.show)[0], sub: () => { const s = billing(W.show)[1]; return /\bpresents?\b/i.test(s) ? '' : s },
  fan: () => store.get(NM) || String((W.ticket || {}).name || '').split(' ')[0] || '', call: n => store.set(NM, String(n).trim().slice(0, 30)),
  // a browser that keeps nothing (cookies blocked, or no room left) gets the ticket in the page's address, so a reload doesn't lose it (watch.html reads it there)
  save(r) {
    W.ticket = { pass: r.pass, tier: r.tier, name: r.name || '', ...(r.paid ? { paid: r.paid } : {}) }; store.set(PK, W.ticket); if (r.gifts) store.set('mtl:gifts:' + slug, [...new Set([...(store.get('mtl:gifts:' + slug, []) || []), ...r.gifts])]);
    if ((store.get(PK) || {}).pass !== r.pass) history.replaceState(history.state, '', location.pathname + location.search + '#ticket=' + r.pass);
  },
  loose: () => !!W.ticket && (store.get(PK) || {}).pass !== W.ticket.pass,
  pass: () => { try { return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(W.ticket.pass.split('.')[0].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))) } catch { return {} } },   // what's written in the ticket: e the email, k how they got it, n the name
  lose(why) {   // the server says no to this ticket. If a link just put it in the place of another one, that one is back
    const old = store.get(OLD), bad = (W.ticket || {}).pass; store.del(OLD); store.del(PK); if (old && old.pass && bad && old.pass !== bad) { store.set(PK, old); return location.reload() }
    W.ticket = null; if (W.host) { store.del('mtl:admin'); W.host = null } gate(why || 'Your ticket needs to be opened again.').then(() => { const n = $('.gnote', app); if (n) scrollTo(0, Math.max(0, n.getBoundingClientRect().top + scrollY - 260)) });   // why, on the first screen
  },
  async refresh() { W.show = (await getShow()).show; document.title = `${W.name()} · Manifest Live`; mark(W.show); return W.show }
};
// every price here is what the fan pays in all: the ticket plus the streaming fee, which is said underneath
const all = c => money(allIn(c, W.show.ff)), least = () => Math.max(W.show.ga.price, 100), feeSay = c => { const f = feeOn(c, W.show.ff); return f ? `Includes a ${money(f)} streaming fee.` : '' };
const clean = (...k) => { const u = new URL(location.href); (k.length ? k : [...u.searchParams.keys()]).forEach(x => u.searchParams.delete(x)); history.replaceState(history.state, '', u.pathname + u.search + u.hash) };

/* ---------- opening the page ---------- */
async function init() {
  if (!slug) return missing('Pick a show', 'This address doesn’t say which one.');
  creator(); const paid = q.get('paid'), tip = q.get('tip'), code = q.get('code'), pass = q.get('pass'), by = String(q.get('by') || '').toUpperCase();
  if (/^[A-Z0-9]{7}$/.test(by) && !W.ticket && by !== store.get('mtl:my:' + slug)) store.set('mtl:by:' + slug, { c: by, at: Date.now() });   // a friend sent them (list.js): whoever it was gets the plus when the ticket's here
  if (paid) store.set(PAY, { s: paid, at: Date.now() });   // the receipt stays on this phone until the ticket does
  if (pass) { if (W.ticket && W.ticket.pass !== pass) store.set(OLD, W.ticket); W.ticket = { pass, tier: 'ga', name: '' }; try { const o = JSON.parse(atob(pass.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))); W.ticket.tier = o.t; W.ticket.name = o.n } catch { } store.set(PK, W.ticket) }
  if (paid || tip || pass || code || by) clean('paid', 'tip', 'pass', 'code', 'by');
  justPaid();
  const due = store.get(PAY), owed = paid || (due && due.s && Date.now() - due.at < 14 * 864e5 ? due.s : '');   // paid first: some browsers keep nothing
  if (owed && !W.ticket) { paying(); if (window.mtlShow) window.mtlShow.then(r => { if (r && r.ok && !W.show) { W.show = r.data.show; if (!W.ticket) paying() } }); return collect(owed) }
  if (!await open()) return;
  if (q.get('kept') || store.get('mtl:kept:' + slug)) { const k = await import('./keep.js'); if (await k.keepReturn(W)) W.fresh = 1 }
  if (!W.ticket && !W.host) await memberIn();
  if (!W.host && !(FAN && store.get('mtl:admin'))) api('/api/pay', { a: 'visit', slug, d: W.dev }).catch(() => { });   // counts how many people opened this page, one per device
  if (W.ticket || W.host) enter(); else gate();
  if (owed) collect(owed, true);
  if (tip && W.ticket) tipped(tip);
  if (code && !W.ticket) codeSheet(code); else comeBack();
  if (!W.ticket && !W.host && me()) mineHere(); unsure();
}
// They went to the payment page from here and there's no word of it since: they went back without paying, or they paid and the way back got lost (no signal, the tab
// closed). Asked quietly. Paid means they're in
async function unsure() {
  const c = store.get(CO); if (W.ticket || W.host || collecting || !c || !c.s) return; if (Date.now() - c.at > 2 * 864e5) return store.del(CO);
  try { const r = await api('/api/public', { a: 'claim', slug, session: c.s }); if (W.ticket || collecting) return; store.del(CO); landed(r); enter({ fresh: true }) }
  catch (e) { if (e.data && e.data.lost) { store.del(CO); return missing('Your money comes back', e.message) } if (e.status === 402 && e.data && !e.data.open && !W.ticket) { store.set(PAY, { s: c.s, at: Date.now() }); store.del(CO); return collect(c.s) } if (e.status >= 400 && e.status < 500 && ![402, 408, 429].includes(e.status)) store.del(CO) }
}
// a ticket just paid for. If the show got a new address in the meantime, the ticket goes there with them
function landed(r) { W.save(r); store.del(PAY); store.del(CO); if (r.slug && r.slug !== slug) goTo(r.slug) }
function goTo(to) { const T = W.ticket, k = 'mtl:pass:' + to; if (T) { if (!store.get(k)) store.set(k, T); store.del(PK) } location.replace('/watch/' + encodeURIComponent(to) + location.search + (T && !store.get(k) ? '#ticket=' + T.pass : '')) }
// signed in to Social, with a ticket they got on another phone: it's simply here. Asked for once in a while, and it never sends an email
async function mineHere() {
  const k = 'mtl:mine:' + slug; try { if (Date.now() - (+sessionStorage.getItem(k) || 0) < 6e5) return; sessionStorage.setItem(k, Date.now()) } catch { }
  try { const F = await finder(), t = (await api('/api/public', { a: 'mytickets' }, F.signed())).tickets.find(x => x.slug === slug); if (t && !W.ticket) opened(t) } catch { }
}
// the show itself. The page asks for it in its head, before any script loads; a weak signal gets a second try, and a way to try again
async function open() {
  let e = null, first = window.mtlShow && await window.mtlShow; window.mtlShow = null;
  if (first && first.ok) W.show = first.data.show;
  else if (first && first.status === 404) e = first;
  else for (let i = 0; i < 2 && !W.show; i++) { try { W.show = (await getShow()).show; e = null } catch (x) { e = x; if (x.status === 404) break; if (!i) await wait(1200) } }
  if (W.show) { document.title = `${W.name()} · Manifest Live`; mark(W.show); const t = $('#topTitle'); if (t) t.textContent = W.name(); return true }
  if (e && (e.status === 404 || e.status === 400)) isGone((e.data || {}).gone);
  else missing('That didn’t load', e && e.status >= 500 ? 'Something’s wrong on our side, not yours. This page tries again by itself.' : `${W.ticket ? 'Your ticket is safe. ' : ''}Check your signal. This page tries again by itself.`, true);
  return false;
}
// The show isn't there. Whoever has a ticket reads what happened to it, and what happens with their money, in the words of the terms (pages/terms.html).
// g, from lib/tell.js: { to } a new address, or { n, at, st: canceled | hidden | gone }
function isGone(g) {
  if (g && g.to) return goTo(g.to); const t = W.ticket, k = t ? W.pass().k || 'paid' : '', it = g ? g.n : 'This show', on = g && g.at ? dayOf(g.at) : '', st = g ? g.st : 'gone';
  if (!t && st !== 'canceled') return missing('No show here', 'It may have moved, or the address is missing a letter.');
  const back = ['paid', 'keep'].includes(k), money2 = !t ? 'If you had a ticket and paid for it, email us, and you get back everything you paid.' : k === 'gift' ? 'Your ticket was a gift, so the money goes back to whoever paid for it.' : back ? `${st === 'canceled' ? 'Email us' : st === 'hidden' ? 'If it’s canceled, email us' : 'If it didn’t stream, email us'}, and you get back everything you paid, the streaming fee included.` : k === 'rsvp' ? 'Your ticket was free, so there’s nothing you have to do.' : '';
  missing(st === 'canceled' ? `${it} is canceled` : st === 'hidden' ? `${it} isn’t up right now` : `${it} is off the site`,
    `${st === 'canceled' ? on ? `It was on ${on}. ` : '' : st === 'hidden' ? `Its page is down for now. Your ticket${on ? ` for ${on}` : ''} is safe. If the show comes back, it opens right here. ` : `${on ? `It was on ${on}, and it` : 'It'} isn’t on Manifest anymore. `}${money2}`, false, back || !t ? HELP : '');
}
// a creator's fan link (?ref=CODE): remember who sent this fan, so a ticket they get in the next week is credited to that creator (showroom.js)
function creator() {
  const ref = String(q.get('ref') || '').toUpperCase(); if (!/^[A-Z0-9]{4,10}$/.test(ref)) return; let seen = false;
  try { seen = sessionStorage.getItem('mtl:refc:' + ref) === '1'; sessionStorage.setItem('mtl:refc:' + ref, '1') } catch { }
  if (!seen) api('/api/creator', { a: 'click', slug, ref }).catch(() => { }); if (!W.ticket) store.set('mtl:ref:' + slug, { ref, at: Date.now() }); clean('ref');
}
// a member of this channel (joined on this phone, dj.js) walks right in
async function memberIn() {
  const s = W.show, h = s.dj && s.dj.handle, tok = h && store.get('mtl:mem:' + h); if (!tok || (s.status === 'ended' && !s.replay)) return;
  try { W.save(await api('/api/pay', { a: 'ticket', tok, slug })); W.fresh = 1; toast(`Members of ${s.dj.name} watch free.`) } catch (e) { if (e.status === 401) store.del('mtl:mem:' + h) }
}
// the iPhone app pays without leaving, then opens this page again with the new ticket already on the phone. Everywhere else the page comes back with the old
// ticket or none (they went back without paying, or it's still on its way: collect() below), so only a ticket that's really new gets the welcome
function justPaid() {
  let m = null; try { m = JSON.parse(sessionStorage.getItem('mtl:new')); sessionStorage.removeItem('mtl:new') } catch { }
  if (Array.isArray(m) && m[0] === slug && W.ticket && W.ticket.pass !== m[1]) { W.fresh = 1; W.up = !!m[1] && W.vip() }
}
let entering = 0;
async function enter(how = {}) {
  const n = ++entering; leave(); html.classList.remove('ongate', 'noshow', 'stuck'); html.classList.add('inroom'); scrollTo(0, 0);
  if (W.ticket) W.here = arrived(W, how.fresh || W.fresh);   // on the list, and a plus for whoever sent them
  const [r, t] = await Promise.all([import('./showroom.js'), import('./ticket.js')]); if (n !== entering) return;   // a new ticket landed while the room was loading: that one opens it
  r.enterRoom(W); if ((how.fresh || W.fresh) && W.ticket) { t.ticketScreen(W, { fresh: true, up: how.up || W.up }); W.fresh = W.up = 0 }
}
function missing(title, text, again, mail = '') {
  html.classList.remove('ongate', 'inroom'); html.classList.add('noshow'); document.title = `${title} · Manifest Live`;
  if (!again) { const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex'; document.head.append(m) }
  app.innerHTML = `<div class="none"><h1>${esc(title)}</h1><p>${esc(text)}</p>${again ? '<button type="button" class="btn primary" id="again">Try again</button>' : `${mail ? `<a class="btn primary" href="${esc(mail)}">How to get it back</a>` : ''}<a class="btn${mail ? '' : ' primary'}" href="/#shows">See the shows</a>`}<section class="gs" id="upnext"></section></div>`;
  if (!again) return upNext($('#upnext'), { slug });
  const go = () => location.reload(); $('#again').addEventListener('click', go); addEventListener('online', go, { once: true }); setTimeout(() => { if (navigator.onLine !== false && !document.hidden) go(); else document.addEventListener('visibilitychange', go, { once: true }) }, 20000);
}

/* ---------- coming back from paying ---------- */
// On a weak signal this can take a few tries. The page says what's going on, keeps trying (sooner when the phone is back online), and never shows the ticket
// form again to someone who has already paid. quiet: an upgrade, collected while the room is open.
// at: what the last try heard. 402 is their bank still thinking, 0 is no signal, the rest is us
function paying(n = 0, at = 0) {
  const s = W.show, known = $('.ghead h1', app), long = n > 2, why = at === 402 ? 'Your bank is still confirming the payment. It can take a few minutes.' : at >= 500 ? 'We’re slow to answer right now.' : 'The signal is weak, so this is taking a while.';
  const g = frame(); if (s) art(g.firstElementChild);
  g.lastElementChild.innerHTML = `<header class="ghead"><h1>${esc(s ? W.name() : known ? known.textContent : '')}</h1></header><div class="payw" role="status"><p class="gwhen">${at === 402 && long ? 'Almost there' : 'You’ve paid. Getting your ticket…'}</p>
    <p>${long ? `${why} Your ticket opens here by itself, and it comes to the email you paid with. You won’t be charged twice.` : 'It takes a few seconds. Keep this page open.'}</p>${long ? '<div class="yn"><button type="button" class="btn primary block" id="payTry">Try again</button><button type="button" class="btn block" id="payFind">Find it with my email</button></div>' : ''}</div>`;
  if (long) { $('#payTry').addEventListener('click', () => { if (nudge) nudge() }); $('#payFind').addEventListener('click', () => findSheet()) }
}
let nudge = null, collecting = false;
async function collect(cs, quiet) {
  if (collecting) return; collecting = true;
  for (let n = 0; ; n++) {
    try {
      const r = await api('/api/public', { a: 'claim', slug, session: cs }, { timeout: 15000 }), up = quiet || (W.ticket && r.tier === 'vip');
      collecting = false; landed(r); if (!W.show && !await open()) return; return enter({ fresh: true, up: up && r.tier === 'vip' });
    } catch (e) {
      if (W.ticket && !quiet) { collecting = false; return }   // found by email in the meantime
      if (e.status >= 400 && e.status < 500 && ![402, 408, 429].includes(e.status)) { store.del(PAY); store.del(CO); collecting = false; if (quiet) return toast(e.message, true); if (e.data && e.data.lost) return missing('Your money comes back', e.message); if (W.show || await open()) gate(e.message); return }
      if (!quiet) { if (!W.show && n) getShow().then(r => { W.show = W.show || r.show }).catch(() => { }); paying(n, e.status) } else if (n > 6) { collecting = false; return }
      await Promise.race([wait(Math.min(30000, 1800 * 1.5 ** n)), new Promise(r => { nudge = r; addEventListener('online', r, { once: true }) })]); nudge = null;
    }
  }
}
// A tip of $5 or more comes with trading card packs. The VR venue picks this note up on this phone and hands the packs out (vrlive: tcPaid in the fest code).
function tcCredit(sid, amount) {
  try { const L = store.get('mtl:tcpaid', []), list = Array.isArray(L) ? L : []; if (list.some(p => p && p.sid === sid)) return; list.push({ sid, slug, amount: +amount || 0, at: Date.now() }); store.set('mtl:tcpaid', list.slice(-40)) } catch { }
}
async function tipped(cs) {
  for (let n = 0; n < 6; n++) {
    try { const r = await api('/api/public', { a: 'tipclaim', slug, session: cs }); tcCredit(cs, r.amount); return toast(`Tip sent: ${money(r.amount)}. It’s in the chat.${r.amount >= 500 ? ' Your card packs are waiting in the VR venue.' : ''}`) }
    catch (e) { if (e.status >= 400 && e.status < 500 && e.status !== 402) return toast(e.message, true); if (!n) toast('Your tip went through. It shows up in the chat in a moment.'); await wait(2500 * (n + 1)) }
  }
}

/* ---------- the ticket page ---------- */
// The page draws the flyer and the name by itself before any script loads (watch.html). frame() finds those same elements, or makes them
function frame() {
  html.classList.remove('inroom', 'noshow'); html.classList.add('ongate');
  let g = $('.gate', app); if (!g) { app.innerHTML = '<div class="gate"><div class="poster" id="art"></div><div class="gt"></div></div>'; g = $('.gate', app) }
  return g;
}
function art(box) {
  const s = W.show, im = $('img', box), u = s.poster ? new URL(s.poster, location.origin).href : '';
  if (!u) { if (!$('.ph', box)) box.innerHTML = `<div class="ph">${esc(W.name())}</div>`; box.style.removeProperty('--im'); return }
  if (im && im.src === u) { im.alt = `${W.name()} flyer`; return }
  box.style.setProperty('--im', `url(${JSON.stringify(u)})`); box.innerHTML = `<img src="${esc(s.poster)}" alt="${esc(W.name())} flyer" fetchpriority="high" decoding="async">`;
}
let timers = [], bar = null, eye = null, shutTk = null;
const leave = () => { timers.forEach(clearInterval); timers = []; if (shutTk) shutTk(); if (eye) { eye.disconnect(); eye = null } if (bar) { bar.remove(); bar = null } };
const spots = c => c.live.left + c.mix.left;
let comp; const comps = store.get('mtl:pass:' + slug) ? null : fetch('/api/compete?a=list').then(r => r.json()).then(r => { comp = (r.comps || []).find(c => c.slug === slug && c.open) || null; return comp }).catch(() => null);

const missed = () => { const s = W.show; return s.status === 'scheduled' && !toCome(s) };   // its night has passed and it never went live (the lists leave it out then too)
function head() {   // the words at the top: they change by themselves when the show goes live or ends
  const s = W.show, t = showTime(s.startsAt), live = s.status === 'live', ended = s.status === 'ended', where = [s.venue, s.city].filter(Boolean).join(', '), line = [];
  if (live) { if (s.watching > 1) line.push(`${s.watching} people are in the room.`) } else if (missed()) line.push('It didn’t stream here that night.'); else if (!ended) { line.push(Date.now() - Date.parse(s.startsAt) > 36e5 ? 'It’s running late. This page opens it by itself the moment it starts.' : `${t.soon}.`); if (t.home) line.push(`That’s ${t.home}.`) }
  if (W.sub()) line.unshift(`${W.sub()}.`); if (where) line.push(`Live from ${where}.`);
  return `<h1>${esc(W.name())}</h1><p class="gwhen">${live ? '<span class="pill live">Live</span>On right now' : ended ? s.replay ? `Replay, ${esc(t.day)}` : esc(t.day) : esc(t.short)}</p>${line.length ? `<p class="gline">${esc(line.join(' '))}</p>` : ''}`;
}
const GA = () => { const s = W.show; return s.status === 'ended' ? 'Watch the replay on your phone or computer.' : `Watch live on your phone or computer, and chat with everyone who’s there.${s.replay ? ' The replay is yours for 48 hours after the show.' : ''}${s.waves && s.venue ? ' Your wave can go up on the screen at the venue.' : ''}${s.venue ? ' It’s for watching online, not for getting in at the door.' : ''}` };
const priceNow = () => { const s = W.show; return s.free ? 'Free' : s.ga.nyp ? `from ${all(least())}` : all(s.ga.price) };
const PERKS = () => W.show.vip.perks || 'Everything in a ticket, plus a VIP badge, the video meet & greet with the artist, and first in line for the screen at the venue.';

async function gate(note = '') {
  entering++; leave(); const g = frame(), s = W.show, v = s.vip, nyp = !s.free && s.ga.nyp, live = s.status === 'live', gone = (s.status === 'ended' && !s.replay) || missed(), page = (me() || {}).me, soc = page && page.e && page.n ? page : null; let tier = 'ga';
  if (comp === undefined && comps) await Promise.race([comps, wait(400)]);
  art(g.firstElementChild); g.dataset.st = s.status;
  const price = s.free ? 'Free' : nyp ? 'You choose' : all(s.ga.price), left = v && v.cap ? v.left ? `${v.left} left` : 'Sold out' : '';
  g.lastElementChild.innerHTML = `<header class="ghead">${head()}</header><div id="gateCd"></div>${note ? `<p class="gnote" role="alert">${esc(note)}</p>` : ''}<div id="byl"></div><div id="who"></div><div id="djs"></div>
    ${gone ? `<div id="over"><p>${missed() ? `This night has passed, so there are no tickets. Did you pay for one? <a href="${HELP}">Write to us</a>, and you get back everything you paid.` : 'This show is over, and there’s no replay.'}</p><div class="blk"><button type="button" class="linkish" id="haveTicket">Already have a ticket?</button></div></div>` : `<form id="buy" novalidate>
      ${v ? `<div class="tiers" role="radiogroup" aria-label="Which ticket"><button type="button" class="tier on" data-tier="ga" role="radio" aria-checked="true"><span class="nm">Ticket</span><span class="price">${esc(price)}</span><span class="perks">${esc(GA())} ${nyp ? '' : feeSay(s.ga.price)}</span></button>
        <button type="button" class="tier" data-tier="vip" role="radio" aria-checked="false"${v.cap && !v.left ? ' disabled' : ''}><span class="nm">VIP ticket</span><span class="price">${all(v.price)}</span><span class="perks">${esc(PERKS())} ${feeSay(v.price)}</span>${left ? `<span class="left">${left}</span>` : ''}</button></div>`
      : `<div class="tone" data-tier="ga"><h2>Virtual ticket</h2><b>${esc(price)}</b><p>${esc(GA())} ${nyp ? '' : feeSay(s.ga.price)}</p></div>`}
      <button type="button" class="btn primary block" id="getBtn"></button><div class="bfv" id="bfv"></div>
      <div class="bf" id="bf" tabindex="-1"><button type="button" class="bf-x" id="bfx" aria-label="Close">${ic('close', 'alone')}</button>${stub()}
        <label class="field${nyp ? '' : ' hidden'}" id="nypField"><span>Your price, from ${money(least())}</span><input type="number" name="amount" min="${least() / 100}" step="1" value="${least() / 100}" inputmode="decimal"><small id="nypAll"></small></label>
        ${soc ? `<div class="bf-me">${face(soc, 44, ' fr')}<p><b>${esc(soc.n)}</b><span>${esc(soc.e)}</span></p><button type="button" class="linkish" id="notMe">Not you?</button></div>` : ''}
        <label class="field half${soc ? ' hidden' : ''}"><span>First name</span><input type="text" name="name" autocomplete="given-name" autocapitalize="words" maxlength="30" required></label><label class="field half${soc ? ' hidden' : ''}"><span>Email</span><input type="email" name="email" autocomplete="email" autocapitalize="none" spellcheck="false" required></label><p class="typo" role="status" hidden></p>
        ${s.free ? '' : '<label class="check"><input type="checkbox" name="optin" checked> <span>Email me about Manifest shows</span></label>'}
        <button class="btn primary block" id="buyBtn" type="submit"></button><p class="err" id="buyErr" role="alert"></p>
        <p class="fine">${s.free ? 'A free ticket puts you on the Manifest email list. Every email has a link to stop them. ' : `You pay on Stripe’s secure page. ${s.dj ? '' : 'Promo codes work there. '}${s.ff ? 'The streaming fee pays for streaming the show and running the site. ' : ''}Your ticket comes to your email too, so check the spelling. `}It plays on one screen at a time. ${s.free || s.status === 'ended' ? '' : 'If the show is canceled and doesn’t stream, you get back everything you paid. '}We don’t sell or share your info. <a href="/terms">Terms</a> and <a href="/privacy">privacy policy</a>.</p></div>
      <div class="blk"><button type="button" class="linkish" id="haveTicket">Already have a ticket?</button><button type="button" class="linkish" id="haveCode">Have a code?</button><button type="button" class="linkish" id="shrGate">Share</button></div></form>`}
    ${s.dj && s.dj.join && !s.free && !gone ? `<a class="memrow" href="/artist/${encodeURIComponent(s.dj.handle)}?join=1">${ic('crown')}<span><b>Members watch free</b><small>Join ${esc(s.dj.name)} for ${money(s.dj.join.price)} a month</small></span></a>` : ''}
    ${gone ? '' : `<a class="walk" href="/vr/${encodeURIComponent(slug)}"><img src="/assets/img/room/club-s.webp?2" alt="" width="92" height="115" loading="lazy" decoding="async"><span><b>Walk in</b><small>${live ? 'Stand in the crowd in a VR room, and watch on its big screen.' : 'The show plays in a VR room too. Stand in the crowd and watch on its big screen.'} No headset needed.</small></span></a>`}
    <section class="gs" id="gSets"></section>${s.about ? `<section class="gs abt"><div class="sech"><h2>About</h2></div><p>${esc(s.about)}</p></section>` : ''}
    ${s.dj && s.dj.handle && s.dj.name ? `<section class="gs">${chanRow(s.dj)}</section>` : ''}<section class="gs" id="upnext"></section>`;
  mountSets($('#gSets'), s); upNext($('#upnext'), s); djs(); if (comps) comps.then(djs); tint(s); invited($('#byl'), W); going($('#who'), W); timers.push(every(60000, () => going($('#who'), W)));
  const cd = $('#gateCd'), tick = () => { const h = W.show.status === 'scheduled' ? countdown(W.show.startsAt) : ''; if (cd.dataset.h !== h) { cd.innerHTML = h; cd.dataset.h = h } }; tick(); timers.push(setInterval(tick, 1000));
  { const h = $('#over #haveTicket', g); if (h) h.addEventListener('click', () => findSheet()) }
  timers.push(every(45000, follow)); form(g, () => tier, t => { tier = t }); if (s.status === 'ended' && !gone) import('./keep.js').then(k => k.gateKeep(W, g)); else member(g);
}
// the page takes its color from the flyer, and the ticket is drawn before it's theirs, with their name going on it as they type
const tint = s => mood(s.poster).then(c => { if (c) for (const [k, v] of Object.entries({ '--md': c.dark, '--mm': c.mid, '--mf': c.full })) html.style.setProperty(k, v) });
const stub = () => { const t = showTime(W.show.startsAt), tl = t.tile || { big: '', top: '' }; return `<article class="tk2 lv" aria-hidden="true"><div class="tk2-seal"><b>${esc(tl.big)}</b><span>${esc(tl.top.split(/,?\s+/).pop())}</span></div><div class="tk2-body"><h3>${esc(W.name())}</h3><p>${W.show.status === 'live' ? 'On right now' : esc(W.show.status === 'ended' ? 'Replay' : t.short)}</p><p class="tk2-nm" data-nm>Your name</p></div></article>` };
const djs = () => { const el = $('#djs'); if (el) el.innerHTML = comp ? `<a class="djl" href="/compete/${encodeURIComponent(slug)}">${spots(comp) ? `DJs, ${spots(comp)} ${spots(comp) === 1 ? 'spot is' : 'spots are'} open` : 'DJs, the lineup is full'}<b>${spots(comp) ? 'Apply' : 'Join the waitlist'}</b></a>` : '' };
// Manifest Pass: a member's way in without a ticket (and where it's sold, once it is)
async function member(g) {
  const i = await fanInfo(slug), f = $('#buy', g); if (!i || !i.pass || !f || !f.isConnected) return; const tok = store.get('mtl:member'), el = document.createElement(tok ? 'button' : 'a'); el.className = 'memrow'; if (tok) el.type = 'button'; else el.href = '/pass';
  el.innerHTML = `${ic('crown')}<span><b>${tok ? 'Watch with your Manifest Pass' : `Manifest Pass, ${money(i.pass.price)} a month`}</b><small>${tok ? 'Members watch every Manifest show, and keep it.' : 'Every Manifest show, and each one is yours to keep.'}</small></span>`; f.after(el);
  if (tok) el.addEventListener('click', async () => { busy(el, true); try { W.save(await api('/api/fan', { a: 'pass', do: 'ticket', slug, token: tok })); enter({ fresh: true }) } catch (x) { if (x.status === 401) store.del('mtl:member'); toast(x.message, true); busy(el, false) } });
}
// a show that goes live (or ends) while someone is still filling in their name: the words change, the form keeps what they typed
// what the form says. When one of these changes while the page is open, it's drawn again with what they typed still in it, and it says what changed
const deal = () => { const s = W.show; return JSON.stringify([s.free, s.ga, s.vip, s.ff, s.payments, s.replay, s.startsAt, s.status === 'ended', missed()]) };
async function again(note = '') {
  const f = $('#buy', app), v = f && ['name', 'email', 'amount'].map(k => [k, f[k].value]), tick = f && f.optin && f.optin.checked, up = html.classList.contains('tkopen'), y = scrollY; await gate(note);
  const n = $('#buy', app); if (!n || !v) return; for (const [k, x] of v) if (x && (k !== 'amount' || +x * 100 >= least())) { n[k].value = x; n[k].dispatchEvent(new Event('input', { bubbles: true })) } if (n.optin && f.optin) n.optin.checked = tick;
  scrollTo(0, y); if (up) { $('#getBtn', n).click(); $('#buyErr', n).textContent = note } else if (note) toast(note);
}
async function follow() {
  const was = W.show.status, old = deal(), p0 = priceNow(); try { await W.refresh() } catch (e) { if (e.status === 404) { leave(); isGone((e.data || {}).gone) } return } const g = $('.gate', app); if (!g) return;
  if (deal() !== old) { const p = priceNow(); return again(p === p0 || W.show.status === 'ended' ? '' : p === 'Free' ? 'It’s free now.' : `The price changed. A ticket is ${p} now.`) }
  if (W.show.status !== was) { g.dataset.st = W.show.status; toast(W.show.status === 'live' ? 'It’s on right now.' : 'Updated.') }
  const h = $('.ghead', g), n = head(); if (h && h.innerHTML !== n) h.innerHTML = n; if (g.relabel) g.relabel();
}

function form(g, tierOf, pick) {
  const f = $('#buy', g); if (!f) return; const s = W.show, v = s.vip, btn = $('#buyBtn', f), get = $('#getBtn', f), box = $('#bf', f), err = $('#buyErr', f), nyp = !s.free && s.ga.nyp;
  const typed = () => Math.round(+f.amount.value * 100) || 0, sum = () => tierOf() === 'vip' ? v.price : s.free ? 0 : nyp ? typed() : s.ga.price;
  bar = document.createElement('div'); bar.id = 'buyBar'; bar.className = 'buybar'; bar.hidden = true; bar.innerHTML = '<div class="grow"><b></b><span></span></div><button type="button" class="btn primary"></button>';
  const label = () => {   // the button in the form and the bar at the bottom always name the ticket you've picked, at its price
    if (g.keep) { $('b', bar).textContent = g.keep.price; $('span', bar).textContent = 'Yours for good'; $('button', bar).textContent = g.keep.what; get.textContent = `${g.keep.what}, ${g.keep.price}`; get.disabled = false; return }   // the replay is over: only the show itself is for sale (keep.js)
    const vip = tierOf() === 'vip', free = s.free && !vip, low = nyp && !vip && typed() < least(), p = free ? 'Free' : low ? `From ${all(least())}` : all(sum()), what = free ? 'Get a free ticket' : vip ? 'Get a VIP ticket' : 'Get a ticket', shut = !s.payments && !free;
    get.textContent = shut ? 'Tickets go on sale soon' : btn.textContent = free || low ? what : `${what}, ${p}`; btn.disabled = get.disabled = shut; err.textContent = shut ? 'Tickets go on sale soon.' : '';
    $('b', bar).textContent = p; const st = W.show.status, t = showTime(W.show.startsAt); $('span', bar).textContent = st === 'live' ? 'On right now' : `${st === 'ended' ? 'Replay, ' : vip ? 'VIP ticket, ' : ''}${st === 'ended' || vip ? t.day : t.main}`; $('button', bar).textContent = what; $('button', bar).hidden = shut; if (shut) $('span', bar).textContent = 'Tickets go on sale soon';
    $('#nypField', f).classList.toggle('hidden', !(nyp && !vip)); if (nyp) $('#nypAll', f).textContent = low ? `The least is ${money(least())}.` : s.ff ? `${all(typed())} in all, with the ${money(feeOn(typed(), s.ff))} streaming fee` : '';
  };
  g.relabel = label; label(); fill(f); f.amount.addEventListener('input', label);
  // your name goes on the ticket as you type it. Signed in to Social, it's already there, and one tap gets it
  const nm = $('[data-nm]', f), write = () => { const n = f.name.value.trim().split(/\s+/)[0]; nm.textContent = n || 'Your name'; nm.classList.toggle('on', !!n) }, soc = $('.bf-me', f), page = (me() || {}).me;
  if (soc) { f.name.value = page.n.split(' ')[0]; f.email.value = page.e; $('#notMe', f).addEventListener('click', () => { soc.remove(); $$('.half', f).forEach(x => x.classList.remove('hidden')); f.name.value = f.email.value = ''; write(); f.name.focus() }) } f.name.addEventListener('input', write); write(); typo(f);
  // on a phone the ticket comes up over the page. Back, Esc, the cross and a tap beside it put it away
  const phone = matchMedia('(max-width: 899px)'), away = () => { if (!shutTk) return; const done = shutTk.done; shutTk = null; html.classList.remove('tkopen'); box.removeAttribute('role'); box.removeAttribute('aria-modal'); done(); if (get.isConnected) get.focus({ preventScroll: true }) };
  const pull = () => { if (!phone.matches) return ($$('.half input', f).find(x => !x.value) || btn).focus(); if (shutTk) return; shutTk = () => away(); shutTk.done = onBack(away, box); html.classList.add('tkopen'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', btn.textContent); box.scrollTop = 0; box.focus({ preventScroll: true }) };
  get.addEventListener('click', pull); for (const x of ['#bfx', '#bfv']) $(x, f).addEventListener('click', away); phone.addEventListener('change', away);
  box.addEventListener('keydown', e => { if (e.key !== 'Tab' || !shutTk) return; const L = $$('button, input, a[href]', box).filter(x => x.offsetParent && !x.disabled), a = L[0], z = L[L.length - 1]; if (e.shiftKey ? document.activeElement === a || document.activeElement === box : document.activeElement === z) { e.preventDefault(); (e.shiftKey ? z : a).focus() } });
  const tiers = $$('button.tier', f), take = b => { if (b.disabled) return; pick(b.dataset.tier); tiers.forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); x.tabIndex = x === b ? 0 : -1 }); label() };
  tiers.forEach((b, i) => { b.tabIndex = b.classList.contains('on') ? 0 : -1; b.addEventListener('click', () => take(b)); b.addEventListener('keydown', e => { if (/^Arrow/.test(e.key)) { e.preventDefault(); const o = tiers[1 - i]; if (o && !o.disabled) { take(o); o.focus() } } }) });
  f.addEventListener('submit', async e => {
    e.preventDefault(); err.textContent = ''; const bad = !f.name.value.trim() ? [f.name, 'Add your first name.'] : !f.email.value.trim() || !f.email.checkValidity() ? [f.email, 'Check your email address.'] : nyp && tierOf() === 'ga' && typed() < least() ? [f.amount, `Your price can be ${money(least())} or more.`] : null;
    if (bad) { err.textContent = bad[1]; bad[0].focus(); return }
    if (f.ask && f.ask()) return;   // "Did you mean rosa@gmail.com?" The ticket goes to that address, so it's asked once
    busy(btn, true, s.free ? undefined : 'Opening checkout…'); remember(f); W.call(f.name.value.trim().split(' ')[0]);
    try {
      if (tierOf() === 'ga' && s.free) { W.save(await api('/api/public', { a: 'rsvp', slug, email: f.email.value, name: f.name.value, optin: f.optin ? f.optin.checked : true })); return enter({ fresh: true }) }
      const r = await api('/api/public', { a: 'checkout', slug, tier: tierOf(), email: f.email.value, name: f.name.value, optin: f.optin ? f.optin.checked : true, amount: nyp && tierOf() === 'ga' ? typed() : undefined, seen: allIn(sum(), s.ff) || undefined });
      if (r.id) store.set(CO, { s: r.id, at: Date.now() });   // so the ticket is here even if the way back from paying gets lost (unsure)
      try { sessionStorage.setItem('mtl:new', JSON.stringify([slug, ''])) } catch { } location.href = r.url;
    } catch (x) { busy(btn, false); if (x.data && x.data.have) return haveSheet(f.email.value.trim(), 'so nothing was charged. Tickets for friends are inside: open yours, then tap Invite.'); if (x.data && x.data.changed) { try { await W.refresh() } catch { } return again(x.message) } if (x.status === 404) return follow(); if (x.data && x.data.code) return askCode(f.email.value.trim(), x); err.textContent = x.message }
  });
  $('#haveTicket', f).addEventListener('click', () => findSheet()); $('#shrGate', f).addEventListener('click', () => share(W.name(), `${location.origin}/watch/${encodeURIComponent(slug)}`));   // session.js opens its own share sheet first, when it's there
  $('#haveCode', f).addEventListener('click', () => codeSheet(''));
  $('button', bar).addEventListener('click', pull);
  document.body.append(bar); eye = new IntersectionObserver(([e]) => { if (bar) bar.hidden = e.isIntersecting }, { threshold: .6 }); eye.observe(get);
}

/* ---------- a ticket you already have, and guest codes ---------- */
// "gmial.com": the addresses people mistype most, put right with one tap. It only asks, and never twice about the same one
const HOSTS = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com', 'aol.com', 'live.com', 'msn.com', 'comcast.net', 'me.com'], KNOWN = /^(gmx|mail|email|ymail|hotmail|live|outlook|yahoo|me|mac|fastmail|proton|tutanota)\./;
const near = (a, b) => { const D = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) D[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) { D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) D[i][j] = Math.min(D[i][j], D[i - 2][j - 2] + 1) } return D[a.length][b.length] };
export function meant(v) {
  const [n, h] = String(v || '').trim().toLowerCase().split('@'); if (!n || !h || HOSTS.includes(h) || KNOWN.test(h) && !/\.(co|cm|con|comm|cim|vom|om)$/.test(h)) return '';
  const x = HOSTS.find(k => k.length > 6 && near(h, k) === 1) || HOSTS.find(k => k.length > 8 && near(h, k) === 2 && h[0] === k[0]); return x ? `${n}@${x}` : '';
}
function typo(f) {
  const el = $('.typo', f), i = f.email; let ok = ''; const say = () => { const m = i.value !== ok && meant(i.value); el.hidden = !m; el.innerHTML = m ? `Did you mean <button type="button" class="linkish">${esc(m)}</button>?` : ''; return m };
  i.addEventListener('change', say); i.addEventListener('input', () => { el.hidden = true }); el.addEventListener('click', e => { if (e.target.closest('button')) { i.value = meant(i.value); ok = i.value; el.hidden = true } });
  f.ask = () => { if (!say()) return false; ok = i.value; el.scrollIntoView({ block: 'center' }); $('.err', f).textContent = 'Check your email address, then tap again.'; return true };
}
const finder = () => import('./findticket.js'), opened = async r => { W.save(r); store.del(PAY); store.del(CO); if (!W.show && !await open()) return; toast('Found it. Welcome back.'); enter() };   // findticket.js: the code we email, or the card that paid
async function findSheet(o) {
  const F = await finder(); F.findTicket({ slug, got: opened, none: W.show && W.show.free ? 'There’s no ticket for that email yet. You can get a free one on this page.' : 'There’s no ticket for that email. Check the spelling, or try another one you use.', ...o });
}
const askCode = async (email, x) => findSheet({ email, ...(await finder()).after(x) });
// the email they were about to pay with, or use a guest code with, already has a ticket to this show (api/public.js), so it opens instead
function haveSheet(email, line) {
  modal(`<h3>You already have a ticket</h3><p class="steel">There’s one for ${esc(email)}, ${line}</p><button type="button" class="btn primary block">Open my ticket</button><p class="err" role="alert"></p>`, {
    onOpen: (m, close) => $('button.primary', m).addEventListener('click', async e => {
      const b = e.currentTarget; busy(b, true);
      try { const F = await finder(); await opened(await F.openBy({ slug, email })); close() } catch (x) { busy(b, false); if (x.data && x.data.code) { close(); return askCode(email, x) } $('.err', m).textContent = x.message }
    })
  });
}
// a button in the code's email opened this page, or they're back from Mail with the code and the phone had let the page go
async function comeBack() {
  if (!/^#(open|copy)=/.test(location.hash) && !store.get('mtl:find')) return;
  const F = await finder(), l = F.fromLink(), o = !l && F.waiting(slug), at = async x => opened(await F.openBy({ slug, ...x })); if (l && l.copy) return F.copyCode(l, at); if (W.ticket || W.host) return;
  if (o) return findSheet({ email: o.email, step: 'code', at: o.at });
  if (l) try { await at({ email: l.email, code: l.code }) } catch (x) { findSheet({ email: l.email, step: 'code', err: x.message }) }
}
// ?code=: a guest code, or a friend's link. It's looked up first, so nobody types their name into one that's been used
async function codeSheet(code) {
  let i = null; if (code) try { i = await api('/api/public', { a: 'code', slug, code }) } catch (e) { if (e.data && e.data.changed) return toast(e.message, true); if (e.status === 404) i = { bad: 1, say: e.message } }
  if (i && (i.used || i.bad)) return modal(`<h3>${i.used ? 'This link has been used' : 'This code doesn’t work'}</h3><p class="steel">${i.used ? `Each one opens one ticket.${i.by ? ` If it wasn’t you, ask ${esc(i.by)} for another link.` : ''}` : esc(i.say)}</p><div class="yn">${i.used ? '<button type="button" class="btn primary block" data-mine>It was me, open my ticket</button>' : '<button type="button" class="btn primary block" data-retry>Type a code</button>'}<button type="button" class="btn block" data-close>${i.used ? 'See the show' : 'Not now'}</button></div>`,
    { onOpen: (m, close) => { const b = $('[data-mine],[data-retry]', m); b.addEventListener('click', () => { close(); if (i.used) findSheet(); else codeSheet('') }) } });
  const by = i && i.by;
  modal(`<h3>${by ? `${esc(by)} got you a ticket` : code ? 'Your ticket is ready' : 'Have a code?'}</h3><p class="steel">${code ? `Add your name and email, and it opens on this phone. It’s for watching online${W.show && W.show.startsAt && W.show.status === 'scheduled' ? `, ${esc(showTime(W.show.startsAt).main)}` : ''}.` : 'Codes come from Manifest, the artist, or a friend who bought you a ticket.'}</p>
    <form novalidate><label class="field${code ? ' hidden' : ''}"><span>Code</span><input type="text" name="code" value="${esc(code)}" autocapitalize="characters" autocomplete="off" spellcheck="false" required></label><label class="field"><span>First name</span><input type="text" name="name" autocomplete="given-name" autocapitalize="words" maxlength="30" required></label><label class="field"><span>Email</span><input type="email" name="email" autocomplete="email" autocapitalize="none" required></label><p class="typo" role="status" hidden></p>
    <label class="check"><input type="checkbox" name="optin" checked> <span>Email me about Manifest shows</span></label><button class="btn primary block">Open my ticket</button><p class="err" role="alert"></p></form>`, {
    onOpen: (m, close) => { const f = $('form', m); fill(f); typo(f); f.addEventListener('submit', async e => {
      e.preventDefault(); const b = $('button.primary', f), er = $('.err', f); er.textContent = '';
      const bad = !f.code.value.trim() ? [f.code, 'Type your code.'] : !f.name.value.trim() ? [f.name, 'Add your first name.'] : !f.email.value.trim() || !f.email.checkValidity() ? [f.email, 'Check your email address.'] : null; if (bad) { er.textContent = bad[1]; return bad[0].focus() } if (f.ask()) return; busy(b, true);
      try { W.save(await api('/api/public', { a: 'redeem', slug, code: f.code.value, email: f.email.value, name: f.name.value, optin: f.optin.checked })); remember(f); W.call(f.name.value.trim().split(' ')[0]); close(); enter({ fresh: true }) }
      catch (x) { busy(b, false); if (x.data && x.data.have) { const e = f.email.value.trim(); close(); return haveSheet(e, 'so your code is still good. Give it to a friend, with their own email.') } er.textContent = x.message }
    }) }
  });
}

addEventListener('pageshow', e => { if (e.persisted) { try { sessionStorage.removeItem('mtl:new') } catch { } unsure() } });   // back from the payment page, most likely without paying
addEventListener('scroll', () => { if (html.classList.contains('ongate')) html.classList.toggle('stuck', scrollY > 8) }, { passive: true });
wireFollow();
init();
