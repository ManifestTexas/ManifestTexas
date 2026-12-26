// The extras on one show's page (/admin#show/ID and the studio's):
//   - The checklist at the top of Pre-show: what's left, each line a tap away from where you fix it, and what's ready in one line under it.
//   - Cards fold down to their title. Tap a title to open or close it; each card is remembered on this device. Before the show, only the ones you're
//     likely to need start open, so Pre-show is a short page instead of a long scroll. It says when one opens (mtl:opened), so admin.js can fill the
//     stream card only when somebody wants it.
//   - Competition, lesson and recording session are folded away behind one line on a show that isn't one.
// admin.js and lessonhost.js send what they know as events (mtl:control, mtl:lesson); nothing here asks the server again.
import { $, $$, esc, store, soon, when } from './common.js';
import { ic } from './icons.js';
import { plural } from './sheets.js';

const app = $('#app'), DJ = location.pathname.startsWith('/studio');
const showIdNow = () => { const m = /^#show[/]([A-Za-z0-9_-]+)$/.exec(location.hash); return m ? m[1] : null };
let ctl = null, les = null, box = null, drawn = '', news = null;   // news: people whose ticket still says the old night (lib/tell.js), asked once when the page opens

/* ---------- the checklist ---------- */
const day = ymd => new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' });
const some = (L, n = 3) => L.slice(0, n).join(', ') + (L.length > n ? ` and ${L.length - n} more` : '');
// each line: [done?, title, what's true right now, where the tap goes, does it need you now?]
function lines() {
  const s = ctl.show, edit = `#edit/${s.id}`, L = les && les.data && les.data.lesson, contest = !!(L && L.on && L.kind === 'contest'), su = les && les.su && les.su.su, out = [];
  if (news && news.id === s.id && news.moved && s.status === 'scheduled') out.push([false, 'Tell them the new night', news.waiting ? `${plural(news.moved.n, 'person', 'people')} still to be emailed. It goes on by itself` : `${plural(news.moved.n, 'person’s ticket says', 'people’s tickets say')} ${when(news.moved.from)}`, 'act:moved', !news.waiting]);
  if (ctl.unpaid) out.push([false, 'Payouts', 'Nobody can buy a ticket until you turn them on', '#me', true]);
  if (ctl.sc && Date.parse(ctl.sc) > Date.now() - 9e5) out.push([false, 'Soundcheck', `${when(ctl.sc)}. ${DJ ? 'Start your video 5 minutes early and wait for Video is coming in. Manifest checks your sound and picture.' : 'Preview the stream with headphones on: the level, the picture, and sound in time with it.'}`, 'card:cStream', true]);
  if (contest) {
    const wl = (les.su && les.su.wl) || [], apps = wl.filter(w => w.ap && !w.hp).length, es = les.data.flips || [], js = les.data.judges || [], mixes = es.filter(e => !e.live), todo = mixes.filter(e => !e.ok), booths = es.filter(e => e.live), quiet = booths.filter(e => e.booth && !e.booth.ready && !e.booth.tested);
    if (su && su.ok !== false && (su.on || apps)) out.push([!apps, 'Applications', apps ? `${plural(apps, 'DJ')} waiting for your yes` : 'All answered', 'sub:signups', apps > 0]);
    if (su) out.push([su.on, 'Sign-ups', su.on ? `Open${L.deadline ? ' through ' + day(L.deadline) : ''}, with ${plural(Math.max(0, su.live - su.taken.live), 'live spot')} and ${plural(Math.max(0, su.mix - su.taken.mix), 'mix spot')} left` : 'Closed. Open them to get the sign-up page and its QR code', 'sub:signups']);
    const old = (su && su.moved) || []; if (old.length) out.push([false, 'The date moved', `${plural(old.length, 'DJ')} heard the old one: ${some(old.map(x => x.n))}. Tell them, then tap They know`, 'sub:signups', true]);
    out.push([js.length > 0, 'Judges', js.length ? some(js.map(j => j.n)) : 'Add at least one, then send them their link', 'sub:judges']);
    if (es.length) out.push([!todo.length, 'Entries', [`${plural(es.length, 'DJ')} in`, mixes.length ? (todo.length ? `${plural(todo.length, 'mix', 'mixes')} still to come` : 'every mix is in') : '', booths.length && quiet.length ? `${plural(quiet.length, 'booth')} not tested yet` : ''].filter(Boolean).join(', '), 'sub:entries']);
  }
  out.push([!!s.poster, 'Flyer', s.poster ? 'It’s on the show’s page and in every share' : 'It’s the first thing fans see', edit]);
  out.push([s.published !== false, 'On the site', s.published !== false ? (s.ga && s.ga.price ? 'Fans can find it and buy tickets' : 'Fans can find it, free with their email') : 'It’s hidden. Turn on Show it on the site when you’re ready', edit]);
  if (!contest) out.push([!!(s.lineup || []).length, 'Lineup and set times', (s.lineup || []).length ? plural(s.lineup.length, 'act') + ' listed' : 'Fans plan their night around these', edit]);
  const src = (s.source && s.source.type) || '', TK = 'mtl:tested:' + s.id;
  if (ctl.streaming === true && !store.get(TK)) store.set(TK, Date.now());   // video has come through at least once: that counts as tested
  const tested = +store.get(TK) || 0;
  out.push([src === 'mux' ? !!tested : !!src && src !== 'none', 'Your stream', src === 'mux' ? (ctl.streaming === true ? 'Video is coming in now' : tested ? `Tested ${new Date(tested).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, and the video came through` : 'Not tested yet. Send it video, then look at the preview') : src && src !== 'none' ? 'Playing your link' : 'Pick how you’ll stream', src && src !== 'none' ? 'card:cStream' : edit]);
  return s.practice ? out.filter(l => l[1] === 'Your stream') : out;
}
function paint() {
  const id = showIdNow(), cr = $('#cr', app), at = $('#crMountSetup', app);
  if (!id || !cr || !at || !ctl || ctl.show.id !== id || ctl.show.status === 'ended' || document.body.hasAttribute('data-look')) { if (box) { box.remove(); box = null; drawn = '' } return }
  if (les && les.id !== id) les = null;
  if (!box) { box = document.createElement('section'); box.className = 'card rdy'; box.id = 'rdy'; drawn = '' }
  if (at.firstElementChild !== box) at.prepend(box);
  const ls = lines(), left = ls.filter(l => !l[0]).sort((a, b) => !!b[4] - !!a[4]), ok = ls.filter(l => l[0]);
  const row = ([done, t, d, to, hot]) => `<button type='button' class='ln rdrow${done ? ' ok' : ''}' data-to='${esc(to)}'>${ic(done ? 'done' : 'todo')}<span class='g'><b>${esc(t)}</b><small${hot ? " class='hot'" : ''}>${esc(d)}</small></span>${ic('up', 'go')}</button>`;
  const html = `<h2>${left.length ? 'What’s left' : 'Ready for the night'}</h2><p class='sub'>${ctl.show.status === 'live' ? 'You’re live.' : esc(soon(ctl.show.startsAt)) + '.'} ${left.length ? `${ok.length} of ${ls.length} ready.` : 'Everything’s in place.'}</p>
    ${left.length ? `<div class='lns'>${left.map(row).join('')}</div>` : ''}${ok.length ? `<details class='fold'><summary>Ready<small>${esc(ok.map(l => l[1]).join(', '))}</small></summary><div class='in'><div class='lns'>${ok.map(row).join('')}</div></div></details>` : ''}`;
  if (html !== drawn) { const open = $('details', box) && $('details', box).open; drawn = html; box.innerHTML = html; if (open && $('details', box)) $('details', box).open = true }
  labels();
}
// a line on the checklist opens the card that fixes it
function goTo(to) {
  if (to.startsWith('#')) { location.hash = to; return true }
  if (to === 'act:moved') { import('./saveasks.js').then(m => m.tellMoved(ctl.show.id, tok())).then(() => ask4()).catch(() => { }); return true }
  const [kind, name] = to.split(':'), card = kind === 'sub' ? $('#lsset', app) : document.getElementById(name); if (!card || !card.dataset.fold) return false;
  if (kind === 'sub') { const b = $(`.subtabs [data-sub=${name}]`, card); if (b) b.click() }
  fold(card, false, true); labels();
  const bar = $('#crtabs'), top = (bar ? bar.offsetHeight + (parseFloat(getComputedStyle(bar).top) || 0) : 0) + 8;
  scrollTo({ top: card.getBoundingClientRect().top + scrollY - top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); return true;
}
app.addEventListener('click', e => { const r = e.target.closest('.rdrow'); if (r) goTo(r.dataset.to) });
// "9 DJs are waiting" on the list of shows lands here, on the DJs, once their list has come in (admin.js leaves the note)
function arrive() {
  const id = showIdNow(), K = 'mtl:crgo:' + id; let to = null; try { to = sessionStorage.getItem(K) } catch { } if (!to || !les || les.id !== id || !les.data) return;
  try { sessionStorage.removeItem(K) } catch { } requestAnimationFrame(() => goTo(to));
}

const tok = () => store.get(DJ ? 'mtl:dj' : 'mtl:admin');
function ask4() { const s = ctl && ctl.show; if (!s || s.practice || s.status !== 'scheduled' || !ctl.sales || !ctl.sales.tickets || document.body.hasAttribute('data-look')) return; import('./saveasks.js').then(m => m.who(s.id, tok())).then(r => { news = { ...r, id: s.id }; paint() }).catch(() => { }) }

/* ---------- folding cards ---------- */
// open to start with, by tab (everything else starts folded): '*' is everything but the ones in SHUT
const OPEN = { setup: [], live: ['*'], after: ['*'] }, SHUT = ['cVip', 'xhost', 'recmail', 'albcard'], IN = { xhost: 'live', keepcard2: 'after', albcard: 'after', recmail: 'after' };
const tabOf = c => { const t = c.closest('[data-tab]'); return t ? t.dataset.tab : IN[c.id] || 'setup' };
const FK = 'mtl:folds', folds = () => store.get(FK, {}), keyOf = c => tabOf(c) + '/' + (c.id || c.dataset.title), on = () => !!(les && les.data && les.data.lesson && les.data.lesson.on);
function wantShut(c) {
  const saved = folds()[keyOf(c)]; if (saved !== undefined) return !!saved;
  if (c.id === 'lsset') return !on(); if (c.id === 'cStream') return !(ctl && ctl.near && ctl.streaming !== true && ctl.show.status !== 'live'); if (c.id === 'sesscard') return !(ctl && ctl.show.kind === 'session');
  return SHUT.includes(c.id) || !OPEN[tabOf(c)].includes('*');
}
function fold(c, shut, keep) {
  const was = c.dataset.fold; c.dataset.fold = shut ? 'shut' : 'open';
  const h = $('h2[data-fh]', c); if (h) h.setAttribute('aria-expanded', String(!shut));
  if (keep) { const f = folds(); f[keyOf(c)] = shut ? 1 : 0; store.set(FK, f) }
  if (!shut && was !== 'open') dispatchEvent(new CustomEvent('mtl:opened', { detail: c.id }));
}
// cards redraw themselves, so their titles are marked again whenever something on the page changes
function mark() {
  const cr = $('#cr', app); if (!cr || !showIdNow()) return;
  for (const c of [...$$('#cr .card', app), ...$$(':scope > section.card', app)]) {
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
  const s = ctl.show, codes = (ctl.codes || []).length, pend = (ctl.waves || []).filter(w => w.st === 'pending').length, apps = ((les && les.su && les.su.wl) || []).filter(w => w.ap && !w.hp).length;
  const say = { cCodes: [codes ? plural(codes, 'code') : ''], cStream: [ctl.streaming === true ? 'Video is coming in' : ''], cVip: [s.vipRoom && s.vipRoom.open ? 'Open now' : '', 1], cWaves: [pend ? `${pend} waiting` : '', 1], lsset: [apps ? `${apps} waiting for you` : on() ? '' : 'Off', apps ? 1 : 0], sesscard: [s.kind === 'session' ? 'On' : 'Off'] };
  for (const c of $$('.card[data-fold]', app)) {
    const h = $('h2[data-fh]', c), v = say[c.id] || [c.dataset.sum || '']; if (!h) continue; const t = c.dataset.fold === 'shut' ? v[0] || '' : '';
    if ((h.dataset.n || '') !== t) { if (t) h.dataset.n = t; else delete h.dataset.n } h.toggleAttribute('data-hot', !!(v[1] && t));
  }
  kinds();
}
app.addEventListener('click', e => {
  const h = e.target.closest('h2[data-fh]'); if (!h || e.target.closest('a, button, input, label, select')) return;
  const c = h.closest('.card'); fold(c, c.dataset.fold !== 'shut', true); labels();
});
app.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('h2[data-fh]')) { e.preventDefault(); e.target.click() } });

