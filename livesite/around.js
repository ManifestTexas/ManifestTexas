// Manifest Social on every page: the button in the header (your picture, and how much is waiting), your stories row on the home page, and, on a
// show's page, your friends seeing which show you're watching, "Bring a friend", and posting from the show (Manifest Social, over the video). People who aren't signed in only ever load this small
// file; the rest (friends.js) comes when they're signed in, or when someone opens it.
import { $, store, esc, toast } from './common.js';
import { ic } from './icons.js';
import './fresh.js';

const me = () => { const t = store.get('mtl:me'); return t && t.tok ? t.me || {} : null }, slug = (/^\/watch\/([^/]+)/.exec(location.pathname) || [])[1], F = () => import('./friends.js');
const face = (u, s) => `<i class='frf' style="width:${s}px;height:${s}px${u.pic ? `;background-image:url('/api/me?a=pic&u=${esc(u.id)}&v=${+u.pic}')` : ''}">${u.pic ? '' : esc((u.n || '?')[0].toUpperCase())}</i>`;
let open = null;
// the friends panel over a show: under the video on a phone, down the side on a computer, so the show stays in view
export async function people(o = {}) {
  if (open) return; open = 1; try { const m = await F(); open = m.panel({ state: here, show: () => slug ? { s: decodeURIComponent(slug), t: ($('#stTitle') || {}).textContent || '' } : null, under: () => { const p = $('#player'); return p && p.getBoundingClientRect() }, side: () => $('.watch .side'), closed: () => { open = null }, note: (t, bad) => toast(t, bad), ...o }) } catch (e) { open = null; toast('That didn’t load. Check your signal and try again.', true) }
}
export const bring = s => people({ first: { a: 'invite', s: s || slug } }), give = s => people({ first: { a: 'give', s: s || slug } });
const here = () => slug ? { w: 'watch', slug: decodeURIComponent(slug) } : { w: 'site' };

