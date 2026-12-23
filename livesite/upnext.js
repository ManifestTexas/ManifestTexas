// What to watch after this: the live and coming-up shows under a show's page, the way every video leads to the next one. Also keeps the
// show that's open (showNow, for live2.js) and tells search engines what it is.
import { api, esc, when, billing, priceOf, allIn } from './common.js';
import { ic } from './icons.js';

let cur = null; export const showNow = () => cur;
export function mark(s) {
  cur = s; let el = document.getElementById('ldj'); if (!el) { el = document.createElement('script'); el.type = 'application/ld+json'; el.id = 'ldj'; document.head.appendChild(el) }
  const url = location.origin + '/watch/' + encodeURIComponent(s.slug), abs = u => u ? new URL(u, location.origin).href : undefined;
  el.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Event', name: [s.artist, s.title].filter((x, i, a) => x && a.indexOf(x) === i).join(': '), startDate: s.startsAt || undefined, eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode',
    location: { '@type': 'VirtualLocation', url }, image: abs(s.poster), description: s.about || undefined, performer: s.artist ? { '@type': 'PerformingGroup', name: s.artist } : undefined, organizer: { '@type': 'Organization', name: 'Manifest Texas', url: 'https://manifesttexas.com' },
    offers: { '@type': 'Offer', url, price: s.free ? '0' : (allIn(Math.max((s.ga && s.ga.price) || 0, s.ga && s.ga.nyp ? 100 : 0), s.ff) / 100).toFixed(2), priceCurrency: 'USD', availability: 'https://schema.org/InStock' } });
}

// live first, then this channel's own next show, then whatever is soonest
export async function upNext(el, s) {
  if (!el) return; let L = []; try { L = (await api('/api/public?a=shows')).shows || [] } catch { return }
  const own = x => !!(x.dj && s.dj && x.dj.handle === s.dj.handle), t = x => Date.parse(x.startsAt) || 0;
  L = L.filter(x => x.slug !== s.slug && (x.status === 'live' || (x.status === 'scheduled' && t(x) > Date.now() - 36e5))).sort((a, b) => (b.status === 'live') - (a.status === 'live') || own(b) - own(a) || t(a) - t(b)).slice(0, 4);
  if (!L.length || !el.isConnected) return;
  el.innerHTML = `<section class="upnx"><h3>Up next</h3>${L.map(x => { const [n, sub] = billing(x); return `<a href="/watch/${encodeURIComponent(x.slug)}"><span class="pic"${x.poster ? ` style="background-image:url('${esc(x.poster)}')"` : ''}>${x.poster ? '' : ic('ticket')}</span><span class="tx"><b>${esc(n)}</b><small>${x.status === 'live' ? '<i class="dot"></i>Live now' : esc(when(x.startsAt))} · ${esc(priceOf(x))}</small>${sub ? `<small>${esc(sub)}</small>` : ''}</span></a>` }).join('')}<a class="all" href="/channels">See every channel</a></section>`;
}
