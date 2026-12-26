// What needs the person running this, for the top of Shows, and the counts on the menu. Each line goes to the
// exact thing. It only reads. The last answer is kept for this tab, so the page opens with it and then brings it up to date.
import { api, billing, esc, when, soon, toast } from './common.js';
import { ic } from './icons.js';
import { list, ask, plural } from './sheets.js';

const HOUR = 36e5, KEY = 'mtl:needs', get = k => { try { return JSON.parse(sessionStorage.getItem(k)) } catch { return null } }, set = (k, v) => { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, JSON.stringify(v)) } catch { } };
export const lastNeeds = () => get(KEY), forgetNeeds = () => { set(KEY, null); set(KEY + ':posts', null) };
export const nameOf = (s, DJ) => s.practice ? 'Practice session' : DJ || s.owner ? s.title || s.artist : billing(s)[0];   // a channel's shows are all by the same artist, so there the show's own name leads
// the list as it goes on the page. Before the answer is here it keeps the room the last one took, and with nothing to do it says so in a row's height: the shows
// under it stay where they are while a finger is on its way to one
const ROWS = KEY + ':n' + (typeof location === 'undefined' || !location.pathname.startsWith('/studio') ? '' : ':dj'), room = () => { try { return Math.min(4, Math.max(1, +localStorage.getItem(ROWS) || 1)) } catch { return 1 } };
export const needsBox = r => !r ? `<p class="nd0" style="min-height:${room() * 67 - 1}px">Looking for what needs you…</p>` : r.rows.length ? needsHtml(r) : '<p class="nd0">Nothing needs you right now.</p>';
const be = (n, one, many) => n === 1 ? one : many;

// posts waiting for a yes (Manifest Social): asked at most every 5 minutes, because that answer counts everybody
async function posts(P) { const c = get(KEY + ':posts'); if (c && Date.now() - c.at < 3e5) return c.n; const r = await P('/api/me?a=numbers'), n = r && r.so ? r.so.wait || 0 : 0; if (r) set(KEY + ':posts', { at: Date.now(), n }); return n }

// the DJs who applied and never heard: a short email each, but only once the person running it says so. The server writes to a couple a second and says how many are left
let key = '';
if (typeof document !== 'undefined') document.addEventListener('click', async e => {
  const b = e.target.closest('[data-late]'); if (!b || b.disabled) return; const n = +b.dataset.n; if (!(await ask({ title: n === 1 ? 'Tell them it didn’t work out this time?' : `Tell all ${n} it didn’t work out this time?`, text: 'Each one gets a short email: thanks for applying, the lineup filled up, and a link to the show. They come off your list.', yes: n === 1 ? 'Send it' : `Send ${n} emails`, no: 'Not now' }))) return;
  b.disabled = true; const say = b.querySelector('small'); let sent = 0, left = n; say.textContent = 'Sending…';
  try { for (let r; ; ) { r = await api('/api/compete', { a: 'nolate', id: b.dataset.late }, { headers: { authorization: 'Bearer ' + key }, timeout: 60000 }); sent += r.told; left = r.left; say.textContent = `${sent} sent, ${left} to go`; if (!left || !r.told) break } toast(left ? `${plural(sent, 'email')} sent. ${left} more couldn’t go out right now. Try again later.` : n === 1 ? 'Sent. They know now.' : 'Sent. They all know now.', !!left) } catch (x) { toast(x.message, true) }
  forgetNeeds(); dispatchEvent(new Event('mtl:changed'));
});

