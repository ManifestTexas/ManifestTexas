// The Manifest Texas Live app: what changes when the site runs from a phone's home screen, and the Get the app bar in a browser.
// Loaded on the home page, the watch page and /app. Tickets stay on the phone (mtl:pass:SHOW), exactly as watch.js saves them.
import { $, store } from './common.js';

export const isApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const COOKIE = 'mtl_tix';

/* ---------- tickets on this phone ---------- */
export function passes() {
  const out = [];
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('mtl:pass:')) { const t = store.get(k); if (t && t.pass) out.push({ slug: k.slice(9), ...t }) } } } catch { }
  return out;
}
const enc = s => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const dec = s => new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0)));
// A copy of the tickets in a cookie, so a home screen app added from this browser can bring them along where the phone allows it.
export function mirrorTickets() {
  try {
    const all = {}; for (const t of passes()) all[t.slug] = [t.pass, t.tier || 'ga', t.name || ''];
    const v = enc(JSON.stringify(all));
    if (v.length < 3500) document.cookie = `${COOKIE}=${v}; path=/; max-age=31536000; SameSite=Lax; Secure`;
  } catch { }
}
// Logins too (control room and DJ Studio), so the app opens signed in. Imported once per install, so logging out in the app sticks.
const AUTH = 'mtl_auth', AUTH_KEYS = ['mtl:admin', 'mtl:dj', 'mtl:me'];
export function mirrorAuth() {
  try {
    const all = {}; for (const k of AUTH_KEYS) { const v = store.get(k); if (v) all[k] = v }
    if (!Object.keys(all).length) { if (document.cookie.includes(AUTH + '=')) document.cookie = `${AUTH}=; path=/; max-age=0; SameSite=Lax; Secure`; return }
    const v = enc(JSON.stringify(all));
    if (v.length < 3000) document.cookie = `${AUTH}=${v}; path=/; max-age=2592000; SameSite=Lax; Secure`;
  } catch { }
}
export function bringAuth() {
  try {
    if (store.get('mtl:authdone')) return;
    store.set('mtl:authdone', Date.now());
    const m = document.cookie.split('; ').find(x => x.startsWith(AUTH + '='));
    if (!m) return;
    const all = JSON.parse(dec(m.slice(AUTH.length + 1)));
    for (const k of AUTH_KEYS) if (all[k] && !store.get(k)) store.set(k, all[k]);
  } catch { }
}
export function bringTickets() {
  let n = 0;
  try {
    const m = document.cookie.split('; ').find(x => x.startsWith(COOKIE + '='));
    if (!m) return 0;
    const all = JSON.parse(dec(m.slice(COOKIE.length + 1)));
    for (const [slug, [pass, tier, name]] of Object.entries(all)) if (pass && !store.get('mtl:pass:' + slug)) { store.set('mtl:pass:' + slug, { pass, tier, name }); n++ }
  } catch { }
  return n;
}

/* ---------- installing ---------- */
let deferred = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; document.dispatchEvent(new Event('mtl:caninstall')) });
export const canPrompt = () => !!deferred;
export async function promptInstall() { if (!deferred) return false; deferred.prompt(); const r = await deferred.userChoice.catch(() => null); deferred = null; return !!(r && r.outcome === 'accepted') }

/* ---------- on every page that loads this ---------- */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => { });
const onWatch = location.pathname.startsWith('/watch/');
const slug = onWatch ? decodeURIComponent(location.pathname.split('/')[2] || '') : '';

if (isApp()) {
  document.documentElement.classList.add('in-app');
  bringTickets();
  bringAuth();
  // A home screen app has no browser back button, so every page but the app home gets one.
  const host = /^[/](admin|studio)/.test(location.pathname);
  if (location.pathname !== '/app' && location.pathname !== '/app/') {
    const brand = $('.top .brand');
    if (brand && !$('.appback')) {
      if (!host) brand.href = '/app';
      const back = document.createElement('a');
      back.href = '/app'; back.className = 'appback'; back.setAttribute('aria-label', 'Back to the app'); back.textContent = '‹';
      brand.before(back);
    }
  }
  // Keep the screen awake while a ticket holder watches.
  if (onWatch && 'wakeLock' in navigator) {
    let lock = null;
    const want = async () => { if (document.hidden || lock || !store.get('mtl:pass:' + slug)) return; try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null }) } catch { } };
    want(); setInterval(want, 20000);
    document.addEventListener('visibilitychange', want);
  }
} else {
  mirrorTickets(); mirrorAuth();
  setInterval(() => { mirrorTickets(); mirrorAuth() }, 15000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { mirrorTickets(); mirrorAuth() } });
  const phone = matchMedia('(pointer: coarse)').matches;
  const hidden = () => { const t = store.get('mtl:appbar:off'); return t && Date.now() - t < 14 * 864e5 };
  const showBar = () => {
    if ($('.appbar') || hidden() || !phone) return;
    if (onWatch && !store.get('mtl:pass:' + slug)) return;
    if (!onWatch && location.pathname !== '/') return;
    const top = $('.top'); if (!top) return;
    const bar = document.createElement('div');
    bar.className = 'appbar';
    bar.innerHTML = `<img src='https://manifesttexas.com/assets/img/mtl-app-192.png' alt='' width='40' height='40'><div class='grow'><b>Get the Manifest Live app</b><span>${onWatch ? 'Your ticket and the show, full screen' : 'Your tickets and live shows, full screen'}</span></div><a class='btn sm primary' href='/app#install'>Get it</a><button type='button' aria-label='Close'>×</button>`;
    bar.querySelector('button').addEventListener('click', () => { store.set('mtl:appbar:off', Date.now()); bar.remove() });
    top.after(bar);
  };
  showBar();
  if (onWatch) { setTimeout(showBar, 4000); setTimeout(showBar, 15000) }
}

