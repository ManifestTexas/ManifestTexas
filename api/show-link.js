// Share links for live shows: manifesttexas.com/w/<show>.
// Facebook, Instagram DMs, iMessage, X, WhatsApp and Discord get a page whose preview card shows the artist, the date and the flyer.
// Everyone else goes straight to the show on manifesttexaslive.com.
const LIVE = 'https://manifesttexaslive.com';
const SITE_IMG = 'https://manifesttexas.com/assets/img/share-manifest-texas-live.jpg';
const BOTS = /facebookexternalhit|facebot|meta-externalagent|facebookcatalog|twitterbot|slackbot|discordbot|whatsapp|telegrambot|linkedinbot|pinterest|redditbot|applebot|googlebot|bingbot|skypeuripreview|snapchat|embedly|iframely|vkshare|bot\b|crawler|spider|preview/i;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tz = 'America/Chicago';

function when(iso) {
  const d = new Date(iso); if (isNaN(d)) return '';
  const day = d.toLocaleDateString('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric' });
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).formatToParts(d).map(x => [x.type, x.value]));
  return `${day} · ${p.hour}${p.minute === '00' ? '' : ':' + p.minute} ${p.dayPeriod} CT`;
}

export async function GET(req) {
  const u = new URL(req.url);
  const slug = (u.searchParams.get('slug') || '').replace(/[^\w.-]/g, '').slice(0, 120);
  const via = (u.searchParams.get('via') || '').replace(/[^\w-]/g, '').slice(0, 20);
  const dest = slug ? `${LIVE}/watch/${encodeURIComponent(slug)}${via ? '?via=' + via : ''}` : LIVE;
  if (!BOTS.test(req.headers.get('user-agent') || '')) return new Response(null, { status: 302, headers: { location: dest, 'cache-control': 'no-store' } });

  let title = 'Watch live · Manifest Texas Live', desc = 'Grab a virtual ticket and watch the show live from anywhere.', img = SITE_IMG, alt = 'Manifest Texas Live logo', poster = false;
  try {
    const r = await fetch(`${LIVE}/api/public?a=show&slug=${encodeURIComponent(slug)}`, { signal: AbortSignal.timeout(4000) });
    const show = r.ok ? (await r.json()).show : null;
    if (show) {
      const name = show.artist || show.title || 'Live show';
      const live = show.status === 'live', ended = show.status === 'ended';
      title = live ? `🔴 ${name} is live now · Manifest Texas Live` : ended ? `${name} · Watch the replay on Manifest Texas Live` : `${name} · Live on Manifest Texas Live`;
      const where = [show.title && show.title !== show.artist ? show.title : '', show.venue && show.venue !== 'VR' ? show.venue : '', show.city].filter(Boolean).join(' · ');
      desc = [live ? 'Streaming right now.' : ended ? (show.replay ? 'The replay is up.' : '') : when(show.startsAt), where,
        show.free ? 'Free virtual ticket: watch from anywhere and join the virtual crowd.' : 'Grab a virtual ticket and watch from anywhere.'].filter(Boolean).join(' · ');
      if (show.poster) { img = new URL(show.poster, LIVE).toString(); alt = `${name} flyer`; poster = true }
    }
  } catch (e) { console.error('show link preview failed', slug, e) }

  const self = `https://manifesttexas.com/w/${encodeURIComponent(slug)}`;
  const html = `<!doctype html><html lang='en'><head><meta charset='utf-8'>
<title>${esc(title)}</title>
<meta name='description' content='${esc(desc)}'>
<meta property='og:type' content='website'><meta property='og:site_name' content='Manifest Texas Live'>
<meta property='og:url' content='${esc(self)}'>
<meta property='og:title' content='${esc(title)}'><meta property='og:description' content='${esc(desc)}'>
<meta property='og:image' content='${esc(img)}'><meta property='og:image:secure_url' content='${esc(img)}'><meta property='og:image:alt' content='${esc(alt)}'>
${poster ? '' : "<meta property='og:image:type' content='image/jpeg'><meta property='og:image:width' content='1200'><meta property='og:image:height' content='630'>"}
<meta name='twitter:card' content='summary_large_image'><meta name='twitter:title' content='${esc(title)}'><meta name='twitter:description' content='${esc(desc)}'><meta name='twitter:image' content='${esc(img)}'>
<meta http-equiv='refresh' content='0;url=${esc(dest)}'>
</head><body><a href='${esc(dest)}'>${esc(title)}</a></body></html>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } });
}
