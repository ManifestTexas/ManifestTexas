// The home page: what's live or next (with its DJ competition), every other stream, shows in person, replays, artists, and alerts.
import { $, api, esc, money, when, toast, busy, every, billing, soon } from './common.js';
import { crowd } from './crowd.js';
import { ic } from './icons.js';
import { fans, isFollowing } from './follow.js';

const lights = crowd($('#crowd'), { touch: $('#hero') });
const priceOf = s => s.free ? 'Free' : s.ga.nyp ? `From ${money(Math.max(s.ga.price, 100))}` : money(s.ga.price);
const watchUrl = s => '/watch/' + encodeURIComponent(s.slug);
function card(s) {
  const [name, sub] = billing(s);
  const tags = [
    s.status === 'live' ? '<span class="pill live">Live</span>' : '',
    s.status === 'live' && s.watching ? `<span class="pill count">${ic('users')}${s.watching}</span>` : '',
    s.status === 'ended' && s.replay ? '<span class="pill">Replay</span>' : '',
    s.vip ? '<span class="pill vip">VIP</span>' : ''
  ].join('');
  return `<a class="showcard ${s.status === 'live' ? 'is-live' : ''}" href="${watchUrl(s)}">
    <div class="art" ${s.poster ? `style="background-image:url('${esc(s.poster)}')"` : ''}>${s.poster ? '' : `<div class="ph">${esc(name)}</div>`}<div class="tags">${tags}</div></div>
    <div class="meta"><h3>${esc(name)}</h3>${s.dj ? '<p class="djtag">Artist stream</p>' : ''}<p>${esc([sub, s.venue].filter(Boolean).join(' · '))}</p><p>${esc(when(s.startsAt))} · ${priceOf(s)}</p></div>
  </a>`;
}

/* ---------- the feature: what's live, or what's next ---------- */
const TX = 'America/Chicago', parts = iso => Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TX, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).formatToParts(new Date(iso)).map(x => [x.type, x.value]));
const spots = c => { const a = [c.live.left ? `${c.live.left} live` : '', c.mix.left ? `${c.mix.left} mix` : ''].filter(Boolean); return a.length ? `${a.join(' and ')} spot${c.live.left + c.mix.left === 1 ? '' : 's'} left` : 'Full: join the waitlist' };
const compRow = (c, name) => `<a class="fdj" href="/compete/${encodeURIComponent(c.slug)}">${ic('headphones')}<span><b>${esc(name || c.title)}</b><small>${esc(name ? spots(c) : `${c.when} · ${spots(c)}`)}</small></span><em>${c.approve ? 'Apply' : 'Sign up'}</em></a>`;
function feature(s, c) {
  const live = s.status === 'live', d = parts(s.startsAt), [name, sub] = billing(s), time = d.minute === '00' ? d.hour : `${d.hour}:${d.minute}`;
  return `<article class="feat">
    <a class="fart${s.poster ? '' : ' none'}" href="${watchUrl(s)}">${s.poster ? `<img src="${esc(s.poster)}" alt="${esc(name)} flyer">` : esc(name)}</a>
    <div class="fhead">${live ? `<span class="pill live">Live</span>${s.watching ? ` <span class="pill count">${ic('users')}${s.watching}</span>` : ''}` : `<span class="kick">${soon(s.startsAt)}</span>`}
      <h2><a href="${watchUrl(s)}">${esc(name)}</a></h2><p>${esc([sub, s.venue, s.city].filter(Boolean).join(' · '))}</p></div>
    <div class="fgo"><dl class="fwhen"><div><dt>${esc(d.weekday)}, ${esc(d.month)}</dt><dd>${esc(d.day)}</dd></div><div><dt>Texas time</dt><dd>${esc(time)} ${esc(d.dayPeriod)}</dd></div><div><dt>Ticket</dt><dd>${esc(priceOf(s).replace('From ', ''))}${s.ga && s.ga.nyp && !s.free ? '+' : ''}</dd></div></dl>
      <div class="acts"><a class="btn ${live ? 'live' : 'primary'}" href="${watchUrl(s)}">${live ? 'Watch now' : s.free ? 'Get my free ticket' : 'Get my ticket'}</a><a class="btn" href="/vr/${encodeURIComponent(s.slug)}">${ic('vr')}VR</a></div>
      ${c ? compRow(c, c.title === name ? 'DJs: enter the competition' : `DJs: enter ${c.title}`) : ''}</div>
  </article>`;
}

