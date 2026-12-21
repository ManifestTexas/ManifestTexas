// An artist's public channel (/artist/handle, and the old /dj/handle): who they are, when they're live, their Spotify and
// SoundCloud to play right here, and a follow button.
// A manager's or agent's sales link (?ref=CODE) is passed on to every show on the page, so the sale counts for them.
import { $, api, esc, money, when, toast, busy, share, store, every } from './common.js';
import { ic } from './icons.js';

const handle = decodeURIComponent(location.pathname.split('/')[2] || '').toLowerCase();
const ref = String(new URLSearchParams(location.search).get('ref') || '').toUpperCase();
const refQ = /^[A-Z0-9]{4,10}$/.test(ref) ? '?ref=' + ref : '';
const app = $('#app');

function card(s) {
  const price = s.free ? 'Free' : s.ga.nyp ? `From ${money(s.ga.price)}` : money(s.ga.price);
  const tags = [
    s.status === 'live' ? '<span class="pill live">Live</span>' : '',
    s.status === 'live' && s.watching ? `<span class="pill count">\u{1F465} ${s.watching}</span>` : '',
    s.status === 'ended' && s.replay ? '<span class="pill">Replay</span>' : '',
    s.vip ? '<span class="pill vip">VIP</span>' : ''
  ].join('');
  return `<a class="showcard ${s.status === 'live' ? 'is-live' : ''}" href="/watch/${encodeURIComponent(s.slug)}${refQ}">
    <div class="art" ${s.poster ? `style="background-image:url('${esc(s.poster)}')"` : ''}>${s.poster ? '' : `<div class="ph">${esc(s.title || s.artist)}</div>`}<div class="tags">${tags}</div></div>
    <div class="meta"><h3>${esc(s.title || s.artist)}</h3><p>${esc(when(s.startsAt))} · ${price}</p></div>
  </a>`;
}

/* ---------- Listen: the artist's Spotify and SoundCloud, playable right on the page ----------
   Short share links (spotify.link, on.soundcloud.com) can't be played inside a page, so those stay a button. */
function spotifyPlayer(url, name) {
  const m = /^https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(artist|album|track|playlist|show|episode)\/([A-Za-z0-9]{10,40})/.exec(url || '');
  if (!m) return '';
  const tall = !(m[1] === 'track' || m[1] === 'episode');
  return `<iframe class="player${tall ? ' tall' : ''}" title="${esc(name)} on Spotify" src="https://open.spotify.com/embed/${m[1]}/${m[2]}?theme=0" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe>`;
}
function soundcloudPlayer(url, name) {
  let u; try { u = new URL(url) } catch { return '' }
  if (!/^(www\.|m\.)?soundcloud\.com$/i.test(u.hostname)) return '';
  const parts = u.pathname.split('/').filter(Boolean);
  if (!parts.length) return '';
  const one = parts.length === 2 && !['sets', 'tracks', 'albums', 'popular-tracks', 'reposts', 'likes'].includes(parts[1]);
  const src = 'https://w.soundcloud.com/player/?url=' + encodeURIComponent('https://soundcloud.com/' + parts.join('/')) +
    '&color=%23e9edf1&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false&visual=false';
  return `<iframe class="player${one ? '' : ' tall'}" title="${esc(name)} on SoundCloud" src="${esc(src)}" loading="lazy" allow="autoplay"></iframe>`;
}
const css = document.createElement('style');
css.textContent = `
#listen .players { display: grid; gap: 14px; }
@media (min-width: 860px) { #listen .players.two { grid-template-columns: 1fr 1fr; align-items: start; } }
#listen iframe.player { display: block; width: 100%; height: 166px; border: 0; border-radius: var(--r); background: #121212; }
#listen iframe.player.tall { height: 352px; }
`;
document.head.appendChild(css);

