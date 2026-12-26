// The room: the video, the chat, the crowd, VIP. watch.js opens it once there's a ticket (or for Manifest's own login), and W is what they share: the show, the
// ticket, who it belongs to. On a phone the screen is the room: the picture, the show's name, four buttons and the chat with its box always on it. On a computer the
// chat stands beside the picture. Around it: stage.js (guests on stage), cams.js (crowd cams), live2.js (merch, tip goal, clips, squads), keep.js, ticket.js.
import { $, $$, api, esc, money, toast, modal, busy, store, plain, shrinkImage, share, copy, every, allIn, feeOn, over, ask, billing, toCome, VIP } from './common.js';
import { showTime, day, clock } from './time.js';
import { ic } from './icons.js';
import { upNext } from './upnext.js';
import { mountSets, countdown } from './lineup.js';
import { followBtn, chanRow } from './follow.js';
import { mountPlayer, warm, onAir } from './player.js';
import { CODES, rx, rxName, rxChar, drawn, onlyRx } from './reactions.js';
import { ticketScreen, invite, remind, reminded } from './ticket.js';
import { going } from './list.js';
import { guestSound } from './stage.js';
import { mountCams, camsNow } from './cams.js';
import { mountKeep, locked } from './keep.js';
import { mountExtras } from './live2.js';

const app = $('#app'), html = document.documentElement, wide = matchMedia('(min-width: 980px) and (min-height: 501px)');
let W = null, S = {}, info = null;
const fresh = () => ({ status: null, rendered: null, teardown: null, lastChat: 0, seen: new Set(), timers: [], tab: 'chat', shoutQ: [], shouting: false, seat: 'ok', vipRoom: null, vipRoomOpen: false, count: 0, peek: false, lost: 0, rx: [], rxT: 0, rxAt: 0 });
const live = (a, extra = {}) => api('/api/live', { a, slug: W.slug, pass: W.ticket && W.ticket.pass, device: W.dev, ...extra }, { headers: W.isHost() ? { 'x-admin': W.host } : {} });
const host = () => W.isHost(), vip = () => W.vip() || host(), myName = () => W.fan() || (host() ? 'Manifest' : 'Fan'), showCity = () => store.get('mtl:city', true) !== false, link = () => `${location.origin}/watch/${encodeURIComponent(W.slug)}`;
const stop = () => { (S.timers || []).forEach(clearInterval); S.timers = []; clearTimeout(S.rxT); clearTimeout(S.again) };

/* ---------- opening it ---------- */
export function enterRoom(w) {
  stop(); if (S.teardown) try { S.teardown() } catch { } W = w; S = fresh(); const s = W.show, v = s.vip, was = $('#player', app);   // the flyer the page drew first stays where it is
  app.innerHTML = `<div class="watch on"><section class="stage" aria-label="The show">
      <div class="player" id="player"></div><button type="button" class="snd" id="snd" hidden>${ic('mute')}Sound is off<b>Turn it on</b></button><div id="stageAt"></div><div id="camsAt"></div><div id="vipBanner"></div>
      <div class="infobar"><div><h1 id="stTitle">${esc(W.name())}</h1><p class="sub" id="stSub"></p></div><div class="four" id="four"></div></div><div id="below"></div></section>
    <aside class="side" aria-label="Chat and more"><div class="tabs" role="tablist">
        <button type="button" class="on" data-tab="chat">Chat</button><button type="button" data-tab="crowd">Crowd<span class="n" id="crowdN"></span></button><button type="button" data-tab="show">Show</button>${VIP && (v || host()) ? '<button type="button" data-tab="vip">VIP</button>' : ''}</div>
      <div class="pane" id="pane-chat"><div class="chatw"><div class="msgs" id="msgs" role="log" aria-live="polite" tabindex="0" aria-label="Chat"><div class="msg sys" data-tip="1">Welcome in. Be kind. Tap a message to report it or block someone.</div></div><button type="button" class="btn sm primary newpill hidden" id="newPill">New messages</button></div>
        <div class="composer"><div class="me"><button type="button" id="editMe">Your name in the chat</button></div><div class="emotes" id="rxs" hidden>${CODES.map(k => `<button type="button" data-rx="${k}" aria-label="${esc(rxName(k))}">${rx(k)}</button>`).join('')}</div>
          <form id="chatForm"><button type="button" class="rxb" id="rxBtn" aria-label="Reactions" aria-expanded="false" aria-controls="rxs">${rx('fire')}</button><input type="text" id="chatIn" maxlength="200" autocomplete="off" enterkeyhint="send" aria-label="Your message"><button class="btn primary" type="submit">Send</button></form></div></div>
      <div class="pane hidden" id="pane-crowd"><div class="crowdpane"><div id="who" class="no"></div><div id="crowdPics"></div><div id="crowdBody"><p class="muted">Counting…</p></div></div></div>
      <div class="pane hidden" id="pane-show"><div class="crowdpane" id="showPane"></div></div><div class="pane hidden" id="pane-vip"><div class="crowdpane vipp" id="vipBody"></div></div></aside></div>`;
  if (was) $('#player').replaceWith(was);
  info = document.createElement('div'); info.className = 'shwi'; info.id = 'shwi';
  info.innerHTML = `<section class="shwf">${facts()}</section><div id="xtra"></div><div id="keepcard"></div><section id="sSets"></section>${s.about ? `<section class="abt"><div class="sech"><h2>About</h2></div><p>${esc(s.about)}</p></section>` : ''}${s.dj && s.dj.handle && s.dj.name ? `<section>${chanRow(s.dj)}</section>` : ''}<section id="upnext"></section>`;
  place(); tabs(); chat(); four(); vipTab(); mountSets($('#sSets', info), s); mountExtras(W, $('#xtra', info)); mountCams(W, { vip: VIP ? upgrade : null }); credit();
  setStatus(s.status); beat(); pollChat();
  // the heartbeat keeps its beat even on a weak signal (so you stay in the count); the chat and the crowd list slow down there
  S.timers.push(every(15000, beat, 1), every(3000, pollChat), every(15000, () => { if (S.tab === 'crowd') return loadCrowd() }), setInterval(sound, 900), setInterval(clockTick, 1000));
}
const facts = () => { const s = W.show, t = showTime(s.startsAt), where = [s.venue, s.city].filter(Boolean).join(', '); return [[W.sub()], [t.line, ' class="d"'], [where && `Live from ${where}`]].filter(x => x[0]).map(([x, c = '']) => `<p${c}>${esc(x)}</p>`).join('') };
// about the show: under the picture on a computer, a tab of its own on a phone
const place = () => { if (!info || !$('#below')) return; (wide.matches ? $('#below') : $('#showPane')).append(info); if (wide.matches && S.tab === 'show') setTab('chat') };
wide.addEventListener('change', place);
document.addEventListener('visibilitychange', () => { if (!document.hidden && W && $('.watch.on', app)) { beat(); pollChat() } });
document.addEventListener('mtl:keep', () => { const k = $('#keepcard'); if (!k || !k.firstChild) return toast('This show isn’t for sale to keep.'); if (!wide.matches) setTab('show'); k.scrollIntoView({ block: 'center' }) });

