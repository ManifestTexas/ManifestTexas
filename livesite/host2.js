// Show extras on a show's page in the control room (and in the Studio, for an artist's own shows): chat reports, tip goal, now playing, the go-live
// alert, sponsors and merch. And Manifest Pass under Email, the Safety screen's chat reports, recording sessions and the Vinyl Room record.
import { $, api, esc, money, toast, store, busy, copy, when, modal } from './common.js';
import { ic } from './icons.js';
import { ask, menu, DOTS } from './sheets.js';

const DJ = location.pathname.startsWith('/studio');
const app = $('#app');
const H = body => api('/api/host', body, { headers: { authorization: 'Bearer ' + store.get(DJ ? 'mtl:dj' : 'mtl:admin') } });
const showIdNow = () => { const m = /^#show[/]([A-Za-z0-9_-]+)$/.exec(location.hash); return m ? m[1] : null };
const ct = ms => new Date(ms).toLocaleTimeString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' });
const STATE = { live: `<span class='pill ok'>On sale</span>`, soon: `<span class='pill'>Not open yet</span>`, ended: `<span class='pill'>Over</span>`, soldout: `<span class='pill warn'>Sold out</span>` };


/* ---------- each show's page ---------- */
let card = null, cur = null, x = null, reps = [], open = new Set(['rep']);
const ago = ms => { const m = Math.round((Date.now() - ms) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago' };
const ST = { hidden: `<span class='pill warn'>Hidden until you decide</span>` }, many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
// Chat reports for one show, newest first: Remove, Mute on this show, Ban from every chat (control room only), or Keep.
// a reported photo is shown, small, with a tap to see it whole (its address is in the report's words)
const repText = t => { const m = /https?:\S+?\/api\/me\?a=ph&i=([a-z0-9]+)/.exec(t || ''); return m ? `${esc(t.replace(m[0], '').replace(/\s+/g, ' ').trim())}<br><a href='/api/me?a=ph&i=${m[1]}' target='_blank' rel='noopener'><img src='/api/me?a=ph&t=1&i=${m[1]}' alt='The photo someone reported' width='96' height='120' loading='lazy' style='display:block;margin:8px 0;object-fit:cover' onerror='this.replaceWith("The photo is deleted already")'></a>` : esc(t) };
const repHtml = list => list.length ? list.map(r => `<div class='rep'><p><b>${esc(r.name || 'Someone')}:</b> ${repText(r.text)} ${ST[r.st] || ''}</p><small>${esc([r.why, many(r.count, 'report'), r.kind === 'squad' ? 'squad chat' : '', ago(r.at)].filter(Boolean).join(', '))}${!showIdNow() && r.show && r.show !== 'people' ? `, on <a href='#show/${esc(r.show)}'>${esc(r.title || 'its show')}</a>` : ''}</small>
    <div class='acts2'><button type='button' class='btn sm' data-rep='${esc(r.id)}' data-do='remove'>Remove it</button>${r.canMute ? `<button type='button' class='btn sm' data-rep='${esc(r.id)}' data-do='mute'>Remove and mute them</button>` : ''}${!DJ && r.canBan ? `<button type='button' class='btn sm' data-rep='${esc(r.id)}' data-do='ban'>Ban from every chat</button>` : ''}<button type='button' class='btn sm quiet' data-rep='${esc(r.id)}' data-do='keep'>It’s fine</button></div></div>`).join('')
  : `<p class='sub' style='margin:0'>None. Fans tap any message to report it or block someone.</p>`;
async function repAct(b) {
  const d = b.dataset.do;
  if (d === 'ban' && !(await ask({ title: 'Ban them from every chat?', text: 'They can still watch, but nobody sees what they write anywhere on Manifest Live.', yes: 'Ban them', kind: 'quiet' }))) return;
  busy(b, true);
  try { await H({ a: 'report', rid: b.dataset.rep, do: d }); toast({ remove: 'Message removed', mute: 'Removed, and muted on this show', ban: 'Removed, and banned from every chat', keep: 'Kept' }[d] || 'Done'); return true }
  catch (e) { toast(e.message, true); busy(b, false) }
}
function render() {
  if (!card) return;
  if (!x) { card.innerHTML = `<h2>Show extras</h2><div class='empty ld'></div>`; return }
  const g = x.goal, pct = g ? Math.min(100, Math.round(x.tips / g.amount * 100)) : 0, live = x.status === 'live';
  const sec = (k, title, side, body) => `<details class='fold' data-k='${k}' ${open.has(k) ? 'open' : ''}><summary>${title}<small>${side}</small></summary><div class='in'>${body}</div></details>`, two = (inp, btn) => `<span class='two'>${inp}<button class='btn'>${btn}</button></span>`;
  tellReps(); card.dataset.sum = reps.length ? `${many(reps.length, 'report')} to look at` : x.toship ? `${many(x.toship, 'order')} to send` : '';
  let html = `<h2>Show extras</h2><p class='sub' style='margin-bottom:16px'>What you put here shows on the show’s page${DJ ? '' : ' and the venue screen'} right away.</p>`;
  html += sec('rep', 'Chat reports', reps.length ? reps.length : 'None', repHtml(reps));
  html += sec('goal', 'Tip goal', g ? `${esc(money(x.tips))} of ${esc(money(g.amount))}` : `${esc(money(x.tips))} so far`, `
    ${g ? `<div class='bar'><i style='width:${pct}%'></i></div>` : `<p class='sub' style='margin:0 0 16px'>Set a goal and fans see a bar fill up.</p>`}
    <form data-f='goal'><div class='grid2'><label class='field'><span>Goal</span><span class='pre'><i>$</i><input name='amount' type='number' min='0' step='1' inputmode='numeric' value='${g ? g.amount / 100 : ''}' placeholder='500'></span></label><label class='field'><span>What it’s for</span><input type='text' name='label' maxlength='60' value='${esc(g ? g.label : '')}' placeholder='Encore goal'></label></div><button class='btn sm primary'>Save the goal</button></form>
    ${x.top.length ? `<p class='lbl'>Top fans</p>${x.top.map(f => `<div class='ln'><div class='g'>${esc(f.name)}</div><span class='amt'>${esc(money(f.amount))}</span></div>`).join('')}` : ''}`);
  html += sec('np', 'Now playing', x.setlist.length ? many(x.setlist.length, 'track') : '', `
    <form data-f='track'><label class='field'><span>What’s playing now</span>${two(`<input type='text' name='text' maxlength='90' placeholder='Artist - Song' autocomplete='off'>`, 'Add')}<small>Fans see it live. After the show, each track and set becomes a chapter in the replay.</small></label></form>
    ${x.setlist.map(t => `<div class='ln'><div class='g'>${esc(t.t)}<small>${esc(ct(t.at))}</small></div><button type='button' class='btn ic1' data-untrack='${esc(t.id)}' aria-label='Take off ${esc(t.t)}'>${ic('close')}</button></div>`).join('')}`);
  if (!DJ) {
    html += sec('alert', 'Go-live alerts', many(x.subs, 'phone'), `<p class='sub' style='margin:0'>It goes out by itself within a minute of going live. People who tapped Remind me get one 15 minutes before too.</p>${live ? `${x.alerted ? `<p class='sub' style='margin:14px 0 0'>It went out for this show already.</p>` : ''}<button type='button' class='btn sm' data-alert style='margin-top:16px'>${x.alerted ? 'Send it again' : 'Send it now'}</button>` : ''}`);
    const on = x.sponsors.filter(s => s.on && !s.off).length;
    html += sec('sp', 'Sponsors', on ? `${on} on this show` : '', `
      ${x.sponsors.length ? `<form data-f='showsp'>${x.sponsors.filter(s => !s.off).map(s => `<label class='check'><input type='checkbox' name='sp' value='${esc(s.id)}' ${s.on ? 'checked' : ''}> <span>${esc(s.name)}${s.tag ? `<small>${esc(s.tag)}</small>` : ''}</span></label>`).join('')}<button class='btn sm primary' style='margin-top:16px'>Put them on this show</button></form>
      <p class='lbl'>Their reports</p>${x.sponsors.map(s => `<div class='ln'><div class='g'>${esc(s.name)}${s.off ? '<small>Paused</small>' : ''}</div><button type='button' class='btn sm' data-sprep='${esc(s.id)}'>Copy report link</button><button type='button' class='btn ic1' data-spmore='${esc(s.id)}' aria-haspopup='menu' aria-expanded='false' aria-label='More for ${esc(s.name)}'>${DOTS}</button></div>`).join('')}` : `<p class='sub' style='margin:0'>None yet. Each one gets a private report with how many people saw them.</p>`}
      <details class='fold inner'><summary>Add a sponsor</summary><div class='in'><form data-f='sp'>${spBoxes()}<button class='btn sm primary'>Add the sponsor</button></form></div></details>`);
    html += sec('merch', 'Merch', x.toship ? `${x.toship} to send` : x.ordersN ? many(x.ordersN, 'order') : x.merch.length ? many(x.merch.length, 'item') : '', `
      ${x.merch.map(i => `<div class='ln'><div class='g'><b>${esc(i.name)}</b> ${STATE[i.state] || ''}<small>${esc([money(i.price), `${i.sold} sold${i.stock ? ' of ' + i.stock : ''}`, i.dropLocal ? 'opens ' + when(i.dropAt) : 'opens when you go live', i.mins ? i.mins + ' min' : '', i.off ? 'hidden' : ''].filter(Boolean).join(', '))}</small></div><button type='button' class='btn ic1' data-mmore='${esc(i.id)}' aria-haspopup='menu' aria-expanded='false' aria-label='More for ${esc(i.name)}'>${DOTS}</button></div>`).join('') || `<p class='sub' style='margin:0'>Nothing for sale yet.</p>`}
      ${x.ordersN ? `<button type='button' class='ln' data-go='#orders/${esc(x.id)}'>${ic('bag')}<span class='g'><b>${x.toship ? many(x.toship, 'order') + ' to send' : 'Every order is sent'}</b><small>${many(x.ordersN, 'order')}, ${esc(money(x.revenue))} in all</small></span>${ic('up', 'go')}</button>` : ''}
      <details class='fold inner'><summary>Add an item</summary><div class='in'><form data-f='merch'>${itemBoxes()}
        <button class='btn sm primary'>Add the item</button></form></div></details>`);
  }
  card.innerHTML = html;
}
async function load(body = {}) {
  const id = cur;
  try {
    const [r, rp] = await Promise.all([H({ a: 'extras', id, ...body }), H({ a: 'reports', id }).catch(() => ({ reports: reps }))]);
    if (id === cur) { x = r; reps = rp.reports || []; render() }
    return r;
  }
  catch (e) { if (id === cur && card && !x) card.innerHTML = `<h2>Show extras</h2><p class='err'>${esc(e.message)}</p>`; throw e }
}
const act = async (b, body, msg) => { busy(b, true); try { const r = await H({ id: cur, ...body }); if (r && r.status !== undefined && r.setlist) { x = r; render() } else await load(); const m = typeof msg === 'function' ? msg(r) : msg; if (m) toast(m) } catch (e) { toast(e.message, true); busy(b, false) } };
function onSubmit(e) {
  const f = e.target.closest('form[data-f]'); if (!f) return;
  e.preventDefault();
  const b = f.querySelector('button'), v = Object.fromEntries(new FormData(f)), k = f.dataset.f;
  if (k === 'goal') act(b, { a: 'goal', ...v }, +v.amount ? 'Goal saved' : 'Goal removed');
  else if (k === 'track') { if (!v.text.trim()) return; act(b, { a: 'track', text: v.text }, 'Now playing: ' + v.text) }
  else if (k === 'showsp') act(b, { a: 'showsponsors', ids: [...f.querySelectorAll('[name=sp]:checked')].map(i => i.value) }, 'Sponsors saved for this show');
  else if (k === 'sp') act(b, { a: 'sponsor', do: 'save', ...v }, 'Sponsor added. Turn it on above to put it on this show.');
  else if (k === 'merch') act(b, { a: 'merch', do: 'save', ...v }, 'Item added');
}
function onClick(e) {
  const b = e.target.closest('button'); if (!b || !card.contains(b)) return;
  if (b.dataset.rep) { repAct(b).then(ok => { if (ok) load().catch(() => {}) }); return }
  if (b.dataset.untrack) act(b, { a: 'untrack', track: b.dataset.untrack });
  else if (b.hasAttribute('data-alert')) ask({ title: x.alerted ? 'Send it a second time?' : 'Send the alert now?', text: x.alerted ? 'Everyone signed up for alerts got it already when you went live. Do it only if something went wrong the first time.' : 'Everyone signed up for alerts gets it on their phone.', yes: x.alerted ? 'Send it again' : 'Send it', no: 'Not yet', kind: x.alerted ? 'quiet' : '' }).then(y => { if (y) act(b, { a: 'alert', again: x.alerted }, r => `Sent to ${r.sent} phone${r.sent === 1 ? '' : 's'}`) });
  else if (b.dataset.sprep) act(b, { a: 'sponsor', do: 'link', sid: b.dataset.sprep }, r => { copy(r.link, `${r.name}’s report link is copied. Seen ${r.report.views} times so far, ${r.report.taps} taps.`); return '' });
  else if (b.dataset.mmore) { const i = x.merch.find(m => m.id === b.dataset.mmore); menu(b, [{ i: 'edit', t: 'Change it', s: 'The price, how many, the sizes', on: () => change('Change the item', itemBoxes(i), { a: 'merch', do: 'save', item: i.id }) }, { i: i.off ? 'eye' : 'hidden', t: i.off ? 'Put it back on sale' : 'Hide it from fans', on: () => act(b, { a: 'merch', do: 'off', item: i.id, off: !i.off }, i.off ? 'It’s back on sale' : 'Fans don’t see it now') }], { title: i.name }) }
  else if (b.dataset.spmore) { const s = x.sponsors.find(m => m.id === b.dataset.spmore); menu(b, [{ i: 'edit', t: 'Change it', s: 'The name, the logo, the link', on: () => change('Change the sponsor', spBoxes(s), { a: 'sponsor', do: 'save', sid: s.id }) }, { i: s.off ? 'play' : 'pause', t: s.off ? 'Turn it on again' : 'Pause it everywhere', on: () => act(b, { a: 'sponsor', do: 'off', sid: s.id, off: !s.off }, 'Saved') }], { title: s.name }) }
}
// the boxes for something on sale and for a sponsor: empty for a new one, filled in to change one
const itemBoxes = (i = {}) => `<label class='field'><span>Item</span><input type='text' name='name' maxlength='60' required placeholder='Tour tee' value='${esc(i.name || '')}'></label>
        <div class='grid2'><label class='field'><span>Price</span><span class='pre'><i>$</i><input name='price' type='number' min='1' step='0.01' inputmode='decimal' required value='${i.price ? i.price / 100 : ''}'></span></label><label class='field'><span>How many (0 is no limit)</span><input name='stock' type='number' min='0' step='1' inputmode='numeric' value='${+i.stock || 0}'></label></div>
        <label class='field'><span>Link to a photo</span><input name='img' type='url' placeholder='https://…jpg' value='${esc(i.img || '')}'></label>
        <label class='field'><span>Sizes, with commas between</span><input type='text' name='sizes' maxlength='80' placeholder='S, M, L, XL' value='${esc((i.sizes || []).join(', '))}'></label>
        <label class='field'><span>Opens, in Texas time</span><input name='dropAt' type='datetime-local' value='${esc(i.dropLocal || '')}'><small>Leave it empty and it opens when you go live.</small></label><label class='field'><span>Stays open for (minutes, 0 is until the show ends)</span><input name='mins' type='number' min='0' step='1' value='${+i.mins || 0}'></label>
        <label class='field'><span>A note for fans</span><input type='text' name='note' maxlength='120' placeholder='Ships in 2 weeks' value='${esc(i.note || '')}'></label>`;
const spBoxes = (s = {}) => `<label class='field'><span>Name</span><input type='text' name='name' maxlength='60' required value='${esc(s.name || '')}'></label><label class='field'><span>Their link</span><input name='url' type='url' placeholder='https://' value='${esc(s.url || '')}'></label><label class='field'><span>Link to their logo</span><input name='logo' type='url' placeholder='https://…png' value='${esc(s.logo || '')}'></label><label class='field'><span>One line about them</span><input type='text' name='tag' maxlength='80' placeholder='Protect your ears' value='${esc(s.tag || '')}'></label>`;
const change = (title, boxes, body) => modal(`<h2>${title}</h2><form style='margin-top:18px'>${boxes}<p class='err' role='alert'></p><div class='acts'><button class='btn primary'>Save</button><button type='button' class='btn quiet' data-close>Cancel</button></div></form>`, { onOpen: (sh, close) => sh.querySelector('form').addEventListener('submit', async e => { e.preventDefault(); const b = sh.querySelector('.btn.primary'); busy(b, true); try { await H({ id: cur, ...body, ...Object.fromEntries(new FormData(e.target)) }); close(); await load(); toast('Saved') } catch (x2) { sh.querySelector('.err').textContent = x2.message; busy(b, false) } }) });
// chat reports count on the Live tab, and one tap there opens them here
const tellReps = () => dispatchEvent(new CustomEvent('mtl:chatreps', { detail: { id: cur, n: reps.length } }));
addEventListener('mtl:showreps', () => { if (!card) return; open.add('rep'); const h = card.querySelector('h2[data-fh]'); if (h && card.dataset.fold === 'shut') h.click(); const d = card.querySelector('details[data-k=rep]'); if (d) { d.open = true; const bar = $('#crtabs'); scrollTo({ top: d.getBoundingClientRect().top + scrollY - (bar ? bar.offsetHeight + (parseFloat(getComputedStyle(bar).top) || 0) : 0) - 8, behavior: 'smooth' }) } });

/* ---------- Manifest Pass, under Email (/admin#email) ---------- */
let pc = null, pd = null;
function renderPass() {
  if (!pc) return;
  if (!pd) { pc.innerHTML = `<h2>Manifest Pass</h2><div class='empty'>Loading…</div>`; return }
  const c = pd.conf;
  pc.innerHTML = `<h2>Manifest Pass</h2><p class='sub'>A monthly membership: every Manifest show (not the ones on artists’ channels), and each one kept for good. Fans join at <a class='linkish' href='/pass' target='_blank'>${esc(location.host)}/pass</a>.</p>
    ${pd.members ? `<div class='kpis'><div class='kpi'><b>${pd.members}</b><span>Members</span></div><div class='kpi'><b>${esc(money(pd.mrr))}</b><span>A month</span></div></div>` : ''}
    <form data-pf style='margin-top:12px'><label class='check'><input type='checkbox' name='on' ${c.on ? 'checked' : ''}> <span>Open it to fans</span></label>
      <label class='field' style='margin-top:18px'><span>Price a month</span><span class='pre'><i>$</i><input name='price' type='number' min='3' step='0.01' inputmode='decimal' value='${c.price / 100}'></span></label><label class='field'><span>What members get, as fans read it</span><input type='text' name='perks' maxlength='160' value='${esc(c.perks)}'></label>
      <button class='btn sm primary'>Save</button></form>
    <p class='fine' style='margin-top:16px'>So members can cancel or change their card themselves, turn on the customer portal once in Stripe: Settings, Billing, Customer portal, Save.</p>
    ${pd.list.length ? `<details class='fold' style='margin-top:20px'><summary>Members<small>${pd.list.length}</small></summary><div class='in'><div class='lns'>${pd.list.map(m => `<div class='ln'><div class='g'><b>${esc(m.name || m.email)}</b><small>${esc(m.email)}</small><small>Since ${esc(when(new Date(m.since).toISOString(), { noTime: true }))}${m.cancel ? ', ends with this month' : ''}</small></div><button type='button' class='btn sm' data-mlink='${esc(m.email)}'>Copy their link</button></div>`).join('')}</div></div></details>` : ''}`;
}
async function loadPass(body) { try { pd = await H({ a: 'pass', ...(body || {}) }); renderPass() } catch (e) { if (pc) pc.innerHTML = `<h2>Manifest Pass</h2><p class='err'>${esc(e.message)}</p>` } }

/* ---------- keep the cards in place as admin.js redraws ---------- */
function sync() {
  const id = showIdNow(), cr = $('#cr', app);
  if (id && cr) {
    if (!card) { card = document.createElement('section'); card.id = 'xhost'; card.className = 'card'; card.addEventListener('submit', onSubmit); card.addEventListener('click', onClick); card.addEventListener('toggle', e => { const k = e.target.dataset && e.target.dataset.k; if (k) e.target.open ? open.add(k) : open.delete(k) }, true) }
    if (cur !== id) { cur = id; x = null; render(); load().catch(() => {}) }
    const after = $('#vpshow', app) || $('#keepcard2', app) || $('#camcard', app) || $('#repcard', app) || cr;
    if (card.previousElementSibling !== after || card.parentNode !== after.parentNode) after.after(card);
  } else if (card && card.isConnected) card.remove();

  const onFans = !DJ && /^#email([/]|$)/.test(location.hash), vs = onFans && $('#ev', app);
  if (vs) {
    if (!pc) {
      pc = document.createElement('section'); pc.id = 'passcard'; pc.className = 'card'; pc.style.marginTop = '14px';
      pc.addEventListener('submit', e => { if (!e.target.matches('[data-pf]')) return; e.preventDefault(); const f = e.target; loadPass({ do: 'save', on: f.on.checked, price: f.price.value, perks: f.perks.value }).then(() => toast('Manifest Pass saved')) });
      pc.addEventListener('click', async e => { const b = e.target.closest('[data-mlink]'); if (!b) return; try { const r = await H({ a: 'pass', do: 'link', email: b.dataset.mlink }); copy(r.link, 'Member link copied. Text it to them: it signs them in on their phone.') } catch (x2) { toast(x2.message, true) } });
      renderPass(); loadPass();
    }
    if (pc.previousElementSibling !== vs) vs.after(pc);
  } else if (pc && !onFans) { pc.remove(); pc = null; pd = null }
}
let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; sync() }) }).observe(app, { childList: true, subtree: true });
window.addEventListener('hashchange', () => queueMicrotask(sync));
setInterval(() => { if (card && card.isConnected && !document.hidden && !card.contains(document.activeElement)) load().catch(() => {}) }, 20000);
sync();

