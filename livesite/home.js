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
    $('#upShows').innerHTML = up.length ? up.map(card).join('') : '<div class="empty">No streams on the calendar yet. Follow to hear first.</div>';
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
      <div class="avatar ${d.live ? 'live' : ''}" style="${d.avatar ? `background-image:url('${esc(d.avatar)}')` : ''}">${d.avatar ? '' : esc((d.name || '?')[0])}</div>
      <b>${esc(d.name)}</b>${d.live ? '<span class="pill live">Live</span>' : `<span class="muted small">${esc(d.city || d.genres || '')}</span>`}</a>`).join('');
  } catch { }
}

load(); loadDjs();
every(60000, loadDjs);
every(30000, load);