/* ---------- the four buttons under the picture, and More ---------- */
const btn = (id, icon, text, attr = '') => `<button type="button" id="${id}" ${attr}>${ic(icon)}${text}</button>`;
function four() {
  const el = $('#four'); if (!el) return; const s = W.show, end = S.status === 'ended' || S.status === 'scheduled' && !toCome(s);
  // a wave only ever shows on the screen at the venue, so a show without one doesn't offer it
  el.innerHTML = host() ? btn('editShowBtn', 'edit', 'Edit show') + (S.status === 'scheduled' && !S.peek ? btn('peekBtn', 'play', 'Preview') : '') + (!end && !s.practice && s.published !== false ? btn('fanBtn', 'ticket', 'Tickets') : '') + btn('shareBtn', 'share', 'Share')
    : (end ? btn('postBtn', 'camera', 'Post', 'data-post') + btn('shareBtn', 'share', 'Share') : (s.tips ? btn('tipBtn', 'tip', 'Tip') : '') + (s.waves && s.venue ? btn('waveBtn', 'hand', 'Wave') : '') + btn('invBtn', 'invite', 'Invite')) + btn('moreBtn', 'more', 'More', 'aria-haspopup="dialog"');
  const on = (id, fn) => { const b = $('#' + id, el); if (b) b.addEventListener('click', () => fn(b)) };
  on('tipBtn', tipSheet); on('waveBtn', waveSheet); on('invBtn', () => invite(W)); on('moreBtn', more); on('editShowBtn', editShow); on('fanBtn', () => { location.href = `/watch/${encodeURIComponent(W.slug)}?fan=1` }); on('peekBtn', () => { S.peek = true; four(); renderPlayer() }); on('shareBtn', () => share(`${W.name()} on Manifest`, link()));
}
function more() {
  const s = W.show, x = W.extra(), on = S.status === 'live', up = S.status === 'scheduled', el = document.createElement('div'); el.id = 'more';
  const row = (icon, text, attr, small = '') => `<button type="button" class="btn" ${attr}>${ic(icon)}<span>${text}${small ? `<small>${small}</small>` : ''}</span></button>`, set = (title, ...L) => { const h = L.filter(Boolean).join(''); return h ? `<section><h3>${title}</h3>${h}</section>` : '' };
  el.innerHTML = `<div class="mo" role="dialog" aria-modal="true" aria-label="More" tabindex="-1"><button type="button" class="x" aria-label="Close" data-shut>${ic('close', 'alone')}</button><div class="actions">
    ${set('With friends', up || on ? row('chat', 'Squad chat', 'data-go="squad"', 'A private chat with your friends, beside the show') : '', S.status === 'ended' ? '' : row('camera', 'Post a photo', 'data-post'), S.status === 'ended' ? '' : row('share', 'Share this show', 'id="shareBtn"'))}
    ${set('This show', on && x.clips ? row('clip', 'Clip the last 30 seconds', 'data-go="clip"') : '', up ? row(reminded(W.slug) ? 'check' : 'bell', reminded(W.slug) ? 'Reminder is set' : 'Remind me', 'data-go="remind"') : '', s.vip && !vip() && S.status !== 'ended' ? row('vip', 'Go VIP', 'id="upBtn"', esc(money(allIn(upPrice(), s.ff)))) : '', s.dj && s.dj.handle ? followBtn(s.dj.handle, s.dj.name, 'q') : '')}
    ${set('You', row('ticket', 'Your ticket', 'data-go="ticket"'), row('screen', 'Watch on another screen', 'data-go="link"'), S.status === 'ended' ? '' : row('user', 'Give this ticket to a friend', 'data-give'), row('edit', 'Your name in the chat', 'data-go="name"', esc(myName())), $('.composer .chatrules') ? row('ban', 'Chat rules, and people you’ve blocked', 'data-go="rules"') : '', row('flag', 'Report this show', 'data-flag'))}</div></div>`;
  const fol = $('.fol', el); if (fol) { const say = () => { if (!$('.i', fol)) fol.insertAdjacentHTML('afterbegin', ic('bell')); if (!$('small', fol)) fol.insertAdjacentHTML('beforeend', ` ${esc(s.dj.name)}`) }; say() }
  let done = () => { }; const close = () => { if (!el.isConnected) return; removeEventListener('click', tap, true); el.remove(); done() };
  // it closes first, then does what was asked (other scripts listen for their own buttons, so this looks before they do)
  const go = { squad: () => W.squad(), clip: () => W.clip(), remind: () => remind(W, null), ticket: () => ticketScreen(W), link: linkSheet, name: nameSheet, rules: () => $('.composer .chatrules').click() };
  const tap = e => { if (!el.contains(e.target)) return; const b = e.target.closest('button,a'); if (e.target === el || (b && b.hasAttribute('data-shut'))) return close(); if (!b) return; const k = b.dataset.go, upg = b.id === 'upBtn'; setTimeout(() => { close(); if (k) go[k](); else if (upg) upgrade() }, 0) };
  addEventListener('click', tap, true); document.body.append(el); done = over(el, close);
}

