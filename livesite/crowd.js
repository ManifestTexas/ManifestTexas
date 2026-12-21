// The virtual crowd, drawn as lights: rows of phone lights in front of the stage, seen from the back of the room. Every so often a
// wave rolls through it, and wherever you touch, a wave starts from your finger. When a show is live, one light burns brighter for
// each person watching. Kept cheap: one small glow stamped a few hundred times, about 30 pictures a second, only while it's on
// screen. A still picture for people who ask for less movement and on a weak signal.
export function crowd(cv, { touch = cv, rows = 18 } = {}) {
  const g = cv.getContext('2d'); if (!g) return { set() { } };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, still = () => calm || document.documentElement.classList.contains('lite');
  const glow = (a, b) => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), r = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    r.addColorStop(0, a); r.addColorStop(0.22, a); r.addColorStop(0.42, b); r.addColorStop(1, 'rgba(217,185,120,0)'); x.fillStyle = r; x.fillRect(0, 0, 32, 32); return c };
  const gold = glow('rgba(255,244,214,1)', 'rgba(217,185,120,.34)'), bright = glow('rgba(255,255,255,1)', 'rgba(244,222,166,.6)');
  let W = 0, H = 0, L = [], waves = [], on = false, raf = 0, last = 0, next = 0, here = 0, seen = false;
  // the same crowd every visit: a small seeded shuffle instead of Math.random
  function build() {
    const r = cv.getBoundingClientRect(); if (!r.width || !r.height || (Math.abs(r.width - W) < 1 && Math.abs(r.height - H) < 1)) return;
    W = r.width; H = r.height; const dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    L = [];
    for (let i = 0; i < rows; i++) {
      const t = i / (rows - 1), y = 5 + (H - 11) * t ** 1.6, gap = 6.5 + 21 * t ** 1.3, n = Math.ceil(W / gap) + 1, x0 = (W - (n - 1) * gap) / 2 + (i % 2 ? gap / 2 : 0);
      for (let k = 0; k < n; k++) L.push({ x: x0 + (k + (rnd() - 0.5) * 0.62) * gap, y: y + (rnd() - 0.5) * gap * 0.3, u: (k - (n - 1) / 2), v: i * 1.15, r: 1.7 + 6 * t ** 1.25, a: (0.13 + 0.5 * rnd() ** 2.4) * (0.6 + 0.4 * t), p: rnd() * 6.28, w: 0.5 + rnd() * 1.3, z: gap });
    }
    // the people watching light up from the front row back
    L.forEach((l, i) => { l.o = i });
  }
  function draw(now) {
    g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
    waves = waves.filter(w => now - w.at < 2600);
    for (const l of L) {
      let a = l.a * (0.72 + 0.28 * Math.sin(now / 1000 * l.w + l.p)), up = 0;
      for (const w of waves) { const age = (now - w.at) / 1000, d = Math.hypot(l.u - w.u, l.v - w.v) - age * 11, k = Math.exp(-d * d / 5) * Math.max(0, 1 - age / 2.6) * w.k; a += k * 0.95; up += k }
      const lit = l.o < here; if (lit) a = Math.max(a, 0.85);
      const r = l.r * (1 + up * 0.35); g.globalAlpha = Math.min(1, a);
      g.drawImage(lit || up > 0.5 ? bright : gold, l.x - r, l.y - r - up * l.z * 0.22, r * 2, r * 2);
    }
    g.globalAlpha = 1;
  }
  const wave = (u, v, k = 1) => { waves.push({ u, v, k, at: performance.now() }); if (waves.length > 5) waves.shift() };
  function loop(now) {
    raf = 0; if (!on || still()) return;
    if (now - last > 31) { last = now; if (now > next) { if (next) wave((Math.sin(now) * 14), -2, 0.75); next = now + 5200 } draw(now) }
    raf = requestAnimationFrame(loop);
  }
  const go = () => { if (on && !raf && !document.hidden) { if (still()) draw(0); else raf = requestAnimationFrame(loop) } };
  new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on) { build(); if (!seen) { seen = true; next = performance.now() + 700 } go() } }, { rootMargin: '40px' }).observe(cv);
  document.addEventListener('visibilitychange', go);
  new ResizeObserver(() => { if (!on) return; build(); if (still()) draw(0) }).observe(cv);
  touch.addEventListener('pointerdown', e => {
    if (!L.length || still()) return;
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = Math.max(0, Math.min(H, e.clientY - r.top));
    let best = L[0], bd = 1e9; for (const l of L) { const d = Math.abs(l.y - y) * 3 + Math.abs(l.x - x); if (d < bd) { bd = d; best = l } }
    wave(best.u, best.v, 1.1); go();
  }, { passive: true });
  return { set(n) { here = Math.min(L.length || 400, Math.max(0, n | 0)); go() } };
}
