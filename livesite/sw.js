// Manifest Live: opens fast on a weak signal, and still shows the app and your saved tickets with no connection.
// - Pages (the app, the control room, the studio, a show, the creator cam) come from the network, but if the signal takes more than a few seconds
//   the last saved copy shows right away while the fresh one loads behind it for next time.
// - Fonts and versioned files (?v=...) never change, so they're kept on the phone and never downloaded twice.
// - Other files come from the network, with the saved copy only when there's no connection. Video and data are never cached.
const V = 'mtl-app-41';   // Dec 29, 2026 (night): the carnival's midway, with the wheel behind the crowd and every ride facing the stage (a new number clears the saved copies of the old one)
const OFFLINE = '/offline.html';
const KEEP = ['/assets/manifest-gold.png'];   // fonts are kept as pages use them (a page that never needs the big set never downloads it)
const SLOW_MS = 3500;
// which saved copy a page uses: every show page shares one, every artist page shares one
const pageKey = p => {
  if (p === '/' || p === '/index.html') return '/';
  if (p === '/app' || p === '/app/') return '/app';
  if (p === '/admin' || p === '/admin.html') return '/admin';
  if (p === '/studio' || p === '/studio.html') return '/studio';
  if (p === '/creator' || p === '/creator/') return '/creator';
  if (p.startsWith('/watch/')) return '/watch';
  if (p.startsWith('/dj/') || p.startsWith('/artist/')) return '/dj';
  if (p === '/vr' || p.startsWith('/vr/')) return '/vr';
  return null;
};
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => Promise.all([OFFLINE, ...KEEP].map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// keep a copy (and no more than about 160 files: the oldest go first)
async function put(key, res) {
  if (!res || !res.ok || res.type !== 'basic') return;
  try {
    const c = await caches.open(V); await c.put(key, res);
    const ks = (await c.keys()).filter(k => { const p = new URL(k.url).pathname; return p !== OFFLINE && !KEEP.includes(p) });
    for (const k of ks.slice(0, Math.max(0, ks.length - 160))) await c.delete(k);
  } catch { }
}
// keeps the worker alive until a copy is saved (asked for right away, which older Safari needs)
function life(e) { let done; e.waitUntil(new Promise(r => { done = r })); return () => done() }
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  if (req.mode === 'navigate') {
    const key = pageKey(url.pathname);
    if (!key) { e.respondWith(fetch(req).catch(async () => (await caches.match(OFFLINE)) || new Response('You are offline.', { status: 503, headers: { 'content-type': 'text/plain' } }))); return }
    const done = life(e);
    const net = fetch(req).then(r => { if (r.ok) put(key, r.clone()).then(done, done); else done(); return r }, err => { done(); throw err });
    e.respondWith((async () => {
      const saved = await caches.match(key);
      if (!saved) return net.catch(async () => (await caches.match(OFFLINE)) || Response.error());
      // whichever comes first: the fresh page, or (after a few slow seconds) the saved one
      // (the saved one only if the styles it was made with are saved too: an old page with new styles falls apart)
      const css = /\/assets\/app\.css\?v=\w+/.exec(await saved.clone().text()), fits = !css || await caches.match(css[0]);
      const slow = new Promise(res => { if (fits) setTimeout(() => res(saved), SLOW_MS) });
      return Promise.race([net.catch(() => saved), slow]);
    })());
    return;
  }
  const p = url.pathname;
  if (url.searchParams.has('v') || p.startsWith('/assets/fonts/') || KEEP.includes(p)) {
    const done = life(e);
    e.respondWith(caches.match(req).then(hit => { if (hit) { done(); return hit }
      return fetch(req).then(r => { put(req, r.clone()).then(done, done); return r }, err => { done(); throw err }) }));
    return;
  }
  if (p.startsWith('/assets/') && /\.(js|css)$/.test(p)) {
    const done = life(e);
    e.respondWith(fetch(req).then(r => { put(req, r.clone()).then(done, done); return r }, async () => { done(); return (await caches.match(req)) || Response.error() }));
  }
});

/* Go-live alerts (lib/push.js sends them). */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {} } catch { d = { body: e.data ? e.data.text() : '' } }
  e.waitUntil(self.registration.showNotification(d.title || 'Manifest Live', { body: d.body || '', tag: d.tag || undefined, renotify: !!d.tag, icon: '/assets/manifest-gold-bug.png', badge: '/assets/manifest-gold-bug.png', data: { url: d.url || '/' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (c.url === url && 'focus' in c) return c.focus();
    return self.clients.openWindow(url);
  }));
});
