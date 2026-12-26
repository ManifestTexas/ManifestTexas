// The big screen at the venue (/screen/SLUG, the link is in the control room): how many people are watching from home and where they are, and their waves, tips and
// shoutouts. With ?overlay=1 it becomes a see-through layer for a DJ's own stream in OBS: the count in a corner, and one line at a time at the bottom.
import { $, api, esc, money, plain, billing } from './common.js';
import { showTime } from './time.js';
import { ic } from './icons.js';
import { drawn } from './reactions.js';

const slug = decodeURIComponent(location.pathname.split('/')[2] || ''), q = new URLSearchParams(location.search), k = q.get('k') || '', OVER = q.get('overlay') === '1';
const load = since => api(`/api/screen?slug=${encodeURIComponent(slug)}&k=${encodeURIComponent(k)}&since=${since}`), photo = w => `/api/screen?a=photo&slug=${encodeURIComponent(slug)}&k=${encodeURIComponent(k)}&w=${encodeURIComponent(w)}`;
const FEW = 10;   // under ten, the big screen shows where they are but not the number: “2 people watching” does nothing for a full room
let since = 0, first = true, loop = 0;

/* ---------- where everyone is: Texas, in gold ---------- */
const TX = [[-103.04, 36.5], [-100, 36.5], [-100, 34.56], [-99.2, 34.33], [-98.1, 34.13], [-97.1, 33.73], [-96.4, 33.7], [-95.6, 33.9], [-94.48, 33.64], [-94.04, 33.55], [-94.04, 31.99], [-93.8, 31.7], [-93.55, 31.18], [-93.72, 30.3], [-93.84, 29.69], [-94.7, 29.33], [-95.5, 28.8], [-96.5, 28.3], [-97.2, 27.6], [-97.4, 26.9], [-97.15, 25.95], [-97.7, 26.05], [-98.5, 26.25], [-99.1, 26.5], [-99.5, 27.5], [-100.3, 28.3], [-100.65, 29.1], [-101.4, 29.77], [-102.1, 29.8], [-102.7, 29.7], [-103.1, 28.98], [-103.8, 29.3], [-104.5, 29.65], [-104.9, 30.4], [-105.6, 31.1], [-106.5, 31.75], [-106.62, 32], [-103.06, 32]];
const B = { w: -106.9, e: -93.3, n: 36.8, s: 25.7 }, KX = Math.cos(31 * Math.PI / 180), P = ([lon, lat]) => [((lon - B.w) * KX * 100).toFixed(1), ((B.n - lat) * 100).toFixed(1)], VW = Math.round((B.e - B.w) * KX * 100), VH = Math.round((B.n - B.s) * 100);
const inTX = p => p.lon >= B.w && p.lon <= B.e && p.lat >= B.s && p.lat <= B.n && (p.region === 'TX' || !p.region), city = p => String(p.label || '').split(',')[0];
function map(c) {
  const pts = c.points || [], ins = pts.filter(inTX).sort((a, b) => b.n - a.n), out = pts.filter(p => !inTX(p)), most = Math.max(1, ...ins.map(p => p.n)), away = out.reduce((n, p) => n + p.n, 0), far = [...new Set(out.map(city).filter(Boolean))].slice(0, 6), put = [];
  // the six biggest cities get their name, on the side where it doesn't run into another one
  const names = ins.slice(0, 6).map(p => { const [x, y] = P([p.lon, p.lat]).map(Number), t = city(p) + (p.n > 1 ? `, ${p.n}` : ''), w = t.length * 27; for (const [dx, dy, end] of [[26, 19, 0], [-26, 19, 1], [0, -34, .5], [0, 76, .5]]) { const l = x + dx - w * end, r = [l, y + dy - 52, l + w, y + dy + 10]; if (!put.some(o => r[0] < o[2] && r[2] > o[0] && r[1] < o[3] && r[3] > o[1])) { put.push(r); return `<text x="${x + dx}" y="${y + dy}" text-anchor="${end === 1 ? 'end' : end ? 'middle' : 'start'}">${esc(t)}</text>` } } return '' });
  const h = `<svg viewBox="-70 -30 ${VW + 90} ${VH + 60}" preserveAspectRatio="xMinYMid meet" aria-hidden="true"><defs><radialGradient id="g"><stop offset="0" stop-color="#ffe9b8"/><stop offset=".35" stop-color="#d9b978" stop-opacity=".55"/><stop offset="1" stop-color="#d9b978" stop-opacity="0"/></radialGradient></defs>
    <polygon points="${TX.map(P).map(x => x.join(',')).join(' ')}" fill="rgba(217,185,120,.05)" stroke="#a07a3c" stroke-width="4" stroke-linejoin="round"/>${ins.map(p => { const [x, y] = P([p.lon, p.lat]); return `<circle cx="${x}" cy="${y}" r="${(30 + Math.sqrt(p.n / most) * 64).toFixed(0)}" fill="url(#g)"/><circle cx="${x}" cy="${y}" r="9" fill="#fff6dc"/>` }).join('')}${names.join('')}</svg>`;
  const el = $('#map'); if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h } $('#away').textContent = away ? `And ${away} from outside Texas${far.length ? `: ${far.join(', ')}` : ''}` : '';
}
function count(to) {
  const el = $('#num'), from = +el.textContent || 0; if (from === to) return; const t0 = performance.now(), step = t => { const f = Math.min(1, (t - t0) / 900); el.textContent = Math.round(from + (to - from) * f); if (f < 1) requestAnimationFrame(step) }; requestAnimationFrame(step);
}

