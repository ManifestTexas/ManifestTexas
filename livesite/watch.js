import { $, $$, api, esc, money, when, untilParts, soon, billing, toast, modal, busy, store, deviceId, EMOTES, emotify, plain, shrinkImage, share, copy, every, allIn, feeOn } from './common.js';
import { upNext, mark } from './upnext.js';
import { ic } from './icons.js';
import { followBtn, chanRow, wireFollow } from './follow.js';
import { mountPlayer } from './player.js';

const slug = decodeURIComponent(location.pathname.split('/')[2] || new URLSearchParams(location.search).get('show') || '');
const PK = 'mtl:pass:' + slug;
const app = $('#app');
const qs = new URLSearchParams(location.search);
let show = null;
let ticket = store.get(PK);              // { pass, tier, name }
let hostTok = store.get('mtl:admin');     // logged-in host can watch and chat as the host
const dev = deviceId();
const S = { status: null, rendered: null, teardown: null, lastChat: 0, seen: new Set(), timers: [], tab: 'chat', shoutQ: [], shouting: false, seat: 'ok', vipRoom: null, count: 0 };

const liveApi = (a, extra = {}) => api('/api/live', { a, slug, pass: ticket && ticket.pass, device: dev, ...extra }, { headers: hostTok && !ticket ? { 'x-admin': hostTok } : {} });
const myName = () => store.get('mtl:name:' + slug) || (ticket && (ticket.name || '').split(' ')[0]) || (isHost() ? 'Manifest' : 'Fan');
const showCity = () => store.get('mtl:city', true) !== false;
const isHost = () => !!hostTok && !ticket;
const showName = () => billing(show)[0], showSub = () => billing(show)[1];
const isVip = () => (ticket && ticket.tier === 'vip') || isHost();
// every price here is what the fan pays in all: the ticket plus the streaming fee (allIn, common.js), with the fee spelled out under it
const paid = c => money(allIn(c, show.ff)), feeNote = c => { const f = feeOn(c, show.ff); return f ? `<span class="feenote">Includes a ${money(f)} streaming fee</span>` : '' };
const least = () => Math.max(show.ga.price, 100);   // pay what you want: the lowest ticket
const priceLabel = () => show.free ? 'Free' : show.ga.nyp ? `Pay what you want · from ${paid(least())}` : paid(show.ga.price);

function savePass(r) {
  ticket = { pass: r.pass, tier: r.tier, name: r.name || '' };
  store.set(PK, ticket);
}
function cleanUrl() { history.replaceState(null, '', location.pathname) }

async function init() {
  if (!slug) { app.innerHTML = '<div class="empty" style="margin:40px 16px">No show picked. <a href="/">See all shows</a></div>'; return }
  try { show = (await api(`/api/public?a=show&slug=${encodeURIComponent(slug)}${hostTok ? '&preview=1&t=' + Date.now() : ''}`)).show }
  catch (e) { app.innerHTML = `<div class="empty" style="margin:40px 16px">${esc(e.message)} <a href="/">See all shows</a></div>`; return }
  document.title = `${showName()} · Manifest Live`; mark(show);
  $('#topTitle').textContent = showName();

  if (qs.get('pass')) { const p = qs.get('pass'); ticket = { pass: p, tier: 'ga', name: '' }; try { const o = JSON.parse(atob(p.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))); ticket.tier = o.t; ticket.name = o.n } catch { } store.set(PK, ticket) }
  const paid = qs.get('paid'), tip = qs.get('tip'), code = qs.get('code');
  if (paid || tip || qs.get('pass') || code) cleanUrl();
  if (paid) {
    app.innerHTML = '<div class="empty" style="margin:40px 16px">Locking in your ticket…</div>';
    for (let i = 0; i < 4; i++) {
      try { savePass(await api('/api/public', { a: 'claim', slug, session: paid })); toast(ticket.tier === 'vip' ? "You're VIP. Welcome in" : "You're in! Welcome to the virtual crowd"); break }
      catch (e) { if (e.status === 402 && i < 3) { await new Promise(r => setTimeout(r, 2500)); continue } toast(e.message, true); break }
    }
  }
  if (!ticket && !hostTok) await memberIn();
  if (!hostTok) api('/api/pay', { a: 'visit', slug, d: dev }).catch(() => { });   // counts how many people opened this page, one per device
  if (ticket || hostTok) enterStage(); else renderGate();
  if (tip && ticket) api('/api/public', { a: 'tipclaim', slug, session: tip }).then(r => toast(`Tip sent: ${money(r.amount)}. It's in the chat`)).catch(e => toast(e.message, true));
  if (code && !ticket) codeModal(code);
}

// a member of this channel (joined on this phone, dj.js) walks right in
async function memberIn() {
  const h = show.dj && show.dj.handle, tok = h && store.get('mtl:mem:' + h); if (!tok || (show.status === 'ended' && !show.replay)) return;
  try { savePass(await api('/api/pay', { a: 'ticket', tok, slug })); toast(`You're in. Members watch ${show.dj.name} free`) } catch (e) { if (e.status === 401) store.del('mtl:mem:' + h) }
}

