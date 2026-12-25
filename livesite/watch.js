// A show's page (/watch/SLUG), up to the moment you're in: the flyer, the ticket, coming back from paying, guest codes. Then showroom.js takes over (the
// video, the chat, the crowd) with ticket.js in between ("You're in"). W is what they share: the show, this phone's ticket, and who it belongs to.
import { $, $$, api, esc, money, billing, toast, modal, busy, share, store, deviceId, every, allIn, feeOn, onBack, VIP } from './common.js';
import { showTime } from './time.js';
import { ic } from './icons.js';
import { mark, upNext, fanInfo } from './upnext.js';
import { mountSets, countdown } from './lineup.js';
import { chanRow, wireFollow } from './follow.js';
import { fill, remember } from './whoami.js';
import { going, invited, arrived, face, me } from './list.js';
import { mood } from './mood.js';

const app = $('#app'), html = document.documentElement, q = new URLSearchParams(location.search), slug = decodeURIComponent(location.pathname.split('/')[2] || q.get('show') || '');
const PK = 'mtl:pass:' + slug, OLD = 'mtl:pass0:' + slug, PAY = 'mtl:paid:' + slug, NM = 'mtl:name:' + slug, wait = ms => new Promise(r => setTimeout(r, ms));
const showUrl = () => `/api/public?a=show&slug=${encodeURIComponent(slug)}${W.host ? '&preview=1&t=' + Date.now() : ''}`;

