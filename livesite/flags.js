// The control room's Safety screen (/admin#safety): shows and channels fans reported. What's on hold, who said what, and what you can do about it,
// then who has strikes and what was decided. The chat reports, deletion requests and blocked words under it come from host2.js. Server: api/flag.js.
import { api, esc, store, toast, busy } from './common.js';
import { ask, menu, plural, DOTS } from './sheets.js';

const app = document.getElementById('app'), F = b => api('/api/flag', b, { headers: { authorization: 'Bearer ' + store.get('mtl:admin') } });
const day = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago' }), OUT = { fine: 'Nothing wrong', down: 'Taken down', strike: 'Got a strike' };
let el = null, d = null, busyNow = false;
const item = r => `<article class="rpt"><h3 class="n">${esc(r.name)}</h3><p class="s">${esc([r.k === 'channel' ? 'A channel' : r.artist ? `${r.artist}’s show` : 'A show', plural(r.people, 'person', 'people') + ' reported it', r.artist && r.strikes ? `${r.strikes} of 3 strikes` : ''].filter(Boolean).join(', '))}</p>${r.held ? '<span class="pill warn">Sales are on hold</span>' : ''}
  ${r.by.map(x => `<blockquote><b>${esc(x.why)}</b>${x.t ? `<p>${esc(x.t)}</p>` : ''}<small>${esc(day(x.at))}${x.email ? `, ${esc(x.name || '')} <a href="mailto:${esc(x.email)}">${esc(x.email)}</a>` : ''}${x.good ? ', signed copyright notice' : ''}</small></blockquote>`).join('')}
  <div class="acts2"><a class="btn" href="/${r.k === 'show' ? 'watch' : 'artist'}/${esc(r.slug)}" target="_blank" rel="noopener">Look at it</a><button type="button" class="btn" data-fl="fine" data-k="${esc(r.key)}">${r.held ? 'It’s fine, turn sales on' : 'It’s fine'}</button><button type="button" class="btn ic1" data-more="${esc(r.key)}" aria-haspopup="menu" aria-expanded="false" aria-label="More for ${esc(r.name)}">${DOTS}</button></div></article>`;
function draw() {
  if (!el || !d) return;
  const L = d.out || [], when = x => [x.ban && x.down ? 'Banned, and their page is down' : x.ban ? 'Banned' : 'Their page is down', x.at ? day(x.at) : '', x.where].filter(Boolean).join(', ');
  el.innerHTML = `<h2>Reported shows and channels</h2><p class="sub" style="margin-top:0">${d.open.length ? 'Answer within 24 hours. ' : 'Nothing to look at. '}Five people reporting the same channel, or a channel’s show, pauses its sales and tips by itself. Your own shows are never paused that way: you get an email. Three strikes suspends a channel.</p>${d.open.map(item).join('')}
    ${d.strikes.length ? `<details class="fold"><summary>Strikes<small>${plural(d.strikes.length, 'channel')}</small></summary><div class="in"><div class="lns">${d.strikes.map(s => `<div class="ln"><div class="g"><b>${esc(s.name)}</b><small>${s.list.length} of 3${s.status === 'suspended' ? ', suspended' : ''}</small>${s.list.map(x => `<small>${esc(x.why)} (${esc(x.what)}, ${esc(day(x.at))})</small>`).join('')}</div><button type="button" class="btn sm" data-un="${esc(s.id)}">Take one off</button></div>`).join('')}</div></div></details>` : ''}
    ${d.past.length ? `<details class="fold"><summary>Decided<small>${d.past.length}</small></summary><div class="in"><div class="lns">${d.past.map(r => `<div class="ln"><div class="g"><b>${esc(r.name)}</b><small>${esc([OUT[r.out], day(r.doneAt)].filter(Boolean).join(', '))}</small></div>${r.held ? `<button type="button" class="btn sm" data-fl="fine" data-k="${esc(r.key)}">Turn sales on</button>` : ''}</div>`).join('')}</div></div></details>` : ''}
    ${L.length ? `<h2 style="margin-top:34px">Who’s out</h2><p class="sub" style="margin-top:0">Banned people can read, and nothing they do reaches anybody. What was removed stays removed when you let them back in.</p><div class="lns">${L.map((x, n) => `<div class="ln"><div class="g"><b>${esc(x.n)}</b><small>${esc(when(x))}</small>${x.why ? `<small>${esc(x.why)}${x.text ? ': ' + esc(x.text.replace(/https?:\/\/\S+/g, 'a photo').slice(0, 140)) : ''}</small>` : ''}</div><button type="button" class="btn sm" data-in="${n}">Let them back in</button></div>`).join('')}</div>` : ''}`;
}
async function load() { if (busyNow || !store.get('mtl:admin')) return; busyNow = true; try { d = await F({ a: 'list' }); draw() } catch (e) { if (el) el.innerHTML = `<h2>Reported shows and channels</h2><p class="err">${esc(e.message)}</p>` } finally { busyNow = false } }
function place() {
  const L = location.hash === '#safety' && document.getElementById('safehere'); if (!L) { if (el) { el.remove(); el = null } return }
  if (!el) { el = document.createElement('section'); el.className = 'sec'; el.id = 'flagcard'; el.addEventListener('click', tap); el.innerHTML = '<h2>Reported shows and channels</h2><div class="empty ld"></div>'; load() }
  if (el.parentElement !== L || L.firstElementChild !== el) L.prepend(el);
}
const third = r => r.strikes >= 2 ? ' That’s the third, so the channel is suspended.' : '';
async function act(b, body) { busy(b, true); try { d = await F(body); toast(d.suspended ? 'Done. The channel is suspended.' : 'Done'); draw(); dispatchEvent(new Event('mtl:changed')) } catch (x) { toast(x.message, true); busy(b, false) } }
async function tap(e) {
  const b = e.target.closest('[data-fl],[data-un],[data-more],[data-in]'); if (!b) return;
  if (b.dataset.in) { const x = d.out[+b.dataset.in]; if (await ask({ title: `Let ${x.n} back in?`, text: `${x.ban ? 'They can write and post again' : 'Their page is there again'}${x.ban && x.down ? ', and their page is there again' : ''}.`, yes: 'Let them back in' })) act(b, { a: 'back', w: x.w, id: x.id }); return }
  if (b.dataset.un) return act(b, { a: 'unstrike', dj: b.dataset.un });
  if (b.dataset.fl) return act(b, { a: 'act', key: b.dataset.k, do: b.dataset.fl });
  const r = d.open.find(x => x.key === b.dataset.more), show = r.k === 'show';
  menu(b, [
    !r.held && { i: 'pause', t: 'Hold sales while I look', on: () => act(null, { a: 'act', key: r.key, do: 'hold' }) },
    show ? { i: 'ban', t: 'Take it down', s: r.artist ? `${r.artist} gets a strike` : '', on: async () => { if (await ask({ title: `Take down ${r.name}?`, text: `The video stops and it leaves the site${r.artist ? `, and ${esc(r.artist)} gets a strike` : ''}.${third(r)}`, yes: 'Take it down', kind: 'quiet' })) act(null, { a: 'act', key: r.key, do: 'down' }) } }
      : { i: 'ban', t: 'Give a strike', on: async () => { if (await ask({ title: `Give ${r.name} a strike?`, text: `Three strikes suspends a channel.${third(r)}`, yes: 'Give a strike', kind: 'quiet' })) act(null, { a: 'act', key: r.key, do: 'strike' }) } }
  ], { title: r.name });
}
if (app) new MutationObserver(place).observe(app, { childList: true, subtree: true });
window.addEventListener('hashchange', () => queueMicrotask(place)); place();
