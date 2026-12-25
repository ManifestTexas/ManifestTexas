// /channels: every channel has a number, and all of them are cut into one gold record (record.js). Turn it and whoever comes to the top plays in color, with
// their name, what they do, their next show and Follow. The number is theirs for good, in the order they opened; the place after the last one is open for the
// next channel. Below the record, the same channels as a plain list, for finding one by name. Someone who's live is at the top when you arrive.
import { $, api, esc, every, store } from './common.js';
import { followBtn, fans, wireFollow, isFollowing, MANY } from './follow.js';
import { record } from './record.js';
import { KIND, word, url, who, next, watching, number, places, same, keep, kept, words } from './dial.js';

const FEW = 8;   // up to this many fit in a look: nothing to search or filter
let list = [], f = 'all', q = '', shown = 24, drawn = '', rec = null, cur = null;
const mineIs = store.get('mtl:dj');
const fresh = c => Date.now() - Date.parse(c.since || 0) < 30 * 864e5;
const F = { all: () => true, live: c => c.live, mine: c => isFollowing(c.handle), up: c => c.wk > 9, fresh };

/* ---------- the record ---------- */
// who's at the top when you arrive: the channel in the address, somebody live, the next show. Otherwise a different one each day, from those with a photo
function first(P) {
  const h = decodeURIComponent(location.hash.slice(1)).toLowerCase(), at = h ? P.findIndex(p => String(p.no) === h || p.id === h) : -1; if (at >= 0) return at;
  const L = P.filter(p => p.c), live = L.find(p => p.live), next = L.filter(p => p.c.next && Date.parse(p.c.next.startsAt) - Date.now() < 7 * 864e5).sort((a, b) => Date.parse(a.c.next.startsAt) - Date.parse(b.c.next.startsAt))[0], pics = L.filter(p => !p.mark), d = Math.floor((Date.now() - 6 * 36e5) / 864e5);
  return Math.max(0, P.indexOf(live || next || pics[(d + 2) % (pics.length || 1)] || P[0]));
}

// the words under the dial
function say(p, dir = 0) {
  cur = p; const c = p.c, el = $('#rcT'); el.removeAttribute('data-boot'); const n = c ? c.name : `Channel ${p.no} is open`, L = c ? [who(c), c.genres].filter(Boolean) : ['Your own page, shows and price.', 'Set it up from your phone.'];
  el.innerHTML = `${words(n, L, 'h2', c && p.no)}${c && c.live ? `<p class="lv"><i></i>${esc(watching(c))}</p>` : c && next(c) ? `<p class="nx">${esc(next(c))}</p>` : c && c.followers >= MANY ? `<p>${fans(c.followers)}</p>` : ''}`;
  if (dir) { el.style.setProperty('--d', dir * 14 + 'px'); el.classList.remove('in'); void el.offsetWidth; el.classList.add('in') }
  $('#rcG').innerHTML = !c ? `<a class="btn primary" href="${mineIs ? '/studio' : '/start'}">${mineIs ? 'My studio' : 'Start a channel'}</a>` : c.live ? `<a class="btn primary" href="/watch/${encodeURIComponent(c.live.slug)}">Watch now</a><a class="btn" href="${url(c)}" data-open>Open channel</a>` : `${followBtn(c.handle, c.name)}<a class="btn" href="${url(c)}" data-open>Open channel</a>`;
  const a = $('#rcA'); a.href = c ? url(c) : mineIs ? '/studio' : '/start';
}
// the page that opens starts from the same picture, in the same place, and grows into it (dj.html reads mtlart)
function leave(c) {
  const k = rec && rec.crop(), box = $('#rcP'); try { sessionStorage.mtlart = JSON.stringify({ h: url(c), i: k ? k.src : '', n: c.name, w: '' }) } catch { }
  if (!k) return; box.innerHTML = `<img src="${esc(k.src)}" alt="" style="left:${k.x}px;top:${k.y}px;width:${k.dw}px;height:${k.dh}px">`; box.hidden = false; box.style.viewTransitionName = 'art'; setTimeout(() => back(), 1500);
}
const back = () => { const b = $('#rcP'); b.hidden = true; b.innerHTML = ''; b.style.viewTransitionName = '' };
addEventListener('pageshow', e => { if (e.persisted) back() });

/* ---------- the list ---------- */
function chips() {
  const kinds = [...new Set(list.map(c => c.kind))].filter(k => KIND[k]).sort((a, b) => list.filter(c => c.kind === b).length - list.filter(c => c.kind === a).length);
  const have = [['all', 'All'], ...(list.some(F.live) ? [['live', 'Live now']] : []), ...(list.some(F.mine) ? [['mine', 'Following']] : []), ...(list.filter(F.up).length > 2 ? [['up', 'Rising this week']] : []), ...(list.some(fresh) && !list.every(fresh) ? [['fresh', 'New']] : []), ...(kinds.length > 1 ? kinds.map(k => ['k:' + k, KIND[k]]) : [])];
  if (!have.some(([k]) => k === f)) f = 'all';
  const many = list.length > FEW, el = $('#chips'), at = el.scrollLeft; $('#find').hidden = !many; el.hidden = !many || have.length < 3;
  el.innerHTML = el.hidden ? '' : have.map(([k, n]) => `<button type="button" data-f="${esc(k)}" class="${f === k ? 'on' : ''}" aria-pressed="${f === k}">${esc(n)}</button>`).join(''); el.scrollLeft = at;
}
const row = c => { const s = c.live ? watching(c) : c.genres && c.city ? `${c.genres} in ${c.city}` : c.genres || who(c), n = next(c) || (c.level > 2 ? 'Headliner' : c.followers >= MANY ? fans(c.followers) : '');
  return `<li class="g-r${c.live ? ' on' : ''}"><a href="${url(c)}"><i aria-hidden="true">${c.no}</i><b>${esc(c.name)}</b>${s ? `<span>${c.live ? '<em></em>' : ''}${esc(s)}</span>` : ''}${n ? `<span class="nx">${esc(n)}</span>` : ''}</a>${followBtn(c.handle, c.name, 'mini')}</li>` };
