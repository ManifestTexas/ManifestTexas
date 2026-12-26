// A phone can show an old saved copy of a page (a weak signal, a tab brought back days later) while its files come fresh, and the two don't fit together.
// The page (data-b) and the stylesheet (--build) carry the same stamp; when they differ, the saved copies go and the page loads again, once.
const h = document.documentElement, go = async () => {
  const b = getComputedStyle(h).getPropertyValue('--build').replace(/["'\s]/g, ''); if (!b || !h.dataset.b || h.dataset.b === b || /^\/vr/.test(location.pathname)) return;   // no stamp: For artists, For creators and the guide, which come from the other site and never match
  try { if (Date.now() - (+sessionStorage.mtlfresh || 0) < 6e5) return; sessionStorage.mtlfresh = Date.now() } catch { return }
  try { await Promise.race([caches.keys().then(k => Promise.all(k.map(x => caches.open(x).then(async c => Promise.all((await c.keys()).filter(r => !/\/(offline\.html|assets\/manifest-gold\.png)$/.test(r.url)).map(r => c.delete(r))))))), new Promise(r => setTimeout(r, 1500))]) } catch { } location.reload();   // all but the "No signal" page: it's saved only once, when the worker is new
};
document.readyState === 'complete' ? go() : addEventListener('load', go);
addEventListener('pageshow', e => { if (e.persisted) go() });
