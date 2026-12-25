// Inviting an artist, on the control room's Channels page (/admin#djs, chanadmin.js): their link lets them in the moment they sign up, and their first
// show opens with the night, name and venue you set here. A collective or label gets its channel with everyone already on it.
//   mountInvites(el)   everyone invited and how far they got        inviteForm()   the sheet that makes a new invite
import { $, api, esc, toast, copy, share, store, every, modal, busy } from './common.js';
import { ic } from './icons.js';
import { ask, menu, DOTS } from './sheets.js';

const D = (a, body = {}) => api('/api/creator?x=djinv', { a, ...body }, { headers: { authorization: 'Bearer ' + store.get('mtl:admin') } });
const NL = String.fromCharCode(10), first = v => v.name.split(' ')[0];
let el = null, data = null;

function inviteMail(v) {
  const show = [v.title, v.when, v.venue].filter(Boolean).join(', ');
  if (v.artists) {   // a collective or label: the channel is set up with its artists on it
    const n = v.artists.length, t = ['Hi,', '', `Your ${v.name} channel on Manifest Live is ready to set up${n ? `, with ${n === 1 ? 'your artist' : `all ${n} of your artists`} already on it` : ''}. Open this link, pick a password, and you're approved right away:`, v.link, '', v.note || null, v.note ? '' : null, 'Then open Artists and send each artist their own private link. They add their photo and links, and it opens their stream booth for every show you put them on.', '', 'Anthony Jones', 'Manifest Live'].filter(x => x !== null);
    return 'mailto:' + encodeURIComponent(v.email).replace('%40', '@') + '?subject=' + encodeURIComponent(`Your ${v.name} channel on Manifest Live is ready`) + '&body=' + encodeURIComponent(t.join(NL));
  }
  const lines = [`Hi ${first(v)},`, '', `I'd like to book you for a live show on Manifest Live${show ? ': ' + show : ''}. Fans buy tickets and tip you while you play, and your share goes straight to your bank.`, '', v.note ? v.note : null, v.note ? '' : null,
    `Sign up with this link and you're approved right away. Your show details are already filled in:`, v.link, '', 'It works on your phone. Add it to your home screen and it opens like an app.', '', 'Anthony Jones', 'Manifest Live'].filter(x => x !== null);
  return 'mailto:' + encodeURIComponent(v.email).replace('%40', '@') + '?subject=' + encodeURIComponent(`You're invited to stream on Manifest Live${v.title ? ': ' + v.title : ''}`) + '&body=' + encodeURIComponent(lines.join(NL));
}
const day = iso => new Date(iso).toLocaleDateString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric' });
const far = v => v.booked.length ? 'Booked' : v.dj ? 'Signed up' + (v.dj.status === 'approved' ? '' : ', ' + v.dj.status) : v.views ? 'Opened it' : 'Not opened yet';
const row = v => `<div class='ln' data-id='${esc(v.id)}'><div class='g'><b>${esc(v.name)}</b><small>${esc([far(v), v.dj ? '@' + v.dj.handle : v.email].join(', '))}</small>
    ${v.booked.length ? `<small>${esc(v.booked.map(s => s.name + (s.startsAt ? ', ' + day(s.startsAt) : '')).join('. '))}</small>` : [v.title, v.when, v.venue].some(Boolean) ? `<small>${esc([v.title, v.when, v.venue].filter(Boolean).join(', '))}</small>` : ''}${v.artists ? `<small>With ${esc(v.artists.join(', '))}</small>` : ''}</div>
  ${v.booked.length ? `<a class='btn sm' href='#show/${esc(v.booked[0].id)}'>Their show</a>` : v.dj ? '' : data.canSend ? `<button type='button' class='btn sm' data-send>Send it</button>` : `<a class='btn sm' href='${esc(inviteMail(v))}'>Email it</a>`}<button type='button' class='btn ic1' data-more aria-haspopup='menu' aria-expanded='false' aria-label='More for ${esc(v.name)}'>${DOTS}</button></div>`;