function dot(n) { for (const b of document.querySelectorAll(".frb, .dock .frd, .tabbar a[href='/friends']")) dot1(b, n) }
function dot1(b, n) { let e = $('em', b); if (!e) { e = document.createElement('em'); b.appendChild(e) } e.hidden = !n; e.textContent = n > 99 ? '99+' : n; b.setAttribute('aria-label', n ? `Manifest Social, ${n} new` : 'Manifest Social') }
function button() { const b = $('.frb'), u = me(), k = $('.dock .frd'); if (k && u && u.pic) $('svg', k).outerHTML = face(u, 25); if (!b) return; if (u && u.pic) b.innerHTML = face(u, 30) + '<em hidden></em>'; if (slug) b.addEventListener('click', e => { e.preventDefault(); people() }) }
// the home page's Social section (home.html: a title, one line, #frWall). Signed in, the pictures give way to your people: who you could walk in to right
// now, and their stories. The title and its Open stay as they are
async function strip() {
  const el = $('#frHome .wrap'); if (!el || !me()) return; const j = $('.ig-h .btn', el); if (j) { j.className = 'btn'; j.textContent = 'Open' } let r = $('#frRow'), t = $('#frSay'); if (!r) { r = document.createElement('div'); r.id = 'frRow'; r.style.minHeight = '126px'; const w = $('#frWall'); w ? w.replaceWith(r) : el.append(r); t = $('.say', el) || r.parentNode.insertBefore(document.createElement('p'), r); t.id = 'frSay'; t.className = 'say'; t.textContent = 'Your people, their nights, and who’s around right now.' }
  const m = await F(), q = await m.row(r), n = q.on.length, k = q.st.filter(x => !x.seen).length; t.textContent = n ? `${n} of your friends ${n === 1 ? 'is' : 'are'} around right now.` : k ? `${k} new ${k === 1 ? 'story' : 'stories'} from your people.` : q.friends ? 'Nobody’s around right now. Post something, or send someone an invite.' : 'Bring your friends in. One link, and you’re together.';
}
// Signed out: the newest photos from open pages (Manifest says yes to each one first), fetched when you get near them. Laid out like a feed
// you swipe (.ig-f); with fewer than six the sample posts stay
const pic = (x, small) => `/api/me?a=ph&i=${esc(x.i)}${small ? '&t=1' : ''}`, shot = (x, big) => `<button type='button' data-seepost='${esc(x.id)}' aria-label='Photo by ${esc(x.by.n)}'><img src='${pic(x, 1)}'${big === true ? ` srcset='${pic(x, 1)} 360w, ${pic(x)} 1080w' sizes='(min-width: 900px) 40vw, 66vw'` : ''} alt='' width='360' height='450' loading='lazy' decoding='async'></button>`, crowd = s => fetch('/api/me?a=crowd' + (s ? '&s=' + s : '')).then(x => x.ok ? x.json() : null).then(r => r && r.list.filter(x => x.i)).catch(() => null);
const post = x => `<button type='button' class='ig-c' data-seepost='${esc(x.id)}' aria-label='Photo by ${esc(x.by.n)}'><span class='ig-by'>${face(x.by, 38)}<span><b>${esc(x.by.n)}</b>${x.by.c ? `<small>${esc(x.by.c)}</small>` : ''}</span></span><img class='ig-p' src='${pic(x, 1)}' srcset='${pic(x, 1)} 360w, ${pic(x)} 1080w' sizes='(min-width: 900px) 360px, 86vw' alt='' width='864' height='1080' loading='lazy' decoding='async'>${x.t ? `<span class='ig-t' style='margin-top:12px'><b>${esc(x.by.n)}</b> ${esc(x.t)}</span>` : ''}</button>`;
if ($('#frWall') && !me()) new IntersectionObserver(async (E, o) => { if (!E.some(e => e.isIntersecting)) return; o.disconnect(); const L = await crowd(), w = $('#frWall'); if (L && L.length > 5 && w) w.innerHTML = `<div class='ig-f' tabindex='0' role='group' aria-label='Posts'>${L.slice(0, 8).map(post).join('')}</div><p class='ig-n'>Photos from people on Manifest Social.</p>` }, { rootMargin: '400px' }).observe($('#frHome'));
// photos people posted from this show (Manifest says yes to each one first), at the top of the Crowd tab
let shown = null;
async function pics() {
  const el = $('#crowdPics'); if (!el || !el.offsetParent || document.hidden) return; const r = await crowd(slug); if (!r) return; const L = r.slice(0, 9), k = L.map(x => x.id).join(); if (k === shown && el.firstChild) return; shown = k;
  el.innerHTML = `<h3>From the crowd</h3>${L.length ? `<div class='cwp'>${L.map(x => shot(x)).join('')}</div>` : ''}<button type='button' class='btn' data-post>${ic('camera')}${L.length ? 'Post yours' : 'Post the first photo'}</button>`;
}
if (slug) setInterval(pics, 60000);
document.addEventListener('click', e => {   // the buttons watch.js and live2.js draw
  const at = s => e.target.closest(s), p = at('[data-post]'), s = at('[data-seepost]'), c = at('#frRow [data-a]'), u = at('[data-seepage]'); if (u && me()) { e.preventDefault(); people({ view: 'page', arg: u.dataset.seepage }) } else if (at('#bringBtn')) bring(); else if (at('[data-give]')) setTimeout(give, 60); else if (at("[data-tab='crowd']")) setTimeout(pics, 30);
  else if (c) people({ first: { ...c.dataset }, just: c.dataset.a === 'stories' ? 1 : 0, closed: () => { open = null; strip().catch(() => { }) } }); else if (s) people({ view: 'post', arg: s.dataset.seepost }); else if (p) people({ first: p.dataset.post ? { a: 'makeWith', k: 'clip', c: p.dataset.post } : { a: 'make0' } });
});
button();
if (me()) { F().then(m => { m.unread(r => dot((r.un || 0) + (r.asks || 0))); const b = () => { if (!document.hidden && !open) m.beat(here()).catch(() => { }) }; b(); setInterval(b, slug ? 45000 : 60000); document.addEventListener('visibilitychange', b) }).catch(() => { }); strip().catch(() => { }) }
