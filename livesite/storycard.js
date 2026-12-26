// "I'm going": a tall picture for someone's story, made on their phone from the show's own flyer, with their name on the ticket under it. Nothing is uploaded.
// The site's own pieces: the gold ring and the key band (css), the logo, Manifest Display. drawStory gives back the canvas; storySheet shows it with the ways to share it
import { $, billing, esc, modal, busy, store, toast, copy } from './common.js';
import { showTime, shareTime, HOME } from './time.js';
import { mood } from './mood.js';
import { ic } from './icons.js';
import { me, link, send, words } from './list.js';

const W = 1080, H = 1920, G = ['#f8ebc6', '#dfc286', '#eed9a6', '#b18b4c'], pic = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src });
// nothing may hold the picture up: a part that isn't here in time is left out. On a weak signal a phone can leave a picture hanging without ever saying so
const soon = (p, ms, or = null) => Promise.race([Promise.resolve(p).catch(() => or), new Promise(r => setTimeout(() => r(or), ms))]);
// the flyer matters most: if it hangs, it's asked for a second way
const FLY = {};
const flyer = src => FLY[src] || (FLY[src] = soon(Promise.any([pic(src), new Promise(r => setTimeout(r, 2500)).then(() => fetch(src, { cache: 'reload' })).then(r => r.ok ? r.blob() : Promise.reject()).then(b => pic(URL.createObjectURL(b)))]), 9000).then(i => { if (!i) delete FLY[src]; return i }));
const fonts = () => Promise.all(["400 40px 'Manifest Display'", '500 30px \'Manifest Sans\''].map(f => soon(document.fonts.load(f, 'A\u00e99'), 2500)));
const logoPic = () => pic('/assets/manifest-gold.png');
// on the ticket screen: get the parts ready, so the picture is there when they ask for it
export const warm = s => { if (s.poster) flyer(s.poster); fonts(); logoPic().catch(() => { }) };
// a drawing from the stylesheet, at the size it's needed (an SVG without a size of its own doesn't draw on every phone)
const cssPic = async (k, w, h) => {
  const m = /url\("data:image\/svg\+xml[^,]*,(.*)"\)/.exec(getComputedStyle(document.documentElement).getPropertyValue(k)); if (!m) return null;
  const svg = decodeURIComponent(m[1]).replace(/^<svg ([^>]*)>/, (_, a) => { const n = q => (new RegExp(` ${q}='([\\d.]+)'`).exec(' ' + a) || [])[1]; return `<svg ${a.replace(/(^| )(width|height)='[^']*'/g, '')}${/viewBox/.test(a) ? '' : ` viewBox='0 0 ${n('width')} ${n('height')}'`} width='${w}' height='${h}'>` });
  try { return await pic('data:image/svg+xml,' + encodeURIComponent(svg)) } catch { return null }
};
const gold = (x, x0, y0, x1, y1) => { const g = x.createLinearGradient(x0, y0, x1, y1); G.forEach((c, i) => g.addColorStop([0, .43, .5, 1][i], c)); return g };
const sheetOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')] };
// one of the site's drawings (a mask) in gold
function inGold(im, w, h, tile) { const [c, x] = sheetOf(w, h); if (tile) for (let i = 0; i < w; i += tile) x.drawImage(im, i, 0, tile, h); else x.drawImage(im, 0, 0, w, h); x.globalCompositeOperation = 'source-in'; x.fillStyle = gold(x, 0, 0, w * .3, h); x.fillRect(0, 0, w, h); return c }
// words that fit: smaller until they do, then cut
function fit(x, t, max, size, least, font) { let s = size; for (; s > least; s -= 2) { x.font = font(s); if (x.measureText(t).width <= max) break } x.font = font(s); if (x.measureText(t).width > max) { while (t.length > 3 && x.measureText(t + '…').width > max) t = t.slice(0, -1); t = t.trim() + '…' } return [t, s] }

