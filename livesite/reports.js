// Ticket counts for an agent, a manager or an artist, on a show's page (/admin#show/ID): add someone and they get a private page with this show's
// numbers and nothing else. Email it from your own mail with the count already written, share the link, or take it back. Server: api/report.js.
import { $, api, esc, toast, copy, share, store, billing, busy } from './common.js';
import { ask, menu, plural, DOTS } from './sheets.js';

const app = $('#app'), NL = String.fromCharCode(10), ROLES = { agency: 'Agency', management: 'Management', artist: 'Artist', venue: 'Venue', other: 'Other' };
const R = (a, body = {}) => api('/api/report', { a, ...body }, { headers: { authorization: 'Bearer ' + store.get('mtl:admin') } });
const money = c => '$' + ((c || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: (c || 0) % 100 ? 2 : 0, maximumFractionDigits: 2 });
const day = (t, o) => new Date(t).toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', ...o }), first = p => p.name.split(' ')[0];
const showIdNow = () => { const m = /^#show[/]([A-Za-z0-9_-]+)$/.exec(location.hash); return m ? m[1] : null };
let el = null, cur = null, data = null;

// the email, written from the current numbers
function emailFor(p) {
  const sh = data.show, st = data.stats || {}, name = billing(sh)[0] || 'the show', on = sh.startsAt ? day(sh.startsAt, { weekday: 'short' }) : '';
  const lines = [`Hi ${first(p)},`, '', `Here’s where virtual tickets stand for ${name}${sh.venue ? ' at ' + sh.venue : ''}${on ? ' (' + on + ')' : ''}:`, '', `Virtual tickets: ${st.tickets || 0}${st.vip ? ' (' + st.vip + ' VIP)' : ''}${st.free && st.free < st.tickets ? `, ${st.tickets - st.free} of them bought and ${st.free} free` : ''}`,
    p.money ? `Ticket sales: ${money(st.gross)}` : null, sh.status === 'live' ? `Watching right now: ${st.count || 0}` : null, `As of ${day(st.at || Date.now(), { hour: 'numeric', minute: '2-digit' })} CT`, '',
    'See the live count anytime at your private link (please keep it to your team):', p.link, '', 'Anthony Jones', 'Manifest'].filter(x => x !== null);
  return 'mailto:' + encodeURIComponent(p.email).replace('%40', '@') + '?subject=' + encodeURIComponent(`${name}: ticket count${on ? ', ' + on : ''}`) + '&body=' + encodeURIComponent(lines.join(NL));
}
const row = p => `<div class='ln' data-id='${esc(p.id)}'><div class='g'><b>${esc(p.name)}</b><small>${esc([ROLES[p.role] || 'Other', p.views ? `opened it ${plural(p.views, 'time')}, last ${day(p.seen)}` : 'not opened yet'].join(', '))}</small><small>${p.money ? 'Sees tickets and dollars' : 'Sees tickets, not dollars'}</small></div>
  ${data.canSend ? `<button type='button' class='btn sm' data-send>Send it</button>` : `<a class='btn sm' href='${esc(emailFor(p))}' data-mail>Email it</a>`}<button type='button' class='btn ic1' data-more aria-haspopup='menu' aria-expanded='false' aria-label='More for ${esc(p.name)}'>${DOTS}</button></div>`;
function render() {
  if (!el) return;
  if (!data) { el.innerHTML = `<h2>Ticket reports</h2><div class='empty ld'></div>`; return }
  const st = data.stats || {}, P = data.people || []; el.dataset.sum = P.length ? plural(P.length, 'person', 'people') : '';
  el.innerHTML = `<h2>Ticket reports</h2><p class='sub'>Give an agent, a manager or the artist a private page with this show’s ticket count. No buyer names, no payouts, no settings.</p>${st.error ? `<p class='err'>${esc(st.error)}</p>` : ''}
    ${P.length ? `<div class='lns' style='margin-top:16px'>${P.map(row).join('')}</div>` : ''}
    <details class='fold' style='margin-top:18px'><summary>Add someone</summary><div class='in'><form id='rpform'><label class='field'><span>Name</span><input type='text' name='name' maxlength='60' required></label><label class='field'><span>Email</span><input type='email' name='email' maxlength='120' required></label>
      <label class='field'><span>They are</span><select name='role'>${Object.entries(ROLES).map(([k, l]) => `<option value='${k}'>${l}</option>`).join('')}</select></label><label class='check'><input type='checkbox' name='money' checked> <span>Show them ticket sales in dollars</span></label>
      <button class='btn sm primary' style='margin-top:16px'>Add them and copy their link</button></form></div></details>`;
}
async function load(fresh) {
  const id = cur;
  try { const r = await R('list', { showId: id, fresh: !!fresh }); if (id === cur) { data = r; if (!(el && el.contains(document.activeElement) && document.activeElement.matches('input'))) render() } }
  catch (e) { if (id === cur && el && !data) el.innerHTML = `<h2>Ticket reports</h2><p class='err'>${esc(e.message)}</p>` }
}
function onClick(e) {
  const at = e.target.closest('.ln[data-id]'), p = at && data && (data.people || []).find(x => x.id === at.dataset.id), b = e.target.closest('[data-send],[data-more],[data-mail]'); if (!p || !b) return;
  if (b.dataset.mail !== undefined) { setTimeout(() => load(true), 4000); return }
  const act = async (a, extra, msg) => { try { await R(a, { id: p.id, ...extra }); await load(); toast(msg) } catch (x) { toast(x.message, true) } };
  if (b.dataset.send !== undefined) { busy(b, true); return act('send', {}, 'Report emailed to ' + p.email) }
  menu(b, [
    { i: 'link', t: 'Copy their link', on: () => copy(p.link, 'Report link copied') }, { i: 'share', t: 'Share their link', on: () => share(`${billing(data.show)[0]}: ticket count`, p.link) }, { i: 'eye', t: 'See what they see', href: p.link }, data.canSend && { i: 'mail', t: 'Write the email yourself', href: emailFor(p) },
    { i: p.money ? 'hidden' : 'tip', t: p.money ? 'Hide the dollars' : 'Show the dollars', on: () => act('update', { money: !p.money }, p.money ? 'They see tickets only' : 'They see dollars too') }, { i: 'repeat', t: 'Make a new link', s: 'The old one stops working', on: () => act('reset', {}, `New link made. Send it to ${first(p)}.`) }, '-',
    { i: 'trash', t: 'Take their link away', on: async () => { if (await ask({ title: `Take away ${p.name}’s link?`, text: 'Their page stops working right away.', yes: 'Take it away', no: 'Keep it', kind: 'quiet' })) act('remove', {}, `${first(p)} can’t see it anymore`) } }
  ], { title: p.name });
}
async function onSubmit(e) {
  if (!e.target.matches('#rpform')) return; e.preventDefault(); const f = e.target, b = f.querySelector('.btn'); busy(b, true);
  try { data = await R('add', { showId: cur, name: f.name.value, email: f.email.value, role: f.role.value, money: f.money.checked }); const p = data.people[data.people.length - 1]; render(); if (p) copy(p.link, `${first(p)} is added and their link is copied`) } catch (x) { toast(x.message, true); busy(b, false) }
}
// under the show's page as admin.js redraws; css/35-studio.css puts it in its place
function sync() {
  const id = showIdNow(), cr = $('#cr', app); if (!id || !cr) { if (el && el.isConnected) el.remove(); return }
  if (!el) { el = document.createElement('section'); el.id = 'repcard'; el.className = 'card'; el.addEventListener('click', onClick); el.addEventListener('submit', onSubmit) }
  if (cur !== id) { cur = id; data = null; render(); load() }
  if (el.previousElementSibling !== cr || el.parentNode !== cr.parentNode) cr.after(el);
}
let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; sync() }) }).observe(app, { childList: true });
window.addEventListener('hashchange', () => queueMicrotask(sync));
document.addEventListener('visibilitychange', () => { if (!document.hidden && el && el.isConnected) load() });
sync();
