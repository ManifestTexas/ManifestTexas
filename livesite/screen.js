// The projector screen at the venue: how many people are in the virtual crowd, where they are, and their waves, tips and shoutouts.
// With ?overlay=1 it becomes a see-through OBS overlay for a DJ's stream: a live crowd count plus pop-up alerts.
import { $, api, esc, money, emotify, billing } from './common.js';
import { ic } from './icons.js';

const slug = decodeURIComponent(location.pathname.split('/')[2] || '');
const k = new URLSearchParams(location.search).get('k') || '';
let since = 0, shown = 0, spotlightUntil = 0, pool = [], poolIdx = 0, first = true;
const feedItems = [];
const OVERLAY = new URLSearchParams(location.search).get('overlay') === '1';
if (OVERLAY) {
  document.documentElement.style.background = 'transparent';
  document.body.style.background = 'transparent';
  document.body.className = 'overlay';
  document.body.innerHTML = '<div class="ovl"><div class="ovl-count" id="oc"></div><div class="ovl-alert" id="oa"></div></div>';
}

// Texas outline (lon, lat), simplified.
const TX = [[-103.04, 36.5], [-100, 36.5], [-100, 34.56], [-99.2, 34.33], [-98.1, 34.13], [-97.1, 33.73], [-96.4, 33.7], [-95.6, 33.9], [-94.48, 33.64], [-94.04, 33.55], [-94.04, 31.99], [-93.8, 31.7], [-93.55, 31.18], [-93.72, 30.3], [-93.84, 29.69], [-94.7, 29.33], [-95.5, 28.8], [-96.5, 28.3], [-97.2, 27.6], [-97.4, 26.9], [-97.15, 25.95], [-97.7, 26.05], [-98.5, 26.25], [-99.1, 26.5], [-99.5, 27.5], [-100.3, 28.3], [-100.65, 29.1], [-101.4, 29.77], [-102.1, 29.8], [-102.7, 29.7], [-103.1, 28.98], [-103.8, 29.3], [-104.5, 29.65], [-104.9, 30.4], [-105.6, 31.1], [-106.5, 31.75], [-106.62, 32], [-103.06, 32]];
const B = { w: -106.9, e: -93.3, n: 36.8, s: 25.7 }, KX = Math.cos(31 * Math.PI / 180);
const P = ([lon, lat]) => [((lon - B.w) * KX * 100).toFixed(1), ((B.n - lat) * 100).toFixed(1)];
const VW = ((B.e - B.w) * KX * 100).toFixed(0), VH = ((B.n - B.s) * 100).toFixed(0);
const inTX = p => p.lon >= B.w && p.lon <= B.e && p.lat >= B.s && p.lat <= B.n && (p.region === 'TX' || !p.region);

function drawMap(c) {
  const pts = c.points || [], inside = pts.filter(inTX), outside = pts.filter(p => !inTX(p));
  const maxN = Math.max(1, ...inside.map(p => p.n));
  const outCount = outside.reduce((a, p) => a + p.n, 0);
  const outCities = [...new Set(outside.map(p => p.label).filter(Boolean))].slice(0, 6);
  $('#map').innerHTML = `<svg viewBox="-40 -40 ${+VW + 80} ${+VH + 80}" preserveAspectRatio="xMidYMid meet">
    <defs><radialGradient id="g"><stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset=".4" stop-color="#e9edf1" stop-opacity=".7"/><stop offset="1" stop-color="#e9edf1" stop-opacity="0"/></radialGradient>
    <radialGradient id="gv"><stop offset="0" stop-color="#fff6d8"/><stop offset=".4" stop-color="#f0c766" stop-opacity=".8"/><stop offset="1" stop-color="#f0c766" stop-opacity="0"/></radialGradient></defs>
    <polygon points="${TX.map(P).map(x => x.join(',')).join(' ')}" fill="rgba(233,237,241,.04)" stroke="rgba(233,237,241,.55)" stroke-width="5" stroke-linejoin="round"/>
    ${inside.map(p => { const [x, y] = P([p.lon, p.lat]); const r = 26 + Math.sqrt(p.n / maxN) * 60; return `<circle class="dotpulse" cx="${x}" cy="${y}" r="${r.toFixed(0)}" fill="url(#${p.vip ? 'gv' : 'g'})"/><circle cx="${x}" cy="${y}" r="9" fill="${p.vip ? '#f0c766' : '#fff'}"/>` }).join('')}
    ${inside.sort((a, b) => b.n - a.n).slice(0, 6).map(p => { const [x, y] = P([p.lon, p.lat]); return `<text x="${+x + 16}" y="${+y - 14}" fill="#fff" font-size="44" font-family="Archivo, Arial" font-weight="700">${esc(String(p.label || '').split(',')[0])}${p.n > 1 ? ' · ' + p.n : ''}</text>` }).join('')}
  </svg>${outCount ? `<div class="join" style="position:absolute;left:0;bottom:0">+ ${outCount} from outside Texas${outCities.length ? ': ' + esc(outCities.join(', ')) : ''}</div>` : ''}`;
}

