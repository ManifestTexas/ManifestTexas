// Ticket count reports, on each show's control room page (/admin#show/ID): add an agent, manager or artist,
// and they get a private page with the virtual ticket count. Email it from your own Mail app, share the link, or remove access.
// Sits under the control room the way calendar.js does, so admin.js does not change.
import { $, $$, api, esc, toast, copy, share, store } from './common.js';

const app = $('#app');
const auth = () => ({ headers: { authorization: 'Bearer ' + store.get('mtl:admin') } });
const R = (a, body = {}) => api('/api/report', { a, ...body }, auth());
const NL = String.fromCharCode(10);
const ROLES = { agency: 'Agency', management: 'Management', artist: 'Artist', venue: 'Venue', other: 'Other' };
const money = c => '$' + ((c || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: (c || 0) % 100 ? 2 : 0, maximumFractionDigits: 2 });
const showIdNow = () => { const m = /^#show[/]([A-Za-z0-9_-]+)$/.exec(location.hash); return m ? m[1] : null };

let el = null, cur = null, data = null, busy = false, removeArm = null;

/* ---------- the email, written from the current numbers ---------- */
function emailFor(p) {
  const sh = data.show, st = data.stats || {};
  const name = sh.artist || sh.title || 'the show';
  const day = sh.startsAt ? new Date(sh.startsAt).toLocaleDateString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'short', day: 'numeric' }) : '';
  const asOf = new Date(st.at || Date.now()).toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' CT';
  const lines = [
    `Hi ${p.name.split(' ')[0]},`, '',
    `Here is where virtual tickets stand for ${name}${sh.venue ? ' at ' + sh.venue : ''}${day ? ' (' + day + ')' : ''}:`, '',
    `Virtual tickets sold: ${st.tickets || 0}${st.vip ? ' (' + st.vip + ' VIP)' : ''}`,
    p.money ? `Virtual ticket sales: ${money(st.gross)}` : null,
    sh.status === 'live' ? `In the virtual crowd right now: ${st.count || 0}` : null,
    `As of ${asOf}`, '',
    'See the live count anytime at your private link (please keep it to your team):', p.link, '',
    'Anthony Jones', 'Manifest Texas Live'
  ].filter(x => x !== null);
  const subj = `${name} · virtual ticket count${day ? ' · ' + day : ''}`;
  return 'mailto:' + encodeURIComponent(p.email).replace('%40', '@') + '?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(lines.join(NL));
}

/* ---------- drawing ---------- */
const seenText = p => p.views ? `Opened ${p.views} ${p.views === 1 ? 'time' : 'times'} · last ${new Date(p.seen).toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}` : 'Not opened yet';
function personHtml(p) {
  return `<div class='rp' data-id='${esc(p.id)}'>
    <div class='rph'><div class='grow'><b>${esc(p.name)}</b> <span class='pill'>${esc(ROLES[p.role] || 'Other')}</span><div class='small steel'>${esc(p.email)}</div><div class='fine'>${esc(seenText(p))}${p.sent ? ' · emailed ' + esc(new Date(p.sent).toLocaleDateString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric' })) : ''}</div></div></div>
    <label class='check rpm'><input type='checkbox' data-money ${p.money ? 'checked' : ''}><span>Show ticket sales in dollars</span></label>
    <div class='rpa'>
      <a class='btn sm primary' href='${esc(emailFor(p))}' data-mail>Email update</a>
      ${data.canSend ? `<button class='btn sm' type='button' data-send>Send now</button>` : ''}
      <button class='btn sm' type='button' data-share>Share link</button>
      <button class='btn sm ghost' type='button' data-copy>Copy link</button>
      <a class='btn sm ghost' href='${esc(p.link)}' target='_blank' rel='noopener'>Preview</a>
    </div>
    <div class='rpx'><button type='button' class='linkish' data-reset>New link (old one stops working)</button><button type='button' class='linkish rpdel' data-remove>Remove access</button></div>
  </div>`;
}
function render() {
  if (!el) return;
  if (!data) { el.innerHTML = `<h2>Ticket count reports</h2><div class='empty ld'>Loading…</div>`; return }
  const st = data.stats || {}, people = data.people || [];
  el.innerHTML = `<div class='rptop'><div><h2 style='margin:0'>Ticket count reports</h2>
      <p class='steel small' style='margin:6px 0 0'>Give an agent, manager or artist a private page with this show&#39;s virtual ticket count. They only see this show&#39;s numbers: no buyer names, no payouts, no settings.</p></div></div>
    <div class='rpnums'><div><b>${st.error ? '–' : st.tickets || 0}</b><span>Tickets${st.vip ? ' · ' + st.vip + ' VIP' : ''}</span></div><div><b>${st.error ? '–' : money(st.gross)}</b><span>Sales</span></div><div><b>${people.length}</b><span>With access</span></div></div>
    ${st.error ? `<p class='err'>${esc(st.error)}</p>` : ''}
    <div class='rplist'>${people.map(personHtml).join('') || `<p class='muted small' style='margin:4px 0 0'>No one yet. Add the agency or management below.</p>`}</div>
    <form id='rpform' class='rpform'>
      <h3>Add someone</h3>
      <div class='grid2'><label class='field'><span>Name</span><input type='text' name='name' maxlength='60' placeholder='Full name' required></label>
        <label class='field'><span>Email</span><input type='email' name='email' maxlength='120' placeholder='Email' required></label></div>
      <div class='grid2'><label class='field'><span>They are</span><select name='role'>${Object.entries(ROLES).map(([k, l]) => `<option value='${k}'>${l}</option>`).join('')}</select></label>
        <label class='check' style='align-self:end;margin-bottom:16px'><input type='checkbox' name='money' checked><span>Show ticket sales in dollars</span></label></div>
      <button class='btn primary block' type='submit'>Add and get their link</button>
      <p class='fine' style='margin:8px 0 0'>${data.canSend ? 'Send now emails them from the site.' : 'Email update opens your Mail app with the count and their link filled in. Tap send.'}</p>
    </form>`;
}
async function load(fresh) {
  const id = cur;
  try { const r = await R('list', { showId: id, fresh: !!fresh }); if (id === cur) { data = r; render() } }
  catch (e) { if (id === cur && el) el.innerHTML = `<h2>Ticket count reports</h2><p class='err'>${esc(e.message)}</p>` }
}

