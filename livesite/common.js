// Shared browser helpers for every page.
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
export const money = c => '$' + ((c || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: (c || 0) % 100 ? 2 : 0, maximumFractionDigits: 2 });   // $2,160 · $12.50

// What a fan pays: the ticket plus the streaming fee (ff on a show, from lib/core.js). None in the iPhone app, where Apple sets the price.
export const inIos = () => typeof window.mtlNative === 'function';
export const feeOn = (c, ff) => c > 0 && ff && !inIos() ? Math.round(c * ff.pct / 100) + ff.flat : 0;
export const allIn = (c, ff) => (c || 0) + feeOn(c, ff);
export const priceOf = s => s.free ? 'Free' : s.ga && s.ga.nyp ? `From ${money(allIn(Math.max(s.ga.price, 100), s.ff))}` : money(allIn((s.ga && s.ga.price) || 0, s.ff));

// what to call a show: the artist, then the show's own name. "Manifest Texas Presents" isn't who's playing, so there the show's name leads.
export const billing = s => { const a = (s && s.artist) || '', t = (s && s.title) || ''; return !a || !t || a === t ? [a || t, ''] : /\bpresents?\b/i.test(a) ? [t, a] : [a, t] };

export const store = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v) } catch { return d } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch { } },
  del(k) { try { localStorage.removeItem(k) } catch { } }
};

// ---------- weak signal: every request is timed, and a slow, failing or data-saver connection turns on lite mode ----------
// Lite mode polls less often and keeps the bandwidth for the stream; pages can style it with html.lite.
const NET = { ms: 0, fails: 0, lite: null };
function liteNow() {
  const c = typeof navigator !== 'undefined' && (navigator.connection || navigator.webkitConnection);
  const lite = !!((c && (c.saveData || /2g|3g/.test(c.effectiveType || ''))) || NET.ms > 1800 || NET.fails >= 2);
  if (lite !== NET.lite) { NET.lite = lite; try { document.documentElement.classList.toggle('lite', lite) } catch { } }
  return lite;
}
export const net = { get lite() { return liteNow() }, get ms() { return Math.round(NET.ms) } };

export async function api(path, body, opts = {}) {
  const headers = { 'content-type': 'application/json', ...(opts.headers || {}) };
  // a request that hangs on a weak signal gives up instead of spinning forever
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, t0 = Date.now();
  const timer = ctl && setTimeout(() => ctl.abort(), opts.timeout || (body === undefined ? 20000 : 30000));
  let r;
  try {
    const init = body === undefined ? { headers, cache: 'no-store' } : { method: 'POST', headers, body: JSON.stringify(body), cache: 'no-store' };
    if (ctl) init.signal = ctl.signal;
    r = await fetch(path, init);
  } catch (e) {
    clearTimeout(timer); NET.fails++; liteNow();
    throw Object.assign(new Error(e && e.name === 'AbortError' ? 'Weak signal: that took too long. Try again.' : 'No connection. Check your signal and try again.'), { status: 0 });
  }
  let data = {};
  try { data = await r.json() } catch { }
  clearTimeout(timer);
  const dt = Date.now() - t0; NET.ms = NET.ms ? NET.ms * 0.7 + dt * 0.3 : dt; NET.fails = 0; liteNow();
  if (!r.ok) throw Object.assign(new Error(String(data.error || `Something went wrong (${r.status}).`).replace(/[\u{1F000}-\u{1FAFF}]\uFE0F?\s?/gu, '')), { status: r.status, data });
  return data;
}

// Polls one thing on a steady beat. A call never starts while the last one is still out (so a weak signal can't pile them up),
// nothing runs while the page is hidden or the phone is offline, and lite mode only runs every third beat.
// Returns an interval id, so clearInterval stops it.
export function every(ms, fn, liteEvery = 3) {
  let out = false, n = 0;
  return setInterval(async () => {
    n++;
    if (out || document.hidden || navigator.onLine === false || (liteNow() && n % liteEvery)) return;
    out = true; try { await fn() } catch { } finally { out = false }
  }, ms);
}

const TZ = 'America/Chicago';
export function when(iso, opts = {}) {
  if (!iso) return '';
  const d = new Date(iso);
  const f = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', month: 'short', day: 'numeric', ...(opts.noTime ? {} : { hour: 'numeric', minute: '2-digit' }) }).format(d);
  return opts.noTime ? f : f + ' CT';
}
// how far off a show is, in Texas days: Tonight, Tomorrow, In 26 days
const dayNo = t => Math.round(Date.parse(new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(t)) + 'T00:00:00Z') / 864e5);
export function soon(iso) { const n = dayNo(iso) - dayNo(Date.now()); return n <= 0 ? 'Tonight' : n === 1 ? 'Tomorrow' : `In ${n} days` }
export function untilParts(iso) {
  const ms = Date.parse(iso) - Date.now();
  if (!(ms > 0)) return null;
  const s = Math.floor(ms / 1000);
  return { d: Math.floor(s / 86400), h: Math.floor(s % 86400 / 3600), m: Math.floor(s % 3600 / 60), s: s % 60 };
}

let toastTimer;
export function toast(msg, bad) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t) }
  t.textContent = msg; t.classList.toggle('bad', !!bad); t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), bad ? 4800 : 3000);
}

export function modal(html, { onOpen } = {}) {
  const m = document.createElement('div');
  m.className = 'modal';
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><button class="x" aria-label="Close" data-close>×</button>${html}</div>`;
  const close = () => { m.remove(); document.removeEventListener('keydown', onKey) };
  const onKey = e => { if (e.key === 'Escape') close() };
  m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) close() });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(m);
  if (onOpen) onOpen(m.querySelector('.sheet'), close);
  return close;
}

export function busy(btn, on, label) {
  if (!btn) return;
  if (on) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.textContent = label || 'One sec…' }
  else { btn.disabled = false; if (btn.dataset.label) btn.innerHTML = btn.dataset.label }
}

export function deviceId() {
  let d = store.get('mtl:device');
  if (!d || !/^[A-Za-z0-9]{8,40}$/.test(d)) { d = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 56]).join(''); store.set('mtl:device', d) }
  return d;
}

export const EMOTES = { fire: '🔥', bass: '🔊', tx: '🤠', heart: '❤️', '100': '💯', horns: '🤘', wave: '👋', drop: '💥', alien: '👽', skull: '💀', goat: '🐐', clap: '👏', lit: '⚡', crown: '👑' };
export const emotify = t => String(t || '').replace(/:([a-z0-9]+):/g, (m, k) => EMOTES[k] || m);
// lines the site writes itself ("We are LIVE", an error) carry no emoji; ones saved in an older chat may still start with one
export const plain = t => String(t || '').replace(/^(?:[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{23E9}-\u{23FA}]\uFE0F?\s*)+/u, '');

/* Shrink a photo on the phone before sending (keeps uploads small and fast on cell data). */
export function shrinkImage(file, max = 720, q = 0.72) {
  return new Promise((res, rej) => {
    if (!file || !/^image\//.test(file.type || 'image/')) return rej(new Error('Pick a photo.'));
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', q));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("That photo couldn't be read. Try a different one.")) };
    img.src = url;
  });
}

export async function share(title, url) {
  try { if (navigator.share) { await navigator.share({ title, url }); return } } catch (e) { if (e && e.name === 'AbortError') return }
  try { await navigator.clipboard.writeText(url); toast('Link copied') } catch { prompt('Copy this link:', url) }
}
export async function copy(text, msg = 'Copied') {
  try { await navigator.clipboard.writeText(text); toast(msg) } catch { prompt('Copy:', text) }
}
