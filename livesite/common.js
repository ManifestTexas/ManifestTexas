// Shared browser helpers for every page.
import { showTime } from './time.js';
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
// people whose phone asks for less motion: the page jumps instead of gliding, whatever a script asks for
if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) for (const [o, names] of [[Element.prototype, ['scrollIntoView', 'scrollTo', 'scrollBy']], [window, ['scrollTo', 'scrollBy']]]) for (const k of names) { const f = o[k]; o[k] = function (a, ...b) { return f.call(this, a && a.behavior ? { ...a, behavior: 'auto' } : a, ...b) } }
export const esc = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
// every price is in US dollars. A phone set to another country's English or language says so: US$17 (in Canada and Australia a bare $ means their own)
const USD = typeof navigator !== 'undefined' && /^[a-z]{2,3}-(?!US|PR|GU|VI|AS|MP)[A-Z]{2}$/i.test(navigator.language || '') ? 'US$' : '$';
export const money = c => USD + ((c || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: (c || 0) % 100 ? 2 : 0, maximumFractionDigits: 2 });   // $2,160 · $12.50

// VIP tickets and the video meet & greet are off until Anthony has cleared them with the shows (Dec 24, 2026): every show has one virtual ticket, and nobody can
// turn VIP on. To bring them back: true here, VIP_ON in the server's lib/core.js, and the words on the pages (git log has them).
export const VIP = false;

// What a fan pays: the ticket plus the streaming fee (ff on a show, from lib/core.js). None in the iPhone app, where Apple sets the price.
export const inIos = () => typeof window.mtlNative === 'function';
export const feeOn = (c, ff) => c > 0 && ff && !inIos() ? Math.round(c * ff.pct / 100) + ff.flat : 0;
export const allIn = (c, ff) => (c || 0) + feeOn(c, ff);
export const priceOf = s => s.free ? 'Free' : s.ga && s.ga.nyp ? `From ${money(allIn(Math.max(s.ga.price, 100), s.ff))}` : money(allIn((s.ga && s.ga.price) || 0, s.ff));

// what to call a show: the artist, then the show's own name. "Manifest Presents" isn't who's playing, so there the show's name leads.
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

// A login that's over a day old comes back fresh with the answer (x-login), and is saved wherever the old one is kept, so somebody who
// keeps using the site isn't logged out in the middle of a show. The page goes on with the one it has; the next visit starts with the new one.
const LOGINS = new Map();
function keepLogin(h, nl) {
  try {
    const sent = String(h.authorization || h.Authorization || '').replace(/^Bearer\s+/i, '') || h['x-admin'] || h['x-dj'] || '', old = LOGINS.get(sent) || sent;
    if (sent.length < 40 || nl.length < 40 || old === nl) return;
    for (const st of [localStorage, sessionStorage]) for (let i = 0; i < st.length; i++) { const k = st.key(i), v = st.getItem(k); if (v && v.includes(old)) st.setItem(k, v.split(old).join(nl)) }
    LOGINS.set(sent, nl);
  } catch { }
}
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
  { const nl = r.headers.get('x-login'); if (nl) keepLogin(headers, nl) }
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

// when a show is, always in the time zone of whoever is looking (time.js): "Sat, Jan 30, 8 PM CT" in Texas, "Sun 31 Jan, 02:00 your time" in London.
// both: the show's own clock beside it when it differs. noTime: just the day
export function when(iso, o = {}) { const t = showTime(iso); return o.noTime ? t.day : o.both ? t.line : t.short }
// how far off a show is, in the reader's own days: Tonight, Tomorrow, In 26 days
export const soon = iso => showTime(iso).soon;
// still to come: a show that never went live isn't "coming up" anymore half a day after it was meant to start
export const toCome = s => s.status === 'scheduled' && !(Date.parse(s.startsAt) < Date.now() - 12 * 36e5);
export function untilParts(iso) {
  const ms = Date.parse(iso) - Date.now();
  if (!(ms > 0)) return null;
  const s = Math.floor(ms / 1000);
  return { d: Math.floor(s / 86400), h: Math.floor(s % 86400 / 3600), m: Math.floor(s % 3600 / 60), s: s % 60 };
}

// A short line at the bottom of the screen. The box is in the page from the start, so a screen reader hears what lands in it, and it stays as long as it takes to read
let toastTimer;
const toastBox = () => { let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t) } return t };
if (typeof document !== 'undefined' && document.body) toastBox();
export function toast(msg, bad) {
  const t = toastBox(), text = String(msg == null ? '' : msg); if (t.textContent === text) t.textContent = '';
  t.textContent = text; t.classList.toggle('bad', !!bad); t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), Math.min(9000, Math.max(bad ? 4800 : 3000, 1000 + text.length * 70)));
}

