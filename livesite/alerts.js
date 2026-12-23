// Go-live phone alerts in the browser. Used by the watch page (bell and Remind me) and the Manifest Live app home.
// On iPhone, alerts work only in the app added to the home screen (iOS 16.4 and later), so Safari gets a hint instead.
import { api, store, toast } from './common.js';
import { ic } from './icons.js';

const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const native = () => typeof window.mtlNative === 'function'; // the Manifest Live iPhone app (Apple push instead of web push)
export const pushReady = () => native() || ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window);
export const needsApp = () => !native() && ios() && !standalone();
const toKey = b64 => { const s = atob((b64 + '='.repeat((4 - b64.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(s, c => c.charCodeAt(0)) };

async function reg() { return (await navigator.serviceWorker.getRegistration('/')) || navigator.serviceWorker.register('/sw.js') }
async function current() { if (native() || !pushReady()) return null; const r = await reg(); return r.pushManager.getSubscription() }
// The app's push address (Apple on iPhone, Firebase on Android). ask: show the phone's Allow Notifications prompt if it has not been answered yet.
const appToken = ask => window.mtlNative('push', { ask: !!ask }).then(r => (r && r.token) || null).catch(() => null);
const kind = () => window.mtlApp && window.mtlApp.platform === 'android' ? 'fcm' : 'apns';

// What this phone is signed up for: { on, all, show }.
export async function alertState(slug, ch) {   // ch: a channel's handle, for every time it goes live
  try {
    if (native()) { const t = await appToken(false); if (t && ch) return await api('/api/channels', { a: 'alert', handle: ch, do: 'state', kind: kind(), token: t }); return t ? await api('/api/ios', { a: kind(), do: 'state', token: t, slug }) : { on: false } }
    const sub = await current(); if (!sub) return { on: false }; if (ch) return await api('/api/channels', { a: 'alert', handle: ch, do: 'state', sub: sub.toJSON() }); return await api('/api/fan', { a: 'push', do: 'state', sub: sub.toJSON(), slug })
  }
  catch { return { on: false } }
}
// Turn alerts on. all: every Manifest Texas show going live. remind: a 15-minute heads-up for this show.
export async function alertsOn({ all, slug, remind, ch } = {}) {
  if (native()) {
    const t = await appToken(true);
    if (!t) { toast(kind() === 'fcm' ? 'Alerts are off for Manifest Live. Turn them on in your phone Settings under Apps, Manifest Live, Notifications.' : 'Alerts are off for Manifest Live. Turn them on in Settings → Notifications → Manifest Live.', true); return null }
    const st = ch ? await api('/api/channels', { a: 'alert', handle: ch, do: 'on', kind: kind(), token: t }) : await api('/api/ios', { a: kind(), token: t, all, slug: remind ? slug : undefined });
    store.set('mtl:alerts', 1);
    return st;
  }
  if (needsApp()) { toast('On iPhone, add Manifest Live to your home screen first (Share → Add to Home Screen), then turn on alerts in the app.', true); return null }
  if (!pushReady()) { toast('This browser cannot do alerts. Try Chrome, or the Manifest Live app.', true); return null }
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') { toast('Alerts are blocked. Allow notifications for this site in your settings.', true); return null }
  const r = await reg(); await navigator.serviceWorker.ready;
  let sub = await r.pushManager.getSubscription();
  if (!sub) { const { key } = await api('/api/fan?a=vapid'); sub = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(key) }) }
  const st = ch ? await api('/api/channels', { a: 'alert', handle: ch, do: 'on', sub: sub.toJSON() }) : await api('/api/fan', { a: 'push', do: 'on', sub: sub.toJSON(), all, slug, remind: !!remind });
  store.set('mtl:alerts', 1);
  return st;
}
// off for one channel; the phone's other alerts stay on
export async function chanAlertsOff(ch) {
  if (native()) { const t = await appToken(false); if (t) await api('/api/channels', { a: 'alert', handle: ch, do: 'off', kind: kind(), token: t }); return }
  const sub = await current(); if (sub) await api('/api/channels', { a: 'alert', handle: ch, do: 'off', sub: sub.toJSON() });
}
export async function alertsOff() {
  if (native()) { const t = await appToken(false); if (t) await api('/api/ios', { a: kind(), do: 'off', token: t }).catch(() => {}); store.del('mtl:alerts'); return }
  const sub = await current();
  if (sub) { await api('/api/fan', { a: 'push', do: 'off', sub: sub.toJSON() }).catch(() => {}); await sub.unsubscribe().catch(() => {}) }
  store.del('mtl:alerts');
}

/* ---------- the app home: one card to turn on go-live alerts ---------- */
if (location.pathname === '/app' || location.pathname === '/app/') {
  const css = document.createElement('style');
  css.textContent = `#alertcard { margin: 12px 16px; padding: 14px 16px; border-radius: var(--r); border: 1px solid var(--line); background: var(--panel); display: flex; gap: 12px; align-items: center; }
#alertcard b { display: block; } #alertcard small { color: var(--steel); } #alertcard .grow { flex: 1; min-width: 0; } #alertcard .btn { flex: none; }`;
  document.head.appendChild(css);
  const paint = async () => {
    const host = document.querySelector('#app') || document.querySelector('main.amain');
    if (!host || !pushReady() || needsApp()) return;
    let el = document.getElementById('alertcard');
    const st = await alertState();
    if (!el) { el = document.createElement('div'); el.id = 'alertcard'; host.prepend(el) }
    el.innerHTML = st.all ? `<span style='font-size:22px'>${ic('bell')}</span><div class='grow'><b>Go-live alerts are on</b><small>We'll buzz you when a show starts.</small></div><button class='btn sm ghost' data-aoff>Turn off</button>`
      : `<span style='font-size:22px'>${ic('bell')}</span><div class='grow'><b>Know the second a show goes live</b><small>One alert per show. Turn off anytime.</small></div><button class='btn sm primary' data-aon>Turn on</button>`;
  };
  document.addEventListener('click', async e => {
    if (e.target.closest('[data-aon]')) { const st = await alertsOn({ all: true }).catch(x => toast(x.message, true)); if (st) toast('Alerts on. We will let you know when a show goes live.'); paint() }
    else if (e.target.closest('[data-aoff]')) { await alertsOff(); toast('Alerts off.'); paint() }
  });
  setTimeout(paint, 600);
}
