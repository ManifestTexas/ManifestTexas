// The charts in Analytics, all drawn with the grooves of the record on /channels: where there's more, the groove is wider and brighter.
//   trend(el, { days, now, was, say, axis })     one number day by day, with the stretch before it in gray. A finger, a mouse or the arrow keys read any day
//   week(el, grid, say)                          when people are here: a clock of 24 hours, one groove for each day of the week (grid[0] is Monday)
//   disc(canvas, curve, o)                       one show's crowd, minute by minute, once round the record
//   spark(line)                                  a small line beside a name
//   fine(n)  money(c)                            1,284 and 12.9K; $1,284 and $12.50
const INK = [[23, 17, 10], [92, 68, 34], [186, 148, 86], [226, 194, 130], [255, 238, 196]];
const mix = t => { t = Math.max(0, Math.min(1, t)) * (INK.length - 1); const i = Math.min(INK.length - 2, t | 0), f = t - i; return INK[i].map((v, k) => Math.round(v + (INK[i + 1][k] - v) * f)) }, rgb = (t, a = 1) => `rgb(${mix(t).map(v => Math.round(v * a)).join()})`;   // a: how lit it is. Solid colors, so where two strokes meet there's no seam
export const fine = n => { n = +n || 0; return n < 1e4 ? Math.round(n).toLocaleString('en-US') : n < 1e6 ? (n / 1e3).toFixed(n < 1e5 ? 1 : 0).replace(/\.0$/, '') + 'K' : (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' };
export const money = c => { c = Math.round(+c || 0); const d = Math.abs(c) / 100, s = d >= 1e4 ? fine(d) : d >= 1e3 || d % 1 === 0 ? Math.round(d).toLocaleString('en-US') : d.toFixed(2); return (c < 0 ? '−$' : '$') + s };
export const date = (d, o = { month: 'short', day: 'numeric' }) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', ...o });
export const txToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date());
const fit = (c, w, h) => { const D = Math.min(3, devicePixelRatio || 1); c.width = Math.round(w * D); c.height = Math.round(h * D); c.style.width = w + 'px'; c.style.height = h + 'px'; const x = c.getContext('2d'); x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, w, h); return x };
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n };
// clean numbers for the scale: 1, 2, 2.5 or 5 of something, never a half of a person
function scale(top, whole = true) { const raw = Math.max(whole ? 1 : .01, top) / 3, p = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= raw - 1e-9 && (!whole || k % 1 === 0)) || 10 * p; const st = whole ? Math.max(1, s) : s; return { step: st, max: st * Math.max(2, Math.ceil(top / st - 1e-9)) } }
// a smooth line through every point that never rises above or dips below them (Fritsch and Carlson)
function smooth(P) {
  const n = P.length; if (n < 3) return x => { const i = Math.max(0, Math.min(n - 2, 0)); return n < 2 ? P[0][1] : P[i][1] + (P[i + 1][1] - P[i][1]) * Math.max(0, Math.min(1, (x - P[i][0]) / (P[i + 1][0] - P[i][0]))) };
  const d = [], m = []; for (let i = 0; i < n - 1; i++) d[i] = (P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]); m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) { if (!d[i]) { m[i] = m[i + 1] = 0; continue } const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b; if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i] } }
  return x => { let i = 0; const s = P[1][0] - P[0][0]; i = Math.max(0, Math.min(n - 2, Math.floor((x - P[0][0]) / s))); const h = P[i + 1][0] - P[i][0], t = Math.max(0, Math.min(1, (x - P[i][0]) / h)), t2 = t * t, t3 = t2 * t; return P[i][1] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + P[i + 1][1] * (-2 * t3 + 3 * t2) + m[i + 1] * h * (t3 - t2) };
}

