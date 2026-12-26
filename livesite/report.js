// The private ticket count page at /report?k=KEY, for an agent, manager or artist.
// Only this show's numbers. Refreshes every minute.
import { $, api, esc, every, billing, busy } from './common.js';
import { showTime } from './time.js';

const k = new URLSearchParams(location.search).get('k') || '', box = $('#rep');
const money = c => '$' + ((c || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: (c || 0) % 100 ? 2 : 0, maximumFractionDigits: 2 }), num = n => (n || 0).toLocaleString('en-US');
let last = null;

const door = (title, text) => { box.style.minHeight = 0; box.innerHTML = `<div class='pt'><h1>${title}</h1><p>${text}</p></div>` };
function paint(d) {
  const s = d.show, [name, sub] = billing(s), when = s.startsAt ? showTime(s.startsAt).line : '', where = [s.venue, s.city].filter(Boolean).join(', ');
  document.title = `${name}, ticket report · Manifest Live`;
  const facts = [d.free && d.free < d.tickets ? [num(d.tickets - d.free), 'Bought'] : 0, d.free && d.free < d.tickets ? [num(d.free), 'Free'] : 0, d.vip ? [num(d.vip), 'VIP tickets'] : 0, d.gross != null ? [money(d.gross), 'Ticket sales'] : 0, s.status === 'live' ? [num(d.count), 'Watching now'] : 0, d.peak ? [num(d.peak), 'Most at once'] : 0].filter(Boolean);
  box.innerHTML = `<div class='pt rp-top${s.poster ? '' : ' rp-bare'}'>${s.poster ? `<img src='${esc(s.poster)}' alt=''>` : ''}<div><h1>${esc(name)}</h1>
      <p>${s.status === 'live' ? `<span class='pill live'>Live now</span><br>` : ''}${[sub && !/\bpresents?\b/i.test(sub) ? sub : '', s.status === 'ended' ? `Ended. It was on ${when}` : when, where, d.for ? `For ${d.for}` : ''].filter(Boolean).map(esc).join('<br>')}</p></div></div>
    <div class='rp-n'><b>${num(d.tickets)}</b><span>${d.tickets === 1 ? 'virtual ticket' : 'virtual tickets'}</span></div>
    ${facts.length ? `<div class='rp-f'>${facts.map(([v, t]) => `<div><b>${v}</b><span>${t}</span></div>`).join('')}</div>` : ''}
    <div class='rp-up'><p class='i-fine'>Counted at ${esc(showTime(d.at).at)}. It refreshes every minute.</p><button class='btn' id='again' type='button'>Refresh</button></div>
    <p class='i-fine'>This link is private. Please keep it to your team.</p>`;
  $('#again').addEventListener('click', e => { busy(e.currentTarget, true, 'One sec…'); load() });
}
async function load() {
  if (!k) return door('Ticket report', 'This link is missing its last part. Open it again from the message you got, or ask Manifest for a new one.');
  try { last = await api('/api/report?a=view&k=' + encodeURIComponent(k)); paint(last) }
  catch (e) { if (!last || e.status === 404) door('Ticket report', esc(e.message)); else { busy($('#again'), false); const f = $('.rp-up p', box); if (f) f.textContent = `No connection. This is the count from ${showTime(last.at).at}.` } }
}
load();
every(60000, load);
document.addEventListener('visibilitychange', () => { if (!document.hidden) load() });