/* ============ the gate: buy, free access, codes ============ */
function renderGate(note = '') {
  stopTimers();
  let tier = 'ga';
  const v = show.vip;
  const status = show.status === 'live' ? `<span class="pill live">Live</span><span class="pill count">${ic('users')}${show.watching} watching</span>` : show.status === 'ended' ? (show.replay ? '<span class="pill">Replay</span>' : '<span class="pill">Ended</span>') : `<span class="kick">${esc(soon(show.startsAt))}</span>`;
  app.innerHTML = `<div class="gate">
    <div class="poster">${show.poster ? `<img src="${esc(show.poster)}" alt="${esc(showName())} flyer">` : `<div class="ph">${esc(showName())}</div>`}</div>
    <div class="ghead">
      <div class="row">${status}${v ? '<span class="pill vip">VIP available</span>' : ''}</div>
      <h1>${esc(showName())}</h1>
      <p class="lead">${esc([showSub(), show.venue, show.city].filter(Boolean).join(' · '))}${showSub() || show.venue || show.city ? '<br>' : ''}${esc(when(show.startsAt))}</p>
    </div>
    <div class="gbody">
      <div id="gateCd"></div>
      ${note ? `<p class="err" style="margin-top:12px">${esc(note)}</p>` : ''}
      ${show.status === 'ended' && !show.replay ? '<div class="card" style="margin-top:18px">This show is over. <a href="/channels">See what else is on</a>.</div>' : `
      <div class="tiers">
        <button class="tier on" data-tier="ga"><span class="nm">Virtual ticket</span><span class="price">${esc(priceLabel())}</span>${show.free || show.ga.nyp ? '' : feeNote(show.ga.price)}<span class="perks">Watch live on your phone · chat · join the virtual crowd · wave to the venue screen</span></button>
        ${v ? `<button class="tier vipt" data-tier="vip"><span class="nm">${ic('vip')}VIP virtual ticket</span><span class="price">${paid(v.price)}</span>${feeNote(v.price)}<span class="perks">${esc(v.perks || 'Everything in the virtual ticket, plus a VIP badge, the virtual meet & greet with the artist, and priority on the venue screen.')}</span>${v.cap ? `<span class="left pill ${v.left ? 'vip' : 'bad'}">${v.left ? v.left + ' left' : 'Sold out'}</span>` : ''}</button>` : ''}
      </div>
      <form id="buy" class="card">
        <div class="grid2">
          <label class="field"><span>First name</span><input type="text" name="name" autocomplete="given-name" maxlength="30" required></label>
          <label class="field"><span>Email</span><input type="email" name="email" autocomplete="email" required></label>
        </div>
        <label class="field ${show.ga.nyp ? '' : 'hidden'}" id="nypField"><span>Your price (USD)</span><input type="number" name="amount" min="${least() / 100}" step="1" value="${least() / 100}" inputmode="decimal"><small id="nypAll"></small></label>
        <label class="check"><input type="checkbox" name="optin" checked> <span>Email me show alerts and drops from Manifest</span></label>
        <button class="btn primary block" id="buyBtn" type="submit"></button>
        <p class="err" id="buyErr"></p>
        <div class="row" style="justify-content:space-between"><button type="button" class="linkish" id="haveTicket">Already have a ticket?</button><button type="button" class="linkish" id="haveCode">Have a guest-list code?</button></div>
        <p class="fine" style="margin:8px 0 0">Secure checkout by Stripe. ${show.dj || show.free ? '' : 'Promo codes work at checkout. '}Each ticket plays on one screen at a time. ${!show.free && show.ff ? 'The streaming fee pays for streaming the show and running the site. ' : ''}${show.free ? 'Free access is for people on the Manifest email list. ' : ''}We don't sell or share your info. Unsubscribe anytime. <a href="/privacy">Privacy policy</a></p>
      </form>`}
      ${show.dj && show.dj.handle && show.dj.name ? chanRow(show.dj) : ''}${show.dj && show.dj.join && !show.free ? `<a class="memrow" href="/artist/${encodeURIComponent(show.dj.handle)}?join=1">${ic('crown')}<span><b>Members watch free</b><small>Join ${esc(show.dj.name)} for ${money(show.dj.join.price)} a month</small></span></a>` : ''}
      ${aboutHtml()}
      <div id="upnext"></div>
    </div>
  </div>`;
  const cd = $('#gateCd'); upNext($('#upnext'), show);
  const tick = () => { const p = untilParts(show.startsAt); cd.innerHTML = p && show.status === 'scheduled' ? `<div class="count-down">${cdHtml(p)}</div>` : '' };
  tick(); S.timers.push(setInterval(tick, 1000));
  const form = $('#buy');
  if (!form) return;
  const btn = $('#buyBtn');
  const label = () => {
    const typed = Math.max(least(), Math.round(+form.amount.value * 100) || 0);
    if (tier === 'vip') btn.textContent = `Get VIP · ${paid(v.price)}`;
    else if (show.free) btn.textContent = 'Get free access';
    else btn.textContent = `Get my ticket · ${paid(show.ga.nyp ? typed : show.ga.price)}`;
    if (show.ga.nyp && show.ff) $('#nypAll').textContent = `You pay ${paid(typed)} with the ${money(feeOn(typed, show.ff))} streaming fee`;
    $('#nypField').classList.toggle('hidden', !(tier === 'ga' && show.ga.nyp));
    if (!show.payments && !(tier === 'ga' && show.free)) { btn.disabled = true; $('#buyErr').textContent = 'Ticket sales open soon.' } else { btn.disabled = false; $('#buyErr').textContent = '' }
  };
  label(); form.amount.addEventListener('input', label);
  $$('.tier').forEach(b => b.addEventListener('click', () => { if (b.querySelector('.pill.bad')) return; tier = b.dataset.tier; $$('.tier').forEach(x => x.classList.toggle('on', x === b)); label() }));
  form.addEventListener('submit', async e => {
    e.preventDefault();
    $('#buyErr').textContent = '';
    busy(btn, true);
    try {
      if (tier === 'ga' && show.free) {
        savePass(await api('/api/public', { a: 'rsvp', slug, email: form.email.value, name: form.name.value, optin: true }));
        store.set('mtl:name:' + slug, form.name.value.trim().split(' ')[0]);
        toast("You're in!"); enterStage(); return;
      }
      const r = await api('/api/public', { a: 'checkout', slug, tier, email: form.email.value, name: form.name.value, optin: form.optin.checked, amount: show.ga.nyp && tier === 'ga' ? Math.round(+form.amount.value * 100) : undefined });
      store.set('mtl:name:' + slug, form.name.value.trim().split(' ')[0]);
      location.href = r.url;
    } catch (err) { $('#buyErr').textContent = err.message; busy(btn, false) }
  });
  $('#haveTicket').addEventListener('click', restoreModal);
  $('#haveCode').addEventListener('click', () => codeModal(''));
  buyBar();
}

