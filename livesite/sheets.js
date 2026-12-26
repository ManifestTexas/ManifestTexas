// What every screen of the control room and the studio shares: the menu behind "More", the question asked before something happens, the question
// asked before a show is deleted (it says who loses what), and photos made small before they're sent. On a phone the menu and the questions come up
// from the bottom edge, in reach of a thumb, and the phone's Back button closes them.
//   menu(button, [{ i: icon, t: 'Edit', s: 'a note', go: '#edit/x' | href: '/x' | on: fn, n: badge }, '-', ...], { title })
//   ask({ title, text, yes, no, kind: '' | 'quiet' })            resolves true only for yes. quiet: for anything that takes something away
//   askDelete({ id, name, when, token })                         deletes the show if the answer is yes, and resolves true once it's gone
//   showMenu(show, button, { DJ, token, name, run, from, gone })  everything else you can do with a show. over: the night passed and it never went live
//   photo(file, 1200)                                            the picture as a small WebP (JPEG where the browser can't make one)
import { api, esc, modal, busy, when, toast, copy, over } from './common.js';
import { ic } from './icons.js';

const svg = (d, s = '') => `<svg class='i' viewBox='0 0 24 24' aria-hidden='true'${s}>${d}</svg>`;
export const DOTS = svg("<path d='M5 12h.01M12 12h.01M19 12h.01'/>", " style='stroke-width:2.8'");
export const CHAN = svg("<circle cx='12' cy='12' r='2.6'/><path d='M7.8 16.2a6 6 0 0 1 0-8.4M16.2 7.8a6 6 0 0 1 0 8.4M5 19a9.9 9.9 0 0 1 0-14M19 5a9.9 9.9 0 0 1 0 14'/>");
export const icon = k => k === 'chan' ? CHAN : k === 'dots' ? DOTS : ic(k);
export const plural = (n, one, many = one + 's') => `${Number(n).toLocaleString('en-US')} ${n === 1 ? one : many}`;
export const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];   // A, B and C

// on to another screen from something that was open over the page: it takes the place of that extra step in the history (common.js), so Back works once
export const goTo = hash => { if (history.state && history.state.mtlTop) location.replace(location.pathname + location.search + hash); else location.hash = hash };

/* ---------- the menu ---------- */
let open = null;
export function closeMenu() { if (!open) return; const o = open; open = null; o.m.remove(); o.off(); if (o.at && o.at.isConnected) o.at.setAttribute('aria-expanded', 'false') }
export function menu(at, items, { title = '', label = '' } = {}) {
  const same = open && open.at === at; closeMenu(); if (same) return;
  const L = items.filter(Boolean), m = document.createElement('div'); m.className = 'mnu';
  const inside = x => `${icon(x.i) || '<i></i>'}<span>${esc(x.t)}${x.s ? `<small>${esc(x.s)}</small>` : ''}</span>${x.n ? `<em>${esc(x.n)}</em>` : ''}`;
  m.innerHTML = `<div class="mnl" role="menu" tabindex="-1" aria-label="${esc(label || title || 'More')}">${title ? `<p class="mnt">${esc(title)}</p>` : ''}${L.map((x, i) => x === '-' ? '<hr>' : x.href ? `<a role="menuitem" href="${esc(x.href)}" data-i="${i}"${/^https?:|^\/(watch|vr|friends|api|screen)/.test(x.href) ? ' target="_blank" rel="noopener"' : ''}>${inside(x)}</a>` : `<button type="button" role="menuitem" data-i="${i}"${x.on1 ? ' aria-current="true"' : ''}>${inside(x)}</button>`).join('')}</div>`;
  const box = m.firstChild, rows = () => [...box.querySelectorAll('[role=menuitem]')];
  const place = () => {   // beside its button on a computer, along the bottom edge on a phone
    if (!matchMedia('(min-width: 900px)').matches || !at) return;
    const r = at.getBoundingClientRect(), h = box.offsetHeight, up = r.bottom + h + 14 > innerHeight && r.top > h + 14;
    box.style.right = Math.max(12, document.documentElement.clientWidth - r.right) + 'px'; box.style.top = Math.max(8, up ? r.top - h - 6 : Math.min(r.bottom + 6, innerHeight - h - 8)) + 'px';
  };
  const key = e => { const k = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!k) return; e.preventDefault(); const R = rows(), i = R.indexOf(document.activeElement); R[(i + k + R.length) % R.length].focus() };
  const away = () => closeMenu();
  m.addEventListener('click', e => {
    const b = e.target.closest('[data-i]'); if (!b) { if (!e.target.closest('.mnl')) closeMenu(); return }
    const x = L[+b.dataset.i]; closeMenu(); if (x.go) goTo(x.go); else if (x.on) x.on();
  });
  document.addEventListener('keydown', key); addEventListener('hashchange', away); addEventListener('resize', away);
  document.body.append(m); const done = over(m, closeMenu);
  open = { m, at, off: () => { document.removeEventListener('keydown', key); removeEventListener('hashchange', away); removeEventListener('resize', away); done() } };
  place(); if (at) at.setAttribute('aria-expanded', 'true');
  if (matchMedia('(pointer: fine)').matches) { const f = rows()[0]; if (f) f.focus({ preventScroll: true }) }
}