function draw(force) {
  const W = q.toLowerCase().split(/\s+/).filter(Boolean), hit = c => { const t = `${c.name} ${c.handle} ${c.no} ${c.kind} ${KIND[c.kind] || ''} ${c.city} ${c.genres}`.toLowerCase(); return W.every(w => t.includes(w)) };
  let L = list.filter(f.startsWith('k:') ? c => c.kind === f.slice(2) : F[f]).filter(hit); if (f === 'up') L = L.slice().sort((a, b) => b.wk - a.wk); if (f === 'fresh') L = L.slice().sort((a, b) => Date.parse(b.since) - Date.parse(a.since)); if (f === 'all' && !W.length && list.length <= FEW) L = L.slice().sort((a, b) => !!b.live - !!a.live || a.no - b.no);
  const key = JSON.stringify([L.slice(0, shown), f, q, L.length]); if (key === drawn && !force) return; drawn = key;
  $('#chl').innerHTML = L.length ? L.slice(0, shown).map(row).join('') : `<li class="f-none">${list.length ? 'No channels match that. Try another name, city or sound.' : 'No channels yet. Yours could be the first.'}</li>`;
  $('#chmore').hidden = L.length <= shown;
}

// somebody stopped at a channel, not just passed it: counted for that channel's own numbers (tally.js)
let stopT = 0; const stop = p => { clearTimeout(stopT); if (p.c) stopT = setTimeout(() => { if (rec && rec.items()[rec.at()] && rec.items()[rec.at()].id === p.id) document.dispatchEvent(new CustomEvent('mtl:stat', { detail: ['r', p.id] })) }, 900) };

/* ---------- putting it together ---------- */
let seen = '';
function show(L) {
  list = number(L); chips(); draw(); const P = places(list, true), key = same(P);
  if (!rec) { rec = record($('#rc'), { onPick: (p, i, d) => say(p, d), onStill: p => { stop(p); try { history.replaceState(history.state, '', '#' + p.no) } catch { } }, onOpen: (p, e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return false; if (p.c) leave(p.c); return false } }); }
  if (key !== seen) { seen = key; rec.set(P, first(P)) }
  if (cur) { const p = P.find(x => x.id === cur.id); if (p && JSON.stringify(p.c) !== JSON.stringify(cur.c)) say(p) }
}
async function load() {
  try { const L = (await api('/api/channels?a=list')).channels || []; show(L); keep(L) }
  catch (e) { if (!list.length) $('#chl').innerHTML = `<li class="f-none">${esc(e.message)}<button type="button" class="btn primary" onclick="location.reload()">Try again</button></li>`; if (!rec) { $('#rcT').innerHTML = `<h2>That didn’t load</h2><p>${esc(e.message)}</p>`; $('#rcG').innerHTML = '<button type="button" class="btn primary" onclick="location.reload()">Try again</button>' } }
}
$('#rc').addEventListener('click', e => { const b = e.target.closest('[data-by]'); if (b && rec) rec.by(+b.dataset.by); const o = e.target.closest('[data-open]'); if (o && cur && cur.c && !e.metaKey && !e.ctrlKey && !e.shiftKey) leave(cur.c) });
$('#rc').addEventListener('keydown', e => { if (!rec || !/^Arrow(Left|Right)$/.test(e.key) || e.altKey || e.metaKey) return; e.preventDefault(); rec.by(e.key === 'ArrowLeft' ? -1 : 1) });
addEventListener('hashchange', () => { if (!rec) return; const h = decodeURIComponent(location.hash.slice(1)).toLowerCase(), i = rec.items().findIndex(p => String(p.no) === h || p.id === h); if (i >= 0 && i !== rec.at()) rec.go(i) });
$('#chips').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; f = b.dataset.f; shown = 24; chips(); draw(true) });
$('#q').addEventListener('input', e => { q = e.target.value; shown = 24; draw() });
$('#chmore').addEventListener('click', () => { shown += 24; draw(true) });
document.addEventListener('mtl:follow', () => { chips(); if (rec) { const P = places(list, true); seen = same(P); rec.set(P) } });
if (mineIs) for (const a of document.querySelectorAll('main [data-start]')) { a.href = '/studio#channel'; a.innerHTML = '<b>My studio</b><span>Your page, your shows and your followers.</span>' }
{ const old = kept(); if (old.length) show(old) }   // last time's channels, until today's arrive
wireFollow(); load(); every(30000, load);