/* ---------- day by day ---------- */
// say(i): what to read out for that day: { when, now, was }.   axis(v): a number on the scale.   marks: [[position 0..n-1, label]] under the line.   from: the
// first day there is anything to show (note: what to call that moment); before it there's no line, because nothing was counted isn't the same as nobody came
export function trend(box, { n, now, was, say, axis = fine, marks = [], tick = 7, whole = true, label = '', tall, from = 0, note = '', minutes }) {
  box.textContent = ''; const read = el('p', 'pl-r'), wrap = el('div', 'pl-p'), cv = el('canvas'), top = el('div', 'pl-t'); wrap.tabIndex = 0; wrap.setAttribute('role', 'slider'); wrap.setAttribute('aria-label', label); wrap.setAttribute('aria-valuemin', 0); wrap.setAttribute('aria-valuemax', n - 1); read.setAttribute('aria-hidden', 'true');
  const pin = el('i', 'pl-n'), dot = el('i', 'pl-d'); wrap.append(cv, top, pin, dot); box.append(read, wrap); let at = n - 1, X = null, Y = null, W = 0, H = 0, base = 0, left = 0;
  const show = i => {
    at = Math.max(0, Math.min(n - 1, i)); const s = say(at); read.textContent = ''; read.append(el('span', '', s.when), el('b', '', s.now)); if (s.was) read.append(el('span', 'w', s.was));
    pin.style.transform = `translateX(${X(at)}px)`; pin.style.height = base - 2 + 'px'; dot.style.transform = `translate(${X(at)}px,${Y(now[at])}px)`; dot.style.opacity = at < from ? 0 : 1; wrap.setAttribute('aria-valuenow', at); wrap.setAttribute('aria-valuetext', [s.when, s.now, s.was].filter(Boolean).join('. '));
  };
  function draw() {
    W = wrap.clientWidth; if (!W) return; H = tall || (W > 620 ? 300 : 216); const x = fit(cv, W, H + 34), S = scale(Math.max(0, ...now, ...(was || [])), whole), r = W - 9, t = 20; base = H; x.font = "500 12.5px 'Manifest Sans', Arial, sans-serif"; const l = Math.ceil(Math.max(...Array.from({ length: Math.round(S.max / S.step) }, (_, i) => x.measureText(axis((i + 1) * S.step)).width))) + 11; left = l; X = i => n < 2 ? r : l + i / (n - 1) * (r - l); Y = v => base - Math.max(0, v) / S.max * (base - t);
    // the scale: quiet lines, their numbers just above them
    x.textBaseline = 'alphabetic'; top.textContent = ''; for (let v = S.step; v <= S.max + 1e-9; v += S.step) { const y = Math.round(Y(v)) + .5; x.strokeStyle = '#211b13'; x.lineWidth = 1; x.beginPath(); x.moveTo(l, y); x.lineTo(W, y); x.stroke(); const s = el('span', '', axis(v)); s.style.cssText = `top:${y - 8}px;width:${l - 11}px`; top.append(s) }
    // the grooves: wide right under the line, thinner the deeper they lie
    const F0 = now.map((v, i) => [X(i), Y(v)]).slice(from), f = smooth(F0), l0 = X(from), sp = 4.6; if (Math.max(...now) > 0) for (let y = base - 2.6; y > t - 8; y -= sp) {
      const run = []; const cut = () => { if (run.length > 1) { const a = run[0][0], b = run[run.length - 1][0], g = x.createLinearGradient(a, 0, b, 0), e = Math.max(1, Math.ceil(run.length / 40)); for (let i = 0; i < run.length; i += e) g.addColorStop((run[i][0] - a) / (b - a), rgb(.3 + .46 * run[i][1], .3 + .6 * run[i][1])); x.fillStyle = g; x.beginPath(); run.forEach(([q, k], i) => { const h = .25 + 1.35 * k; i ? x.lineTo(q, y - h) : x.moveTo(q, y - h) }); for (let i = run.length - 1; i >= 0; i--) x.lineTo(run[i][0], y + .25 + 1.35 * run[i][1]); x.closePath(); x.fill() } run.length = 0 };
      for (let q = l0; q <= r; q += 1.5) { const d = y - f(q); if (d < 1) cut(); else run.push([q, Math.exp(-d / ((base - t) * .3))]) } cut();
    }
    const line = (F, c, w, a = l) => { if (r - a < 1) return; x.strokeStyle = c; x.lineWidth = w; x.lineJoin = x.lineCap = 'round'; x.beginPath(); const k = Math.ceil((r - a) / 2); for (let i = 0; i <= k; i++) { const q = a + (r - a) * i / k; i ? x.lineTo(q, F(q)) : x.moveTo(q, F(q)) } x.stroke() };
    if (was && was.some(Boolean)) line(smooth(was.map((v, i) => [X(i), Y(v)])), '#7d7466', 1.5); line(f, '#efd9a4', 2, l0);
    if (note && from) { x.fillStyle = '#5b4a2e'; x.fillRect(Math.round(l0), t, 1, base - t); const s = el('span', 'nt', note); s.style.cssText = l0 > W * .5 ? `top:${base - 46}px;left:auto;right:${W - l0 + 12}px` : `top:${t - 2}px;left:${l0 + 7}px`; top.append(s) }
    // the dial: a tick a day, a long one a week
    for (let i = 0; i < n; i++) { const big = (minutes ? i : n - 1 - i) % tick === 0, q = X(i); x.fillStyle = big ? '#a98a55' : '#5b4a2e'; if (!big && n > 60 && (minutes ? i % 5 : i % 2)) continue; x.fillRect(q - .5, base + 4, 1, big ? 10 : 5) } x.fillStyle = '#3a3021'; x.fillRect(l, base, W - l, 1);
    x.fillStyle = '#938b7e'; let last = 1e9; for (const [i, s] of [...marks].reverse()) { const w = x.measureText(s).width, c = Math.max(l + w / 2, Math.min(W - w / 2, X(i))); if (c + w / 2 > last - 12) continue; x.textAlign = 'center'; x.fillText(s, c, base + 29); last = c - w / 2 }
    show(at);
  }
  const near = e => { const b = wrap.getBoundingClientRect(); show(Math.round((e.clientX - b.left - left) / (W - 9 - left) * (n - 1))) };
  wrap.addEventListener('pointerdown', e => { near(e); if (e.pointerType !== 'mouse') try { wrap.setPointerCapture(e.pointerId) } catch { } }); wrap.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) near(e) }); wrap.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') show(n - 1) });
  wrap.addEventListener('keydown', e => { const k = { ArrowLeft: -1, ArrowRight: 1, PageUp: -7, PageDown: 7 }[e.key]; if (k) { e.preventDefault(); show(at + k) } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); show(e.key === 'Home' ? 0 : n - 1) } });
  draw(); const ro = new ResizeObserver(() => { if (!box.isConnected) return ro.disconnect(); if (wrap.clientWidth !== W) draw() }); ro.observe(wrap); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => box.isConnected && draw());
}