/* ---------- the tabs ---------- */
function tabs() {
  const box = $('.watch .tabs', app), sync = () => $$('button', box).forEach(b => {   // the Contest tab (lesson.js) adds itself, and looks after its own pane
    const k = b.dataset.tab, on = b.classList.contains('on'), p = $('#pane-' + k); b.setAttribute('role', 'tab'); b.id = b.id || 'tab-' + k; b.setAttribute('aria-selected', String(on)); b.setAttribute('aria-controls', 'pane-' + k); b.tabIndex = on ? 0 : -1; if (p) { p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', b.id) } });
  box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (['chat', 'crowd', 'show', 'vip'].includes(b.dataset.tab)) setTab(b.dataset.tab); else S.tab = b.dataset.tab; setTimeout(sync, 0) });
  box.addEventListener('keydown', e => { if (!/^Arrow(Left|Right)$/.test(e.key)) return; const L = $$('button', box).filter(b => b.offsetParent), i = L.indexOf(document.activeElement), n = L[(i + (e.key === 'ArrowRight' ? 1 : -1) + L.length) % L.length]; if (n) { e.preventDefault(); n.click(); n.focus() } });
  new MutationObserver(sync).observe(box, { childList: true }); sync(); S.sync = sync;
}
function setTab(t) {
  S.tab = t; $$('.watch .tabs button', app).forEach(b => b.classList.toggle('on', b.dataset.tab === t)); $$('.watch .pane', app).forEach(p => p.classList.toggle('hidden', p.id !== 'pane-' + t)); if (S.sync) S.sync();
  if (t === 'crowd') loadCrowd(); if (t === 'vip') vipTab(); if (t === 'chat') { const m = $('#msgs'); m.scrollTop = m.scrollHeight }
}

/* ---------- is it on? ---------- */
function setStatus(st) {
  const changed = st !== S.status; S.status = st; W.show.status = st; $('.watch', app).dataset.st = st; line();
  if (changed) { four(); mountSets($('#sSets', info), W.show); mountKeep(W, $('#keepcard', info)); camsNow(); upNext($('#upnext', info), W.show, st === 'ended' ? 'What’s next' : 'What else is on') }
  if (S.rendered !== st || S.seat !== 'ok') renderPlayer();
}
// the line under the name: LIVE and how many are here; before that the day and time, and "Starting soon" only in the last hour
function line() {
  const el = $('#stSub'); if (!el) return; const s = W.show, t = showTime(s.startsAt), n = S.count > 1 ? `${S.count} here` : '', ms = Date.parse(s.startsAt) - Date.now();
  const h = S.status === 'live' ? `<span class="pill live">Live</span>${n ? `<span>${n}</span>` : ''}` : S.status === 'ended' ? `<span>${s.replay ? 'Replay, ' : ''}${esc(t.day)}</span>` : `<span>${ms < 36e5 && ms > -36e5 ? 'Starting soon' : esc(t.line)}${n ? `, ${n} already` : ''}</span>`;
  if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h }
}
const bg = () => ` style="--im:url(${esc(JSON.stringify(new URL(W.show.poster || '/assets/img/room/club-w1.webp', location.origin).href))})"`;
// what stands in the picture's place: the flyer, whole, and a few words beside it. The flyer the page drew first is kept, so it never blinks
function card(box, words) {
  let c = $(':scope > .waitcard', box); const u = W.show.poster ? new URL(W.show.poster, location.origin).href : '', im = c && $(':scope > img', c);
  if (!c || (u ? !im || im.src !== u : !c.classList.contains('room'))) { box.innerHTML = `<div class="waitcard${u ? '' : ' room'}"${bg()}>${u ? `<img src="${esc(W.show.poster)}" alt="">` : ''}<div></div></div>`; c = box.firstElementChild }
  for (const n of [...box.children]) if (n !== c && !n.matches('.wm,.wmFs')) n.remove(); const w = c.lastElementChild; if (w.dataset.h !== words) { w.innerHTML = words; w.dataset.h = words } return w;
}
// quiet: a try by itself. What stands there stays until there's a picture
async function renderPlayer(quiet) {
  const box = $('#player'); if (!box) return; clearTimeout(S.again); if (S.teardown) { try { S.teardown() } catch { } S.teardown = null } const st = S.rendered = S.status, turn = S.turn = (S.turn || 0) + 1, mine = () => S.turn === turn && S.rendered === st && box.isConnected; document.documentElement.classList.toggle('replaying', st === 'ended');
  if (S.seat === 'taken') return seatBlock(); if (st === 'scheduled' && !(host() && S.peek)) return waiting();
  if (st === 'ended' && !W.show.replay && !host()) return wrap(box);
  const words = quiet === true && $(':scope > .waitcard > div', box) || card(box, '<h2>Connecting…</h2>');
  try {
    const src = await live('play'); if (!mine()) return; if (src.kind === 'wait') return waiting();
    if (src.kind === 'none') {
      if (src.keep) return locked(W, words); const soon = st === 'ended' && /processing/i.test(src.reason || ''); say(words, soon ? 'The replay is on its way' : 'Stand by', soon ? 'It takes a few minutes to make. It plays right here as soon as it’s ready.' : src.reason || 'The show will play here.'); return later(soon ? replayIn : () => renderPlayer(true), 20000);
    }
    if (!await onAir(src)) { if (!mine()) return; say(words, S.shown ? 'The picture stopped' : 'Stand by', S.shown ? 'It comes back by itself, as soon as the stage is back on.' : 'The show is on, and the picture is on its way. It plays right here.'); return later(() => renderPlayer(true), 7000) }
    if (!mine()) return; const td = await mountPlayer(box, src, { title: W.name(), poster: W.show.poster, sound: true, onTrouble: () => { if (mine()) trouble(st) } }); if (!mine()) return td(); S.teardown = td; sound(); setTimeout(() => { if (mine() && S.teardown === td) { S.shown = 1; S.miss = 0 } }, 15000);
  } catch (e) {
    if (e.data && e.data.seat === 'taken') { S.seat = 'taken'; return seatBlock() } if (!mine()) return;
    say(card(box, ''), 'Stand by', e.message, true); later(() => renderPlayer(true), 15000);
  }
}
function say(w, title, text, again) { w.innerHTML = `<h2>${esc(title)}</h2><p>${esc(text)}</p>${again ? '<button type="button" class="btn">Try again</button>' : ''}`; w.dataset.h = 'x'; const b = $('button', w); if (b) b.addEventListener('click', renderPlayer) }
// tries again by itself, a little apart from everybody else's phone, and right away when the signal is back
const later = (fn, ms) => { clearTimeout(S.again); S.again = setTimeout(() => { if (document.hidden) return later(fn, 4000); fn() }, ms * (.85 + Math.random() * .4)) };
addEventListener('online', () => { if (S.again && W && $('.watch.on', app) && S.seat === 'ok' && !S.teardown) renderPlayer(true) });
// the picture broke or stopped. Said in our words over the flyer, and it comes back by itself
function trouble(st) {
  if (S.teardown) { try { S.teardown() } catch { } S.teardown = null } S.miss = (S.miss || 0) + 1; const box = $('#player'), w = card(box, '');
  say(w, st === 'live' ? 'The picture stopped' : 'The replay stopped', st === 'live' ? 'It comes back by itself. The chat is still on.' : 'Check your signal. It tries again by itself.', true); later(() => renderPlayer(true), Math.min(30000, 3000 * S.miss));
}
// waiting for the replay: the show itself says when it's made (that answer is shared by everyone), so nobody asks for the film before it's there
async function replayIn() { try { await W.refresh() } catch { } if (S.status !== 'ended') return; if (W.show.ready === false) return later(replayIn, 20000); renderPlayer(true) }
function waiting() {
  const box = $('#player'); if (!box) return; const t = showTime(W.show.startsAt), cd = countdown(W.show.startsAt), ago = Date.now() - Date.parse(W.show.startsAt), paid = W.ticket && ['paid', 'keep'].includes(W.pass().k);
  if (!toCome(W.show) && !host()) return card(box, `<h2>It didn’t stream that night</h2><p>${paid ? 'You get back everything you paid. <a href="/how-to-buy#refund">Write to us</a>.' : 'Thanks for being here.'}</p>`);
  card(box, `<h2>${ago > 36e5 ? 'Running late' : ago > 0 ? 'Any minute now' : esc(t.soon)}</h2>${cd}<p>${host() ? 'When the stream starts, it plays here.' : ago > 36e5 ? 'It starts right here, by itself, the moment they’re on.' : 'The show plays right here.'}</p>`);
  if (Date.parse(W.show.startsAt) - Date.now() < 12e5) warm();   // twenty minutes out, the player comes down so the show starts at once
}
const clockTick = () => { if (S.status === 'scheduled' && S.seat === 'ok' && !S.peek) waiting(); line() };
async function wrap(box) {
  card(box, '<h2>That’s a wrap</h2><p>Thanks for being here.</p>'); let L = []; try { L = (await api('/api/public?a=shows')).shows || [] } catch { }
  const n = L.filter(x => x.slug !== W.slug && (x.status === 'live' || (x.status === 'scheduled' && Date.parse(x.startsAt) > Date.now()))).sort((a, b) => (b.status === 'live') - (a.status === 'live') || Date.parse(a.startsAt) - Date.parse(b.startsAt))[0];
  if (n && S.rendered === 'ended' && box.isConnected) card(box, `<h2>That’s a wrap</h2><p>${n.status === 'live' ? `${esc(billing(n)[0])} is on right now.` : `Next, ${esc(billing(n)[0])}, ${esc(day(n.startsAt))} at ${esc(clock(n.startsAt))}.`}</p><a class="btn sm" href="/watch/${encodeURIComponent(n.slug)}">${n.status === 'live' ? 'Watch now' : 'See the show'}</a>`);
}
function seatBlock() {
  const box = $('#player'); if (S.teardown) { try { S.teardown() } catch { } S.teardown = null } S.rendered = 'blocked';
  box.innerHTML = '<div class="blocker"><div><h2>It’s playing on another screen</h2><p>Your ticket is open on another phone or computer. It plays on one screen at a time.</p><button type="button" class="btn primary" id="takeBtn">Watch here instead</button></div></div>';
  $('#takeBtn').addEventListener('click', async e => { busy(e.currentTarget, true); await beat(true); if (S.seat === 'ok') renderPlayer(); else if ($('#takeBtn')) busy($('#takeBtn'), false) });
}
// "Sound is off": browsers start a video muted. The way to turn it on stands under the picture, whoever is on stage
const main = () => { const b = $('#player'); return b && [...b.children].find(n => n.matches('mux-player, video')) };
function sound() {
  const el = $('#snd'); if (!el) return; const g = guestSound(), m = main(); let off = false; try { off = g ? g.off : !!m && !!m.muted && !m.paused } catch { } el.hidden = !off;
  if (!el.dataset.on) { el.dataset.on = 1; el.addEventListener('click', () => { const x = guestSound(), p = main(); if (x) x.on(); else if (p) { try { p.muted = false; if (!(p.volume > 0)) p.volume = 1; const q = p.play(); if (q && q.catch) q.catch(() => { }) } catch { } } el.hidden = true }) }
}

