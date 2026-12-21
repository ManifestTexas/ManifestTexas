// Creator cams, on each show's control room page (/admin#show/ID): invite a content creator by email, see who is live,
// watch their cam, choose who can switch to crowd cams (everyone with a ticket, VIP only, or off), and see tickets from their fan links.
// Sits under the control room the way reports.js does, so admin.js does not change.
import { $, $$, api, esc, toast, copy, share, store, modal, every, billing } from './common.js';
import { ic } from './icons.js';
import { mount } from './whep.js';

const app = $('#app');
const auth = () => ({ headers: { authorization: 'Bearer ' + store.get('mtl:admin') } });
const C = (a, body = {}) => api('/api/creator', { a, ...body }, auth());
const NL = String.fromCharCode(10);
const ANGLES = ['Crowd', 'Front row', 'Backstage', 'Green room', 'VIP area', 'DJ booth', 'Outside', 'Other'];
const WHO = [['all', 'Everyone with a ticket'], ['vip', 'VIP only'], ['off', 'Off']];
const showIdNow = () => { const m = /^#show[/]([A-Za-z0-9_-]+)$/.exec(location.hash); return m ? m[1] : null };

let el = null, cur = null, data = null, busy = false, removeArm = null, timer = null;

/* ---------- the invite, written for their Mail app ---------- */
function inviteMail(c) {
  const sh = data.show, name = billing(sh)[0] || 'the show';
  const day = sh.startsAt ? new Date(sh.startsAt).toLocaleDateString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'short', day: 'numeric' }) : '';
  const lines = [
    `Hi ${c.name.split(' ')[0]},`, '',
    `You're on the crowd cam for ${name}${sh.venue ? ' at ' + sh.venue : ''}${day ? ' (' + day + ')' : ''}. Fans watching on Manifest Texas Live can switch to your camera and see the night the way you do.`, '',
    'Open this link on the phone you will film with. It logs you in and sets up your camera in about two minutes:', c.link,
    '(Keep it to yourself. Anyone with it can stream as you.)', '',
    'Your fan link. Tickets bought through it are credited to you:', c.refLink, '',
    'Anthony Jones', 'Manifest Texas Live'
  ];
  const subj = `You're on the crowd cam · ${name}${day ? ' · ' + day : ''}`;
  return 'mailto:' + encodeURIComponent(c.email).replace('%40', '@') + '?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(lines.join(NL));
}