/* ---------- when they're here: a clock, midnight at the top, Monday on the inside ---------- */
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], hour = h => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
export function busiest(G) { let b = [0, 0, 0], all = 0; G.forEach((r, d) => r.forEach((v, h) => { all += v; if (v > b[2]) b = [d, h, v] })); return { day: b[0], hour: b[1], n: b[2], all } }
export function week(box, G, say) {
  box.textContent = ''; const wrap = el('div', 'pl-w'), cv = el('canvas'), mid = el('div', 'pl-c'), top = busiest(G); wrap.tabIndex = 0; wrap.setAttribute('role', 'img'); wrap.append(cv, mid); box.append(wrap); let pick = [top.day, top.hour], g = null;
  for (const [t, c] of [['12 AM', 't'], ['6 AM', 'r'], ['Noon', 'b'], ['6 PM', 'l']]) wrap.append(el('span', 'pl-h ' + c, t));
  const read = () => { const [d, h] = pick, v = G[d][h]; mid.textContent = ''; mid.append(el('b', '', `${DAYS[d].slice(0, 3)} ${hour(h)}`), el('span', '', say(v))); wrap.setAttribute('aria-label', `${DAYS[d]}, ${hour(h)}: ${say(v)}. The busiest is ${DAYS[top.day]} at ${hour(top.hour)}, ${say(top.n)}.`) };
  function draw() {
    const W = wrap.clientWidth; if (!W) return; const x = fit(cv, W, W), c = W / 2, R = c - 25, r0 = R * .4, st = (R - r0) / 7, A = Math.PI / 12, off = -Math.PI / 2, gap = .012; g = { c, R, r0, st };
    x.lineCap = 'butt'; for (let d = 0; d < 7; d++) for (let h = 0; h < 24; h++) { const v = top.n ? G[d][h] / top.n : 0, a = off + h * A + gap, b = off + (h + 1) * A - gap, k = Math.sqrt(v); for (let q = 0; q < 3; q++) { const r = r0 + d * st + (q + .5) * (st - 2.4) / 3 + 1.2, w = (st - 2.4) / 3; x.strokeStyle = v ? rgb(.2 + .8 * k) : '#2a2115'; x.lineWidth = v ? Math.max(1, w * (.28 + .66 * k)) : .7; x.beginPath(); x.arc(c, c, r, a, b); x.stroke() } }
    for (let h = 0; h < 24; h++) { const a = off + h * A, big = h % 6 === 0; x.strokeStyle = big ? '#a98a55' : '#5b4a2e'; x.lineWidth = 1; x.beginPath(); x.moveTo(c + Math.cos(a) * (R + 3), c + Math.sin(a) * (R + 3)); x.lineTo(c + Math.cos(a) * (R + (big ? 10 : 6)), c + Math.sin(a) * (R + (big ? 10 : 6))); x.stroke() }
    // the one being read
    const [d, h] = pick, a = off + h * A, b = a + A, r1 = r0 + d * st, r2 = r1 + st; x.strokeStyle = '#fff6df'; x.lineWidth = 1.6; x.beginPath(); x.arc(c, c, r1, a, b); x.arc(c, c, r2, b, a, true); x.closePath(); x.stroke(); read();
  }
  const near = e => { const q = wrap.getBoundingClientRect(), x = e.clientX - q.left - g.c, y = e.clientY - q.top - g.c, r = Math.hypot(x, y); if (r < g.r0 * .8 || r > g.R + 16) return; const d = Math.max(0, Math.min(6, Math.floor((r - g.r0) / g.st))), h = Math.floor(((Math.atan2(x, -y) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 12)) % 24; if (d !== pick[0] || h !== pick[1]) { pick = [d, h]; draw() } };
  wrap.addEventListener('pointerdown', near); wrap.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) near(e) });
  wrap.addEventListener('keydown', e => { const k = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [1, 0], ArrowDown: [-1, 0] }[e.key]; if (!k) return; e.preventDefault(); pick = [Math.max(0, Math.min(6, pick[0] + k[0])), (pick[1] + k[1] + 24) % 24]; draw() });
  draw(); let was = wrap.clientWidth; const ro = new ResizeObserver(() => { if (!box.isConnected) return ro.disconnect(); if (wrap.clientWidth !== was) { was = wrap.clientWidth; draw() } }); ro.observe(wrap);
}

