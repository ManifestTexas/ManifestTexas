import { $, api, esc, money, when, toast, busy, every } from './common.js';

function card(s) {
  const price = s.free ? 'Free' : s.ga.nyp ? `From ${money(Math.max(s.ga.price, 100))}` : money(s.ga.price);
  const tags = [
    s.status === 'live' ? '<span class="pill live">Live</span>' : '',
    s.status === 'live' && s.watching ? `<span class="pill count">👥 ${s.watching}</span>` : '',
    s.status === 'ended' && s.replay ? '<span class="pill">Replay</span>' : '',
    s.vip ? '<span class="pill vip">VIP</span>' : ''
  ].join('');
  return `<a class="showcard ${s.status === 'live' ? 'is-live' : ''}" href="/watch/${encodeURIComponent(s.slug)}">
    <div class="art" ${s.poster ? `style="background-image:url('${esc(s.poster)}')"` : ''}>${s.poster ? '' : `<div class="ph">${esc(s.artist || s.title)}</div>`}<div class="tags">${tags}</div></div>
    <div class="meta"><h3>${esc(s.artist || s.title)}</h3>${s.dj ? '<p class="djtag">Artist stream</p>' : ''}<p>${esc([s.title && s.title !== s.artist ? s.title : '', s.venue].filter(Boolean).join(' · '))}</p><p>${esc(when(s.startsAt))} · ${price}</p></div>
  </a>`;
}

async function load() {
  try {
    const { shows = [] } = await api('/api/public?a=shows');
    const live = shows.filter(s => s.status === 'live'), up = shows.filter(s => s.status === 'scheduled'), past = shows.filter(s => s.status === 'ended');
    $('#liveSec').hidden = !live.length; $('#liveShows').innerHTML = live.map(card).join('');
    $('#upShows').innerHTML = up.length ? up.map(card).join('') : '<div class="empty">No streams on the calendar yet. <a href="#follow">Get an alert</a> and you\'ll hear first.</div>';
    $('#pastSec').hidden = !past.length; $('#pastShows').innerHTML = past.map(card).join('');
    const watching = live.reduce((a, s) => a + (s.watching || 0), 0);
    if (live.length) $('#liveCount').innerHTML = `<span class="pill live">Live</span> ${watching} in the virtual crowd`;
  } catch (e) { $('#upShows').innerHTML = `<div class="empty">${esc(e.message)}</div>` }
}

$('#followForm').addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, btn = f.querySelector('button');
  busy(btn, true);
  try { await api('/api/public', { a: 'follow', email: f.email.value, name: f.name.value }); f.reset(); toast("You're on the list. See you at the next show!") }
  catch (err) { toast(err.message, true) }
  busy(btn, false);
});

async function loadDjs() {
  try {
    const { djs = [] } = await api('/api/studio?a=djs');
    $('#djSec').hidden = !djs.length;
    $('#djList').innerHTML = djs.map(d => `<a class="djchip" href="/artist/${encodeURIComponent(d.handle)}">
      <div class="avatar ${d.live ? 'live' : ''}">${d.avatar ? `<img src="${esc(d.avatar)}" alt="" loading="lazy" decoding="async">` : esc((d.name || '?')[0])}</div>
      <b>${esc(d.name)}</b>${d.live ? '<span class="pill live">Live</span>' : `<span class="muted small">${esc(d.city || d.genres || '')}</span>`}</a>`).join('');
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

// DJ competitions with sign-ups open (api/compete.js): each card goes to its sign-up page
async function loadComps() {
  try {
    const r = await api('/api/compete?a=list'), cs = (r.comps || []).slice(0, 6); if (!cs.length) return;
    $('#compShows').innerHTML = cs.map(c => { const n = c.live.left + c.mix.left;
      return `<a class="showcard" href="/compete/${encodeURIComponent(c.slug)}">
      <div class="art" ${c.poster ? `style="background-image:url('${esc(c.poster)}')"` : ''}>${c.poster ? '' : `<div class="ph">${esc(c.title)}</div>`}<div class="tags"><span class="pill vip">${n ? `${n} spot${n === 1 ? '' : 's'} left` : 'Waitlist'}</span></div></div>
      <div class="meta"><h3>${esc(c.title)}</h3><p>${esc(c.show && c.show !== c.title ? c.show : 'DJ competition')}</p><p>${esc(c.when)} · ${c.approve ? 'Apply for a spot' : 'Claim a spot'}</p></div></a>` }).join('');
    $('#compSec').hidden = false;
  } catch { }
}

load(); loadDjs(); loadTexas(); loadComps();
every(60000, loadDjs);
every(30000, load);