// ---------- whatever is open over the page closes first: with the phone's Back button, or Esc on a computer ----------
// One extra step in the page's history stands for everything that's open (a sheet, a full-screen camera, the friends panel). Back takes that step and closes
// the top one instead of leaving the page. Closing by hand takes the step away again, but never while the page is already on its way somewhere else.
// (Social keeps steps of its own on top of ours, friends.js: that's why only a step that is still exactly as we left it is ever taken away.)
const tops = []; let step = !!(typeof history !== 'undefined' && history.state && history.state.mtlTop), mine = '', at = step ? location.href : '', tidy = 0;   // step: the page was reloaded with something open
const open = () => { for (let i = tops.length; i--;) if (tops[i].el && !tops[i].el.isConnected) tops.splice(i, 1); return tops.length };
const push = () => { if (step) return; try { const s = { ...history.state, mtlTop: 1 }; history.pushState(s, ''); mine = JSON.stringify(s); at = location.href; step = true } catch { } };
// onBack(close, el): call it when something opens over the page; it gives back a function to call when that closes any other way
export function onBack(close, el) {
  const t = { close, el }; tops.push(t); push();
  return () => { const i = tops.indexOf(t); if (i >= 0) tops.splice(i, 1); settle() };
}
function settle() {
  if (!step || tidy || open()) return; let going = false; const bye = () => { going = true }; addEventListener('beforeunload', bye);
  tidy = setTimeout(() => { tidy = 0; removeEventListener('beforeunload', bye); if (going || !step || open() || JSON.stringify(history.state) !== mine) return; step = false; history.back() }, 350);
}
if (typeof document !== 'undefined') {
  addEventListener('popstate', () => { if (!step || (history.state && history.state.mtlTop)) return; step = false;
    if (location.href !== at) return open() && tops.splice(0).forEach(t => t.close());   // not Back: the page moved to another #screen (the control room, the Studio), so whatever is open goes with it
    if (!open()) return history.back(); tops.pop().close(); if (open()) push() });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && open()) { e.preventDefault(); tops[tops.length - 1].close() } });
}
// over(el, close): onBack, and the page behind can't be tapped, tabbed into or read out; the keyboard's place goes in, and comes back afterwards.
// A phone doesn't open its keyboard for it: the sheet takes the focus, not a box to type in
export function over(el, close) {
  const from = document.activeElement, behind = [...document.body.children].filter(x => x !== el && !x.inert && !x.matches('.toast,script,style')), done = onBack(close, el);
  behind.forEach(x => { x.inert = true });
  queueMicrotask(() => { if (el.isConnected && !el.contains(document.activeElement)) (el.querySelector('[tabindex="-1"]') || el).focus({ preventScroll: true }) });
  return () => { behind.forEach(x => { x.inert = false }); done(); if (from && from !== document.body && from.isConnected) try { from.focus({ preventScroll: true }) } catch { } };
}

let sheets = 0;
export function modal(html, { onOpen, onClose } = {}) {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" tabindex="-1"><button type="button" class="x" aria-label="Close" data-close>×</button>${html}</div>`;
  const sheet = m.firstElementChild, h = sheet.querySelector('h1,h2,h3'); if (h) { h.id = h.id || 'sheet' + ++sheets; sheet.setAttribute('aria-labelledby', h.id) }
  let done = () => { }; const close = () => { if (!m.isConnected) return; m.remove(); done(); if (onClose) onClose() };
  m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) close() });
  document.body.appendChild(m); done = over(m, close);
  if (onOpen) onOpen(sheet, close);
  return close;
}
// a yes or no question in the site's own hand, never the browser's gray box: if (await ask('Leave the squad?', 'You can come back with the link.', 'Leave')) …
export const ask = (title, text = '', yes = 'Yes', no = 'Cancel') => new Promise(res => {
  let v = false;
  modal(`<h3>${esc(title)}</h3>${text ? `<p class="steel">${esc(text)}</p>` : ''}<div class="yn"><button type="button" class="btn primary block" data-yes>${esc(yes)}</button><button type="button" class="btn block" data-close>${esc(no)}</button></div>`,
    { onOpen: (sh, close) => sh.querySelector('[data-yes]').addEventListener('click', () => { v = true; close() }), onClose: () => res(v) });
});

