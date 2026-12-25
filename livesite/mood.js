// The color a show's page takes from its flyer: the strongest one in the picture, made dark enough to read on. A flyer that's all black, white or gold gives a
// warm gold. The picture is looked at very small, on the phone, once
const KEPT = {};
export function mood(src) {
  if (!src) return Promise.resolve(null);
  return KEPT[src] || (KEPT[src] = new Promise(res => {
    const im = new Image(); im.decoding = 'async'; im.onerror = () => res(null); im.onload = () => {
      try {
        const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = 28; c.height = 36; x.drawImage(im, 0, 0, 28, 36); const D = x.getImageData(0, 0, 28, 36).data, B = Array.from({ length: 24 }, () => [0, 0, 0, 0]);
        for (let i = 0; i < D.length; i += 4) { const r = D[i] / 255, g = D[i + 1] / 255, b = D[i + 2] / 255, hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo; if (d < .12 || hi < .16) continue; let h = hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4; const w = d * d * hi, k = B[Math.floor(h * 4) % 24]; k[0] += r * w; k[1] += g * w; k[2] += b * w; k[3] += w }
        const k = B.reduce((a, b) => b[3] > a[3] ? b : a); if (k[3] < 1.2) return res(null); const v = k.slice(0, 3).map(n => n / k[3]), top = Math.max(...v), tone = m => `rgb(${v.map(n => Math.round(255 * m * n / top)).join(' ')})`; res({ dark: tone(.19), mid: tone(.5), full: tone(.92) });
      } catch { res(null) }
    }; im.src = src;
  }));
}
