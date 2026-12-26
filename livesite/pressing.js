// After a show: its crowd as a gold record, a tall picture for a story. Made on their phone from the show's own numbers, nothing is uploaded (numbers.js opens it).
import { modal, toast, copy, busy } from './common.js';
import { showTime } from './time.js';
import { disc, fine } from './plot.js';
const W = 1080, H = 1920, soon = (p, ms) => Promise.race([Promise.resolve(p).catch(() => null), new Promise(r => setTimeout(() => r(null), ms))]), pic = s => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = s });
function fit(x, t, max, size, least, font) { let s = size; for (; s > least; s -= 2) { x.font = font(s); if (x.measureText(t).width <= max) break } x.font = font(s); while (t.length > 3 && x.measureText(t).width > max) t = t.slice(0, -2).trim() + '…'; return t }
export async function draw({ curve, title, by, at, peak, watched, min, sample }) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), big = n => `400 ${n}px 'Manifest Display'`, sans = (n, w = 500) => `${w} ${n}px 'Manifest Sans'`; const [logo] = await Promise.all([soon(pic('/assets/manifest-gold.png'), 4000), ...[big(40), sans(30)].map(f => soon(document.fonts.load(f, 'A'), 2500))]);
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H); const g = x.createRadialGradient(W / 2, 800, 80, W / 2, 800, 860); g.addColorStop(0, '#1d150b'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, W, H); if (logo) { const h = 84, w = logo.width * h / logo.height; x.drawImage(logo, (W - w) / 2, 120, w, h) }
  x.save(); x.translate(80, 290); disc(null, curve, { size: 920, line: 9, hole: .31, big: x }); x.restore();
  x.textAlign = 'center'; x.fillStyle = '#f1e1b4'; x.font = big(118); x.fillText(fine(peak), W / 2, 790); x.fillStyle = '#bab2a5'; x.font = sans(33); x.fillText('at the peak', W / 2, 842);
  x.fillStyle = '#f6f1e7'; x.fillText(fit(x, title, W - 150, 76, 44, big), W / 2, 1372); x.fillStyle = '#bab2a5'; x.fillText(fit(x, [by && by !== title ? by : '', showTime(at).day].filter(Boolean).join(', '), W - 150, 40, 28, n => sans(n)), W / 2, 1440);
  const N = [[fine(watched), 'watched live'], [min >= 600 ? fine(min / 60) : fine(min), min >= 600 ? 'hours watched' : 'minutes watched'], [fine(curve.length), 'minutes on']].filter(n => n[0] !== '0'); N.forEach(([a, b], i) => { const q = W / 2 + (i - (N.length - 1) / 2) * 312; x.fillStyle = '#f1e1b4'; x.font = big(66); x.fillText(a, q, 1592); x.fillStyle = '#938b7e'; x.font = sans(28); x.fillText(b, q, 1638); if (i) { x.fillStyle = '#40392e'; x.fillRect(q - 156, 1540, 2, 100) } });
  if (sample) { x.fillStyle = '#ecbb66'; x.font = sans(34, 700); x.fillText('Sample, not a real show', W / 2, 1712) } x.fillStyle = '#e8d09a'; x.font = sans(33, 550); x.fillText('manifesttexaslive.com', W / 2, 1792); return c;
}
export async function post(o) {
  const c = await draw(o), url = `${location.origin}/watch/${encodeURIComponent(o.slug)}`, name = 'manifest-record.jpg', type = 'image/jpeg'; let can = false; try { can = !!navigator.canShare && navigator.canShare({ files: [new File(['x'], name, { type })] }) } catch { }
  // the picture is on screen at once; the file to share or save is ready a moment later
  const made = new Promise(r => setTimeout(() => { let n = 0; const go = b => { if (!n++) r(b && new File([b], name, { type })) }; c.toBlob(go, type, .94); setTimeout(() => go(null), 9000) }, 60));
  modal(`<h3>Your show, on a record</h3><p class="steel">Every minute of the crowd, once round from the top. Made for a story.</p><div class="an-st"></div><div class="yn">${can ? '<button type="button" class="btn primary block" data-sh>Share the picture</button>' : ''}<button type="button" class="btn${can ? '' : ' primary'} block" data-sv>Save the picture</button>${o.sample ? '' : '<button type="button" class="btn block" data-ln>Copy the show’s link</button>'}</div>`, { onOpen: m => {
    c.setAttribute('role', 'img'); c.setAttribute('aria-label', `${o.title}: ${fine(o.peak)} people at the peak`); m.querySelector('.an-st').append(c); const ln = m.querySelector('[data-ln]'); if (ln) ln.addEventListener('click', () => copy(url, 'Link copied'));
    const s = m.querySelector('[data-sh]'), v = m.querySelector('[data-sv]'); let file = null, ready = false; for (const b of [s, v]) busy(b, true); made.then(x => { file = x; ready = true; for (const b of [s, v]) busy(b, false) });
    if (s) s.addEventListener('click', async () => { if (!ready || !file) return toast('This phone wouldn’t share it. Save it instead.', true); try { await navigator.share({ files: [file] }) } catch (e) { if (!e || e.name !== 'AbortError') toast('This phone wouldn’t share it. Save it instead.', true) } });
    v.addEventListener('click', () => { if (!file) return toast('Hold your finger on the picture, then tap Save.'); const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 8000) });
  } });
}
