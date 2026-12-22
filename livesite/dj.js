// An artist's public channel (/artist/handle, and the old /dj/handle): who they are, when they're live, their Spotify and
// SoundCloud to play right here, and a follow button.
// A manager's or agent's sales link (?ref=CODE) is passed on to every show on the page, so the sale counts for them.
import { $, api, esc, money, when, toast, busy, share, store, every, modal } from './common.js';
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
  <div id="liveSec"></div><div id="crewSec"></div>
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
  if (d.kind === 'Collective') crew(d).catch(() => { });
  $('#shareBtn').addEventListener('click', () => share(`${d.name} on Manifest Texas Live`, `${location.origin}/artist/${encodeURIComponent(d.handle)}${refQ}`));
  $('#ff').addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target, b = f.querySelector('button'); busy(b, true);
    try { await api('/api/public', { a: 'follow', email: f.email.value, name: f.name.value, dj: d.handle }); f.reset(); toast(`You're following ${d.name}`) }
    catch (err) { toast(err.message, true) }
    busy(b, false);
  });
}

/* ---------- a collective's artists: everyone who set up their own page (lib/roster.js), with their music a tap away ---------- */
async function crew(d) {
  const list = (await api(`/api/roster?a=list&handle=${encodeURIComponent(d.handle)}`)).artists || []; if (!list.length) return;
  const c = document.createElement('style');
  c.textContent = `
#crewSec .crew { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(150px, 44%), 1fr)); gap: 14px 12px; max-width: ${Math.min(6, list.length) * 230}px; }
#crewSec .crew button { display: block; width: 100%; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.crewpic { display: grid; place-items: center; aspect-ratio: 4/5; border: 1px solid var(--line2); border-radius: var(--r); background: var(--panel2) center 25%/cover; font: 400 64px/1 var(--display); color: var(--gold3); transition: border-color .2s; }
#crewSec .crew button:hover .crewpic, #crewSec .crew button:focus-visible .crewpic { border-color: var(--gold); }
#crewSec .crew b { display: block; margin-top: 10px; font: 400 23px/1.1 var(--display); letter-spacing: .02em; overflow-wrap: anywhere; } #crewSec .crew small { display: block; margin-top: 3px; color: var(--steel); font-size: 13.5px; }
.crewsheet { clear: both; } .crewsheet .crewpic { width: min(100%, 280px); margin: 0 auto 16px; } .crewsheet h2, .crewsheet .role { text-align: center; } .crewsheet .role { color: var(--gold2); margin: 2px 0 12px; } .crewsheet p.bio { white-space: pre-line; color: var(--steel); } .crewsheet .links { justify-content: center; margin: 14px 0; } .crewsheet iframe.player { display: block; width: 100%; height: 166px; border: 0; border-radius: var(--r); background: #121212; margin-top: 12px; } .crewsheet iframe.player.tall { height: 352px; }`;
  document.head.appendChild(c);
  const pic = m => `<span class="crewpic" style="${m.photo ? `background-image:url('${esc(m.photo)}')` : ''}">${m.photo ? '' : esc(m.name[0] || '?')}</span>`;
  $('#crewSec').innerHTML = `<section class="section"><h2>The artists</h2><div class="crew">${list.map(m => `<button type="button" data-m="${esc(m.slug)}" aria-haspopup="dialog">${pic(m)}<b>${esc(m.name)}</b>${m.role ? `<small>${esc(m.role)}</small>` : ''}</button>`).join('')}</div></section>`;
  const open = m => {
    const L = m.links || {}, b = (href, label) => `<a class="btn sm" href="${esc(href)}" target="_blank" rel="noopener">${label}</a>`, url = `${location.origin}/artist/${encodeURIComponent(d.handle)}#${m.slug}`;
    modal(`<div class="crewsheet">${pic(m)}<h2>${esc(m.name)}</h2><p class="role">${esc([m.role, d.name].filter(Boolean).join(' · '))}</p>${m.bio ? `<p class="bio">${esc(m.bio)}</p>` : ''}
      <div class="links">${L.instagram ? b('https://instagram.com/' + encodeURIComponent(L.instagram), 'Instagram') : ''}${L.spotify ? b(L.spotify, 'Spotify') : ''}${L.soundcloud ? b(L.soundcloud, 'SoundCloud') : ''}<button type="button" class="btn sm" data-sh>${ic('share')}Share</button></div>${spotifyPlayer(L.spotify, m.name)}${soundcloudPlayer(L.soundcloud, m.name)}</div>`, { onOpen: sh => sh.querySelector('[data-sh]').addEventListener('click', () => share(`${m.name} · ${d.name}`, url)) });
  };
  $('#crewSec').addEventListener('click', e => { const b = e.target.closest('[data-m]'), m = b && list.find(x => x.slug === b.dataset.m); if (m) open(m) });
  const deep = list.find(m => '#' + m.slug === decodeURIComponent(location.hash)); if (deep) open(deep);
}

load();
every(45000, () => { if (!(document.activeElement && document.activeElement.closest('form'))) return load() });
