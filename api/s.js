// Share links for one show: manifesttexas.com/s/<show id>. Texts, Instagram DMs and other link previews read this page's
// tags (the show's flyer, name, date and venue); people are sent straight on to the show's page on the site (/#show-<id>).
// The show list is the same public snapshot the site reads, so a new show gets its preview the moment it's on the site.
const SITE = 'https://manifesttexas.com';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const day = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const time = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}` };

function page(e, v, id) {
  const to = `/#show-${encodeURIComponent(id)}`;
  if (!e) return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=/#shows"><title>Manifest Texas</title><script>location.replace('/#shows')</script></head><body><a href="/#shows">Manifest Texas shows</a></body></html>`;
  const where = [v.name, v.city && !(v.name || '').includes(v.city) ? v.city : ''].filter(Boolean).join(', ');
  const title = `${e.artist}${e.title ? ' · ' + e.title : ''} · ${day(e.date)}${where ? ' · ' + where : ''}`;
  const at = v.id === 'secret' ? 'a secret location' : where;
  const desc = `${e.sub ? e.sub + ' ' : ''}${e.artist}${e.title ? ': ' + e.title : ''}${at ? ' at ' + at : ''}.` + (e.doors ? ` Doors ${time(e.doors)}.` : '') + (e.extUrl && e.ext ? ` Tickets on ${e.ext}.` : e.rsvp ? ' RSVP free.' : '');
  const img = e.flyer ? SITE + String(e.flyer).replace(/\.webp$/, '.jpg') : `${SITE}/assets/img/favicon-512.png`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · Manifest Texas</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}/s/${esc(encodeURIComponent(id))}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Manifest Texas">
<meta property="og:url" content="${SITE}/s/${esc(encodeURIComponent(id))}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(img)}"><meta property="og:image:alt" content="${esc(e.artist)} flyer">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:image" content="${esc(img)}">
<meta name="theme-color" content="#050607">
<meta http-equiv="refresh" content="0;url=${esc(to)}">
<script>location.replace(${JSON.stringify(to)})</script>
<style>body{margin:0;background:#050607;color:#eef1f4;font:16px/1.5 system-ui,sans-serif;display:grid;place-items:center;min-height:100vh}a{color:#f0c766}</style>
</head><body><a href="${esc(to)}">${esc(e.artist)} · ${esc(day(e.date))}</a></body></html>`;
}

export async function GET(req) {
  const u = new URL(req.url), id = (u.searchParams.get('id') || '').slice(0, 80);
  let snap = { events: [], venues: [] };
  try { const r = await fetch(new URL('/public-snapshot.json', u.origin)); if (r.ok) snap = await r.json() } catch { }
  const e = (snap.events || []).find(x => x.id === id && ['announced', 'on-sale', 'sold-out', 'past'].includes(x.status));
  const v = e ? (snap.venues || []).find(x => x.id === e.venue) || {} : {};
  return new Response(page(e, v, id), { status: e ? 200 : 404, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400' } });
}
