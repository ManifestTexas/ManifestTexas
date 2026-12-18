// Show extras in the control room (and the DJ Studio for a DJ's own streams): tip goal, setlist / now playing,
// go-live alert, sponsors and merch drops on each show's page, and Manifest Pass on the Email & fans tab.
import { $, api, esc, money, toast, store, busy, copy, when } from './common.js';

const DJ = location.pathname.startsWith('/studio');
const app = $('#app');
const H = body => api('/api/host', body, { headers: { authorization: 'Bearer ' + store.get(DJ ? 'mtl:dj' : 'mtl:admin') } });
const showIdNow = () => { const m = /^#show[/]([A-Za-z0-9_-]+)$/.exec(location.hash); return m ? m[1] : null };
const ct = ms => new Date(ms).toLocaleTimeString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' });
const STATE = { live: `<span class='pill ok'>On sale</span>`, soon: `<span class='pill'>Not open yet</span>`, ended: `<span class='pill'>Drop over</span>`, soldout: `<span class='pill warn'>Sold out</span>` };

const css = document.createElement('style');
css.textContent = `
#xhost, #passcard { margin-top: 14px; }
#xhost details, #passcard details, #safecard details { border-top: 1px solid var(--line); padding: 10px 0; }
#xhost details:first-of-type { border-top: 0; }
#xhost summary, #passcard summary, #safecard summary { cursor: pointer; font-weight: 800; font-size: 15px; min-height: 32px; display: flex; align-items: center; }
#xhost .xr { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; align-items: end; margin-top: 8px; }
#xhost .xr .field, #passcard .xr .field, #safecard .xr .field { margin: 0; }
#xhost .li, #safecard .li { display: flex; justify-content: space-between; gap: 10px; align-items: center; padding: 8px 0; border-bottom: 1px solid var(--line); font-size: 14px; }
#xhost .li small, #safecard .li small { color: var(--steel); display: block; }
#xhost .li .grow, #safecard .li .grow { min-width: 0; overflow-wrap: anywhere; }
#xhost .bar { height: 10px; border-radius: 99px; background: var(--panel2); overflow: hidden; margin: 8px 0 4px; }
#xhost .bar i { display: block; height: 100%; background: #f0c766; }
#xhost .grid2, #passcard .grid2 { gap: 10px; }
#passcard .nums { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin: 10px 0; }
#passcard .nums div { padding: 10px 12px; border-radius: 12px; background: var(--panel2); border: 1px solid var(--line); }
#passcard .nums b { display: block; font: 900 22px/1 var(--display); }
#passcard .nums span { font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: var(--steel); }
`;
document.head.appendChild(css);

/* ---------- each show's page ---------- */
let card = null, cur = null, x = null, reps = [], open = new Set(['goal', 'np', 'rep']);
const ago = ms => { const m = Math.round((Date.now() - ms) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago' };
const ST = { hidden: `<span class='pill warn'>Hidden until you decide</span>` };
// Chat reports for one show, newest first: Remove, Mute on this show, Ban from every chat (control room only), or Keep.
const repHtml = list => list.length ? list.map(r => `<div class='li'><div class='grow'><b>${esc(r.name || 'Someone')}</b>: ${esc(r.text)} ${ST[r.st] || ''}<small>${esc(r.why)} · ${r.count} report${r.count === 1 ? '' : 's'} · ${r.kind === 'squad' ? 'squad chat · ' : ''}${esc(ago(r.at))}</small>
    <div class='row' style='gap:6px;margin-top:6px;flex-wrap:wrap'><button class='btn sm primary' data-rep='${esc(r.id)}' data-do='remove'>Remove</button>${r.canMute ? `<button class='btn sm' data-rep='${esc(r.id)}' data-do='mute'>Remove + mute</button>` : ''}${!DJ && r.canBan ? `<button class='btn sm' data-rep='${esc(r.id)}' data-do='ban'>Ban from all chats</button>` : ''}<button class='btn sm ghost' data-rep='${esc(r.id)}' data-do='keep'>It's fine</button></div></div></div>`).join('')
  : `<p class='small steel' style='margin:4px 0'>No reports. Fans tap any message to report it or block someone.</p>`;
async function repAct(b) {
  const d = b.dataset.do;
  if (d === 'ban' && !confirm('Ban this person from every chat on Manifest Texas Live?')) return;
  busy(b, true);
  try { await H({ a: 'report', rid: b.dataset.rep, do: d }); toast({ remove: 'Message removed', mute: 'Removed, and muted on this show', ban: 'Removed, and banned from every chat', keep: 'Kept' }[d] || 'Done'); return true }
  catch (e) { toast(e.message, true); busy(b, false) }
}
function render() {
  if (!card) return;
  if (!x) { card.innerHTML = `<h2>Show extras</h2><div class='empty'>Loading…</div>`; return }
  const g = x.goal, pct = g ? Math.min(100, Math.round(x.tips / g.amount * 100)) : 0, live = x.status === 'live';
  const sec = (k, title, body) => `<details data-k='${k}' ${open.has(k) ? 'open' : ''}><summary>${title}</summary>${body}</details>`;
  let html = `<h2 style='margin:0 0 4px'>Show extras</h2><p class='small steel' style='margin:0 0 6px'>Everything here shows up on the watch page${DJ ? '' : ' and the venue screen'} right away.</p>`;
  html += sec('goal', '🎯 Tip goal & top fans', `
    ${g ? `<div class='bar'><i style='width:${pct}%'></i></div><div class='small steel'>${esc(money(x.tips))} of ${esc(money(g.amount))} · ${x.tipCount} tip${x.tipCount === 1 ? '' : 's'}</div>` : `<p class='small steel' style='margin:4px 0'>Tips so far: ${esc(money(x.tips))}. Set a goal and fans see a bar fill up.</p>`}
    <form class='xr' data-f='goal'><div class='grid2'><label class='field'><span>Goal ($)</span><input name='amount' type='number' min='0' step='1' inputmode='numeric' value='${g ? g.amount / 100 : ''}' placeholder='500'></label><label class='field'><span>What it's for</span><input name='label' maxlength='60' value='${esc(g ? g.label : '')}' placeholder='Encore goal'></label></div><button class='btn primary'>Save</button></form>
    ${x.top.length ? `<div style='margin-top:8px'>${x.top.map((f, i) => `<div class='li'><span>${['👑', '🥈', '🥉'][i] || '🔥'} ${esc(f.name)}</span><b>${esc(money(f.amount))}</b></div>`).join('')}</div>` : ''}`);
  html += sec('rep', `🚩 Chat reports${reps.length ? ` · ${reps.length}` : ''}`, `${repHtml(reps)}<p class='fine' style='margin:6px 0 0'>Apple and Google expect reports handled within 24 hours.</p>`);
  html += sec('np', '🎵 Now playing & setlist', `
    <form class='xr' data-f='track'><label class='field'><span>Track playing now</span><input name='text' maxlength='90' placeholder='Artist - Song' autocomplete='off'></label><button class='btn primary'>Add</button></form>
    <p class='fine' style='margin:6px 0 0'>Fans see it live. After the show, each track and each set from the lineup becomes a chapter in the replay.</p>
    ${x.setlist.map(t => `<div class='li'><div class='grow'>${esc(t.t)}<small>${esc(ct(t.at))}</small></div><button class='btn sm ghost' data-untrack='${esc(t.id)}' aria-label='Remove'>✕</button></div>`).join('')}`);
  if (!DJ) {
    html += sec('alert', '🔔 Go-live alerts', `<p class='small steel' style='margin:4px 0 8px'>${x.subs} phone${x.subs === 1 ? '' : 's'} signed up. The alert goes out by itself within a minute of going live, and people who tapped Remind me get a heads-up 15 minutes before.</p>${live ? `<button class='btn' data-alert>Send the go-live alert now</button>` : ''}`);
    html += sec('sp', '🤝 Sponsors', `
      ${x.sponsors.length ? `<form data-f='showsp'>${x.sponsors.filter(s => !s.off).map(s => `<label class='check'><input type='checkbox' name='sp' value='${esc(s.id)}' ${s.on ? 'checked' : ''}><span>${esc(s.name)}${s.tag ? ` <small class='steel'>${esc(s.tag)}</small>` : ''}</span></label>`).join('')}<button class='btn sm primary' style='margin-top:8px'>Show these on this stream</button></form>
      <div style='margin-top:8px'>${x.sponsors.map(s => `<div class='li'><div class='grow'>${esc(s.name)}${s.off ? ' <small>(paused)</small>' : ''}</div><button class='btn sm' data-sprep='${esc(s.id)}'>Report link</button><button class='btn sm ghost' data-spoff='${esc(s.id)}' data-to='${s.off ? '0' : '1'}'>${s.off ? 'Unpause' : 'Pause'}</button></div>`).join('')}</div>` : `<p class='small steel'>No sponsors yet.</p>`}
      <details><summary class='small'>+ Add a sponsor</summary><form data-f='sp'><label class='field'><span>Name</span><input name='name' maxlength='60' required></label><div class='grid2'><label class='field'><span>Their link</span><input name='url' type='url' placeholder='https://'></label><label class='field'><span>Logo link</span><input name='logo' type='url' placeholder='https://…png'></label></div><label class='field'><span>Tagline</span><input name='tag' maxlength='80' placeholder='Protect your ears'></label><button class='btn primary'>Add sponsor</button></form></details>
      <p class='fine'>Each sponsor gets a private report link with views, people reached and taps.</p>`);
    html += sec('merch', `🛍️ Merch drop${x.orders.length ? ` · ${x.orders.length} order${x.orders.length === 1 ? '' : 's'}` : ''}`, `
      ${x.merch.map(i => `<div class='li'><div class='grow'><b>${esc(i.name)}</b> ${STATE[i.state] || ''}<small>${esc(money(i.price))} · ${i.sold} sold${i.stock ? ' of ' + i.stock : ''}${i.dropLocal ? ' · opens ' + esc(when(i.dropAt)) : ' · opens when you go live'}${i.mins ? ' · ' + i.mins + ' min' : ''}${i.off ? ' · hidden' : ''}</small></div><button class='btn sm ghost' data-moff='${esc(i.id)}' data-to='${i.off ? '0' : '1'}'>${i.off ? 'Show' : 'Hide'}</button></div>`).join('') || `<p class='small steel'>No items yet.</p>`}
      <details><summary class='small'>+ Add an item</summary><form data-f='merch'>
        <label class='field'><span>Item</span><input name='name' maxlength='60' required placeholder='Tour tee'></label>
        <div class='grid2'><label class='field'><span>Price ($)</span><input name='price' type='number' min='1' step='0.01' inputmode='decimal' required></label><label class='field'><span>How many (0 = no limit)</span><input name='stock' type='number' min='0' step='1' inputmode='numeric' value='0'></label></div>
        <label class='field'><span>Photo link</span><input name='img' type='url' placeholder='https://…jpg'></label>
        <label class='field'><span>Sizes (comma separated)</span><input name='sizes' maxlength='80' placeholder='S, M, L, XL'></label>
        <div class='grid2'><label class='field'><span>Drop opens (CT, blank = when you go live)</span><input name='dropAt' type='datetime-local'></label><label class='field'><span>Open for (minutes, 0 = until it ends)</span><input name='mins' type='number' min='0' step='1' value='0'></label></div>
        <label class='field'><span>Note</span><input name='note' maxlength='120' placeholder='Ships in 2 weeks'></label>
        <button class='btn primary'>Add item</button></form></details>
      ${x.orders.length ? `<h3 style='margin:12px 0 4px;font-size:15px'>Orders · ${esc(money(x.revenue))}</h3>${x.orders.map((o, i) => `<div class='li'><div class='grow'><b>${esc(o.name || o.email)}</b> · ${o.qty} × ${esc(o.itemName)}${o.size ? ' (' + esc(o.size) + ')' : ''}<small>${esc([o.email, o.phone].filter(Boolean).join(' · '))}${o.ship ? '<br>' + esc([o.ship.line1, o.ship.line2, o.ship.city, o.ship.state, o.ship.postal_code].filter(Boolean).join(', ')) : ''}</small></div><button class='btn sm ${o.status === 'shipped' ? '' : 'primary'}' data-ship='${i}'>${o.status === 'shipped' ? 'Shipped ✓' : 'Mark shipped'}</button></div>`).join('')}` : ''}`);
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
  else if (k === 'sp') act(b, { a: 'sponsor', do: 'save', ...v }, 'Sponsor added. Tick it above to show it on this stream.');
  else if (k === 'merch') act(b, { a: 'merch', do: 'save', ...v }, 'Item added');
}
function onClick(e) {
  const b = e.target.closest('button'); if (!b || !card.contains(b)) return;
  if (b.dataset.rep) { repAct(b).then(ok => { if (ok) load().catch(() => {}) }); return }
  if (b.dataset.untrack) act(b, { a: 'untrack', track: b.dataset.untrack });
  else if (b.hasAttribute('data-alert')) { if (confirm('Send the go-live alert to everyone signed up now?')) act(b, { a: 'alert' }, r => `Sent to ${r.sent} phone${r.sent === 1 ? '' : 's'}`) }
  else if (b.dataset.sprep) act(b, { a: 'sponsor', do: 'link', sid: b.dataset.sprep }, r => { copy(r.link, `${r.name}'s report link copied: ${r.report.views} views, ${r.report.taps} taps so far.`); return '' });
  else if (b.dataset.spoff) act(b, { a: 'sponsor', do: 'off', sid: b.dataset.spoff, off: b.dataset.to === '1' }, 'Saved');
  else if (b.dataset.moff) act(b, { a: 'merch', do: 'off', item: b.dataset.moff, off: b.dataset.to === '1' }, 'Saved');
  else if (b.dataset.ship) act(b, { a: 'merch', do: 'ship', order: orderKey(+b.dataset.ship) });
}
// Orders come back newest first; the server keys them by checkout id.
const orderKey = i => x.orders[i] && x.orders[i].cs;

/* ---------- Manifest Pass, on the Email & fans tab ---------- */
let pc = null, pd = null;
function renderPass() {
  if (!pc) return;
  if (!pd) { pc.innerHTML = `<h2>Manifest Pass</h2><div class='empty'>Loading…</div>`; return }
  const c = pd.conf;
  pc.innerHTML = `<h2 style='margin:0'>Manifest Pass</h2><p class='small steel' style='margin:6px 0 0'>A monthly membership: every Manifest Texas stream (not artists' own streams), and each show kept for good. Fans join at <b>${esc(location.origin)}/pass</b>.</p>
    <div class='nums'><div><b>${pd.members}</b><span>Members</span></div><div><b>${esc(money(pd.mrr))}</b><span>Per month</span></div></div>
    <form data-pf class='xr' style='grid-template-columns:1fr'><label class='check'><input type='checkbox' name='on' ${c.on ? 'checked' : ''}><span>Open Manifest Pass to fans</span></label>
      <div class='grid2'><label class='field'><span>Price per month ($)</span><input name='price' type='number' min='3' step='0.01' inputmode='decimal' value='${c.price / 100}'></label><label class='field'><span>What members get</span><input name='perks' maxlength='160' value='${esc(c.perks)}'></label></div>
      <button class='btn primary'>Save</button></form>
    <p class='fine'>So members can cancel or change their card themselves, turn on the customer portal once in Stripe: Settings → Billing → Customer portal → Save.</p>
    ${pd.list.length ? `<details><summary>Members</summary>${pd.list.map(m => `<div class='li' style='display:flex;justify-content:space-between;gap:8px;padding:8px 0;border-bottom:1px solid var(--line);font-size:14px'><span style='min-width:0;overflow-wrap:anywhere'>${esc(m.name || m.email)}<small style='display:block;color:var(--steel)'>${esc(m.email)} · since ${esc(when(new Date(m.since).toISOString(), { noTime: true }))}${m.cancel ? ' · cancels at period end' : ''}</small></span><button class='btn sm' data-mlink='${esc(m.email)}'>Copy their link</button></div>`).join('')}</details>` : ''}`;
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

/* ---------- streaming from a phone: SRT and one-tap Moblin / Larix, for the main stream and a DJ's own stream ---------- */
const MOBLIN_APP = 'https://apps.apple.com/us/app/moblin/id6466745933';
const MIXER = `<p class='small steel' style='margin:10px 0 0'><b>Mixer sound into a phone:</b> run the mixer's booth or record out into a small USB audio interface (iRig, Focusrite, Behringer or any class-compliant one) and plug it into the phone with a USB-C or Lightning adapter before you open Moblin. The phone uses it as the microphone. Bluetooth mics sound like a phone call: skip them for music.</p>`;
const phoneCache = {};
let phoneBusy = false;
async function phoneRows() {
  const sk = document.getElementById('sk');
  const box = DJ ? sk && sk.closest('.card') : document.getElementById('streamBox');
  const key = DJ ? 'dj' : showIdNow();
  if (!box || !key || phoneBusy || box.querySelector('#phonerows') || (!DJ && !document.getElementById('revealKey'))) return;
  phoneBusy = true;
  try {
    const r = phoneCache[key] || (phoneCache[key] = await H(DJ ? { a: 'phone' } : { a: 'phone', id: key }));
    if (!r.moblin || box.querySelector('#phonerows')) return;
    const el = document.createElement('div'); el.id = 'phonerows';
    el.innerHTML = `<div style='margin:12px 0 0;padding:12px 14px;border:1px solid rgba(240,199,102,.45);border-radius:12px;background:rgba(240,199,102,.06)'>
        <b>Easiest: stream from your iPhone with Moblin (free)</b>
        <ol class='small' style='margin:8px 0 10px;padding-left:20px'><li>Get Moblin from the App Store and open it once.</li><li>On that iPhone, tap <b>Set up Moblin</b>. It adds this stream at 1080p with music-quality sound.</li><li>In Moblin, tap <b>Go Live</b>. When this page says <b>Receiving video</b>, preview, then go live.</li></ol>
        <div class='row' style='gap:8px;flex-wrap:wrap'><a class='btn sm primary' href='${MOBLIN_APP}' target='_blank' rel='noopener'>Get Moblin</a><a class='btn sm' href='${esc(r.moblin)}'>Set up Moblin</a></div></div>
      ${r.srt ? `<label class='field'><span>SRT (steadier on cell signal: Moblin, Larix, OBS, pro encoders)</span><div class='copybox'><code>srt://global-live.mux.com:6001?••••</code><button type='button' class='btn sm' data-srt>Copy</button></div></label>` : ''}
      <p class='fine' style='margin:6px 0 0'>Android? Install Larix Broadcaster from Google Play, then <a href='${esc(r.larix)}'>set up Larix</a>.</p>${MIXER}`;
    box.appendChild(el);
    const b = el.querySelector('[data-srt]'); if (b) b.addEventListener('click', () => copy(r.srt, 'SRT link copied'));
  } catch { } finally { phoneBusy = false }
}
if (app) new MutationObserver(() => phoneRows()).observe(app, { childList: true, subtree: true });

/* ---------- Safety & privacy, on the Shows page: every open chat report, data deletion requests, banned words ---------- */
let sc = null, sd = null, scBusy = false;
const DST = { waiting: 'Waiting for you', sent: 'Email sent, not confirmed yet', review: 'Needs you', done: 'Done' };
function renderSafety() {
  if (!sc) return;
  if (!sd) { sc.innerHTML = `<h2>Safety & privacy</h2><div class='empty'>Loading…</div>`; return }
  const openDel = sd.deletes.filter(r => r.st !== 'done');
  sc.innerHTML = `<h2 style='margin:0'>Safety & privacy</h2>
    <p class='small steel' style='margin:6px 0 0'>${sd.reports.length} open chat report${sd.reports.length === 1 ? '' : 's'} · ${openDel.length} deletion request${openDel.length === 1 ? '' : 's'} · ${sd.banned} banned from all chats</p>
    ${sd.reports.length ? `<details open><summary>🚩 Chat reports</summary>${sd.reports.map(r => `<div class='li'><div class='grow'><b>${esc(r.title)}</b> · ${esc(r.name || 'Someone')}: ${esc(r.text)}<small>${esc(r.why)} · ${r.count} report${r.count === 1 ? '' : 's'} · ${esc(ago(r.at))}</small></div><a class='btn sm' href='#show/${esc(r.show)}'>Review</a></div>`).join('')}</details>` : ''}
    <details ${openDel.length ? 'open' : ''}><summary>🗑️ Data deletion requests${openDel.length ? ' · ' + openDel.length : ''}</summary>
      ${sd.mail ? '' : `<p class='small steel' style='margin:6px 0'>Email isn't set up, so people can't confirm by link. Email each person from anthonyjones@manifesttexas.com to make sure the request is theirs, then press Delete their data. Answer within 30 days.</p>`}
      ${sd.deletes.length ? sd.deletes.map(r => `<div class='li'><div class='grow'><b>${esc(r.email || 'Deleted')}</b> · ${esc(DST[r.st] || r.st)}<small>Asked ${esc(ago(r.at))}${r.done.length ? ' · Removed: ' + esc(r.done.join(', ')) : ''}</small>${r.todo.length ? `<small style='color:#f0c766'>To do: ${esc(r.todo.join(' '))}</small>` : ''}</div>
        ${r.st !== 'done' ? `<div class='row' style='gap:6px;flex-wrap:wrap;justify-content:flex-end'><button class='btn sm primary' data-del='${esc(r.id)}' data-do='run'>${r.st === 'review' ? 'Run again' : 'Delete their data'}</button><button class='btn sm ghost' data-del='${esc(r.id)}' data-do='close'>Mark done</button></div>` : ''}</div>`).join('') : `<p class='small steel'>None yet. People ask at <b>${esc(location.origin)}/delete-account</b>.</p>`}
    </details>
    <details><summary>🚫 Words not allowed in chat</summary>
      <p class='small steel' style='margin:6px 0'>Slurs and telling people to hurt themselves are always blocked. Add any other words or names here, separated by commas.</p>
      <form data-words class='xr' style='grid-template-columns:1fr'><label class='field'><span>Extra words</span><textarea name='w' rows='3' maxlength='4000' placeholder='word, another word'>${esc(sd.words.join(', '))}</textarea></label><button class='btn primary'>Save words</button></form>
    </details>
    <p class='fine'>Pages for the app stores: <a href='/privacy' target='_blank'>Privacy policy</a> · <a href='/terms' target='_blank'>Terms & chat rules</a> · <a href='/delete-account' target='_blank'>Delete my data</a></p>`;
}
async function loadSafety() { try { sd = await H({ a: 'safety' }); renderSafety(); placeSafety() } catch (e) { if (sc) sc.innerHTML = `<h2>Safety & privacy</h2><p class='err'>${esc(e.message)}</p>` } }
function placeSafety() {
  const list = !DJ && (location.hash === '' || location.hash === '#' || location.hash === '#shows') && document.getElementById('list');
  if (!list) { if (sc && sc.isConnected) sc.remove(); return }
  if (!sc) {
    sc = document.createElement('section'); sc.id = 'safecard'; sc.className = 'card'; sc.style.marginBottom = '14px';
    sc.addEventListener('click', async e => {
      const b = e.target.closest('[data-del]'); if (!b || scBusy) return;
      if (b.dataset.do === 'run' && !confirm('Delete everything tied to this email? This cannot be undone.')) return;
      scBusy = true; busy(b, true);
      try { const r = await H({ a: 'delreq', rid: b.dataset.del, do: b.dataset.do }); toast(r.todo && r.todo.length ? 'Deleted what could be. See the to-do list.' : 'Done'); await loadSafety() }
      catch (x2) { toast(x2.message, true); busy(b, false) } finally { scBusy = false }
    });
    sc.addEventListener('submit', async e => {
      if (!e.target.matches('[data-words]')) return; e.preventDefault();
      try { const r = await H({ a: 'words', words: e.target.w.value }); sd.words = r.words; toast(`Saved ${r.words.length} word${r.words.length === 1 ? '' : 's'}`); renderSafety() } catch (x2) { toast(x2.message, true) }
    });
    sd = null; renderSafety(); loadSafety();
  }
  // At the top while something needs an answer, otherwise under the shows.
  const urgent = sd && (sd.reports.length || sd.deletes.some(r => r.st !== 'done'));
  const head = urgent && list.parentElement && list.parentElement.querySelector('h1');
  const row = head && head.closest('.row');
  if (row && row.parentElement === list.parentElement) { if (sc.previousElementSibling !== row) row.after(sc) }
  else if (sc.previousElementSibling !== list) list.after(sc);
}
if (app) new MutationObserver(() => placeSafety()).observe(app, { childList: true, subtree: true });
window.addEventListener('hashchange', () => { if (sc && !sc.isConnected) { sc = null } queueMicrotask(placeSafety) });

/* ---------- Moblin first: the easiest way for artists to stream ----------
   The wording that admin.js and calendar.js draw on these pages still says OBS first; this swaps in the Moblin-first version as it appears. */
const MOB_FIX = [
  ['Start OBS, then press Go live.', 'Start Moblin (or OBS), then press Go live.'],
  ['start OBS or Larix about 5 minutes early', 'start Moblin (or OBS) about 5 minutes early'],
  ['Go live from OBS or a phone app', 'Go live from your phone (Moblin) or OBS'],
];
function mobText(root) {
  if (!root) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) { const t = n.nodeValue; let c = t; for (const [a, b] of MOB_FIX) if (c.includes(a)) c = c.split(a).join(b); if (c !== t) n.nodeValue = c }
}
const MOB_GUIDE = `<h2>Home or studio setup</h2>
  <p class="small steel" style="margin-top:-4px">Easiest: your iPhone and the free <b>Moblin</b> app. You also need your sound (your mixer or controller into a small USB audio interface) and internet with at least 6 Mbps upload.</p>
  <ol>
    <li><a href="${MOBLIN_APP}" target="_blank" rel="noopener"><b>Get Moblin</b></a> (free) on the iPhone you'll stream with, and open it once.</li>
    <li>On that iPhone, open this page and tap <b>Set up Moblin</b> under Your stream key. Moblin adds your stream at 1080p with music-quality sound.</li>
    <li>Run your mixer's booth or record out into a USB audio interface and plug it into the iPhone before you open Moblin.</li>
    <li>Phone sideways on a tripod, plugged in, Do Not Disturb on. In Moblin, tap <b>Go Live</b>. When your control room (on another device) says <b>Receiving video</b>, press <b>Go live</b>.</li>
  </ol>
  <h3 style="margin:14px 0 6px;font-size:15px">Laptop instead: OBS</h3>
  <ol>
    <li>Install <b>OBS Studio</b> (free) from obsproject.com.</li>
    <li>OBS <b>Settings → Stream</b>: Service <b>Custom</b>. Paste the <b>Server</b> and <b>Stream key</b> from here.</li>
    <li><b>Settings → Output</b>: video bitrate <b>4500</b> for 1080p (3000 for 720p), audio bitrate <b>320</b>, keyframe interval <b>2</b>. <b>Settings → Video</b>: 1920×1080 (or 1280×720), <b>30</b> fps.</li>
    <li><b>Sources → +</b>: <b>Video Capture Device</b> for your camera, then <b>Audio Input Capture</b> for your audio interface, mixer or controller. Mute <b>Mic/Aux</b> so room noise stays out.</li>
    <li>Want tips and shoutouts to pop up on your stream? <b>Sources → + → Browser</b>, paste the <b>OBS overlay link</b> from your stream's control room, size 1920×1080.</li>
    <li>Hit <b>Start Streaming</b> in OBS. When your control room says <b>Receiving video</b>, press <b>Go live</b>.</li>
  </ol>
  <p class="small steel"><b>Android?</b> Install <b>Larix Broadcaster</b> from Google Play, then tap <b>Set up Larix</b> under Your stream key.</p>
  <p class="small steel">Step by step for first-timers: <a href="https://manifesttexas.com/live-guide" target="_blank" rel="noopener"><b>the streaming guide</b></a>.</p>
  <p class="fine">Only stream music you have the rights to play. Before your first real show, run a <b>Practice session</b> (on My streams): a private stream where you can check everything on a second phone.</p>`;
function moblinFirst() {
  const sb = document.getElementById('streamBox'), hp = sb && sb.querySelector('p.small.steel');
  if (hp && !hp.dataset.mob && /Larix Broadcaster/.test(hp.textContent)) { hp.dataset.mob = '1'; hp.innerHTML = '<b>Easiest:</b> an iPhone with the free <b>Moblin</b> app. Tap <b>Set up Moblin</b> below on that phone. <b>OBS</b> on a laptop: Settings → Stream → Service: Custom, then paste the Server and Stream key.' }
  for (const c of document.querySelectorAll('.card.guide')) {
    const h = c.querySelector('h2');
    if (h && !c.dataset.mob && /Home or studio setup/.test(h.textContent)) { c.dataset.mob = '1'; c.innerHTML = MOB_GUIDE }
  }
  mobText(app);
}
if (app) new MutationObserver(() => moblinFirst()).observe(app, { childList: true, subtree: true });
new MutationObserver(() => { const t = document.getElementById('toast'); if (t && MOB_FIX.some(([a]) => t.textContent.includes(a))) mobText(t) }).observe(document.body, { childList: true, subtree: true, characterData: true });
moblinFirst();

/* ---------- Recording sessions: fans buy a ticket to watch an artist record unreleased music ---------- */
const A2 = (a, body = {}) => api('/api/admin', { a, ...body }, { headers: { authorization: 'Bearer ' + store.get(DJ ? 'mtl:dj' : 'mtl:admin') } });
function tomorrowAt8() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(Date.now() + 864e5)).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T20:00`;
}
async function newSession(b) {
  busy(b, true);
  try {
    const r = await A2('save', { show: { title: 'Studio session', startsLocal: tomorrowAt8(), gaPrice: '0', sourceType: 'mux', tips: true, waves: true, replay: false, published: false } });
    await H({ a: 'session', id: r.show.id, on: true, clips: false, replay: false });
    toast('Recording session made. Set the date, ticket price and flyer, then tick Published.');
    location.hash = '#edit/' + r.show.id;
  } catch (e) { toast(e.message, true); busy(b, false) }
}
let sessId = null, sessShow = null, sessCard = null, sessBusy = false;
function sessCardHtml(s) {
  const on = s.kind === 'session';
  return `<h2 style='margin:0 0 4px'>🎙 Recording session</h2>
    <p class='small steel' style='margin:0 0 8px'>Sell tickets to watch you record. Fans get a studio banner, the VR venue opens in the studio, and the music stays private.</p>
    <form data-sess><label class='check'><input type='checkbox' name='on' ${on ? 'checked' : ''}><span>This is a recording session (unreleased music)</span></label>
    <label class='check'><input type='checkbox' name='clips' ${on && s.noClips === false ? 'checked' : ''}><span>Let fans make clips</span></label>
    <label class='check'><input type='checkbox' name='replay' ${s.replay ? 'checked' : ''}><span>Keep a replay after the session</span></label>
    <button class='btn sm primary' style='margin-top:8px'>Save</button></form>`;
}
function sessionPlace() {
  // the button on My streams / Shows
  const anchor = document.getElementById('quickLive') || document.getElementById('practiceBtn');
  if (anchor && !document.getElementById('sessBtn')) {
    const b = document.createElement('button'); b.className = 'btn'; b.id = 'sessBtn'; b.textContent = '🎙 Recording session';
    b.title = 'Sell tickets to watch you record unreleased music'; b.addEventListener('click', () => newSession(b)); anchor.after(b);
  }
  const m = /^#(show|edit)[/]([A-Za-z0-9_-]+)$/.exec(location.hash);
  if (!m || !sessShow || sessShow.id !== m[2]) { if (sessCard && sessCard.isConnected) sessCard.remove(); return }
  if (m[1] === 'edit') {
    const f = app.querySelector('form');
    if (f && sessShow.kind === 'session' && !document.getElementById('sessNote')) {
      const n = document.createElement('div'); n.id = 'sessNote'; n.className = 'card';
      n.style.cssText = 'margin-bottom:12px;border-color:rgba(255,77,77,.45);background:rgba(255,59,59,.06)';
      n.innerHTML = `<b>🎙 Recording session</b><p class='small steel' style='margin:4px 0 0'>Fans buy a ticket to watch you record. Set a ticket price, add a flyer and tick Published. Clips and replays are off unless you turn them on in the control room.</p>`;
      f.before(n);
    }
    return;
  }
  const cr = document.getElementById('cr'); if (!cr) return;
  if (!sessCard) {
    sessCard = document.createElement('section'); sessCard.className = 'card'; sessCard.id = 'sesscard'; sessCard.style.marginTop = '14px';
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
    try { const { shows } = await A2('shows'); if (sessId === m[2]) sessShow = shows.find(x => x.id === m[2]) || null } catch { }
  }
  sessionPlace();
}
if (app) new MutationObserver(() => sessionPlace()).observe(app, { childList: true, subtree: true });
window.addEventListener('hashchange', () => sessionSync());
sessionSync();

/* ---------- 📀 Album for the Vinyl Room: the artist's cover, title and music links; it hangs on the VR Vinyl Room wall once the show ends ---------- */
let albId = null, albCard = null, albData = null, albBusy = false, albArt = '';
const ALB_LINKS = [['spotify', 'Spotify'], ['apple', 'Apple Music'], ['soundcloud', 'SoundCloud'], ['youtube', 'YouTube']];
function albShrink(file) {
  return new Promise((ok, no) => {
    const im = new Image(), u = URL.createObjectURL(file);
    im.onload = () => { const n = 800, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d');
      const s = Math.min(im.width, im.height), sx = (im.width - s) / 2, sy = (im.height - s) / 2;   // square crop from the middle, like a sleeve
      x.drawImage(im, sx, sy, s, s, 0, 0, n, n); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', 0.86)) };
    im.onerror = () => { URL.revokeObjectURL(u); no(new Error('That image could not be read. Try a JPG or PNG.')) };
    im.src = u;
  });
}
function albHtml() {
  const a = albData && albData.album, st = albData ? albData.status : '', L = (a && a.links) || {}, src = albArt || (a && a.art) || '';
  const note = !a ? 'Add the album after the show and it goes up on the wall in the VR Vinyl Room, with links to listen. Big names bring fans back to the room.'
    : st === 'ended' ? 'On the wall in the VR Vinyl Room now. Fans can dig the crates for these links.' : 'Saved. It goes up on the Vinyl Room wall when this show ends.';
  return `<h2 style='margin:0 0 4px'>📀 Album for the Vinyl Room</h2>
    <p class='small steel' style='margin:0 0 10px'>${note}</p>
    <form data-alb style='display:grid;gap:10px'>
      <div style='display:flex;gap:12px;align-items:center'>
        <div style='width:96px;height:96px;border-radius:8px;border:1px dashed var(--line2);background:#000 center/cover no-repeat${src ? `;background-image:url("${src.replace(/"/g, '')}")` : ''};flex:none'></div>
        <label class='btn sm' style='cursor:pointer'>${src ? 'Change cover' : 'Add album cover'}<input type='file' name='art' accept='image/*' hidden></label>
      </div>
      <label class='field'><span>Album title</span><input name='atitle' maxlength='80' value='${esc((a && a.title) || '')}' placeholder='e.g. the album or EP name'></label>
      ${ALB_LINKS.map(([k, n]) => `<label class='field'><span>${n} link</span><input name='${k}' type='url' inputmode='url' value='${esc(L[k] || '')}' placeholder='https://'></label>`).join('')}
      <div class='row'><button class='btn sm primary' type='submit'>Save album</button>${a ? `<button class='btn sm ghost' type='button' data-albdel>Remove</button>` : ''}</div>
    </form>
    <div style='margin-top:16px;padding-top:14px;border-top:1px solid var(--line2)'>
      <h3 style='margin:0 0 4px;font-size:17px'>🎶 Songs that play in the Vinyl Room</h3>
      <p class='small steel' style='margin:0 0 10px'>Upload the album's songs. When a fan pulls your record and puts it on the turntables, they play right in the room, in this order.</p>
      ${albTracksHtml()}
      <label class='small' style='display:flex;gap:8px;align-items:flex-start;margin:10px 0'><input type='checkbox' data-albrights ${albRights ? 'checked' : ''} style='margin-top:3px'><span>I own this music or have the rights to share it here.</span></label>
      <label class='btn sm' style='cursor:pointer'>＋ Add songs<input type='file' data-albsongs accept='audio/*,.mp3,.m4a,.wav,.aac,.flac' multiple hidden></label>
      <span class='small muted' style='margin-left:8px'>MP3, M4A or WAV · up to 16 songs</span>
    </div>`;
}
let albRights = false, albUp = {}, albPoll = null;
function albTracksHtml() {
  const list = (albData && albData.album && albData.album.tracks) || [];
  if (!list.length) return `<p class='small muted' style='margin:0'>No songs yet.</p>`;
  const mmss = d => d ? `${Math.floor(d / 60)}:${String(d % 60).padStart(2, '0')}` : '';
  return `<ol style='margin:0;padding-left:20px;display:grid;gap:6px'>${list.map((t, i) => {
    const st = albUp[t.id] != null ? `Uploading ${albUp[t.id]}%` : t.err ? '⚠️ Upload failed. Remove it and try again.' : t.ok ? `✓ Ready${t.dur ? ' · ' + mmss(t.dur) : ''}` : 'Processing…';
    return `<li><div style='display:flex;gap:8px;align-items:center'><span style='flex:1;min-width:0'><b>${esc(t.t)}</b><br><span class='small ${t.err ? '' : 'steel'}'>${st}</span></span>
      <button class='btn sm ghost' type='button' data-albmv='${t.id}' data-dir='-1' ${i ? '' : 'disabled'} aria-label='Move up'>↑</button><button class='btn sm ghost' type='button' data-albmv='${t.id}' data-dir='1' ${i < list.length - 1 ? '' : 'disabled'} aria-label='Move down'>↓</button><button class='btn sm ghost' type='button' data-albrm='${t.id}' aria-label='Remove song'>✕</button></div></li>` }).join('')}</ol>`;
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
  if (!albRights) { toast('Tick the box to confirm you have the rights to this music.', true); return }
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
  toast('Songs uploaded. They finish processing in a minute or two.'); albPollOn();
}
function albPlace() {
  const m = /^#show[/]([A-Za-z0-9_-]+)$/.exec(location.hash), cr = document.getElementById('cr');
  if (!m || !cr || albId !== m[1] || !albData) { if (albCard && albCard.isConnected && (!m || albId !== m[1])) albCard.remove(); return }
  if (!albCard) {
    albCard = document.createElement('section'); albCard.className = 'card'; albCard.id = 'albcard'; albCard.style.marginTop = '14px';
    albCard.addEventListener('change', async e => {
      if (e.target.matches('[data-albrights]')) { albRights = e.target.checked; return }
      if (e.target.matches('[data-albsongs]')) { const fs = [...(e.target.files || [])]; e.target.value = ''; if (fs.length) albSongs(fs); return }
      if (e.target.name !== 'art' || !e.target.files || !e.target.files[0]) return;
      try { albArt = await albShrink(e.target.files[0]); const keep = albForm(); albCard.innerHTML = albHtml(); albFill(keep) } catch (x) { toast(x.message, true) }
    });
    albCard.addEventListener('click', async e => {
      const mv = e.target.closest('[data-albmv]'), rm = e.target.closest('[data-albrm]');
      if ((mv || rm) && !albBusy) { albBusy = true;
        try { albData = await H(rm ? { a: 'album', id: albId, do: 'deltrack', tid: rm.dataset.albrm } : { a: 'album', id: albId, do: 'move', tid: mv.dataset.albmv, dir: +mv.dataset.dir }); albRedraw() } catch (x) { toast(x.message, true) } finally { albBusy = false }
        return }
      if (!e.target.closest('[data-albdel]') || albBusy) return; albBusy = true;
      try { albData = await H({ a: 'album', id: albId, do: 'off' }); albArt = ''; albCard.innerHTML = albHtml(); toast('Album removed from the Vinyl Room') } catch (x) { toast(x.message, true) } finally { albBusy = false }
    });
    albCard.addEventListener('submit', async e => {
      e.preventDefault(); if (albBusy) return; albBusy = true; const f = e.target, b = f.querySelector('button[type=submit]'); busy(b, true);
      try {
        const links = {}; for (const [k] of ALB_LINKS) links[k] = f[k].value.trim();
        albData = await H({ a: 'album', id: albId, do: 'save', title: f.atitle.value.trim(), links, art: albArt || undefined });
        albArt = ''; albCard.innerHTML = albHtml();
        toast(albData.status === 'ended' ? 'Album is up in the Vinyl Room 📀' : 'Album saved. It goes up when the show ends.');
      } catch (x) { toast(x.message, true); busy(b, false) } finally { albBusy = false }
    });
  }
  if (!albCard.innerHTML) albCard.innerHTML = albHtml();
  const after = document.getElementById('sesscard') || cr;
  if (!albCard.isConnected || albCard.previousElementSibling !== after) after.after(albCard);
}
function albForm() { const f = albCard && albCard.querySelector('form'); if (!f) return null; const o = { title: f.atitle.value }; for (const [k] of ALB_LINKS) o[k] = f[k].value; return o }
function albFill(o) { const f = albCard.querySelector('form'); if (!o || !f) return; f.atitle.value = o.title; for (const [k] of ALB_LINKS) f[k].value = o[k] }
async function albSync() {
  const m = /^#show[/]([A-Za-z0-9_-]+)$/.exec(location.hash);
  if (!m) { albId = null; albData = null; albArt = ''; if (albCard) { albCard.remove(); albCard = null } return }
  if (albId !== m[1]) {
    albId = m[1]; albData = null; albArt = ''; if (albCard) { albCard.remove(); albCard = null }
    try { const r = await H({ a: 'album', id: m[1], do: 'get' }); if (albId === m[1]) { albData = r; albPollOn() } } catch { }
  }
  albPlace();
}
if (app) new MutationObserver(() => albPlace()).observe(app, { childList: true, subtree: true });
window.addEventListener('hashchange', () => albSync());
albSync();
