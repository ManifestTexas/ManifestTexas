// The private ticket count page at /report?k=KEY, for an agent, manager or artist.
// Only this show's numbers. Refreshes every minute.
import { $, api, esc } from '/assets/common.js';

const k = new URLSearchParams(location.search).get('k') || '';
const box = $('#rep');
const money = c => '$' + ((c || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: (c || 0) % 100 ? 2 : 0, maximumFractionDigits: 2 });
const day = iso => new Date(iso).toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' CT';
const time = ms => new Date(ms).toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' CT';
let last = null;

function paint(d) {
  const s = d.show, name = s.artist || s.title;
  const status = s.status === 'live' ? `<span class='pill live'>Live now</span>` : s.status === 'ended' ? `<span class='pill'>Show ended</span>` : `<span class='pill ok'>On sale</span>`;
  document.title = `${name} · virtual ticket report`;
  box.innerHTML = `<p class='kick'>Virtual ticket report${d.for ? ' · for ' + esc(d.for) : ''}</p>
    <div class='show${s.poster ? '' : ' noposter'}'><div class='poster' id='poster'></div>
      <div><div class='row'>${status}</div><h1 style='margin-top:8px'>${esc(name)}</h1>
        <div class='sub'>${esc([s.title && s.title !== s.artist ? s.title : '', [s.venue, s.city].filter(Boolean).join(', ')].filter(Boolean).join(' · '))}${s.startsAt ? '<br>' + esc(day(s.startsAt)) : ''}</div></div></div>
    <div class='big'><b>${d.tickets}</b><span>Virtual tickets sold</span></div>
    <div class='nums'>
      ${d.vip ? `<div><b>${d.vip}</b><span>VIP tickets</span></div>` : ''}
      ${d.gross != null ? `<div><b>${money(d.gross)}</b><span>Virtual ticket sales</span></div>` : ''}
      ${s.status === 'live' ? `<div><b>${d.count}</b><span>In the virtual crowd now</span></div>` : ''}
      ${d.peak ? `<div><b>${d.peak}</b><span>Peak crowd</span></div>` : ''}
    </div>
    <div class='upd'><span>Updated ${esc(time(d.at))} · refreshes every minute</span><button class='btn sm' id='again' type='button'>Refresh</button></div>
    <p class='fine note'>A private link from Manifest Texas Live. Please keep it to your team.</p>`;
  if (s.poster) $('#poster').style.backgroundImage = 'url(' + JSON.stringify(s.poster) + ')';
  $('#again').addEventListener('click', load);
}
async function load() {
  if (!k) { box.innerHTML = `<div class='empty'>This link is missing its key. Ask Manifest Texas for your report link.</div>`; return }
  try { last = await api('/api/report?a=view&k=' + encodeURIComponent(k)); paint(last) }
  catch (e) { if (!last || e.status === 404) box.innerHTML = `<div class='empty'>${esc(e.message)}</div>` }
}
load();
setInterval(() => { if (!document.hidden) load() }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) load() });