export async function needs({ token, DJ, me, shows }) {
  key = token;
  const h = { headers: { authorization: 'Bearer ' + token } }, P = (path, b) => api(path, b, h).catch(() => null), t = Date.now();
  const coming = shows.filter(s => s.status === 'scheduled' && !s.practice), near = coming.filter(s => Date.parse(s.startsAt) - t < 48 * HOUR && Date.parse(s.startsAt) > t - 2 * HOUR), by = id => shows.find(s => s.id === id);
  const own = DJ ? () => null : P, [w, sc, fl, sf, bk, ch, wait] = await Promise.all([shows.length ? P('/api/compete', { a: 'waiting' }) : null, near.length ? P('/api/schedule', { a: 'get', ids: near.map(s => s.id) }) : null,
    own('/api/flag', { a: 'list' }), own('/api/host', { a: 'safety' }), own('/api/booking', { a: 'list' }), own('/api/admin', { a: 'djs' }), DJ ? 0 : posts(P)]);
  const rows = [], counts = { shows: 0, bookings: 0, djs: 0, safety: 0 };
  const at = Object.fromEntries(Object.entries((sc && sc.soundchecks) || {}).map(([id, c]) => [id, c.at])), pay = Object.fromEntries(((ch && ch.djs) || []).map(d => [d.id, d.payouts]));   // for the list: each show's soundcheck, and which channels can be paid
  for (const [id, c] of Object.entries((sc && sc.soundchecks) || {})) {
    const s = by(id), at = Date.parse(c.at); if (!s || at - t > 24 * HOUR || at < t - HOUR / 2) continue;
    rows.push({ i: 'deck', w: at - t < 3 * HOUR ? 0 : 8, t: at - t < 15 * 6e4 ? 'Soundcheck now' : `Soundcheck ${soon(c.at).replace(/^(In|Tonight|Today|Tomorrow)/, x => x.toLowerCase())}`, s: `${nameOf(s, DJ)}, ${when(c.at)}`, go: '#show/' + id });
  }
  if (DJ && me && !me.member && !me.payouts.ready) {   // a price on a show nobody can pay yet
    const s = coming.filter(x => (x.ga && x.ga.price) || (x.vip && x.vip.enabled)); if (s.length) rows.push({ i: 'cash', w: 1, t: 'Nobody can buy a ticket yet', s: `Turn on payouts and ${list(s.slice(0, 2).map(x => nameOf(x, DJ)))} can sell. It takes about 5 minutes.`, go: '#me' });
  }
  const open = (fl && fl.open) || [], chat = (sf && sf.reports) || [], rep = open.length + chat.length, held = open.filter(r => r.held).map(r => r.name);
  if (rep) rows.push({ n: rep, w: 1, t: be(rep, 'report to look at', 'reports to look at'), s: held.length ? `Sales are on hold for ${list(held.slice(0, 2))}` : list([...new Set([...open.map(r => r.name), ...chat.map(r => r.title || 'Chat')])].slice(0, 3)), go: '#safety' });
  for (const [id, n] of Object.entries((w && w.waiting) || {})) { const s = by(id); if (!s || !n || (w.late && w.late[id])) continue; counts.shows += n; rows.push({ n, w: 2, t: be(n, 'DJ is waiting for your yes', 'DJs are waiting for your yes'), s: `${nameOf(s, DJ)}, ${when(s.startsAt, { noTime: true })}`, go: '#show/' + id, sub: 'signups', st: s.status }) }
  for (const [id, n] of Object.entries((w && w.late) || {})) { const s = by(id); if (s) rows.push({ n, w: s.status === 'live' ? 7 : 2, t: be(n, 'DJ never got an answer', 'DJs never got an answer'), s: `${nameOf(s, DJ)}. Tap to let ${be(n, 'them', 'them all')} know`, late: id }) }   // it began before anybody said yes or no
  const pend = ((ch && ch.djs) || []).filter(d => d.status === 'pending');
  if (pend.length) rows.push({ n: pend.length, w: 3, t: be(pend.length, 'channel wants to start', 'channels want to start'), s: list(pend.slice(0, 3).map(d => d.name)), go: '#djs' });
  const fresh = ((bk && bk.bookings) || []).filter(b => b.status === 'new');
  if (fresh.length) rows.push({ n: fresh.length, w: 4, t: be(fresh.length, 'booking request', 'booking requests'), s: list(fresh.slice(0, 3).map(b => b.venue)), go: '#bookings' });
  if (wait) rows.push({ n: wait, w: 5, t: be(wait, 'post is waiting for your yes', 'posts are waiting for your yes'), s: 'Photos from Manifest Social', href: '/friends#approve' });
  for (const o of (sf && sf.orders) || []) { const s = by(o.id); if (s) rows.push({ n: o.n, w: 5, t: be(o.n, 'merch order to send', 'merch orders to send'), s: nameOf(s, DJ), go: '#orders/' + o.id }) }
  const del = ((sf && sf.deletes) || []).filter(r => r.st === 'waiting' || r.st === 'review').length;
  if (del) rows.push({ n: del, w: 6, t: be(del, 'person asked to have their data deleted', 'people asked to have their data deleted'), s: 'Answer within 30 days', go: '#safety' });
  try { localStorage.setItem(ROWS, rows.length) } catch { }   // how much room to keep next time, before the answer is here
  Object.assign(counts, { bookings: fresh.length, djs: pend.length, safety: rep + del });
  const out = { at: t, rows: rows.sort((a, b) => a.w - b.w), counts, sc: at, pay }; set(KEY, out); return out;
}

export const needsHtml = r => !r ? '' : r.rows.map(x => `<${x.href ? `a href="${esc(x.href)}"` : x.late ? `button type="button" data-late="${esc(x.late)}" data-n="${x.n}"` : `button type="button" data-go="${esc(x.go)}"`}${x.sub ? ` data-sub="${esc(x.sub)}" data-st="${esc(x.st)}"` : ''} class="nd">${x.n ? `<b>${x.n > 99 ? '99+' : x.n}</b>` : ic(x.i)}<span><strong>${esc(x.t)}</strong>${x.s ? `<small>${esc(x.s)}</small>` : ''}</span>${ic('up', 'go')}</${x.href ? 'a' : 'button'}>`).join('');