// on a phone the poster fills the first screen, so a ticket bar rides the bottom edge until the ticket form scrolls into view
let buyIO = null;
function buyBar() {
  dropBuyBar();
  const form = $('#buy'); if (!form || !('IntersectionObserver' in window)) return;
  const bar = document.createElement('div'); bar.id = 'buyBar'; bar.className = 'buybar'; bar.hidden = true;
  const price = show.free ? 'Get in free' : `Get my ticket · ${show.ga.nyp ? 'from ' + paid(least()) : paid(show.ga.price)}`;
  bar.innerHTML = `<div class="grow"><b>${esc(showName())}</b><span>${show.status === 'live' ? '<i class="dot"></i>Live now' : esc(when(show.startsAt))}</span></div><button type="button" class="btn primary">${esc(price)}</button>`;
  bar.querySelector('button').addEventListener('click', () => { form.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => { const f = form.querySelector('input[name=name]'); if (f && !f.value) f.focus({ preventScroll: true }) }, 450) });
  document.body.appendChild(bar);
  buyIO = new IntersectionObserver(([en]) => { bar.hidden = en.isIntersecting || en.boundingClientRect.top < 0 }, { threshold: 0.12 });
  buyIO.observe(form);
}
function dropBuyBar() { if (buyIO) { buyIO.disconnect(); buyIO = null } const b = document.getElementById('buyBar'); if (b) b.remove() }

// a set-times line that only repeats "… Presents" shows the show's own name instead
const setName = l => { const [main] = billing(show), a = show.artist || ''; return a && main !== a && l.endsWith(a) ? l.slice(0, -a.length) + main : l };
function aboutHtml(where = '') {
  if (!show.about && !(show.lineup || []).length) return '';
  return `<div class="about ${where}" ${where ? '' : 'style="padding-left:0;padding-right:0"'}>${show.lineup.length ? `<h3>Lineup</h3><ul>${show.lineup.map(l => `<li>${esc(setName(l))}</li>`).join('')}</ul>` : ''}${show.about ? `<h3>About</h3><p style="white-space:pre-line;margin:0">${esc(show.about)}</p>` : ''}</div>`;
}
const cdHtml = p => `${p.d ? `<div><b>${p.d}</b><span>days</span></div>` : ''}<div><b>${p.h}</b><span>hrs</span></div><div><b>${String(p.m).padStart(2, '0')}</b><span>min</span></div><div><b>${String(p.s).padStart(2, '0')}</b><span>sec</span></div>`;

function restoreModal() {
  modal(`<h3>Find my ticket</h3><p class="steel">Enter the email you used. Your ticket opens on this device.</p>
    <form id="rf"><label class="field"><span>Email</span><input type="email" name="email" autocomplete="email" required></label><button class="btn primary block">Open my ticket</button><p class="err"></p></form>`, {
    onOpen: (m, close) => m.querySelector('#rf').addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target, b = f.querySelector('button'); busy(b, true);
      try { savePass(await api('/api/public', { a: 'restore', slug, email: f.email.value })); close(); toast('Ticket found. Enjoy the show!'); enterStage() }
      catch (err) { f.querySelector('.err').textContent = err.message; busy(b, false) }
    })
  });
}
function codeModal(code) {
  modal(`<h3>Guest-list code</h3><p class="steel">Got a code from Manifest or the artist? Enter it here.</p>
    <form id="cf"><label class="field"><span>Code</span><input type="text" name="code" value="${esc(code)}" autocapitalize="characters" required></label>
    <div class="grid2"><label class="field"><span>First name</span><input type="text" name="name" maxlength="30" required></label><label class="field"><span>Email</span><input type="email" name="email" required></label></div>
    <label class="check"><input type="checkbox" name="optin" checked> <span>Email me show alerts from Manifest</span></label>
    <button class="btn primary block">Unlock</button><p class="err"></p></form>`, {
    onOpen: (m, close) => m.querySelector('#cf').addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target, b = f.querySelector('button'); busy(b, true);
      try { savePass(await api('/api/public', { a: 'redeem', slug, code: f.code.value, email: f.email.value, name: f.name.value, optin: f.optin.checked })); store.set('mtl:name:' + slug, f.name.value.trim().split(' ')[0]); close(); toast(ticket.tier === 'vip' ? "VIP unlocked" : "You're on the list"); enterStage() }
      catch (err) { f.querySelector('.err').textContent = err.message; busy(b, false) }
    })
  });
}