/* ---------- what happened, in words ---------- */
const two = v => (+v || 0).toFixed(2), nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'), rank = ev => !ev.rank ? '' : ev.of > 1 ? `${ev.tie ? 'Tied for ' : ''}${nth(ev.rank)} of ${ev.of} so far` : 'The first score of the night';
const b = t => `<b>${esc(t)}</b>`, from = ev => ev.city ? ` in ${esc(ev.city)}` : '';
const LINE = {   // one row under the big picture: an icon and a sentence
  tip: ev => ['tip', `${b(ev.name)} tipped ${b(money(ev.amount))}${ev.msg ? `: ${drawn(ev.msg)}` : ''}`], live: () => ['live', 'We’re live, and home is watching'], 
  shout: ev => ['megaphone', `Hello to ${b(ev.name || 'you')}${from(ev)}`], wave: ev => ['hand', `${b(ev.name)} waved${ev.city ? ` from ${esc(ev.city)}` : ''}`], ask: ev => ['hand', `${b(ev.name)}${from(ev)} asks${ev.msg ? `: ${esc(ev.msg)}` : ''}`],
  flip: ev => ['headphones', ev.live ? `On now, ${b(ev.name)}` : ev.msg ? `Playing now, ${b(ev.msg)} by ${esc(ev.name)}` : `Playing now, ${b(ev.name)}`], win: ev => ['trophy', ev.c ? `${b(ev.name)} wins ${esc(ev.c)}` : `${b(ev.msg)} by ${esc(ev.name)} wins flip night`], stage: ev => ['stage', ev.main ? 'Back to the main stage' : `On stage, ${b(ev.name)}`],
  reveal: ev => ['hidden', `${esc(ev.n)} was ${b(ev.name)}`], scores: ev => ['chart', `${b(ev.name)}, ${two(ev.total)}. ${rank(ev)}`], pyro: ev => ['flame', `The crowd filled the energy meter${ev.name ? ` for ${b(ev.name)}` : ''}`],
  baton: ev => ['music', ev.track ? `The baton is ${b(ev.track)}${ev.name ? `. ${esc(ev.name)} lands on it` : ''}${ev.next ? `, ${esc(ev.next)} opens with it` : ''}` : `Pick the baton: ${b((ev.opts || []).join(', '))}`]
};
const line = ev => LINE[ev.type] ? LINE[ev.type](ev) : null;
// the ones that take the big spot: [what's said first, who, the words, from whom]
const BIG = { shout: ev => ['', ev.msg, `To ${ev.name || 'you'}${ev.city ? ` in ${ev.city}` : ''}, from ${ev.from || 'the stage'}`], ask: ev => ['', ev.msg || 'has a question', `${ev.name}${ev.city ? ` in ${ev.city}` : ''} asks`], win: ev => [ev.c ? ev.name : ev.msg, '', ev.c ? `wins ${ev.c}` : `by ${ev.name}, the winner of flip night`], reveal: ev => [ev.name, '', `was ${ev.n}`], scores: ev => [ev.name, '', ''] };
let until = 0, waves = [], turn = 0, shown = '';
function spot(ev) {
  const el = $('#spot'), id = ev.seq || ev.type; if (id === shown) return; shown = id; const pic = ev.type === 'wave' && ev.photo, [who, words, small] = ev.type === 'wave' ? [ev.name, ev.msg, ev.city ? `waving from ${ev.city}` : 'waving from home'] : BIG[ev.type](ev), n = el.cloneNode(false); n.className = pic ? '' : 't';
  // the scores: each judge's number, then the total as big as the screen lets it be
  if (ev.type === 'scores') { const js = ev.js || [], many = js.length > 6; n.innerHTML = `<div class="w vsc${many ? ' many' : ''}"><b>${esc(ev.name)}</b>${js.length ? `<ul>${js.map((j, i) => `<li style="--i:${i}"><i>${j.v == null ? '–' : j.v}</i><span>${esc(String(j.n).split(' ')[0])}</span></li>`).join('')}</ul>` : ''}<p style="--i:${js.length}"><em>${two(ev.total)}</em><span>${rank(ev)}${ev.h ? `<br>${ev.v} of ${ev.h} at home voted for it` : ''}</span></p></div>`; return el.replaceWith(n) }
  n.innerHTML = `${pic ? `<div class="p" style="--im:url('${photo(ev.wave)}')"><img src="${photo(ev.wave)}" alt=""></div>` : ''}<div class="w">${who ? `<b>${esc(who)}</b>` : ''}${ev.type === 'wave' ? `<span>${esc(small)}</span>` : ''}${words ? `<q>${drawn(plain(words))}</q>` : ''}${ev.type === 'wave' ? '' : `<span>${esc(small)}</span>`}</div>`; el.replaceWith(n);
  const im = $('img', n); if (im) im.addEventListener('load', () => n.classList.toggle('l', im.naturalWidth > im.naturalHeight));   // a wide photo stands over the words, a tall one beside them
}
// nothing to show yet: a way in for whoever couldn't make it
async function idle(s) {
  if (shown === 'idle') return; shown = 'idle'; const url = `${location.origin}/watch/${encodeURIComponent(s.slug)}`, el = $('#spot'); let svg = ''; try { svg = (await import('./qr.js')).qrSvg(url, { fg: '#0b0906', bg: '#f1e6cc', margin: 2, label: 'Opens the show' }) } catch { } if (shown !== 'idle') return;
  el.className = 'idle'; const short = `${location.host}/watch/${s.slug}`; el.innerHTML = `${svg ? `<div class="qr">${svg}</div>` : ''}<div><b>Who’s missing this?</b><p>Send them the show. They can watch from anywhere${svg ? ': scan it, then share it.' : ''}</p><p>${short.length < 42 ? esc(short) : `Find it at ${esc(location.host)}`}${s.waves ? '. When they wave, they show up right here.' : ''}</p></div>`;
}

