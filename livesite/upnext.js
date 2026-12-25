// What else is on: the live and coming-up shows on a show's page, the way every video leads to the next one. Also keeps the show that's open (showNow, for
// live2.js) and tells search engines what it is.
import { api, esc, billing, priceOf, allIn } from './common.js';
import { day, clock } from './time.js';

let cur = null; export const showNow = () => cur;
// what the show page's extras need to know (api/fan.js: text alerts, Manifest Pass, clips…), asked for once and shared
const asked = {}; export const fanInfo = slug => asked[slug] || (asked[slug] = api('/api/fan?a=live&slug=' + encodeURIComponent(slug)).catch(() => { delete asked[slug]; return null }));
export function mark(s) {
  cur = s; let el = document.getElementById('ldj'); if (!el) { el = document.createElement('script'); el.type = 'application/ld+json'; el.id = 'ldj'; document.head.appendChild(el) }
  const url = location.origin + '/watch/' + encodeURIComponent(s.slug), abs = u => u ? new URL(u, location.origin).href : undefined;
  el.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Event', name: [s.artist, s.title].filter((x, i, a) => x && a.indexOf(x) === i).join(': '), startDate: s.startsAt || undefined, eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode',
    location: { '@type': 'VirtualLocation', url }, image: abs(s.poster), description: s.about || undefined, performer: s.artist ? { '@type': 'PerformingGroup', name: s.artist } : undefined, organizer: { '@type': 'Organization', name: 'Manifest', url: 'https://manifesttexas.com' },
    offers: { '@type': 'Offer', url, price: s.free ? '0' : (allIn(Math.max((s.ga && s.ga.price) || 0, s.ga && s.ga.nyp ? 100 : 0), s.ff) / 100).toFixed(2), priceCurrency: 'USD', availability: 'https://schema.org/InStock' } });
}

// live first, then this channel's own next show, then whatever is soonest. The same cards as the home page, so a flyer you tap travels to its own page
export async function upNext(el, s, title = 'What else is on') {
  if (!el) return; let L = []; try { L = (await api('/api/public?a=shows')).shows || [] } catch { return }
  const own = x => !!(x.dj && s.dj && x.dj.handle === s.dj.handle), t = x => Date.parse(x.startsAt) || 0, at = x => x.status === 'live' ? 'On right now' : `${day(x.startsAt)}, ${clock(x.startsAt)}`;
  L = L.filter(x => x.slug !== s.slug && (x.status === 'live' || (x.status === 'scheduled' && t(x) > Date.now() - 36e5))).sort((a, b) => (b.status === 'live') - (a.status === 'live') || own(b) - own(a) || t(a) - t(b)).slice(0, 6);
  if (!L.length || !el.isConnected) return false;
  el.innerHTML = `<div class="sech"><h2>${esc(title)}</h2><a href="/#shows">All shows</a></div><div class="slide">${L.map(x => { const [n] = billing(x); return `<a class="showcard" href="/watch/${encodeURIComponent(x.slug)}" data-art><div class="art"${x.poster ? ` style="background-image:url('${esc(x.poster)}')"` : ''}>${x.poster ? '' : `<div class="ph">${esc(n)}</div>`}</div><div class="meta"><h3>${esc(n)}</h3><p>${esc(at(x))}</p><p>${esc(priceOf(x))}</p></div></a>` }).join('')}</div>`;
  return true;
}