// ?fan=1: Manifest's own login looking at the page the way a fan does, tickets and all (the Tickets button in showroom.js)
const FAN = q.has('fan');
const W = {
  slug, dev: deviceId(), s0: null, get show() { return this.s0 }, set show(s) { if (s && !VIP) s.vip = null; this.s0 = s },   // one ticket per show while VIP is off (common.js)
  ticket: store.get(PK), host: FAN ? null : store.get('mtl:admin'),   // ticket: { pass, tier, name }. host: Manifest's own login can watch without one
  isHost: () => !!W.host && !W.ticket, vip: () => VIP && !!W.ticket && W.ticket.tier === 'vip',
  name: () => billing(W.show)[0], sub: () => { const s = billing(W.show)[1]; return /\bpresents?\b/i.test(s) ? '' : s },
  fan: () => store.get(NM) || String((W.ticket || {}).name || '').split(' ')[0] || '', call: n => store.set(NM, String(n).trim().slice(0, 30)),
  save(r) { W.ticket = { pass: r.pass, tier: r.tier, name: r.name || '' }; store.set(PK, W.ticket) },
  lose() {   // the server says no to this ticket. If a link just put it in the place of another one, that one is back
    const old = store.get(OLD), bad = (W.ticket || {}).pass; store.del(OLD); store.del(PK); if (old && old.pass && bad && old.pass !== bad) { store.set(PK, old); return location.reload() }
    W.ticket = null; if (W.host) { store.del('mtl:admin'); W.host = null } gate('Your ticket needs to be opened again.');
  },
  async refresh() { W.show = (await api(showUrl())).show; document.title = `${W.name()} · Manifest Live`; mark(W.show); return W.show }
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
  const due = store.get(PAY), owed = due && due.s && Date.now() - due.at < 14 * 864e5 ? due.s : '';
  if (owed && !W.ticket) { paying(); if (window.mtlShow) window.mtlShow.then(r => { if (r && r.ok && !W.show) { W.show = r.data.show; if (!W.ticket) paying() } }); return collect(owed) }
  if (!await open()) return;
  if (q.get('kept') || store.get('mtl:kept:' + slug)) { const k = await import('./keep.js'); if (await k.keepReturn(W)) W.fresh = 1 }
  if (!W.ticket && !W.host) await memberIn();
  if (!W.host && !(FAN && store.get('mtl:admin'))) api('/api/pay', { a: 'visit', slug, d: W.dev }).catch(() => { });   // counts how many people opened this page, one per device
  if (W.ticket || W.host) enter(); else gate();
  if (owed) collect(owed, true);
  if (tip && W.ticket) tipped(tip);
  if (code && !W.ticket) codeSheet(code); else comeBack();
  if (!W.ticket && !W.host && me()) mineHere();
}
// signed in to Social, with a ticket they got on another phone: it's simply here. Asked for once in a while, and it never sends an email
async function mineHere() {
  const k = 'mtl:mine:' + slug; try { if (Date.now() - (+sessionStorage.getItem(k) || 0) < 6e5) return; sessionStorage.setItem(k, Date.now()) } catch { }
  try { const F = await finder(), t = (await api('/api/public', { a: 'mytickets' }, F.signed())).tickets.find(x => x.slug === slug); if (t && !W.ticket) opened(t) } catch { }
}
// the show itself. The page asks for it in its head, before any script loads; a weak signal gets a second try, and a way to try again
async function open() {
  let e = null, first = window.mtlShow && await window.mtlShow; window.mtlShow = null;
  if (first && first.ok) W.show = first.data.show;
  else if (first && first.status === 404) e = { status: 404 };
  else for (let i = 0; i < 2 && !W.show; i++) { try { W.show = (await api(showUrl())).show; e = null } catch (x) { e = x; if (x.status === 404) break; if (!i) await wait(1200) } }
  if (W.show) { document.title = `${W.name()} · Manifest Live`; mark(W.show); const t = $('#topTitle'); if (t) t.textContent = W.name(); return true }
  if (e && (e.status === 404 || e.status === 400)) missing('No show here', 'It may have moved, or the address is missing a letter.');
  else { missing('That didn’t load', 'Check your signal, then try again.', true) }
  return false;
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
function missing(title, text, again) {
  html.classList.remove('ongate', 'inroom'); html.classList.add('noshow'); document.title = `${title} · Manifest Live`;
  if (!again) { const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex'; document.head.append(m) }
  app.innerHTML = `<div class="none"><h1>${title}</h1><p>${text}</p>${again ? '<button type="button" class="btn primary" id="again">Try again</button>' : '<a class="btn primary" href="/#shows">See the shows</a>'}<section class="gs" id="upnext"></section></div>`;
  if (again) $('#again').addEventListener('click', () => location.reload()); else upNext($('#upnext'), { slug });
}

/* ---------- coming back from paying ---------- */
// On a weak signal this can take a few tries. The page says what's going on, keeps trying (sooner when the phone is back online), and never shows the ticket
// form again to someone who has already paid. quiet: an upgrade, collected while the room is open.
function paying(n = 0) {
  const s = W.show, known = $('.ghead h1', app), long = n > 2;
  const g = frame(); if (s) art(g.firstElementChild);
  g.lastElementChild.innerHTML = `<header class="ghead"><h1>${esc(s ? W.name() : known ? known.textContent : '')}</h1></header><div class="payw" role="status"><p class="gwhen">You’ve paid. Getting your ticket…</p>
    <p>${long ? 'The signal is weak, so this is taking a while. Your ticket is safe, it’s also saved under the email you paid with, and you won’t be charged twice.' : 'It takes a few seconds. Keep this page open.'}</p>${long ? '<div class="yn"><button type="button" class="btn primary block" id="payTry">Try again</button><button type="button" class="btn block" id="payFind">Find it with my email</button></div>' : ''}</div>`;
  if (long) { $('#payTry').addEventListener('click', () => { if (nudge) nudge() }); $('#payFind').addEventListener('click', () => findSheet()) }
}
let nudge = null, collecting = false;
async function collect(cs, quiet) {
  if (collecting) return; collecting = true;
  for (let n = 0; ; n++) {
    try {
      const r = await api('/api/public', { a: 'claim', slug, session: cs }, { timeout: 15000 }), up = quiet || (W.ticket && r.tier === 'vip');
      W.save(r); store.del(PAY); collecting = false; if (!W.show && !await open()) return; return enter({ fresh: true, up: up && r.tier === 'vip' });
    } catch (e) {
      if (W.ticket && !quiet) { collecting = false; return }   // found by email in the meantime
      if (e.status >= 400 && e.status < 500 && ![402, 408, 429].includes(e.status)) { store.del(PAY); collecting = false; if (quiet) return toast(e.message, true); if (W.show || await open()) gate(e.message); return }
      if (!quiet) { if (!W.show && n) api(showUrl()).then(r => { W.show = W.show || r.show }).catch(() => { }); paying(n) } else if (n > 6) { collecting = false; return }
      await Promise.race([wait(Math.min(30000, 1800 * 1.5 ** n)), new Promise(r => { nudge = r; addEventListener('online', r, { once: true }) })]); nudge = null;
    }
  }
}
async function tipped(cs) {
  for (let n = 0; n < 6; n++) {
    try { const r = await api('/api/public', { a: 'tipclaim', slug, session: cs }); return toast(`Tip sent: ${money(r.amount)}. It’s in the chat.`) }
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

function head() {   // the words at the top: they change by themselves when the show goes live or ends
  const s = W.show, t = showTime(s.startsAt), live = s.status === 'live', ended = s.status === 'ended', where = [s.venue, s.city].filter(Boolean).join(', '), line = [];
  if (live) { if (s.watching > 1) line.push(`${s.watching} people are in the room.`) } else if (!ended) { line.push(`${t.soon}.`); if (t.home) line.push(`That’s ${t.home}.`) }
  if (W.sub()) line.unshift(`${W.sub()}.`); if (where) line.push(`Live from ${where}.`);
  return `<h1>${esc(W.name())}</h1><p class="gwhen">${live ? '<span class="pill live">Live</span>On right now' : ended ? s.replay ? `Replay, ${esc(t.day)}` : esc(t.day) : esc(t.short)}</p>${line.length ? `<p class="gline">${esc(line.join(' '))}</p>` : ''}`;
}
const GA = () => { const s = W.show; return s.status === 'ended' ? 'Watch the replay on your phone or computer.' : `Watch live on your phone or computer, and chat with everyone who’s there.${s.waves && s.venue ? ' Your wave can go up on the screen at the venue.' : ''}${s.venue ? ' It’s for watching online, not for getting in at the door.' : ''}` };
const PERKS = () => W.show.vip.perks || 'Everything in a ticket, plus a VIP badge, the video meet & greet with the artist, and first in line for the screen at the venue.';

async function gate(note = '') {
  entering++; leave(); const g = frame(), s = W.show, v = s.vip, nyp = !s.free && s.ga.nyp, live = s.status === 'live', gone = s.status === 'ended' && !s.replay, page = (me() || {}).me, soc = page && page.e && page.n ? page : null; let tier = 'ga';
  if (comp === undefined && comps) await Promise.race([comps, wait(400)]);
  art(g.firstElementChild); g.dataset.st = s.status;
  const price = s.free ? 'Free' : nyp ? 'You choose' : all(s.ga.price), left = v && v.cap ? v.left ? `${v.left} left` : 'Sold out' : '';
  g.lastElementChild.innerHTML = `<header class="ghead">${head()}</header><div id="gateCd"></div>${note ? `<p class="gnote" role="alert">${esc(note)}</p>` : ''}<div id="byl"></div><div id="who"></div><div id="djs"></div>
    ${gone ? `<div id="over"><p>This show is over, and there’s no replay.</p></div>` : `<form id="buy" novalidate>
      ${v ? `<div class="tiers" role="radiogroup" aria-label="Which ticket"><button type="button" class="tier on" data-tier="ga" role="radio" aria-checked="true"><span class="nm">Ticket</span><span class="price">${esc(price)}</span><span class="perks">${esc(GA())} ${nyp ? '' : feeSay(s.ga.price)}</span></button>
        <button type="button" class="tier" data-tier="vip" role="radio" aria-checked="false"${v.cap && !v.left ? ' disabled' : ''}><span class="nm">VIP ticket</span><span class="price">${all(v.price)}</span><span class="perks">${esc(PERKS())} ${feeSay(v.price)}</span>${left ? `<span class="left">${left}</span>` : ''}</button></div>`
      : `<div class="tone" data-tier="ga"><h2>Virtual ticket</h2><b>${esc(price)}</b><p>${esc(GA())} ${nyp ? '' : feeSay(s.ga.price)}</p></div>`}
      <button type="button" class="btn primary block" id="getBtn"></button><div class="bfv" id="bfv"></div>
      <div class="bf" id="bf" tabindex="-1"><button type="button" class="bf-x" id="bfx" aria-label="Close">${ic('close', 'alone')}</button>${stub()}
        <label class="field${nyp ? '' : ' hidden'}" id="nypField"><span>Your price, from ${money(least())}</span><input type="number" name="amount" min="${least() / 100}" step="1" value="${least() / 100}" inputmode="decimal"><small id="nypAll"></small></label>
        ${soc ? `<div class="bf-me">${face(soc, 44, ' fr')}<p><b>${esc(soc.n)}</b><span>${esc(soc.e)}</span></p><button type="button" class="linkish" id="notMe">Not you?</button></div>` : ''}
        <label class="field half${soc ? ' hidden' : ''}"><span>First name</span><input type="text" name="name" autocomplete="given-name" autocapitalize="words" maxlength="30" required></label><label class="field half${soc ? ' hidden' : ''}"><span>Email</span><input type="email" name="email" autocomplete="email" autocapitalize="none" spellcheck="false" required></label>
        ${s.free ? '' : '<label class="check"><input type="checkbox" name="optin" checked> <span>Email me about Manifest shows</span></label>'}
        <button class="btn primary block" id="buyBtn" type="submit"></button><p class="err" id="buyErr" role="alert"></p>
        <p class="fine">${s.free ? 'A free ticket puts you on the Manifest email list. Every email has a link to stop them. ' : `You pay on Stripe’s secure page. ${s.dj ? '' : 'Promo codes work there. '}${s.ff ? 'The streaming fee pays for streaming the show and running the site. ' : ''}Your ticket comes to your email too, so check the spelling. `}It plays on one screen at a time. We don’t sell or share your info. <a href="/privacy">Privacy policy</a></p></div>
      <div class="blk"><button type="button" class="linkish" id="haveTicket">Already have a ticket?</button><button type="button" class="linkish" id="haveCode">Have a code?</button><button type="button" class="linkish" id="shrGate">Share</button></div></form>`}
    ${s.dj && s.dj.join && !s.free && !gone ? `<a class="memrow" href="/artist/${encodeURIComponent(s.dj.handle)}?join=1">${ic('crown')}<span><b>Members watch free</b><small>Join ${esc(s.dj.name)} for ${money(s.dj.join.price)} a month</small></span></a>` : ''}
    ${gone ? '' : `<a class="walk" href="/vr/${encodeURIComponent(slug)}"><img src="/assets/img/room/club-s.webp" alt="" width="92" height="115" loading="lazy" decoding="async"><span><b>Walk in</b><small>${live ? 'Stand in the crowd in a VR room, and watch on its big screen.' : 'The show plays in a VR room too. Stand in the crowd and watch on its big screen.'} No headset needed.</small></span></a>`}
    <section class="gs" id="gSets"></section>${s.about ? `<section class="gs abt"><div class="sech"><h2>About</h2></div><p>${esc(s.about)}</p></section>` : ''}
    ${s.dj && s.dj.handle && s.dj.name ? `<section class="gs">${chanRow(s.dj)}</section>` : ''}<section class="gs" id="upnext"></section>`;
  mountSets($('#gSets'), s); upNext($('#upnext'), s); djs(); if (comps) comps.then(djs); tint(s); invited($('#byl'), W); going($('#who'), W); timers.push(every(60000, () => going($('#who'), W)));
  const cd = $('#gateCd'), tick = () => { const h = W.show.status === 'scheduled' ? countdown(W.show.startsAt) : ''; if (cd.dataset.h !== h) { cd.innerHTML = h; cd.dataset.h = h } }; tick(); timers.push(setInterval(tick, 1000));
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
async function follow() {
  const was = W.show.status; try { await W.refresh() } catch { return } const g = $('.gate', app); if (!g) return;
  if (W.show.status === 'ended' && was !== 'ended') return gate(); if (W.show.status !== was) { g.dataset.st = W.show.status; toast(W.show.status === 'live' ? 'It’s on right now.' : 'Updated.') }
  const h = $('.ghead', g), n = head(); if (h && h.innerHTML !== n) h.innerHTML = n; if (g.relabel) g.relabel();
}

function form(g, tierOf, pick) {
  const f = $('#buy', g); if (!f) return; const s = W.show, v = s.vip, btn = $('#buyBtn', f), get = $('#getBtn', f), box = $('#bf', f), err = $('#buyErr', f), nyp = !s.free && s.ga.nyp;
  const typed = () => Math.max(least(), Math.round(+f.amount.value * 100) || 0), sum = () => tierOf() === 'vip' ? v.price : s.free ? 0 : nyp ? typed() : s.ga.price;
  bar = document.createElement('div'); bar.id = 'buyBar'; bar.className = 'buybar'; bar.hidden = true; bar.innerHTML = '<div class="grow"><b></b><span></span></div><button type="button" class="btn primary"></button>';
  const label = () => {   // the button in the form and the bar at the bottom always name the ticket you've picked, at its price
    if (g.keep) { $('b', bar).textContent = g.keep.price; $('span', bar).textContent = 'Yours for good'; $('button', bar).textContent = g.keep.what; get.textContent = `${g.keep.what}, ${g.keep.price}`; get.disabled = false; return }   // the replay is over: only the show itself is for sale (keep.js)
    const vip = tierOf() === 'vip', free = s.free && !vip, p = free ? 'Free' : all(sum()), what = free ? 'Get a free ticket' : vip ? 'Get a VIP ticket' : 'Get a ticket', shut = !s.payments && !free;
    get.textContent = shut ? 'Tickets go on sale soon' : btn.textContent = free ? what : `${what}, ${p}`; btn.disabled = get.disabled = shut; err.textContent = shut ? 'Tickets go on sale soon.' : '';
    $('b', bar).textContent = p; const st = W.show.status, t = showTime(W.show.startsAt); $('span', bar).textContent = st === 'live' ? 'On right now' : `${st === 'ended' ? 'Replay, ' : vip ? 'VIP ticket, ' : ''}${st === 'ended' || vip ? t.day : t.main}`; $('button', bar).textContent = what; $('button', bar).disabled = shut;
    $('#nypField', f).classList.toggle('hidden', !(nyp && !vip)); if (nyp && s.ff) $('#nypAll', f).textContent = `${all(typed())} in all, with the ${money(feeOn(typed(), s.ff))} streaming fee`;
  };
  g.relabel = label; label(); fill(f); f.amount.addEventListener('input', label);
  // your name goes on the ticket as you type it. Signed in to Social, it's already there, and one tap gets it
  const nm = $('[data-nm]', f), write = () => { const n = f.name.value.trim().split(/\s+/)[0]; nm.textContent = n || 'Your name'; nm.classList.toggle('on', !!n) }, soc = $('.bf-me', f), page = (me() || {}).me;
  if (soc) { f.name.value = page.n.split(' ')[0]; f.email.value = page.e; $('#notMe', f).addEventListener('click', () => { soc.remove(); $$('.half', f).forEach(x => x.classList.remove('hidden')); f.name.value = f.email.value = ''; write(); f.name.focus() }) } f.name.addEventListener('input', write); write();
  // on a phone the ticket comes up over the page. Back, Esc, the cross and a tap beside it put it away
  const phone = matchMedia('(max-width: 899px)'), away = () => { if (!shutTk) return; const done = shutTk.done; shutTk = null; html.classList.remove('tkopen'); box.removeAttribute('role'); box.removeAttribute('aria-modal'); done(); if (get.isConnected) get.focus({ preventScroll: true }) };
  const pull = () => { if (!phone.matches) return ($$('.half input', f).find(x => !x.value) || btn).focus(); if (shutTk) return; shutTk = () => away(); shutTk.done = onBack(away, box); html.classList.add('tkopen'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', btn.textContent); box.scrollTop = 0; box.focus({ preventScroll: true }) };
  get.addEventListener('click', pull); for (const x of ['#bfx', '#bfv']) $(x, f).addEventListener('click', away); phone.addEventListener('change', away);
  box.addEventListener('keydown', e => { if (e.key !== 'Tab' || !shutTk) return; const L = $$('button, input, a[href]', box).filter(x => x.offsetParent && !x.disabled), a = L[0], z = L[L.length - 1]; if (e.shiftKey ? document.activeElement === a || document.activeElement === box : document.activeElement === z) { e.preventDefault(); (e.shiftKey ? z : a).focus() } });
  const tiers = $$('button.tier', f), take = b => { if (b.disabled) return; pick(b.dataset.tier); tiers.forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); x.tabIndex = x === b ? 0 : -1 }); label() };
  tiers.forEach((b, i) => { b.tabIndex = b.classList.contains('on') ? 0 : -1; b.addEventListener('click', () => take(b)); b.addEventListener('keydown', e => { if (/^Arrow/.test(e.key)) { e.preventDefault(); const o = tiers[1 - i]; if (o && !o.disabled) { take(o); o.focus() } } }) });
  f.addEventListener('submit', async e => {
    e.preventDefault(); err.textContent = ''; const bad = !f.name.value.trim() ? [f.name, 'Add your first name.'] : !f.email.value.trim() || !f.email.checkValidity() ? [f.email, 'Check your email address.'] : null;
    if (bad) { err.textContent = bad[1]; bad[0].focus(); return }
    busy(btn, true); remember(f); W.call(f.name.value.trim().split(' ')[0]);
    try {
      if (tierOf() === 'ga' && s.free) { W.save(await api('/api/public', { a: 'rsvp', slug, email: f.email.value, name: f.name.value, optin: f.optin ? f.optin.checked : true })); return enter({ fresh: true }) }
      const r = await api('/api/public', { a: 'checkout', slug, tier: tierOf(), email: f.email.value, name: f.name.value, optin: f.optin ? f.optin.checked : true, amount: nyp && tierOf() === 'ga' ? typed() : undefined });
      try { sessionStorage.setItem('mtl:new', JSON.stringify([slug, ''])) } catch { } location.href = r.url;
    } catch (x) { busy(btn, false); if (x.data && x.data.have) return haveSheet(f.email.value.trim(), 'so nothing was charged. Buying for a friend? Use their email instead.'); if (x.data && x.data.code) return askCode(f.email.value.trim(), x); err.textContent = x.message }
  });
  $('#haveTicket', f).addEventListener('click', () => findSheet()); $('#shrGate', f).addEventListener('click', () => share(W.name(), `${location.origin}/watch/${encodeURIComponent(slug)}`));   // session.js opens its own share sheet first, when it's there
  $('#haveCode', f).addEventListener('click', () => codeSheet(''));
  $('button', bar).addEventListener('click', pull);
  document.body.append(bar); eye = new IntersectionObserver(([e]) => { if (bar) bar.hidden = e.isIntersecting }, { threshold: .6 }); eye.observe(get);
}

/* ---------- a ticket you already have, and guest codes ---------- */
const finder = () => import('./findticket.js'), opened = async r => { W.save(r); store.del(PAY); if (!W.show && !await open()) return; toast('Found it. Welcome back.'); enter() };   // findticket.js: the code we email, or the card that paid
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
function codeSheet(code) {
  modal(`<h3>${code ? 'Your ticket is ready' : 'Have a code?'}</h3><p class="steel">${code ? 'Add your name and it opens on this phone.' : 'Codes come from Manifest, the artist, or a friend who bought you a ticket.'}</p>
    <form novalidate><label class="field"><span>Code</span><input type="text" name="code" value="${esc(code)}" autocapitalize="characters" autocomplete="off" spellcheck="false" required></label><label class="field"><span>First name</span><input type="text" name="name" autocomplete="given-name" autocapitalize="words" maxlength="30" required></label><label class="field"><span>Email</span><input type="email" name="email" autocomplete="email" autocapitalize="none" required></label>
    <label class="check"><input type="checkbox" name="optin" checked> <span>Email me about Manifest shows</span></label><button class="btn primary block">Open my ticket</button><p class="err" role="alert"></p></form>`, {
    onOpen: (m, close) => { const f = $('form', m); fill(f); f.addEventListener('submit', async e => {
      e.preventDefault(); const b = $('button', f), er = $('.err', f); er.textContent = '';
      const bad = !f.code.value.trim() ? [f.code, 'Type your code.'] : !f.name.value.trim() ? [f.name, 'Add your first name.'] : !f.email.value.trim() || !f.email.checkValidity() ? [f.email, 'Check your email address.'] : null; if (bad) { er.textContent = bad[1]; return bad[0].focus() } busy(b, true);
      try { W.save(await api('/api/public', { a: 'redeem', slug, code: f.code.value, email: f.email.value, name: f.name.value, optin: f.optin.checked })); remember(f); W.call(f.name.value.trim().split(' ')[0]); close(); enter({ fresh: true }) }
      catch (x) { busy(b, false); if (x.data && x.data.have) { const e = f.email.value.trim(); close(); return haveSheet(e, 'so your code is still good. Give it to a friend, with their own email.') } er.textContent = x.message }
    }) }
  });
}

addEventListener('pageshow', e => { if (e.persisted) try { sessionStorage.removeItem('mtl:new') } catch { } });   // back from the payment page without paying
addEventListener('scroll', () => { if (html.classList.contains('ongate')) html.classList.toggle('stuck', scrollY > 8) }, { passive: true });
wireFollow();
init();
