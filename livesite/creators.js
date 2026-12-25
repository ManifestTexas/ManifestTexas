// Crowd cams, on a show's page (/admin#show/ID): invite people to film the show from their phone, see who's on, watch their cam, choose who can switch
// to crowd cams (everyone with a ticket, VIP only, or off), and see the tickets their fan links sold. Server: api/creator.js.
import { $, $$, api, esc, toast, copy, share, store, modal, every, billing, busy, VIP } from './common.js';
import { ic } from './icons.js';
import { ask, menu, plural, DOTS } from './sheets.js';
import { mount } from './whep.js';

const app = $('#app'), NL = String.fromCharCode(10), ANGLES = ['Crowd', 'Front row', 'Backstage', 'Green room', 'DJ booth', 'Outside', 'Other'], WHO = [['all', 'Everyone with a ticket'], ...(VIP ? [['vip', 'VIP only']] : []), ['off', 'Nobody']];
const C = (a, body = {}) => api('/api/creator', { a, ...body }, { headers: { authorization: 'Bearer ' + store.get('mtl:admin') } });
const showIdNow = () => { const m = /^#show[/]([A-Za-z0-9_-]+)$/.exec(location.hash); return m ? m[1] : null }, first = c => c.name.split(' ')[0];
let el = null, cur = null, data = null, timer = null;

// the invite, written for your own mail
function inviteMail(c) {
  const sh = data.show, name = billing(sh)[0] || 'the show', day = sh.startsAt ? new Date(sh.startsAt).toLocaleDateString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'short', day: 'numeric' }) : '';
  const lines = [`Hi ${first(c)},`, '', `You're on the crowd cam for ${name}${sh.venue ? ' at ' + sh.venue : ''}${day ? ' (' + day + ')' : ''}. Fans watching on Manifest Live can switch to your camera and see the night the way you do.`, '',
    'Open this link on the phone you will film with. It logs you in and sets up your camera in about two minutes:', c.link, '(Keep it to yourself. Anyone with it can stream as you.)', '', 'Your fan link. Tickets bought through it are credited to you:', c.refLink, '', 'Anthony Jones', 'Manifest Live'];
  return 'mailto:' + encodeURIComponent(c.email).replace('%40', '@') + '?subject=' + encodeURIComponent(`You're on the crowd cam: ${name}${day ? ', ' + day : ''}`) + '&body=' + encodeURIComponent(lines.join(NL));
}
const dur = sec => { sec = Math.round(sec || 0); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60); return h ? `${h} h ${String(m).padStart(2, '0')} min` : `${Math.max(1, m)} min` };
const status = c => c.rec && c.rec.parts && !c.live ? `Recorded, ${dur(c.rec.dur)}` : c.rec && c.rec.busy && !c.live ? 'The recording is being made' : c.live ? `On camera now, ${c.watching} watching` : c.setup ? 'Camera ready' : c.views ? 'Opened their invite' : 'Invited';
const row = c => `<div class='ln' data-id='${esc(c.id)}'><div class='g'><b>${esc(c.name)}</b><small class='${c.live ? 'ok' : ''}'>${esc([status(c), c.angle.toLowerCase(), c.on ? '' : 'hidden from fans'].filter(Boolean).join(', '))}</small>${c.clicks || c.tickets ? `<small>${plural(c.tickets, 'ticket')} from their link, ${plural(c.clicks, 'tap')}</small>` : ''}</div>
  ${c.live ? `<button type='button' class='btn sm' data-watch>${ic('play')}Watch</button>` : c.replays && c.replays.length ? `<button type='button' class='btn sm' data-replay>${ic('play')}Replay</button>` : data.canSend ? `<button type='button' class='btn sm' data-send>Send invite</button>` : `<a class='btn sm' href='${esc(inviteMail(c))}'>Email invite</a>`}<button type='button' class='btn ic1' data-more aria-haspopup='menu' aria-expanded='false' aria-label='More for ${esc(c.name)}'>${DOTS}</button></div>`;
