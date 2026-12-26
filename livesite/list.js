// Who's going: the faces on a show's page, the list itself, your name on it, and bringing your people (a +1 by your name for everyone who comes with your link,
// the way a door list has it; three turn your ticket gold). The server decides who sees whom (lib/list.js). Used by a show's page (watch.js, ticket.js), Tickets
// (appshell.js), the home page (home.js) and Social (friends.js).
import { $, api, esc, store, modal, busy, toast, copy, billing, toCome } from './common.js';
import { shareTime } from './time.js';

export const GOLD = 3, me = () => { const t = store.get('mtl:me'); return t && t.tok ? t : null };
export const ask = (a, b = {}) => api('/api/list', { a, ...b }, me() ? { headers: { authorization: 'Bearer ' + me().tok } } : {});
const HAND = {}, first = n => String(n || '').split(' ')[0], passOf = slug => (store.get('mtl:pass:' + slug) || {}).pass || HAND[slug], isMe = x => !!x.me || x.rel === 'me', and = L => L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} and ${L[L.length - 1]}`;

/* ---------- faces, and the sentence next to them ---------- */
export const face = (u, s = 44, c = '') => `<i class="lf${c}" style="--s:${s}px${u.pic ? `;background-image:url('/api/me?a=pic&u=${esc(u.id)}&v=${+u.pic}')` : ''}" aria-hidden="true">${u.pic ? '' : esc((u.n || '?')[0].toUpperCase())}</i>`;
export const faces = (L, n = 5, s = 44) => `<span class="lfs">${L.slice(0, n).map(x => face(x, s, x.rel === 'friend' || isMe(x) ? ' fr' : '')).join('')}</span>`;
export const total = d => Math.max(d.n || 0, d.names || 0, (d.list || []).length);
// "Marcus, Tess and 24 more are going". Friends come first in the list, so they're the ones named. b: the names in bold
export function say(d, { are = ' are\u00a0going', is = ' is\u00a0going', b = true, max = 2 } = {}) {
  const T = total(d), L = d.list || [], you = L.some(isMe), O = L.filter(x => !isMe(x)).map(x => first(x.n)), w = x => b ? `<b>${esc(x)}</b>` : esc(x), k = T <= max + 1 && O.length + (you ? 1 : 0) >= T ? T - (you ? 1 : 0) : max - (you ? 1 : 0), N = [...(you ? ['You'] : []), ...O.slice(0, Math.max(0, k))], more = T - N.length;
  if (!N.length) return T ? `${w(T.toLocaleString('en-US'))} ${T === 1 ? 'person' + is : 'people' + are}` : ''; if (you && T === 1) return w('You’re on the list');
  return `${and([...N.map(w), ...(more > 0 ? [`${more.toLocaleString('en-US')}\u00a0more`] : [])])}${T === 1 ? is : are}`;
}
// every show at once, for Home and Social's Tonight: your friends first when you're signed in
export const everywhere = () => (me() ? ask('home') : api('/api/list?a=home')).then(r => r.shows || {});
const get = (slug, o = {}) => me() || passOf(slug) ? ask('list', { slug, pass: passOf(slug), ...o }) : api('/api/list?a=who&s=' + encodeURIComponent(slug));

/* ---------- on a show's page, right under its name ---------- */
export async function going(el, W) {
  const s = W.show; if (!el) return; let d = null; try { d = await get(s.slug) } catch { } if (!el.isConnected) return; const over = s.status === 'ended' || s.status === 'scheduled' && !toCome(s), T = d && d.on ? total(d) : 0; W.going = d;
  if (!d || !d.on || (over && !T)) { el.innerHTML = ''; el._k = ''; el.classList.add('no'); return } const k = JSON.stringify([s.status, d.n, d.names, d.list]); if (k === el._k && el.firstChild) return; el._k = k; el.classList.remove('no');
  el.innerHTML = T ? `<button type="button" class="lrow" data-list>${faces(d.list, 6, 46)}<span class="lsay">${say(d, over ? { are: ' were on the list', is: ' was on the list' } : {})}<u>See the list</u></span></button>` : `<div class="lrow nil"><i class="ring" aria-hidden="true"></i><span class="lsay"><b>The list is open</b>${W.ticket ? 'No names yet. Yours can be the first.' : 'Get a ticket and be the first name on it.'}</span></div>`;
  const b = $('[data-list]', el); if (b) b.addEventListener('click', () => openList(W));
}
// somebody sent them this show: their name and face, over the ticket
export async function invited(el, W) {
  const o = store.get('mtl:by:' + W.slug); if (!el || !o || !o.c || o.c === store.get('mtl:my:' + W.slug)) return; let r = null; try { r = await api('/api/list?a=by&c=' + encodeURIComponent(o.c)) } catch (e) { if (e.status === 404) store.del('mtl:by:' + W.slug); return }
  if (r.slug !== W.slug || !el.isConnected) return; const n = first(r.who.n); el.innerHTML = `<div class="byl">${face(r.who, 52, ' key')}<p><b>${esc(n)} wants you there</b><span>Get your ticket here, and you’re ${esc(n)}’s plus one on the list.</span></p></div>`;
}

/* ---------- the list ---------- */
// a ticket without a name anyone could read out (none, or a nickname with numbers) asks for one first
export const nameBox = (my, v = '') => me() || my.n ? '' : `<label class="field"><span>First name</span><input type="text" maxlength="20" autocomplete="given-name" autocapitalize="words" value="${esc(v)}"></label>`;
const sub = x => isMe(x) ? 'You' : x.rel === 'friend' ? ['Friend', x.c].filter(Boolean).join(', ') : x.c || (x.h ? '@' + x.h : '');
const act = x => x.rel === 'none' ? `<button type="button" class="btn sm" data-add="${esc(x.id)}">Add</button>` : x.rel === 'asks' ? `<button type="button" class="btn sm" data-add="${esc(x.id)}">Accept</button>` : x.rel === 'asked' ? '<span class="gl-k">Asked</span>' : '';
const row = x => { const w = `${face(x, 46, x.rel === 'friend' || isMe(x) ? ' fr' : '')}<span><b>${esc(x.n)}${x.pl ? `<em>+${+x.pl}</em>` : ''}</b>${sub(x) ? `<small>${esc(sub(x))}</small>` : ''}</span>`; return `<li>${x.h ? `<a href="/u/${encodeURIComponent(x.h)}" data-seepage="${esc(x.h)}">${w}</a>` : `<div>${w}</div>`}${act(x)}</li>` };
export function openList(W) {
  const s = W.show, slug = s.slug, pass = passOf(slug);
  modal('<h3>The list</h3><p class="steel" data-n>One moment.</p><ul class="gl" data-l></ul><div class="gl-m" data-m></div>', {
    onOpen: async (m, close) => {
      const draw = d => {
        const T = total(d), my = d.me; $('[data-n]', m).textContent = !d.on ? 'The host is keeping this one private.' : d.n && d.names < d.n ? `${d.n.toLocaleString('en-US')} people are going. ${d.names === 1 ? 'One put a name down' : `${d.names} put their names down`} so far.` : T ? `${T === 1 ? 'One name' : `${T} names`} so far. A plus means they brought somebody.` : 'No names yet.';
        $('[data-l]', m).innerHTML = (d.list || []).map(row).join('');
        $('[data-m]', m).innerHTML = my ? `${my.on ? '' : nameBox(my)}<button type="button" class="${my.on ? 'linkish' : 'btn primary block'}" data-put="${my.on ? 0 : 1}">${my.on ? 'Take my name off' : 'Put my name on the list'}</button>${my.on && my.see === 'friends' ? '<p class="fine">Only your friends see you here, because your page is for friends.</p>' : ''}` : !me() && T ? '<p class="fine"><a href="/friends">Log in to Manifest Social</a>, and your friends come first.</p>' : '';
      };
      const load = async () => { try { const d = await get(slug); if (m.isConnected) draw(d); return d } catch (e) { $('[data-n]', m).textContent = e.message } }; await load();
      m.addEventListener('click', async e => {
        const a = e.target.closest('[data-add]'), p = e.target.closest('[data-put]'), h = e.target.closest('[data-seepage]');
        if (a) { busy(a, true); try { const r = await api('/api/me', { a: 'ask', id: a.dataset.add }, { headers: { authorization: 'Bearer ' + me().tok } }); a.outerHTML = `<span class="gl-k">${r.rel === 'friend' ? 'Friends now' : 'Asked'}</span>` } catch (x) { busy(a, false); toast(x.message, true) } }
        else if (p) { const f = $('[data-m] input', m); if (f && !f.value.trim()) return f.focus(); busy(p, true); try { await sign(W, p.dataset.put === '1', f ? f.value.trim() : ''); await load() } catch (x) { busy(p, false); toast(x.message, true) } }
        else if (h && me()) close();   // around.js opens their page beside the show (imported from here it would run twice)
      });
    }
  });
}

/* ---------- your name on it ---------- */
export async function sign(W, on = true, name) { const r = await ask('put', { slug: W.slug, pass: passOf(W.slug), on, ...(name ? { name } : {}) }); store.set('mtl:gl:' + W.slug, on ? 1 : 2); toast(r.on ? r.see === 'friends' ? 'You’re on the list. Your friends see you.' : 'You’re on the list.' : 'Your name is off the list.'); const el = $('#who'); if (el) going(el, W); dispatchEvent(new CustomEvent('mtl:signed')); return r }
// a ticket is here: whoever's link they came with gets the plus, and someone signed in to Social is on the list the way their own page is set
export async function arrived(W, fresh) {
  const slug = W.slug, B = 'mtl:by:' + slug, o = store.get(B), L = []; if (W.ticket && W.ticket.pass) HAND[slug] = W.ticket.pass; const pass = passOf(slug); if (!pass) return;
  if (o && o.c && (fresh || o.got)) { store.set(B, { ...o, got: 1 }); L.push(ask('came', { slug, pass, by: o.c }).then(() => store.del(B)).catch(e => { if (e.status && e.status < 500 && e.status !== 429) store.del(B) })) }   // no signal: again next time
  if (me() && !store.get('mtl:gl:' + slug)) L.push(ask('put', { slug, pass, auto: 1 }).then(r => store.set('mtl:gl:' + slug, r.on ? 1 : 2)).catch(() => { })); await Promise.all(L);
}

/* ---------- bring your people ---------- */
export const link = async slug => { const d = await ask('link', { slug, pass: passOf(slug) }); store.set('mtl:my:' + slug, d.c); return d };
export const words = s => `I’m going to ${billing(s)[0]} on Manifest${s.status === 'live' ? ', live right now' : `, ${shareTime(s.startsAt)}`}. Come with me:`;
export async function send(s, url) { if (!navigator.share) return copy(`${words(s)} ${url}`, 'Copied. Paste it to your people.'); try { await navigator.share({ title: billing(s)[0], text: words(s), url }) } catch (e) { if (!e || e.name !== 'AbortError') copy(`${words(s)} ${url}`, 'Copied. Paste it to your people.') } }
export const plus = n => `<div class="pl3" role="img" aria-label="${n} of ${GOLD} came with you">${Array.from({ length: GOLD }, (_, i) => `<i${n > i ? ' class="on"' : ''}>+${i + 1}</i>`).join('')}</div>`;
// the whole of it: what it does, how many came, and the link. s: the show. Nothing at all (undefined) for one nobody else can open, like a practice session
export async function bring(el, s) {
  let d; try { d = await link(s.slug) } catch (e) { if (e.status === 404) return; el.innerHTML = `<p>${esc(e.message)}</p>`; return null } if (!el.isConnected) return d;
  const W3 = d.who || [], rest = d.pl - W3.length; el.innerHTML = `<p>${d.pl >= GOLD ? `Your ticket is gold. ${d.pl} people came with your link.` : `Every friend who comes with your link is a plus by your name on the list. ${GOLD - d.pl === GOLD ? 'Three' : GOLD - d.pl === 1 ? 'One more' : 'Two more'} and your ticket turns gold.`}</p>${plus(d.pl)}${W3.length ? `<p class="pl-w">${esc(and([...W3.slice(0, 6), ...(rest > 0 ? [`${rest} more`] : [])]))} came with you.</p>` : ''}
    <div class="tkt-2"><button type="button" class="btn" data-send>Send my link</button><button type="button" class="btn" data-copy3>Copy it</button></div><p class="fine">Whoever opens your link sees your first name${me() ? ' and picture' : ''}.</p>`;
  $('[data-send]', el).addEventListener('click', () => send(s, d.url)); $('[data-copy3]', el).addEventListener('click', () => copy(d.url, 'Your link is copied')); return d;
}
export const bringSheet = s => modal(`<h3>Bring your people</h3><p class="steel">${esc(billing(s)[0])}</p><div class="brg" data-b><p>One moment.</p></div>`, { onOpen: m => bring($('[data-b]', m), s) });
