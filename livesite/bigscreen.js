// The venue's big screen, in a picture of a room (.dr-scr inside .dr-room): a name goes on it in as many lines as makes it largest, sized to the
// screen itself (and never wider than the phone, when the room's picture is), so it fits and stays put at any width. Used by the home page and the competition pages.
import { esc } from './common.js';
const cv = document.createElement('canvas').getContext('2d'), title = () => document.querySelector('#dTitle');
export function light(name, h = title()) {
  const r = h.parentElement.getBoundingClientRect(), W = r.width || 300, H = r.height || 150, see = Math.min(W, document.documentElement.clientWidth - 24), words = String(name).trim().split(/\s+/); let best = null;
  cv.font = "100px 'Manifest Display', sans-serif"; const w = L => cv.measureText(L).width + L.length * 3;
  const go = (left, lines) => { if (!left.length) { const px = Math.min(94 * see / Math.max(...lines.map(w)), .86 * H / (lines.length * 1.02), .5 * H); if (!best || px > best.px) best = { px, lines }; return } if (lines.length < 4) for (let i = 1; i <= left.length; i++) go(left.slice(i), [...lines, left.slice(0, i).join(' ')]) };
  go(words.slice(0, 9), []); h.innerHTML = best.lines.map(l => `<span>${esc(l)}</span>`).join(' '); h.style.fontSize = (best.px / W * 100).toFixed(2) + 'cqw'; h.classList.remove('off'); room(h);
}
// bigger letters (a phone's text size) make the words under the picture taller: the page's first screen grows, so they never climb onto the name
function room(h) {
  const dr = h.closest('.dr'), w = dr && dr.querySelector('.dr-now p'); if (!w) return; dr.style.height = dr.style.maxHeight = ''; if (!matchMedia('(max-aspect-ratio: 1/1)').matches) return;
  const o = h.getBoundingClientRect().bottom - w.getBoundingClientRect().top; if (o > 0) { dr.style.maxHeight = 'none'; dr.style.height = Math.ceil(dr.offsetHeight + o * 2.6) + 'px' }
}
// the name that belongs there: measured once the serif is here, and again whenever the window changes
export function put(name, h = title()) {
  if (h.dataset.n === name) return; h.dataset.n = name; const go = () => { if (h.dataset.n === name) light(name, h) };
  (document.fonts && document.fonts.load ? document.fonts.load("100px 'Manifest Display'") : Promise.resolve()).then(go, go);
}
addEventListener('resize', () => { for (const h of document.querySelectorAll('.dr-scr [data-n]')) light(h.dataset.n, h) });
