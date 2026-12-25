// The recording email, on a show's page (/admin#show/ID and /studio#show/ID, Post-show): pick who gets the recording when the show ends (the artist,
// their managers and agents, VIP, fans who kept the show) and add any other emails. The artist and team get the MP4; fans get a link to their own
// ticket, where they can watch and download it. If the mail service's daily limit cuts a send short, it says when the rest go out. Server: api/recmail.js.
import { $, api, esc, toast, store, busy, every, VIP } from './common.js';
import { ask, plural } from './sheets.js';

const app = $('#app'), STUDIO = location.pathname.startsWith('/studio'), people = n => plural(n, 'person', 'people');
const R = body => api('/api/recmail', body, { headers: { authorization: 'Bearer ' + store.get(STUDIO ? 'mtl:dj' : 'mtl:admin') } });
const showIdNow = () => { const m = /^#show[/]([A-Za-z0-9_-]+)$/.exec(location.hash); return m ? m[1] : null };
const day = at => new Date(at).toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
let el = null, cur = null, data = null, err = '', timer = null;
const total = () => { const c = data.conf, n = data.counts; return (c.artist ? n.artist : 0) + (c.team ? n.team : 0) + (c.vip ? n.vip : 0) + (c.keep ? n.keep : 0) + n.extra + n.copy };

function render() {
  if (!el) return;
  if (!data) { el.innerHTML = `<h2>Email the recording</h2>${err ? `<p class='err'>${esc(err)}</p>` : `<div class='empty ld'></div>`}`; return }
  const d = data, c = d.conf, n = d.counts, lock = d.edit ? '' : 'disabled', open = $('details', el) && $('details', el).open;
  const row = (k, title, sub, count) => `<label class='check'><input type='checkbox' data-k='${k}' ${c[k] ? 'checked' : ''} ${lock}> <span>${title}${count ? `, ${count}` : ''}<small>${sub}</small></span></label>`;
  const q = d.sent && d.sent.queued, later = q ? (d.sent.why === 'monthly' ? 'when the month’s mail limit resets' : `around ${esc(day(d.sent.next))}`) : '';
  const status = q ? `Sent to ${people(d.sent.n)} so far. ${q === 1 ? 'The last one goes' : `The other ${q} go`} out by themselves ${later}.` : d.sent ? `Sent to ${people(d.sent.n)} on ${esc(day(d.sent.at))}.` : d.recording ? 'The recording is ready.' : d.ended ? 'The recording is usually ready a few minutes after the show ends. Then this goes out by itself.' : 'It goes out by itself a few minutes after the show ends.';
  const canSend = d.mail && d.recording && d.edit && !q;   // while fans are waiting on the limit, sending again would only repeat the first ones
  el.innerHTML = `<h2>Email the recording</h2><p class='sub'>${status} Right now that’s ${people(total())}, one email each.${d.edit ? '' : ' Only the artist can change who gets it.'}</p>
    ${d.mail ? '' : `<p class='sub hot'>${STUDIO ? 'Email isn’t switched on yet, so nothing sends. Manifest is setting it up.' : 'The site can’t send email yet, so nothing goes out. Turn it on under <a href="#setup">Setup</a>.'}</p>`}
    <div style='margin-top:12px'>${d.owner ? row('artist', 'The artist', 'Gets the full-quality video to post or keep', n.artist) + row('team', 'Their managers and agents', n.team ? 'Everyone on the team who has joined' : 'Nobody on the team has joined yet', n.team) : ''}${VIP || n.vip ? row('vip', 'VIP ticket holders', 'Get a link to their ticket, to watch and download', n.vip) : ''}${row('keep', 'Fans who kept the show', 'The same link to their ticket', n.keep)}</div>
    <details class='fold' style='margin-top:18px'${open ? ' open' : ''}><summary>Someone else too<small>${c.extra.length ? people(c.extra.length) : 'The venue, a videographer'}</small></summary><div class='in'><form data-extra><label class='field'><span>Their emails</span><textarea name='extra' rows='3' maxlength='2000' placeholder='venue@example.com, videographer@example.com' autocapitalize='off' autocorrect='off' spellcheck='false' ${lock}>${esc(c.extra.join(', '))}</textarea><small>Up to ${d.max}, separated by commas. They get the full video, with a link that works for 30 days.</small></label>${d.edit ? `<button class='btn sm primary'>Save the emails</button>` : ''}</form></div></details>
    ${canSend ? `<button class='btn' type='button' data-send style='margin-top:18px'>${d.sent ? 'Send it again' : 'Send it now'}</button>` : ''}`;
}
async function load() {
  const id = cur; try { const r = await R({ a: 'get', id }); if (id === cur) { data = r; err = '' } } catch (e) { if (id === cur && !data) err = e.message }
  if (id === cur && !el.contains(document.activeElement)) render();
}
async function save(patch, btn) {
  const c = { ...data.conf, ...patch }; busy(btn, true, 'Saving…');
  try { data = await R({ a: 'set', id: cur, ...c, extra: Array.isArray(c.extra) ? c.extra.join(',') : c.extra }); render(); toast('Saved') } catch (e) { toast(e.message, true); if (!('extra' in patch)) render() } finally { busy(btn, false) }
}
const onChange = e => { const box = e.target.closest('input[data-k]'); if (box && data) save({ [box.dataset.k]: box.checked }) };
const onSubmit = e => { if (!e.target.matches('[data-extra]')) return; e.preventDefault(); save({ extra: e.target.extra.value }, e.target.querySelector('button')) };
async function onClick(e) {
  const b = e.target.closest('[data-send]'); if (!b || !data) return; const n = total(); if (!n) return toast('Pick someone to send it to first.', true);
  if (!(await ask({ title: `Email it to ${people(n)}?`, text: 'It goes out right away.', yes: 'Send it', no: 'Not yet' }))) return; busy(b, true, 'Sending…');
  try { const r = await R({ a: 'send', id: cur }); data = r; render(); toast(r.sent && r.sent.queued ? `Sent to ${people(r.sent.n)}. The rest go out when the mail limit resets.` : `Sent to ${people(r.sent ? r.sent.n : n)}`) } catch (x) { toast(x.message, true); busy(b, false) }
}
// under the show's page as admin.js redraws; css/35-studio.css puts it in its place
function sync() {
  const id = showIdNow(), cr = $('#cr', app); if (!id || !cr) { if (el && el.isConnected) el.remove(); clearInterval(timer); timer = null; return }
  if (!el) { el = document.createElement('section'); el.id = 'recmail'; el.className = 'card'; el.addEventListener('change', onChange); el.addEventListener('submit', onSubmit); el.addEventListener('click', onClick) }
  if (cur !== id) { cur = id; data = null; err = ''; render(); load() }
  const after = $('#xhost', app) || $('#vpshow', app) || $('#keepcard2', app) || $('#camcard', app) || $('#repcard', app) || cr; if (el.previousElementSibling !== after || el.parentNode !== after.parentNode) after.after(el);
  if (!timer) timer = every(60000, () => { if (el.isConnected && el.offsetParent) return load() });   // only while its tab is open
}
let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; sync() }) }).observe(app, { childList: true, subtree: true });
window.addEventListener('hashchange', () => queueMicrotask(sync));
window.addEventListener('mtl:crtab', () => { if (el && el.isConnected && el.offsetParent && cur) load() });   // fresh when you open its tab
sync();
