// The home page: the next show (or the one that's live) on the venue's big screen, then what's coming up, the rooms, channels, and alerts.
import { $, api, esc, toast, busy, every, billing, soon, toCome, priceOf, store, net } from './common.js';
import { ic } from './icons.js';
import { fans, isFollowing } from './follow.js';
import { day, clock, both, showTime } from './time.js';
import { fill, remember } from './whoami.js';
import { light, put } from './bigscreen.js';

const watchUrl = s => '/watch/' + encodeURIComponent(s.slug), have = s => !!store.get('mtl:pass:' + s.slug), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- the big screen ---------- */
const spots = c => c.live.left + c.mix.left;
// what it is, in one line for somebody who has never been here: a competition and how it's decided, or a show and the two ways to watch it
const said = (s, sub, c) => c ? `A live DJ competition. ${c.weight <= .05 ? 'The crowd votes for the winner.' : c.weight >= .95 ? 'The judges score every set.' : 'The judges score every set, the crowd votes.'}` : `${sub && !/\bpresents?\b/i.test(sub) ? `${sub}, live ${s.venue ? 'from ' + s.venue : 'online'}` : s.venue ? 'Live from ' + s.venue : 'A live show, online'}. Watch on your phone, or walk into the room in VR.`;
function now(s, c) {
  const live = s.status === 'live', [name, sub] = billing(s), far = soon(s.startsAt), home = both(s.startsAt), kind = known.find(x => x.slug === s.slug);
  put(name);
  $('#nWhen').innerHTML = live ? `<span class="pill live">Live now</span>` : `${esc(far === 'Any minute' ? 'Any minute now' : `${/^(Tonight|Today|Tomorrow)$/.test(far) ? far : day(s.startsAt)}, ${clock(s.startsAt)}`)}`;
  $('#nSub').textContent = `${live && s.watching > 1 ? `${s.watching} people are in the room. ` : ''}${live && !kind ? 'Watch on your phone, or walk into the room in VR.' : said(s, sub, kind)} ${home && !live ? `That’s ${home}. ` : ''}${live ? kind ? 'Watch, or walk in.' : '' : have(s) ? 'You have a ticket.' : s.free ? 'Free to watch.' : `${priceOf(s)}.`}`.trim();
  $('#nGo').dataset.go = s.slug; $('#nGo')._h = 0;
  $('#nAct').innerHTML = `<a class="btn primary" href="${watchUrl(s)}">${live ? 'Watch now' : have(s) ? 'Open the show' : s.free ? 'Get a free ticket' : 'Get a ticket'}</a><a class="btn" href="/vr/${encodeURIComponent(s.slug)}">Walk in</a>`;
  $('#nDj').innerHTML = c ? `<a class="ndj" href="/compete/${encodeURIComponent(c.slug)}">${spots(c) ? `DJs, ${spots(c)} ${spots(c) === 1 ? 'spot is' : 'spots are'} open` : 'DJs, the lineup is full'}<b>${spots(c) ? 'Apply' : 'Join the waitlist'}</b></a>` : '';
}
// the room comes alive once the page has settled: a short silent loop, only on a good connection, only while it's on screen
function alive() {
  const c = navigator.connection; if (calm || net.lite || (c && (c.saveData || /2g|3g/.test(c.effectiveType || '')))) return;
  const wide = matchMedia('(min-aspect-ratio: 1/1)').matches, v = document.createElement('video'); v.muted = v.loop = v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.preload = 'auto';
  const hevc = v.canPlayType('video/mp4; codecs="hvc1.1.6.L93.B0"') === 'probably';
  v.src = `/media/room-club-${wide ? 'w1' : 'v1'}${hevc ? '-h' : ''}.mp4`; v.addEventListener('playing', () => v.classList.add('on'), { once: true }); v.addEventListener('error', () => v.remove()); $('#room picture').after(v);
  new IntersectionObserver(E => { E[0].isIntersecting ? v.play().catch(() => v.remove()) : v.pause() }).observe($('#hero'));
}
addEventListener('load', () => setTimeout(alive, 900));

/* ---------- what's coming up: streams and shows in person, one list, soonest first ---------- */
const card = x => `<a class="showcard ${x.live ? 'is-live' : ''}" href="${esc(x.href)}" ${x.out ? 'target="_blank" rel="noopener"' : 'data-art'}>
    <div class="art" ${x.img ? `data-bg="${esc(x.img)}"` : ''}>${x.img ? '' : `<div class="ph">${esc(x.name)}</div>`}${x.live ? '<div class="tags"><span class="pill live">Live</span></div>' : ''}</div>
    <div class="meta"><h3>${esc(x.name)}</h3><p>${esc(x.when)}</p><p>${esc(x.where)}</p>${x.go ? `<div class="cgo" data-go="${esc(x.go)}"></div>` : ''}</div></a>`;