/* ============ the stage: player, chat, crowd, VIP ============ */
function enterStage() {
  stopTimers();
  const v = show.vip;
  app.innerHTML = `<div class="watch on">
    <section class="stage">
      <div class="player" id="player"></div>
      <div id="vipBanner"></div>
      <div class="infobar">
        <div class="row"><span id="stPill"></span><span class="pill count" id="cnt">${ic('users')}–</span>${isVip() && !isHost() ? '<span class="pill vip">' + ic('vip') + 'VIP</span>' : ''}${isHost() ? '<span class="pill">Host view</span>' : ''}</div>
        <div><h1 id="stTitle">${esc(showName())}</h1><div class="sub" id="stSub">${esc(subLine())}</div></div>
        <div class="actions"${isHost() ? ' style="flex-wrap:wrap"' : ''}>
          ${show.tips && !isHost() ? '<button class="btn" id="tipBtn">' + ic('tip') + 'Tip</button>' : ''}
          ${show.waves && !isHost() ? '<button class="btn" id="waveBtn">' + ic('hand') + 'Wave to the venue</button>' : ''}
          ${isHost() ? '<button class="btn" id="editShowBtn">' + ic('edit') + 'Edit show</button>' : ''}
          ${show.dj && show.dj.handle && !isHost() ? followBtn(show.dj.handle, show.dj.name) : ''}
          ${!isHost() ? '<button class="btn" id="bringBtn">' + ic('users') + 'Bring a friend</button><button class="btn" data-post>' + ic('camera') + 'Post</button>' : ''}
          <button class="btn" id="shareBtn">${ic('share')}Share</button>
          ${v && !isVip() ? '<button class="btn vip" id="upBtn">' + ic('vip') + 'Go VIP</button>' : ''}
          ${!isHost() ? '<button class="btn ghost" id="linkBtn">My ticket link</button><button class="btn ghost" data-flag>' + ic('flag') + 'Report</button>' : ''}
        </div>
      </div>
      ${aboutHtml('desk')}
      <div id="upnext"></div>
    </section>
    <aside class="side">
      <div class="tabs" role="tablist">
        <button class="on" data-tab="chat">Chat</button>
        <button data-tab="crowd">Crowd <span class="n" id="crowdN">–</span></button>
        ${v || isHost() ? '<button data-tab="vip">VIP</button>' : ''}
      </div>
      <div class="pane" id="pane-chat">
        <div style="position:relative;flex:1;min-height:0;display:flex;flex-direction:column">
          <div class="msgs" id="msgs" aria-live="polite"><div class="msg sys">Welcome to the virtual crowd. Be cool, have fun.</div></div>
          <button class="btn sm primary newpill hidden" id="newPill">New messages ↓</button>
        </div>
        <div class="composer">
          <div class="me"><span>Chatting as <b id="meName"></b></span><button id="editMe">Change name / city</button></div>
          <div class="emotes">${Object.entries(EMOTES).map(([k, e]) => `<button type="button" data-emote=":${k}:" title=":${k}:">${e}</button>`).join('')}</div>
          <form id="chatForm"><input type="text" id="chatIn" maxlength="200" placeholder="Send a message" autocomplete="off" enterkeyhint="send"><button class="btn primary" type="submit">Chat</button></form>
        </div>
      </div>
      <div class="pane hidden" id="pane-crowd"><div class="crowdpane"><div id="crowdPics"></div><div id="crowdBody"><p class="muted">Counting the crowd…</p></div></div></div>
      <div class="pane hidden" id="pane-vip"><div class="crowdpane" id="vipBody"></div></div>
    </aside>
    ${aboutHtml('mob')}
  </div>`;
  $('#meName').textContent = myName();
  { const r = $('.infobar .actions'), more = () => r.classList.toggle('more', r.scrollLeft + r.clientWidth < r.scrollWidth - 20); r.addEventListener('scroll', more, { passive: true }); addEventListener('resize', more); more(); document.fonts && document.fonts.ready.then(more) }   // the row fades at the edge while there's more to swipe to
  $$('.tabs button').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));
  $('#chatForm').addEventListener('submit', sendChat);
  $$('[data-emote]').forEach(b => b.addEventListener('click', () => { const i = $('#chatIn'); i.value = (i.value + ' ' + b.dataset.emote).trim() + ' '; i.focus() }));
  $('#editMe').addEventListener('click', meModal);
  $('#shareBtn').addEventListener('click', () => share(`${showName()} live on Manifest`, `${location.origin}/watch/${slug}`));
  $('#editShowBtn') && $('#editShowBtn').addEventListener('click', editThisShow);
  $('#tipBtn') && $('#tipBtn').addEventListener('click', tipModal);
  $('#waveBtn') && $('#waveBtn').addEventListener('click', waveModal);
  $('#upBtn') && $('#upBtn').addEventListener('click', upgrade);
  $('#linkBtn') && $('#linkBtn').addEventListener('click', linkModal);
  const msgs = $('#msgs');
  msgs.addEventListener('scroll', () => { if (nearBottom()) $('#newPill').classList.add('hidden') });
  $('#newPill').addEventListener('click', () => { msgs.scrollTop = msgs.scrollHeight; $('#newPill').classList.add('hidden') });
  renderVip();
  setStatus(show.status); if (show.status !== 'live') upNext($('#upnext'), show);
  beat(); pollChat();
  // the crowd heartbeat keeps its beat even on a weak signal (so you stay in the count); chat and the crowd list slow down there
  S.timers.push(every(15000, beat, 1));
  S.timers.push(every(3000, pollChat));
  S.timers.push(every(15000, () => { if (S.tab === 'crowd') return loadCrowd() }));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { beat(); pollChat() } });
}
function stopTimers() { S.timers.forEach(clearInterval); S.timers = []; dropBuyBar() }
const subLine = () => [showSub(), [show.venue, show.city].filter(Boolean).join(', '), when(show.startsAt)].filter(Boolean).join(' · ');

