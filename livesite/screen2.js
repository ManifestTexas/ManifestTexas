// The venue screen's second half: what's playing, the tip goal and who presents the show, under the map (api/fan.js). Not in the OBS layer.
import { $, api, esc, money } from './common.js';
const slug = decodeURIComponent(location.pathname.split('/')[2] || '');
async function load() {
  const el = $('#sx'); if (!el) return;
  try {
    const d = await api('/api/fan?a=live&slug=' + encodeURIComponent(slug)), P = [], pct = d.goal ? Math.min(100, Math.round(d.tips / d.goal.amount * 100)) : 0;
    if (d.np) P.push(`<div><small>Playing now</small><b>${esc(d.np)}</b></div>`);
    if (d.goal) P.push(`<div class="g"><b>${esc(d.goal.label || 'Tip goal')}</b><i style="--p:${pct}%"></i><small>${money(d.tips)} of ${money(d.goal.amount)}${d.top[0] ? `, led by ${esc(d.top[0].name)}` : ''}</small></div>`);
    if (d.sponsors.length) P.push(`<div class="sp"><small>Presented by</small>${d.sponsors.map(s => s.logo ? `<img src="${esc(s.logo)}" alt="${esc(s.name)}">` : `<b>${esc(s.name)}</b>`).join('')}</div>`);
    const h = P.join(''); if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h }
  } catch { }
}
if (slug) { load(); setInterval(load, 10000) }
