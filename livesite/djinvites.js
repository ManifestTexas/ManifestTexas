// DJ invites, in the control room's DJs tab (/admin#djs): invite a DJ by email to sign up in the app and book a show.
// Their link approves them as soon as they sign up, and their new stream opens with the date, title and venue you set here.
// Sits inside the DJs tab the way reports.js sits under a show, so admin.js does not change.
import { $, $$, api, esc, toast, copy, share, store, every } from './common.js';

const app = $('#app');
const auth = () => ({ headers: { authorization: 'Bearer ' + store.get('mtl:admin') } });
const D = (a, body = {}) => api('/api/creator?x=djinv', { a, ...body }, auth());
const NL = String.fromCharCode(10);
let el = null, data = null, busy = false, removeArm = null, loading = false;

function inviteMail(v) {
  const show = [v.title, v.when, v.venue].filter(Boolean).join(', ');
  if (v.artists) {   // a collective or label: the channel is set up with its artists on it
    const n = v.artists.length, t = ['Hi,', '', `Your ${v.name} channel on Manifest Texas Live is ready to set up${n ? `, with ${n === 1 ? 'your artist' : `all ${n} of your artists`} already on it` : ''}. Open this link, pick a password, and you're approved right away:`, v.link, '', v.note || null, v.note ? '' : null, 'Then open the Artists tab and send each artist their own private link. They add their photo and links, and it opens their stream booth for every show you put them on.', '', 'Anthony Jones', 'Manifest Texas Live'].filter(x => x !== null);
    return 'mailto:' + encodeURIComponent(v.email).replace('%40', '@') + '?subject=' + encodeURIComponent(`Your ${v.name} channel on Manifest Texas Live is ready`) + '&body=' + encodeURIComponent(t.join(NL));
  }
  const lines = [
    `Hi ${v.name.split(' ')[0]},`, '',
    `I'd like to book you for a live stream on Manifest Texas Live${show ? ': ' + show : ''}. Fans buy virtual tickets and tip you while you play, and your share goes straight to your bank.`, '',
    v.note ? v.note : null, v.note ? '' : null,
    `Sign up with this link and you're approved right away. Your show details are already filled in:`, v.link, '',
    'It works on your phone. Add it to your home screen and it opens like an app.', '',
    'Anthony Jones', 'Manifest Texas Live'
  ].filter(x => x !== null);
  const subj = `You're invited to stream on Manifest Texas Live${v.title ? ' · ' + v.title : ''}`;
  return 'mailto:' + encodeURIComponent(v.email).replace('%40', '@') + '?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(lines.join(NL));
}
const short = iso => new Date(iso).toLocaleDateString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric' });
function statusPill(v) {
  if (v.booked.length) return `<span class='pill ok'>Booked</span>`;
  if (v.dj) return `<span class='pill ok'>Signed up${v.dj.status === 'approved' ? '' : ' · ' + esc(v.dj.status)}</span>`;
  if (v.views) return `<span class='pill'>Opened invite</span>`;
  return `<span class='pill'>Invited</span>`;
}
function rowHtml(v) {
  const show = [v.title, v.when, [v.venue, v.city].filter(Boolean).join(', ')].filter(Boolean).join(' · ');
  return `<div class='di' data-id='${esc(v.id)}'>
    <div><b>${esc(v.name)}</b> ${statusPill(v)}<div class='small steel'>${esc(v.email)}${v.dj ? ' · @' + esc(v.dj.handle) : ''}</div>
      ${show ? `<div class='fine'>${esc(show)}</div>` : ''}${v.artists ? `<div class='fine'>Artists: ${esc(v.artists.join(', '))}</div>` : ''}
      ${v.booked.length ? `<div class='fine dibk'>Booked: ${v.booked.map(s => esc(s.name) + (s.startsAt ? ' · ' + esc(short(s.startsAt)) : '')).join(', ')}</div>` : ''}</div>
    <div class='dia'>
      ${v.booked.length ? `<a class='btn sm' href='#show/${esc(v.booked[0].id)}'>Open their show</a>` : ''}
      ${v.dj ? '' : `<a class='btn sm primary' href='${esc(inviteMail(v))}' data-mail>Email invite</a>${data.canSend ? `<button class='btn sm' type='button' data-send>Send now</button>` : ''}<button class='btn sm' type='button' data-share>Share</button><button class='btn sm ghost' type='button' data-copy>Copy link</button>`}
    </div>
    <div class='dix'>${v.dj ? '' : `<button type='button' class='linkish' data-reset>New link (old one stops working)</button>`}<button type='button' class='linkish didel' data-remove>${removeArm === v.id ? 'Tap again to remove' : 'Remove'}</button></div>
  </div>`;
}
function listHtml() {
  const inv = (data && data.invites) || [];
  return inv.length ? inv.map(rowHtml).join('') : `<p class='muted small' style='margin:0'>No invites yet.</p>`;
}
function render() {
  el.innerHTML = `<h2 style='margin:0'>Invite an artist to book a show</h2>
    <p class='small steel' style='margin:6px 0 0'>They get a link to sign up in the app. Signing up through it approves them right away, and their stream opens with your date, title and venue filled in.</p>
    <div class='dilist' id='dilist'>${data ? listHtml() : `<div class='empty ld'>Loading…</div>`}</div>
    <form id='diform' class='diform'>
      <h3>New invite</h3>
      <div class='grid2'><label class='field'><span>Artist name</span><input type='text' name='name' maxlength='40' required></label>
        <label class='field'><span>Email</span><input type='email' name='email' maxlength='120' required></label></div>
      <label class='field'><span>Show title (optional)</span><input type='text' name='title' maxlength='90' placeholder='Bass Sunday · Live from Austin'></label>
      <label class='field'><span>Date &amp; start time, Texas time (optional)</span><input type='datetime-local' name='local'></label>
      <div class='grid2'><label class='field'><span>Venue</span><input type='text' name='venue' maxlength='80' placeholder='From home, or a venue'></label>
        <label class='field'><span>City</span><input type='text' name='city' maxlength='60' placeholder='Austin, TX'></label></div>
      <label class='field'><span>Note to the artist (optional)</span><textarea name='note' maxlength='400' rows='3' placeholder='Set length, what you are paying, anything they should know'></textarea></label>
      <label class='field'><span>A collective or label? Their artists, one per line (optional)</span><textarea name='artists' maxlength='1500' rows='3' placeholder='Artist name, what they do'></textarea><small>One channel with everyone on it. Each artist gets their own page and private link.</small></label>
      <button class='btn primary block' type='submit'>Invite and get their link</button>
      <p class='fine' style='margin:8px 0 0'>${data && data.canSend ? 'Send now emails the invite from the site.' : 'Email invite opens your Mail app with the link filled in. Tap send.'}</p>
    </form>`;
}
async function load() {
  if (loading) return; loading = true;
  try { data = await D('list'); const l = $('#dilist', el); if (l) l.innerHTML = listHtml() }
  catch (e) { const l = $('#dilist', el); if (l) l.innerHTML = `<p class='err'>${esc(e.message)}</p>` }
  loading = false;
}

