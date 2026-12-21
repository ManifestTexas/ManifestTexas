// The board room (/judge/SLUG?k=…): a judge's private page for a mix competition. No login: the link is their key.
//   - What's on now: an uploaded mix (it can play here too, in sync with everyone) or a DJ live on the stream.
//   - A 1-10 score for it. Every entry that has played is listed with your score; tap it to change it (tap the same number to clear).
// Your scores are private: the host sees the board's average and each judge's score. The server side is api/lesson.js (jinfo, score).
//   - The judges' panel (judgepanel.js): after the mixes, join a live video call with the other judges that the host can put on air.
import { $, api, esc, toast, every } from './common.js';
import { ic } from './icons.js';
import { deck, offsetFrom } from './lessonplay.js';
import { initPanel } from './judgepanel.js';

const slug = decodeURIComponent(location.pathname.split('/')[2] || new URLSearchParams(location.search).get('show') || '');
const key = new URLSearchParams(location.search).get('k') || '';
const root = $('#br'), D = deck();
let data = null, off = 0, sound = false, open = '', note = {}, shell = false, lastF = null;
const drawn = {};
const part = (sel, html) => { const el = root.querySelector(sel); if (!el || drawn[sel] === html) return; drawn[sel] = html; el.innerHTML = html };
const grid = (fid, mine) => `<div class='brgrid' role='group' aria-label='Score from 1 to 10'>${Array.from({ length: 10 }, (_, i) => i + 1).map(v => `<button type='button' data-fid='${esc(fid)}' data-v='${v}' class='${mine === v ? 'on' : ''}' aria-pressed='${mine === v}'>${v}</button>`).join('')}</div>`;
const SPLIT = w => w >= 0.95 ? 'the judges decide' : w <= 0.05 ? 'the crowd decides' : `judges ${Math.round(w * 100)}%, crowd ${Math.round((1 - w) * 100)}%`;

async function load(body) {
  try {
    const t0 = Date.now(), r = await api('/api/lesson', { a: 'jinfo', slug, k: key, ...body });
    off = offsetFrom(t0, r); data = r; lastF = r.st && r.st.m === 'flip' ? r.st.f : null; paint(); follow(); return r;
  } catch (e) {
    if (body) throw e;
    if (!data) { root.innerHTML = `<div class='brerr'><h1>Board room</h1><p>${esc(e.message)}</p></div>`; shell = false }
  }
}
// what's on changes on the host's tap: the shared state is cheap (cached a second at the edge), so check it often
async function poll() {
  if (!data) return;
  const r = await fetch('/api/lesson?a=st&slug=' + encodeURIComponent(slug)).then(x => x.ok ? x.json() : null).catch(() => null);
  if (!r) return;
  const f = r.m === 'flip' ? r.f : null;
  if (f !== lastF) return load();          // a new entry is on: fetch it with my score
  data.st = r; follow();
}
function follow() {
  const st = data && data.st;
  if (!sound || !st || st.m !== 'flip' || !st.fu) return D.stop();
  D.tracks([{ id: st.f, u: st.fu, d: st.fd }]); D.follow(st, off);
}

