// Friends on every page: the button in the header (your picture, and how much is waiting), the "Your people" strip on the home page, and, on a
// show's page, your friends seeing which show you're watching plus "Bring a friend". People who aren't signed in only ever load this small
// file; the rest (friends.js) comes when they're signed in, or when someone opens it.
import { $, store, esc, toast } from './common.js';
import { ic } from './icons.js';

const me = () => { const t = store.get('mtl:me'); return t && t.tok ? t.me || {} : null }, slug = (/^\/watch\/([^/]+)/.exec(location.pathname) || [])[1], F = () => import('./friends.js');
const face = (u, s) => `<i class='frf' style="width:${s}px;height:${s}px${u.pic ? `;background-image:url('/api/me?a=pic&u=${esc(u.id)}&v=${+u.pic}')` : ''}">${u.pic ? '' : esc((u.n || '?')[0].toUpperCase())}</i>`;
let open = null;
// the friends panel over a show: under the video on a phone, down the side on a computer, so the show stays in view
export async function people(o = {}) {
  if (open) return; open = 1; try { const m = await F(); open = m.panel({ state: here, under: () => { const p = $('#player'); return p && p.getBoundingClientRect() }, closed: () => { open = null }, note: (t, bad) => toast(t, bad), ...o }) } catch (e) { open = null; toast('That didn’t load. Check your signal and try again.', true) }
}
export const bring = s => people({ first: { a: 'invite', s: s || slug } }), give = s => people({ first: { a: 'give', s: s || slug } });
const here = () => slug ? { w: 'watch', slug: decodeURIComponent(slug) } : { w: 'site' };

function dot(n) { for (const b of document.querySelectorAll(".frb, .tabbar a[href='/friends']")) dot1(b, n) }
function dot1(b, n) { let e = $('em', b); if (!e) { e = document.createElement('em'); b.appendChild(e) } e.hidden = !n; e.textContent = n > 99 ? '99+' : n; b.setAttribute('aria-label', n ? `Friends, ${n} new` : 'Friends') }
function button() { const b = $('.frb'), u = me(); if (!b) return; if (u && u.pic) b.innerHTML = face(u, 30) + '<em hidden></em>'; if (slug) b.addEventListener('click', e => { e.preventDefault(); people() }) }
const at = h => h.w === 'vr' ? 'In the venue' : h.w === 'watch' ? 'Watching a show' : 'Around now';
async function strip() {   // the home page: who's around, once you have friends here
  const el = $('#frHome'); if (!el || !me()) return; const m = await F(), r = await m.lite(); if (!r) return; const live = r.on || [];
  el.innerHTML = `<h2>Your people</h2><p class='secsub'>${live.length ? `${live.length} of your friends ${live.length === 1 ? 'is' : 'are'} around right now.` : r.friends ? 'Nobody’s around right now. Send someone an invite.' : 'Bring your friends in. One link, and you’re together.'}</p>${live.length ? `<div class='frw'>${live.slice(0, 8).map(u => `<a href='/u/${esc(u.h)}'>${face(u, 58)}<b>${esc(String(u.n).split(' ')[0])}</b><small>${at(u.here)}</small></a>`).join('')}</div>` : ''}<div class='frg'><a class='btn primary' href='/friends'>${live.length ? 'See what they’re up to' : r.friends ? 'Open Friends' : 'Bring your friends'}</a><a class='btn' href='/friends#chats'>${ic('chat')}Chats</a></div>`;
}
document.addEventListener('click', e => { if (e.target.closest('#bringBtn')) bring(); else if (e.target.closest('[data-give]')) setTimeout(give, 60) });   // the buttons watch.js draws
button();
if (me()) { F().then(m => { m.unread(r => dot((r.un || 0) + (r.asks || 0))); const b = () => { if (!document.hidden && !open) m.beat(here()).catch(() => { }) }; b(); setInterval(b, slug ? 45000 : 60000); document.addEventListener('visibilitychange', b) }).catch(() => { }); strip().catch(() => { }) }