function animateNum(to) {
  const el = $('#num'), from = +el.textContent || 0;
  if (from === to) return;
  const t0 = performance.now();
  const step = t => { const k2 = Math.min(1, (t - t0) / 900); el.textContent = Math.round(from + (to - from) * k2); if (k2 < 1) requestAnimationFrame(step) };
  requestAnimationFrame(step);
}

const photo = w => `/api/screen?a=photo&slug=${encodeURIComponent(slug)}&k=${encodeURIComponent(k)}&w=${encodeURIComponent(w)}`;
const scoreLine = ev => `${(ev.js || []).map(j => `${j.n} ${j.v == null ? '–' : j.v}`).join(' · ')}${ev.js && ev.js.length ? ' · ' : ''}crowd ${ev.crowd} → ${ev.total}${ev.rank ? ` (#${ev.rank}${ev.of ? ' of ' + ev.of : ''})` : ''}`;
function spotlight(ev) {
  // The Handoff's big moments: who made a blind mix, and the judges' scores
  if (ev.type === 'reveal') ev = { ...ev, type: 'shout', head: `${ev.n} was…`, icon: ic('hidden'), msg: ev.name, from: ev.c || 'Competition' };
  else if (ev.type === 'scores') ev = { ...ev, type: 'shout', head: `${ev.name}`, icon: ic('chart'), msg: scoreLine(ev), from: ev.c || 'Competition' };
  else if (ev.type === 'ask' || ev.type === 'win') ev = ev.type === 'ask'
    ? { ...ev, type: 'shout', head: `${ev.name}${ev.city ? ' in ' + ev.city : ''} asks`, icon: ic('hand'), from: 'Production lesson' }
    : ev.c ? { ...ev, type: 'shout', head: `${ev.name} wins`, icon: ic('trophy'), msg: ev.live ? ev.c : `"${ev.msg}" · ${ev.c}`, from: 'Competition winner' }
    : { ...ev, type: 'shout', head: `${ev.msg}`, icon: ic('trophy'), msg: `by ${ev.name}`, from: 'Flip night winner' };
  const card = ev.type === 'wave'
    ? `<div class="spot"><div class="ph" ${ev.photo ? `style="background-image:url('${photo(ev.wave)}')"` : ''}>${ev.photo ? '' : ic('hand')}</div><div class="cap"><b>${esc(ev.name)} says hi! ${ic('hand')}${ev.t === 'vip' ? ' ' + ic('vip') : ''}</b><span>${esc(ev.city ? 'Watching from ' + ev.city : 'Watching from home')}</span>${ev.msg ? `<q></q>` : ''}</div></div>`
    : `<div class="spot" style="border-color:var(--chrome)"><div class="ph" style="font-size:20vh">${ev.icon || ic('megaphone')}</div><div class="cap"><b>${ev.head ? esc(ev.head) : `Shoutout to ${esc(ev.name || 'you')}${ev.city ? ' in ' + esc(ev.city) : ''}`}</b><q></q><span>— ${esc(ev.from || '')}</span></div></div>`;
  const wrap = document.createElement('div'); wrap.innerHTML = card;
  const q = wrap.querySelector('q'); if (q) q.textContent = emotify(ev.msg || '');
  const feed = $('#feed'); const old = feed.querySelector('.spot'); if (old) old.remove();
  feed.prepend(wrap.firstElementChild);
}
function idleCard() {
  const feed = $('#feed'); const old = feed.querySelector('.spot'); if (old) old.remove();
  const d = document.createElement('div'); d.className = 'spot'; d.style.borderColor = 'var(--line2)';
  d.innerHTML = `<div class="ph" style="font-size:3.4vh;text-align:center;padding:3vh;color:var(--steel)"><div><div style="font-size:14vh">${ic('hand')}</div><b style="font: 400 5vh/1.1 var(--display);color:#fff;text-transform:uppercase">Wave to the room</b><br>Watching from home? Tap "Wave to the venue" on the stream and your selfie can show up right here.</div></div>`;
  feed.prepend(d);
}
function eventLine(ev) {
  if (ev.type === 'tip') return { cls: 'tip', html: `${ic('flame')}<b>${esc(ev.name)}</b> tipped <b>${money(ev.amount)}</b>${ev.msg ? ': ' + esc(emotify(ev.msg)) : ''}` };
  if (ev.type === 'vip') return { cls: '', html: `${ic('vip')}<b>${esc(ev.name)}</b> just went VIP` };
  if (ev.type === 'live') return { cls: '', html: ic('dot', 'live') + '<b>We are live</b> to the virtual crowd' };
  if (ev.type === 'room') return { cls: '', html: ic('vip') + '<b>VIP meet &amp; greet</b> is open' };
  if (ev.type === 'shout') return { cls: '', html: `${ic('megaphone')}Shoutout to <b>${esc(ev.name || 'you')}</b>${ev.city ? ' in ' + esc(ev.city) : ''}` };
  if (ev.type === 'wave') return { cls: '', html: `${ic('hand')}<b>${esc(ev.name)}</b> waved${ev.city ? ' from ' + esc(ev.city) : ''}` };
  if (ev.type === 'ask') return { cls: '', html: `${ic('hand')}<b>${esc(ev.name)}</b>${ev.city ? ' in ' + esc(ev.city) : ''} asks${ev.msg ? ': ' + esc(ev.msg) : ''}` };
  if (ev.type === 'flip') return { cls: '', html: ev.c ? (ev.live ? `${ic('headphones')}On now: <b>${esc(ev.name)}</b>` : `${ic('headphones')}Now playing <b>${esc(ev.msg)}</b> by ${esc(ev.name)}`) : `${ic('flame')}Now playing <b>${esc(ev.msg)}</b> by ${esc(ev.name)}` };
  if (ev.type === 'win') return { cls: 'tip', html: ev.c ? `${ic('trophy')}<b>${esc(ev.name)}</b> wins ${esc(ev.c)}` : `${ic('trophy')}<b>${esc(ev.msg)}</b> by ${esc(ev.name)} wins flip night` };
  if (ev.type === 'stage') return { cls: '', html: ev.main ? ic('screen') + 'Back to the <b>main stage</b>' : `${ic('screen')}On stage: <b>${esc(ev.name)}</b>` };
  if (ev.type === 'reveal') return { cls: 'tip', html: `${ic('hidden')}${esc(ev.n)} was <b>${esc(ev.name)}</b>` };
  if (ev.type === 'scores') return { cls: '', html: `${ic('chart')}<b>${esc(ev.name)}</b>: ${esc(scoreLine(ev))}` };
  if (ev.type === 'baton') return { cls: '', html: ev.track ? `${ic('music')}The baton: <b>${esc(ev.track)}</b>${ev.name ? ` · ${esc(ev.name)} lands on it` : ''}${ev.next ? ` · ${esc(ev.next)} opens with it` : ''}` : `${ic('music')}Baton vote: <b>${(ev.opts || []).map(esc).join(' · ')}</b>` };
  if (ev.type === 'pyro') return { cls: 'tip', html: `${ic('flame')}The crowd maxed the energy meter${ev.name ? ` for <b>${esc(ev.name)}</b>` : ''}` };
  return null;
}
function paintFeed() {
  const feed = $('#feed');
  feed.querySelectorAll('.ev').forEach(n => n.remove());
  for (const ev of feedItems.slice(0, 5)) { const l = eventLine(ev); if (!l) continue; const d = document.createElement('div'); d.className = 'ev ' + l.cls; d.innerHTML = l.html; feed.appendChild(d) }
}

async function tick() {
  try {
    const r = await api(`/api/screen?slug=${encodeURIComponent(slug)}&k=${encodeURIComponent(k)}&since=${since}`);
    const s = r.show;
    $('#st').textContent = billing(s)[0];
    $('#sl').className = 'pill ' + (s.status === 'live' ? 'live' : '');
    $('#sl').textContent = s.status === 'live' ? 'Live' : s.status === 'ended' ? 'Ended' : 'Starting soon';
    const link = `${location.host}/watch/${s.slug}`;   // a long one can't be typed from across the room: the site shows tonight's show first anyway
    $('#join').innerHTML = `Watch from anywhere: <b style="color:#fff">${esc(link.length > 42 ? location.host : link)}</b>`;
    animateNum(r.crowd.count);
    $('#lbl').textContent = `in the virtual crowd${r.crowd.cityCount ? ` · ${r.crowd.cityCount} ${r.crowd.cityCount === 1 ? 'city' : 'cities'}` : ''}`;
    drawMap(r.crowd);
    for (const ev of r.events) {
      feedItems.unshift(ev);
      if (ev.type === 'wave') pool.unshift(ev);
      if (!first && ['wave', 'shout', 'ask', 'win', 'reveal', 'scores'].includes(ev.type)) { spotlight(ev); spotlightUntil = Date.now() + 12000 }
    }
    pool = pool.slice(0, 8);
    since = r.last;
    if (r.events.length) paintFeed();
    if (Date.now() > spotlightUntil) {
      if (pool.length) { spotlight(pool[poolIdx++ % pool.length]); spotlightUntil = Date.now() + 9000 }
      else if (!$('#feed .spot')) idleCard();
    }
    $('#ticker').innerHTML = (r.chat || []).slice(-6).map(m => `<span>${m.b === 'tip' ? ic('flame') : m.b === 'vip' ? ic('vip') : ic('chat')} <b>${esc(m.n)}</b> ${esc(emotify(m.t || ''))}</span>`).join('') || '<span>Chat from the virtual crowd shows up here.</span>';
    first = false;
  } catch (e) {
    if (e.status === 403 || e.status === 404) { document.body.innerHTML = `<div class="empty" style="margin:40px">${esc(e.message)}</div>`; clearInterval(loop) }
  }
}
/* ---------- OBS overlay ---------- */
const queue = [];
let showing = false;
function alertHtml(ev) {
  if (ev.type === 'tip') return `<div class="big">${ic('flame')}${esc(ev.name)} tipped ${money(ev.amount)}</div>${ev.msg ? '<q></q>' : ''}`;
  if (ev.type === 'wave') return `${ev.photo ? `<img src="${photo(ev.wave)}" alt="">` : ''}<div class="big">${ic('hand')}${esc(ev.name)} says hi${ev.city ? ' from ' + esc(ev.city) : ''}</div>${ev.msg ? '<q></q>' : ''}`;
  if (ev.type === 'shout') return `<div class="big">${ic('megaphone')}Shoutout to ${esc(ev.name || 'you')}</div><q></q>`;
  if (ev.type === 'vip') return `<div class="big">${ic('vip')}${esc(ev.name)} just went VIP</div>`;
  if (ev.type === 'ask') return `<div class="big">${ic('hand')}${esc(ev.name)} asks</div>${ev.msg ? '<q></q>' : ''}`;
  if (ev.type === 'flip') return ev.c ? `<div class="big">${ic('headphones')}${ev.live ? `On now: ${esc(ev.name)}` : `Now playing: ${esc(ev.msg)} · ${esc(ev.name)}`}</div>` : `<div class="big">${ic('flame')}Now playing: ${esc(ev.msg)} · ${esc(ev.name)}</div>`;
  if (ev.type === 'win') return ev.c ? `<div class="big">${ic('trophy')}${esc(ev.name)} wins ${esc(ev.c)}</div>` : `<div class="big">${ic('trophy')}${esc(ev.msg)} by ${esc(ev.name)} wins flip night</div>`;
  if (ev.type === 'stage') return ev.main ? null : `<div class="big">${ic('screen')}On stage: ${esc(ev.name)}</div>`;
  if (ev.type === 'reveal') return `<div class="big">${ic('hidden')}${esc(ev.n)} was ${esc(ev.name)}</div>`;
  if (ev.type === 'scores') return `<div class="big">${ic('chart')}${esc(ev.name)}: ${esc(scoreLine(ev))}</div>`;
  if (ev.type === 'baton') return ev.track ? `<div class="big">${ic('music')}The baton: ${esc(ev.track)}</div>` : `<div class="big">${ic('music')}Baton vote in the app</div>`;
  if (ev.type === 'pyro') return `<div class="big">${ic('flame')}The crowd maxed the energy meter</div>`;
  return null;
}
function nextAlert() {
  if (showing || !queue.length) return;
  const ev = queue.shift(), html = alertHtml(ev);
  if (!html) return nextAlert();
  showing = true;
  const box = $('#oa');
  box.innerHTML = html;
  const q = box.querySelector('q'); if (q) q.textContent = emotify(ev.msg || '');
  box.classList.add('show');
  setTimeout(() => { box.classList.remove('show'); setTimeout(() => { showing = false; nextAlert() }, 700) }, 7000);
}
async function otick() {
  try {
    const r = await api(`/api/screen?slug=${encodeURIComponent(slug)}&k=${encodeURIComponent(k)}&since=${since}`);
    $('#oc').innerHTML = `<span class="pill ${r.show.status === 'live' ? 'live' : ''}">${r.show.status === 'live' ? 'Live' : 'Starting soon'}</span><b>${r.crowd.count}</b><span>in the virtual crowd</span>`;
    if (!first) for (const ev of r.events) queue.push(ev); // old alerts are skipped when OBS first loads the overlay
    since = r.last; first = false;
    nextAlert();
  } catch (e) {
    if (e.status === 403 || e.status === 404) { $('#oc').textContent = e.message; clearInterval(loop) }
  }
}

const loop = setInterval(OVERLAY ? otick : tick, 3000);
(OVERLAY ? otick : tick)();
const fsBtn = $('#fs');
if (fsBtn) fsBtn.addEventListener('click', () => { document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {}); fsBtn.remove() });
