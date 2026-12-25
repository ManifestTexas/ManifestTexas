// Puts a name on the big screen in the picture of the club (.i-scr > b in css/36-info.css): on For artists and on the sample night.
// The name goes on in as many lines as make it largest, sized to the screen itself, so it fits at any width (the home page's own rule).
let cx = null;
const font = () => document.fonts && document.fonts.load ? document.fonts.load("100px 'Manifest Serif'").catch(() => { }) : Promise.resolve();
export async function bigName(el, name) {
  const words = String(name || '').replace(/\s+/g, ' ').trim().split(' ').slice(0, 9); el.dataset.n = words.join(' '); await font(); if (el.dataset.n !== words.join(' ')) return;   // a newer name came in meanwhile
  cx = cx || document.createElement('canvas').getContext('2d'); cx.font = "100px 'Manifest Serif', Didot, Georgia, serif";
  const r = el.parentElement.getBoundingClientRect(), W = r.width || 160, H = r.height || 76, w = t => cx.measureText(t.toUpperCase()).width + t.length * 3; let best = null;
  const go = (left, lines) => { if (!left.length) { const px = Math.min(92 * W / Math.max(...lines.map(w)), .84 * H / (lines.length * 1.02), .5 * H); if (!best || px > best.px) best = { px, lines }; return } if (lines.length < 4) for (let i = 1; i <= left.length; i++) go(left.slice(i), [...lines, left.slice(0, i).join(' ')]) };
  go(words, []); el.replaceChildren(...best.lines.map(l => Object.assign(document.createElement('span'), { textContent: l }))); el.style.fontSize = (best.px / W * 100).toFixed(2) + 'cqw';
}
