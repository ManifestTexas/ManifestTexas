// Every flyer on the site. Markup says data-bg="address"; the picture is fetched as you get near it and only shown once ALL of it is here, never half of one or the
// blocky first pass of a JPEG. A download that stalls gets a second one beside it, and whichever finishes first wins. If none does, the show's name takes the flyer's place.
const got = new Map(), coming = new Map(), lost = new Set();
const again = u => u + (u.includes('?') ? '&' : '?') + 'r=' + Date.now().toString(36);
// manifesttexas.com keeps a lighter copy of every thumbnail beside the JPEG
const tries = u => { const w = /^https:\/\/manifesttexas\.com\/assets\/img\/[\w-]+-thumb\.jpg$/.test(u) ? u.replace(/jpg$/, 'webp') : u; return [w, u === w ? again(u) : u, again(u)] };
function fetchOne(u) {
  if (!coming.has(u)) coming.set(u, new Promise((ok, no) => {
    const L = tries(u), open = new Set(); let n = 0, t = 0, over = false;
    const end = (f, v) => { if (over) return; over = true; clearTimeout(t); coming.delete(u); open.forEach(i => { if (i !== v) { i.onload = i.onerror = null; i.src = '' } }); f(v) };
    const next = () => {
      clearTimeout(t); if (over) return; if (n >= L.length) { t = setTimeout(() => end(no), 20000); if (!open.size) end(no); return }
      const i = new Image(), bad = () => { open.delete(i); if (!over) next() }; open.add(i); i.decoding = 'async';
      i.onload = () => (i.decode ? i.decode().catch(() => { }) : Promise.resolve()).then(() => i.naturalWidth ? end(ok, i) : bad()); i.onerror = bad; i.src = L[n++]; t = setTimeout(next, 5000 + n * 2000);
    }; next();
  }).then(i => { got.set(u, i); return i }));   // the picture is kept, so the page draws this very copy
  return coming.get(u);
}
const put = (el, i, waited) => { el.style.backgroundImage = `url("${i.src}")`; el.classList.toggle('fi', waited); el.classList.add('got'); const p = el.querySelector(':scope > .ph'); if (p && p.dataset.f) p.remove() };
function name(el) {
  el.classList.add('got'); if (!el.matches('.showcard .art') || el.querySelector('.ph')) return; const h = el.closest('.showcard').querySelector('h3'), p = document.createElement('div'); p.className = 'ph'; p.dataset.f = 1; p.textContent = h ? h.textContent : ''; el.prepend(p);
}
const load = el => { const u = el.dataset.bg; if (!u) return; if (got.has(u)) return put(el, got.get(u), false); fetchOne(u).then(i => { lost.delete(el); if (el.dataset.bg === u) put(el, i, true) }, () => { lost.add(el); name(el) }) };
// in a row that slides, the next two are on their way before you swipe
const ahead = el => { let c = el.closest('.slide > *'); for (let k = 0; c && k < 2; k++) { c = c.nextElementSibling; const n = c && c.querySelector('[data-bg]:not(.got)'); if (n) { near.unobserve(n); load(n) } } };
const near = new IntersectionObserver(E => E.forEach(e => { if (e.isIntersecting) { near.unobserve(e.target); load(e.target); ahead(e.target) } }), { rootMargin: '900px 700px' });
const see = el => got.has(el.dataset.bg) ? load(el) : near.observe(el), look = n => { if (n.nodeType !== 1) return; if (n.dataset.bg) see(n); n.querySelectorAll('[data-bg]').forEach(see) };
look(document.documentElement); new MutationObserver(M => M.forEach(m => m.addedNodes.forEach(look))).observe(document.documentElement, { childList: true, subtree: true });
// back in signal, or back on this page: the ones that didn't come get another go
const retry = () => { for (const el of [...lost]) { lost.delete(el); if (el.isConnected) load(el) } };
addEventListener('online', retry); addEventListener('pageshow', e => { if (e.persisted) retry() }); document.addEventListener('visibilitychange', () => { if (!document.hidden) retry() });
