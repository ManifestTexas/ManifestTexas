// Recording email, on each show's page (/admin#show/ID and /studio#show/ID): tick who gets the recording when the show
// ends (the artist, their managers and agents, VIP ticket holders, fans who kept the show) and add any other emails.
// The artist and team get the MP4; fans get a link to their own ticket, where they can watch and download it.
// If Resend's daily limit cuts a send short, the status line says when the rest go out (lib/recmail.js sends them).
// Sits under the other show cards (after host2.js's card), so admin.js does not change.
import { $, api, esc, toast, store, busy, every } from './common.js';

const app = $('#app');
const STUDIO = location.pathname.startsWith('/studio');
const R = body => api('/api/recmail', body, { headers: { authorization: 'Bearer ' + store.get(STUDIO ? 'mtl:dj' : 'mtl:admin') } });
const showIdNow = () => { const m = /^#show[/]([A-Za-z0-9_-]+)$/.exec(location.hash); return m ? m[1] : null };
const day = at => new Date(at).toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' CT';
const people = n => n === 1 ? '1 person' : `${n} people`;
let el = null, cur = null, data = null, err = '', timer = null;

const css = document.createElement('style');
css.textContent = `
#recmail { margin-top: 14px; }
#recmail .rmgroups { display: grid; gap: 8px; margin: 14px 0 0; }
#recmail .rmg { display: flex; align-items: center; gap: 12px; min-height: 52px; padding: 10px 12px; border-radius: var(--r); border: 1px solid var(--line2); background: var(--panel2); cursor: pointer; }
#recmail .rmg input { width: 22px; height: 22px; margin: 0; flex: none; accent-color: var(--gold, var(--gold)); }
#recmail .rmg span { flex: 1 1 auto; min-width: 0; font-size: 15px; line-height: 1.3; }
#recmail .rmg small { display: block; color: var(--steel); font-size: 12.5px; }
#recmail .rmg b { flex: none; min-width: 34px; padding: 4px 9px; border-radius: 2px; background: var(--panel); border: 1px solid var(--line); text-align: center; font-size: 13px; }
#recmail .rmg.off { opacity: .6; }
#recmail .rmextra { margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--line); }
#recmail .rmextra textarea { width: 100%; min-height: 76px; resize: vertical; box-sizing: border-box; }
#recmail .rmrow { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin-top: 8px; }
#recmail .rmrow .fine { flex: 1 1 180px; margin: 0; }
#recmail .rmrow .btn { flex: none; min-height: 44px; }
#recmail .rmsend { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 12px; margin-top: 14px; padding: 12px; border-radius: var(--r); border: 1px solid var(--line); background: var(--panel2); }
#recmail .rmsend p { flex: 1 1 200px; margin: 0; font-size: 14px; line-height: 1.4; min-width: 0; }
#recmail .rmsend p .fine { display: block; margin-top: 4px; }
#recmail .rmsend .btn { flex: none; min-height: 44px; }
#recmail .rmtotal { margin: 10px 0 0; font-size: 13px; color: var(--steel); }
`;
document.head.appendChild(css);

function render() {
  if (!el) return;
  if (!data) { el.innerHTML = `<h2 style='margin:0'>Recording email</h2>${err ? `<p class='err'>${esc(err)}</p>` : `<div class='empty ld'>Loading…</div>`}`; return }
  const d = data, c = d.conf, n = d.counts, lock = d.edit ? '' : 'disabled';
  const row = (k, title, sub, count) => `<label class='rmg${c[k] ? '' : ' off'}'><input type='checkbox' data-k='${k}' ${c[k] ? 'checked' : ''} ${lock}><span>${title}<small>${sub}</small></span><b>${count}</b></label>`;
  const groups = [
    d.owner ? row('artist', 'The artist', 'Gets the full-quality MP4 to post or keep', n.artist) : '',
    d.owner ? row('team', 'Managers & agents', n.team ? 'Everyone on the artist’s team who has joined' : 'Nobody on the artist’s team has joined yet', n.team) : '',
    row('vip', 'VIP ticket holders', 'Get a link to their ticket to watch and download', n.vip),
    row('keep', 'Fans who kept the show', 'Bought Keep the show: same link to their ticket', n.keep)
  ].join('');
  const total = (c.artist ? n.artist : 0) + (c.team ? n.team : 0) + (c.vip ? n.vip : 0) + (c.keep ? n.keep : 0) + n.extra + n.copy;
  const noMail = !d.mail ? `<p class='err' style='margin:10px 0 0'>${STUDIO ? 'Email isn’t switched on yet, so nothing sends. Manifest Texas is setting it up.' : 'Email isn’t connected yet, so nothing sends. Connect Resend on the Setup tab.'}</p>` : '';
  const q = d.sent && d.sent.queued, later = q ? (d.sent.why === 'monthly' ? 'once Resend’s monthly limit resets' : `around ${esc(day(d.sent.next))}, when Resend’s daily limit resets`) : '';
  const status = q ? `Sent to ${people(d.sent.n)} so far. ${q === 1 ? 'The last one goes' : `The other ${q} go`} out by themselves ${later}.${STUDIO ? '' : ' <span class=\'fine\'>Resend’s free plan sends 100 emails a day; its $20 plan has no daily limit.</span>'}`
    : d.sent ? `Sent to ${people(d.sent.n)} on ${esc(day(d.sent.at))}.`
    : d.recording ? 'The recording is ready.'
    : d.ended ? 'Waiting for the recording. It’s usually ready a few minutes after the show ends, then it sends by itself.'
    : 'Sends by itself a few minutes after the show ends.';
  const canSend = d.mail && d.recording && d.edit && !q;   // while fans are waiting on the limit, sending again would only repeat the first ones
  el.innerHTML = `<h2 style='margin:0'>Recording email</h2>
    <p class='steel small' style='margin:6px 0 0'>When the show ends, the recording goes out to everyone ticked here, one email each, so nobody sees anyone else’s address. The artist, team and extra emails get the MP4 download (the link works for 30 days). Fans get their own ticket link, never the raw file.</p>
    ${noMail}
    <div class='rmgroups'>${groups}</div>
    <form class='rmextra' data-extra>
      <label class='field' style='margin:0'><span>Also send the MP4 to</span>
        <textarea name='extra' rows='3' maxlength='2000' placeholder='venue@example.com, videographer@example.com' autocapitalize='off' autocorrect='off' spellcheck='false' ${lock}>${esc(c.extra.join(', '))}</textarea></label>
      <div class='rmrow'><p class='fine'>The venue, a videographer, anyone. Up to ${d.max}, separated by commas.</p>${d.edit ? `<button class='btn' type='submit'>Save emails</button>` : ''}</div>
    </form>
    <p class='rmtotal'>Right now that’s ${people(total)}.${!d.edit ? ' Only the artist can change who gets it.' : ''}</p>
    <div class='rmsend'><p>${status}</p>${canSend ? `<button class='btn primary' type='button' data-send>${d.sent ? 'Send it again' : 'Send it now'}</button>` : ''}</div>`;
}

async function load() {
  const id = cur;
  try { const r = await R({ a: 'get', id }); if (id === cur) { data = r; err = '' } }
  catch (e) { if (id === cur && !data) err = e.message }
  if (id === cur && !el.contains(document.activeElement)) render();
}

async function save(patch, btn) {
  const c = { ...data.conf, ...patch };
  busy(btn, true, 'Saving…');
  try { data = await R({ a: 'set', id: cur, ...c, extra: Array.isArray(c.extra) ? c.extra.join(',') : c.extra }); render(); toast('Saved') }
  catch (e) { toast(e.message, true); if (!('extra' in patch)) render() }
  finally { busy(btn, false) }
}

function onChange(e) {
  const box = e.target.closest('input[data-k]');
  if (box && data) save({ [box.dataset.k]: box.checked });
}
function onSubmit(e) {
  if (!e.target.matches('[data-extra]')) return;
  e.preventDefault();
  save({ extra: e.target.extra.value }, e.target.querySelector('button'));
}
async function onClick(e) {
  const b = e.target.closest('[data-send]');
  if (!b || !data) return;
  const c = data.conf, n = data.counts;
  const total = (c.artist ? n.artist : 0) + (c.team ? n.team : 0) + (c.vip ? n.vip : 0) + (c.keep ? n.keep : 0) + n.extra + n.copy;
  if (!total) return toast('Tick someone to send it to first.', true);
  if (!confirm(`Email the recording to ${people(total)} now?`)) return;
  busy(b, true, 'Sending…');
  try { const r = await R({ a: 'send', id: cur }); data = r; render(); toast(r.sent && r.sent.queued ? `Sent to ${people(r.sent.n)}. ${r.sent.queued === 1 ? 'The last one goes' : `The other ${r.sent.queued} go`} out when Resend’s limit resets.` : `Sent to ${people(r.sent ? r.sent.n : total)}`) }
  catch (e2) { toast(e2.message, true); busy(b, false) }
}

/* ---------- keep it under the other show cards as admin.js redraws ---------- */
function sync() {
  const id = showIdNow(), cr = $('#cr', app);
  if (!id || !cr) { if (el && el.isConnected) el.remove(); clearInterval(timer); timer = null; return }
  if (!el) { el = document.createElement('section'); el.id = 'recmail'; el.className = 'card'; el.addEventListener('change', onChange); el.addEventListener('submit', onSubmit); el.addEventListener('click', onClick) }
  if (cur !== id) { cur = id; data = null; err = ''; render(); load() }
  const after = $('#xhost', app) || $('#vpshow', app) || $('#keepcard2', app) || $('#camcard', app) || $('#repcard', app) || cr;
  if (el.previousElementSibling !== after || el.parentNode !== after.parentNode) after.after(el);
  if (!timer) timer = every(60000, () => { if (el.isConnected && el.offsetParent) return load() });   // only while its tab is open
}
let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; sync() }) }).observe(app, { childList: true, subtree: true });
window.addEventListener('hashchange', () => queueMicrotask(sync));
window.addEventListener('mtl:crtab', () => { if (el && el.isConnected && el.offsetParent && cur) load() });   // fresh when you open its tab
sync();