/* ---------- the Safety screen (/admin#safety): every open chat report, data deletion requests, banned words ---------- */
let sc = null, sd = null, scBusy = false;
const DST = { waiting: 'Waiting for you', sent: 'Email sent, not confirmed yet', review: 'Needs you', done: 'Done' };
function renderSafety() {
  if (!sc) return;
  if (!sd) { sc.innerHTML = `<h2>Chat and privacy</h2><div class='empty ld'></div>`; return }
  const openDel = sd.deletes.filter(r => r.st !== 'done'), pl = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
  sc.innerHTML = `<h2>Chat reports</h2><p class='sub' style='margin-top:0'>${sd.reports.length ? 'Messages and photos fans reported.' : 'Nothing to look at.'} ${sd.banned ? pl(sd.banned, 'person is', 'people are') + ' banned from every chat.' : ''}</p>
    ${sd.reports.length ? `<div class='lns'>${sd.reports.map(r => repHtml([r])).join('')}</div>` : ''}
    <h2 style='margin-top:38px'>Data deletion requests</h2><p class='sub' style='margin-top:0'>${openDel.length ? 'Answer within 30 days.' : 'None waiting.'} People ask at <a class='linkish' href='/delete-account' target='_blank'>${esc(location.host)}/delete-account</a>.${sd.mail || !openDel.length ? '' : ` Email isn’t set up, so they can’t confirm by link: email each person first to make sure it’s really them.`}</p>
    ${sd.deletes.length ? `<div class='lns'>${sd.deletes.map(r => `<div class='ln dl'><div class='g'><b>${esc(r.email || 'Deleted')}</b><small>${esc([DST[r.st] || r.st, 'asked ' + ago(r.at)].join(', '))}</small>${r.done.length ? `<small>Removed: ${esc(r.done.join(', '))}</small>` : ''}${r.todo.length ? `<small class='hot'>To do: ${esc(r.todo.join(' '))}</small>` : ''}</div>
      ${r.st !== 'done' ? `<div class='acts2'><button class='btn sm' data-del='${esc(r.id)}' data-do='run'>${r.st === 'review' ? 'Run again' : 'Delete their data'}</button><button class='btn sm quiet' data-del='${esc(r.id)}' data-do='close'>Mark done</button></div>` : ''}</div>`).join('')}</div>` : ''}
    <details class='fold' style='margin-top:30px'><summary>Words not allowed in chat<small>${sd.words.length ? sd.words.length + ' of yours' : ''}</small></summary><div class='in'>
      <p class='sub' style='margin:0 0 14px'>Slurs and telling people to hurt themselves are always blocked. Add other words or names, separated by commas.</p>
      <form data-words><label class='field'><span>Your extra words</span><textarea name='w' rows='3' maxlength='4000' placeholder='word, another word'>${esc(sd.words.join(', '))}</textarea></label><button class='btn sm primary'>Save the words</button></form>
    </div></details>
    <p class='fine' style='margin-top:18px'>For the app stores: <a href='/privacy' target='_blank'>Privacy policy</a>, <a href='/terms' target='_blank'>Terms and chat rules</a>, <a href='/delete-account' target='_blank'>Delete my data</a></p>`;
}
async function loadSafety() { try { sd = await H({ a: 'safety' }); renderSafety(); placeSafety() } catch (e) { if (sc) sc.innerHTML = `<h2>Chat and privacy</h2><p class='err'>${esc(e.message)}</p>` } }
function placeSafety() {
  const list = !DJ && location.hash === '#safety' && document.getElementById('safehere');   // the Safety screen (admin.js draws it; reported shows from flags.js come first)
  if (!list) { if (sc && sc.isConnected) sc.remove(); return }
  if (!sc) {
    sc = document.createElement('section'); sc.id = 'safecard'; sc.className = 'sec';
    sc.addEventListener('click', async e => {
      const rp = e.target.closest('[data-rep]'); if (rp) { if (await repAct(rp)) { await loadSafety(); dispatchEvent(new Event('mtl:changed')) } return }   // friends, walls and messages: there's no show page to review them on
      const b = e.target.closest('[data-del]'); if (!b || scBusy) return;
      if (b.dataset.do === 'run' && !(await ask({ title: 'Delete their data?', text: 'Everything tied to this email goes. You can’t undo this.', yes: 'Delete it', no: 'Not yet', kind: 'quiet' }))) return;
      scBusy = true; busy(b, true);
      try { const r = await H({ a: 'delreq', rid: b.dataset.del, do: b.dataset.do }); toast(r.todo && r.todo.length ? 'Deleted what could be. See the to-do list.' : 'Done'); await loadSafety(); dispatchEvent(new Event('mtl:changed')) }
      catch (x2) { toast(x2.message, true); busy(b, false) } finally { scBusy = false }
    });
    sc.addEventListener('submit', async e => {
      if (!e.target.matches('[data-words]')) return; e.preventDefault();
      try { const r = await H({ a: 'words', words: e.target.w.value }); sd.words = r.words; toast(`Saved ${r.words.length} word${r.words.length === 1 ? '' : 's'}`); renderSafety() } catch (x2) { toast(x2.message, true) }
    });
    sd = null; renderSafety(); loadSafety();
  }
  if (sc.parentElement !== list || list.lastElementChild !== sc) list.append(sc);
}
if (app) new MutationObserver(() => placeSafety()).observe(app, { childList: true, subtree: true });
window.addEventListener('hashchange', () => { if (sc && !sc.isConnected) { sc = null } queueMicrotask(placeSafety) });

