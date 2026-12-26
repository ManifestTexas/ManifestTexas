// On every page with the top bar and the dock (stamped by shell.py): people who run a channel or the control room get a way back to it, a flyer
// you tap travels to its own page, and the next page starts coming the moment your finger lands on a link (where the browser can, never on data saver).
import './fresh.js';
import './flyer.js';
import('./tally.js').catch(() => { });   // counts visits. On its own, so a blocker that stops it stops nothing else
const d = document, get = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } };
const go = d.querySelector(".top a.go[href='/start']"); if (go) {
  const mine = get('mtl:admin') ? ['/admin', 'Control room'] : get('mtl:dj') ? ['/studio', 'My studio'] : null; if (mine) [go.href, go.textContent] = mine; const was = [go.href, go.textContent];
  // something live takes that spot on every page (not on the home page, where it fills the screen, or on its own page). Asked at most once a minute
  const at = location.pathname.split('/'), own = /^(artist|dj)$/.test(at[1]) ? decodeURIComponent(at[2] || '').toLowerCase() : '';
  const show = L => { const s = L.find(x => x.p !== location.pathname && x.p !== '/' + at[1] && !(own && x.h === own)); go.classList.toggle('on', !!s); if (s) { go.href = s.p; go.innerHTML = '<i>LIVE</i><b></b>'; go.lastChild.textContent = s.n } else if (go.querySelector('i')) [go.href, go.textContent] = was };
  const look = async () => { try { let c = JSON.parse(sessionStorage.mtllive || 'null'); if (!c || Date.now() - c.t > 6e4) { const r = await fetch('/api/public?a=shows'); if (!r.ok) return; c = { t: Date.now(), l: ((await r.json()).shows || []).filter(s => s.status === 'live').map(s => ({ p: '/watch/' + encodeURIComponent(s.slug), h: (s.dj && s.dj.handle) || '', n: s.artist && !/\bpresents?\b/i.test(s.artist) ? s.artist : s.title })) }; sessionStorage.mtllive = JSON.stringify(c) } show(c.l) } catch { } };
  if (location.pathname !== '/') { addEventListener('load', () => setTimeout(look, 600)); setInterval(() => { if (!d.hidden) look() }, 65000) }
}
// the show page reads mtlart and shows the same flyer and name at once, while the rest loads (watch.html)
addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[data-art]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return; const p = a.querySelector('.art'); if (!p) return;
  for (const x of d.querySelectorAll('.art')) x.style.viewTransitionName = ''; p.style.viewTransitionName = 'art';
  try { sessionStorage.mtlart = JSON.stringify({ h: a.pathname, i: (/url\(["']?(.*?)["']?\)/.exec(p.style.backgroundImage) || [])[1] || p.dataset.bg || '', n: (a.querySelector('h3') || {}).textContent || '', w: (a.querySelector('.meta p') || {}).textContent || '' }) } catch { }
}, true);
// a door (the ring in the dock, or any Walk in) opens as a circle from where you tapped, onto the room (vr.html reads mtldoor)
addEventListener('click', e => { const a = e.target.closest && e.target.closest("a[href^='/vr']"); if (a) try { const r = a.getBoundingClientRect(); sessionStorage.mtldoor = `${Math.round(r.left + r.width / 2)},${Math.round(r.top + r.height / 2)}` } catch { } }, true);
addEventListener('pageshow', e => { if (e.persisted) for (const x of d.querySelectorAll('.art')) x.style.viewTransitionName = '' });   // came back to this page as it was: let go of the flyer
if (HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules')) { const s = d.createElement('script'), no = ['/api/*', '/assets/*', '/media/*', '/admin*', '/studio*', '/vr*'].map(p => ({ not: { href_matches: p } })); s.type = 'speculationrules'; s.textContent = JSON.stringify({ prefetch: [{ where: { and: [{ href_matches: '/*' }, ...no] }, eagerness: 'moderate' }] }); d.head.append(s) }
// on paper every answer is open (css/98-every.css has the rest)
let shut = []; addEventListener('beforeprint', () => { shut = [...d.querySelectorAll('details:not([open])')]; shut.forEach(x => { x.open = true }) }); addEventListener('afterprint', () => shut.splice(0).forEach(x => { x.open = false }));
// opened from the home screen: the Back arrow and the rest of what the app adds, on every page
if ((navigator.standalone === true || matchMedia('(display-mode: standalone)').matches) && !d.querySelector("script[src*='app-mode']")) import('./app-mode.js').catch(() => { });