/* ---------- host: edit the show right here (date, time, title, price, soundcheck) ---------- */
async function editThisShow() {
  const b = $('#editShowBtn'); busy(b, true);
  try {
    const m = await import('./djbook.js');
    await m.editShow({ slug, onSaved: async () => {
      try { show = (await api(`/api/public?a=show&slug=${encodeURIComponent(slug)}&preview=1&t=${Date.now()}`)).show } catch { return }
      document.title = `${showName()} · Manifest Live`;
      $('#topTitle').textContent = showName();
      const h = $('#stTitle'), sb = $('#stSub'); if (h) h.textContent = showName(); if (sb) sb.textContent = subLine();
      S.rendered = null; setStatus(show.status);
    } });
  } catch (e) { toast(e.message, true) }
  busy(b, false);
}

function setTab(t) {
  S.tab = t;
  $$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  $$('.pane').forEach(p => p.classList.toggle('hidden', p.id !== 'pane-' + t));
  if (t === 'crowd') loadCrowd();
  if (t === 'vip') renderVip();
  if (t === 'chat') { const m = $('#msgs'); m.scrollTop = m.scrollHeight }
}

function setStatus(st) {
  const pill = $('#stPill');
  if (pill) pill.outerHTML = `<span id="stPill" class="pill ${st === 'live' ? 'live' : ''}">${st === 'live' ? 'Live' : st === 'ended' ? (show.replay ? 'Replay' : 'Ended') : 'Starting soon'}</span>`;
  if (S.rendered === st && S.seat === 'ok') return;
  S.status = st; show.status = st;
  renderPlayer();
}

async function renderPlayer() {
  const box = $('#player'); if (!box) return;
  if (S.teardown) { try { S.teardown() } catch { } S.teardown = null }
  box.innerHTML = '';
  S.rendered = S.status;
  const pk = $('#peekBtn'); if (pk && !(S.status === 'scheduled' && !S.peek && isHost())) pk.remove();
  if (S.seat === 'taken') return seatBlock();
  if (S.status === 'scheduled' && !isHost()) return waitCard(box);
  if (S.status === 'scheduled' && !S.peek) return hostWait(box);
  if (S.status === 'ended' && !show.replay && !isHost()) { box.innerHTML = `<div class="waitcard" ${bg()}><div><h2>That's a wrap</h2><p>Thanks for being in the virtual crowd tonight.</p></div></div>`; return }
  box.innerHTML = `<div class="waitcard" ${bg()}><div><h2>Connecting…</h2></div></div>`;
  try {
    const src = await liveApi('play');
    if (src.kind === 'wait') return waitCard(box);
    if (src.kind === 'none') { box.innerHTML = `<div class="waitcard" ${bg()}><div><h2>Stand by</h2><p>${esc(src.reason || 'The stream will start here.')}</p></div></div>`; return }
    S.teardown = await mountPlayer(box, src, { title: showName(), poster: show.poster });
  } catch (e) {
    if (e.data && e.data.seat === 'taken') { S.seat = 'taken'; return seatBlock() }
    box.innerHTML = `<div class="waitcard" ${bg()}><div><h2>Stand by</h2><p>${esc(e.message)}</p><button class="btn" style="margin-top:12px" id="retryPl">Try again</button></div></div>`;
    $('#retryPl').addEventListener('click', renderPlayer);
  }
}
const bg = () => show.poster ? `style="background-image:url('${esc(show.poster)}')"` : '';
function waitCard(box) {
  box.innerHTML = `<div class="waitcard" ${bg()}><div><span class="pill count">You're in</span><h2 style="margin-top:12px">The stream starts here</h2><p>${esc(when(show.startsAt))} · Pre-show chat is open</p><div class="count-down" id="cd"></div></div></div>`;
  const tick = () => { const el = $('#cd'); if (!el) return; const p = untilParts(show.startsAt); el.innerHTML = p ? cdHtml(p) : '<div><b>Any</b><span>minute</span></div>' };
  tick(); S.timers.push(setInterval(tick, 1000));
}
// what the host sees before the show starts: when it is, and a way to check the stream early (soundcheck)
// (the Check button sits with Edit show under the player: on a phone the 16:9 player has no room for it)
function hostWait(box) {
  box.innerHTML = `<div class="waitcard" ${bg()}><div><h2>Not live yet</h2><p>${esc(when(show.startsAt))}. When ${esc(show.artist || 'the artist')} starts streaming, it plays here.</p><div class="count-down" id="cd"></div></div></div>`;
  const tick = () => { const el = $('#cd'); if (!el) return; const p = untilParts(show.startsAt); el.innerHTML = p ? cdHtml(p) : '<div><b>Any</b><span>minute</span></div>' };
  tick(); S.timers.push(setInterval(tick, 1000));
  const ed = $('#editShowBtn');
  if (ed && !$('#peekBtn')) {
    ed.insertAdjacentHTML('afterend', '<button class="btn" id="peekBtn">' + ic('play') + 'Check stream</button>');
    $('#peekBtn').addEventListener('click', () => { S.peek = true; renderPlayer() });
  }
}
function seatBlock() {
  const box = $('#player');
  if (S.teardown) { try { S.teardown() } catch { } S.teardown = null }
  box.innerHTML = `<div class="blocker"><div><h2>Playing on another screen</h2><p class="steel">Your ticket is open on a different phone or computer. Each ticket plays on one screen at a time.</p><button class="btn primary" id="takeBtn" style="margin-top:12px">Watch here instead</button></div></div>`;
  S.rendered = 'blocked';
  $('#takeBtn').addEventListener('click', async () => { await beat(true); if (S.seat === 'ok') renderPlayer() });
}