/* ---------- a question ---------- */
export function ask({ title, text = '', yes = 'Yes', no = 'Cancel', kind = '' }) {
  return new Promise(res => {
    let said = false;   // every other way out of a pop-up (×, a tap beside it, Escape, Back) counts as a no
    modal(`<h2>${esc(title)}</h2>${text ? `<p class="steel">${text}</p>` : ''}<div class="acts"><button type="button" class="btn ${kind === 'quiet' ? '' : 'primary'}" data-yes>${esc(yes)}</button><button type="button" class="btn quiet" data-close>${esc(no)}</button></div>`, {
      onOpen: (sh, close) => sh.querySelector('[data-yes]').addEventListener('click', () => { said = true; close() }), onClose: () => res(said)
    });
  });
}

/* ---------- deleting a show ---------- */
// who is counting on this show: tickets, DJs in a competition and waiting for an answer, judges. Each one is a sentence.
async function affects(id, auth) {
  const [c, ls] = await Promise.all([api('/api/control', { id }, auth), api('/api/lesson', { a: 'get', id }, auth).catch(() => null)]);
  const L = ls && ls.lesson, contest = !!(L && L.on && L.kind === 'contest'), su = contest ? await api('/api/compete', { a: 'get', id }, auth).catch(() => null) : null;
  const n = (c.sales && +c.sales.tickets) || 0, codes = (c.codes || []).reduce((t, x) => t + (x.used || 0), 0), out = [];
  if (n) out.push(`<b>${plural(n, 'ticket is', 'tickets are')} out.</b> Deleting it doesn’t refund or email anyone.`); const w = n && c.show.status !== 'ended' && !c.show.practice ? await import('./saveasks.js').then(m => m.who(id, auth.headers.authorization.slice(7))).catch(() => null) : null;
  if (codes && !n) out.push(`<b>${plural(codes, 'person came', 'people came')} in with a free code.</b>`);
  if (contest) {
    const wl = (su && su.wl) || [], ap = wl.filter(w => w.ap).length, wait = wl.length - ap, inn = (ls.flips || []).length, js = (ls.judges || []).length;
    if (inn) out.push(`<b>${plural(inn, 'DJ is', 'DJs are')} in.</b> Their booth and upload links stop working, and nobody tells them.`);
    if (ap) out.push(`<b>${plural(ap, 'DJ is', 'DJs are')} waiting for your answer.</b> Their applications go too.`);
    if (wait) out.push(`<b>${plural(wait, 'DJ is', 'DJs are')} on the waitlist.</b>`);
    if (js) out.push(`<b>${plural(js, 'judge has', 'judges have')} a link</b> that stops working.`);
  }
  return { w, sold: ((c.sales || {}).gross || 0) + ((c.sales || {}).tips || 0), show: c.show, live: c.show.status === 'live', out, title: contest && L.title && !/^mix competition$/i.test(L.title) ? L.title : '' };
}
export function askDelete({ id, name, when: day, token }) {
  const auth = { headers: { authorization: 'Bearer ' + token } };
  return new Promise(res => {
    let gone = false;
    modal(`<h2>Delete <span data-n>${esc(name || 'this show')}</span>?</h2><p class="steel" data-w>${esc(day || '')}</p><div data-f><p class="steel">Checking who has a ticket or a spot…</p></div>
      <p class="err" role="alert"></p><div class="acts"><button type="button" class="btn" data-yes disabled>Delete it</button><button type="button" class="btn quiet" data-close>Keep it</button></div>`, {
      onClose: () => res(gone),
      onOpen: (sh, close) => {
        const go = sh.querySelector('[data-yes]'), box = sh.querySelector('[data-f]'), end = p => `<p class="steel">${p ? 'Its link stops working. You can’t undo this.' : 'It comes off the site right away, and its link stops working. Its sales stay in Money. For 60 days you can bring it back, at the bottom of Shows.'}</p>`;
        affects(id, auth).then(a => {
          if (!sh.isConnected) return; if (a.title) sh.querySelector('[data-n]').textContent = a.title; sh.querySelector('[data-w]').textContent = when(a.show.startsAt);
          if (a.live) { box.innerHTML = '<p><b>It’s live right now.</b> End the show first, then delete it.</p>'; return }
          box.innerHTML = a.out.length ? `<ul class="who">${a.out.map(x => `<li>${x}</li>`).join('')}</ul>${end(a.show.practice)}<label class="check"><input type="checkbox" name="agree"> <span>I know they lose this show</span></label>` : `<p class="steel">Nobody has a ticket or a spot yet.</p>${end(a.show.practice)}`;
          if (a.w && a.w.mail && a.w.people && !(a.w.sent || {}).canceled) {   // tell them first, then delete
            box.querySelector('.who').insertAdjacentHTML('afterend', `<button type="button" class="btn block" data-off style="margin:16px 0">${icon('mail')}Tell ${a.w.people === 1 ? 'them' : `all ${a.w.people.toLocaleString('en-US')}`} it’s canceled</button>`);
            box.querySelector('[data-off]').addEventListener('click', async e => { const b = e.currentTarget, r = await (await import('./saveasks.js')).tellCanceled(id, token, sh.querySelector('[data-n]').textContent, a.w); if (r && b.isConnected) b.outerHTML = `<p class="fine" style="margin:16px 0">${plural(r.sent, 'email')} sent. It’s off the site already, and its page says it’s canceled.</p>` });
          }
          const c = box.querySelector('input'); go.disabled = !!c; if (c) { go.textContent = 'Delete it anyway'; c.addEventListener('change', () => { go.disabled = !c.checked }) }
        }).catch(() => { box.innerHTML = `<p class="steel">Couldn’t check who has a ticket.</p>${end()}`; go.disabled = false });
        go.addEventListener('click', async () => {
          sh.querySelector('.err').textContent = ''; busy(go, true, 'Deleting…');
          try { await api('/api/admin', { a: 'remove', id }, auth); gone = true; close() } catch (e) { busy(go, false); sh.querySelector('.err').textContent = e.status === 401 ? 'Your login timed out. Log in again, then delete it.' : `It wasn’t deleted. ${e.message}` }
        });
      }
    });
  });
}