async function beat(takeover) {
  try {
    const r = await live('beat', { name: myName(), city: showCity(), takeover: takeover === true, got: S.got || [] }); S.lost = 0; S.count = +r.count || 0; const n = $('#crowdN'), t = $('#topCount'); if (n) n.textContent = S.count > 1 ? S.count : ''; if (t) { t.lastChild.textContent = S.count; t.classList.toggle('hidden', S.count < 2) }
    if (r.seat === 'revoked') { stop(); if (S.teardown) { try { S.teardown() } catch { } S.teardown = null } return W.lose('The ticket on this phone was refunded, or given to a friend, so it doesn’t open the show anymore. You can get another one here, or open one you already have.') }
    if (r.seat === 'taken' && S.seat !== 'taken') { S.seat = 'taken'; seatBlock() } else if (r.seat === 'ok' && S.seat === 'taken') { S.seat = 'ok'; S.rendered = null }
    if (r.status !== S.status || S.rendered === null) setStatus(r.status); else line();
    const moved = (r.vipRoom || null) !== S.vipRoom || !!r.vipRoomOpen !== S.vipRoomOpen; S.vipRoom = r.vipRoom || null; S.vipRoomOpen = !!r.vipRoomOpen; if (moved && VIP) { vipTab(); if (S.vipRoom && vip()) toast('The video meet & greet is open.') }
    for (const m of r.inbox || []) { if (m.at && (S.got || (S.got = [])).includes(m.at)) continue; (S.got || (S.got = [])).push(m.at); if (S.got.length > 30) S.got.shift(); S.shoutQ.push(m) } nextShout();   // got: the server keeps a shoutout until this phone has it
  } catch (e) { if (e.status === 401) { stop(); W.lose() } else if (e.status === 404 && ++S.lost > 2) location.reload() }
}