/* ---------- drawing ---------- */
const dur = sec => { sec = Math.round(sec || 0); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60); return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${Math.max(1, m)} min` };
function statusPill(c) {
  if (c.rec && c.rec.parts && !c.live) return `<span class='pill ok'>Recorded · ${dur(c.rec.dur)}${c.rec.parts > 1 ? ' · ' + c.rec.parts + ' parts' : ''}</span>`;
  if (c.rec && c.rec.busy && !c.live) return `<span class='pill'>Recording processing</span>`;
  if (c.live) return `<span class='pill live'>Live${c.via === 'web' ? ' in app' : ''} · ${c.watching} watching</span>`;
  if (c.setup) return `<span class='pill ok'>Camera ready</span>`;
  if (c.views) return `<span class='pill'>Opened invite</span>`;
  return `<span class='pill'>Invited</span>`;
}
function rowHtml(c) {
  const bits = [c.email, c.handle ? '@' + c.handle : '', c.sponsor ? 'presented by ' + c.sponsor : ''].filter(Boolean).join(' · ');
  return `<div class='cm${c.live ? ' islive' : ''}' data-id='${esc(c.id)}'>
    <div class='cmh'><div class='grow'><b>${esc(c.name)}</b> <span class='pill'>${esc(c.angle)}</span> ${statusPill(c)}
      <div class='small steel'>${esc(bits)}</div>
      <div class='fine'>Link taps ${c.clicks} · Tickets ${c.tickets}${c.vip ? ' (' + c.vip + ' VIP)' : ''} · Peak watching ${c.peak}${c.sent ? ' · invite emailed' : ''}</div></div></div>
    <label class='check cmon'><input type='checkbox' data-on ${c.on ? 'checked' : ''}><span>Show this cam to fans</span></label>
    <div class='cma'>
      ${c.live ? `<button class='btn sm live' type='button' data-watch>${ic('play')}Watch</button>` : ''}
      ${!c.live && c.replays && c.replays.length ? `<button class='btn sm' type='button' data-replay>${ic('play')}Replay</button>` : ''}
      <a class='btn sm primary' href='${esc(inviteMail(c))}' data-mail>Email invite</a>
      ${data.canSend ? `<button class='btn sm' type='button' data-send>Send now</button>` : ''}
      <button class='btn sm' type='button' data-share>Share invite</button>
      <button class='btn sm ghost' type='button' data-copy>Copy invite link</button>
      <button class='btn sm' type='button' data-camqr aria-label='QR code for ${esc(c.name)}'>QR code</button>
    </div>
    <div class='cmx'><button type='button' class='linkish' data-ref>Copy their fan link</button><button type='button' class='linkish' data-reset>New invite link</button><button type='button' class='linkish cmdel' data-remove>${removeArm === c.id ? 'Tap again to remove ' + esc(c.name.split(' ')[0]) : 'Remove'}</button></div>
  </div>`;
}
function listHtml() {
  const cams = data.cams || [];
  const live = cams.filter(c => c.live).length;
  return `<div class='cmnums'><div><b>${live}</b><span>Live now</span></div><div><b>${cams.reduce((n, c) => n + c.watching, 0)}</b><span>Watching cams</span></div><div><b>${cams.reduce((n, c) => n + c.tickets, 0)}</b><span>Tickets from links</span></div></div>
    <div class='cmlist'>${cams.map(rowHtml).join('') || `<p class='muted small' style='margin:4px 0 0'>No creators yet. Invite one below.</p>`}</div>`;
}
function render() {
  if (!el) return;
  if (!data) { el.innerHTML = `<h2>Creator cams</h2><div class='empty ld'>Loading…</div>`; return }
  el.innerHTML = `<h2 style='margin:0'>Creator cams</h2>
    <p class='steel small' style='margin:6px 0 0'>Invite creators to film the show from their phone. Ticket holders can switch to their camera in the app, and each creator gets a fan link that tracks the tickets they sell.</p>
    ${data.muxReady ? '' : `<p class='err'>Mux is not connected, so creators can't set up a camera yet.</p>`}
    <div class='cmwho'><span>Who can switch to crowd cams</span><div class='chips'>${WHO.map(([v, l]) => `<button type='button' data-who='${v}' class='${data.setting === v ? 'on' : ''}'>${l}</button>`).join('')}</div></div>
    ${data.webReady ? `<p class='fine' style='margin:10px 0 0'>Creators can go live straight from the app (no extra app needed), or with Moblin, Larix or OBS.</p>`
      : `<details class='cmweb'><summary>Let creators go live with no extra app</summary><p class='small steel'>Right now creators use Moblin (iPhone) or Larix (Android). To turn on the in-app camera, which works on any phone with nothing to install:</p>
        <ol class='small steel'><li>In your Cloudflare account, open <b>Stream</b> and turn it on.</li><li>Go to <b>My Profile → API Tokens → Create Token</b>, with permission <b>Account · Stream · Edit</b>.</li><li>In Vercel, add <code>CLOUDFLARE_ACCOUNT_ID</code> and <code>CLOUDFLARE_STREAM_TOKEN</code> to this project, then redeploy.</li></ol></details>`}
    ${data.show.status === 'ended' ? `<p class='fine' style='margin:10px 0 0'>After the show, each cam from Moblin, Larix or OBS becomes a crowd cam replay. Fans see them with Keep the show or VIP.</p>` : ''}
    <div id='cmbody'>${listHtml()}</div>
    <form id='cmform' class='cmform'>
      <h3>Invite a creator</h3>
      <div class='grid2'><label class='field'><span>Name</span><input type='text' name='name' maxlength='60' placeholder='Full name' required></label>
        <label class='field'><span>Email</span><input type='email' name='email' maxlength='120' placeholder='Email' required></label></div>
      <div class='grid2'><label class='field'><span>Instagram or TikTok</span><input type='text' name='handle' maxlength='40' placeholder='@handle' autocapitalize='off'></label>
        <label class='field'><span>Where they film</span><select name='angle'>${ANGLES.map(a => `<option>${a}</option>`).join('')}</select></label></div>
      <label class='field'><span>Presented by (optional sponsor)</span><input type='text' name='sponsor' maxlength='40' placeholder='Sponsor name on their cam'></label>
      <button class='btn primary block' type='submit'>Invite and get their link</button>
      <p class='fine' style='margin:8px 0 0'>${data.canSend ? 'Send now emails the invite from the site.' : 'Email invite opens your Mail app with their login link and fan link filled in. Tap send.'}</p>
    </form>`;
}
function paintList() { const b = $('#cmbody', el); if (b && data) b.innerHTML = listHtml() }
// green room guests (stagehost.js) share the cams list: this card is only the crowd cams
const onlyCams = r => ({ ...r, cams: (r.cams || []).filter(c => c.role !== 'guest') });
async function load(full) {
  const id = cur;
  try {
    const r = await C('list', { showId: id });
    if (id !== cur) return;
    const first = !data;
    data = onlyCams(r);
    if (first || full) render(); else paintList();
  } catch (e) { if (id === cur && el && !data) el.innerHTML = `<h2>Creator cams</h2><p class='err'>${esc(e.message)}</p>` }
}

/* ---------- actions ---------- */
function watchModal(c, srcs) {
  let tear = null;
  const list = srcs || [c.src];
  const parts = list.length > 1 ? `<div class='row' style='gap:6px;margin-top:8px'>${list.map((x, i) => `<button class='btn sm${i ? '' : ' on'}' type='button' data-pt='${i}'>Part ${i + 1} · ${dur(x.dur)}</button>`).join('')}</div>` : '';
  const show = (b, i) => { if (tear) { try { tear() } catch { } tear = null } mount(b, list[i], { title: c.name }).then(t => { tear = t }).catch(e => { b.innerHTML = `<div class='empty'>${esc(e.message)}</div>` }) };
  const close = modal(`<h3 style='font-size:24px;margin-bottom:10px'>${esc(c.name)} · ${esc(c.angle)}</h3><div class='cmpv' id='cmpv'></div>${parts}<p class='fine' style='margin-top:8px'>${srcs ? 'The replay of this cam.' : 'What fans see when they switch to this cam.'}</p>`, {
    onOpen: m => {
      const b = m.querySelector('#cmpv'); show(b, 0);
      m.querySelectorAll('[data-pt]').forEach(x => x.addEventListener('click', () => { m.querySelectorAll('[data-pt]').forEach(y => y.classList.toggle('on', y === x)); show(b, +x.dataset.pt) }));
    }
  });
  const stop = new MutationObserver(() => { if (!$('#cmpv')) { if (tear) try { tear() } catch { } stop.disconnect() } });
  stop.observe(document.body, { childList: true });
  return close;
}
function onClick(e) {
  if (!el || !el.contains(e.target) || !data) return;
  const who = e.target.closest('[data-who]');
  if (who) {
    const v = who.dataset.who, was = data.setting;
    data.setting = v; $$('[data-who]', el).forEach(b => b.classList.toggle('on', b.dataset.who === v));
    C('setting', { showId: cur, value: v }).then(() => toast(v === 'off' ? 'Crowd cams are off' : v === 'vip' ? 'Crowd cams are VIP only' : 'Everyone with a ticket can switch cams'))
      .catch(x => { data.setting = was; $$('[data-who]', el).forEach(b => b.classList.toggle('on', b.dataset.who === was)); toast(x.message, true) });
    return;
  }
  const row = e.target.closest('.cm'); if (!row) return;
  const c = (data.cams || []).find(x => x.id === row.dataset.id); if (!c) return;
  if (e.target.closest('[data-watch]')) { if (c.src) watchModal(c); else toast('This cam is still connecting. Try again in a few seconds.'); return }
  if (e.target.closest('[data-replay]')) { watchModal(c, c.replays); return }
  if (e.target.closest('[data-copy]')) { copy(c.link, 'Invite link copied. Only send it to ' + c.name.split(' ')[0]); return }
  if (e.target.closest('[data-share]')) { share(`Your crowd cam login · ${billing(data.show)[0]}`, c.link); return }
  if (e.target.closest('[data-camqr]')) {   // their link as a code they scan with the phone they'll film or stream from (setupqr.js)
    import('./setupqr.js').then(m => m.linkQR(c.fid || /booth/i.test(c.angle || '') ? 'booth' : 'cam', c.link, c.name.split(' ')[0], billing(data.show)[0])).catch(() => toast('The QR code could not open. Check your connection.', true));
    return;
  }
  if (e.target.closest('[data-ref]')) { copy(c.refLink, 'Fan link copied'); return }
  if (e.target.closest('[data-mail]')) return;
  const act = async (a, extra, msg) => { if (busy) return; busy = true; try { await C(a, { id: c.id, ...extra }); await load(); if (msg) toast(msg) } catch (x) { toast(x.message, true) } busy = false };
  if (e.target.closest('[data-send]')) return act('send', {}, 'Invite emailed to ' + c.email);
  if (e.target.closest('[data-reset]')) return act('reset', {}, 'New link made. Their old link and stream key stopped working. Send them the new invite.');
  const rm = e.target.closest('[data-remove]');
  if (rm) {
    if (removeArm !== c.id) { removeArm = c.id; rm.textContent = 'Tap again to remove ' + c.name.split(' ')[0]; setTimeout(() => { if (removeArm === c.id) { removeArm = null; if (rm.isConnected) rm.textContent = 'Remove' } }, 3500); return }
    removeArm = null; return act('remove', {}, c.name.split(' ')[0] + ' was removed and their camera link stopped working');
  }
}
function onChange(e) {
  if (!el || !el.contains(e.target) || !e.target.matches('[data-on]')) return;
  const row = e.target.closest('.cm'), on = e.target.checked;
  C('update', { id: row.dataset.id, on }).then(() => { toast(on ? 'Fans can see this cam' : 'This cam is hidden from fans'); load() }).catch(x => { e.target.checked = !on; toast(x.message, true) });
}
async function onSubmit(e) {
  if (!e.target.matches || !e.target.matches('#cmform')) return;
  e.preventDefault();
  const f = e.target, b = f.querySelector('button[type=submit]');
  b.disabled = true;
  try {
    const r = await C('add', { showId: cur, name: f.name.value, email: f.email.value, handle: f.handle.value, angle: f.angle.value, sponsor: f.sponsor.value });
    data = onlyCams(r);
    render();
    const c = (r.added && data.cams.find(x => x.id === r.added.id)) || data.cams[data.cams.length - 1];
    toast('Invited. Tap Email invite to send ' + (c ? c.name.split(' ')[0] : 'them') + ' their link.');
    const row = c && el.querySelector(`.cm[data-id='${c.id}']`); if (row) row.scrollIntoView({ block: 'center', behavior: 'smooth' });
  } catch (x) { toast(x.message, true); b.disabled = false }
}

/* ---------- styles ---------- */
const css = document.createElement('style');
css.textContent = `
#camcard { margin-top: 14px; }
#camcard .cmwho { margin: 14px 0 4px; }
#camcard .cmwho > span { display: block; font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--steel); margin-bottom: 8px; }
#camcard .chips { display: flex; flex-wrap: wrap; gap: 8px; }
#camcard .cmnums { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 14px 0; }
#camcard .cmnums div { padding: 10px 12px; border-radius: var(--r); background: var(--panel2); border: 1px solid var(--line); min-width: 0; }
#camcard .cmnums b { display: block; font: 400 28px/1 var(--display); }
#camcard .cmnums span { display: block; margin-top: 4px; font-size: 11px; line-height: 1.3; letter-spacing: .06em; text-transform: uppercase; color: var(--steel); }
#camcard .cmlist { display: grid; gap: 10px; }
#camcard .cm { padding: 12px; border-radius: var(--r); border: 1px solid var(--line2); background: var(--panel2); }
#camcard .cm.islive { border-color: var(--live); box-shadow: 0 0 0 1px var(--live); }
#camcard .cmh .grow { min-width: 0; word-break: break-word; }
#camcard .cmh .pill { margin: 2px 0 0 4px; vertical-align: 2px; }
#camcard .cmon { margin: 10px 0 8px; }
#camcard .cma { display: flex; flex-wrap: wrap; gap: 8px; }
#camcard .cmx { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px 14px; margin-top: 8px; }
#camcard .cmx .linkish { font-size: 13px; }
#camcard .cmdel { color: var(--bad); }
#camcard .cmform { margin-top: 16px; padding-top: 14px; border-top: 1px solid var(--line); }
#camcard .cmform h3 { font-size: 20px; margin: 0 0 10px; }
.cmpv { position: relative; aspect-ratio: 16/9; border-radius: var(--r); overflow: hidden; background: #000; }
.cmpv mux-player, .cmpv video { width: 100%; height: 100%; --media-object-fit: contain; object-fit: contain; }
#camcard .cmweb { margin-top: 12px; padding: 10px 12px; border-radius: var(--r); border: 1px dashed var(--line2); }
#camcard .cmweb summary { cursor: pointer; font-weight: 700; font-size: 14px; }
#camcard .cmweb ol { margin: 8px 0 0; padding-left: 20px; display: grid; gap: 6px; }
`;
document.head.appendChild(css);

/* ---------- keep it under the ticket count reports as admin.js redraws ---------- */
function sync() {
  const id = showIdNow(), cr = $('#cr', app);
  if (!id || !cr) { if (el && el.isConnected) el.remove(); clearInterval(timer); timer = null; return }
  if (!el) { el = document.createElement('section'); el.id = 'camcard'; el.className = 'card'; el.addEventListener('click', onClick); el.addEventListener('change', onChange); el.addEventListener('submit', onSubmit) }
  if (cur !== id) { cur = id; data = null; render(); load() }
  const after = $('#repcard', app) || cr;
  if (el.previousElementSibling !== after || el.parentNode !== after.parentNode) after.after(el);
  if (!timer) timer = every(15000, () => { if (el.isConnected) return load() });
}
let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; sync() }) }).observe(app, { childList: true, subtree: false });
window.addEventListener('hashchange', () => queueMicrotask(sync));
document.addEventListener('visibilitychange', () => { if (!document.hidden && el && el.isConnected) load() });
sync();
