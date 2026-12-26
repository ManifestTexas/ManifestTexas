// The Manifest Live app: what changes when the site runs from a phone's home screen (the arrow, the screen that stays awake, tickets and logins coming along),
// and the Get the app row on the home page in a browser. Tickets stay on the phone (mtl:pass:SHOW), exactly as watch.js saves them.
import { $, store } from './common.js';
import './fresh.js';

export const isApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// a page opened inside another app (from a story, a message): that small browser keeps its own tickets, and has no home screen and no calendar. '' for a real one
const APPS = { Instagram: /Instagram/, Facebook: /FBA[NV]|FB_IAB/, TikTok: /TikTok|musical_ly|Bytedance/i, Snapchat: /Snapchat/, LinkedIn: /LinkedInApp/, Google: /\bGSA\// };
export const inApp = () => Object.keys(APPS).find(k => APPS[k].test(navigator.userAgent)) || '';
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
  // A home screen app has no browser around it. The dock and the logo are the way around, and every page that isn't in the dock gets an arrow that goes back
  // to wherever you were (the site's home, if there's nothing of ours behind). The control room and the Studio have no dock: their arrow leads out, to home.
  const desk = /^\/(admin|studio|start)(\/|\.|$)/.test(location.pathname), brand = $('.top .brand');
  if (brand && !$('.appback') && !/^\/(channels|vr|friends|app)?\/?$/.test(location.pathname)) {
    const a = document.createElement('a'); a.href = '/'; a.className = 'appback'; a.setAttribute('aria-label', desk ? 'Leave, back to Manifest' : 'Back');
    a.innerHTML = "<svg class='i' viewBox='0 0 24 24' aria-hidden='true'><path d='m14.5 5-7 7 7 7'/></svg>"; brand.before(a);
    // only a page of ours counts as "back": after a checkout, the page behind is Stripe's
    const behind = () => window.navigation && 'canGoBack' in navigation ? navigation.canGoBack : history.length > 1 && document.referrer.startsWith(location.origin + '/');
    if (!desk) a.addEventListener('click', e => { if (behind()) { e.preventDefault(); history.back() } });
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
  // Get the app: one quiet row at the end of the home page, on a phone's browser. The show page offers it itself, once you have a ticket (ticket.js); /app has its own row.
  const off = store.get('mtl:appbar:off'), at = location.pathname === '/' && $('#follow .wrap');
  if (at && !$('.appbar') && matchMedia('(pointer: coarse)').matches && typeof window.mtlNative !== 'function' && !(off && Date.now() - off < 14 * 864e5)) {
    const bar = document.createElement('div'); bar.className = 'appbar';
    bar.innerHTML = `<img src='https://manifesttexas.com/assets/img/manifest-app-192.png' alt='' width='40' height='40'><div class='grow'><b>Get the app</b><span>Your tickets and the show, full screen</span></div><a class='btn sm' href='/app#install'>Get it</a><button type='button' aria-label='Close'>×</button>`;
    bar.querySelector('button').addEventListener('click', () => { store.set('mtl:appbar:off', Date.now()); bar.remove() }); at.append(bar);
  }
}
