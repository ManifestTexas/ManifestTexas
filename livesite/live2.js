// Watch page extras: now playing, the tip goal and top fans, clip it, squads, go-live alerts, merch drops, sponsors,
// replay chapters and Manifest Pass. Sits under the stage the way keep.js does, so watch.js does not change.
import { $, api, esc, money, toast, store, busy, modal, share, copy, deviceId, every, allIn, feeOn } from './common.js';
import { showNow } from './upnext.js';
import { ic } from './icons.js';
import { alertsOn, pushReady, needsApp } from './alerts.js';
import { msgSheet, rulesSheet } from './safety.js';

const slug = decodeURIComponent(location.pathname.split('/')[2] || new URLSearchParams(location.search).get('show') || '');
const PK = 'mtl:pass:' + slug;
const pass = () => (store.get(PK) || {}).pass || '';
const me = () => { try { return JSON.parse(atob(pass().split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))) } catch { return {} } }; // the ticket's email (e) and name (n)
const F = body => api('/api/fan', { slug, ...body });
const q = new URLSearchParams(location.search);
let d = null, el = null, timer = null, sqOpen = null, sqSince = 0, sqTimer = null, shown = '';

const css = document.createElement('style');
css.textContent = `
#xtra { display: grid; gap: 12px; margin: 0 0 14px; padding: 0 12px; }
#xtra .np { display: flex; gap: 10px; align-items: center; padding: 10px 14px; border-radius: var(--r); background: linear-gradient(90deg, rgba(217,185,120,.16), rgba(217,185,120,.02)); border: 1px solid rgba(217,185,120,.35); font-size: 14px; }
#xtra .np b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
#xtra .xcard { padding: 14px 16px; border-radius: var(--r); background: var(--panel); border: 1px solid var(--line); }
#xtra .xcard h3 { margin: 0 0 8px; font: 400 18px/1.1 var(--display); letter-spacing: .02em; text-transform: uppercase; }
#xtra .bar { height: 12px; border-radius: 2px; background: var(--panel2); overflow: hidden; border: 1px solid var(--line); }
#xtra .bar i { display: block; height: 100%; background: linear-gradient(90deg, var(--gold), #ffdf8c); border-radius: 2px; transition: width .6s; }
#xtra .gl { display: flex; justify-content: space-between; gap: 8px; margin-top: 6px; font-size: 13px; color: var(--steel); }
#xtra .top { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
#xtra .top span { display: inline-flex; gap: 6px; align-items: center; padding: 5px 10px; border-radius: 2px; background: var(--panel2); border: 1px solid var(--line); font-size: 13px; }
#xtra .acts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
#xtra .acts .btn { min-height: 48px; padding: 8px 6px; font-size: 14px; }
#xtra .drop { display: grid; grid-template-columns: 84px minmax(0, 1fr); gap: 12px; align-items: start; }
#xtra .drop.noimg { grid-template-columns: minmax(0, 1fr); }
#xtra .drop img { width: 84px; height: 84px; object-fit: cover; border-radius: var(--r); background: var(--panel2); }
#xtra .drop .row { gap: 8px; flex-wrap: wrap; margin-top: 8px; }
#xtra .drop select { min-height: 44px; }
#xtra .sps { display: flex; gap: 10px; align-items: center; overflow-x: auto; padding-bottom: 2px; }
#xtra .sps a { flex: none; display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: var(--r); background: var(--panel2); border: 1px solid var(--line); color: inherit; text-decoration: none; font-size: 13px; min-height: 44px; }
#xtra .sps img { height: 28px; max-width: 96px; object-fit: contain; }
#xtra .chap { display: flex; justify-content: space-between; gap: 10px; width: 100%; padding: 10px 0; border: 0; border-bottom: 1px solid var(--line); background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; min-height: 44px; }
#xtra .chap.set b { color: var(--gold); }
#xtra .chap small { color: var(--steel); flex: none; }
.sqwrap .sqmsgs { height: 46vh; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; padding: 8px 0; }
.sqwrap .sqm { max-width: 85%; padding: 8px 12px; border-radius: var(--r); background: var(--panel2); font-size: 14px; overflow-wrap: anywhere; }
.sqwrap .sqm.me { align-self: flex-end; background: rgba(217,185,120,.18); }
.sqwrap .sqm.sys { align-self: center; background: none; color: var(--steel); font-size: 12px; }
.sqwrap .sqf { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; }
.sqwrap .who { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0; font-size: 13px; }
.sqwrap .who span { padding: 4px 10px; border-radius: 2px; background: var(--panel2); }
`;
document.head.appendChild(css);