const listHtml = () => { const L = data.cams || []; return L.length ? `<div class='lns' style='margin-top:16px'>${L.map(row).join('')}</div>` : '' };
function render() {
  if (!el) return;
  if (!data) { el.innerHTML = `<h2>Crowd cams</h2><div class='empty ld'></div>`; return }
  el.innerHTML = `<h2>Crowd cams</h2><p class='sub'>People film the show from their phone, and fans can switch to their camera. Each one gets a fan link that counts the tickets they sell.</p>${data.muxReady ? '' : `<p class='err'>Mux isn’t connected, so nobody can set up a camera yet.</p>`}
    <div id='cmbody'>${listHtml()}</div>
    <p class='lbl'>Who can switch to them</p><div class='chips'>${WHO.map(([v, l]) => `<button type='button' data-who='${v}' class='${data.setting === v ? 'on' : ''}' aria-pressed='${data.setting === v}'>${l}</button>`).join('')}</div>
    <p class='fine'>${data.webReady ? 'They can go live right from the page, or with Moblin, Larix or OBS.' : 'They use Moblin on an iPhone, or Larix on Android. To let them go live with no app at all, see Crowd cams with no app under <a href="#setup">Setup</a>.'}${data.show.status === 'ended' ? ' Cams from Moblin, Larix or OBS become replays for fans who keep the show.' : ''}</p>
    <details class='fold' style='margin-top:18px'><summary>Invite someone to film</summary><div class='in'><form id='cmform'><label class='field'><span>Name</span><input type='text' name='name' maxlength='60' required></label><label class='field'><span>Email</span><input type='email' name='email' maxlength='120' required></label>
      <div class='grid2'><label class='field'><span>Instagram or TikTok</span><input type='text' name='handle' maxlength='40' placeholder='@handle' autocapitalize='off'></label><label class='field'><span>Where they film</span><select name='angle'>${ANGLES.map(a => `<option>${a}</option>`).join('')}</select></label></div>
      <label class='field'><span>Sponsor on their cam (optional)</span><input type='text' name='sponsor' maxlength='40'></label><button class='btn sm primary'>Invite them and copy their link</button></form></div></details>`;
}
const sum = () => { const L = (data && data.cams) || [], n = L.filter(c => c.live).length; if (el) el.dataset.sum = n ? `${n} on now` : L.length ? plural(L.length, 'person', 'people') : '' };
// green room guests (stagehost.js) share the cams list: this card is only the crowd cams
const onlyCams = r => ({ ...r, cams: (r.cams || []).filter(c => c.role !== 'guest') });
async function load(full) {
  const id = cur;
  try { const r = await C('list', { showId: id }); if (id !== cur) return; const was = !data; data = onlyCams(r); sum(); const b = $('#cmbody', el); if (was || full || !b) render(); else { const h = listHtml(); if (b.dataset.h !== h) { b.dataset.h = h; b.innerHTML = h } } }
  catch (e) { if (id === cur && el && !data) el.innerHTML = `<h2>Crowd cams</h2><p class='err'>${esc(e.message)}</p>` }
}
function watchModal(c, srcs) {
  let tear = null; const L = srcs || [c.src], stop = () => { if (tear) { try { tear() } catch { } tear = null } };
  const show = (b, i) => { stop(); mount(b, L[i], { title: c.name }).then(t => { tear = t }).catch(e => { b.innerHTML = `<div class='empty'>${esc(e.message)}</div>` }) };
  modal(`<h2>${esc(c.name)}</h2><p class='steel'>${srcs ? 'The replay of this cam.' : 'What fans see when they switch to this cam.'}</p><div class='cmpv' id='cmpv' style='margin-top:16px'></div>${L.length > 1 ? `<div class='chips'>${L.map((x, i) => `<button type='button' class='${i ? '' : 'on'}' data-pt='${i}'>Part ${i + 1}, ${dur(x.dur)}</button>`).join('')}</div>` : ''}`, {
    onClose: stop, onOpen: m => { const b = m.querySelector('#cmpv'); show(b, 0); m.querySelectorAll('[data-pt]').forEach(x => x.addEventListener('click', () => { m.querySelectorAll('[data-pt]').forEach(y => y.classList.toggle('on', y === x)); show(b, +x.dataset.pt) })) }
  });
}
function onClick(e) {
  if (!data) return; const who = e.target.closest('[data-who]');
  if (who) {
    const v = who.dataset.who, was = data.setting, put = x => { data.setting = x; $$('[data-who]', el).forEach(b => { b.classList.toggle('on', b.dataset.who === x); b.setAttribute('aria-pressed', b.dataset.who === x) }) }; put(v);
    C('setting', { showId: cur, value: v }).then(() => toast(v === 'off' ? 'Crowd cams are off' : v === 'vip' ? 'Crowd cams are for VIP only' : 'Everyone with a ticket can switch cams')).catch(x => { put(was); toast(x.message, true) }); return;
  }
  const at = e.target.closest('.ln[data-id]'), c = at && (data.cams || []).find(x => x.id === at.dataset.id), b = e.target.closest('button'); if (!c || !b) return;
  const act = async (a, extra, msg) => { try { await C(a, { id: c.id, ...extra }); await load(); toast(msg) } catch (x) { toast(x.message, true) } };
  if (b.dataset.watch !== undefined) { if (c.src) watchModal(c); else toast('This cam is still connecting. Try again in a few seconds.'); return }
  if (b.dataset.replay !== undefined) return watchModal(c, c.replays);
  if (b.dataset.send !== undefined) { busy(b, true); return act('send', {}, 'Invite emailed to ' + c.email) }
  menu(b, [
    { i: 'qr', t: 'Their link as a QR code', s: 'They scan it with the phone they’ll film with', on: () => import('./setupqr.js').then(m => m.linkQR(c.fid || /booth/i.test(c.angle || '') ? 'booth' : 'cam', c.link, first(c), billing(data.show)[0])).catch(() => toast('The QR code didn’t load. Check your connection.', true)) },
    { i: 'share', t: 'Share their link', on: () => share(`Your crowd cam for ${billing(data.show)[0]}`, c.link) }, { i: 'link', t: 'Copy their link', on: () => copy(c.link, `Copied. Only send it to ${first(c)}`) }, { i: 'mail', t: 'Write the invite yourself', href: inviteMail(c) }, { i: 'ticket', t: 'Copy their fan link', s: 'Tickets from it count as theirs', on: () => copy(c.refLink, 'Fan link copied') },
    { i: c.on ? 'hidden' : 'eye', t: c.on ? 'Hide this cam from fans' : 'Show this cam to fans', on: () => act('update', { on: !c.on }, c.on ? 'Fans can’t see this cam' : 'Fans can see this cam') }, { i: 'repeat', t: 'Make a new link', s: 'The old link and its stream key stop working', on: () => act('reset', {}, 'New link made. Send them the new invite.') }, '-',
    { i: 'trash', t: 'Take them off this show', on: async () => { if (await ask({ title: `Take ${c.name} off this show?`, text: 'Their camera link stops working.', yes: 'Take them off', no: 'Keep them', kind: 'quiet' })) act('remove', {}, `${first(c)} is off this show`) } }
  ], { title: c.name });
}
async function onSubmit(e) {
  if (!e.target.matches('#cmform')) return; e.preventDefault(); const f = e.target, b = f.querySelector('.btn'); busy(b, true);
  try { const r = await C('add', { showId: cur, name: f.name.value, email: f.email.value, handle: f.handle.value, angle: f.angle.value, sponsor: f.sponsor.value }); data = onlyCams(r); sum(); render(); const c = (r.added && data.cams.find(x => x.id === r.added.id)) || data.cams[data.cams.length - 1]; if (c) copy(c.link, `${first(c)} is invited and their link is copied`) } catch (x) { toast(x.message, true); busy(b, false) }
}
// under the show's page as admin.js redraws; css/35-studio.css puts it in its place
function sync() {
  const id = showIdNow(), cr = $('#cr', app); if (!id || !cr) { if (el && el.isConnected) el.remove(); clearInterval(timer); timer = null; return }
  if (!el) { el = document.createElement('section'); el.id = 'camcard'; el.className = 'card'; el.addEventListener('click', onClick); el.addEventListener('submit', onSubmit) }
  if (cur !== id) { cur = id; data = null; render(); load() }
  const after = $('#repcard', app) || cr; if (el.previousElementSibling !== after || el.parentNode !== after.parentNode) after.after(el);
  if (!timer) timer = every(15000, () => { if (el.isConnected) return load() });
}
let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; sync() }) }).observe(app, { childList: true, subtree: false });
window.addEventListener('hashchange', () => queueMicrotask(sync));
document.addEventListener('visibilitychange', () => { if (!document.hidden && el && el.isConnected) load() });
sync();
