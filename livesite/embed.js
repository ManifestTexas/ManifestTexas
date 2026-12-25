// /embed/HANDLE: a channel's card for its own website, in a frame. Live now, or what's next, and one button that opens it on Manifest.
import { $, api, esc, when, priceOf, every, billing } from './common.js';

const h = decodeURIComponent(location.pathname.split('/')[2] || '').toLowerCase(), box = $('#em'), out = 'target="_blank" rel="noopener"';
async function draw() {
  let r; try { r = await api('/api/studio?a=dj&handle=' + encodeURIComponent(h)) } catch (e) { if (!box.firstChild) box.innerHTML = `<div class="nm" style="grid-column:1/-1"><h1>Manifest</h1><p>${e.status === 404 ? 'This channel isn’t here any more.' : esc(e.message)}</p></div>`; return }
  const d = r.dj, live = r.shows.find(s => s.status === 'live'), next = r.shows.filter(s => s.status === 'scheduled' && Date.parse(s.startsAt) > Date.now() - 36e5).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0], s = live || next, page = `/artist/${encodeURIComponent(d.handle)}`, name = s && billing(s).find(x => x && x !== d.name), price = next ? priceOf(next) : '';
  const html = `<a class="av${live ? ' live' : ''}" href="${page}" ${out} aria-label="${esc(d.name)} on Manifest"><span class="avatar"${d.avatar ? ` style="background-image:url('${esc(d.avatar)}')"` : ''}>${d.avatar ? '' : esc((d.name || '?')[0])}</span></a>
    <div class="nm"><h1>${esc(d.name)}</h1>${live ? `<p><span class="pill live">LIVE</span>${esc(name || 'On right now')}</p>` : next ? `<p>${esc(when(next.startsAt))}</p>${name ? `<p>${esc(name)}</p>` : ''}` : '<p>Follow, and know when they go live</p>'}</div>
    <div class="go"><a class="btn ${live ? 'live' : 'primary'}" href="${s ? `/watch/${encodeURIComponent(s.slug)}` : page}" ${out}>${live ? 'Watch now' : next ? next.free ? 'Get a free ticket' : `Get a ticket, ${esc(price.replace('From ', 'from '))}` : 'Follow'}</a><a href="/" ${out} aria-label="Manifest"><img src="/assets/manifest-gold.png" width="69" height="30" alt=""></a></div>`;
  if (box.dataset.h !== html) { box.innerHTML = html; box.dataset.h = html }
}
draw(); every(60000, draw, 1);
