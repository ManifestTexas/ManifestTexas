// Set times on a show's page. Lineup lines that carry a time ("8:00 PM – 9:00 PM · TRYPT", Texas time, from the set-times builder) become a running order in
// the fan's own time (time.js, like every other time on the site), with who's on now. Lines without a time are simply who's playing. watch.js and showroom.js
// put it where it belongs: mountSets(el, show). Also the countdown both of them show.
import { esc, billing, untilParts } from './common.js';
import { setTimes, clock, day, showTime } from './time.js';

// a line that only repeats "… Presents" shows the show's own name instead
const called = (n, s) => { const [main] = billing(s), a = s.artist || ''; return a && main !== a && n.endsWith(a) ? n.slice(0, -a.length) + main : n };
// one line that says the show's own name again is no running order: the page has said it already
const sets = s => { const L = setTimes(s.startsAt, s.lineup || []).map(x => ({ ...x, name: called(x.name, s) })), same = n => [s.artist, s.title, billing(s)[0]].some(x => x && x.trim().toLowerCase() === n.trim().toLowerCase()); return L.length === 1 && same(L[0].name) ? [] : L };

function html(s) {
  const L = sets(s), timed = L.filter(x => x.a), now = Date.now(), live = s.status === 'live', next = live && timed.find(x => x.a > now), home = day(s.startsAt);
  // a set on another day than the show starts (after midnight, for whoever is looking) says which one
  const at = x => x.a ? `${day(x.a) !== home ? day(x.a).split(/[ ,]/)[0] + ' ' : ''}${clock(x.a)}` : '';
  const rows = L.map(x => { const on = live && x.a && now >= x.a && now < x.b; return `<li class="${on ? 'now' : live && x.b && now >= x.b ? 'done' : ''}">${timed.length ? `<span class="t">${esc(at(x))}</span>` : ''}<b>${esc(x.name)}</b>${on ? '<em>On now</em>' : x === next && x.a - now < 108e5 ? '<em>Next</em>' : ''}</li>` }).join('');
  const last = timed[timed.length - 1];
  return `<div class="sech"><h2>${timed.length ? 'Set times' : 'Lineup'}</h2></div><ol class="setl">${rows}</ol>${last ? `<p class="fine">${showTime(s.startsAt).same ? '' : 'In your time. '}Ends around ${esc(at({ a: last.b }))}.</p>` : ''}`;
}
export function mountSets(el, show) {
  if (!el) return; if (!sets(show).length) { el.innerHTML = ''; return }
  let was = ''; const draw = () => { const h = html(show); if (h !== was) { el.innerHTML = h; was = h } };
  draw(); clearInterval(el.mtlT); el.mtlT = setInterval(() => { if (!el.isConnected) return clearInterval(el.mtlT); if (!document.hidden) draw() }, 30000);
}

// the last two days get a countdown, and only the last one gets seconds
export function countdown(iso) {
  const p = untilParts(iso); if (!p || p.d >= 2) return ''; const h = p.d * 24 + p.h, two = n => String(n).padStart(2, '0');
  return `<div class="cdn">${h ? `<b>${h}</b><span>h</span>` : ''}<b>${h ? two(p.m) : p.m}</b><span>min</span>${p.d ? '' : `<b>${two(p.s)}</b><span>s</span>`}</div>`;
}