async function beat(takeover) {
  try {
    const r = await liveApi('beat', { name: myName(), city: showCity(), takeover: takeover === true });
    S.count = r.count;
    $('#cnt').innerHTML = `${ic('users')}${Number(r.count) || 0} in the virtual crowd`;
    $('#topCount').innerHTML = `${ic('users')}${Number(r.count) || 0}`; $('#topCount').classList.remove('hidden');
    $('#crowdN').textContent = r.count;
    if (r.seat === 'revoked') { S.seat = 'taken'; $('#player').innerHTML = '<div class="blocker"><div><h2>This ticket moved on</h2><p class="steel">It was refunded, or given to a friend.</p></div></div>'; return }
    if (r.seat === 'taken' && S.seat !== 'taken') { S.seat = 'taken'; seatBlock() }
    else if (r.seat === 'ok' && S.seat === 'taken') { S.seat = 'ok'; S.rendered = null }
    if (r.status !== S.status || S.rendered === null) setStatus(r.status);
    const roomChanged = (r.vipRoom || null) !== S.vipRoom || r.vipRoomOpen !== S.vipRoomOpen;
    S.vipRoom = r.vipRoom || null; S.vipRoomOpen = r.vipRoomOpen;
    if (roomChanged) { renderVip(); if (S.vipRoom && isVip()) toast('The VIP room is open!') }
    for (const m of r.inbox || []) S.shoutQ.push(m);
    nextShout();
  } catch (e) {
    if (e.status === 401) { store.del(PK); ticket = null; if (hostTok) { store.del('mtl:admin'); hostTok = null } renderGate('Your ticket needs to be opened again.') }
  }
}

/* ---------- chat ---------- */
const nearBottom = () => { const m = $('#msgs'); return !m || m.scrollHeight - m.scrollTop - m.clientHeight < 80 };
async function pollChat() {
  try {
    const r = await liveApi('chat', { since: S.lastChat });
    // the stage (stage.js switches the player to whoever the host puts on) rides along with the chat poll
    if ('stg' in r) window.dispatchEvent(new CustomEvent('mtl:stage', { detail: { stg: r.stg, px: r.px || 0, now: r.now, status: S.status } }));
    addMsgs(r.msgs || []);
    for (const id of r.del || []) { const el = document.querySelector(`.msg[data-id="${id}"]`); if (el) el.remove() }
  } catch { }
}
function addMsgs(list) {
  const box = $('#msgs'); if (!box) return;
  const stick = nearBottom();
  let added = 0;
  for (const m of list) {
    if (S.seen.has(m.id)) continue;
    S.seen.add(m.id); S.lastChat = Math.max(S.lastChat, m.id); added++;
    const d = document.createElement('div');
    d.dataset.id = m.id;
    if (m.b === 'sys') { d.className = 'msg sys'; d.textContent = emotify(plain(m.t)) }
    else if (m.b === 'tip') {
      d.className = 'msg tip';
      d.innerHTML = `<span class="amt">${money(m.amt)}</span><span class="who" style="color:${esc(m.c)}">${esc(m.n)}</span> tipped${m.t ? ': ' : '!'}<span class="tx"></span>`;
      d.querySelector('.tx').textContent = emotify(m.t || '');
    } else {
      d.className = 'msg' + (m.n === myName() ? ' mine' : '');
      const badge = m.b === 'host' ? '<span class="bd host">HOST</span>' : (m.b === 'vip' ? '<span class="bd vip">VIP</span>' : '') + (m.m ? '<span class="bd mem">MEMBER</span>' : '');
      d.innerHTML = `${badge}<span class="who" style="color:${esc(m.c || '#e9edf1')}">${esc(m.n)}</span>: <span class="tx"></span>`;
      d.querySelector('.tx').textContent = emotify(m.t);
    }
    box.appendChild(d);
  }
  while (box.children.length > 250) box.firstElementChild.remove();
  if (!added) return;
  if (stick) box.scrollTop = box.scrollHeight; else $('#newPill').classList.remove('hidden');
}
async function sendChat(e) {
  e.preventDefault();
  const i = $('#chatIn'), text = i.value.trim();
  if (!text) return;
  i.value = '';
  try { const r = await liveApi('send', { text, name: myName() }); addMsgs([r.msg]); const m = $('#msgs'); m.scrollTop = m.scrollHeight }
  catch (err) { i.value = text; toast(err.message, true) }
}
function meModal() {
  modal(`<h3>You in the crowd</h3><form id="mf"><label class="field"><span>Name in chat & crowd</span><input type="text" name="name" maxlength="30" value="${esc(myName())}" required></label>
    <label class="check"><input type="checkbox" name="city" ${showCity() ? 'checked' : ''}> <span>Show my city on the crowd map and venue screen (city only, never your exact location)</span></label>
    <button class="btn primary block">Save</button></form>`, {
    onOpen: (m, close) => m.querySelector('#mf').addEventListener('submit', e => { e.preventDefault(); store.set('mtl:name:' + slug, e.target.name.value.trim().slice(0, 30)); store.set('mtl:city', e.target.city.checked); $('#meName').textContent = myName(); close(); beat() })
  });
}