/* ---------- the chat ---------- */
const hint = () => { const i = $('#chatIn'); if (i) i.placeholder = i.clientWidth > 160 ? `Message as ${myName()}` : 'Message' };
const low = () => { const m = $('#msgs'); return !m || m.scrollHeight - m.scrollTop - m.clientHeight < 80 };
function chat() {
  const m = $('#msgs'), f = $('#chatForm'), i = $('#chatIn'), rb = $('#rxBtn'), panel = $('#rxs');
  m.addEventListener('scroll', () => { if (low()) $('#newPill').classList.add('hidden') }, { passive: true }); $('#newPill').addEventListener('click', () => { m.scrollTop = m.scrollHeight; $('#newPill').classList.add('hidden') });
  f.addEventListener('submit', send); $('#editMe').addEventListener('click', nameSheet);
  rb.addEventListener('click', () => { const stick = low(); panel.hidden = !panel.hidden; rb.setAttribute('aria-expanded', String(!panel.hidden)); if (stick) m.scrollTop = m.scrollHeight; if (!panel.hidden && !i.value) i.blur() });
  panel.addEventListener('mousedown', e => e.preventDefault()); panel.addEventListener('click', e => { const b = e.target.closest('[data-rx]'); if (b) react(b.dataset.rx) });
  // the small cam window keeps clear of the box (cams.js)
  const room = () => { const c = $('.composer'); if (!c) return; hint(); html.style.setProperty('--mb', Math.max(0, Math.round(innerHeight - c.getBoundingClientRect().top)) + 'px') }; if ('ResizeObserver' in window) { S.ro && S.ro.disconnect(); S.ro = new ResizeObserver(() => { room(); if (S.atEnd) m.scrollTop = m.scrollHeight }); S.ro.observe($('.composer')); S.ro.observe(m) } m.addEventListener('scroll', () => { S.atEnd = low() }, { passive: true }); S.atEnd = true; room();
}
// which messages are yours goes by who you are, not by your first name: somebody else can have the same one, and has to stay somebody you can report. w is a code for the
// person, the same on every show. The server says which is yours (me); from before it did, it's learned from the first thing you send
const WK = () => 'mtl:w:' + (W.pass().e || ''), isMine = m => !!m.w && m.w === S.me, learn = w => { if (w && w !== S.me && !host()) { S.me = w; store.set(WK(), w) } };
async function pollChat() {
  try {
    const r = await live('chat', { since: S.lastChat }); if (!S.me) S.me = r.me || (W.ticket && store.get(WK())) || ''; if (r.me) learn(r.me);
    if ('stg' in r) dispatchEvent(new CustomEvent('mtl:stage', { detail: { stg: r.stg, px: r.px || 0, now: r.now, status: S.status } }));   // who's on stage rides along with the chat (stage.js)
    add(r.msgs || []); for (const id of r.del || []) { const el = $(`.msg[data-id="${+id}"]`); if (el) el.remove() }
  } catch { }
}
function add(list) {
  const box = $('#msgs'); if (!box) return; const stick = low(); let n = 0;
  for (const m of list) {
    if (S.seen.has(m.id)) continue; S.seen.add(m.id); S.lastChat = Math.max(S.lastChat, m.id); n++; const el = document.createElement('div'); el.dataset.id = m.id;
    if (m.b === 'sys') { el.className = 'msg sys'; el.innerHTML = drawn(plain(m.t)) }
    else if (m.b === 'tip') { el.className = 'msg tip'; el.innerHTML = `<span class="amt">${money(m.amt)}</span><span class="who" style="color:${esc(m.c)}">${esc(m.n)}</span>tipped${m.t ? ': ' : ''}<span class="tx">${drawn(m.t || '')}</span>` }
    else {
      el.className = 'msg' + (isMine(m) ? ' mine' : '') + (onlyRx(m.t) ? ' rxo' : ''); const tag = m.b === 'host' ? '<span class="bd host">Host</span>' : (VIP && m.b === 'vip' ? '<span class="bd vip">VIP</span>' : '') + (m.m ? '<span class="bd mem">Member</span>' : '');
      el.innerHTML = `${tag}<span class="who" style="color:${esc(m.c || '#e9edf1')}">${esc(m.n)}</span><span class="tx">${drawn(m.t)}</span>`;
    }
    box.append(el);
  }
  while (box.children.length > 250) box.firstElementChild.remove(); if (!n) return; if (stick) box.scrollTop = box.scrollHeight; else $('#newPill').classList.remove('hidden');
}
const bottom = () => { const m = $('#msgs'); m.scrollTop = m.scrollHeight };
async function send(e) {
  e.preventDefault(); const i = $('#chatIn'), text = i.value.trim(); if (!text) return; i.value = '';
  try { const r = await live('send', { text, name: myName() }); S.rxAt = Date.now(); learn(r.msg.w); add([r.msg]); bottom() } catch (x) { if (!i.value) i.value = text; toast(x.message, true) }
}
// a reaction goes straight out. The chat takes one message a second, so quick taps travel together; until they land they show faintly. Beside words, it joins them
function react(k) {
  const i = $('#chatIn'); if (i.value.trim()) { const a = i.selectionStart == null ? i.value.length : i.selectionStart, t = i.value, c = rxChar(k); i.value = (t.slice(0, a) + c + t.slice(i.selectionEnd == null ? a : i.selectionEnd)).slice(0, 200); i.setSelectionRange(a + c.length, a + c.length); return }
  if (S.rx.length > 11) return; S.rx.push(k); let p = $('#msgs .pend'); if (!p) { p = document.createElement('div'); p.className = 'msg rxo mine pend'; $('#msgs').append(p) } p.innerHTML = `<span class="tx">${drawn(S.rx.map(x => `:${x}:`).join(''))}</span>`; bottom();
  if (!S.rxT) S.rxT = setTimeout(async () => {
    const L = S.rx; S.rx = []; S.rxT = 0; S.rxAt = Date.now(); const gone = () => { const x = $('#msgs .pend'); if (x && !S.rx.length) x.remove() };
    try { const r = await live('send', { text: L.map(x => `:${x}:`).join(''), name: myName() }); gone(); learn(r.msg.w); add([r.msg]); bottom() } catch (x) { gone(); if (x.status !== 429) toast(x.message, true) }
  }, Math.max(650, S.rxAt + 1100 - Date.now()));
}
function nameSheet() {
  modal(`<h3>Your name in the chat</h3><form><label class="field"><span>Name</span><input type="text" name="name" maxlength="30" value="${esc(myName())}" autocomplete="nickname" required></label><label class="check"><input type="checkbox" name="city" ${showCity() ? 'checked' : ''}> <span>Show my city in the crowd and on the venue’s screen. Only the city, never where you are.</span></label><button class="btn primary block">Save</button></form>`, {
    onOpen: (sh, close) => $('form', sh).addEventListener('submit', e => { e.preventDefault(); const n = e.target.name.value.trim(); if (!n) return e.target.name.focus(); W.call(n); store.set('mtl:city', e.target.city.checked); hint(); close(); beat() })
  });
}
// the phone's keyboard: the room shrinks to what's left above it, and keeps the picture, the last messages and the box
const vv = window.visualViewport, fit = () => {
  if (!vv || !html.classList.contains('inroom')) return; const kb = innerHeight - vv.height > 140 && /^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName || '') && !!document.activeElement.closest('.watch'), was = low(); html.classList.toggle('kb', kb);
  if (kb) { html.style.setProperty('--vvh', Math.round(vv.height) + 'px'); scrollTo(0, 0) } else html.style.removeProperty('--vvh'); if (was && $('#msgs')) bottom();
};
if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', () => { if (html.classList.contains('kb')) scrollTo(0, 0) }) }