/* ---------- Recording sessions: fans buy a ticket to watch an artist record unreleased music ---------- */
const A2 = (a, body = {}) => api('/api/admin', { a, ...body }, { headers: { authorization: 'Bearer ' + store.get(DJ ? 'mtl:dj' : 'mtl:admin') } });
function tomorrowAt8() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(Date.now() + 864e5)).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T20:00`;
}
async function newSession(b) {
  busy(b, true);
  try {
    const at = tomorrowAt8(), r = await A2('save', { show: { slug: 'studio session ' + at.slice(5, 10), title: 'Studio session', startsLocal: at, gaPrice: '0', sourceType: 'mux', tips: true, waves: true, replay: false, published: false } });
    await H({ a: 'session', id: r.show.id, on: true, clips: false, replay: false });
    toast('Your session is made. Pick its night and price, then turn on Show it on the site.');
    location.hash = '#edit/' + r.show.id;
  } catch (e) { toast(e.message, true); busy(b, false) }
}
let sessId = null, sessShow = null, sessCard = null, sessBusy = false;
function sessCardHtml(s) {
  const on = s.kind === 'session';
  return `<h2>Recording session</h2><p class='sub'>Sell tickets to watch you record. Fans see a studio banner, the VR room opens in the studio, and the music stays private.</p>
    <form data-sess style='margin-top:12px'><label class='check'><input type='checkbox' name='on' ${on ? 'checked' : ''}> <span>This is a recording session<small>For music that isn’t out yet</small></span></label>
    <label class='check'><input type='checkbox' name='clips' ${on && s.noClips === false ? 'checked' : ''}> <span>Let fans make clips</span></label>
    <label class='check'><input type='checkbox' name='replay' ${s.replay ? 'checked' : ''}> <span>Keep a replay after it ends</span></label>
    <button class='btn sm primary' style='margin-top:18px'>Save</button></form>`;
}
function sessionPlace() {
  // the row in + New, on Shows
  const anchor = document.getElementById('practiceBtn') || document.getElementById('quickLive');
  if (anchor && !document.getElementById('sessBtn')) {
    const b = document.createElement('button'); b.className = 'btn'; b.id = 'sessBtn'; b.type = 'button'; b.innerHTML = `${ic('mic')}<span>Recording session</span><small>Fans pay to watch unreleased music get made</small>`;
    b.title = 'Sell tickets to watch you record unreleased music'; b.addEventListener('click', () => newSession(b)); anchor.after(b);
  }
  const m = /^#(show|edit)[/]([A-Za-z0-9_-]+)$/.exec(location.hash);
  if (!m || !sessShow || sessShow.id !== m[2]) { if (sessCard && sessCard.isConnected) sessCard.remove(); return }
  if (m[1] === 'edit') {
    const f = app.querySelector('form');
    if (f && sessShow.kind === 'session' && !sessShow.lesson && !document.getElementById('sessNote')) {
      const n = document.createElement('div'); n.id = 'sessNote'; n.className = 'under';
      n.innerHTML = `<b>This is a recording session</b><p class='sub'>Fans buy a ticket to watch you record. Clips and replays are off unless you turn them on, on the show’s page.</p>`;
      f.before(n);
    }
    return;
  }
  const cr = document.getElementById('cr'); if (!cr) return;
  if (!sessCard) {
    sessCard = document.createElement('section'); sessCard.className = 'card'; sessCard.id = 'sesscard';
    sessCard.addEventListener('submit', async e => {
      e.preventDefault(); if (sessBusy) return; sessBusy = true; const f = e.target, b = f.querySelector('button'); busy(b, true);
      try {
        const r = await H({ a: 'session', id: sessShow.id, on: f.on.checked, clips: f.clips.checked, replay: f.replay.checked });
        sessShow = { ...sessShow, kind: r.kind, noClips: r.noClips, replay: r.replay }; sessCard.innerHTML = sessCardHtml(sessShow);
        toast(sessShow.kind === 'session' ? 'Recording session on. Fans see the studio banner.' : 'Recording session off');
      } catch (x) { toast(x.message, true); busy(b, false) } finally { sessBusy = false }
    });
  }
  if (!sessCard.innerHTML) sessCard.innerHTML = sessCardHtml(sessShow);
  if (!sessCard.isConnected) cr.after(sessCard);
}
async function sessionSync() {
  const m = /^#(show|edit)[/]([A-Za-z0-9_-]+)$/.exec(location.hash);
  if (!m) { sessId = null; sessShow = null; if (sessCard) { sessCard.remove(); sessCard = null } sessionPlace(); return }
  if (sessId !== m[2]) {
    sessId = m[2]; sessShow = null; if (sessCard) { sessCard.remove(); sessCard = null }
    try { const { shows } = await A2('shows'); const x = shows.find(x => x.id === m[2]) || null, l = x && x.kind === 'session' ? await api('/api/lesson', { a: 'get', id: x.id }, { headers: { authorization: 'Bearer ' + store.get(DJ ? 'mtl:dj' : 'mtl:admin') } }).catch(() => null) : null;   // a lesson uses the same room, but it isn't a recording session
      if (sessId === m[2]) sessShow = x && { ...x, lesson: !!(l && l.lesson && l.lesson.on) } } catch { }
  }
  sessionPlace();
}
if (app) new MutationObserver(() => sessionPlace()).observe(app, { childList: true, subtree: true });
window.addEventListener('hashchange', () => sessionSync());
sessionSync();

/* ---------- Record for the Vinyl Room: the artist's cover, title and music links; it hangs on the VR Vinyl Room wall once the show ends.
   A record is a single or an album. Singles are saved as "Title - Single" (how music apps label them), which is what the Vinyl Room reads to file
   them in the Singles section; everything else goes in Albums. ---------- */
let albId = null, albCard = null, albData = null, albBusy = false, albArt = '', albKind = null;
const ALB_SFX = /\s*[-–—·]\s*single\s*$/i;
const albSaved = a => !a ? null : a.kind === 'single' || (a.kind !== 'album' && ALB_SFX.test(a.title || '')) ? 'single' : 'album';
const albName = a => String((a && a.title) || '').replace(ALB_SFX, '');
const albNow = () => albKind || albSaved(albData && albData.album) || 'album';
const ALB_LINKS = [['spotify', 'Spotify'], ['apple', 'Apple Music'], ['soundcloud', 'SoundCloud'], ['youtube', 'YouTube']];
function albShrink(file) {
  return new Promise((ok, no) => {
    const im = new Image(), u = URL.createObjectURL(file);
    im.onload = () => { const n = 800, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d');
      const s = Math.min(im.width, im.height), sx = (im.width - s) / 2, sy = (im.height - s) / 2;   // square crop from the middle, like a sleeve
      x.drawImage(im, sx, sy, s, s, 0, 0, n, n); URL.revokeObjectURL(u); const w = c.toDataURL('image/webp', .8); ok(w.startsWith('data:image/webp') ? w : c.toDataURL('image/jpeg', .72)) };
    im.onerror = () => { URL.revokeObjectURL(u); no(new Error('That image could not be read. Try a JPG or PNG.')) };
    im.src = u;
  });
}
function albHtml() {
  const a = albData && albData.album, st = albData ? albData.status : '', L = (a && a.links) || {}, src = albArt || (a && a.art) || '';
  const kind = albNow(), one = kind === 'single', W = one ? 'single' : 'album', Sec = one ? 'Singles' : 'Albums', was = albSaved(a), nt = (a && a.tracks ? a.tracks.length : 0);
  const note = !a ? 'It goes up on the wall of the VR Vinyl Room, with links to listen. Fans can take it off the wall and play it.'
    : st === 'ended' ? `It’s on the ${was === 'single' ? 'Singles' : 'Albums'} wall of the VR Vinyl Room now.` : `Saved. It goes up on the ${was === 'single' ? 'Singles' : 'Albums'} wall when this show ends.`;
  const pick = (k, label) => `<button type='button' class='${kind === k ? 'on' : ''}' data-albkind='${k}' aria-pressed='${kind === k}'>${label}</button>`; albCard && (albCard.dataset.sum = a ? albName(a) : '');
  return `<h2>Your record in the Vinyl Room</h2><p class='sub'>${note}</p>
    <form data-alb style='margin-top:16px'><div class='chips' role='group' aria-label='What is this record?'>${pick('album', 'Album or EP')}${pick('single', 'Single')}</div>
      ${a && was !== kind ? `<p class='sub hot' data-albunsaved>Not saved yet. Save it to move it to the ${Sec} wall.</p>` : ''}
      <div class='field'><span>Cover</span><div class='flyr'><label class='flyb sq${src ? ' has' : ''}' for='albFile'${src ? ` style='background-image:url("${src.replace(/"/g, '')}")'` : ''}><span>${ic('plus')}</span></label><div><label class='btn' for='albFile'>${src ? 'Change it' : 'Choose a picture'}</label><input type='file' id='albFile' name='art' accept='image/*' class='vh'></div></div></div>
      <label class='field'><span>${one ? 'Song' : 'Album'} name</span><input name='atitle' type='text' maxlength='70' value='${esc(albName(a))}'${one ? ' required' : ''}></label>
      ${ALB_LINKS.map(([k, n]) => `<label class='field'><span>${n} link</span><input name='${k}' type='url' inputmode='url' value='${esc(L[k] || '')}' placeholder='https://'></label>`).join('')}
      <div class='acts2' style='margin-top:0'><button class='btn sm primary' type='submit'>Save the ${W}</button>${a ? `<button class='btn sm quiet' type='button' data-albdel>Take it down</button>` : ''}</div></form>
    <p class='lbl' style='margin-top:30px'>Songs that play in the room</p><p class='sub' style='margin-top:4px'>${one ? 'Upload the song. It plays when a fan puts your record on.' : 'Upload the songs. They play in this order when a fan puts your record on.'}</p>
      ${one && nt > 2 ? `<p class='sub hot'>A single usually has one or two songs. Have more? Switch this to Album or EP.</p>` : ''}${albTracksHtml()}
      <label class='check'><input type='checkbox' data-albrights ${albRights ? 'checked' : ''}> <span>I own this music, or I have the rights to share it here.</span></label>
      <div class='acts2'><label class='btn sm' for='albSongs'>${ic('plus')}Add songs</label><input type='file' id='albSongs' data-albsongs accept='audio/*,.mp3,.m4a,.wav,.aac,.flac' multiple class='vh'></div><p class='fine' style='margin-top:10px'>MP3, M4A or WAV, up to 16 songs</p>`;
}
let albRights = false, albUp = {}, albPoll = null;
function albTracksHtml() {
  const list = (albData && albData.album && albData.album.tracks) || [];
  if (!list.length) return '';
  const mmss = d => d ? `${Math.floor(d / 60)}:${String(d % 60).padStart(2, '0')}` : '';
  return `<div class='lns' style='margin-top:14px'>${list.map((t, i) => {
    const st = albUp[t.id] != null ? `Uploading, ${albUp[t.id]}%` : t.err ? 'The upload failed. Take it off and try again.' : t.ok ? `Ready${t.dur ? ', ' + mmss(t.dur) : ''}` : 'Getting it ready…';
    return `<div class='ln'><div class='g'><b>${esc(t.t)}</b><small${t.err ? " class='hot'" : ''}>${st}</small></div><button class='btn ic1' type='button' data-albmv='${t.id}' data-dir='-1' ${i ? '' : 'disabled'} aria-label='Move ${esc(t.t)} up'>${ic('up')}</button><button class='btn ic1' type='button' data-albmv='${t.id}' data-dir='1' ${i < list.length - 1 ? '' : 'disabled'} aria-label='Move ${esc(t.t)} down'>${ic('down')}</button><button class='btn ic1' type='button' data-albrm='${t.id}' aria-label='Take off ${esc(t.t)}'>${ic('close')}</button></div>` }).join('')}</div>`;
}
function albRedraw() { if (!albCard) return; const keep = albForm(); albCard.innerHTML = albHtml(); albFill(keep) }
function albPollOn() {
  const list = (albData && albData.album && albData.album.tracks) || [], busyNow = list.some(t => !t.ok && !t.err) || Object.keys(albUp).length;
  if (busyNow && !albPoll) albPoll = setInterval(async () => {
    if (!albId || Object.keys(albUp).length) return;
    try { const id = albId, r = await H({ a: 'album', id, do: 'get' }); if (albId === id) { albData = r; albRedraw() } } catch { }
    const l2 = (albData && albData.album && albData.album.tracks) || []; if (!l2.some(t => !t.ok && !t.err)) { clearInterval(albPoll); albPoll = null }
  }, 6000);
}
function albPut(url, file, tid) {
  return new Promise((ok, no) => {
    const x = new XMLHttpRequest(); x.open('PUT', url);
    x.upload.onprogress = e => { if (e.lengthComputable) { albUp[tid] = Math.round(e.loaded / e.total * 100); const li = albCard && albCard.querySelector(`[data-albrm='${tid}']`); if (li) albRedraw() } };
    x.onload = () => x.status < 300 ? ok() : no(new Error('The upload stopped. Try again.'));
    x.onerror = () => no(new Error('The upload stopped. Check your connection and try again.'));
    x.send(file);
  });
}
async function albSongs(files) {
  if (!albRights) { toast('Say you have the rights to this music first.', true); return }
  const id = albId;
  for (const f of files) {
    if (f.size > 500 * 1024 * 1024) { toast(`${f.name} is too big (500 MB max).`, true); continue }
    try {
      const r = await H({ a: 'album', id, do: 'track', name: f.name.replace(/\.[a-z0-9]+$/i, '').replace(/[_]+/g, ' ').trim(), rights: true });
      if (albId !== id) return;
      albData = { ...(albData || {}), album: r.album }; albUp[r.track.id] = 0; albRedraw();
      await albPut(r.url, f, r.track.id); delete albUp[r.track.id]; albRedraw();
    } catch (x) { toast(x.message, true); for (const k of Object.keys(albUp)) delete albUp[k]; albRedraw() }
  }
  toast('Uploaded. They’re ready to play in a minute or two.'); albPollOn();
}
function albPlace() {
  const m = /^#show[/]([A-Za-z0-9_-]+)$/.exec(location.hash), cr = document.getElementById('cr');
  if (!m || !cr || albId !== m[1] || !albData) { if (albCard && albCard.isConnected && (!m || albId !== m[1])) albCard.remove(); return }
  if (!albCard) {
    albCard = document.createElement('section'); albCard.className = 'card'; albCard.id = 'albcard';
    albCard.addEventListener('change', async e => {
      if (e.target.matches('[data-albrights]')) { albRights = e.target.checked; return }
      if (e.target.matches('[data-albsongs]')) { const fs = [...(e.target.files || [])]; e.target.value = ''; if (fs.length) albSongs(fs); return }
      if (e.target.name !== 'art' || !e.target.files || !e.target.files[0]) return;
      try { albArt = await albShrink(e.target.files[0]); const keep = albForm(); albCard.innerHTML = albHtml(); albFill(keep) } catch (x) { toast(x.message, true) }
    });
    albCard.addEventListener('click', async e => {
      const kd = e.target.closest('[data-albkind]');
      if (kd) { if (albNow() !== kd.dataset.albkind) { albKind = kd.dataset.albkind; albRedraw() } return }
      const mv = e.target.closest('[data-albmv]'), rm = e.target.closest('[data-albrm]');
      if ((mv || rm) && !albBusy) { albBusy = true;
        try { albData = await H(rm ? { a: 'album', id: albId, do: 'deltrack', tid: rm.dataset.albrm } : { a: 'album', id: albId, do: 'move', tid: mv.dataset.albmv, dir: +mv.dataset.dir }); albRedraw() } catch (x) { toast(x.message, true) } finally { albBusy = false }
        return }
      if (!e.target.closest('[data-albdel]') || albBusy) return; albBusy = true;
      try { albData = await H({ a: 'album', id: albId, do: 'off' }); albArt = ''; albKind = null; albCard.innerHTML = albHtml(); toast('Removed from the Vinyl Room') } catch (x) { toast(x.message, true) } finally { albBusy = false }
    });
    albCard.addEventListener('submit', async e => {
      e.preventDefault(); if (albBusy) return; albBusy = true; const f = e.target, b = f.querySelector('button[type=submit]'); busy(b, true);
      try {
        const links = {}; for (const [k] of ALB_LINKS) links[k] = f[k].value.trim();
        const kind = albNow(), name = f.atitle.value.trim().replace(ALB_SFX, '').trim(), What = kind === 'single' ? 'Single' : 'Album';
        albData = await H({ a: 'album', id: albId, do: 'save', title: kind === 'single' && name ? name + ' - Single' : name, kind, links, art: albArt || undefined });
        albArt = ''; albKind = null; albCard.innerHTML = albHtml();
        toast(albData.status === 'ended' ? `${What} is up in the Vinyl Room` : `${What} saved. It goes up when the show ends.`);
      } catch (x) { toast(x.message, true); busy(b, false) } finally { albBusy = false }
    });
  }
  if (!albCard.innerHTML) albCard.innerHTML = albHtml();
  const after = document.getElementById('sesscard') || cr;
  if (!albCard.isConnected) after.after(albCard);   // placed once: insisting on a spot fought reports.js for the slot under #cr when the session card hadn't loaded (a frozen page)
}
function albForm() { const f = albCard && albCard.querySelector('form'); if (!f) return null; const o = { title: f.atitle.value }; for (const [k] of ALB_LINKS) o[k] = f[k].value; return o }
function albFill(o) { const f = albCard.querySelector('form'); if (!o || !f) return; f.atitle.value = o.title; for (const [k] of ALB_LINKS) f[k].value = o[k] }
async function albSync() {
  const m = /^#show[/]([A-Za-z0-9_-]+)$/.exec(location.hash);
  if (!m) { albId = null; albData = null; albArt = ''; albKind = null; if (albCard) { albCard.remove(); albCard = null } return }
  if (albId !== m[1]) {
    albId = m[1]; albData = null; albArt = ''; albKind = null; if (albCard) { albCard.remove(); albCard = null }
    try { const r = await H({ a: 'album', id: m[1], do: 'get' }); if (albId === m[1]) { albData = r; albPollOn() } } catch { }
  }
  albPlace();
}
if (app) new MutationObserver(() => albPlace()).observe(app, { childList: true, subtree: true });
window.addEventListener('hashchange', () => albSync());
albSync();

/* =====================================================================================================================
   Control room helpers. Each part is wrapped on its own, so a problem in one can't stop the others or the code above.
     1. Late-night start times (9:30 to 11:30 PM) under the good nights on the show form, for club shows.
     2. If the browser blocks its own "Are you sure?" pop-ups, the same question is asked in the page instead, so a button that asks first
        can't silently do nothing. (Our own questions are asked in the page anyway: sheets.js.)
     3. Every form says what's wrong: the box gets a red outline and a plain note under it, and a list above the button
        links to each one. A setting that is hidden can't block a save.
   ===================================================================================================================== */

/* ---------- 1. late-night start times ---------- */
try {
  (() => {
    const LATE = ['21:30', '22:00', '22:30', '23:00', '23:30'];
    const TZ = 'America/Chicago', p2 = n => String(n).padStart(2, '0');
    const parts = ms => Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(ms)).map(x => [x.type, x.value]));
    const txMs = local => { // Texas wall-clock time -> the real moment (daylight saving included)
      const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(local || ''); if (!m) return NaN;
      const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
      const off = t => { const q = parts(t); return Date.UTC(+q.year, +q.month - 1, +q.day, +q.hour % 24, +q.minute) - Math.floor(t / 60000) * 60000 };
      return wall - off(wall - off(wall));
    };
    const label = hm => { const [h, m] = hm.split(':').map(Number); return `${h % 12 || 12}${m ? ':' + p2(m) : ''} ${h < 12 ? 'AM' : 'PM'}` };
    let streams = null, forForm = null;
    const load = () => streams || (streams = fetch('/api/schedule?a=slots', { cache: 'no-store' }).then(r => r.json()).then(d => (d && d.streams) || []).catch(() => []));
    async function paint() {
      const times = document.getElementById('slotTimes'), f = document.getElementById('ef'), day = document.querySelector('#slotDays button.on');
      if (!times || !f || !f.startsLocal || !day) return;
      if (f !== forForm) { forForm = f; streams = null }           // a fresh form: look up which times are taken again
      // schedule.js calls anything after 9 PM "outside prime time", which reads like an error. Late night is fine.
      const hint = document.getElementById('tzHint'), hm = (f.startsLocal.value || '').slice(11, 16);
      if (hint && hm && (hm > '21:00' || hm < '02:01') && /Outside prime time/.test(hint.textContent)) hint.textContent = hint.textContent.replace(/Outside prime time \([^)]*\)/, 'Late night');
      const list = await load(), d = day.dataset.day, now = Date.now();
      if (!times.isConnected) return;
      const key = d + '|' + f.startsLocal.value + '|' + list.length;
      let row = document.getElementById('lateSlots');
      if (row && row.previousElementSibling === times && row.dataset.k === key) return;
      if (!row) { row = document.createElement('div'); row.id = 'lateSlots'; row.className = 'chips'; row.style.cssText = 'margin:10px 0 0;padding-top:10px;border-top:1px solid var(--line)'; row.addEventListener('click', pick) }
      row.dataset.k = key;
      const btns = LATE.map(hm2 => {
        const local = `${d}T${hm2}`, t = txMs(local);
        if (!(t > now + 10 * 60000)) return '';
        const taken = list.some(x => { const o = Date.parse(x); return o >= t - 15 * 60000 && o < t + 15 * 60000 });
        return `<button type="button" data-late="${local}" class="${f.startsLocal.value === local ? 'on' : ''}" ${taken ? 'disabled style="opacity:.4;text-decoration:line-through"' : ''}>${label(hm2)}${taken ? ' taken' : ''}</button>`;
      }).join('');
      row.innerHTML = btns ? `<small class="muted" style="flex-basis:100%;margin-bottom:2px">Late night, for club shows</small>${btns}` : '';
      if (row.previousElementSibling !== times) times.after(row);
    }
    function pick(e) {
      const b = e.target.closest('[data-late]'), f = document.getElementById('ef'); if (!b || b.disabled || !f) return;
      f.startsLocal.value = b.dataset.late;
      f.startsLocal.dispatchEvent(new Event('input', { bubbles: true }));   // schedule.js suggests the soundcheck, calendar.js moves the lineup
      paint();
    }
    let q = 0;
    new MutationObserver(() => { if (q) return; q = requestAnimationFrame(() => { q = 0; paint().catch(() => { }) }) }).observe(document.getElementById('app') || document.body, { childList: true, subtree: true, characterData: true });
  })();
} catch (e) { console.error('[late slots]', e) }

/* ---------- 2. "Are you sure?" still gets asked when the browser blocks its own pop-ups ---------- */
try {
  (() => {
    if (window.__mtlConfirm) return; window.__mtlConfirm = 1;
    const native = window.confirm;
    let last = null, pass = null;
    const sig = el => ({ el, id: el.id, tag: el.tagName, data: JSON.stringify({ ...el.dataset }), text: (el.textContent || '').trim().slice(0, 80) });
    const again = s => s.el.isConnected ? s.el : (s.id && document.getElementById(s.id)) || [...document.querySelectorAll(s.tag)].find(x => JSON.stringify({ ...x.dataset }) === s.data && (x.textContent || '').trim().slice(0, 80) === s.text) || null;
    document.addEventListener('click', e => { if (!e.isTrusted) return; const b = e.target.closest && e.target.closest('button, a, input, summary, [role=button]'); if (b) last = { s: sig(b), t: performance.now() } }, true);
    async function askHere(msg, src) {
      let modal = null; try { ({ modal } = await import('./common.js')) } catch { }
      if (!modal) return;
      modal(`<h2 style="margin-right:30px;white-space:pre-line;font-size:22px;line-height:1.2">${esc(msg)}</h2>
        <div style="display:grid;gap:8px;margin-top:16px"><button class="btn primary block" type="button" id="cfYes">Yes</button><button class="btn ghost block" type="button" data-close>Cancel</button></div>`, {
        onOpen: (sh, close) => sh.querySelector('#cfYes').addEventListener('click', () => {
          close();
          const el = src && again(src);
          pass = { msg, until: performance.now() + (el ? 5000 : 30000) };
          if (el) el.click(); else toast('Tap the button once more to finish.');
        })
      });
    }
    window.confirm = function (msg) {
      msg = String(msg == null ? '' : msg);
      if (pass && pass.msg === msg && performance.now() < pass.until) { pass = null; return true }   // already answered Yes in the page
      const t0 = performance.now(); let r = false;
      try { r = native.call(window, msg) } catch { r = false }
      if (r || performance.now() - t0 > 300) return r;              // a person answered it
      // "No" came back instantly: the browser never showed its pop-up. Ask in the page instead.
      askHere(msg, last && performance.now() - last.t < 5000 ? last.s : null);
      return false;
    };
  })();
} catch (e) { console.error('[confirm]', e) }

/* ---------- 3. every form says what's wrong, and where ---------- */
try {
  (() => {
    if (window.__mtlFormHelp) return; window.__mtlFormHelp = 1;
    const e2 = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const css = document.createElement('style');
    css.textContent = `.fx-bad{outline:2px solid #ff5d6c!important;outline-offset:1px}
.fx-msg{display:block;margin:6px 0 0;color:#ff9aa3;font:700 13px/1.35 'Manifest Sans',system-ui,sans-serif;text-transform:none;letter-spacing:0;text-align:left}
.fx-sum{margin:0 0 10px;padding:10px 12px;border:1px solid rgba(255,93,108,.55);border-radius: var(--r);background:rgba(255,93,108,.12);color:#ffe1e4;font:600 14px/1.45 'Manifest Sans',system-ui,sans-serif;text-align:left}
.fx-sum b{color:#fff}.fx-sum ul{margin:6px 0 0;padding-left:18px}.fx-sum li{margin:2px 0}
.fx-sum button{appearance:none;-webkit-appearance:none;background:none;border:0;padding:0;margin:0;font:inherit;font-weight: 600;color:#fff;text-decoration:underline;cursor:pointer;min-height:0}`;
    document.head.appendChild(css);

    const shown = el => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
    const tidy = t => (t || '').replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
    function nameOf(el) {
      const lab = (el.labels && el.labels[0]) || el.closest('label'), fld = el.closest('.field');
      const sp = (lab && lab.querySelector('span')) || (fld && fld.querySelector('span'));
      const t = tidy(sp ? sp.textContent : lab ? lab.textContent : '');
      return (t || el.getAttribute('aria-label') || tidy(el.placeholder) || el.name || 'One of the boxes').slice(0, 60);
    }
    function say(el) {
      const v = el.validity, ty = (el.type || '').toLowerCase(), num = ty === 'number' || ty === 'range', timey = /^(date|time|datetime-local|month|week)$/.test(ty);
      if (v.valueMissing) return ty === 'checkbox' ? 'Tick this to continue.' : ty === 'radio' ? 'Pick one of these.' : el.tagName === 'SELECT' ? 'Pick one from the list.' : ty === 'file' ? 'Choose a file.' : timey ? 'Pick a date and time.' : 'This is required. Fill it in.';
      if (v.typeMismatch) return ty === 'email' ? 'That email doesn’t look right. It needs an @ and an ending like .com.' : ty === 'url' ? 'A link has to start with https://' : 'That doesn’t look right.';
      if (v.badInput) return num ? 'Numbers only here.' : timey ? 'Pick a full date and time.' : 'That doesn’t look right.';
      if (v.rangeUnderflow) return timey ? `Has to be ${String(el.min).replace('T', ' ')} or later.` : `Has to be ${el.min} or more.`;
      if (v.rangeOverflow) return timey ? `Has to be ${String(el.max).replace('T', ' ')} or earlier.` : `Has to be ${el.max} or less.`;
      if (v.stepMismatch) { const s = +el.step; return ty === 'time' && s === 300 ? 'Use a time on a 5-minute mark, like 10:00 or 10:05.' : num && s === 1 ? 'Use a whole number.' : num && s === 0.01 ? 'Use dollars and cents, like 12.50.' : timey ? 'Use a time on the minute.' : el.validationMessage || 'That value isn’t allowed here.' }
      if (v.tooLong) return `Too long. Keep it to ${el.maxLength} characters.`;
      if (v.tooShort) return `Too short. It needs at least ${el.minLength} characters.`;
      if (v.patternMismatch) return el.title || 'That isn’t in the format this box needs.';
      return el.validationMessage || 'Check this one.';
    }
    const rowLike = host => !!host && /flex/.test(getComputedStyle(host).display) && !/^column/.test(getComputedStyle(host).flexDirection) && host.querySelectorAll(':scope > input, :scope > select, :scope > textarea, :scope > button, :scope > a').length > 1;
    function mark(el, msg) {
      el.classList.add('fx-bad'); el.setAttribute('aria-invalid', 'true');
      let m = el.__fx;
      if (!m || !m.isConnected) {
        m = el.__fx = document.createElement('small'); m.className = 'fx-msg'; m.setAttribute('role', 'alert');
        const ty = (el.type || '').toLowerCase(), lab = el.closest('label');
        if ((ty === 'checkbox' || ty === 'radio') && lab) lab.after(m);
        else if (rowLike(el.parentElement)) el.parentElement.after(m);
        else el.after(m);
      }
      m.textContent = msg;
    }
    function unmark(el) { el.classList.remove('fx-bad'); el.removeAttribute('aria-invalid'); if (el.__fx) { el.__fx.remove(); el.__fx = null } }
    const submitOf = form => (form.__fxBtn && form.__fxBtn.isConnected && form.__fxBtn.form === form ? form.__fxBtn : null) || form.querySelector('button:not([type=button]):not([type=reset]), input[type=submit]');
    function summary(form, vis, hid) {
      let s = form.__fxSum;
      if (!s || !s.isConnected) {
        s = form.__fxSum = document.createElement('div'); s.className = 'fx-sum'; s.setAttribute('role', 'alert');
        s.addEventListener('click', e => { const b = e.target.closest('[data-fx]'); if (!b) return; e.preventDefault(); const el = (form.__fxEls || [])[+b.dataset.fx]; if (el && el.isConnected) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); try { el.focus({ preventScroll: true }) } catch { } } });
        const btn = submitOf(form), host = btn && btn.parentElement;
        if (!btn || !form.contains(btn)) form.append(s); else if (rowLike(host)) host.before(s); else btn.before(s);
      }
      form.__fxEls = vis;
      const n = vis.length + hid.length;
      s.innerHTML = `<b>${n === 1 ? 'One thing to fix' : n + ' things to fix'} before this can go through:</b><ul>${vis.map((el, i) => `<li><button type="button" data-fx="${i}">${e2(nameOf(el))}</button>: ${e2(say(el))}</li>`).join('')}${hid.map(el => `<li>${e2(nameOf(el))} (a setting that's hidden right now): ${e2(say(el))}</li>`).join('')}</ul>`;
    }
    function render(form, els) {
      // soundcloud.com/me is a fine answer: the https:// goes on by itself
      for (const el of els) if (el.type === 'url' && el.validity.typeMismatch && /^[\w-]+(\.[\w-]+)+([/?#]\S*)?$/.test(el.value.trim())) el.value = 'https://' + el.value.trim();
      // a time that carries seconds can't be typed away on a phone: drop the seconds
      for (const el of els) if (el.type === 'datetime-local' && el.validity.stepMismatch && /T\d\d:\d\d:\d\d/.test(el.value)) el.value = el.value.slice(0, 16);
      // a setting that's hidden can't be fixed by hand, so it can't be allowed to block: put it back to something valid
      for (const el of els) {
        if (el.validity.valid || shown(el) || /^(checkbox|radio|file)$/.test(el.type) || el.tagName === 'SELECT') continue;
        const was = el.value; el.value = el.defaultValue; if (!el.validity.valid) el.value = ''; if (!el.validity.valid) el.value = was;
      }
      const left = els.filter(el => el.isConnected && !el.validity.valid);
      if (!left.length) {   // nothing left to fix: the tap that got us here still counts
        if (form.__fxSum) form.__fxSum.remove();
        if (form.__fxRetry) return; form.__fxRetry = 1; setTimeout(() => { form.__fxRetry = 0 }, 1500);
        const btn = submitOf(form);
        try { if (form.requestSubmit) form.requestSubmit(btn || undefined); else if (btn) btn.click() } catch { try { form.requestSubmit() } catch { } }
        return;
      }
      const vis = left.filter(shown), hid = left.filter(el => !shown(el));
      for (const el of vis) mark(el, say(el));
      summary(form, vis, hid);
      const first = vis[0] || form.__fxSum;
      if (first) { first.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (vis[0] && matchMedia('(pointer:fine)').matches) try { vis[0].focus({ preventScroll: true }) } catch { } }
    }
    let batch = null, raw = false;
    function flush() {
      const b = batch; batch = null; if (!b) return;
      try { render(b.form, b.els) }
      catch (err) { console.error('[form help]', err); try { raw = true; b.form.reportValidity() } catch { } finally { raw = false } }   // fall back to the browser's own bubble
    }
    document.addEventListener('invalid', e => {
      const el = e.target; if (raw || !el || !el.form || !el.validity) return;
      e.preventDefault();                       // our notes stay on screen; the browser's bubble disappears in a second on phones
      if (!batch) { batch = { form: el.form, els: [] }; setTimeout(flush, 0) }
      if (batch.form === el.form && !batch.els.includes(el)) batch.els.push(el);
    }, true);
    document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button, input[type=submit]'); if (b && b.form && b.type !== 'button' && b.type !== 'reset') b.form.__fxBtn = b }, true);
    const clean = e => {
      const f = e.target && e.target.form; if (!f) return;
      for (const el of f.querySelectorAll('.fx-bad')) if (el.validity.valid) unmark(el);
      if (f.__fxSum && f.__fxSum.isConnected && !f.querySelector('.fx-bad')) f.__fxSum.remove();
    };
    document.addEventListener('input', clean, true); document.addEventListener('change', clean, true);
    document.addEventListener('submit', e => { const f = e.target; if (f && f.__fxSum) f.__fxSum.remove() }, true);
  })();
} catch (e) { console.error('[form help]', e) }