/* ---------- the virtual crowd ---------- */
async function loadCrowd() {
  try {
    const c = await liveApi('crowd');
    const max = Math.max(1, ...c.cities.map(x => x.n));
    $('#crowdBody').innerHTML = `<div class="bignum">${c.count}<small>in the virtual crowd${c.cityCount ? ` · from ${c.cityCount} ${c.cityCount === 1 ? 'city' : 'cities'}` : ''}</small></div>
      <p class="muted small" style="margin:10px 0 0">Peak tonight: ${c.peak}${c.vip ? ` · ${c.vip} VIP` : ''}</p>
      ${c.cities.length ? `<div class="bars">${c.cities.slice(0, 10).map(x => `<div class="bar"><i style="width:${Math.round(x.n / max * 100)}%"></i><span>${esc(x.label)}</span><span>${x.n}</span></div>`).join('')}</div>` : '<div style="height:16px"></div>'}
      <h3 style="font-size:18px;margin:0 0 10px">Who's here</h3>
      <div class="faces">${c.names.map(p => `<span class="face ${p.t === 'vip' ? 'vip' : ''}"><i style="background:${p.t === 'vip' ? 'var(--vip)' : 'var(--steel)'}">${esc((p.n || '?')[0].toUpperCase())}</i>${esc(p.n)}${p.city ? ` <span class="c">· ${esc(p.city)}</span>` : ''}</span>`).join('') || '<span class="muted">Just you so far. Share the link!</span>'}</div>
      <p class="fine" style="margin-top:16px">Cities come from your connection and are shown city-level only. Turn yours off under "Change name / city".</p>`;
  } catch (e) { $('#crowdBody').innerHTML = `<p class="muted">${esc(e.message)}</p>` }
}