/* ---------- the crowd ---------- */
async function loadCrowd() {
  const el = $('#crowdBody'), who = $('#who'); if (S.status === 'scheduled') { if (Date.now() - (S.goAt || 0) > 12e4) { S.goAt = Date.now(); going(who, W) } } else if (who) { who.innerHTML = ''; who.classList.add('no') }   // before the show it's who's going; once it's on, who's here
  try {
    const c = await live('crowd'), max = Math.max(1, ...c.cities.map(x => x.n)), one = c.count === 1;
    el.innerHTML = `<div class="bignum">${c.count}<small>${one ? 'person is' : 'people are'} here${c.cityCount > 1 ? `, from ${c.cityCount} cities` : ''}</small></div>${c.peak > c.count ? `<p class="muted small" style="margin:8px 0 0">${c.peak} at the most${VIP && c.vip ? `, ${c.vip} with VIP` : ''}</p>` : ''}
      ${c.cities.length ? `<div class="cities">${c.cities.slice(0, 10).map(x => `<div class="cbar"><i style="width:${Math.round(x.n / max * 100)}%"></i><span>${esc(x.label)}</span><span>${x.n}</span></div>`).join('')}</div>` : ''}
      <h3>Who’s here</h3>${c.names.length ? `<div class="faces">${c.names.map(p => `<span class="face${VIP && p.t === 'vip' ? ' vip' : ''}"><i>${esc((p.n || '?')[0].toUpperCase())}</i><span>${esc(p.n)}${p.city ? ` <span class="c">${esc(p.city)}</span>` : ''}</span></span>`).join('')}</div>` : '<p class="steel" style="margin:0">Just you so far. Invite someone.</p>'}
      <p class="fine" style="margin-top:22px">Cities come from your connection, and only the city is ever shown. Turn yours off under More, Your name in the chat.</p>`;
  } catch (e) { el.innerHTML = `<p class="muted">${esc(e.message)}</p>` }
}

