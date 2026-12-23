// /embed/HANDLE: a channel's card for its own website, in a frame. Live now, or what's next, and one button that opens it on Manifest Live.
import { $, api, esc, when, priceOf, every } from './common.js';

const h = decodeURIComponent(location.pathname.split('/')[2] || '').toLowerCase(), box = $('#em');
async function draw() {
  let r; try { r = await api('/api/studio?a=dj&handle=' + encodeURIComponent(h)) } catch (e) { if (!box.firstChild) box.innerHTML = `<div class="nm" style="grid-column:1/-1"><b>Manifest Live</b><small>${esc(e.message)}</small></div>`; return }
  const d = r.dj, live = r.shows.find(s => s.status === 'live'), next = r.shows.filter(s => s.status === 'scheduled' && Date.parse(s.startsAt) > Date.now() - 36e5).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0], s = live || next, ch = `/artist/${encodeURIComponent(d.handle)}`, to = s ? `/watch/${encodeURIComponent(s.slug)}` : ch;
  const html = `<a class="av${live ? ' live' : ''}" href="${ch}" target="_blank" rel="noopener" aria-label="${esc(d.name)}"><span class="avatar" style="${d.avatar ? `background-image:url('${esc(d.avatar)}')` : ''}">${d.avatar ? '' : esc((d.name || '?')[0])}</span></a><div class="nm"><b>${esc(d.name)}</b><small>${live ? `<span class="pill live">Live</span>${esc(live.title || live.artist)}` : next ? `${esc(when(next.startsAt))} · ${esc(priceOf(next))}` : 'Follow to know when they go live'}</small>${next && !live ? `<small>${esc(next.title || next.artist)}</small>` : ''}</div>
    <div class="go"><a class="btn ${live ? 'live' : 'primary'}" href="${to}" target="_blank" rel="noopener">${live ? 'Watch now' : next ? next.free ? 'Get my free ticket' : 'Get my ticket' : 'Follow'}</a><a href="/" target="_blank" rel="noopener" aria-label="Manifest Live"><img src="/assets/img/logo-manifest-texas-sm.png" width="69" height="30" alt=""></a></div>`;
  if (box.dataset.h !== html) { box.innerHTML = html; box.dataset.h = html }
}
draw(); every(60000, draw, 1);