export async function drawStory(s, name, face) {
  const [c, x] = sheetOf(W, H), serif = n => `400 ${n}px 'Manifest Display'`, sans = (n, w = 500) => `${w} ${n}px 'Manifest Sans'`, t = showTime(s.startsAt, { tz: HOME, lang: 'en-US' }), [who] = billing(s);   // whoever sees it can be on any clock: the show's own day, with its zone said
  const [fly, ring, key, logo, me2, tone] = await Promise.all([s.poster ? flyer(s.poster) : null, soon(cssPic('--ring', 620, 620), 2500), soon(cssPic('--key', 36, 30), 2500), soon(logoPic(), 4000), face ? soon(pic(face), 4000) : null, soon(mood(s.poster), 4000), fonts()]);
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.imageSmoothingQuality = 'high';
  if (fly) { const [b, y] = sheetOf(18, 32), k = Math.max(18 / fly.width, 32 / fly.height); y.drawImage(fly, (18 - fly.width * k) / 2, (32 - fly.height * k) / 2, fly.width * k, fly.height * k); x.globalAlpha = .62; x.drawImage(b, -60, -60, W + 120, H + 120); x.globalAlpha = 1 }   // the flyer, far out of focus: drawn tiny, then large
  const v = x.createLinearGradient(0, 0, 0, H); v.addColorStop(0, 'rgba(0,0,0,.72)'); v.addColorStop(.3, 'rgba(0,0,0,.34)'); v.addColorStop(.68, 'rgba(0,0,0,.62)'); v.addColorStop(1, 'rgba(0,0,0,.9)'); x.fillStyle = v; x.fillRect(0, 0, W, H);
  if (logo) { const h = 78, w = logo.width * h / logo.height; x.drawImage(logo, (W - w) / 2, 92, w, h) }
  // the flyer, whole, in a thin gold frame
  const top = 216, room = 1078, wide = 880; let fw = 620, fh = 620; if (fly) { const k = Math.min(wide / fly.width, room / fly.height); fw = fly.width * k; fh = fly.height * k } const fx = (W - fw) / 2, fy = top + (room - fh) / 2;
  if (fly) { x.save(); x.shadowColor = 'rgba(0,0,0,.75)'; x.shadowBlur = 70; x.shadowOffsetY = 26; x.fillStyle = '#000'; x.fillRect(fx, fy, fw, fh); x.restore(); x.drawImage(fly, fx, fy, fw, fh); x.strokeStyle = gold(x, fx, fy, fx + fw, fy + fh); x.lineWidth = 3; x.strokeRect(fx - 13, fy - 13, fw + 26, fh + 26) }
  else { if (ring) x.drawImage(inGold(ring, 620, 620), fx, fy); x.textAlign = 'center'; x.fillStyle = '#f1e1b4'; let L = [], z = 92; do { z -= 6; x.font = serif(z); L = ['']; for (const w of who.split(' ')) { const t2 = (L[L.length - 1] + ' ' + w).trim(); if (x.measureText(t2).width <= 400 || !L[L.length - 1]) L[L.length - 1] = t2; else L.push(w) } } while (z > 34 && (L.length * z * 1.14 > 330 || L.some(l => x.measureText(l).width > 410))); L.forEach((l, i) => x.fillText(l, W / 2, fy + 310 + z * .36 + (i - (L.length - 1) / 2) * z * 1.14)) }
  // the ticket: notched where it tears, the date (or your face) in the ring, your name on it
  const tx = 70, ty = 1376, tw = W - 140, th = 326, cut = 322, r = 22, path = () => { x.beginPath(); x.moveTo(tx, ty); x.lineTo(tx + cut - r, ty); x.arc(tx + cut, ty, r, Math.PI, 0, true); x.lineTo(tx + tw, ty); x.lineTo(tx + tw, ty + th); x.lineTo(tx + cut + r, ty + th); x.arc(tx + cut, ty + th, r, 0, Math.PI, true); x.lineTo(tx, ty + th); x.closePath() };
  x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 50; x.shadowOffsetY = 18; path(); const bg = x.createLinearGradient(tx, ty, tx + tw, ty + th); bg.addColorStop(0, (tone && tone.dark) || '#1c150b'); bg.addColorStop(.6, '#0a0805'); x.fillStyle = bg; x.fill(); x.restore(); path(); x.strokeStyle = gold(x, tx, ty, tx + tw, ty + th); x.lineWidth = 3; x.stroke();
  x.setLineDash([9, 11]); x.strokeStyle = 'rgba(217,185,120,.5)'; x.lineWidth = 2; x.beginPath(); x.moveTo(tx + cut, ty + r + 12); x.lineTo(tx + cut, ty + th - r - 12); x.stroke(); x.setLineDash([]);
  const cx = tx + cut / 2, cy = ty + th / 2, d = 246; if (me2) { x.save(); x.beginPath(); x.arc(cx, cy, d * .36, 0, 7); x.clip(); const q = d * .72, k = Math.max(q / me2.width, q / me2.height); x.drawImage(me2, cx - me2.width * k / 2, cy - me2.height * k / 2, me2.width * k, me2.height * k); x.restore() }
  if (ring) x.drawImage(inGold(ring, d, d), cx - d / 2, cy - d / 2); x.textAlign = 'center'; x.fillStyle = '#f1e1b4';
  if (!me2) { const tl = t.tile || { big: '', top: '' }; x.font = serif(84); x.fillText(tl.big, cx, cy + 20); x.font = sans(31, 550); x.fillText(tl.top.split(/,?\s+/).pop(), cx, cy + 60) }
  x.textAlign = 'left'; const lx = tx + cut + 46, lw = tw - cut - 84, say = name ? `${name} is going` : 'I’m going'; let [a, z] = fit(x, say, lw, 82, 46, serif); { const g = x.createLinearGradient(0, ty + 50, 0, ty + 140); G.slice(0, 3).forEach((c, i) => g.addColorStop([0, .6, 1][i], c)); x.fillStyle = g } x.fillText(a, lx, ty + 122); [a, z] = fit(x, who, lw, 44, 30, n => sans(n, 600)); x.fillStyle = '#f6f1e6'; x.fillText(a, lx, ty + 194); [a] = fit(x, s.status === 'live' ? 'Live right now' : shareTime(s.startsAt).split(' (')[0], lw, 36, 26, sans); x.fillStyle = '#c9c1b2'; x.fillText(a, lx, ty + 250);
  if (key) for (const y of [24, H - 60]) { const h = 30, w = 1008; x.globalAlpha = .85; x.drawImage(inGold(key, w, h, 36), (W - w) / 2, y); x.globalAlpha = 1 }
  x.textAlign = 'center'; x.font = sans(33, 550); x.fillStyle = '#e8d09a'; x.fillText('manifesttexaslive.com', W / 2, 1792); return c;
}

