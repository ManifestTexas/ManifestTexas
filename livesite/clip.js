// A shared clip (/clip/ID): 30 seconds of a live show, whose show it is, and the way in.
import { $, api, esc, share, billing } from './common.js';
import { day, showTime } from './time.js';

const app = $('#app'), id = (location.pathname.split('/')[2] || new URLSearchParams(location.search).get('id') || '').replace(/[^a-f0-9]/g, '');
async function main() {
  let r; try { r = await api('/api/fan?a=clip&id=' + id) } catch (e) {
    const gone = e.status === 404; app.innerHTML = `<div class="wrap"><h1>${gone ? 'No clip here' : 'That didn’t load'}</h1><p>${gone ? 'It may have been taken down, or the address is missing a letter.' : esc(e.message)}</p><div class="yn">${gone ? '<a class="btn primary block" href="/#shows">See the shows</a>' : '<button type="button" class="btn primary block">Try again</button>'}</div></div>`;
    const b = $('button', app); if (b) b.addEventListener('click', () => location.reload()); if (gone) { const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex'; document.head.append(m) } return;
  }
  const s = r.show, c = r.clip, [who, sub] = billing(s), live = s.status === 'live', up = s.status === 'scheduled', box = $('#cp'); document.title = `${who} · Clip · Manifest Live`;
  $('.wrap', app).innerHTML = `<h1>${esc(who || 'Manifest')}</h1><p>${sub && !/\bpresents?\b/i.test(sub) ? `${esc(sub)}. ` : ''}Clipped by ${esc(c.by)}, ${esc(day(c.at))}.${up ? ` The show is on ${esc(showTime(s.startsAt).short)}.` : ''}</p>
    <div class="yn"><a class="btn ${live ? 'live' : 'primary'} block" href="/watch/${encodeURIComponent(s.slug)}">${live ? 'Watch it live' : up ? 'Get a ticket' : 'See the show'}</a><div class="two"><button type="button" class="btn" id="sh">Share</button><a class="btn" href="/friends#clip/${id}">Post on Social</a></div></div>`;
  $('#sh').addEventListener('click', () => share(`${who} on Manifest`, location.href));
  if (!r.play) { box.innerHTML = '<p>This clip is still being made. It’ll be here in a minute.</p>'; setTimeout(async () => { const x = await api('/api/fan?a=clip&id=' + id).catch(() => null); if (x && x.play) location.reload() }, 20000); return }
  const sorry = t => { box.innerHTML = `<p>${t}<button type="button" class="btn">Try again</button></p>`; $('button', box).addEventListener('click', () => location.reload()) };
  if (!await Promise.race([customElements.whenDefined('mux-player').then(() => 1), new Promise(r => setTimeout(r, 15000))])) return sorry('The video player didn’t load. Check your signal.'); const p = document.createElement('mux-player');
  for (const [k, v] of Object.entries({ 'playback-id': r.play.playbackId, 'stream-type': 'on-demand', 'accent-color': '#d9b978', 'metadata-video-title': `${who} clip`, playsinline: '', autoplay: 'any', loop: '' })) p.setAttribute(k, v);
  p.setAttribute('poster', '');   // it plays at once, and the stream's own still is of another moment
  if (r.play.token) p.setAttribute('playback-token', r.play.token); else p.setAttribute('extra-source-params', r.play.params); box.replaceChildren(p);
  // it can't play (the show was taken down, or the signal went): said in our words, on black
  p.addEventListener('error', () => { if (p.isConnected) sorry('This clip isn’t playing right now.') });
}
main();