/* ---------- one show, once round the record ---------- */
// curve: people at each minute. Longer shows are gathered into 180 steps by their fullest minute, so the peak stays the peak
export function steps(curve, m = 180) { if (curve.length <= m) return curve.slice(); return Array.from({ length: m }, (_, i) => Math.max(...curve.slice(Math.floor(i * curve.length / m), Math.max(Math.floor(i * curve.length / m) + 1, Math.floor((i + 1) * curve.length / m))))) }
export function disc(cv, curve, { size = 64, line = 2.4, hole = .34, big } = {}) {
  const x = big || fit(cv, size, size), c = size / 2, R = c - 1, r0 = R * hole, L = steps(curve), top = Math.max(1, ...L), n = L.length, off = -Math.PI / 2;
  const f = n > 2 ? (() => { const g = smooth(L.map((v, i) => [i, v])); return t => g(t * (n - 1)) })() : t => L[Math.min(n - 1, Math.round(t * (n - 1)))] || 0, N = Math.max(60, Math.min(900, Math.round(R * 3.1)));
  x.lineCap = 'butt'; const lim = Array.from({ length: N }, (_, i) => n ? r0 + (R - r0) * Math.min(1, f((i + .5) / N) / top) : 0);
  for (let r = r0 + line * .5; r < R; r += line) {   // the empty groove in one stroke, then the lit stretches of it
    x.strokeStyle = '#241c11'; x.lineWidth = Math.min(.7, line * .3); x.beginPath(); x.arc(c, c, r, 0, Math.PI * 2); x.stroke();
    let from = 0, lit = -1; for (let i = 0; i <= N; i++) { const d = i < N ? lim[i] - r : 0, k = d > 0 ? Math.round(Math.exp(-d / ((R - r0) * .34)) * 40) : -1; if (k === lit) continue; if (lit >= 0) { x.strokeStyle = rgb(.3 + .66 * lit / 40); x.lineWidth = line * (.34 + .54 * lit / 40); x.beginPath(); x.arc(c, c, r, off + from / N * Math.PI * 2, off + (i + .6) / N * Math.PI * 2); x.stroke() } from = i; lit = k }
  }
  if (n) { x.strokeStyle = '#fff0cb'; x.lineWidth = Math.max(1, size / 260); x.beginPath(); for (let i = 0; i <= N; i++) { const a = off + i / N * Math.PI * 2, r = r0 + (R - r0) * Math.min(1, f(Math.min(1, i / N)) / top); i ? x.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r) : x.moveTo(c + Math.cos(a) * r, c + Math.sin(a) * r) } x.stroke() }
}
export function spark(line, w = 84, h = 26) {
  const top = Math.max(1, ...line), n = line.length, P = line.map((v, i) => `${(i / Math.max(1, n - 1) * (w - 4) + 1).toFixed(1)},${(h - 2 - v / top * (h - 5)).toFixed(1)}`); return `<svg class="pl-s" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${P.join(' ')}"/>${line.some(Boolean) ? `<circle cx="${P[n - 1].split(',')[0]}" cy="${P[n - 1].split(',')[1]}" r="2.6"/>` : ''}</svg>`;
}