const stream = s => ({ go: s.status === 'ended' ? '' : s.slug, at: Date.parse(s.startsAt), live: s.status === 'live', href: watchUrl(s), img: s.poster, name: billing(s)[0], when: s.status === 'live' ? 'On right now' : `${day(s.startsAt)}, ${clock(s.startsAt)}`, where: have(s) ? 'You have a ticket' : `Online, ${priceOf(s).replace('Free', 'free').replace('From ', 'from ')}` });
let shows = [], comps = [], known = [], inPerson = [], drawn = '';   // known: every competition there is, open or not (it says what the show on the screen is)
function draw() {
  const live = shows.filter(s => s.status === 'live'), up = shows.filter(toCome), past = shows.filter(s => s.status === 'ended' && s.replay), first = live[0] || up[0], mine = first && comps.find(c => c.slug === first.slug), others = comps.filter(c => c !== mine);
  const key = JSON.stringify([shows, comps, known.length, inPerson.length, shows.filter(have).length]); if (key === drawn) return; drawn = key;   // nothing new: leave the page (and where it's scrolled) alone
  if (first) now(first, mine); else light('Manifest');
  const L = [...live, ...up].map(stream).concat(inPerson).sort((a, b) => !!b.live - !!a.live || a.at - b.at);
  $('#upShows').innerHTML = L.length ? L.map(card).join('') : none('Nothing on the calendar yet.', '<a class="btn" href="/channels">See who plays here</a>');
  $('#compSec').hidden = !others.length; $('#compShows').innerHTML = others.map(c => `<a href="/compete/${encodeURIComponent(c.slug)}"><b>${esc(c.title)}</b><span>${esc(`${day(c.startsAt)}, ${clock(c.startsAt)}. ${c.open ? `Apply by ${day(c.deadline + "T12:00:00")}` : "Sign-up is closed"}`)}</span></a>`).join('');
  $('#pastSec').hidden = !past.length; $('#pastShows').innerHTML = past.map(s => card({ ...stream(s), when: day(s.startsAt), where: 'Replay' })).join(''); paintGo(); going();
  if (!first) quiet();
}
// nothing coming up: the big screen doesn't point at an empty list
function none(t, b) { return `<div class="empty hm-none"><p>${t}</p>${b}</div>` }
function quiet() { $('#nWhen').textContent = 'Live shows, wherever you are'; $('#nSub').textContent = 'The next one isn’t on the calendar yet. We’ll email you when it is.'; $('#nAct').innerHTML = '<a class="btn primary" href="#follow">Tell me first</a><a class="btn" href="/vr">Walk in</a>'; $('#nDj').innerHTML = ''; $('#nGo').hidden = true }
// who's going (list.js), only when somebody is: under the show on the big screen, and on each show's card. Last time's answer shows at once
let G = store.get('mtl:going', {}) || {}, LL = null, goAt = 0;
function paintGo() { if (LL) for (const el of document.querySelectorAll('[data-go]')) { const d = G[el.dataset.go], h = d && LL.total(d) ? `${LL.faces(d.list, el.id ? 5 : 4, el.id ? 30 : 26)}<span>${LL.say(d)}</span>` : ''; if (el._h !== h) { el._h = h; el.innerHTML = h; el.hidden = !h } } }
async function going() {
  const any = () => Object.keys(G).length, get = async () => { if (!LL && any()) LL = await import('./list.js').catch(() => null); paintGo() }; await get(); if (Date.now() - goAt < 12e4) return; goAt = Date.now();
  try { const t = store.get('mtl:me'), r = t && t.tok ? await api('/api/list', { a: 'home' }, { headers: { authorization: 'Bearer ' + t.tok } }) : await api('/api/list?a=home'); G = r.shows || {}; store.set('mtl:going', G) } catch { } get();
}
async function load() { try { shows = (await api('/api/public?a=shows')).shows || []; store.set('mtl:shows', shows.slice(0, 6)); draw() } catch (e) { if (!drawn) { light('Manifest'); $('#upShows').innerHTML = none(esc(e.message), '<button type="button" class="btn">Try again</button>'); $('#upShows button').addEventListener('click', ev => { busy(ev.currentTarget, true); load() }) } } }
async function loadComps() { try { const r = await api('/api/compete?a=list'); comps = (r.comps || []).slice(0, 6); known = [...(r.comps || []), ...(r.closed || [])]; if (drawn) draw() } catch { } }