export function storySheet(V) {
  const s = V.show, p = (me() || {}).me, name = p ? p.n.split(' ')[0] : V.fan(); let file = null, url = `${location.origin}/watch/${encodeURIComponent(s.slug)}`;
  modal(`<h3>Tell your people</h3><p class="steel">A picture for your story, with your name on it. Friends who use your link are a plus by your name.</p><div class="stc" data-c><canvas width="1080" height="1920" aria-label="The picture is being made"></canvas></div><div class="yn"><button type="button" class="btn primary block" data-sh disabled>One sec…</button><div class="tkt-2"><button type="button" class="btn" data-sv disabled>Save the picture</button><button type="button" class="btn" data-ln>Copy my link</button></div></div>`, {
    onOpen: async m => {
      const b = $('[data-sh]', m), sv = $('[data-sv]', m), box = $('[data-c]', m); let src = '';
      $('[data-ln]', m).addEventListener('click', () => copy(url, 'Your link is copied')); link(s.slug).then(d => { url = d.url }).catch(() => { });
      const save = () => { if (!src) return; const a = document.createElement('a'); a.href = src; a.download = `${billing(s)[0].replace(/[^\p{L}\p{N} ]+/gu, '').trim() || 'Manifest'}.jpg`; a.click() };
      sv.addEventListener('click', save); b.addEventListener('click', async () => {
        if (!file) return send(s, url); if (!(navigator.canShare && navigator.canShare({ files: [file] }))) { save(); return copy(url, 'Saved. Your link is copied too, for the link sticker.') }
        try { await navigator.share({ files: [file], text: `${words(s)} ${url}` }) } catch (e) { if (e && e.name !== 'AbortError') { save(); toast('Saved to your phone. Add it to your story.') } }
      });
      try {
        const c = await drawStory(s, name, p && p.pic ? `/api/me?a=pic&u=${encodeURIComponent(p.id)}&v=${+p.pic}` : ''), blob = await soon(new Promise(r => c.toBlob(r, 'image/jpeg', .92)), 4000) || await (await fetch(c.toDataURL('image/jpeg', .92))).blob(); if (!m.isConnected || !blob) throw 0;
        file = new File([blob], 'going.jpg', { type: 'image/jpeg' }); src = URL.createObjectURL(blob); box.innerHTML = `<img src="${src}" width="1080" height="1920" alt="${esc(`${name || 'I’m'} going to ${billing(s)[0]}: the flyer, with a ticket under it`)}">`; sv.disabled = false; b.innerHTML = `${ic('share')}Share it`;
      } catch { box.remove(); sv.hidden = true; b.innerHTML = `${ic('share')}Send my link`; const h = m.querySelector('h3 + p'); if (h) h.textContent = 'The picture didn’t load on this signal. Your link works now, and you can try the picture again later.' } b.disabled = false;
    }
  });
}