/* ---------- a competition, a lesson or a recording session: one line on a show that isn't one ---------- */
function kinds() {
  const at = $('#crMountSetup', app), ls = $('#lsset', app), se = $('#sesscard', app); if (!at || !ctl) return;
  const isL = on(), isS = ctl.show.kind === 'session', none = !isL && !isS && (ls || se) && ctl.show.status !== 'ended' && app.dataset.kinds !== ctl.show.id;
  if (ls) ls.toggleAttribute('data-off', !isL && app.dataset.kinds !== ctl.show.id); if (se) se.toggleAttribute('data-off', !isS && app.dataset.kinds !== ctl.show.id);
  let b = $('#kinds', at); if (!none) { if (b) b.remove(); return }
  if (!b) { b = document.createElement('button'); b.type = 'button'; b.id = 'kinds'; b.className = 'ln'; b.innerHTML = `${ic('trophy')}<span class='g'><b>Make it more than a show</b><small>A mix competition, a production lesson or a recording session</small></span>${ic('up', 'go')}`; b.addEventListener('click', () => { app.dataset.kinds = ctl.show.id; kinds(); const x = $('#lsset', app) || $('#sesscard', app); if (x) x.scrollIntoView({ block: 'center' }) }); at.append(b) }
}

/* ---------- keeping up ---------- */
const run = () => { mark(); if (box && !box.isConnected) paint() };
new MutationObserver(run).observe(app, { childList: true, subtree: true });   // before the next frame is drawn, so nothing flickers
ctl = window.mtlControl || null; les = window.mtlLesson || null;   // what was said before this loaded
window.addEventListener('mtl:control', e => { ctl = e.detail; paint(); mark() });
let asked = ''; window.addEventListener('mtl:control', e => { const k = e.detail && e.detail.show ? `${e.detail.show.id} ${e.detail.show.startsAt} ${e.detail.sales.tickets > 0}` : ''; if (k && k !== asked) { asked = k; ctl = e.detail; ask4() } }); window.addEventListener('hashchange', () => { asked = '' });
window.addEventListener('mtl:lesson', e => { les = e.detail; paint(); mark(); arrive() });
window.addEventListener('hashchange', () => { delete app.dataset.kinds; if (!showIdNow()) { ctl = null; les = null; if (box) { box.remove(); box = null; drawn = '' } } });
paint(); run(); arrive();