/* ---------- everything you can do with a show, behind its "..." (the list, its own page, the calendar) ---------- */
// from: 'show' on its own page, which has Edit beside Go live already. gone(): after it's deleted. back(): for one that ended, to undo that
export function showMenu(s, at, { DJ, token, name, run, from, gone, back, over }) {
  const live = s.status === 'live', past = s.status === 'ended';
  menu(at, [
    run && over && { i: 'calendar', t: 'Give it a new night', go: '#edit/' + s.id }, run && over && { i: 'done', t: 'File it under Past', on: over },
    run && from !== 'show' && !over && { i: 'edit', t: 'Edit', go: '#edit/' + s.id },
    !s.practice && from !== 'show' && { i: 'ticket', t: 'Who has a ticket', go: '#tickets/' + s.id },
    DJ && !s.practice && !past ? { i: 'play', t: 'Watch it free', s: 'With a ticket of your own', on: () => watchFree(s.id, token) } : { i: 'eye', t: 'See it as a fan', href: `/watch/${encodeURIComponent(s.slug)}${DJ ? '' : '?fan=1'}` },
    { i: 'link', t: 'Copy the link', on: () => copy(`${location.origin}/watch/${s.slug}`, 'Link copied') },
    !DJ && !s.practice && { i: 'mail', t: 'Email fans about it', go: `#email/${live ? 'live' : past ? 'replay' : 'onsale'}-${s.id}` },
    !past && !s.practice && { i: 'calendar', t: 'Add to my calendar', href: `/api/calendar?a=ics&id=${encodeURIComponent(s.id)}${DJ ? '' : '&for=host'}&k=${encodeURIComponent(s.ics || '')}` },
    run && back && { i: 'repeat', t: 'Put it back on the calendar', s: 'As if it hadn’t happened yet', on: back },
    run && !live && '-',
    run && !live && { i: 'trash', t: 'Delete this show', on: async () => { if (await askDelete({ id: s.id, name, when: when(s.startsAt), token })) { toast('Deleted'); gone() } } }
  ], { title: name });
}
// A free ticket for the artist or their team, opened in a new tab (the tab opens with the tap, or a phone blocks it)
export async function watchFree(id, token) {
  const w = window.open('about:blank', '_blank');
  try { const x = await api('/api/team', { a: 'watch', id }, { headers: { authorization: 'Bearer ' + token } }); if (w) w.location.href = x.url; else location.href = x.url } catch (err) { if (w) w.close(); toast(err.message, true) }
}

/* ---------- photos ---------- */
// A flyer (1200) or a channel photo (900: it runs edge to edge on the channel's page) made small on the phone. WebP is a quarter of the size; Safari may hand back a PNG instead, so then it's a JPEG.
export function photo(file, max = 1200) {
  return new Promise((res, rej) => {
    if (!file || !/^image\//.test(file.type || 'image/')) return rej(new Error('Pick a photo.'));
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      let d = c.toDataURL('image/webp', .8); const most = max > 900 ? 880000 : 390000;   // what the server takes
      if (!d.startsWith('data:image/webp')) { x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); d = c.toDataURL('image/jpeg', .72) }   // a JPEG has no see-through parts: black behind them
      for (let q = .6; d.length > most && q > .2; q -= .12) d = c.toDataURL('image/jpeg', q);
      res(d);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('That photo couldn’t be read. Try a different one.')) };
    img.src = url;
  });
}