const items = [];
const soon = (ev, fn) => { const w = ev.when && ev.at ? ev.when - ev.at - 1500 : 0; w > 400 ? setTimeout(fn, w) : fn() };   // a switch that was still counting down is said when it happens
const list = () => { $('#evs').innerHTML = items.slice(0, 12).map(line).filter(Boolean).slice(0, 3).map(([i, h]) => `<li>${ic(i)}<span>${h}</span></li>`).join('') };
async function tick() {
  try {
    const r = await load(since), s = r.show, n = r.crowd.count, live = s.status === 'live', sl = $('#sl'), c = r.crowd.cityCount; $('#st').textContent = billing(s)[0]; sl.className = live ? 'on' : ''; sl.textContent = live ? 'LIVE' : s.status === 'ended' ? '' : Date.parse(s.startsAt) - Date.now() < 36e5 ? 'Starting soon' : showTime(s.startsAt).main;
    count(n); $('.vs-n').hidden = n < FEW; $('#lbl').textContent = `people watching from home${c > 1 ? `, in ${c} cities` : ''}`; map(r.crowd);
    const new1 = !first; for (const ev of r.events) soon(new1 ? ev : { ...ev, when: 0 }, () => { items.unshift(ev); if (ev.type === 'wave') { waves.unshift(ev); waves = waves.slice(0, 8) } if (new1 && (BIG[ev.type] || ev.type === 'wave')) { spot(ev); until = Date.now() + (ev.type === 'scores' ? 9000 + (ev.js || []).length * 700 : 12000) } list() }); since = r.last;
    if (Date.now() > until) { if (waves.length) { spot(waves[turn++ % waves.length]); until = Date.now() + 9000 } else idle(s) }
    $('#ticker').innerHTML = (r.chat || []).slice(-6).map(m => `<span><b>${esc(m.n)}</b>${m.b === 'tip' ? `tipped ${money(m.amt)} ` : ''}${drawn(m.t || '')}</span>`).join('') || '<span class="steel">What people at home write in the chat shows up here.</span>'; first = false;
  } catch (e) { if (e.status === 403 || e.status === 404) { clearInterval(loop); document.body.innerHTML = `<div class="vsno"><h1>${e.status === 403 ? 'This link doesn’t open the screen' : 'No show here'}</h1><p>${esc(e.message)}</p></div>` } }
}

