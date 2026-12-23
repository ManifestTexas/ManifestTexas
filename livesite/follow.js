// Following a channel: one button that works the same everywhere (the channel's page, /channels, a show). The first follow asks for an
// email once; after that this phone follows with one tap. Then it offers a phone alert for every time the channel goes live.
// Put followBtn(handle, name) and count(handle, n) in the page, then call wireFollow() once. Server: api/channels.js.
import { api, esc, store, toast, modal, busy, deviceId } from './common.js';
import { ic } from './icons.js';
import { alertsOn, chanAlertsOff, alertState, pushReady, needsApp } from './alerts.js';

const KEY = 'mtl:following', S = () => { const s = store.get(KEY); return s && s.h ? s : { h: {}, tok: '', name: '' } };
export const isFollowing = h => !!S().h[h];
export const myChannels = () => Object.keys(S().h);
export const short = n => { n = +n || 0; return n < 1000 ? String(n) : n < 1e6 ? (n / 1e3).toFixed(n < 1e4 ? 1 : 0).replace(/\.0$/, '') + 'K' : (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' };
export const fans = n => `${short(n)} follower${+n === 1 ? '' : 's'}`;
const label = on => on ? `${ic('check')}Following` : `${ic('plus')}Follow`;
// cls 'q': a quieter one, for a page full of them
export const followBtn = (h, name, cls = '') => { const on = isFollowing(h); return `<button type="button" class="btn fol ${on ? 'on' : /\bq\b/.test(cls) ? '' : 'primary'} ${cls}" data-fol="${esc(h)}" data-foln="${esc(name)}" aria-pressed="${on}">${label(on)}</button>` };
export const count = (h, n) => `<span data-folc="${esc(h)}" data-n="${+n || 0}">${fans(n)}</span>`;

function paint(h, n) {
  const on = isFollowing(h);
  document.querySelectorAll('[data-fol]').forEach(b => { if (b.dataset.fol !== h) return; b.classList.toggle('on', on); b.classList.toggle('primary', !on && !b.classList.contains('q')); b.setAttribute('aria-pressed', String(on)); b.disabled = false; b.innerHTML = label(on) });
  if (n !== undefined) document.querySelectorAll('[data-folc]').forEach(c => { if (c.dataset.folc === h) { c.dataset.n = n; c.textContent = fans(n) } });
}
function keep(h, on, r) { const s = S(); if (on) s.h[h] = 1; else delete s.h[h]; if (r && r.tok) s.tok = r.tok; if (r && r.name) s.name = r.name; store.set(KEY, s); paint(h, r && r.followers) }
const src = () => location.pathname.startsWith('/watch/') ? 'watch' : 'site';

async function tap(b) {
  const h = b.dataset.fol, name = b.dataset.foln || 'this channel', s = S();
  if (s.h[h]) return manage(h, name);
  if (!s.tok) return ask(h, name);
  busy(b, true, 'One sec…');
  try { keep(h, true, await api('/api/channels', { a: 'follow', handle: h, tok: s.tok, name: s.name, src: src() })); after(h, name) }
  catch (e) { b.disabled = false; paint(h); if (e.status === 400) { const x = S(); x.tok = ''; store.set(KEY, x); ask(h, name) } else toast(e.message, true) }
}
// the first time: a name and an email, once
function ask(h, name) {
  modal(`<h2>Follow ${esc(name)}</h2><p class="steel" style="margin:6px 0 16px">Know when they go live, and keep their shows in one place. After this it's one tap for any channel.</p>
    <form id="folf"><label class="field"><span>First name</span><input type="text" name="name" maxlength="30" autocomplete="given-name"></label>
    <label class="field"><span>Email</span><input type="email" name="email" required autocomplete="email" inputmode="email"></label>
    <input type="text" name="hp" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px">
    <button class="btn primary block">Follow</button><p class="err" role="alert"></p>
    <p class="fine" style="margin:10px 0 0">By following you agree to get emails from Manifest Texas. ${esc(name)} sees your first name, not your email. Unsubscribe anytime. <a href="/privacy">Privacy policy</a></p></form>`, {
    onOpen: (sh, close) => sh.querySelector('#folf').addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target, b = f.querySelector('button'); busy(b, true);
      try { const r = await api('/api/channels', { a: 'follow', handle: h, email: f.email.value, name: f.name.value, hp: f.hp.value, dev: deviceId(), src: src() }); keep(h, true, { ...r, name: f.name.value }); close(); after(h, name) }
      catch (x) { f.querySelector('.err').textContent = x.message; busy(b, false) }
    })
  });
}
// right after: the offer of a phone alert (skipped where the phone can't, or once they've said no twice)
async function after(h, name) {
  const no = store.get('mtl:folno') || 0; toast(`You're following ${name}`); if (no > 1 || !(pushReady() || needsApp())) return;
  modal(alertHtml(h, name, false), { onOpen: (sh, close) => wireAlert(sh, close, h, name) });
}
const alertHtml = (h, name, on) => `<h2>${on ? 'Alerts are on' : `Get an alert when ${esc(name)} goes live`}</h2><p class="steel" style="margin:6px 0 16px">${on ? `This phone buzzes when ${esc(name)} goes live.` : needsApp() ? 'On iPhone, alerts work in the Manifest Live app: tap Share, then Add to Home Screen, open it from there and follow this channel again.' : 'One alert when they start. Turn it off anytime.'}</p>
  <div style="display:grid;gap:10px">${on ? `<button type="button" class="btn block" data-al="off">${ic('bell')}Turn alerts off</button>` : needsApp() ? '' : `<button type="button" class="btn primary block" data-al="on">${ic('bell')}Turn on alerts</button>`}<button type="button" class="btn block" data-al="no">${on || needsApp() ? 'Done' : 'Not now'}</button></div>`;