function paint() {
  if (!data) return;
  if (!shell) {
    root.innerHTML = `<div class='brhead'><div class='kick'>Judging</div><h1 data-p='title'></h1><p class='sub' data-p='sub'></p></div>
      <section class='brnow' data-p='now'></section>
      <section class='brpanel' data-p='panel' aria-label="The judges' panel"></section>
      <section class='brlist'><h3><span>Entries you've judged</span><small data-p='count'></small></h3><div data-p='list'></div></section>
      <p class='fine' data-p='how' style='margin-top:18px;text-align:center'></p>`;
    root.addEventListener('click', onClick); shell = true; for (const k of Object.keys(drawn)) delete drawn[k];
    initPanel(root.querySelector('[data-p=panel]'), { slug, key, offset: () => off });
  }
  const c = data.contest || {}, st = data.st || {}, es = data.entries || [], now = es.find(e => e.now);
  document.title = `Board room · ${c.title || 'Competition'}`;
  part('[data-p=title]', esc(c.title || 'The competition'));
  part('[data-p=sub]', `Hi ${esc(data.judge.n)}. Score each entry from 1 to 10 while it plays. Your scores are private: the host sees the board's average.${c.blind ? ' ' + ic('hidden') + 'This is a blind round: mixes show as Mix #1, #2… until the host reveals who made them.' : ''}`);
  part('[data-p=now]', now ? `<small>${now.live ? 'On now · live on the stream' : now.blind ? 'Now playing · blind' : 'Now playing'}</small><b>${esc(now.n)}</b>${now.live || !now.title ? '' : `<div class='t'>${esc(now.title)}</div>`}
      ${grid(now.id, now.mine)}<p class='brsaved${note[now.id] ? ' ok' : ''}'>${note[now.id] || (now.mine ? `Your score: ${now.mine}` : 'Tap a number to score it.')}</p>
      ${now.live ? `<p class='fine' style='margin:6px 0 0'>Watch and listen on the stream.</p>` : sound ? `<button type='button' class='btn sm ghost' data-x='mute' style='margin-top:6px'>${ic('mute')}Stop the sound here</button>`
        : `<button type='button' class='btn sm' data-x='sound' style='margin-top:6px'>${ic('sound')}Hear it here</button><p class='fine' style='margin:6px 0 0'>Plays on this phone in sync with the crowd. Leave it off if you're watching the stream.</p>`}`
    : `<small>Nothing on right now</small><p class='steel' style='margin:10px 0 0'>When the host puts an entry on, it shows here with your scorecard.</p>`);
  const done = es.filter(e => !e.now);
  part('[data-p=count]', `${es.filter(e => e.mine).length} of ${data.total} scored`);
  part('[data-p=list]', done.length ? done.map(e => `<div class='lsli brrow'><div class='row' style='align-items:center;gap:10px'><div class='grow'><b>${esc(e.n)}</b><small>${e.live ? 'Live set' : e.blind ? 'Blind mix' : esc(e.title)}</small></div>
      <button type='button' class='brbadge${e.mine ? '' : ' none'}${open === e.id ? ' on' : ''}' data-open='${esc(e.id)}' aria-label='${e.mine ? `Your score ${e.mine}, change it` : 'Score it'}'>${e.mine || 'Score it'}</button></div>
      ${open === e.id ? `${grid(e.id, e.mine)}<p class='brsaved${note[e.id] ? ' ok' : ''}'>${note[e.id] || 'Tap the same number again to clear it.'}</p>` : ''}</div>`).join('')
    : `<p class='muted small'>Entries show here once they've played, so you can change a score later.</p>`);
  part('[data-p=how]', `How the winner is picked: ${SPLIT(c.weight == null ? 0.5 : c.weight)}.`);
}

async function onClick(ev) {
  const b = ev.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.x === 'sound') { sound = true; D.unlock(); follow(); return paint() }
  if (d.x === 'mute') { sound = false; follow(); return paint() }
  if (d.open) { open = open === d.open ? '' : d.open; return paint() }
  if (d.v) {
    const e = (data.entries || []).find(x => x.id === d.fid); if (!e) return;
    const v = +d.v, clear = e.mine === v;
    for (const x of root.querySelectorAll(`[data-fid='${CSS.escape(d.fid)}']`)) x.disabled = true;
    try {
      await load({ a: 'score', fid: d.fid, v: clear ? null : v });
      note[d.fid] = clear ? 'Score cleared.' : `Saved: ${v}`; paint();
      setTimeout(() => { delete note[d.fid]; paint() }, 2500);
    } catch (x) { toast(x.message, true); paint() }
  }
}

if (!slug || !key) root.innerHTML = `<div class='brerr'><h1>Board room</h1><p>This link is missing its key. Open the link the host sent you.</p></div>`;
else load().then(r => { if (!r) return; every(2000, poll); every(15000, () => load(), 2) });
