// /channels: everyone with their own page on Manifest Live, as a wall of faces. Live now first, then the most followed. A tap opens the channel, the + follows
// it (follow.js). Search and filters only show up once there are enough channels to need them.
import { $, api, esc, every, soon, store } from './common.js';
import { day } from './time.js';
import { followBtn, fans, wireFollow, isFollowing, MANY } from './follow.js';

const KEY = 'mtl:chans', FEW = 8;   // up to this many faces fit in a look: nothing to search or filter
let list = [], f = 'all', q = '', shown = 24, drawn = '';
const KIND = { Collective: 'Crews and labels', Venue: 'Venues', Promoter: 'Promoters', Rapper: 'Rappers', Singer: 'Singers', 'DJ / producer': 'DJs and producers', Band: 'Bands', Comedian: 'Comedians', 'Podcast or talk show': 'Podcasts and talk', 'Content creator': 'Creators' };
const word = c => KIND[c.kind] ? c.kind : '';
const fresh = c => Date.now() - Date.parse(c.since || 0) < 30 * 864e5;
const F = { all: () => true, live: c => c.live, mine: c => isFollowing(c.handle), up: c => c.wk > 9, fresh };
function chips() {
  const kinds = [...new Set(list.map(c => c.kind))].filter(k => KIND[k]).sort((a, b) => list.filter(c => c.kind === b).length - list.filter(c => c.kind === a).length);
  const have = [['all', 'All'], ...(list.some(F.live) ? [['live', 'Live now']] : []), ...(list.some(F.mine) ? [['mine', 'Following']] : []), ...(list.filter(F.up).length > 2 ? [['up', 'Rising this week']] : []), ...(list.some(fresh) && !list.every(fresh) ? [['fresh', 'New']] : []), ...(kinds.length > 1 ? kinds.map(k => ['k:' + k, KIND[k]]) : [])];
  if (!have.some(([k]) => k === f)) f = 'all';
  const many = list.length > FEW, el = $('#chips'), at = el.scrollLeft; $('#find').hidden = !many; el.hidden = !many || have.length < 3;
  el.innerHTML = el.hidden ? '' : have.map(([k, n]) => `<button type="button" data-f="${esc(k)}" class="${f === k ? 'on' : ''}" aria-pressed="${f === k}">${esc(n)}</button>`).join(''); el.scrollLeft = at;
}
// one plain line under the name: what's on, or how many follow them, or where they are
const line = c => c.live ? `On now${c.live.watching > 1 ? `, ${c.live.watching} watching` : ''}` : c.followers >= MANY ? fans(c.followers) : c.city || word(c) || c.genres || '';
const next = c => { if (c.live || !c.next) return ''; const s = soon(c.next.startsAt); return 'Live ' + (/^In \d+ days/.test(s) ? day(c.next.startsAt) : s.toLowerCase()) };
const card = (c, i) => { const s = line(c), n = next(c) || (c.level > 2 ? 'Headliner' : '');
  return `<article class="f-face${c.live ? ' on' : ''}"><a href="/artist/${encodeURIComponent(c.handle)}" data-art><div class="art"><b aria-hidden="true">${esc([...(c.name || '?').trim()][0])}</b>${c.avatar ? `<img src="${esc(c.avatar)}" alt="" width="480" height="480" decoding="async"${i > 5 ? ' loading="lazy"' : ''}>` : ''}${c.live ? '<span class="pill live">Live</span>' : ''}</div><h3>${esc(c.name)}</h3>${s ? `<p>${esc(s)}</p>` : ''}${n ? `<p class="nx">${esc(n)}</p>` : ''}</a>${followBtn(c.handle, c.name, 'mini')}</article>` };
// the first faces take the place of the gray shapes in one go, so nothing on the page slides
function wall(html) { const el = $('#chl'); if (!$('.ld', el)) { el.innerHTML = html; return } const n = el.cloneNode(false); n.innerHTML = html; el.replaceWith(n) }
function draw(force) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean), hit = c => { const t = `${c.name} ${c.handle} ${c.kind} ${KIND[c.kind] || ''} ${c.city} ${c.genres}`.toLowerCase(); return words.every(w => t.includes(w)) };
  let L = list.filter(f.startsWith('k:') ? c => c.kind === f.slice(2) : F[f]).filter(hit); if (f === 'up') L = L.slice().sort((a, b) => b.wk - a.wk); if (f === 'fresh') L = L.slice().sort((a, b) => Date.parse(b.since) - Date.parse(a.since));
  const key = JSON.stringify([L.slice(0, shown), f, q, L.length]); if (key === drawn && !force) return; drawn = key;
  wall(L.length ? L.slice(0, shown).map(card).join('') : `<p class="f-none">${list.length ? 'No channels match that. Try another name, city or sound.' : 'No channels yet. Yours could be the first.'}</p>`);
  $('#chmore').hidden = L.length <= shown;
}
async function load() {
  try { list = (await api('/api/channels?a=list')).channels || []; chips(); draw(); store.set(KEY, list.slice(0, 24).map(({ live, wk, streams, ...c }) => c)) }
  catch (e) { if (!drawn) wall(`<div class="f-none">${esc(e.message)}<button type="button" class="btn primary" onclick="location.reload()">Try again</button></div>`) }
}
$('#chips').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; f = b.dataset.f; shown = 24; chips(); draw(true) });
$('#q').addEventListener('input', e => { q = e.target.value; shown = 24; draw() });
$('#chmore').addEventListener('click', () => { shown += 24; draw(true) });
document.addEventListener('mtl:follow', chips);   // "Following" is there the moment you follow someone
// a photo that doesn't come leaves the letter behind it; a face you tap is already on the next page (dj.html reads mtlart), and grows into it
$('main').addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.remove() }, true);
$('main').addEventListener('click', e => {
  const a = e.target.closest('.f-face a[data-art]'), i = a && a.querySelector('img'); if (!a) return;
  try { sessionStorage.mtlart = JSON.stringify({ h: a.pathname, i: i && i.complete && i.naturalWidth ? i.getAttribute('src') : '', n: a.querySelector('h3').textContent, w: '' }) } catch { }
});
if (store.get('mtl:dj')) for (const a of document.querySelectorAll('main [data-start]')) { a.href = '/studio#channel'; a.innerHTML = '<b>My studio</b><span>Your page, your shows and your followers.</span>' }
{ const old = store.get(KEY); if (old && old.length) { list = old; chips(); draw() } }   // last time's faces, until today's arrive
wireFollow(); load(); every(30000, load);