function draw() {
  if (!el || !el.isConnected) return; const L = (data && data.invites) || [];
  el.innerHTML = `<h2>Artists you invited</h2>${L.length ? `<div class='lns'>${L.map(row).join('')}</div>` : `<p class='sub' style='margin:-6px 0 0'>Invite an artist by email and they’re in the moment they sign up, with their first show already filled in.</p>`}<button type='button' class='btn' data-new style='margin-top:16px'>${ic('plus')}Invite an artist</button>`;
}
const load = () => D('list').then(r => { data = r; for (const v of r.invites) v.when = String(v.when || '').replace(':00', ''); draw() }).catch(e => { if (el && !data) el.innerHTML = `<h2>Artists you invited</h2><p class='err'>${esc(e.message)}</p>` });
export function mountInvites(box) {
  el = box; if (data) draw(); else el.innerHTML = `<h2>Artists you invited</h2><div class='empty ld'></div>`; load();
  el.onclick = async e => {
    if (e.target.closest('[data-new]')) return inviteForm();
    const at = e.target.closest('.ln'), v = at && data.invites.find(x => x.id === at.dataset.id), b = e.target.closest('[data-send],[data-more]'); if (!v || !b) return;
    const act = async (a, msg) => { try { await D(a, { id: v.id }); await load(); toast(msg) } catch (x) { toast(x.message, true) } };
    if (b.dataset.send !== undefined) { busy(b, true); return act('send', 'Invite emailed to ' + v.email) }
    menu(b, [
      !v.dj && { i: 'link', t: 'Copy their link', on: () => copy(v.link, 'Invite link copied') }, !v.dj && { i: 'share', t: 'Share their link', on: () => share('Stream on Manifest Live', v.link) }, !v.dj && data.canSend && { i: 'mail', t: 'Write the email yourself', href: inviteMail(v) },
      !v.dj && { i: 'repeat', t: 'Make a new link', s: 'The old one stops working', on: () => act('reset', `New link made. Send it to ${first(v)}.`) }, !v.dj && '-',
      { i: 'trash', t: 'Take this off the list', on: async () => { if (await ask({ title: `Take ${v.name} off the list?`, text: v.dj ? 'Their channel stays as it is.' : 'Their invite link stops working.', yes: 'Take it off', no: 'Keep it', kind: 'quiet' })) act('remove', 'Done') } }
    ], { title: v.name });
  };
}
export function inviteForm() {
  modal(`<h2>Invite an artist</h2><p class='steel'>They’re in the moment they sign up through it. Their first show opens with what you put here.</p><form id='diform' style='margin-top:18px'>
      <label class='field'><span>Artist name</span><input type='text' name='name' maxlength='40' required></label><label class='field'><span>Email</span><input type='email' name='email' maxlength='120' required></label>
      <label class='field'><span>When their show starts, in Texas time (optional)</span><input type='datetime-local' name='local'></label>
      <details class='fold' style='margin-bottom:8px'><summary>More about it<small>Name, venue, a note</small></summary><div class='in'>
        <label class='field'><span>Show name</span><input type='text' name='title' maxlength='90' placeholder='Bass Sunday'></label>
        <div class='grid2'><label class='field'><span>Venue</span><input type='text' name='venue' maxlength='80' placeholder='From home, or a venue'></label><label class='field'><span>City</span><input type='text' name='city' maxlength='60' placeholder='Austin, TX'></label></div>
        <label class='field'><span>A note to them</span><textarea name='note' maxlength='400' rows='3' placeholder='Set length, what you’re paying, anything they should know'></textarea></label>
        <label class='field'><span>A collective or label? Its artists, one per line</span><textarea name='artists' maxlength='1500' rows='3' placeholder='Artist name, what they do'></textarea><small>One channel with everyone on it. Each artist gets their own page and private link.</small></label></div></details>
      <div class='acts'><button class='btn primary'>Make their invite</button></div><p class='err' role='alert'></p></form>`, {
    onOpen: (sh, close) => sh.querySelector('#diform').addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target, b = f.querySelector('.btn.primary'), body = {}; for (const k of ['name', 'email', 'title', 'local', 'venue', 'city', 'note', 'artists']) body[k] = f[k].value; busy(b, true);
      try { data = await D('add', body); close(); draw(); const v = data.invites.find(x => x.email === body.email.trim().toLowerCase() && !x.dj); if (v) await copy(v.link, `${v.name} is invited and the link is copied. Email it from the list.`); if (el && el.isConnected) el.scrollIntoView({ block: 'center' }) } catch (x) { f.querySelector('.err').textContent = x.message; busy(b, false) }
    })
  });
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && el && el.isConnected) load() });
every(30000, () => { if (el && el.isConnected && !document.querySelector('.modal, .mnu')) return load() });