/* ---------- actions ---------- */
function onClick(e) {
  if (!el || !el.contains(e.target) || !data) return;
  const row = e.target.closest('.rp'); if (!row) return;
  const p = (data.people || []).find(x => x.id === row.dataset.id); if (!p) return;
  if (e.target.closest('[data-copy]')) { copy(p.link, 'Report link copied'); return }
  if (e.target.closest('[data-share]')) { share(`${data.show.artist || data.show.title} · virtual ticket count`, p.link); return }
  if (e.target.closest('[data-mail]')) { setTimeout(() => load(true), 4000); return }
  const act = async (a, extra, msg) => { if (busy) return; busy = true; try { await R(a, { id: p.id, ...extra }); await load(); if (msg) toast(msg) } catch (x) { toast(x.message, true) } busy = false };
  if (e.target.closest('[data-send]')) return act('send', {}, 'Report emailed to ' + p.email);
  if (e.target.closest('[data-reset]')) return act('reset', {}, 'New link made. Send it to ' + p.name.split(' ')[0] + '.');
  const rm = e.target.closest('[data-remove]');
  if (rm) {
    if (removeArm !== p.id) { removeArm = p.id; rm.textContent = 'Tap again to remove ' + p.name.split(' ')[0]; setTimeout(() => { if (removeArm === p.id) { removeArm = null; if (rm.isConnected) rm.textContent = 'Remove access' } }, 3500); return }
    removeArm = null; return act('remove', {}, p.name.split(' ')[0] + ' no longer has access');
  }
}
function onChange(e) {
  if (!el || !el.contains(e.target) || !e.target.matches('[data-money]')) return;
  const row = e.target.closest('.rp'); const on = e.target.checked;
  R('update', { id: row.dataset.id, money: on }).then(() => { toast(on ? 'Dollar amounts shown' : 'Dollar amounts hidden'); load() }).catch(x => { e.target.checked = !on; toast(x.message, true) });
}
async function onSubmit(e) {
  if (!e.target.matches || !e.target.matches('#rpform')) return;
  e.preventDefault();
  const f = e.target, b = f.querySelector('button[type=submit]');
  b.disabled = true;
  try {
    const r = await R('add', { showId: cur, name: f.name.value, email: f.email.value, role: f.role.value, money: f.money.checked });
    data = r; render();
    const p = r.people[r.people.length - 1];
    toast('Added. Tap Email update to send ' + (p ? p.name.split(' ')[0] : 'them') + ' the count.');
    const row = p && el.querySelector(`.rp[data-id='${p.id}']`); if (row) row.scrollIntoView({ block: 'center', behavior: 'smooth' });
  } catch (x) { toast(x.message, true); b.disabled = false }
}

/* ---------- styles ---------- */
const css = document.createElement('style');
css.textContent = `
#repcard { margin-top: 14px; }
#repcard .rpnums { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 14px 0; }
#repcard .rpnums div { padding: 10px 12px; border-radius: 12px; background: var(--panel2); border: 1px solid var(--line); min-width: 0; }
#repcard .rpnums b { display: block; font: 900 28px/1 var(--display); }
#repcard .rpnums span { display: block; margin-top: 4px; font-size: 11px; line-height: 1.3; letter-spacing: .06em; text-transform: uppercase; color: var(--steel); }
#repcard .rplist { display: grid; gap: 10px; }
#repcard .rp { padding: 12px; border-radius: 12px; border: 1px solid var(--line2); background: var(--panel2); }
#repcard .rph { display: flex; gap: 10px; align-items: flex-start; }
#repcard .rph .grow { flex: 1; min-width: 0; word-break: break-word; }
#repcard .rph .pill { margin-left: 4px; vertical-align: 2px; }
#repcard .rpm { margin: 10px 0 8px; }
#repcard .rpa { display: flex; flex-wrap: wrap; gap: 8px; }
#repcard .rpx { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px 14px; margin-top: 6px; }
#repcard .rpx .linkish { font-size: 13px; }
#repcard .rpdel { color: var(--bad); }
#repcard .rpform { margin-top: 16px; padding-top: 14px; border-top: 1px solid var(--line); }
#repcard .rpform h3 { font-size: 20px; margin: 0 0 10px; }
`;
document.head.appendChild(css);

/* ---------- keep it under the control room as admin.js redraws ---------- */
function sync() {
  const id = showIdNow(), cr = $('#cr', app);
  if (!id || !cr) { if (el && el.isConnected) el.remove(); return }
  if (!el) { el = document.createElement('section'); el.id = 'repcard'; el.className = 'card'; el.addEventListener('click', onClick); el.addEventListener('change', onChange); el.addEventListener('submit', onSubmit) }
  if (cur !== id) { cur = id; data = null; render(); load() }
  if (el.previousElementSibling !== cr || el.parentNode !== cr.parentNode) cr.after(el);
}
let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; sync() }) }).observe(app, { childList: true });
window.addEventListener('hashchange', () => queueMicrotask(sync));
document.addEventListener('visibilitychange', () => { if (!document.hidden && el && el.isConnected) load() });
sync();
