// Venue screen extras: the tip goal bar, now playing and sponsor logos, in the bottom corner, big enough for a TV.
import { ic } from './icons.js';
const slug = decodeURIComponent(location.pathname.split('/')[2] || '');
const css = document.createElement('style');
css.textContent = `
#sx { position: fixed; left: 2.2vw; bottom: 12vh; z-index: 50; display: grid; gap: 1vw; width: min(34vw, 560px); pointer-events: none; font-family: Archivo, system-ui, sans-serif; }
#sx > div { padding: 1vw 1.4vw; border-radius: 1.2vw; background: rgba(5,6,7,.78); border: 1px solid rgba(255,255,255,.14); color: #fff; backdrop-filter: blur(6px); }
#sx .t { font: 900 clamp(14px, 1.5vw, 28px)/1.1 'Big Shoulders Display', sans-serif; text-transform: uppercase; letter-spacing: .03em; }
#sx .s { opacity: .75; font-size: clamp(11px, 1vw, 18px); margin-top: .3vw; }
#sx .bar { height: clamp(8px, .9vw, 16px); border-radius: 2px; background: rgba(255,255,255,.14); overflow: hidden; margin-top: .6vw; }
#sx .bar i { display: block; height: 100%; background: linear-gradient(90deg, var(--gold), #ffdf8c); transition: width 1s; }
#sx .sp { display: flex; gap: 1.4vw; align-items: center; }
#sx .sp img { height: clamp(22px, 2.6vw, 52px); max-width: 10vw; object-fit: contain; }
`;
document.head.appendChild(css);
const box = document.createElement('div'); box.id = 'sx'; document.body.appendChild(box);
const esc = v => String(v == null ? '' : v).replace(/[&<>']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', [String.fromCharCode(39)]: '&#39;' })[c]);
const money = c => '$' + Math.round((c || 0) / 100).toLocaleString('en-US');
async function load() {
  try {
    const r = await fetch('/api/fan?a=live&slug=' + encodeURIComponent(slug), { cache: 'no-store' });
    if (!r.ok) return;
    const d = await r.json(), parts = [];
    if (d.np) parts.push(`<div><div class='s'>Now playing</div><div class='t'>${esc(d.np)}</div></div>`);
    if (d.goal) { const pct = Math.min(100, Math.round(d.tips / d.goal.amount * 100)); parts.push(`<div><div class='t'>${esc(d.goal.label || 'Tip goal')}</div><div class='bar'><i style='width:${pct}%'></i></div><div class='s'>${money(d.tips)} of ${money(d.goal.amount)}${d.top[0] ? ` · ${ic('crown')}${esc(d.top[0].name)}` : ''}</div></div>`) }
    if (d.sponsors.length) parts.push(`<div><div class='s'>Presented by</div><div class='sp'>${d.sponsors.map(s => s.logo ? `<img src='${esc(s.logo)}' alt='${esc(s.name)}'>` : `<span class='t'>${esc(s.name)}</span>`).join('')}</div></div>`);
    if (!document.getElementById('scr')) { box.remove(); return } // the screen link is wrong, or this is the OBS overlay
    if (!box.isConnected) document.body.appendChild(box);
    box.innerHTML = parts.join('');
  } catch { }
}
if (slug) { load(); setInterval(load, 10000) }
