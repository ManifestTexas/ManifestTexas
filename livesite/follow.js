// Following a channel: one button that works the same everywhere (the channel's page, the wall of faces on /channels, a show). The first follow asks for an
// email once; after that this phone follows with one tap. Then it offers a phone alert for every time the channel goes live.
// Put followBtn(handle, name) and count(handle, n) in the page, then call wireFollow() once. Server: api/channels.js.
//   followBtn(h, name, 'q')      an outline, where something else on the page is the gold button
//   followBtn(h, name, 'mini')   a small + in the corner of a photo
//   document hears 'mtl:follow' ({ h, on, n }) each time this phone follows or unfollows someone
import { api, esc, store, toast, modal, busy, deviceId, slip } from './common.js';
import { ic } from './icons.js';
import { alertsOn, chanAlertsOff, alertState, pushReady, needsApp } from './alerts.js';
import { fill, remember } from './whoami.js';

const KEY = 'mtl:following', S = () => { const s = store.get(KEY); return s && s.h ? s : { h: {}, tok: '', name: '' } };
export const isFollowing = h => !!S().h[h];
export const myChannels = () => Object.keys(S().h);
export const short = n => { n = +n || 0; return n < 1000 ? String(n) : n < 1e6 ? (n / 1e3).toFixed(n < 1e4 ? 1 : 0).replace(/\.0$/, '') + 'K' : (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' };
export const fans = n => `${short(n)} follower${+n === 1 ? '' : 's'}`;
export const MANY = 25;   // fewer followers than this and the number isn't shown: it says "nobody's here", not "come in"
const kind = c => /\bmini\b/.test(c) ? 2 : /\bq\b/.test(c) ? 1 : 0;   // 0: gold, 1: an outline, 2: a + on a photo
const label = (on, k) => k === 2 ? ic(on ? 'check' : 'plus') : on ? `${ic('check')}Following` : 'Follow';
export const followBtn = (h, name, cls = '') => { const on = isFollowing(h), k = kind(cls); return `<button type="button" class="${k === 2 ? '' : 'btn '}fol${on ? ' on' : k ? '' : ' primary'}${cls ? ' ' + cls : ''}" data-fol="${esc(h)}" data-foln="${esc(name)}" aria-pressed="${on}"${k === 2 ? ` aria-label="Follow ${esc(name)}"` : ''}>${label(on, k)}</button>` };
// how many follow them, once that's a number worth saying; alt: what to say until then
export const count = (h, n, alt = '') => `<span data-folc="${esc(h)}" data-n="${+n || 0}" data-alt="${esc(alt)}">${+n >= MANY ? fans(n) : esc(alt)}</span>`;

export function paint(h, n) {
  const on = isFollowing(h);
  document.querySelectorAll('[data-fol]').forEach(b => { if (b.dataset.fol !== h) return; const k = kind(b.className); b.classList.toggle('on', on); b.classList.toggle('primary', !on && !k); b.setAttribute('aria-pressed', String(on)); b.disabled = false; b.innerHTML = label(on, k) });
  if (n !== undefined) document.querySelectorAll('[data-folc]').forEach(c => { if (c.dataset.folc === h) { c.dataset.n = n; c.textContent = +n >= MANY ? fans(n) : c.dataset.alt || '' } });
}
function keep(h, on, r) { const s = S(), n = r && r.followers; if (on) s.h[h] = 1; else delete s.h[h]; if (r && r.tok) s.tok = r.tok; if (r && r.name) s.name = r.name; store.set(KEY, s); paint(h, n); document.dispatchEvent(new CustomEvent('mtl:follow', { detail: { h, on, n } })) }
const src = () => location.pathname.startsWith('/watch/') ? 'watch' : 'site';

async function tap(b) {
  const h = b.dataset.fol, name = b.dataset.foln || 'this channel', s = S();
  if (s.h[h]) return manage(h, name);
  if (!s.tok) return ask(h, name);
  if (kind(b.className) === 2) b.disabled = true; else busy(b, true, 'One sec…');
  try { keep(h, true, await api('/api/channels', { a: 'follow', handle: h, tok: s.tok, name: s.name, src: src() })); after(h, name) }
  catch (e) { b.disabled = false; paint(h); if (e.status === 400) { const x = S(); x.tok = ''; store.set(KEY, x); ask(h, name) } else toast(e.message, true) }
}
// the first time: a name and an email, once (already typed if they've given them to us on this phone before)
function ask(h, name) {
  modal(`<h3>Follow ${esc(name)}</h3><p class="steel">Get an alert when they go live. After this, it’s one tap for any channel.</p>
    <form id="folf"><label class="field"><span>First name</span><input type="text" name="name" maxlength="30" autocomplete="given-name"></label>
    <label class="field"><span>Email</span><input type="email" name="email" required autocomplete="email" inputmode="email"></label>
    <input type="text" name="hp" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px">
    <button class="btn primary block">Follow</button><p class="err" role="alert"></p>
    <p class="fine">By following you agree to get emails from Manifest. ${esc(name)} sees your first name, not your email. Unsubscribe anytime. <a href="/privacy">Privacy policy</a></p></form>`, {
    onOpen: (sh, close) => { fill(sh.querySelector('#folf')); sh.querySelector('#folf').addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target, b = f.querySelector('.btn'); if (slip(f.email)) return; busy(b, true); f.querySelector('.err').textContent = '';
      try { const r = await api('/api/channels', { a: 'follow', handle: h, email: f.email.value, name: f.name.value, hp: f.hp.value, dev: deviceId(), src: src() }); remember(f); keep(h, true, { ...r, name: f.name.value }); close(); after(h, name) }
      catch (x) { f.querySelector('.err').textContent = x.message; busy(b, false) }
    }) }
  });
}
// right after: the offer of a phone alert (skipped where the phone can't, or once they've said no twice)
async function after(h, name) {
  const no = store.get('mtl:folno') || 0; toast(`You’re following ${name}`); if (no > 1 || !(pushReady() || needsApp())) return;
  modal(alertHtml(h, name, false), { onOpen: (sh, close) => wireAlert(sh, close, h, name) });
}
const alertHtml = (h, name, on) => `<h3>${on ? 'Alerts are on' : `Get an alert when ${esc(name)} goes live`}</h3>${on ? `<p class="steel">This phone buzzes when ${esc(name)} goes live.</p>` : needsApp() ? `<p class="steel">On an iPhone, alerts come through the app on your home screen.</p><ol class="f-steps"><li>Tap Share ${ic('share', 'alone')} in Safari.</li><li>Scroll down and tap Add to Home Screen.</li><li>Open Manifest Live from your home screen and follow ${esc(name)} there.</li></ol>` : '<p class="steel">One alert when they start. Turn it off anytime.</p>'}
  <div class="yn">${on ? '<button type="button" class="btn block" data-al="off">Turn alerts off</button>' : needsApp() ? '' : '<button type="button" class="btn primary block" data-al="on">Turn on alerts</button>'}<button type="button" class="btn block" data-al="no">${on || needsApp() ? 'Done' : 'Not now'}</button></div>`;
