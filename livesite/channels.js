// /channels: everyone with their own page on Manifest Live. Live now first, then the most followed. Search, filter, follow (follow.js).
import { $, api, esc, when, every, store } from './common.js';
import { ic } from './icons.js';
import { followBtn, count, wireFollow, isFollowing } from './follow.js';

let list = [], f = 'all', q = '', shown = 24, drawn = '';
const KIND = { Collective: 'Crews and labels', Venue: 'Venues', Promoter: 'Promoters', Rapper: 'Rappers', Singer: 'Singers', 'DJ / producer': 'DJs and producers', Band: 'Bands', Comedian: 'Comedians', 'Podcast or talk show': 'Podcasts and talk', 'Content creator': 'Creators' };
const word = c => KIND[c.kind] ? c.kind === 'Collective' ? 'Collective' : c.kind : '';
const fresh = c => Date.now() - Date.parse(c.since || 0) < 30 * 864e5;
const F = { all: () => true, live: c => c.live, mine: c => isFollowing(c.handle), up: c => c.wk > 0, fresh };
function chips() {
  const kinds = [...new Set(list.map(c => c.kind))].filter(k => KIND[k]), have = [['all', 'All'], ...(list.some(F.live) ? [['live', 'Live now']] : []), ...(list.some(F.mine) ? [['mine', 'Following']] : []), ...(list.filter(F.up).length > 1 ? [['up', 'Rising this week']] : []), ...(list.some(fresh) && !list.every(fresh) ? [['fresh', 'New']] : []), ...(kinds.length > 1 ? kinds.map(k => ['k:' + k, KIND[k]]) : [])];
  if (!have.some(([k]) => k === f)) f = 'all';
  $('#chips').innerHTML = have.length > 1 ? have.map(([k, n]) => `<button type="button" data-f="${esc(k)}" class="${f === k ? 'on' : ''}" aria-pressed="${f === k}">${esc(n)}</button>`).join('') : '';
}
const card = c => {
  const href = `/artist/${encodeURIComponent(c.handle)}`, sub = [word(c), c.city].filter(Boolean).join(' · ') || c.genres || '';
  return `<article class="chc${c.live ? ' on' : ''}"><a class="chm" href="${href}"><span class="avatar" style="${c.avatar ? `background-image:url('${esc(c.avatar)}')` : ''}">${c.avatar ? '' : esc((c.name || '?')[0])}</span><span class="cht"><b>${esc(c.name)}</b>${c.level > 1 ? `<span class="lvtag">${c.level > 2 ? 'Headliner' : 'Support'}</span>` : ''}${sub ? `<small>${esc(sub)}</small>` : ''}<small class="chn">${count(c.handle, c.followers)}</small></span></a>
    ${c.live ? `<a class="chl" href="/watch/${encodeURIComponent(c.live.slug)}"><span class="pill live">Live</span><span>${esc(c.live.title)}</span>${c.live.watching ? `<em>${c.live.watching} watching</em>` : ''}</a>` : c.next ? `<a class="chl" href="/watch/${encodeURIComponent(c.next.slug)}">${ic('calendar')}<span>${esc(c.next.title)}</span><em>${esc(when(c.next.startsAt, { noTime: true }))}</em></a>` : ''}
    <div class="chb">${followBtn(c.handle, c.name, 'q')}<a class="btn" href="${href}">Open</a></div></article>`;
};
function draw(force) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean), hit = c => { const t = `${c.name} ${c.handle} ${c.kind} ${c.city} ${c.genres}`.toLowerCase(); return words.every(w => t.includes(w)) };
  let L = list.filter(f.startsWith('k:') ? c => c.kind === f.slice(2) : F[f]).filter(hit); if (f === 'up') L = L.slice().sort((a, b) => b.wk - a.wk); if (f === 'fresh') L = L.slice().sort((a, b) => Date.parse(b.since) - Date.parse(a.since));
  const key = JSON.stringify([L.slice(0, shown), f, q, L.length]); if (key === drawn && !force) return; drawn = key;
  $('#chl').innerHTML = L.length ? L.slice(0, shown).map(card).join('') : `<div class="empty" style="grid-column:1/-1">${list.length ? 'No channels match that. Try another name, city or sound.' : 'The first channels are being set up. Yours could be one of them.'}</div>`;
  $('#more').hidden = L.length <= shown;
}
async function load() {
  try { const r = await api('/api/channels?a=list'); list = r.channels || []; const L = list.filter(c => c.live), n = list.length; $('#chk').innerHTML = L.length ? `<span class="pill live">Live</span> ${L.length} on now` : n ? `${n} channel${n === 1 ? '' : 's'}` : 'Channels'; $('#find').hidden = n < 4; chips(); draw() }
  catch (e) { if (!drawn) $('#chl').innerHTML = `<div class="empty" style="grid-column:1/-1">${esc(e.message)}</div>` }
}
$('#chips').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; f = b.dataset.f; shown = 24; chips(); draw(true) });
$('#q').addEventListener('input', e => { q = e.target.value; shown = 24; draw() });
$('#more').addEventListener('click', () => { shown += 24; draw(true) });
if (store.get('mtl:dj')) for (const a of document.querySelectorAll('[data-start]')) { a.href = '/studio#channel'; a.lastChild.nodeValue = 'Open my Studio' }
wireFollow(); load(); every(30000, load);