/* ---------- VIP ---------- */
const upPrice = () => Math.max(50, W.show.vip.price - (W.show.ga.price || 0));
function vipTab() {
  if (!VIP) return;
  const body = $('#vipBody'), top = $('#vipBanner'), v = W.show.vip, open = S.vipRoom && vip();
  if (top) { const h = open ? `<div class="vipbanner"><span><b>The video meet &amp; greet is open</b><small>Say hi to the artist, face to face.</small></span><a class="btn primary sm" href="${esc(S.vipRoom)}" target="_blank" rel="noopener">Join</a></div>` : ''; if (top.dataset.h !== h) { top.dataset.h = h; top.innerHTML = h } }
  if (!body) return;
  if (vip()) body.innerHTML = `<h2>Video meet &amp; greet</h2>${S.vipRoom ? `<p>It’s open right now. Allow your camera and mic so the artist can see you. You might show up on the screen at the venue.</p><a class="btn primary block" href="${esc(S.vipRoom)}" target="_blank" rel="noopener">Join the call</a><p class="fine">It opens in a new tab.</p>` : '<p>The host opens it during the show, and it pops up right here. Keep this page open.</p>'}${v && v.perks ? `<div class="sep"></div><p class="small">${esc(v.perks)}</p>` : ''}`;
  else if (v) { body.innerHTML = `<h2>Go VIP</h2><p>${esc(v.perks || 'A VIP badge in the chat, the video meet & greet with the artist, and first in line for the screen at the venue.')}</p><button type="button" class="btn primary block">Go VIP, ${esc(money(allIn(upPrice(), W.show.ff)))}</button>${S.vipRoomOpen ? '<p class="small">The meet &amp; greet is open right now.</p>' : ''}`; $('button', body).addEventListener('click', upgrade) }
}
async function upgrade() {
  if (!W.ticket) return; const p = upPrice(), f = feeOn(p, W.show.ff);
  if (!await ask(`Go VIP for ${money(allIn(p, W.show.ff))}?`, `You pay the difference from the ticket you have${f ? `, with a ${money(f)} streaming fee` : ''}.`, 'Go to payment')) return;
  try { const r = await api('/api/public', { a: 'checkout', slug: W.slug, tier: 'upgrade', pass: W.ticket.pass, optin: false });   // nobody asked them about emails here, so what they said with their first ticket stands
    try { sessionStorage.setItem('mtl:new', JSON.stringify([W.slug, W.ticket.pass])) } catch { } location.href = r.url } catch (e) { toast(e.message, true) }
}

/* ---------- a message from the stage ---------- */
function nextShout() {
  if (S.shouting || !S.shoutQ.length) return; const m = S.shoutQ.shift(); S.shouting = true; try { if (navigator.vibrate) navigator.vibrate([120, 60, 120]) } catch { }
  const el = document.createElement('div'); el.className = 'shout'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'A message from the stage'); el.innerHTML = '<div class="inner" tabindex="-1" style="outline:none"><i class="key" aria-hidden="true"></i><p class="kicker" style="margin:34px 0 0">From the stage, to you</p><h2></h2><p class="from"></p><i class="key" aria-hidden="true"></i><button type="button" class="btn primary" style="margin-top:34px">Thanks</button></div>';
  $('h2', el).innerHTML = drawn(String(m.msg || '').replace(/^[\u{1F393}\u{1F3C6}]\s*/u, '')); $('.from', el).textContent = m.from || 'Manifest';
  let shut = () => { }; const done = () => { if (!el.isConnected) return; el.remove(); shut(); S.shouting = false; setTimeout(nextShout, 400) };
  $('button', el).addEventListener('click', done); document.body.append(el); shut = over(el, done); setTimeout(done, 15000);
}