// The page is drawn once; every 45 seconds only the show lists are refreshed, so a song playing in Listen keeps playing.
let drawn = false, added = null;
// fresh: skip the few-second cache (right after Manifest Texas books a show here); show: that new show, until the list has it
async function load(fresh, show) {
  if (show) added = show;
  let r;
  try { r = await api(`/api/studio?a=dj&handle=${encodeURIComponent(handle)}${fresh ? '&t=' + Date.now() : ''}`) }
  catch (e) { if (!drawn) app.innerHTML = `<div class="empty" style="margin:40px 0">${esc(e.message)} <a href="/">See all shows</a></div>`; return }
  const d = r.dj, shows = r.shows;
  const live = shows.filter(s => s.status === 'live');
  if (added && added.published !== false && !shows.some(s => s.id === added.id)) {
    const g = added.ga || {};
    shows.push({ id: added.id, slug: added.slug, title: added.title, artist: added.artist, startsAt: added.startsAt, status: 'scheduled', poster: added.poster || '',
      free: !(g.price > 0) && !g.nyp, ga: { price: g.price || 0, nyp: !!g.nyp }, vip: added.vip && added.vip.enabled ? added.vip : null });
  } else added = null;
  const up = shows.filter(s => s.status === 'scheduled').sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const past = shows.filter(s => s.status === 'ended').sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));
  if (!drawn) {
    draw(d); drawn = true;
    // signed in to the control room in this browser? then you can book this artist a show right here (fans never get this)
    if (store.get('mtl:admin')) import('./djbook.js').then(m => m.mountBooking({ d, sec: $('#upSec'), reload: s => load(true, s) })).catch(() => { });
  }
  $('#djav').classList.toggle('live', live.length > 0);
  $('#djlive').style.display = live.length ? '' : 'none';
  $('#liveSec').innerHTML = live.length ? `<section class="section"><h2><span class="pill live">Live</span> Streaming now</h2><div class="shows">${live.map(card).join('')}</div></section>` : '';
  $('#upList').innerHTML = up.map(card).join('') || `<div class="empty">No streams on the calendar. Follow ${esc(d.name)} to hear when they go live.</div>`;
  $('#pastSec').innerHTML = past.length ? `<section class="section"><h2>Past streams</h2><div class="shows">${past.slice(0, 12).map(card).join('')}</div></section>` : '';
}

function draw(d) {
  document.title = `${d.name} · Manifest Texas Live`;
  const L = d.links || {};
  const players = [spotifyPlayer(L.spotify, d.name), soundcloudPlayer(L.soundcloud, d.name)].filter(Boolean);
  const btn = (href, label) => `<a class="btn sm" href="${esc(href)}" target="_blank" rel="noopener">${label}</a>`;
  app.innerHTML = `
  <section class="djhero">
    <div class="avatar" id="djav" style="${d.avatar ? `background-image:url('${esc(d.avatar)}')` : ''}">${d.avatar ? '' : esc((d.name || '?')[0])}</div>
    <div>
      <span class="pill live" id="djlive" style="display:none">Live now</span>
      <h1 style="font-size:clamp(36px,8vw,64px);margin-top:6px">${esc(d.name)}</h1>
      <div class="steel">${esc([d.kind, d.city, d.genres].filter(Boolean).join(' · '))}</div>
    </div>
  </section>
  ${d.bio ? `<p class="steel" style="white-space:pre-line;max-width:720px">${esc(d.bio)}</p>` : ''}
  <div class="links">
    ${L.instagram ? btn('https://instagram.com/' + encodeURIComponent(L.instagram), 'Instagram') : ''}
    ${L.spotify ? btn(L.spotify, 'Spotify') : ''}
    ${L.soundcloud ? btn(L.soundcloud, 'SoundCloud') : ''}
    ${L.listen ? btn(L.listen, 'Listen') : ''}
    ${L.other ? btn(L.other, 'Website') : ''}
    <button class="btn sm" id="shareBtn">${ic('share')}Share</button>
  </div>
  <div id="liveSec"></div>
  <section class="section" id="upSec"><h2>Upcoming streams</h2><div class="shows" id="upList"></div></section>
  ${players.length ? `<section class="section" id="listen"><h2>Listen</h2><div class="players${players.length > 1 ? ' two' : ''}">${players.join('')}</div></section>` : ''}
  <div id="pastSec"></div>
  <section class="section" id="follow"><div class="card">
    <h2 style="font-size:28px">Follow ${esc(d.name)}</h2>
    <p class="steel" style="margin:6px 0 14px">Get an email when ${esc(d.name)} goes live or drops a new stream.</p>
    <form class="follow" id="ff"><label class="field"><span>First name</span><input type="text" name="name" maxlength="30" autocomplete="given-name"></label>
      <label class="field"><span>Email</span><input type="email" name="email" required autocomplete="email"></label><button class="btn primary">Follow</button></form>
    <p class="fine" style="margin:10px 0 0">By following you agree to get emails from Manifest Texas. We don't sell or share your info. Unsubscribe anytime. <a href="/privacy">Privacy policy</a></p>
  </div></section>`;
  $('#shareBtn').addEventListener('click', () => share(`${d.name} on Manifest Texas Live`, `${location.origin}/artist/${encodeURIComponent(d.handle)}${refQ}`));
  $('#ff').addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target, b = f.querySelector('button'); busy(b, true);
    try { await api('/api/public', { a: 'follow', email: f.email.value, name: f.name.value, dj: d.handle }); f.reset(); toast(`You're following ${d.name}`) }
    catch (err) { toast(err.message, true) }
    busy(b, false);
  });
}

load();
every(45000, () => { if (!(document.activeElement && document.activeElement.closest('form'))) return load() });
