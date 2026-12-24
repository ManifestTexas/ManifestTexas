// Set times on the watch page. Lineup lines that carry a time, like 8:00 PM – 9:00 PM · TRYPT (the set-times builder
// in DJ Studio and the control room writes them in Central time), become a running order in the fan's own time zone,
// with On now and Up next during the show. Runs next to watch.js and only changes the Lineup list it draws.
import { $, $$, api, esc, store } from './common.js';

const slug = decodeURIComponent(location.pathname.split('/')[2] || new URLSearchParams(location.search).get('show') || '');
const app = $('#app');
const TXZ = 'America/Chicago', MIN = 6e4, HOUR = 36e5, DAY = 864e5;
const pad2 = n => String(n).padStart(2, '0');
const txFmt = new Intl.DateTimeFormat('en-US', { timeZone: TXZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
const txParts = ms => Object.fromEntries(txFmt.formatToParts(new Date(ms)).map(x => [x.type, x.value]));
function txToMs(ymd, hm) {
  const [y, mo, d] = ymd.split('-').map(Number), [h, mi] = hm.split(':').map(Number);
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  const off = t => { const p = txParts(t); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute) - Math.floor(t / MIN) * MIN };
  const t = wall - off(wall); return wall - off(t);
}
const SET_RE = /^([0-9]{1,2}):([0-9]{2}) ?([ap])[.]?m[.]? ?[–—-] ?([0-9]{1,2}):([0-9]{2}) ?([ap])[.]?m[.]? ?(?:·|[|]) ?(.*)$/i;
const ONE_RE = /^([0-9]{1,2}):([0-9]{2}) ?([ap])[.]?m[.]? ?(?:·|[|]|[–—-]) ?(.*)$/i;
const to24 = (h, m, ap) => `${pad2((+h % 12) + (ap.toLowerCase() === 'p' ? 12 : 0))}:${m}`;
const toMin = hm => { const [h, m] = hm.split(':').map(Number); return h * 60 + m };

let show = null;
const local = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const zone = ms => { try { return (new Intl.DateTimeFormat(undefined, { timeZoneName: 'short' }).formatToParts(new Date(ms)).find(p => p.type === 'timeZoneName') || {}).value || '' } catch { return '' } };

function plan(lines) {
  const start = Date.parse(show && show.startsAt || '');
  if (!start) return null;
  const p = txParts(start), day = `${p.year}-${p.month}-${p.day}`, out = [];
  let timed = 0;
  for (const raw of lines) {
    const t = raw.trim(); let m = SET_RE.exec(t), a = 0, b = 0, name = t;
    if (m) { a = txToMs(day, to24(m[1], m[2], m[3])); b = txToMs(day, to24(m[4], m[5], m[6])); name = m[7].trim() }
    else if ((m = ONE_RE.exec(t))) { a = txToMs(day, to24(m[1], m[2], m[3])); b = a + HOUR; name = m[4].trim() }
    if (a) { if (a < start - 6 * HOUR) { a += DAY; b += DAY } while (b <= a) b += DAY; timed++ }
    out.push({ name: name || t, a, b });
  }
  return timed ? out : null;
}
function paint(ol) {
  const items = ol._plan, t = Date.now(), live = !show || show.status !== 'ended';
  const next = items.filter(x => x.a > t).sort((x, y) => x.a - y.a)[0];
  ol.innerHTML = items.map(x => {
    const now = live && x.a && t >= x.a && t < x.b, done = x.b && t >= x.b, up = live && x === next;
    return `<li class='${now ? 'now' : done ? 'done' : ''}'><span class='t'>${x.a ? esc(local.format(new Date(x.a))) : ''}</span><b>${esc(x.name)}</b>${now ? `<span class='pill live'>On now</span>` : up && x.a - t < 3 * HOUR ? `<span class='pill'>Up next</span>` : ''}</li>`;
  }).join('');
}
function enhance() {
  if (!show) return;
  for (const h of $$('.about h3', app)) {
    const ul = h.nextElementSibling;
    if (h.textContent.trim() !== 'Lineup' || !ul || ul.tagName !== 'UL' || ul.dataset.sets) continue;
    ul.dataset.sets = '1';
    const items = plan($$('li', ul).map(li => li.textContent));
    if (!items) continue;
    const ol = document.createElement('ol');
    ol.className = 'sets'; ol._plan = items;
    paint(ol);
    const first = items.find(x => x.a);
    const note = document.createElement('p');
    note.className = 'fine'; note.style.margin = '8px 0 0';
    note.textContent = `Set times in your time zone${first && zone(first.a) ? ' (' + zone(first.a) + ')' : ''}.`;
    h.textContent = 'Set times';
    ul.replaceWith(ol); ol.after(note);
  }
}
{
  const st = document.createElement('style');
  st.textContent = `
.about ol.sets { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
.about ol.sets li { display: flex; align-items: center; gap: 10px; padding: 9px 12px; border-radius: var(--r); background: var(--panel); border: 1px solid var(--line); }
.about ol.sets .t { font: 600 13px/1 var(--body); color: var(--steel); min-width: 64px; white-space: nowrap; }
.about ol.sets b { color: var(--chrome); flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.about ol.sets li.now { border-color: var(--live); box-shadow: 0 0 0 1px var(--live); background: linear-gradient(90deg, rgba(230,43,76,.14), transparent 70%), var(--panel); }
.about ol.sets li.done { opacity: .5; }`;
  document.head.appendChild(st);
}

async function init() {
  if (!slug || !app) return;
  try { show = (await api(`/api/public?a=show&slug=${encodeURIComponent(slug)}${store.get('mtl:admin') ? '&preview=1' : ''}`)).show } catch { return }
  enhance();
  new MutationObserver(enhance).observe(app, { childList: true, subtree: true });
  setInterval(() => { for (const ol of $$('ol.sets', app)) if (ol._plan) paint(ol) }, 30000);
}
init();
