// The control room's extras for one show (/admin#show/ID and the artist studio):
//   - The show checklist at the top of Pre-show: what's ready and what's left, each line a tap away from where you fix it.
//   - Cards fold down to their title. Tap a title to open or close it; each card is remembered on this device. Before the show,
//     only the cards you're likely to need start open, so Pre-show is a short page instead of a long scroll.
// admin.js and lessonhost.js send what they know as events (mtl:control, mtl:lesson); nothing here asks the server again.
import { $, $$, esc, store, soon } from './common.js';
import { ic } from './icons.js';

const app = $('#app'), DJ = location.pathname.startsWith('/studio');
const showIdNow = () => { const m = /^#show[/]([A-Za-z0-9_-]+)$/.exec(location.hash); return m ? m[1] : null };
let ctl = null, les = null, box = null, drawn = '', beat = 0;

/* ---------- the checklist ---------- */
const day = ymd => new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' });
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
// each line: [done?, title, what's true right now, where the tap goes, does it need you now?]
function lines() {
  const s = ctl.show, edit = `#edit/${s.id}`, L = les && les.data && les.data.lesson, contest = !!(L && L.on && L.kind === 'contest'), su = les && les.su && les.su.su, out = [];
  out.push([!!s.poster, 'Flyer', s.poster ? 'It\u2019s on the show page and in every share' : 'Add one: it\u2019s the first thing fans see', edit]);
  out.push([s.published !== false, 'On the site', s.published !== false ? (s.ga && s.ga.price ? 'Fans can find it and buy tickets' : 'Fans can find it, free with their email') : 'Hidden. Turn on Show it on the site when you\u2019re ready', edit]);
  if (contest) {
    const wl = (les.su && les.su.wl) || [], apps = wl.filter(w => w.ap).length, es = les.data.flips || [], js = les.data.judges || [], mixes = es.filter(e => !e.live), todo = mixes.filter(e => !e.ok), booths = es.filter(e => e.live), quiet = booths.filter(e => !(e.booth && e.booth.ready));
    if (su) out.push([su.on, 'DJ sign-ups', su.on ? `Open${L.deadline ? ' through ' + day(L.deadline) : ''} \u00b7 ${plural(Math.max(0, su.live - su.taken.live), 'live spot')} and ${plural(Math.max(0, su.mix - su.taken.mix), 'mix spot')} left` : 'Closed. Open them to get the sign-up page and its QR code', 'sub:signups']);
    if (su && su.ok !== false && (su.on || apps)) out.push([!apps, 'Applications', apps ? `${plural(apps, 'DJ')} waiting for your yes` : 'All answered', 'sub:signups', apps > 0]);
    out.push([js.length > 0, 'Judges', js.length ? `${js.map(j => j.n).slice(0, 3).join(', ')}${js.length > 3 ? ` and ${js.length - 3} more` : ''}` : 'Add at least one, then send them their link', 'sub:judges']);
    if (es.length) out.push([!todo.length, 'Entries', [`${plural(es.length, 'DJ')} in`, mixes.length ? (todo.length ? `${plural(todo.length, 'mix', 'mixes')} still to come` : 'every mix is in') : '', booths.length && quiet.length ? `${plural(quiet.length, 'booth')} not tested yet` : ''].filter(Boolean).join(' \u00b7 '), 'sub:entries']);
  } else out.push([!!(s.lineup || []).length, 'Lineup and set times', (s.lineup || []).length ? plural(s.lineup.length, 'act') + ' listed' : 'Fans plan their night around these', edit]);
  const src = (s.source && s.source.type) || '', TK = 'mtl:tested:' + s.id;
  if (ctl.streaming === true && !store.get(TK)) store.set(TK, Date.now());   // video has come through at least once: that counts as tested
  const tested = +store.get(TK) || 0;
  out.push([src === 'mux' ? !!tested : !!src && src !== 'none', 'Stream', src === 'mux' ? (ctl.streaming === true ? 'Video is coming in now. Check it with Preview stream' : tested ? `Tested ${new Date(tested).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}: video came through` : 'Not tested yet. Send it video, then check Preview stream') : src && src !== 'none' ? 'Playing your stream link' : 'Pick how you\u2019ll stream', src && src !== 'none' ? 'card:Stream' : edit]);
  return out;
}
function paint() {
  const id = showIdNow(), cr = $('#cr', app), stats = $('#crMountSetup', app);
  if (!id || !cr || !stats || !ctl || ctl.show.id !== id || ctl.show.status === 'ended' || document.body.hasAttribute('data-look')) { if (box) { box.remove(); box = null; drawn = '' } return }
  if (les && les.id !== id) les = null;
  if (!box) { box = document.createElement('section'); box.className = 'card rdy'; box.id = 'rdy'; drawn = '' }
  if (stats.firstElementChild !== box) stats.prepend(box);
  const ls = lines(), ok = ls.filter(l => l[0]).length, all = ok === ls.length;
  const html = `<div class='rdh'><div><span class='kick'>${ctl.show.status === 'live' ? 'Live now' : esc(soon(ctl.show.startsAt))}</span><h2>${all ? 'Ready for the night' : 'Show checklist'}</h2></div><span class='rdn' aria-label='${ok} of ${ls.length} ready'>${ok}/${ls.length}</span></div>
    <div class='rdbar'><i style='width:${Math.round(ok / ls.length * 100)}%'></i></div>
    ${ls.map(([done, t, d, to, hot]) => `<button type='button' class='rdrow${done ? ' ok' : ''}${hot ? ' hot' : ''}' data-to='${esc(to)}'>${ic(done ? 'done' : 'todo')}<span><b>${esc(t)}</b><small>${esc(d)}</small></span>${ic('up', 'rdgo')}</button>`).join('')}`;
  if (html !== drawn) { drawn = html; box.innerHTML = html }
  labels();
}
// a line on the checklist opens the card that fixes it
function goTo(to) {
  if (to.startsWith('#')) { location.hash = to; return }
  const [kind, name] = to.split(':'), card = kind === 'sub' ? $('#lsset', app) : $$('.card[data-fold]', app).find(c => titleOf(c) === name); if (!card) return;
  if (kind === 'sub') { const b = $(`.subtabs [data-sub=${name}]`, card); if (b) b.click() }
  fold(card, false, true);
  const top = [$('.top'), $('#crtabs')].reduce((a, el) => a + (el ? el.offsetHeight : 0), 0) + 10;
  scrollTo({ top: card.getBoundingClientRect().top + scrollY - top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
app.addEventListener('click', e => { const r = e.target.closest('.rdrow'); if (r) goTo(r.dataset.to) });

/* ---------- folding cards ---------- */
// open to start with, by tab (everything else starts folded). A card's name is its title without the counts.
const OPEN = { setup: ['Mix competition', 'Production lesson'], live: ['*'], after: ['*'] }, SHUT = { live: ['VIP meet & greet'], after: [] };
const titleOf = c => (c.dataset.title || '').replace(/\s*[·(].*$/, '').trim();
const tabOf = c => { const t = c.closest('[data-tab]'); if (t) return t.dataset.tab; return c.id === 'xhost' ? 'live' : ['keepcard2', 'albcard', 'recmail'].includes(c.id) ? 'after' : 'setup' };
const FK = 'mtl:folds';
const folds = () => store.get(FK, {});
const keyOf = c => tabOf(c) + '/' + (c.id || titleOf(c));
function wantShut(c) {
  const saved = folds()[keyOf(c)]; if (saved !== undefined) return !!saved;
  const tab = tabOf(c), t = titleOf(c); if (c.id === 'lsset') return !(les && les.data && les.data.lesson && les.data.lesson.on);
  if ((SHUT[tab] || []).includes(t)) return true;
  return !(OPEN[tab] || []).some(x => x === '*' || x === t);
}
function fold(c, shut, keep) {
  c.dataset.fold = shut ? 'shut' : 'open';
  const h = $('h2[data-fh]', c); if (h) h.setAttribute('aria-expanded', String(!shut));
  if (keep) { const f = folds(); f[keyOf(c)] = shut ? 1 : 0; store.set(FK, f) }
}
// cards redraw themselves, so their titles are marked again whenever something on the page changes
function mark() {
  const cr = $('#cr', app); if (!cr || !showIdNow()) return;
  const cards = [...$$('#cr .card', app), ...$$(':scope > section.card', app)];
  for (const c of cards) {
    if (c.id === 'rdy' || c.parentElement.closest('.card')) continue;
    const h = $('h2', c); if (!h || h.closest('.card') !== c) continue;
    if (!h.dataset.fh) { h.dataset.fh = '1'; h.setAttribute('role', 'button'); h.tabIndex = 0; if (c.dataset.fold) h.setAttribute('aria-expanded', String(c.dataset.fold === 'open')) }
    for (let p = h.parentElement; p && p !== c && !p.dataset.fp; p = p.parentElement) p.dataset.fp = '1';   // the title's wrappers stay when the card folds
    const t = h.textContent.trim(); if (t && c.dataset.title !== t) c.dataset.title = t;
    if (!c.dataset.fold && t) fold(c, wantShut(c));
    // a card with one shape before its data arrives (the competition card) settles once, unless you've touched it
    else if (c.id === 'lsset' && !c.dataset.set && les && les.data) { c.dataset.set = '1'; if (folds()[keyOf(c)] === undefined) fold(c, wantShut(c)) }
  }
  labels();
}
// what a folded card is holding, beside its title
function labels() {
  if (!ctl) return;
  const s = ctl.show, codes = (ctl.codes || []).length, cards = $$('.card[data-fold]', app), pend = (ctl.waves || []).filter(w => w.st === 'pending').length;
  const L = les && les.data && les.data.lesson, apps = ((les && les.su && les.su.wl) || []).filter(w => w.ap).length;
  const say = {
    'Guest list & giveaways': codes ? [plural(codes, 'code')] : [''], 'Stream': [ctl.streaming === true ? 'Receiving video' : ''], 'VIP meet & greet': [s.vipRoom && s.vipRoom.open ? 'Open' : '', 1],
    'Waves for the venue screen': [pend ? `${pend} waiting` : '', 1], 'Mix competition': [apps ? `${apps} waiting for you` : '', 1], 'Production lesson': [L && L.on ? 'On' : 'Off'], 'Recording session': [s.kind === 'session' ? 'On' : 'Off']
  };
  for (const c of cards) { const h = $('h2[data-fh]', c), v = say[titleOf(c)] || ['']; if (!h) continue; const t = c.dataset.fold === 'shut' ? v[0] || '' : ''; if ((h.dataset.n || '') !== t) { if (t) h.dataset.n = t; else delete h.dataset.n } h.toggleAttribute('data-hot', !!(v[1] && t)) }
}
app.addEventListener('click', e => {
  const h = e.target.closest('h2[data-fh]'); if (!h || e.target.closest('a, button, input, label, select')) return;
  const c = h.closest('.card'); fold(c, c.dataset.fold !== 'shut', true); labels();
});
app.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('h2[data-fh]')) { e.preventDefault(); e.target.click() } });

/* ---------- Setup: how much of it is working ---------- */
function setupSum() {
  const sv = $('#sv', app); if (!sv) return;
  const rows = $$('.statusrow', sv), n = rows.filter(r => r.querySelector('.dot.ok')).length; if (!rows.length) return;
  let el = $('#svsum', sv); if (!el) { el = document.createElement('div'); el.id = 'svsum'; sv.prepend(el) }
  const t = `${n} of ${rows.length}`; if (el.dataset.t !== t) { el.dataset.t = t; el.innerHTML = `<b>${n}<small> of ${rows.length}</small></b><span>${n === rows.length ? 'Everything is on.' : 'working'}</span>` }
}

/* ---------- keeping up ---------- */
const run = () => { mark(); setupSum(); if (box && !box.isConnected) paint() };
new MutationObserver(run).observe(app, { childList: true, subtree: true });   // before the next frame is drawn, so nothing flickers
ctl = window.mtlControl || null; les = window.mtlLesson || null;   // what was said before this loaded
window.addEventListener('mtl:control', e => { ctl = e.detail; paint(); mark() });
window.addEventListener('mtl:lesson', e => { les = e.detail; paint(); mark() });
window.addEventListener('hashchange', () => { if (!showIdNow()) { ctl = null; les = null; if (box) { box.remove(); box = null; drawn = '' } } });
paint(); run();
