// A shared clip: 30 seconds of a live show, with a way in to the show.
import { $, api, esc, when, share, billing } from './common.js';
import { ic } from './icons.js';

const app = $('#app');
const id = (location.pathname.split('/')[2] || new URLSearchParams(location.search).get('id') || '').replace(/[^a-f0-9]/g, '');
async function main() {
  let r;
  try { r = await api('/api/fan?a=clip&id=' + id) } catch (e) { app.innerHTML = `<div class='card' style='max-width:520px;margin:30px auto'><h1>Clip not found</h1><p class='steel'>${esc(e.message)}</p><a class='btn primary' href='/'>See shows</a></div>`; return }
  const s = r.show, c = r.clip, who = billing(s)[0] || 'Manifest Live';
  document.title = `${who} · clip · Manifest Live`;
  app.innerHTML = `<div style='max-width:720px;margin:0 auto'>
    <div id='cp' style='aspect-ratio:16/9;background:#000;border-radius: var(--r);overflow:hidden'></div>
    <h1 style='margin:14px 0 2px'>${esc(who)}</h1>
    <p class='steel' style='margin:0'>${esc(s.title && s.title !== s.artist ? s.title + ' · ' : '')}Clipped by ${esc(c.by)} · ${esc(when(new Date(c.at).toISOString()))}</p>
    <div class='row' style='margin-top:14px;gap:10px;flex-wrap:wrap'><button class='btn' id='sh'>Share</button>
      <a class='btn' href='/friends#clip/${id}'>Post on Manifest</a>
      <a class='btn vip' href='/watch/${encodeURIComponent(s.slug)}'>${s.status === 'live' ? ic('dot') + 'Watch it live now' : s.status === 'ended' ? 'Watch the show' : 'Get tickets'}</a></div></div>`;
  $('#sh').addEventListener('click', () => share(`${who} on Manifest Live`, location.href));
  const box = $('#cp');
  if (!r.play) { box.innerHTML = `<div class='empty' style='color:#fff'>This clip is still being made. Check back in a minute.</div>`; return }
  await customElements.whenDefined('mux-player').catch(() => {});
  const p = document.createElement('mux-player');
  p.setAttribute('playback-id', r.play.playbackId);
  p.setAttribute('stream-type', 'on-demand');
  p.setAttribute('accent-color', '#d9b978');
  p.setAttribute('metadata-video-title', who + ' clip');
  if (r.play.token) p.setAttribute('playback-token', r.play.token); else p.setAttribute('extra-source-params', r.play.params);
  p.style.cssText = 'width:100%;height:100%';
  box.appendChild(p);
}
main();
