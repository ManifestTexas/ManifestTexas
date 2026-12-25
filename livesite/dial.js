// The channels' places on the record (record.js), the same on /channels and on a channel's own page: who has which number, and the words for who they are.
import { esc, store, soon } from './common.js';
import { day } from './time.js';
import { isFollowing } from './follow.js';

export const KEY = 'mtl:chans';   // last time's channels, so the record is there before the answer is
export const KIND = { Collective: 'Crews and labels', Venue: 'Venues', Promoter: 'Promoters', Rapper: 'Rappers', Singer: 'Singers', 'DJ / producer': 'DJs and producers', Band: 'Bands', Comedian: 'Comedians', 'Podcast or talk show': 'Podcasts and talk', 'Content creator': 'Creators' };
export const word = c => KIND[c.kind] ? c.kind : '', url = c => '/artist/' + encodeURIComponent(c.handle), initial = n => ([...String(n || '?').trim()][0] || '?').toUpperCase();
export const who = c => word(c) && c.city ? `${word(c)} in ${c.city}` : word(c) || c.city || '';
export const next = c => { if (c.live || !c.next) return ''; const s = soon(c.next.startsAt); return 'Live ' + (/^In \d+ days/.test(s) ? day(c.next.startsAt) : s.toLowerCase()) };
export const watching = c => `Live now${c.live && c.live.watching > 1 ? `, ${c.live.watching} watching` : ''}`;
// A channel's number is its own for good, in the order they opened. The server keeps them (no); one it hasn't sent is counted here the same way
export function number(L) {
  const by = L.slice().sort((a, b) => (Date.parse(a.since) || 0) - (Date.parse(b.since) || 0) || a.handle.localeCompare(b.handle)); let top = Math.max(0, ...L.map(c => +c.no || 0));
  for (const c of by) if (!(+c.no > 0)) c.no = ++top; return L;
}
// one place each, in the order of their numbers. open: the place after the last one, waiting for the next channel
export function places(L, open) {
  const P = L.slice().sort((a, b) => a.no - b.no).map(c => ({ id: c.handle, no: c.no, img: c.avatar || '', mark: c.avatar ? 0 : 1, initial: initial(c.name), live: !!c.live, mine: isFollowing(c.handle), c }));
  if (open) P.push({ id: '+', no: (P.length ? P[P.length - 1].no : 0) + 1, mark: 2, img: '' }); return P;
}
export const same = P => JSON.stringify(P.map(p => [p.id, p.no, p.img, p.live, p.mine]));
export const keep = L => store.set(KEY, L.slice(0, 60).map(({ live, wk, streams, ...c }) => c));
export const kept = () => { const L = store.get(KEY); return Array.isArray(L) ? L : [] };
// the name, what they do, and what's next, as they stand under the dial (h: h1 on their own page, h2 on /channels)
export const words = (n, L, h, no) => `<${h}${n.length > 17 ? ` class="${n.length > 30 ? 'xl' : 'l'}"` : ''}>${no ? `<span class="sr">Channel ${no}: </span>` : ''}${esc(n)}</${h}>${L.map(t => `<p>${esc(t)}</p>`).join('')}`;
