// Who's going, on a show's page in the control room and the Studio (/admin#show/ID and /studio#show/ID, Pre-show): what fans see on the show's page, who brought the
// most people with their own link, and taking a name off. The fans' side is list.js; the server is api/list.js (a: host).
import { $, api, esc, toast, store, every } from './common.js';
import { ask, plural } from './sheets.js';
import { face } from './list.js';

const app = $('#app'), showIdNow = () => { const m = /^#show[/]([A-Za-z0-9_-]+)$/.exec(location.hash); return m ? m[1] : null };
const R = (body = {}) => api('/api/list', { a: 'host', id: cur, ...body }, { headers: { authorization: 'Bearer ' + store.get(location.pathname.startsWith('/studio') ? 'mtl:dj' : 'mtl:admin') } });
const SET = [['auto', 'Everything', 'Names show as people add them. The number joins them once 10 people are going, so a new show never looks empty.'], ['faces', 'Names only', 'Fans see names and faces, never how many.'], ['off', 'Nothing', 'Fans don’t see who’s going. They can still bring people with their own link.']];
let el = null, cur = null, data = null, err = '', timer = null, all = false;

const row = x => `<div class='ln'>${face(x, 44)}<div class='g'><b>${esc(x.n)}${x.pl ? ` <span class='lpl'>+${+x.pl}</span>` : ''}</b><small>${esc([x.h ? '@' + x.h : 'First name only', x.hid ? 'taken off by you' : ''].filter(Boolean).join(', '))}</small></div><button type='button' class='btn sm' data-uk='${esc(x.uk)}' data-hide='${x.hid ? 0 : 1}'>${x.hid ? 'Put back' : 'Take off'}</button></div>`;
function render() {
  if (!el) return; if (!data) { el.innerHTML = `<h2>Who’s going</h2>${err ? `<p class='err'>${esc(err)}</p>` : `<div class='empty ld'></div>`}`; return }
  const c = window.mtlControl, d = data, have = c && c.show && c.show.id === cur ? c.sales.tickets : d.going, on = d.list.filter(x => !x.hid).length, L = all ? d.list : d.list.slice(0, 8), set = SET.find(s => s[0] === d.set) || SET[0]; el.dataset.sum = d.set === 'off' ? 'Hidden from fans' : on ? plural(on, 'name') : '';
  el.innerHTML = `<h2>Who’s going</h2><p class='sub'>${have === 1 ? 'One ticket is' : `${have.toLocaleString('en-US')} tickets are`} out. ${on ? `${on === 1 ? 'One name is' : `${on} names are`} on the show’s page${d.quiet ? `, and ${d.quiet} more only their friends can see` : ''}.` : d.quiet ? `${d.quiet === 1 ? 'One is' : `${d.quiet} are`} on the list for their friends only.` : 'Nobody has put their name on the list yet.'}</p>
    <h3 style='margin-top:20px'>What fans see</h3><div class='chips'>${SET.map(([k, t]) => `<button type='button' data-set='${k}' class='${d.set === k ? 'on' : ''}' aria-pressed='${d.set === k}'>${t}</button>`).join('')}</div><p class='fine' style='margin:0'>${set[2]}</p>
    ${d.top.length ? `<h3 style='margin-top:26px'>Brought the most people</h3><div class='lns' style='margin-top:10px'>${d.top.map(x => `<div class='ln'><div class='g'><b>${x.n ? esc(x.n) : 'Keeps their name private'}</b></div><span class='amt'>+${+x.pl}</span></div>`).join('')}</div><p class='fine' style='margin-top:10px'>${d.brought === 1 ? 'One person' : `${d.brought} people`} came with a friend’s link.</p>` : ''}
    ${d.list.length ? `<h3 style='margin-top:26px'>On the list</h3><div class='lns' style='margin-top:10px'>${L.map(row).join('')}</div>${d.list.length > L.length ? `<button type='button' class='btn sm' data-all style='margin-top:14px'>See all ${d.list.length}</button>` : ''}` : ''}`;
}
const quiet = e => e.status === 404;   // a practice session has no list
async function load() { const id = cur; try { const r = await R(); if (id === cur) { data = r; err = '' } } catch (e) { if (id === cur) { if (quiet(e)) { el.hidden = true; return } if (!data) err = e.message } } if (id === cur) { el.hidden = false; render() } }
async function change(b, body, said) { b.disabled = true; try { data = await R(body); render(); toast(said) } catch (x) { b.disabled = false; toast(x.message, true) } }
async function onClick(e) {
  const s = e.target.closest('[data-set]'), n = e.target.closest('[data-uk]'); if (e.target.closest('[data-all]')) { all = true; return render() } if (s && data && s.dataset.set !== data.set) return change(s, { set: s.dataset.set }, 'Saved');
  if (!n || !data) return; const x = data.list.find(y => y.uk === n.dataset.uk), hide = n.dataset.hide === '1'; if (!x) return;
  if (hide && !(await ask({ title: `Take ${x.n} off the list?`, text: 'Their ticket still works. Fans just don’t see their name on this show.', yes: 'Take it off', no: 'Leave it' }))) return; change(n, { uk: x.uk, hide }, hide ? `${x.n} is off the list` : `${x.n} is back on the list`);
}
// under the show's page as admin.js redraws; css/35-studio.css puts it in its place
function sync() {
  const id = showIdNow(), cr = $('#cr', app); if (!id || !cr) { if (el && el.isConnected) el.remove(); clearInterval(timer); timer = null; return }
  if (!el) { el = document.createElement('section'); el.id = 'listcard'; el.className = 'card'; el.addEventListener('click', onClick) }
  if (cur !== id) { cur = id; data = null; err = ''; all = false; el.hidden = false; render(); load() } if (el.parentNode !== app) app.append(el);
  if (!timer) timer = every(60000, () => { if (el.isConnected && el.offsetParent && el.dataset.fold === 'open') return load() });   // only while it's open in front of you
}
let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; sync() }) }).observe(app, { childList: true });
window.addEventListener('hashchange', () => queueMicrotask(sync));
sync();