function wireAlert(sh, close, h, name) {
  sh.addEventListener('click', async e => {
    const b = e.target.closest('[data-al]'); if (!b) return; const v = b.dataset.al;
    if (v === 'no') { if (!needsApp()) store.set('mtl:folno', (store.get('mtl:folno') || 0) + 1); return close() }
    busy(b, true); try { if (v === 'on') { if (await alertsOn({ ch: h, remind: true })) { toast(`Alerts on for ${name}`); return close() } } else { await chanAlertsOff(h); toast('Alerts off'); return close() } } catch (x) { toast(x.message, true) } busy(b, false);
  });
}
// already following: alerts, or unfollow
function manage(h, name) {
  modal(`<h2>Following ${esc(name)}</h2><div id="folal" style="margin:14px 0 10px"><p class="steel" style="margin:0">Checking your alerts…</p></div><button type="button" class="btn ghost block" data-un>Unfollow</button>`, {
    onOpen: async (sh, close) => {
      sh.querySelector('[data-un]').addEventListener('click', async e => {
        const b = e.currentTarget; busy(b, true);
        try { keep(h, false, await api('/api/channels', { a: 'unfollow', handle: h, tok: S().tok })); chanAlertsOff(h).catch(() => { }); close(); toast(`Unfollowed ${name}`) } catch (x) { toast(x.message, true); busy(b, false) }
      });
      const box = sh.querySelector('#folal'), st = pushReady() ? await alertState('', h) : { on: false }; if (!box.isConnected) return; const on = !!st.show;
      box.innerHTML = !pushReady() ? `<p class="steel" style="margin:0">${needsApp() ? 'On iPhone, add Manifest Live to your home screen for alerts: tap Share, then Add to Home Screen.' : 'This browser can’t do phone alerts. Try Chrome, or the Manifest Live app.'}</p>` : `<button type="button" class="btn ${on ? '' : 'primary'} block" data-al="${on ? 'off' : 'on'}">${ic('bell')}${on ? 'Turn off alerts' : 'Alert me when they go live'}</button>`;
      wireAlert(box, close, h, name);
    }
  });
}

let wired = false;
export function wireFollow() {
  if (wired) return; wired = true;
  const css = document.createElement('style');
  css.textContent = `.btn.fol { min-width: 124px; } .btn.fol.q:not(.on) { background: var(--wash); border-color: var(--gold); color: var(--gold2); } .btn.fol.on { background: none; border-color: var(--hair); color: var(--gold2); } .btn.fol.on .i { color: var(--gold); }
.chrow { display: flex; align-items: center; gap: 12px; margin: 14px 0; padding: 11px 12px; border: 1px solid var(--line); border-radius: var(--r); background: rgba(255,255,255,.012); }
.chrow > a { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; min-height: 44px; text-decoration: none; } .chrow .avatar { flex: none; width: 44px; height: 44px; font-size: 19px; } .chrow b { display: block; font-weight: 600; overflow-wrap: anywhere; } .chrow small { display: block; color: var(--steel); font-size: 13.5px; } .chrow .btn { flex: none; }`;
  document.head.appendChild(css);
  document.addEventListener('click', e => { const b = e.target.closest('[data-fol]'); if (b && !b.disabled) { e.preventDefault(); e.stopPropagation(); tap(b) } });
  window.addEventListener('storage', e => { if (e.key === KEY) document.querySelectorAll('[data-fol]').forEach(b => paint(b.dataset.fol)) });
}
// the channel a show is on, with its follow button (used on the show page)
export const chanRow = d => { chanInfo(d.handle); return `<div class="chrow"><a href="/artist/${encodeURIComponent(d.handle)}"><span class="avatar" style="${d.avatar ? `background-image:url('${esc(d.avatar)}')` : ''}">${d.avatar ? '' : esc((d.name || '?')[0])}</span><span style="min-width:0"><b>${esc(d.name)}</b><small>${d.followers === undefined ? `<span data-folc="${esc(d.handle)}">Channel</span>` : count(d.handle, d.followers)}</small></span></a>${followBtn(d.handle, d.name, 'sm')}</div>` };
// the count (and a photo, if the page didn't have one) come in a moment later
async function chanInfo(h) { try { const r = await api('/api/channels?a=one&handle=' + encodeURIComponent(h)); paint(h, r.followers) } catch { } }