// shows, then competitions (a competition that's the featured show is offered right there instead of twice)
let shows = [], comps = [], drawn = '';
function draw() {
  const live = shows.filter(s => s.status === 'live'), up = shows.filter(s => s.status === 'scheduled'), past = shows.filter(s => s.status === 'ended');
  const first = live[0] || up[0], rest = [...live, ...up].filter(s => s !== first), mine = first && comps.find(c => c.slug === first.slug), others = comps.filter(c => c !== mine);
  const key = JSON.stringify([shows, comps]); if (key === drawn) return; drawn = key;   // nothing new: leave the page (and where it's scrolled) alone
  $('#feat').innerHTML = first ? feature(first, mine) : '<div class="empty">No streams on the calendar yet. <a href="#follow">Get an alert</a> and you\'ll hear first.</div>';
  $('#moreSec').hidden = !rest.length; $('#upShows').innerHTML = rest.map(card).join('');
  $('#compSec').hidden = !others.length; $('#compShows').innerHTML = others.map(c => compRow(c)).join('');
  $('#pastSec').hidden = !past.length; $('#pastShows').innerHTML = past.map(card).join('');
  const watching = live.reduce((a, s) => a + (s.watching || 0), 0);
  $('#liveCount').innerHTML = live.length ? `<span class="pill live">Live</span> ${watching ? `${watching} here now` : 'Right now'}` : 'Texas shows, live';
  lights.set(watching);
}
async function load() {
  try { shows = (await api('/api/public?a=shows')).shows || []; draw() }
  catch (e) { if (!drawn) $('#feat').innerHTML = `<div class="empty">${esc(e.message)}</div>` }
}
async function loadComps() { try { comps = ((await api('/api/compete?a=list')).comps || []).slice(0, 6); if (shows.length || drawn) draw() } catch { } }

$('#followForm').addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, btn = f.querySelector('button');
  busy(btn, true);
  try { await api('/api/public', { a: 'follow', email: f.email.value, name: f.name.value }); f.reset(); toast("You're on the list. See you at the next show!") }
  catch (err) { toast(err.message, true) }
  busy(btn, false);
});

// channels: live now first, then the ones you follow, then the most followed. The rest are on /channels
async function loadDjs() {
  try {
    const { channels = [] } = await api('/api/channels?a=list'), L = channels.slice().sort((a, b) => !!b.live - !!a.live || isFollowing(b.handle) - isFollowing(a.handle)).slice(0, 12);
    $('#djSec').hidden = !channels.length; $('#djAll').textContent = channels.length > 1 ? `See all ${channels.length}` : 'See channels';
    $('#djList').innerHTML = L.map(c => `<a class="djchip" href="/artist/${encodeURIComponent(c.handle)}">
      <div class="avatar ${c.live ? 'live' : ''}">${c.avatar ? `<img src="${esc(c.avatar)}" alt="" loading="lazy" decoding="async">` : esc((c.name || '?')[0])}</div>
      <b>${esc(c.name)}</b>${c.live ? '<span class="pill live">Live</span>' : `<span class="muted small">${c.followers ? fans(c.followers) : esc(c.city || c.genres || c.kind || '')}</span>`}</a>`).join('');
  } catch { }
}

// Manifest Texas shows in person, from manifesttexas.com: the calendar here is never empty, and the room and the stream sell together
async function loadTexas() {
  try {
    const r = await fetch('https://manifesttexas.com/public-snapshot.json', { cache: 'no-cache' }); if (!r.ok) return;
    const j = await r.json(), d = new Date(), today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const V = Object.fromEntries((j.venues || []).map(v => [v.id, v]));
    const up = (j.events || []).filter(e => e.date >= today && ['announced', 'on-sale', 'sold-out'].includes(e.status) && e.venue !== 'mtlive').sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
    if (!up.length) return;
    const day = s => new Date(s + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    const abs = u => /^https:\/\//.test(u || '') ? u : u ? 'https://manifesttexas.com' + u : '';
    $('#txShows').innerHTML = up.map(e => { const v = V[e.venue] || {}, href = /^https:\/\//.test(e.extUrl || '') ? e.extUrl : `https://manifesttexas.com/#show-${encodeURIComponent(e.id)}`, img = abs(e.thumb || e.flyer);
      return `<a class="showcard" href="${esc(href)}" target="_blank" rel="noopener">
      <div class="art" ${img ? `style="background-image:url('${esc(img)}')"` : ''}>${img ? '' : `<div class="ph">${esc(e.artist)}</div>`}<div class="tags"><span class="pill">In person</span>${e.status === 'sold-out' ? '<span class="pill">Sold out</span>' : ''}</div></div>
      <div class="meta"><h3>${esc(e.artist)}</h3><p>${esc([v.name, v.city && !(v.name || '').includes(v.city) ? v.city : ''].filter(Boolean).join(', '))}</p><p>${esc(day(e.date))} · ${esc(e.ext ? 'Tickets on ' + e.ext : e.rsvp ? 'RSVP free' : 'Details')}</p></div></a>` }).join('');
    $('#txSec').hidden = false;
  } catch { }
}

load(); loadComps(); loadDjs(); loadTexas();
every(60000, () => { loadDjs(); return loadComps() });
every(30000, load);
