// A channel's own page (/artist/handle, and the old /dj/handle): the photo with the name over it, one gold button (Follow, or Watch now while they're live),
// the next show, a few words about them, their music (nothing from Spotify or SoundCloud loads until it's tapped), their artists, and what's been.
// A manager's or agent's sales link (?ref=CODE) is passed on to every show on the page, so the sale counts for them.
import { $, api, esc, share, store, every, modal, priceOf, soon, toCome } from './common.js';
import { day, clock, both, showTime } from './time.js';
import { ic } from './icons.js';
import { followBtn, count, wireFollow, isFollowing } from './follow.js';
import { joinRow, wireJoin } from './member.js';

const handle = decodeURIComponent(location.pathname.split('/')[2] || '').toLowerCase();
const ref = String(new URLSearchParams(location.search).get('ref') || '').toUpperCase();
const refQ = /^[A-Z0-9]{4,10}$/.test(ref) ? '?ref=' + ref : '';
const app = $('#app'), url = s => `/watch/${encodeURIComponent(s.slug)}${refQ}`, nameOf = s => s.title || s.artist, mine = s => !!store.get('mtl:pass:' + s.slug);

/* ---------- shows: the next one large, the rest in a row that slides ---------- */
const pic = (s, ph) => `<div class="art"${s.poster ? ` style="background-image:url('${esc(s.poster)}')"` : ''}>${s.poster ? '' : `<div class="ph">${ph || esc(nameOf(s))}</div>`}</div>`;
const card = s => `<a class="showcard" href="${url(s)}" data-art>${pic(s)}<div class="meta"><h3>${esc(nameOf(s))}</h3><p>${esc(day(s.startsAt))}${s.status === 'ended' ? '' : ', ' + esc(clock(s.startsAt))}</p><p>${s.status === 'ended' ? s.replay ? 'Replay' : 'Ended' : mine(s) ? 'You have a ticket' : esc(priceOf(s))}</p></div></a>`;
const words = s => mine(s) ? 'Open the show' : s.free ? 'Get a free ticket' : `Get a ticket, ${priceOf(s).replace('From ', 'from ')}`;
function big(s) {   // the show that's on, or the next one
  const live = s.status === 'live', home = both(s.startsAt), P = live ? [s.watching > 1 ? `${s.watching} watching` : 'On right now', mine(s) ? 'You have a ticket' : priceOf(s)] : [`${day(s.startsAt)}, ${clock(s.startsAt)}`, soon(s.startsAt) + (home ? `. That’s ${home}` : ''), mine(s) ? 'You have a ticket' : ''];
  const t = showTime(s.startsAt).tile || {}, seal = `<b>${esc(t.big || '')}</b><span>${esc(String(t.top || '').replace(/^\S+\s/, ''))}</span>`;   // no flyer: the day, in the ring
  return `<a class="f-next showcard" href="${url(s)}" data-art>${pic(s, seal)}<div class="meta"><h3>${esc(nameOf(s))}</h3>${P.filter(Boolean).map(p => `<p>${esc(p)}</p>`).join('')}</div>${live ? '' : `<span class="btn">${esc(words(s))}</span>`}</a>`;
}

/* ---------- music: Spotify and SoundCloud play right here, once they're tapped ----------
   Short share links (spotify.link, on.soundcloud.com) can't be played inside a page, so those stay links. */
