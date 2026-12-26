// What goes on around the picture in the room: what's playing, the tip goal and top fans, merch, the replay's chapters, who presents the show; and the things a
// fan can do from Invite and More: clip it, the squad (a private chat with your friends beside the show), tickets for friends. showroom.js opens it with
// mountExtras(W, el), which draws in el and puts clip, squad and gift on W.
import { $, api, esc, money, toast, busy, modal, share, copy, deviceId, every, allIn, feeOn, ask, billing, store } from './common.js';
import { ic } from './icons.js';
import { msgSheet, rulesSheet } from './safety.js';

let W = null, el = null, d = null, shown = '', timers = [], seenAt = 0;
const F = body => api('/api/fan', { slug: W.slug, ...body }), pass = () => (W.ticket || {}).pass || '';
const me = () => { try { return JSON.parse(atob(pass().split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))) } catch { return {} } };   // the ticket's email (e) and name (n)
const clean = k => { const u = new URL(location.href), v = u.searchParams.get(k); if (v) { u.searchParams.delete(k); history.replaceState(history.state, '', u.pathname + u.search + u.hash) } return v };
const mmss = t => { const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0') };
const left = iso => { const ms = Date.parse(iso) - Date.now(); if (!(ms > 0)) return ''; const m = Math.floor(ms / 6e4); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min left` : `${m} min left` };
const player = () => $('#player > mux-player');

export function mountExtras(w, box) {
  timers.forEach(clearInterval); W = w; el = box; d = null; shown = '';
  W.clip = clipIt; W.squad = squadOpen; W.gift = !W.show.free && W.show.ga.price ? gift : null; W.extra = () => d || {};
  el.onclick = e => {
    const b = e.target.closest('[data-buy],[data-t],[data-nolink]'); if (!b) return; if (b.dataset.nolink !== undefined) return e.preventDefault(); if (b.dataset.buy) return buy(b);
    const p = player(); if (p) { p.currentTime = +b.dataset.t; if (p.play) p.play().catch(() => { }) }
  };
  load(); returns(); timers = [every(15000, load), every(15000, spSeen)];
}
async function load() { try { d = await api('/api/fan?a=live&slug=' + encodeURIComponent(W.slug)); draw(); spSeen() } catch { } }
function draw() {
  if (!el || !el.isConnected || !d) return; const live = d.status === 'live', P = [];
  if (d.np) P.push(`<div class="xr"><p>Playing now</p><b>${esc(d.np)}</b></div>`);
  if (d.goal || d.top.length) {
    const pct = d.goal ? Math.min(100, Math.round(d.tips / d.goal.amount * 100)) : 0;
    P.push(`<div class="xr"><b>${d.goal ? esc(d.goal.label || 'Tip goal') : 'Top fans tonight'}</b>${d.goal ? `<div class="tgoal" role="progressbar" aria-label="Tip goal" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div><div class="gl"><span>${esc(money(d.tips))} of ${esc(money(d.goal.amount))}</span><span>${pct >= 100 ? 'Made it' : pct + '%'}</span></div>` : ''}
      ${d.top.length ? `<ol>${d.top.map(f => `<li>${esc(f.name)}<span>${esc(money(f.amount))}</span></li>`).join('')}</ol>` : ''}</div>`);
  }
  for (const m of d.merch.filter(m => m.state === 'live' || (m.state === 'soldout' && live)))
    P.push(`<div class="xr drop${m.img ? '' : ' noimg'}">${m.img ? `<img src="${esc(m.img)}" alt="" loading="lazy" width="96" height="96">` : ''}<div><b>${esc(m.name)}</b><p>${esc([money(m.price), m.left != null && m.state === 'live' ? `${m.left} left` : '', m.endsAt ? left(m.endsAt) : '', m.note].filter(Boolean).join(', '))}</p>
      ${m.state === 'soldout' ? '<p>Sold out</p>' : `<div class="row">${m.sizes.length ? `<select data-size="${esc(m.id)}" aria-label="Size">${m.sizes.map(z => `<option>${esc(z)}</option>`).join('')}</select>` : ''}<button type="button" class="btn" data-buy="${esc(m.id)}">Buy</button></div>`}</div></div>`);
  if (d.status === 'ended' && d.chapters.length && player()) P.push(`<div class="xr"><b>Jump to</b><div style="margin-top:10px">${d.chapters.map(c => `<button type="button" class="chap ${c.kind === 'set' ? 'set' : ''}" data-t="${+c.t}"><b>${esc(c.name)}</b><small>${mmss(c.t)}</small></button>`).join('')}</div></div>`);
  if (d.sponsors.length) P.push(`<div class="xr sps"><small>Presented by</small>${d.sponsors.map(s => `<a href="${s.url ? `/api/fan?a=go&sp=${encodeURIComponent(s.id)}&show=${encodeURIComponent(d.id || '')}` : '#'}" ${s.url ? 'target="_blank" rel="noopener"' : 'data-nolink'}>${s.logo ? `<img src="${esc(s.logo)}" alt="${esc(s.name)}">` : esc(s.name)}${s.tag ? `<span class="steel">${esc(s.tag)}</span>` : ''}</a>`).join('')}</div>`);
  const h = P.join(''); if (h !== shown) { el.innerHTML = h; shown = h; el.querySelectorAll('.drop img').forEach(i => i.addEventListener('error', () => { i.closest('.drop').classList.add('noimg'); i.remove() })) }
}
// a sponsor counts as seen only while their name is on the screen
function spSeen() {
  const s = el && $('.sps', el); if (!d || !s || !s.offsetParent || document.hidden || Date.now() - seenAt < 55000) return;
  seenAt = Date.now(); F({ a: 'seen', sp: d.sponsors.map(x => x.id), v: deviceId() }).catch(() => { });
}
async function buy(b) {
  const id = b.dataset.buy, sz = $(`[data-size="${CSS.escape(id)}"]`, el); busy(b, true, 'Opening checkout…');
  try { location.href = (await F({ a: 'merch', do: 'checkout', item: id, size: sz ? sz.value : '', qty: 1, email: me().e || '', name: me().n || '' })).url } catch (x) { toast(x.message, true); busy(b, false) }
}

/* ---------- a clip: the last 30 seconds ---------- */
async function clipIt() {
  toast('Making your clip…');
  try {
    const p = player(), at = p && p.currentPdt instanceof Date ? p.currentPdt.getTime() : 0, r = await F({ a: 'clip', pass: pass(), end: at || undefined }), url = location.origin + r.url;
    modal(`<h3>Your clip is ready to share</h3><p class="steel">The last 30 seconds. Give it a few seconds before you play it.</p><div class="yn"><button type="button" class="btn primary block" data-share>Share it</button><button type="button" class="btn block" data-close data-post="${esc(r.url.split('/').pop())}">Post it on Social</button><a class="btn block" href="${esc(r.url)}" target="_blank" rel="noopener">Watch it</a></div>`,
      { onOpen: sh => $('[data-share]', sh).addEventListener('click', () => share(`${billing(W.show)[0]} on Manifest`, url)) });
  } catch (x) { toast(x.message, true) }
}

/* ---------- tickets for friends ---------- */
// what you bought stays on this phone (its checkout number), so a closed sheet, a reload or a dead signal never loses the links: they open again from here
const bought = () => store.get('mtl:gifts:' + W.slug, []) || [], keepGifts = L => store.set('mtl:gifts:' + W.slug, L);
async function links(ids, first) {
  const R = await Promise.all(ids.map(session => patient(() => F({ a: 'squad', do: 'codes', pass: pass(), session })))), sq = R.some(r => r.squad), L = R.flatMap(r => r.codes.map(c => `${location.origin}/watch/${encodeURIComponent(W.slug)}?code=${c}${r.squad ? '&squad=' + r.squad : ''}`)); if (first) first();
  modal(`<h3>Tickets for your friends</h3><p class="steel">Send each friend one link. Each link opens one ticket${sq ? ' and puts them in your squad' : ''}. They’re in your email too.</p><div class="sendl">${L.map((l, i) => `<div><span>Friend ${i + 1}</span><button type="button" class="btn sm" data-l="${esc(l)}">Send</button></div>`).join('')}</div><button type="button" class="btn block" data-all>Copy all the links</button>`,
    { onOpen: sh => sh.addEventListener('click', e => { const b = e.target.closest('[data-l]'); if (b) { share('Your ticket', b.dataset.l); b.textContent = 'Sent' } if (e.target.closest('[data-all]')) copy(L.join('\n'), 'All the links are copied') }) });
}
function gift() {
  const p = W.show.ga.price, f = feeOn(p, W.show.ff); let n = 2;
  modal(`<h3>Tickets for friends</h3><p class="steel">${money(allIn(p, W.show.ff))} each${f ? `, with the ${money(f)} streaming fee` : ''}. After you pay you get one link for each friend, here and in your email.</p>
    <div class="stepn"><button type="button" class="btn" data-n="-1" aria-label="One less">−</button><output aria-live="polite">2</output><button type="button" class="btn" data-n="1" aria-label="One more">+</button></div><button type="button" class="btn primary block" data-go></button><p class="err" role="alert"></p>${bought().length ? '<div class="blk"><button type="button" class="linkish" data-old>Links you already bought</button></div>' : ''}`, {
    onOpen: (sh, close) => {
      const go = $('[data-go]', sh), draw = () => { $('output', sh).textContent = n; go.textContent = `Buy ${n === 1 ? '1 ticket' : n + ' tickets'}, ${money(allIn(p, W.show.ff) * n)}` }; draw();
      sh.addEventListener('click', async e => {
        const b = e.target.closest('[data-n]'); if (b) { n = Math.max(1, Math.min(9, n + +b.dataset.n)); return draw() }
        if (e.target.closest('[data-old]')) { try { await links(bought(), close) } catch (x) { $('.err', sh).textContent = x.message } return } if (!e.target.closest('[data-go]')) return;
        busy(go, true, 'Opening checkout…'); try { location.href = (await F({ a: 'squad', do: 'buy', pass: pass(), qty: n })).url } catch (x) { $('.err', sh).textContent = x.message; busy(go, false) }
      });
    }
  });
}

/* ---------- the squad ---------- */
let sq = null, since = 0, sqT = null;
async function squadOpen() {
  let r; try { r = await F({ a: 'squad', pass: pass() }) } catch (x) { return toast(x.message, true) } since = 0;
  modal('<div class="sqw"><h3>Squad chat</h3><div id="sqbody"></div></div>', { onOpen: sh => { sq = sh; paintSquad(r); sh.addEventListener('click', squadTap); sh.addEventListener('submit', squadSay) }, onClose: () => { clearInterval(sqT); sq = null } });
  clearInterval(sqT); sqT = every(4000, () => { if (sq) return pollSquad() });
}
function paintSquad(r) {
  const box = sq && $('#sqbody', sq); if (!box) return; const s = r.squad;
  if (!s) { box.innerHTML = '<p class="steel">Watch together: a private chat for you and your friends, right beside the show. Got a link from a friend? Open it and you’re in theirs.</p><button type="button" class="btn primary block" data-sq="create">Start a squad</button>'; return }
  box.innerHTML = `<p class="steel">${s.members.map(m => `<span style="color:${esc(m.c)}">${esc(m.name)}</span>${m.me ? ' (you)' : ''}`).join(', ')}</p><div class="sqmsgs" id="sqmsgs" aria-live="polite"></div>
    <form id="sqf"><input type="text" name="t" maxlength="200" placeholder="Message your squad" autocomplete="off" aria-label="Message your squad"><button class="btn primary">Send</button></form><div class="blk"><button type="button" class="linkish" data-sq="invite">Invite friends</button><button type="button" class="linkish" data-sq="leave">Leave</button></div>`;
  pollSquad();
}
async function pollSquad() {
  try {
    const r = await F({ a: 'squad', pass: pass(), since }), box = sq && $('#sqmsgs', sq); if (!box || !r.msgs) return;
    for (const m of r.msgs) {
      if (m.id <= since) continue; since = m.id; const n = document.createElement('div'); n.className = 'sqm' + (m.me ? ' me' : '') + (m.sys ? ' sys' : ''); n.dataset.id = m.id; n.dataset.w = m.w || '';
      n.innerHTML = m.sys ? `${esc(m.n)} ${esc(m.t)}` : `${m.me ? '' : `<b style="color:${esc(m.c)}">${esc(m.n)}</b> `}${esc(m.t)}`;
      if (!m.me && !m.sys) n.addEventListener('click', () => msgSheet({ name: m.n, text: m.t, w: m.w, report: why => F({ a: 'squad', do: 'report', pass: pass(), msg: m.id, why }), after: what => { if (what === 'report') n.remove(); else box.querySelectorAll('.sqm').forEach(x => { if (m.w && x.dataset.w === m.w) x.remove() }) } }));   // tap a friend's message to report it or block them
      box.append(n);
    }
    for (const id of r.del || []) { const x = $(`.sqm[data-id="${+id}"]`, box); if (x) x.remove() } if (r.msgs.length) box.scrollTop = box.scrollHeight;
  } catch { }
}
async function squadTap(e) {
  const b = e.target.closest('[data-sq]'); if (!b) return; const go = b.dataset.sq;
  try {
    if (go === 'create') { busy(b, true); paintSquad(await F({ a: 'squad', do: 'create', pass: pass() })) }
    if (go === 'invite') { const r = await F({ a: 'squad', do: 'create', pass: pass() }); share(`Join my squad for ${billing(W.show)[0]}`, r.link) }
    if (go === 'leave' && await ask('Leave the squad?', 'You can come back with the link.', 'Leave')) paintSquad(await F({ a: 'squad', do: 'leave', pass: pass() }));
  } catch (x) { toast(x.message, true); if (b.isConnected) busy(b, false) }
}
async function squadSay(e) {
  e.preventDefault(); const i = e.target.t, t = i.value.trim(); if (!t) return; i.value = ''; const say = () => F({ a: 'squad', do: 'say', pass: pass(), text: t });
  try { await say(); pollSquad() } catch (x) {
    i.value = t; if (x.status !== 428) return toast(x.message, true); if (!await rulesSheet()) return;
    try { await say(); i.value = ''; pollSquad() } catch (y) { toast(y.message, true) }
  }
}

/* ---------- coming back from paying for merch or for friends, and squad links ---------- */
async function patient(fn) {   // a weak signal, or a payment that's still going through: a few tries before giving up
  for (let n = 0; ; n++) { try { return await fn() } catch (x) { if ((x.status >= 400 && x.status < 500 && x.status !== 402) || n > 4) throw x; await new Promise(r => setTimeout(r, 1800 * (n + 1))) } }
}
async function returns() {
  const m = clean('merch'), sp = clean('squadpaid');
  if (m) try { const r = await patient(() => F({ a: 'merch', do: 'claim', session: m })); toast(`It’s yours: ${r.qty} × ${r.item}${r.size ? `, ${r.size}` : ''}. The receipt is in your email.`) } catch (x) { toast(x.message, true) }
  if (sp && pass()) { keepGifts([...new Set([...bought(), sp])]);
    try { await links([sp]) } catch (x) { const no = x.status >= 400 && x.status < 500 && x.status !== 402; if (no) keepGifts(bought().filter(y => y !== sp)); toast(no ? x.message : 'You’ve paid. The links for your friends are under Invite, Buy tickets for friends.', no) } }
  if (new URLSearchParams(location.search).get('squad') && pass()) { const code = clean('squad'); try { await F({ a: 'squad', do: 'join', pass: pass(), code }); toast('You’re in the squad. The chat is under More.') } catch (x) { toast(x.message, true) } }
}