const mmss = t => { const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0') };
const left = iso => { const ms = Date.parse(iso) - Date.now(); if (!(ms > 0)) return ''; const m = Math.floor(ms / 6e4); return m >= 60 ? Math.floor(m / 60) + 'h ' + (m % 60) + 'm left' : m + 'm left' };
const medal = i => i + 1;
const player = () => document.querySelector('#player mux-player');

function render() {
  if (!el || !d) return;
  const has = !!pass(), live = d.status === 'live', ended = d.status === 'ended';
  const parts = [];
  if (d.np) parts.push(`<div class='np'><span>${ic('music')}</span><span class='steel'>Now playing</span><b>${esc(d.np)}</b></div>`);
  if (d.goal || d.top.length) {
    const pct = d.goal ? Math.min(100, Math.round(d.tips / d.goal.amount * 100)) : 0;
    parts.push(`<div class='xcard'><h3>${d.goal ? esc(d.goal.label || 'Tip goal') : 'Top fans'}</h3>
      ${d.goal ? `<div class='bar' role='progressbar' aria-valuenow='${pct}' aria-valuemin='0' aria-valuemax='100'><i style='width:${pct}%'></i></div><div class='gl'><span>${esc(money(d.tips))} of ${esc(money(d.goal.amount))}</span><span>${pct >= 100 ? 'Goal hit' : pct + '%'}</span></div>` : ''}
      ${d.top.length ? `<div class='top'>${d.top.map((f, i) => `<span><b>${medal(i)}</b>${esc(f.name)} <small class='steel'>${esc(money(f.amount))}</small></span>`).join('')}</div>` : ''}</div>`);
  }
  if (live || !ended) {
    const acts = [];
    if (live && has && d.clips) acts.push(`<button class='btn' data-x='clip'>${ic('clip')}Clip it</button>`);
    if (has && !ended) acts.push(`<button class='btn' data-x='squad'>${ic('users')}Squad</button>`);
    if (!ended && (pushReady() || needsApp())) acts.push(`<button class='btn' data-x='alert'>${ic('bell')}${live ? 'Alerts' : 'Remind me'}</button>`);
    if (acts.length) parts.push(`<div class='acts' style='grid-template-columns:repeat(${acts.length},minmax(0,1fr))'>${acts.join('')}</div>`);
  }
  for (const m of d.merch.filter(m => m.state === 'live' || (m.state === 'soldout' && live))) {
    parts.push(`<div class='xcard drop${m.img ? '' : ' noimg'}'>${m.img ? `<img src='${esc(m.img)}' alt='' loading='lazy' onerror='this.parentNode.classList.add(String.fromCharCode(110,111,105,109,103));this.remove()'>` : ''}<div>
      <h3 style='margin:0'>${m.state === 'live' ? 'Drop: ' : ''}${esc(m.name)}</h3>
      <div class='small steel'>${esc(money(m.price))}${m.left != null ? ` · ${m.left} left` : ''}${m.endsAt ? ` · ${esc(left(m.endsAt))}` : ''}${m.note ? ` · ${esc(m.note)}` : ''}</div>
      ${m.state === 'soldout' ? `<p class='small' style='margin:8px 0 0'><b>Sold out</b></p>` : `<div class='row'>${m.sizes.length ? `<select data-size='${esc(m.id)}' aria-label='Size'>${m.sizes.map(z => `<option>${esc(z)}</option>`).join('')}</select>` : ''}<button class='btn vip' data-buy='${esc(m.id)}'>Buy</button></div>`}</div></div>`);
  }
  if (ended && d.chapters.length && player()) parts.push(`<div class='xcard'><h3>Jump to</h3>${d.chapters.map(c => `<button class='chap ${c.kind}' data-t='${c.t}'><b>${c.kind === 'set' ? ic('mic') : ic('music')}${esc(c.name)}</b><small>${mmss(c.t)}</small></button>`).join('')}</div>`);
  if (d.sponsors.length) parts.push(`<div><div class='small steel' style='margin-bottom:6px'>Presented by</div><div class='sps'>${d.sponsors.map(s => `<a href='${s.url ? `/api/fan?a=go&sp=${encodeURIComponent(s.id)}&show=${encodeURIComponent(d.id || '')}` : '#'}' ${s.url ? `target='_blank' rel='noopener'` : `data-nolink`}>${s.logo ? `<img src='${esc(s.logo)}' alt='${esc(s.name)}'>` : `<b>${esc(s.name)}</b>`}${s.tag ? `<span class='steel'>${esc(s.tag)}</span>` : ''}</a>`).join('')}</div></div>`);
  const html = parts.join('');
  if (html !== shown) { el.innerHTML = html; shown = html }
}

async function load() {
  try { d = await api('/api/fan?a=live&slug=' + encodeURIComponent(slug)); render(); passGate(); spSeen() } catch { }
}
let lastSeen = 0;
function spSeen() {
  if (!d || !d.sponsors.length || document.hidden || Date.now() - lastSeen < 55000 || !el || !el.querySelector('.sps')) return;
  lastSeen = Date.now();
  F({ a: 'seen', sp: d.sponsors.map(s => s.id), v: deviceId() }).catch(() => {});
}

/* ---------- Manifest Pass on the ticket gate ---------- */
function passGate() {
  const buy = $('#buy');
  if (!buy || pass() || !d || !d.pass || document.getElementById('passgate')) return;
  const tok = store.get('mtl:member');
  const box = document.createElement('div'); box.id = 'passgate'; box.className = 'card'; box.style.margin = '12px 0';
  box.innerHTML = tok ? `<b>${ic('ticket')}You have Manifest Pass</b><p class='small steel' style='margin:4px 0 10px'>Members watch every Manifest show free, and keep it.</p><button class='btn vip block' data-member>Watch with my Pass</button>`
    : `<b>Manifest Pass · ${esc(money(d.pass.price))}/month</b><p class='small steel' style='margin:4px 0 10px'>Every Manifest stream, each show kept for good. Cancel anytime.</p><a class='btn block' href='/pass'>See Manifest Pass</a>`;
  buy.prepend(box);
}

/* ---------- actions ---------- */
async function clipIt(b) {
  busy(b, true, 'Clipping…');
  try {
    const p = player(), pdt = p && p.currentPdt instanceof Date ? p.currentPdt.getTime() : 0;
    const r = await F({ a: 'clip', pass: pass(), end: pdt || undefined });
    const url = location.origin + r.url;
    modal(`<h2>Clipped</h2><p class='steel'>The last 30 seconds, ready to share. It takes a few seconds to be playable.</p><div class='copybox'><code>${esc(url)}</code></div><div class='row' style='margin-top:12px'><button class='btn vip' data-close data-post='${esc(r.url.split('/').pop())}'>Post it</button><button class='btn' data-share>Share</button><a class='btn' href='${esc(r.url)}' target='_blank'>Watch</a></div>`, {
      onOpen: (sh) => sh.querySelector('[data-share]').addEventListener('click', () => share('My clip from ' + (document.title || 'Manifest Live'), url))
    });
  } catch (x) { toast(x.message, true) }
  busy(b, false);
}
async function alertIt(b) {
  busy(b, true);
  try {
    const live = d.status === 'live';
    const st = await alertsOn({ all: true, slug, remind: !live });
    if (st) toast(live ? 'Alerts on. We will buzz you when the next show goes live.' : 'Done. We will remind you 15 minutes before it starts.');
  } catch (x) { toast(x.message, true) }
  busy(b, false);
}
async function buy(b) {
  const id = b.dataset.buy, sz = el.querySelector(`[data-size='${CSS.escape(id)}']`);
  busy(b, true, 'Opening checkout…');
  try { const r = await F({ a: 'merch', do: 'checkout', item: id, size: sz ? sz.value : '', qty: 1, email: me().e || '', name: me().n || '' }); location.href = r.url }
  catch (x) { toast(x.message, true); busy(b, false) }
}
async function member(b) {
  busy(b, true);
  try {
    const r = await api('/api/fan', { a: 'pass', do: 'ticket', slug, token: store.get('mtl:member') });
    store.set(PK, { pass: r.pass, tier: r.tier, name: r.name }); location.reload();
  } catch (x) { if (x.status === 401) store.del('mtl:member'); toast(x.message, true); busy(b, false) }
}

/* ---------- squads ---------- */
async function squadOpen() {
  let r;
  try { r = await F({ a: 'squad', pass: pass() }) } catch (x) { toast(x.message, true); return }
  sqSince = 0;
  const close = modal(`<div class='sqwrap'><h2 style='margin-bottom:4px'>Your squad</h2><div id='sqbody'></div></div>`, { onOpen: sh => { sqOpen = sh; paintSquad(r) } });
  const stop = () => { clearInterval(sqTimer); sqOpen = null };
  const obs = new MutationObserver(() => { if (sqOpen && !sqOpen.isConnected) { stop(); obs.disconnect() } });
  obs.observe(document.body, { childList: true });
  clearInterval(sqTimer); sqTimer = every(4000, () => { if (sqOpen) return pollSquad() });
  return close;
}
function paintSquad(r) {
  const box = sqOpen && sqOpen.querySelector('#sqbody'); if (!box) return;
  if (!r.squad) {
    box.innerHTML = `<p class='steel'>Watch together: a private squad chat for you and your friends, right next to the show.</p>
      <button class='btn vip block' data-sq='create'>Start a squad</button>
      <p class='fine' style='margin-top:10px'>Got a squad link from a friend? Open it and you join their squad.</p>`;
    return;
  }
  const s = r.squad;
  box.innerHTML = `<div class='who'>${s.members.map(m => `<span style='border-left:3px solid ${esc(m.c)}'>${esc(m.name)}${m.me ? ' (you)' : ''}</span>`).join('')}</div>
    <div class='row' style='gap:8px;flex-wrap:wrap'><button class='btn sm' data-sq='invite'>Invite friends</button><button class='btn sm' data-sq='buy'>Buy tickets for friends</button><button class='btn sm ghost' data-sq='leave'>Leave</button></div>
    <div class='sqmsgs' id='sqmsgs'></div>
    <form class='sqf' id='sqf'><input name='t' maxlength='200' placeholder='Message your squad' autocomplete='off' aria-label='Message'><button class='btn primary'>Send</button></form>`;
  pollSquad();
}
async function pollSquad() {
  try {
    const r = await F({ a: 'squad', pass: pass(), since: sqSince });
    const box = sqOpen && sqOpen.querySelector('#sqmsgs'); if (!box || !r.msgs) return;
    for (const m of r.msgs) {
      sqSince = Math.max(sqSince, m.id);
      const n = document.createElement('div'); n.className = 'sqm' + (m.me ? ' me' : '') + (m.sys ? ' sys' : '');
      n.innerHTML = m.sys ? `${esc(m.n)} ${esc(m.t)}` : `${m.me ? '' : `<b style='color:${esc(m.c)}'>${esc(m.n)}</b> `}${esc(m.t)}`;
      n.dataset.id = m.id; n.dataset.w = m.w || '';
      // Tap a friend's message to report it or block them.
      if (!m.me && !m.sys) n.addEventListener('click', () => msgSheet({
        name: m.n, text: m.t, w: m.w,
        report: why => F({ a: 'squad', do: 'report', pass: pass(), msg: m.id, why }),
        after: what => { if (what === 'report') n.remove(); else box.querySelectorAll('.sqm').forEach(x => { if (m.w && x.dataset.w === m.w) x.remove() }) }
      }));
      box.appendChild(n);
    }
    for (const id of r.del || []) { const x = box.querySelector(`.sqm[data-id='${+id}']`); if (x) x.remove() }
    if (r.msgs.length) box.scrollTop = box.scrollHeight;
  } catch { }
}
async function squadDo(what, b) {
  try {
    if (what === 'create') { busy(b, true); paintSquad(await F({ a: 'squad', do: 'create', pass: pass() })); return }
    if (what === 'leave') { if (!confirm('Leave the squad?')) return; paintSquad(await F({ a: 'squad', do: 'leave', pass: pass() })); return }
    if (what === 'invite') { const r = await F({ a: 'squad', do: 'create', pass: pass() }); share('Join my squad for ' + document.title, r.link); return }
    if (what === 'buy') {
      const s = showNow(), p = s && s.ga ? s.ga.price : 0, f = p ? feeOn(p, s.ff) : 0, n = prompt(`How many friends need a ticket? (1 to 9)${p ? `\n${money(allIn(p, s.ff))} each${f ? `, with the ${money(f)} streaming fee` : ''}` : ''}`, '2'); if (!n) return;
      busy(b, true, 'Opening checkout…');
      const r = await F({ a: 'squad', do: 'buy', pass: pass(), qty: +n || 1 }); location.href = r.url;
    }
  } catch (x) { toast(x.message, true); busy(b, false) }
}

/* ---------- coming back from checkout, and squad links ---------- */
async function returns() {
  const m = q.get('merch'), sp = q.get('squadpaid'), sq = q.get('squad');
  const clean = () => { const u = new URL(location.href); ['merch', 'squadpaid'].forEach(k => u.searchParams.delete(k)); history.replaceState(null, '', u.pathname + u.search + u.hash) };
  if (m) { clean(); try { const r = await F({ a: 'merch', do: 'claim', session: m }); toast(`Got it: ${r.qty} × ${r.item}${r.size ? ' (' + r.size + ')' : ''}. Your receipt is in your email.`) } catch (x) { toast(x.message, true) } }
  if (sp && pass()) {
    clean();
    try {
      const r = await F({ a: 'squad', do: 'codes', pass: pass(), session: sp });
      const links = r.codes.map(c => `${location.origin}/watch/${encodeURIComponent(slug)}?code=${c}${r.squad ? '&squad=' + r.squad : ''}`);
      modal(`<h2>Tickets for your friends</h2><p class='steel'>Send each friend one link. Each opens one ticket${r.squad ? ' and puts them in your squad' : ''}.</p>${links.map((l, i) => `<div class='copybox' style='margin-top:8px'><code>Friend ${i + 1}</code><button class='btn sm' data-l='${esc(l)}'>Send</button></div>`).join('')}<button class='btn block' style='margin-top:12px' data-all>Copy all links</button>`, {
        onOpen: sh => { sh.addEventListener('click', e => { const b = e.target.closest('[data-l]'); if (b) share('Your ticket', b.dataset.l); if (e.target.closest('[data-all]')) copy(links.join(' '), 'All links copied') }) }
      });
    } catch (x) { toast(x.message, true) }
  }
  if (sq && pass()) {
    try { await F({ a: 'squad', do: 'join', pass: pass(), code: sq }); const u = new URL(location.href); u.searchParams.delete('squad'); history.replaceState(null, '', u.pathname + u.search + u.hash); toast('You joined the squad. Tap Squad to chat.') } catch (x) { toast(x.message, true) }
  }
}

/* ---------- placement and events ---------- */
function place() {
  const after = $('#keepcard') || $('.infobar');
  if (!after) return;
  if (!el) {
    el = document.createElement('section'); el.id = 'xtra'; el.setAttribute('aria-label', 'Show extras');
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-x],[data-buy],[data-t],[data-nolink]'); if (!b) return;
      if (b.dataset.nolink !== undefined) { e.preventDefault(); return }
      if (b.dataset.t) { const p = player(); if (p) { p.currentTime = +b.dataset.t; p.play && p.play().catch(() => {}); p.scrollIntoView({ behavior: 'smooth', block: 'center' }) } return }
      if (b.dataset.buy) return buy(b);
      if (b.dataset.x === 'clip') return clipIt(b);
      if (b.dataset.x === 'squad') return squadOpen();
      if (b.dataset.x === 'alert') return alertIt(b);
    });
  }
  if (el.previousElementSibling !== after || el.parentNode !== after.parentNode) after.after(el);
  passGate();
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-sq],[data-member]'); if (!b) return;
  if (b.dataset.member !== undefined) return member(b);
  squadDo(b.dataset.sq, b);
});
document.addEventListener('submit', async e => {
  if (e.target.id !== 'sqf') return;
  e.preventDefault(); const i = e.target.t, t = i.value.trim(); if (!t) return;
  i.value = '';
  const say = () => F({ a: 'squad', do: 'say', pass: pass(), text: t });
  try { await say(); pollSquad() }
  catch (x) {
    i.value = t;
    if (x.status !== 428) { toast(x.message, true); return }
    if (!(await rulesSheet())) return;
    try { await say(); i.value = ''; pollSquad() } catch (y) { toast(y.message, true) }
  }
});
let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; place(); if (!shown) render() }) }).observe($('#app'), { childList: true, subtree: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) load() });
if (slug) { place(); load(); returns(); timer = every(15000, load); every(15000, spSeen) }