/* ---------- tips, waves, your ticket on another screen ---------- */
function tipSheet() {
  let amt = 1000; const least = W.show.dj ? 5 : 1, where = W.show.venue ? 'It shows up in the chat and on the screen at the venue.' : 'It shows up in the chat, with your name on it.';
  modal(`<h3>Tip ${esc(W.show.dj ? W.show.dj.name : 'the artist')}</h3><p class="steel">${where}</p><form novalidate><div class="chips" role="group" aria-label="How much">${[500, 1000, 2000, 5000].map(a => `<button type="button" data-amt="${a}" aria-pressed="${a === amt}" class="${a === amt ? 'on' : ''}">${money(a)}</button>`).join('')}<button type="button" data-amt="0" aria-pressed="false">Other</button></div>
    <label class="field hidden"><span>How much, from ${money(least * 100)} to $500</span><input type="number" name="custom" min="${least}" max="500" step="1" inputmode="decimal"></label><label class="field"><span>A message, if you like</span><input type="text" name="msg" maxlength="140" autocomplete="off"></label><button class="btn primary block">Tip ${money(amt)}</button><p class="err" role="alert"></p></form>`, {
    onOpen: sh => {
      const f = $('form', sh), go = $('.btn.primary', f), own = f.custom.closest('.field'), er = $('.err', f), sum = () => own.classList.contains('hidden') ? amt : Math.round(+f.custom.value * 100) || 0, say = () => { go.textContent = sum() ? `Tip ${money(sum())}` : 'Tip' };
      $$('[data-amt]', f).forEach(b => b.addEventListener('click', () => { $$('[data-amt]', f).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)) }); const o = b.dataset.amt === '0'; own.classList.toggle('hidden', !o); if (o) f.custom.focus(); else amt = +b.dataset.amt; say() })); f.custom.addEventListener('input', say);
      f.addEventListener('submit', async e => { e.preventDefault(); er.textContent = ''; const a = sum(); if (a < least * 100 || a > 50000) { er.textContent = `A tip can be ${money(least * 100)} to $500.`; return } busy(go, true, 'Opening checkout…'); try { location.href = (await api('/api/public', { a: 'tip', slug: W.slug, pass: W.ticket.pass, amount: a, msg: f.msg.value, name: myName() })).url } catch (x) { er.textContent = x.message; busy(go, false) } });
    }
  });
}
function waveSheet() {
  let photo = '';
  modal(`<h3>Wave to the venue</h3><p class="steel">Send a photo, a few words, or both. When the host says yes, it goes up on the big screen${W.show.venue ? ` at ${esc(W.show.venue)}` : ''}.</p><form novalidate><label class="wavepic"><span>${ic('camera')}<br>Add a photo of you</span><input type="file" accept="image/*" class="sr"></label><label class="field"><span>A few words</span><input type="text" name="msg" maxlength="100" autocomplete="off" placeholder="Hey from El Paso! Wish I was there"></label><button class="btn primary block">Send my wave</button><p class="err" role="alert"></p><p class="fine">Keep it friendly. Photos only go on the venue’s screen, and they’re deleted after 3 days.</p></form>`, {
    onOpen: (sh, close) => {
      const f = $('form', sh), wp = $('.wavepic', f), inp = $('input', wp), er = $('.err', f), b = $('.btn.primary', f);
      inp.addEventListener('change', async () => { if (!inp.files[0]) return; er.textContent = ''; try { photo = await shrinkImage(inp.files[0]); wp.style.backgroundImage = `url('${photo}')`; $('span', wp).textContent = ''; wp.setAttribute('aria-label', 'Change the photo') } catch (x) { er.textContent = x.message } });
      f.addEventListener('submit', async e => { e.preventDefault(); er.textContent = ''; if (!photo && !f.msg.value.trim()) { er.textContent = 'Add a photo or a few words.'; return } busy(b, true); try { await live('wave', { msg: f.msg.value, photo, name: myName(), city: showCity() }); close(); toast('Sent. When the host says yes, it’s on the venue’s screen.') } catch (x) { er.textContent = x.message; busy(b, false) } });
    }
  });
}
function linkSheet() {
  const url = `${link()}?pass=${encodeURIComponent(W.ticket.pass)}`;
  modal(`<h3>Watch on another screen</h3><p class="steel">Open this link on your tablet, laptop or TV. It is your ticket, so only send it to yourself. It plays on one screen at a time.</p><div class="yn"><button type="button" class="btn primary block" data-s>Send it to myself</button><button type="button" class="btn block" data-c>Copy the link</button></div>`,
    { onOpen: (sh, close) => { $('[data-s]', sh).addEventListener('click', () => { close(); share(`My ticket for ${W.name()}`, url) }); $('[data-c]', sh).addEventListener('click', () => { close(); copy(url, 'Copied. Open it on your other screen.') }) } });
}

/* ---------- Manifest's own login: change the show right here ---------- */
// the form is the Studio's, and so is its stylesheet: a fan never downloads it
const deskCss = () => document.querySelector('link[href*="/desk.css"]') || new Promise(ok => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/assets/desk.css'; l.onload = l.onerror = ok; document.head.append(l) });
async function editShow(b) {
  busy(b, true); try { const [m] = await Promise.all([import('./djbook.js'), deskCss()]); await m.editShow({ slug: W.slug, onSaved: async () => { try { await W.refresh() } catch { return } $('#stTitle').textContent = W.name(); S.rendered = null; setStatus(W.show.status) } }) } catch (e) { toast(e.message, true) } busy(b, false);
}
// a creator's fan link brought this fan in (watch.js): their ticket is credited to that creator, for a week
function credit() {
  const k = 'mtl:ref:' + W.slug, p = store.get(k); if (!p || !W.ticket) return; store.del(k); if (Date.now() - p.at < 7 * 864e5) api('/api/creator', { a: 'sale', slug: W.slug, ref: p.ref, pass: W.ticket.pass }).catch(() => { });
}