function onClick(e) {
  if (!el.contains(e.target) || !data) return;
  const row = e.target.closest('.di'); if (!row) return;
  const v = data.invites.find(x => x.id === row.dataset.id); if (!v) return;
  if (e.target.closest('[data-copy]')) { copy(v.link, 'Invite link copied'); return }
  if (e.target.closest('[data-share]')) { share('Stream on Manifest Texas Live', v.link); return }
  if (e.target.closest('[data-mail]')) return;
  const act = async (a, msg) => { if (busy) return; busy = true; try { await D(a, { id: v.id }); await load(); if (msg) toast(msg) } catch (x) { toast(x.message, true) } busy = false };
  if (e.target.closest('[data-send]')) return act('send', 'Invite emailed to ' + v.email);
  if (e.target.closest('[data-reset]')) return act('reset', 'New link made. Send ' + v.name.split(' ')[0] + ' the new invite.');
  const rm = e.target.closest('[data-remove]');
  if (rm) {
    if (removeArm !== v.id) { removeArm = v.id; rm.textContent = 'Tap again to remove'; setTimeout(() => { if (removeArm === v.id) { removeArm = null; if (rm.isConnected) rm.textContent = 'Remove' } }, 3500); return }
    removeArm = null; return act('remove', 'Invite removed');
  }
}
async function onSubmit(e) {
  if (!e.target.matches || !e.target.matches('#diform')) return;
  e.preventDefault();
  const f = e.target, b = f.querySelector('button[type=submit]');
  b.disabled = true;
  try {
    data = await D('add', { name: f.name.value, email: f.email.value, title: f.title.value, local: f.local.value, venue: f.venue.value, city: f.city.value, note: f.note.value, artists: f.artists.value });
    f.reset(); b.disabled = false;
    $('#dilist', el).innerHTML = listHtml();
    toast('Invited. Tap Email invite to send it.');
    const row = el.querySelector('.di'); if (row) row.scrollIntoView({ block: 'center', behavior: 'smooth' });
  } catch (x) { toast(x.message, true); b.disabled = false }
}

const css = document.createElement('style');
css.textContent = `
#djinvcard { margin-top: 14px; }
#djinvcard .dilist { display: grid; gap: 10px; margin-top: 14px; }
#djinvcard .di { padding: 12px; border-radius: var(--r); border: 1px solid var(--line2); background: var(--panel2); min-width: 0; word-break: break-word; }
#djinvcard .di .pill { margin-left: 4px; vertical-align: 2px; }
#djinvcard .dibk { color: var(--ok); }
#djinvcard .dia { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
#djinvcard .dia:empty { display: none; }
#djinvcard .dix { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px 14px; margin-top: 6px; }
#djinvcard .dix .linkish { font-size: 13px; }
#djinvcard .didel { color: var(--bad); margin-left: auto; }
#djinvcard .diform { margin-top: 16px; padding-top: 14px; border-top: 1px solid var(--line); }
#djinvcard .diform h3 { font-size: 20px; margin: 0 0 10px; }
`;
document.head.appendChild(css);

/* ---------- keep it in the DJs tab, under Your cut and Bring DJs in ---------- */
function sync() {
  const grid = location.hash === '#djs' ? $('#dv .panelgrid', app) : null;
  if (!grid) { if (el && el.isConnected) el.remove(); return }
  if (!el) { el = document.createElement('section'); el.id = 'djinvcard'; el.className = 'card'; el.addEventListener('click', onClick); el.addEventListener('submit', onSubmit); render() }
  if (el.previousElementSibling !== grid) { grid.after(el); load() }
}
let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; sync() }) }).observe(app, { childList: true, subtree: true });
window.addEventListener('hashchange', () => queueMicrotask(sync));
document.addEventListener('visibilitychange', () => { if (!document.hidden && el && el.isConnected) load() });
every(30000, () => { if (el && el.isConnected) return load() });
sync();