// a slip in an email address (gmial.com, .con) is the easiest way to lose somebody, so it's asked about once. They can keep what they typed
const KNOWN = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com', 'aol.com', 'live.com', 'me.com', 'msn.com', 'proton.me', 'protonmail.com', 'ymail.com', 'gmx.com', 'comcast.net', 'hotmail.co.uk', 'yahoo.co.uk', 'mail.com', 'email.com', 'yahoo.ca', 'hotmail.ca', 'live.ca', 'yahoo.co.in', 'yahoo.co.jp'];
const far = (a, b) => { let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q } return p[b.length] };
export function better(e) {
  const at = e.lastIndexOf('@'), who = e.slice(0, at), d = e.slice(at + 1).toLowerCase(); if (at < 1 || !d || KNOWN.includes(d)) return '';
  const end = d.replace(/\.(con|cm|cmo|ocm|vom|xom|comm|coom|cim|c0m)$/, '.com').replace(/^(gmail|yahoo|hotmail|outlook|icloud)\.?(co|om|c)?$/, '$1.com'), near = KNOWN.slice(0, 16).map(k => [far(end, k), k]).filter(([x, k]) => x <= (k.length > 7 ? 2 : 1)).sort((a, b) => a[0] - b[0])[0], fix = near ? near[1] : end;
  return fix !== d ? `${who}@${fix}` : '';
}
// for any form with an email: if (slip(f.email)) return;   true once, with the better one to tap under the box. Sent again as it is, it goes
export function slip(el) {
  const v = el.value.trim(), b = better(v), at = el.closest('.field') || el, n = at.nextElementSibling; if (n && n.classList.contains('emfix')) n.remove(); if (!b || el.dataset.sure === v) return false; el.dataset.sure = v;
  const x = document.createElement('button'); x.type = 'button'; x.className = 'emfix'; x.style.cssText = 'display:block;min-height:44px;margin:-6px 0 12px;padding:0;border:0;background:none;color:var(--gold2);font-size:14.5px;line-height:1.45;text-align:left;overflow-wrap:anywhere';
  x.innerHTML = `Did you mean <b style="text-decoration:underline;text-underline-offset:4px">${esc(b)}</b>? If yours is right, send it again.`; x.addEventListener('click', () => { el.value = b; x.remove(); el.dispatchEvent(new Event('input', { bubbles: true })) });
  at.after(x); x.scrollIntoView({ block: 'nearest' }); return true;
}

const held = new Set();
export function busy(btn, on, label) {
  if (!btn) return;
  if (on) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.textContent = label || 'One sec…'; held.add(btn) }
  else { btn.disabled = false; if (btn.dataset.label) btn.innerHTML = btn.dataset.label; held.delete(btn) }
}
// pressing Back on the payment page brings this page back exactly as it was left, waiting button and all: let the button go, so they can pay after all
addEventListener('pageshow', e => { if (e.persisted) for (const b of [...held]) busy(b, false) });

export function deviceId() {
  let d = store.get('mtl:device');
  if (!d || !/^[A-Za-z0-9]{8,40}$/.test(d)) { d = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 56]).join(''); store.set('mtl:device', d) }
  return d;
}

export const EMOTES = { fire: '🔥', bass: '🔊', tx: '🤠', heart: '❤️', '100': '💯', horns: '🤘', wave: '👋', drop: '💥', alien: '👽', skull: '💀', goat: '🐐', clap: '👏', lit: '⚡', crown: '👑' };
export const emotify = t => String(t || '').replace(/:([a-z0-9]+):/g, (m, k) => EMOTES[k] || m);
// lines the site writes itself ("We are LIVE", an error) carry no emoji; ones saved in an older chat may still start with one
export const plain = t => String(t || '').replace(/^(?:[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{23E9}-\u{23FA}]\uFE0F?\s*)+/u, '');

/* Shrink a photo on the phone before sending (keeps uploads small and fast on cell data). WebP where the browser can make it, a quarter of the size of JPEG
   for a flyer; Safari may hand back a big PNG instead when asked for one, so what comes back is checked and those phones send JPEG. */
export function shrinkImage(file, max = 720, q = 0.8) {
  return new Promise((res, rej) => {
    if (!file || !/^image\//.test(file.type || 'image/')) return rej(new Error('Pick a photo.'));
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const fine = q > .9, w = c.toDataURL('image/webp', fine ? q : .8);   // over .9: a copy that will be cut again before it's sent (friends.js)
      res(w.startsWith('data:image/webp') ? w : c.toDataURL('image/jpeg', fine ? q : .72));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("That photo couldn't be read. Try a different one.")) };
    img.src = url;
  });
}

export async function share(title, url) {
  try { if (navigator.share) { await navigator.share({ title, url }); return } } catch (e) { if (e && e.name === 'AbortError') return }
  copy(url, 'Link copied');
}
export async function copy(text, msg = 'Copied') {
  try { await navigator.clipboard.writeText(text); toast(msg) } catch { modal(`<h3>Copy this</h3><p class="steel">Your browser won’t copy it for us. Hold your finger on it, then tap Copy.</p><input type="text" readonly value="${esc(text)}">`, { onOpen: s => s.querySelector('input').select() }) }
}

// people paste their whole Instagram link where the name goes, and the box is too short for it: keep the name
if (typeof document !== 'undefined') for (const k of ['paste', 'change']) document.addEventListener(k, e => {
  const t = e.target; if (!t || t.name !== 'instagram') return; const m = /instagram\.com\/([A-Za-z0-9._]{1,30})/i.exec(k === 'paste' ? (e.clipboardData && e.clipboardData.getData('text')) || '' : t.value);
  if (m) { e.preventDefault(); t.value = m[1]; t.dispatchEvent(new Event('input', { bubbles: true })) }
});