/* ---------- the layer for OBS ---------- */
const queue = [], full = {}; let showing = false;
function next() {
  if (showing || !queue.length) return; const ev = queue.shift(), l = line(ev); if (!l || ev.type === 'live' || ev.type === 'room' || (ev.type === 'stage' && ev.main) || (ev.type === 'pyro' && Date.now() - (full[ev.name] || 0) < 6e5)) return next(); showing = true; if (ev.type === 'pyro') full[ev.name] = Date.now();   // the energy meter: once for each set, or it's all the layer would say
  const el = $('#oa'), big = { wave: `${b(ev.name)}${ev.msg ? `<q>${drawn(plain(ev.msg))}</q>` : ''}`, shout: `<b>${drawn(plain(ev.msg || ''))}</b><q>To ${esc(ev.name || 'you')}${from(ev)}</q>`, tip: `<b>${esc(ev.name)} tipped ${money(ev.amount)}</b>${ev.msg ? `<q>${drawn(ev.msg)}</q>` : ''}`, ask: `<b>${esc(ev.name)} asks</b>${ev.msg ? `<q>${esc(ev.msg)}</q>` : ''}`, scores: `<b>${esc(ev.name)}, ${two(ev.total)}</b><q>${rank(ev)}</q>` }[ev.type] || `<b>${l[1].replace(/<\/?b>/g, '')}</b>`;
  el.innerHTML = `${ev.type === 'wave' && ev.photo ? `<img src="${photo(ev.wave)}" alt="">` : ic(l[0])}<div>${big}</div>`; el.classList.add('show'); setTimeout(() => { el.classList.remove('show'); setTimeout(() => { showing = false; next() }, 700) }, 7000);
}
async function over() {
  try { const r = await load(since), live = r.show.status === 'live', n = r.crowd.count; $('#oc').hidden = !live && n < FEW; $('#oc').innerHTML = `${live ? '<i>LIVE</i>' : ''}${n < FEW ? '' : `<b>${n}</b><span>watching</span>`}`; if (!first) for (const ev of r.events) soon(ev, () => { queue.push(ev); next() }); since = r.last; first = false; next() }   // what happened before OBS opened it is skipped
  catch (e) { if (e.status === 403 || e.status === 404) { $('#oc').textContent = e.message; clearInterval(loop) } }
}
if (OVER) { document.documentElement.classList.add('over'); document.body.innerHTML = '<div id="oc"></div><div id="oa"></div>' }
loop = setInterval(OVER ? over : tick, 3000); (OVER ? over : tick)();
const fs = $('#fs'); if (fs) fs.addEventListener('click', () => { const d = document.documentElement; if (d.requestFullscreen) d.requestFullscreen().catch(() => { }); fs.remove() });