/* ---------- the rooms: the venue's own names and pictures ---------- */
const ROOMS = [['neon', 'Starlight Carnival', 'Four rides and a drone show'], ['cyber', 'Cyber Dome', 'Kinetic lights over a glass floor'], ['canyon', 'The Canyon', 'Balloon glow over red rock'], ['crystal', 'The Crystal Palace', 'Snow under the glass'], ['club', 'The Club', 'A ceiling made of light'], ['skyline', 'Neon Skyline', 'A rooftop, an airship, the city'],
  ['temple', 'The Lost Temple', 'A lantern release, stone and fire'], ['sun', 'Golden Hour', 'A kite festival at sunset'], ['bass', 'The Bass Pit', 'The pit, CO2 and red lasers'], ['vinyl', 'The Vinyl Room', 'Dig through the crates'], ['studio', 'The Studio', 'Sit in on a session'], ['under', 'The Underground', 'Velvet booths, low light']];
$('#roomList').innerHTML = ROOMS.map(([k, n, t]) => `<a class="rm" href="/vr?stage=${k}"><img src="/assets/img/room/${k}.webp?3" alt="" loading="lazy" decoding="async"><span><b>${n}</b><small>${t}</small></span></a>`).join('');

/* ---------- channels, alerts, and shows in person ---------- */
fill($('#followForm'));
$('#followForm').addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, btn = f.querySelector('button'); busy(btn, true);
  try { await api('/api/public', { a: 'follow', email: f.email.value, name: f.name.value, website: f.website.value }); remember(f); f.reset(); toast('You’re on the list. We’ll email you about new shows.') } catch (err) { toast(err.message, true) }
  busy(btn, false);
});
// live now first, then the ones you follow, then the most followed. The rest are on /channels
async function loadDjs() {
  try {
    const { channels = [] } = await api('/api/channels?a=list'), L = channels.slice().sort((a, b) => !!b.live - !!a.live || isFollowing(b.handle) - isFollowing(a.handle)).slice(0, 12);
    $('#djSec').hidden = !channels.length;
    $('#djList').innerHTML = L.map(c => `<a class="djchip" href="/artist/${encodeURIComponent(c.handle)}"><div class="avatar ${c.live ? 'live' : ''}">${c.avatar ? `<img src="${esc(c.avatar)}" alt="" loading="lazy" decoding="async">` : esc((c.name || '?')[0])}</div><b>${esc(c.name)}</b><span class="muted">${c.live ? 'Live now' : c.followers >= 25 ? fans(c.followers) : esc(c.city || c.genres || c.kind || '')}</span></a>`).join('');
  } catch { }
}
// from manifesttexas.com: the room and the stream sell together
async function loadTexas() {
  try {
    const r = await fetch('https://manifesttexas.com/public-snapshot.json', { cache: 'no-cache' }); if (!r.ok) return;
    const j = await r.json(), d = new Date(), today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, V = Object.fromEntries((j.venues || []).map(v => [v.id, v])), abs = u => /^https:\/\//.test(u || '') ? u : u ? 'https://manifesttexas.com' + u : '';
    inPerson = (j.events || []).filter(e => e.date >= today && ['announced', 'on-sale', 'sold-out'].includes(e.status) && e.venue !== 'mtlive').sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8).map(e => { const v = V[e.venue] || {};
      return { at: Date.parse(e.date + 'T20:00:00-06:00'), out: 1, href: /^https:\/\//.test(e.extUrl || '') ? e.extUrl : `https://manifesttexas.com/#show-${encodeURIComponent(e.id)}`, img: abs(e.thumb || e.flyer), name: e.artist, when: showTime(e.date + 'T12:00:00Z', { tz: 'UTC' }).day, where: e.status === 'sold-out' ? 'Sold out' : `In person, ${[v.name, v.city && !(v.name || '').includes(v.city) ? v.city : ''].filter(Boolean).join(', ')}` } });
    if (drawn) draw();
  } catch { }
}
{ const old = store.get('mtl:shows'); if (old && old.length) { shows = old.filter(s => s.status === 'live' || Date.parse(s.startsAt) > Date.now()); if (shows.length) draw() } }   // last time's list, until today's arrives
addEventListener('scroll', () => document.documentElement.classList.toggle('stuck', scrollY > innerHeight * .24), { passive: true });
addEventListener('pageshow', e => { if (e.persisted && drawn) draw() });   // came back to this page as it was left, maybe with a new ticket
load(); loadComps(); loadDjs(); loadTexas();
every(60000, () => { loadDjs(); return loadComps() });
every(30000, load);