/* ---------- VIP ---------- */
function renderVip() {
  const body = $('#vipBody'), banner = $('#vipBanner');
  if (banner) banner.innerHTML = S.vipRoom && isVip() ? `<div class="vipbanner"><span style="font-size:22px">${ic('vip')}</span><div class="grow"><b>VIP meet &amp; greet is open</b><div class="small steel">Tap to join the artist live.</div></div><a class="btn vip sm" href="${esc(S.vipRoom)}" target="_blank" rel="noopener">Join</a></div>` : '';
  if (!body) return;
  if (isVip()) {
    body.innerHTML = `<span class="pill vip">${ic('vip')}${isHost() ? 'Host' : 'You are VIP'}</span><h2 style="font-size:30px;margin:12px 0 6px">Virtual meet &amp; greet</h2>
      ${S.vipRoom ? `<p class="steel">The room is open now. Say hi to the artist face to face.</p><a class="btn vip block" href="${esc(S.vipRoom)}" target="_blank" rel="noopener">Join the VIP room</a><p class="fine" style="margin-top:10px">Opens in a new tab. Allow camera and mic so they can see you. You might show up on the screen at the venue!</p>`
        : `<p class="steel">The host opens the room during the show. When it opens you'll get a pop-up here, so keep this page open.</p>`}
      ${show.vip && show.vip.perks ? `<div class="sep"></div><p class="small steel" style="white-space:pre-line">${esc(show.vip.perks)}</p>` : ''}`;
  } else if (show.vip) {
    body.innerHTML = `<h2 style="font-size:30px;margin:0 0 6px">Go VIP</h2><p class="steel">${esc(show.vip.perks || 'VIP badge in chat, the virtual meet & greet with the artist, and priority on the venue screen.')}</p>
      <button class="btn vip block" id="upBtn2">Upgrade to VIP</button>${S.vipRoomOpen ? '<p class="small" style="margin-top:10px;color:var(--vip)">The VIP room is open right now.</p>' : ''}`;
    $('#upBtn2').addEventListener('click', upgrade);
  }
}
async function upgrade() {
  if (!ticket) return;
  const up = Math.max(50, show.vip.price - (show.ga.price || 0)), f = feeOn(up, show.ff); if (!confirm(`Upgrade to VIP for ${paid(up)}?${f ? ` That includes a ${money(f)} streaming fee.` : ''}`)) return;
  try { const r = await api('/api/public', { a: 'checkout', slug, tier: 'upgrade', pass: ticket.pass, optin: true }); location.href = r.url }
  catch (e) { toast(e.message, true) }
}

/* ---------- shoutouts from the stage ---------- */
function nextShout() {
  if (S.shouting || !S.shoutQ.length) return;
  const m = S.shoutQ.shift();
  S.shouting = true;
  try { navigator.vibrate && navigator.vibrate([120, 60, 120]) } catch { }
  const d = document.createElement('div');
  d.className = 'shout';
  d.innerHTML = `<div class="inner"><div class="burst">${ic('megaphone')}</div><div class="kicker">Shoutout from the stage</div><h2></h2><div class="from"></div><button class="btn primary">Love it</button></div>`;
  d.querySelector('h2').textContent = emotify(m.msg).replace(/^[\u{1F393}\u{1F3C6}]\s*/u, '');   // the automatic ones (you're in the chair, a winner)
  d.querySelector('.from').textContent = '— ' + (m.from || 'Manifest');
  const done = () => { d.remove(); S.shouting = false; setTimeout(nextShout, 400) };
  d.querySelector('button').addEventListener('click', done);
  document.body.appendChild(d);
  setTimeout(() => { if (d.isConnected) done() }, 15000);
}

/* ---------- tips, waves, links ---------- */
function tipModal() {
  let amt = 1000;
  modal(`<h3>Tip the artist</h3><p class="steel">Your tip pops up in chat and on the screen at the venue.</p>
    <div class="chips">${[500, 1000, 2000, 5000].map(a => `<button type="button" data-amt="${a}" class="${a === amt ? 'on' : ''}">${money(a)}</button>`).join('')}<button type="button" data-amt="custom">Other</button></div>
    <form id="tf"><label class="field hidden" id="customAmt"><span>Amount (USD)</span><input type="number" name="custom" min="${show.dj ? 5 : 1}" max="500" step="1" inputmode="decimal"></label>
    <label class="field"><span>Message (optional)</span><input type="text" name="msg" maxlength="140" placeholder="Play the drop!"></label>
    <button class="btn vip block">Send tip</button><p class="err"></p></form>`, {
    onOpen: (m) => {
      m.querySelectorAll('[data-amt]').forEach(b => b.addEventListener('click', () => {
        m.querySelectorAll('[data-amt]').forEach(x => x.classList.toggle('on', x === b));
        const custom = b.dataset.amt === 'custom'; m.querySelector('#customAmt').classList.toggle('hidden', !custom);
        if (!custom) amt = +b.dataset.amt; else m.querySelector('[name=custom]').focus();
      }));
      m.querySelector('#tf').addEventListener('submit', async e => {
        e.preventDefault(); const f = e.target, b = f.querySelector('button');
        const a = !f.querySelector('#customAmt').classList.contains('hidden') ? Math.round(+f.custom.value * 100) : amt;
        busy(b, true);
        try { const r = await api('/api/public', { a: 'tip', slug, pass: ticket.pass, amount: a, msg: f.msg.value, name: myName() }); location.href = r.url }
        catch (err) { f.querySelector('.err').textContent = err.message; busy(b, false) }
      });
    }
  });
}
function waveModal() {
  let photo = '';
  modal(`<h3>Wave to the venue</h3><p class="steel">Send a selfie and a quick message. When the host approves it, it pops up on the big screen at the show.</p>
    <label class="wavepic" id="wp"><span>${ic('camera')}<br>Tap to add a selfie</span><input type="file" accept="image/*" hidden></label>
    <form id="wf"><label class="field"><span>Message</span><input type="text" name="msg" maxlength="100" placeholder="Hey from El Paso! Wish I was there"></label>
    <button class="btn primary block">Send my wave</button><p class="err"></p><p class="fine">Keep it friendly. Photos are only shown on the venue screen and are deleted after 3 days.</p></form>`, {
    onOpen: (m, close) => {
      const wp = m.querySelector('#wp'), inp = wp.querySelector('input');
      inp.addEventListener('change', async () => {
        try { photo = await shrinkImage(inp.files[0]); wp.style.backgroundImage = `url('${photo}')`; wp.querySelector('span').textContent = '' }
        catch (err) { m.querySelector('.err').textContent = err.message }
      });
      m.querySelector('#wf').addEventListener('submit', async e => {
        e.preventDefault(); const f = e.target, b = f.querySelector('button'); busy(b, true);
        try { await liveApi('wave', { msg: f.msg.value, photo, name: myName(), city: showCity() }); close(); toast('Wave sent! Watch for it on the venue screen') }
        catch (err) { f.querySelector('.err').textContent = err.message; busy(b, false) }
      });
    }
  });
}
function linkModal() {
  const url = `${location.origin}/watch/${slug}?pass=${encodeURIComponent(ticket.pass)}`;
  modal(`<h3>Your ticket link</h3><p class="steel">Open this link to watch on another phone, tablet or TV browser. It's your ticket, so don't post it. One screen plays at a time.</p>
    <div class="copybox"><code>${esc(url)}</code><button class="btn sm" id="cpy">Copy</button></div>
    <p class="steel" style="margin:18px 0 10px">Can’t make it?</p><button class="btn block" data-close data-give>${ic('ticket')}Give this ticket to a friend</button>`, { onOpen: m => m.querySelector('#cpy').addEventListener('click', () => copy(url, 'Ticket link copied')) });
}

init();
wireFollow();