function player(k, link, name) {
  if (k === 'spotify') {
    const m = /^https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(artist|album|track|playlist|show|episode)\/([A-Za-z0-9]{10,40})/.exec(link || ''); if (!m) return null;
    return { src: `https://open.spotify.com/embed/${m[1]}/${m[2]}?theme=0`, tall: !/track|episode/.test(m[1]), title: `${name} on Spotify`, allow: 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture' };
  }
  let u; try { u = new URL(link) } catch { return null }
  const p = u.pathname.split('/').filter(Boolean); if (!/^(www\.|m\.)?soundcloud\.com$/i.test(u.hostname) || !p.length) return null;
  const one = p.length === 2 && !['sets', 'tracks', 'albums', 'popular-tracks', 'reposts', 'likes'].includes(p[1]);
  return { src: 'https://w.soundcloud.com/player/?url=' + encodeURIComponent('https://soundcloud.com/' + p.join('/')) + '&color=%23a07a3c&auto_play=true&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false&visual=false', tall: !one, title: `${name} on SoundCloud`, allow: 'autoplay' };
}
const SITES = { spotify: 'Spotify', soundcloud: 'SoundCloud' }, plays = (L, name) => Object.keys(SITES).filter(k => player(k, L[k], name));
const music = (L, name) => { const P = plays(L, name); return P.length ? `<div class="lrows f-music">${P.map(k => `<button type="button" data-play="${k}" data-u="${esc(L[k])}" data-n="${esc(name)}">${ic('play')}<b>${SITES[k]}</b><span>Play it here</span></button>`).join('')}</div>` : '' };
document.addEventListener('click', e => {
  const b = e.target.closest('[data-play]'), p = b && player(b.dataset.play, b.dataset.u, b.dataset.n); if (!p) return;
  const f = document.createElement('iframe'); Object.assign(f, { src: p.src, title: p.title, allow: p.allow, className: 'f-player ' + b.dataset.play + (p.tall ? ' tall' : '') }); b.replaceWith(f);
});
// everything that's a link and not a player, on one line. A link to somewhere people know is called by its name
const KNOWN = { 'music.apple.com': 'Apple Music', 'youtube.com': 'YouTube', 'youtu.be': 'YouTube', 'music.youtube.com': 'YouTube Music', 'tiktok.com': 'TikTok', 'facebook.com': 'Facebook', 'x.com': 'X', 'twitter.com': 'X', 'twitch.tv': 'Twitch', 'bandcamp.com': 'Bandcamp', 'beatport.com': 'Beatport', 'mixcloud.com': 'Mixcloud', 'audiomack.com': 'Audiomack', 'tidal.com': 'Tidal', 'patreon.com': 'Patreon', 'linktr.ee': 'Linktree', 'spotify.link': 'Spotify', 'soundcloud.com': 'SoundCloud', 'open.spotify.com': 'Spotify' };
const site = (u, or) => { try { const h = new URL(u).hostname.replace(/^(www|m|on)\./, ''); return KNOWN[h] || KNOWN[h.split('.').slice(-2).join('.')] || or } catch { return or } };
function links(L, name) {
  const P = plays(L, name), A = [L.instagram && ['https://instagram.com/' + encodeURIComponent(L.instagram), 'Instagram'], ...Object.keys(SITES).map(k => L[k] && !P.includes(k) && [L[k], SITES[k]]), L.listen && [L.listen, site(L.listen, 'Music')], L.other && [L.other, site(L.other, 'Website')]].filter(Boolean);
  return A.length ? `<p class="f-links">${A.map(([h, t]) => `<a href="${esc(h)}" target="_blank" rel="noopener">${esc(t)}</a>`).join('')}</p>` : '';
}

// a bio pasted from somewhere else brings its line breaks along: a long line that stops mid-sentence runs on into the next one
const flow = t => String(t).trim().split('\n').reduce((a, l) => { const p = a[a.length - 1]; if (p && l.trim() && p.length > 30 && !/[.!?:…]\s*$/.test(p)) a[a.length - 1] = p.trimEnd() + ' ' + l.trim(); else a.push(l); return a }, []).join('\n');

/* ---------- the page ---------- */
// It's drawn once; every 45 seconds only what's on and coming up is refreshed, so a song that's playing keeps playing.
let D = null, on = null, next = null, added = null, was = '';
const sec = (id, title, html, more = '') => `<section class="sx" id="${id}"><div class="wrap"><div class="sech"><h2>${title}</h2>${more}</div>${html}</div></section>`;
// one gold button: Watch now while they're live, else Follow, and once you follow them, the ticket to their next show
function gold() {
  const f = isFollowing(D.handle), b = $('#upList .f-next .btn'); if (b && next) b.classList.toggle('primary', !on && f && !mine(next));
  $('#djsoon').textContent = on || next ? '' : `Nothing on the calendar yet.${f ? '' : ' Follow to get an alert when they go live.'}`;
}
function buttons() {
  $('#follow').innerHTML = `${on ? `<a class="btn primary" href="${url(on)}">Watch now</a>` : ''}${followBtn(D.handle, D.name, on ? 'q' : '')}<button type="button" class="btn sq" id="shareBtn" aria-label="Share ${esc(D.name)}">${ic('share')}</button>`;
}
// fresh: skip the few-second cache (right after Manifest books a show here); show: that new show, until the list has it
async function load(fresh, show) {
  if (show) added = show;
  let r;
  try { r = await api(`/api/studio?a=dj&handle=${encodeURIComponent(handle)}${fresh ? '&t=' + Date.now() : ''}`) }
  catch (e) {
    if (D || (app.dataset.gone && e.status !== 404)) return; const no = e.status === 404; delete app.dataset.wait; app.dataset.gone = 1;
    app.innerHTML = `<div class="wrap"><section class="pt"><h1>${no ? 'Nobody here' : 'That didn’t load'}</h1><p>${no ? 'There’s no channel at this address. The link may be old, or spelled another way.' : esc(e.message)}</p></section><p class="i-go">${no ? '' : '<a class="btn primary" href="">Try again</a>'}<a class="btn${no ? ' primary' : ''}" href="/channels">All channels</a></p></div>`; return;
  }
  if (app.dataset.gone) return location.reload();   // it came through on a later try
  const d = r.dj, shows = r.shows, t = s => Date.parse(s.startsAt) || 0;
  if (added && added.published !== false && !shows.some(s => s.id === added.id)) {
    const g = added.ga || {};
    shows.push({ id: added.id, slug: added.slug, title: added.title, artist: added.artist, startsAt: added.startsAt, status: 'scheduled', poster: added.poster || '', free: !(g.price > 0) && !g.nyp, ga: { price: g.price || 0, nyp: !!g.nyp }, vip: null });
  } else added = null;
  const live = shows.filter(s => s.status === 'live'), up = shows.filter(toCome).sort((a, b) => t(a) - t(b)), past = shows.filter(s => s.status === 'ended').sort((a, b) => t(b) - t(a)), first = !D, had = on && on.slug;
  D = d; on = live[0] || null; next = up[0] || null;
  if (first) draw(d);
  if (first || had !== (on && on.slug)) { buttons(); $('#chh').classList.toggle('on', !!on); $('#djlive').hidden = !on }
  const key = JSON.stringify([live, up, past, live.concat(up).map(mine)]); if (key === was) return; was = key;
  $('#liveSec').innerHTML = on ? sec('nowSec', 'On now', live.map(big).join('')) : '';
  $('#upSec').hidden = !next && !store.get('mtl:admin'); $('#upList').innerHTML = next ? big(next) : ''; $('.f-two').classList.toggle('one', $('#upSec').hidden || !$('#abouts').childElementCount);
  $('#moreSec').innerHTML = up.length > 1 ? sec('alsoSec', 'Also coming up', `<div class="slide">${up.slice(1, 13).map(card).join('')}</div>`) : '';
  $('#pastSec').innerHTML = past.length ? sec('beenSec', 'Past shows', `<div class="slide">${past.slice(0, 12).map(card).join('')}</div>`) : ''; gold();
  // signed in to the control room in this browser? then you can book this artist a show right here (fans never get this)
  if (first && store.get('mtl:admin')) import('./djbook.js').then(m => m.mountBooking({ d, sec: $('#upSec'), reload: s => load(true, s) })).catch(() => { });
}
function draw(d) {
  document.title = `${d.name} · Manifest Live`; const L = d.links || {}, name = d.name || '', av = $('#djav');
  if (!$('b', av)) av.innerHTML = '<b></b>'; $('b', av).textContent = [...(name.trim() || '?')][0]; $('b', av).setAttribute('aria-hidden', 'true');
  const im = $('img', av); if (d.avatar && !(im && im.getAttribute('src') === d.avatar)) { const i = new Image(); i.alt = ''; i.decoding = 'async'; i.src = d.avatar; i.onerror = () => { i.remove(); $('#chh').classList.add('nop') }; if (im) im.replaceWith(i); else av.append(i) } else if (!d.avatar && im) im.remove();
  $('#chh').classList.toggle('nop', !d.avatar); $('#djn').textContent = name; $('#djn').classList.toggle('long', name.length > 18);
  const who = d.kind && d.city ? `${d.kind} in ${d.city}` : d.kind || d.city || '', tags = [d.level > 2 ? '<b>Headliner</b>' : '', esc(d.genres)].filter(Boolean).join(', ');
  $('#djf').innerHTML = `${who ? `<span>${esc(who)}</span>` : ''}<span>${tags ? `<i>${tags}</i>` : ''}${count(d.handle, d.followers)}</span>`;
  const about = `${d.bio ? `<div class="f-bio"><p id="bio">${esc(flow(d.bio))}</p><button type="button" class="f-moreb" id="bioMore" aria-controls="bio" aria-expanded="false" hidden>More</button></div>` : ''}${links(L, name)}`, join = joinRow(d), mus = music(L, name);
  $('#djb').innerHTML = `<div id="liveSec"></div><div class="wrap f-two"><section class="sx" id="upSec" hidden><div class="sech"><h2>Next show</h2></div><div id="upList"></div></section>
    <div id="abouts">${about ? `<section class="sx" id="abSec"><div class="sech"><h2>About</h2></div>${about}</section>` : ''}${join ? `<div id="joinSec">${join}</div>` : ''}${mus ? `<section class="sx" id="listen"><div class="sech"><h2>Listen</h2></div>${mus}</section>` : ''}</div></div>
    <div id="moreSec"></div><div id="crewSec"></div><div id="pastSec"></div>`;
  delete app.dataset.wait;
  const b = $('#bio'), m = $('#bioMore'); if (b) { const cut = () => { if (!b.classList.contains('all')) m.hidden = b.scrollHeight - b.clientHeight < 6 }; cut(); addEventListener('resize', cut); if (document.fonts && document.fonts.ready) document.fonts.ready.then(cut); const all = b.textContent, short = all.replace(/\n+/g, '\n'); b.textContent = short; cut();
    m.addEventListener('click', () => { const on = b.classList.toggle('all'); b.textContent = on ? all : short; m.textContent = on ? 'Less' : 'More'; m.setAttribute('aria-expanded', String(on)) }) }
  document.addEventListener('mtl:follow', gold); wireFollow(); wireJoin(d); if (d.crew) crew(d).catch(() => { });
}
app.addEventListener('click', e => { if (e.target.closest('#shareBtn')) share(`${D.name} on Manifest Live`, `${location.origin}/artist/${encodeURIComponent(D.handle)}${refQ}`) });
addEventListener('scroll', () => document.documentElement.classList.toggle('stuck', scrollY > 90), { passive: true });

/* ---------- a crew's artists: everyone who set up their own page (lib/roster.js), with their music a tap away ---------- */
async function crew(d) {
  const list = (await api(`/api/roster?a=list&handle=${encodeURIComponent(d.handle)}`)).artists || []; if (!list.length) return;
  const face = m => `<div class="art"><b aria-hidden="true">${esc([...(m.name || '?')][0])}</b>${m.photo ? `<img src="${esc(m.photo)}" alt="" loading="lazy" decoding="async">` : ''}</div>`;
  $('#crewSec').innerHTML = sec('artSec', 'The artists', `<div class="f-wall">${list.map(m => `<div class="f-face"><button type="button" class="f-tap" data-m="${esc(m.slug)}" aria-haspopup="dialog">${face(m)}<h3>${esc(m.name)}</h3>${m.role ? `<p>${esc(m.role)}</p>` : ''}</button></div>`).join('')}</div>`);
  const open = m => modal(`<div class="f-who">${m.photo ? face(m) : ''}<h3>${esc(m.name)}</h3>${m.role ? `<p class="steel">${esc(m.role)}</p>` : ''}${m.bio ? `<p class="f-whob">${esc(m.bio)}</p>` : ''}${links(m.links || {}, m.name)}${music(m.links || {}, m.name)}<button type="button" class="btn block" data-sh>${ic('share')}Share</button></div>`,
    { onOpen: sh => sh.querySelector('[data-sh]').addEventListener('click', () => share(`${m.name}, ${d.name}`, `${location.origin}/artist/${encodeURIComponent(d.handle)}#${m.slug}`)) });
  $('#crewSec').addEventListener('click', e => { const b = e.target.closest('[data-m]'), m = b && list.find(x => x.slug === b.dataset.m); if (m) open(m) });
  const deep = list.find(m => '#' + m.slug === decodeURIComponent(location.hash)); if (deep) open(deep);
}

load();
every(45000, () => { if (!(document.activeElement && document.activeElement.closest('form'))) return load() });