function wireAlert(sh, close, h, name) {
  sh.addEventListener('click', async e => {
    const b = e.target.closest('[data-al]'); if (!b) return; const v = b.dataset.al;
    if (v === 'no') { if (!needsApp()) store.set('mtl:folno', (store.get('mtl:folno') || 0) + 1); return close() }
    busy(b, true); try { if (v === 'on') { if (await alertsOn({ ch: h, remind: true })) { toast(`Alerts on for ${name}`); return close() } } else { await chanAlertsOff(h); toast('Alerts off'); return close() } } catch (x) { toast(x.message, true) } busy(b, false);
  });
}
// already following: alerts, or unfollow
function manage(h, name) {
  modal(`<h3>Following ${esc(name)}</h3><div id="folal"><p class="steel">Checking your alerts…</p></div><button type="button" class="btn block" data-un style="margin-top:10px">Unfollow</button>`, {
    onOpen: async (sh, close) => {
      sh.querySelector('[data-un]').addEventListener('click', async e => {
        const b = e.currentTarget; busy(b, true);
        try { keep(h, false, await api('/api/channels', { a: 'unfollow', handle: h, tok: S().tok })); chanAlertsOff(h).catch(() => { }); close(); toast(`Unfollowed ${name}`) } catch (x) { toast(x.message, true); busy(b, false) }
      });
      const box = sh.querySelector('#folal'), st = pushReady() ? await alertState('', h) : { on: false }; if (!box.isConnected) return; const on = !!st.show;
      box.innerHTML = !pushReady() ? `<p class="steel">${needsApp() ? 'For an alert when they go live, add Manifest Live to your home screen: tap Share, then Add to Home Screen.' : 'This browser can’t do phone alerts. Try Chrome, or the Manifest Live app.'}</p>` : `<p class="steel">${on ? 'This phone gets an alert when they go live.' : 'Alerts are off on this phone.'}</p><button type="button" class="btn ${on ? '' : 'primary'} block" data-al="${on ? 'off' : 'on'}">${on ? 'Turn off alerts' : 'Alert me when they go live'}</button>`;
      wireAlert(box, close, h, name);
    }
  });
}

let wired = false;
export function wireFollow() {
  if (wired) return; wired = true;
  document.addEventListener('click', e => { const b = e.target.closest('[data-fol]'); if (b && !b.disabled) { e.preventDefault(); e.stopPropagation(); tap(b) } });
  window.addEventListener('storage', e => { if (e.key === KEY) document.querySelectorAll('[data-fol]').forEach(b => paint(b.dataset.fol)) });
}
// the channel a show is on, with its follow button (used on the show page)
export const chanRow = d => { chanInfo(d.handle); return `<div class="chrow"><a href="/artist/${encodeURIComponent(d.handle)}"><span class="avatar">${d.avatar ? `<img src="${esc(d.avatar)}" alt="" loading="lazy" decoding="async">` : esc((d.name || '?')[0])}</span><span><b>${esc(d.name)}</b><small>${count(d.handle, d.followers, 'See their channel')}</small></span></a>${followBtn(d.handle, d.name, 'q')}</div>` };
// the count comes in a moment later
async function chanInfo(h) { try { const r = await api('/api/channels?a=one&handle=' + encodeURIComponent(h)); paint(h, r.followers) } catch { } }