/* ---------- the app's tab bar: Home, Calendar, Friends, and the Artist Studio or control room ---------- */
// Calendar opens the booking calendar (open nights, soundchecks, set times) for a DJ or the host, and the show calendar for fans.
const SVG = d => `<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true'>${d}</svg>`;
const ICONS = {
  home: SVG(`<path d='M3 11l9-7 9 7'/><path d='M5 10v10h14V10'/><path d='M10 20v-6h4v6'/>`),
  cal: SVG(`<rect x='3' y='5' width='18' height='16' rx='2'/><path d='M3 10h18'/><path d='M8 3v4'/><path d='M16 3v4'/>`),
  friends: SVG(`<circle cx='9' cy='8.3' r='3.3'/><path d='M2.7 19.7a6.3 6.3 0 0 1 12.6 0'/><path d='M15.6 5.2a3.3 3.3 0 0 1 0 6.2'/><path d='M17.6 14a6.3 6.3 0 0 1 3.7 5.7'/>`),
  dj: SVG(`<circle cx='9' cy='12' r='6'/><circle cx='9' cy='12' r='1.5'/><path d='M18 5v14'/><path d='M21 9h-3'/>`),
  host: SVG(`<path d='M4 21v-7'/><path d='M4 10V3'/><path d='M12 21v-9'/><path d='M12 8V3'/><path d='M20 21v-5'/><path d='M20 12V3'/><path d='M1 14h6'/><path d='M9 8h6'/><path d='M17 16h6'/>`)
};
function tabBar() {
  const p = location.pathname, onApp = p === '/app' || p === '/app/', onAdmin = /^[/]admin/.test(p), onStudio = /^[/]studio/.test(p);
  if (!onApp && !(isApp() && (onAdmin || onStudio))) return;
  const dj = !!store.get('mtl:dj'), host = !!store.get('mtl:admin');
  const who = onAdmin ? 'host' : onStudio ? 'dj' : host ? 'host' : dj ? 'dj' : 'fan';
  const h = location.hash;
  const active = onApp ? (h === '#calendar' ? 1 : 0) : /^#cal/.test(h) ? 1 : 3;
  const tabs = [
    ['home', onApp ? '#home' : '/app', 'Home'],
    ['cal', who === 'host' ? '/admin#cal' : who === 'dj' ? '/studio#cal' : onApp ? '#calendar' : '/app#calendar', 'Calendar'],
    ['friends', '/friends', 'Friends'],
    who === 'host' ? ['host', '/admin#shows', 'Control room'] : who === 'dj' ? ['dj', '/studio#shows', 'Studio'] : ['dj', '/studio', 'For artists']
  ];
  let bar = $('.tabbar');
  if (!bar) {
    bar = document.createElement('nav'); bar.className = 'tabbar'; bar.setAttribute('aria-label', 'Manifest Live');
    document.body.appendChild(bar); document.documentElement.classList.add('has-tabbar');
    const st = document.createElement('style');
    st.textContent = `.tabbar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 45; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); padding: 6px 8px calc(6px + var(--safe-b)); background: rgba(5,6,7,.94); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border-top: 1px solid var(--line); }
.tabbar a { position: relative; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 6px 2px; border-radius: var(--r); text-decoration: none; color: var(--muted); font: 700 11px/1.1 var(--body); letter-spacing: .03em; text-align: center; }
.tabbar a svg { width: 24px; height: 24px; }
.tabbar em { position: absolute; left: calc(50% + 6px); top: 2px; min-width: 17px; height: 17px; padding: 0 4px; border-radius: 9px; background: #e62b4c; color: #fff; font: 700 11px/17px var(--body); }
.tabbar a.on { color: var(--chrome); }
.tabbar a.on svg { color: var(--vip); }
html.has-tabbar body { padding-bottom: calc(70px + var(--safe-b)); }
html.has-tabbar .toast { bottom: calc(84px + var(--safe-b)); }
@media (min-width: 760px) { .tabbar { left: 50%; right: auto; width: 480px; transform: translateX(-50%); border: 1px solid var(--line); border-bottom: 0; border-radius: var(--r) var(--r) 0 0; } }`;
    document.head.appendChild(st);
  }
  bar.innerHTML = tabs.map(([ic, href, label], i) => `<a href='${href}' class='${i === active ? 'on' : ''}' ${i === active ? `aria-current='page'` : ''}>${ICONS[ic]}<span>${label}</span></a>`).join('');
}
tabBar();
window.addEventListener('hashchange', tabBar);
window.addEventListener('pageshow', tabBar);
