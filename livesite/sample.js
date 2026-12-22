import { $, $$, api, esc, toast } from './common.js';
import { ic } from './icons.js';

// The sample show (/sample?artist=Name): a self-running walk-through of a night on Manifest Texas Live with made-up fans.
// The fan view (camera angles, chat, tips, waves), the venue screen, the crowd by city, the VIP room, creator cams,
// replays and Keep the show, the money split, and the team's live sales. Nothing here is real, charged or saved.
const qs = new URLSearchParams(location.search);
const f = $('#calc');
const clean = v => String(v || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pick = a => a[Math.floor(Math.random() * a.length)];
const TEAM_MAX = 50, RUN = 150000; // the sales climb to the numbers in the calculator over 2.5 minutes
let fee = 20, artist = 'Your artist', N = {};
const t0 = Date.now();

/* ---------- money ---------- */
const money = c => '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
const dollars = c => '$' + Math.round(c / 100).toLocaleString('en-US');
const cents = v => Math.max(0, Math.round((parseFloat(v) || 0) * 100));
const count = v => Math.max(0, Math.min(1e6, Math.floor(parseFloat(v) || 0)));
const pct = v => Math.max(0, Math.min(TEAM_MAX, Math.round((parseFloat(v) || 0) * 2) / 2));
function split(gross, mgrPct, agtPct) {
  const mt = Math.round(gross * fee / 100), share = gross - mt;
  const m = Math.floor(share * mgrPct / 100), a = Math.floor(share * agtPct / 100);
  return { mt, share, m, a, artist: share - m - a };
}
const progress = () => { const p = Math.min(1, (Date.now() - t0) / RUN); return 1 - (1 - p) * (1 - p) };

/* ---------- made-up people ---------- */
const NAMES = ['Jay', 'Bri', 'Marcus', 'Ale', 'Dee', 'Tori', 'Ray', 'Kayla', 'Nico', 'Sam', 'Jess', 'Andre', 'Luis', 'Mia', 'Trey', 'Gabby', 'Zoe', 'Chris', 'Vanessa', 'Omar'];
const CITY = [['Austin', 20], ['Houston', 16], ['Dallas', 14], ['San Antonio', 11], ['Fort Worth', 7], ['El Paso', 5], ['Chicago', 4], ['Los Angeles', 4], ['Atlanta', 3], ['Denver', 2]];
const cityPick = () => { let r = Math.random() * 86; for (const [c, w] of CITY) { if ((r -= w) < 0) return c } return 'Austin' };
const LINES = ['LET\'S GOOO', 'sound is clean', 'turn it up', 'this one hits', 'run it back', 'first time catching a show like this', 'watching from the couch lol', 'this set is unreal',
  'VIP was worth it', 'the crowd cam is wild', 'shoutout to the camera crew', 'need this on repeat', 'who else is here from work', 'chat moving fast', 'Texas in the building', 'front row angle is crazy'];
const WAVES = ['LET\'S GO!', 'Wish I was there', 'Play my song!', 'Watching with the whole crew', 'Texas stand up', 'Front row from my couch', 'Run it back!', 'Happy birthday Mia!'];
const COLORS = ['#7ef0a8', '#ffb547', '#8ecbff', '#ff8fb1', '#c7a6ff', '#e9edf1'];
const hue = s => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 360, 7);
const avaBg = n => `linear-gradient(140deg, hsl(${hue(n)},85%,68%), hsl(${(hue(n) + 50) % 360},80%,52%))`;
const camBg = n => `radial-gradient(90% 80% at 50% 20%, hsl(${hue(n)},38%,40%), hsl(${(hue(n) + 30) % 360},42%,13%))`;
const who = n => `<span class="who" style="color:${COLORS[n.length % COLORS.length]}">${esc(n)}</span>`;
const vipBadge = '<span class="bd" style="background:var(--vip);color:var(--vip-ink)">VIP</span>';

/* ---------- the calculator ---------- */
function paint() {
  artist = clean(f.artist.value) || 'Your artist';
  $('#h').textContent = `${artist}, live`;
  $$('.aname').forEach(e => { if (e.textContent !== artist) e.textContent = artist });
  document.title = `${artist} · Sample show · Manifest Texas Live`;
  // keep the address in step with the name, so a copied or shared link opens on the same artist
  try { const u = new URL(location.href); if (artist === 'Your artist') u.searchParams.delete('artist'); else u.searchParams.set('artist', artist); if (u.href !== location.href) history.replaceState(history.state, '', u) } catch { }
  const ga = cents(f.ga.value), gan = count(f.gan.value), vip = cents(f.vip.value), vipn = count(f.vipn.value), tips = cents(f.tips.value), keep = cents(f.keep.value), keepn = count(f.keepn.value);
  const parts = { tix: ga * gan, vip: vip * vipn, tips, keep: keep * keepn };
  const gross = parts.tix + parts.vip + parts.tips + parts.keep;
  let mgr = pct(f.mgr.value), agt = pct(f.agt.value), over = false;
  if (mgr + agt > TEAM_MAX) { agt = Math.max(0, TEAM_MAX - mgr); over = true }
  // The team's cuts come from tickets, VIP and Keep the show. Tips go straight to the artist (after Manifest Texas's fee).
  const sale = split(gross - parts.tips, mgr, agt), tipSplit = split(parts.tips, 0, 0);
  const s = { mt: sale.mt + tipSplit.mt, m: sale.m, a: sale.a, artist: sale.artist + tipSplit.artist };
  N = { ga, gan, vip, vipn, tips, keep, keepn, mgr, gross };
  const w = x => gross ? (x / gross * 100).toFixed(2) + '%' : '0';
  $('#money').innerHTML = `<h3>Where the money goes</h3>
    <div class="bar3" aria-hidden="true"><i style="width:${w(s.artist)};background:var(--ok)"></i><i style="width:${w(s.m)};background:var(--vip)"></i><i style="width:${w(s.a)};background:#c99a2e"></i><i style="width:${w(s.mt)};background:var(--line2)"></i></div>
    <div class="line"><span>Fans paid</span><b>${money(gross)}</b></div>
    <div class="brk">Tickets ${dollars(parts.tix)} · VIP ${dollars(parts.vip)} · Tips ${dollars(parts.tips)} · Keep the show ${dollars(parts.keep)}</div>
    <div class="line you"><span>${esc(artist)} keeps</span><b>${money(s.artist)}</b></div>
    <div class="line team"><span>Manager (${mgr}% of the artist's ticket share)</span><b>${money(s.m)}</b></div>
    <div class="line team"><span>Agent (${agt}% of the artist's ticket share)</span><b>${money(s.a)}</b></div>
    <div class="line"><span>Manifest Texas (${fee}%, card fees included)</span><b>${money(s.mt)}</b></div>
    ${over ? `<p class="err" style="margin:8px 0 0">The team's cuts can add up to ${TEAM_MAX}% at most, so the agent's cut is shown at ${agt}%.</p>` : ''}
    <p class="fine" style="margin:8px 0 0">Tips (${dollars(parts.tips)}) skip the manager and agent: they go to ${esc(artist)} after the Manifest Texas fee. Each person's part goes to their own bank through Stripe as sales clear. Sales in the iPhone app are paid monthly, after Apple pays out.</p>`;
  $('#kPrice').textContent = dollars(keep); $('#kCount').textContent = keepn.toLocaleString(); $('#kTotal').textContent = dollars(parts.keep);
  target = Math.max(40, Math.round((gan + vipn) * 0.85));
  chapters(); callGrid(); live();
}

/* ---------- the stage: drawn on a canvas, one look per camera ---------- */
const TRACKS = ['Opening set', 'New single', 'Crowd favorite', 'Freestyle', 'Fan pick', 'Encore'];
let ti = 0;
/* ---------- the sound: a loop cut so it starts in the breakdown and the drop lands about 16 seconds in (122 BPM) ---------- */
const TRK = { src: '/media/demo-drop-v1.m4a', bpm: 122, beats: 320, drop: 33.7, el: null, lb: 0, n: 0, built: -1, dropped: -1, want: false };
const MU = { on: false, beat: 0, pulse: 0, hype: 0.4, drop: false, flash: 0 };
function trkHype(b) {
  if (b < 4) return 0.55 - b * 0.06; if (b < 24) return 0.3 + (b - 4) / 20 * 0.15; if (b < TRK.drop) return 0.45 + (b - 24) / (TRK.drop - 24) * 0.38;
  if (b < 66) return 1; if (b < 96) return 0.84; return [0.69, 0.8, 0.8, 0.62, 0.71, 0.67, 0.82][Math.min(6, Math.floor((b - 96) / 32))];
}
const sndB = $('#snd');
function soundOn() {
  if (!TRK.el) { const a = new Audio(); a.src = TRK.src; a.loop = true; a.preload = 'auto'; a.setAttribute('playsinline', ''); TRK.el = a;
    a.addEventListener('playing', () => { sndB.classList.remove('big'); sndB.innerHTML = ic('sound', 'alone'); sndB.setAttribute('aria-label', 'Turn the sound off'); sndB.setAttribute('aria-pressed', 'true') });
    a.addEventListener('pause', () => { sndB.innerHTML = ic('mute', 'alone'); sndB.setAttribute('aria-label', 'Turn the sound on'); sndB.setAttribute('aria-pressed', 'false') });
    a.addEventListener('error', () => { sndB.innerHTML = ic('mute', 'alone'); say('The sound didn’t load. The show keeps going without it.', 'sys') }) }
  TRK.want = true; const p = TRK.el.play(); if (p && p.catch) p.catch(() => { TRK.want = false });
}
function soundOff() { TRK.want = false; if (TRK.el) TRK.el.pause() }
if (sndB) sndB.addEventListener('click', () => { if (TRK.el && !TRK.el.paused) soundOff(); else soundOn() });
document.addEventListener('visibilitychange', () => { if (!TRK.el) return; if (document.hidden) TRK.el.pause(); else if (TRK.want) TRK.el.play().catch(() => { }) });
const DROPL = ['THE DROP', 'SPEAKERS GONE', 'OH MY GOD', 'run that back!!', 'I felt that in my chest', 'this is insane from my couch', 'LETS GOOOOO', 'the room just exploded'];
function musicTick() {
  const e = TRK.el; if (!e || e.paused || e.readyState < 3) { MU.on = false; return }
  const b = e.currentTime * TRK.bpm / 60; if (b + 60 < TRK.lb) TRK.n++; TRK.lb = b;
  MU.on = true; MU.beat = TRK.n * TRK.beats + b; MU.pulse = Math.pow(1 - (b % 1), 3); MU.hype = trkHype(b); MU.drop = b >= TRK.drop && b < 66;
  if (b >= 22 && b < TRK.drop && TRK.built !== TRK.n) { TRK.built = TRK.n; say(`${who(pick(NAMES))} here it comes`); setTimeout(() => say(`${who(pick(NAMES))} WAIT FOR IT`), 2600); event('The build… wait for it'); $('#np').textContent = 'The build' }
  if (b >= TRK.drop && b < 66 && TRK.dropped !== TRK.n) { TRK.dropped = TRK.n; MU.flash = 1; dropHit() }
  if (b >= 66 && b < 70 && $('#np').textContent === 'THE DROP') $('#np').textContent = TRACKS[ti % TRACKS.length];
}
const CF = [];
function dropHit() {
  say('The drop. The room and everyone at home went off.', 'sys'); event('The drop hit · the room went off'); $('#np').textContent = 'THE DROP';
  const p = $('#pop'); p.textContent = 'THE DROP'; p.classList.add('on'); clearTimeout(popT); popT = setTimeout(() => p.classList.remove('on'), 2200);
  DROPL.slice().sort(() => Math.random() - 0.5).slice(0, 5).forEach((l, i) => setTimeout(() => say(`${who(pick(NAMES))} ${esc(l)}`), 250 + i * 420));
  setTimeout(() => tip(pick(NAMES), 2000, 'THAT DROP'), 1500); setTimeout(() => tip(pick(NAMES), 1000, 'run it back'), 3400);
  if (!still) for (let i = 0; i < 140; i++) CF.push({ x: Math.random() * W, y: -Math.random() * H * 0.6, vx: (Math.random() - 0.5) * 60, vy: 90 + Math.random() * 160, r: Math.random() * 6.28, c: COLORS[i % COLORS.length], s: 5 + Math.random() * 6 });
}
function overlay(dt) {   // the kick, the drop's strobe, the confetti, all over the stream
  if (!MU.on && !CF.length) return;
  if (MU.on) { const k = MU.drop ? 0.1 + 0.16 * MU.pulse + 0.35 * MU.flash : 0.05 * MU.pulse * MU.hype; MU.flash = Math.max(0, MU.flash - dt * 1.6);
    if (k > 0.004) { cx.globalCompositeOperation = 'lighter'; cx.fillStyle = MU.drop ? `rgba(255,${180 + Math.round(60 * MU.pulse)},${150 + Math.round(100 * MU.pulse)},${k})` : `rgba(255,230,210,${k})`; cx.fillRect(0, 0, W, H); cx.globalCompositeOperation = 'source-over' } }
  for (let i = CF.length - 1; i >= 0; i--) { const c = CF[i]; c.x += c.vx * dt; c.y += c.vy * dt; c.r += dt * 4; if (c.y > H + 10) { CF.splice(i, 1); continue }
    cx.save(); cx.translate(c.x, c.y); cx.rotate(c.r); cx.fillStyle = c.c; cx.fillRect(-c.s / 2, -c.s / 4, c.s, c.s / 2); cx.restore() }
}
const cv = $('#cv'), main = cv.getContext('2d'), W = cv.width, H = cv.height;
let cx = main;
let mode = 'stage', onScreen = true, last = 0, lastStill = 0;
function bg(a, b) { const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, a); g.addColorStop(1, b); cx.fillStyle = g; cx.fillRect(0, 0, W, H) }
function beams(s, n, y0, spread, alpha) {
  if (MU.on) alpha *= 0.45 + MU.hype * 0.85 + MU.pulse * 0.25 * MU.hype;
  cx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const x = W * (0.1 + i * 0.8 / Math.max(1, n - 1)), h = [345, 42, 200, 300, 42][i % 5];
    const ang = Math.sin(s * 0.7 + i * 1.3) * 0.55, len = H * 1.3, ex = x + Math.sin(ang) * len, ey = y0 + Math.cos(ang) * len;
    const lg = cx.createLinearGradient(x, y0, ex, ey); lg.addColorStop(0, `hsla(${h},95%,62%,${alpha})`); lg.addColorStop(1, `hsla(${h},95%,62%,0)`);
    cx.fillStyle = lg; cx.beginPath(); cx.moveTo(x - 6, y0); cx.lineTo(ex - spread, ey); cx.lineTo(ex + spread, ey); cx.lineTo(x + 6, y0); cx.closePath(); cx.fill();
  }
  cx.globalCompositeOperation = 'source-over';
}
// The screen on the stage. It says "Your stream here" until an artist's name is typed in; then it's theirs.
try { document.fonts.load("400 60px 'Manifest Serif'", 'YOUR STREAM') } catch { }
function screen(x, y, w, s) {
  const h = w * 9 / 16, mid = x + w / 2, p = MU.on ? MU.pulse * MU.hype : 0.35 + 0.35 * Math.sin(s * 4.2), named = artist !== 'Your artist', word = (named ? artist : 'Stream').toUpperCase();
  const g = cx.createRadialGradient(mid, y + h / 2, w * 0.15, mid, y + h / 2, w); g.addColorStop(0, `rgba(217,170,90,${0.24 + 0.14 * p})`); g.addColorStop(1, 'rgba(217,170,90,0)'); cx.fillStyle = g; cx.fillRect(x - w, y - h, w * 3, h * 3);   // its light on the room
  cx.fillStyle = '#080706'; cx.fillRect(x, y, w, h);
  const c = cx.createRadialGradient(mid, y + h / 2, 8, mid, y + h / 2, w * 0.56); c.addColorStop(0, `rgba(120,88,38,${0.6 + 0.2 * p})`); c.addColorStop(1, 'rgba(20,14,6,0)'); cx.fillStyle = c; cx.fillRect(x, y, w, h);
  cx.strokeStyle = 'rgba(217,185,120,.95)'; cx.lineWidth = Math.max(1.5, w / 230); cx.strokeRect(x, y, w, h);
  const k = w / 96, ky = [y + k * 1.2, y + h - k * 4.4]; cx.lineWidth = k * 0.42; cx.beginPath();   // a Greek key along the top and the bottom
  for (const y0 of ky) { cx.moveTo(x + k * 2, y0 + k * 3); for (let a = x + k * 2; a < x + w - k * 5; a += k * 4) { cx.lineTo(a, y0); cx.lineTo(a + k * 3, y0); cx.lineTo(a + k * 3, y0 + k * 2); cx.lineTo(a + k * 2, y0 + k * 2); cx.lineTo(a + k * 2, y0 + k); cx.lineTo(a + k, y0 + k); cx.lineTo(a + k, y0 + k * 3); cx.lineTo(a + k * 4, y0 + k * 3) } }
  cx.stroke();
  const fam = "'Manifest Serif',Didot,'Bodoni 72',Georgia,serif", line = (t, size, base, fill) => { cx.font = `400 ${size}px ${fam}`; cx.fillStyle = fill; cx.fillText(t, mid, base) };
  cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
  let f = h * 0.44; cx.font = `400 ${f}px ${fam}`; const tw = cx.measureText(word).width; if (tw > w * 0.86) f *= w * 0.86 / tw;
  const cap = f * 0.72, base = y + h / 2 + cap / 2, fo = cx.createLinearGradient(0, base - cap, 0, base); fo.addColorStop(0, '#fff4d6'); fo.addColorStop(0.45, '#e6c98d'); fo.addColorStop(0.55, '#f7e6bb'); fo.addColorStop(1, '#bd9352');
  cx.save(); cx.shadowColor = 'rgba(255,208,120,.6)'; cx.shadowBlur = w / 28 * (1 + p); line(word, f, base, fo); cx.restore();
  line(named ? 'TONIGHT' : 'YOUR', h * 0.12, base - cap - h * 0.075, '#f7e9c8'); line(named ? 'LIVE' : 'HERE', h * 0.12, base + h * 0.165, '#f7e9c8');
}
function heads(y, n, r, s, ph, color, hands, phones) {
  cx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * W / n + Math.sin(ph + i) * 6, bob = Math.abs(Math.sin(s * 4.2 + i * 0.9 + ph)) * r * 0.45, rr = r * (0.85 + ((i * 7) % 5) / 14);
    cx.beginPath(); cx.arc(x, y - bob, rr, 0, Math.PI * 2); cx.fill();
    cx.fillRect(x - rr * 1.35, y - bob, rr * 2.7, r * 3);
    if (hands && Math.sin(s * 2 + i * 1.7) > 0.55) {
      cx.save(); cx.strokeStyle = color; cx.lineWidth = rr * 0.45; cx.lineCap = 'round';
      cx.beginPath(); cx.moveTo(x + rr * 0.9, y - bob + rr * 0.3); cx.lineTo(x + rr * 1.3, y - bob - rr * 2.1); cx.stroke(); cx.restore();
      if (phones && i % 3 === 0) { cx.fillStyle = 'rgba(200,230,255,.85)'; cx.fillRect(x + rr * 1.05, y - bob - rr * 2.9, rr * 0.55, rr * 0.9); cx.fillStyle = color }
    }
  }
}
function meter(s, x0, y0) {
  for (let i = 0; i < 32; i++) {
    const v = (Math.sin(s * 6 + i * 0.6) * 0.5 + 0.5) * (Math.sin(s * 2.3 + i) * 0.3 + 0.7);
    cx.fillStyle = `hsla(${345 - i * 4},90%,60%,.85)`; cx.fillRect(x0 + i * 6, y0 + (1 - v) * 40, 4, v * 40);
  }
}
const SCENES = {
  stage(s) { bg('#07080b', '#141019'); beams(s, 5, 0, 70, 0.5); screen(W * 0.26, 94, W * 0.48, s); beams(s + 2, 4, 0, 40, 0.16); heads(H - 34, 26, 21, s, 0, '#020203', true); meter(s, W - 214, 96) },
  crowd(s) { bg('#0a0612', '#160b1c'); beams(s, 4, 0, 45, 0.4); screen(W * 0.33, 94, W * 0.34, s);
    heads(H * 0.62, 30, 15, s, 1, '#08070b', true, true); heads(H * 0.8, 20, 24, s, 2, '#050407', true, true); heads(H + 8, 12, 42, s, 3, '#020203', true, false) },
  front(s) { bg('#120a04', '#1a1008'); beams(s, 5, 0, 90, 0.45); screen(W * 0.22, 94, W * 0.56, s);
    cx.fillStyle = '#2b2a2e'; cx.fillRect(0, H * 0.86, W, 9); heads(H + 14, 9, 54, s, 4, '#020203', true, true) },
  // from behind the stage: the lights, the crowd, and the mic waiting for you
  back(s) { bg('#020203', '#0b0910'); const g = cx.createRadialGradient(W / 2, H * 0.35, 20, W / 2, H * 0.35, W * 0.6); g.addColorStop(0, `rgba(255,220,170,${0.55 + Math.sin(s * 8) * 0.12})`); g.addColorStop(1, 'rgba(255,220,170,0)');
    cx.fillStyle = g; cx.fillRect(0, 0, W, H); heads(H * 0.55, 34, 9, s, 5, 'rgba(0,0,0,.85)', true, true); cx.fillStyle = '#050505'; cx.fillRect(0, H * 0.62, W, H);
    cx.strokeStyle = '#000'; cx.lineCap = 'round'; cx.lineWidth = 7; cx.beginPath(); cx.moveTo(W / 2, H * 0.93); cx.lineTo(W / 2, H * 0.36); cx.lineTo(W / 2 + 26, H * 0.31); cx.stroke(); cx.fillStyle = '#000'; cx.beginPath(); cx.ellipse(W / 2, H * 0.94, 58, 9, 0, 0, Math.PI * 2); cx.fill(); cx.beginPath(); cx.arc(W / 2 + 34, H * 0.295, 14, 0, Math.PI * 2); cx.fill();
    cx.fillRect(0, 0, W * 0.12, H); cx.fillRect(W * 0.9, 0, W * 0.1, H) },
  creator(s) { cx.save(); cx.translate(Math.sin(s * 3.1) * 7, Math.cos(s * 2.3) * 5); SCENES.crowd(s); cx.restore();
    const v = cx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.65); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.65)'); cx.fillStyle = v; cx.fillRect(0, 0, W, H);
    if (Math.floor(s * 2) % 2) { cx.fillStyle = '#ff2d55'; cx.beginPath(); cx.arc(W - 40, H - 36, 9, 0, Math.PI * 2); cx.fill() } }
};
// The small live pictures on the camera buttons and the creator cards: the same scenes, drawn smaller and less often.
const thumbs = [];
function thumb(el, scene, off) {
  const c = document.createElement('canvas'); c.width = el.clientWidth > 200 ? 384 : 216; c.height = Math.round(c.width * (el.clientHeight / Math.max(1, el.clientWidth) || 0.75));
  el.prepend(c); const t = { ctx: c.getContext('2d'), scene, off, seen: true };
  if (io) io.observe(el); el._thumb = t; thumbs.push(t); renderTo(t.ctx, scene, off); return t;
}
function renderTo(ctx, scene, s) {
  const cw = ctx.canvas.width, ch = ctx.canvas.height, k = Math.max(cw / W, ch / H);
  cx = ctx; cx.save(); cx.setTransform(k, 0, 0, k, (cw - W * k) / 2, (ch - H * k) / 2);
  try { SCENES[scene](s) } finally { cx.restore(); cx = main }
}
let lastThumb = 0;
function draw(t) {
  requestAnimationFrame(draw);
  if (document.hidden) return;
  musicTick(); const s = MU.on ? MU.beat * 0.748 : t / 1000;
  if (onScreen && (still ? t - lastStill >= 2500 : t - last >= 33)) { const dt = Math.min(0.1, (t - (last || t)) / 1000); last = lastStill = t; SCENES[mode](s); overlay(dt) }
  if (t - lastThumb >= (still ? 4000 : 180)) { lastThumb = t; for (const th of thumbs) if (th.seen) renderTo(th.ctx, th.scene, s + th.off) }
}
const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => { for (const e of es) { if (e.target.id === 'stage') onScreen = e.isIntersecting; else if (e.target._thumb) e.target._thumb.seen = e.isIntersecting } }) : null;
if (io) io.observe($('#stage'));
$$('[data-cam]').forEach((b, i) => thumb(b, b.dataset.cam, i * 0.7));
requestAnimationFrame(draw);
const CAMS = { stage: 'Main stage', crowd: 'Crowd cam', front: 'Front row', back: 'Backstage', creator: '@kayla.films' };
$$('[data-cam]').forEach(b => b.addEventListener('click', () => {
  mode = b.dataset.cam; lastStill = 0;
  $$('[data-cam]').forEach(x => x.classList.toggle('on', x === b));
  $('#camlbl').textContent = CAMS[mode];
}));

/* ---------- chat, tips and the tip goal ---------- */
const msgs = $('#msgs');
function say(html, cls = '') {
  const d = document.createElement('div'); d.className = 'msg ' + cls; d.innerHTML = html; msgs.appendChild(d);
  while (msgs.children.length > 60) msgs.firstChild.remove();
  msgs.scrollTop = msgs.scrollHeight;
}
let youVip = false;
function chat() {
  const n = pick(NAMES), vip = Math.random() < 0.18, r = Math.random();
  const line = r < 0.12 ? `${cityPick()} checking in` : r < 0.22 ? `${artist} never misses` : r < 0.28 ? `${artist} sounds even better live` : pick(LINES);
  say(`${vip ? vipBadge : ''}${who(n)} ${esc(line)}`);
}
const GOALS = [[30000, 'Encore goal'], [60000, 'Second encore'], [100000, 'Afterparty set']];
let gi = 0, goalHave = 0, popT = 0;
function paintGoal() {
  const [need, name] = GOALS[gi], w = Math.min(100, goalHave / need * 100) + '%';
  $('#goalName').textContent = name; $('#vgName').textContent = name;
  $('#goalHave').textContent = dollars(goalHave); $('#goalNeed').textContent = dollars(need);
  $('#goalBar').style.width = w; $('#vgBar').style.width = w;
}
function tip(n, amt, note) {
  const you = n === 'You';
  say(`<span class="amt">${money(amt)}</span>${you && youVip ? vipBadge : ''}${who(n)} <span>${esc(note)}</span>`, 'tip');
  const p = $('#pop'); p.textContent = `${n === 'You' ? 'You' : n} tipped ${money(amt)}`; p.classList.add('on'); clearTimeout(popT); popT = setTimeout(() => p.classList.remove('on'), 2600);
  event(`${n} tipped ${money(amt)}${note ? ': ' + note : ''}`);
  goalHave += amt;
  if (goalHave >= GOALS[gi][0]) { say(`${GOALS[gi][1]} hit! ${esc(artist)} owes the crowd one more`, 'sys'); event(`${GOALS[gi][1]} hit!`); goalHave = 0; gi = (gi + 1) % GOALS.length }
  paintGoal();
}
function autoTip() { tip(pick(NAMES), pick([500, 500, 1000, 1000, 2000, 5000]), pick(['for the encore!', 'from ' + cityPick(), 'play it again', 'one of the greats', ''])) }

/* ---------- the venue screen ---------- */
let holdUntil = 0, tickT = 0;
function showWave(n, city, msg, you) {
  const box = $('#vwave');
  box.classList.add('out');
  setTimeout(() => {
    $('#vwAva').textContent = n[0].toUpperCase(); $('#vwAva').style.background = you ? 'linear-gradient(140deg,#7ef0a8,#3fbf7f)' : avaBg(n);
    $('#vwName').textContent = n; $('#vwCity').textContent = you ? 'Waving from home' : `Waving from ${city}`; $('#vwMsg').textContent = msg;
    box.classList.toggle('you', !!you); box.classList.remove('out');
  }, still ? 0 : 380);
}
function autoWave() { if (Date.now() < holdUntil) return; const n = pick(NAMES); showWave(n, cityPick(), pick(WAVES)) }
function event(text) {
  const t = $('#vtick'); t.classList.add('out'); clearTimeout(tickT);
  tickT = setTimeout(() => { t.textContent = text; t.classList.remove('out') }, still ? 0 : 280);
}

/* ---------- the crowd: watching, cities, who just joined ---------- */
let watching = 0, target = 500;
const jitter = Object.fromEntries(CITY.map(([c]) => [c, 1]));
function crowd() {
  watching += Math.max(1, Math.round((target - watching) * 0.08 + (Math.random() - 0.4) * 6));
  watching = Math.max(0, Math.min(Math.round(target * 1.05), watching));
  for (const c in jitter) jitter[c] = Math.max(0.8, Math.min(1.2, jitter[c] + (Math.random() - 0.5) * 0.04));
  const rows = CITY.map(([c, w]) => [c, Math.round(watching * w / 100 * jitter[c])]);
  const top = Math.max(1, ...rows.map(r => r[1])), extra = Math.min(38, Math.floor(watching / 25));
  $('#cities').innerHTML = rows.map(([c, n]) => `<div class="crow"><span>${esc(c)}</span><div class="cbar"><i style="width:${(n / top * 100).toFixed(1)}%"></i></div><b>${n}</b></div>`).join('');
  $('#moreCities').textContent = extra ? `+ ${extra} more cities` : '';
  const total = rows.filter(r => r[1] > 0).length + extra;
  $('#watching').innerHTML = `${ic('users')}${watching.toLocaleString()} watching`;
  $('#vcount').textContent = `${watching.toLocaleString()} watching from home`;
  $('#sWatch').textContent = watching.toLocaleString(); $('#sCities').textContent = total;
}
function join() {
  const n = pick(NAMES), c = cityPick(), box = $('#joins');
  const d = document.createElement('div'); d.className = 'join';
  d.innerHTML = `<div class="ava" style="background:${avaBg(n)}">${esc(n[0])}</div><div class="grow"><b>${esc(n)}</b> joined<small>${esc(c)}${Math.random() < 0.2 ? ' · VIP' : ''}</small></div><button class="btn sm" type="button" data-shout="${esc(n)}" data-city="${esc(c)}" aria-label="Send ${esc(n)} a shoutout">${ic('megaphone', 'alone')}</button>`;
  box.prepend(d);
  while (box.children.length > 5) box.lastChild.remove();
}
$('#joins').addEventListener('click', e => {
  const b = e.target.closest('[data-shout]'); if (!b || b.disabled) return;
  const n = b.dataset.shout, c = b.dataset.city;
  b.disabled = true; b.textContent = 'Sent';
  say(`${esc(artist)}: shoutout to ${esc(n)} in ${esc(c)}!`, 'sys');
  event(`Shoutout to ${n} in ${c}!`);
  toast(`Shoutout sent. It pops up full-screen on ${n}'s phone and on the venue screen.`);
});

/* ---------- the VIP room ---------- */
const VIPS = ['Ray', 'Tori', 'Marcus', 'Gabby', 'Luis'];
let talk = 0;
function callGrid() {
  const tiles = [[artist, true], ...VIPS.map(v => [v, false])];
  $('#callg').innerHTML = tiles.map(([n, big], i) => `<div class="tile${big ? ' big' : ''}${i === talk ? ' talk' : ''}" style="--g:${big ? 'radial-gradient(90% 80% at 50% 15%, #9a7426, #241a06)' : camBg(n)}"><div class="sil" aria-hidden="true"></div><span class="nm">${big ? ic('mic') : ic('vip')}${esc(n)}</span></div>`).join('');
}
function callTick() {
  const s = Math.floor((Date.now() - t0) / 1000) + 734;
  $('#callT').textContent = `Live · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} · ${VIPS.length} VIPs`;
}

/* ---------- creator cams ---------- */
const CREATORS = [['kayla.films', 'Crowd cam', 'creator', 0.22, 0.09], ['dee.shoots', 'Front row', 'front', 0.15, 0.06], ['ray.backstage', 'Backstage', 'back', 0.09, 0.04]];
function creators() {
  const box = $('#crs');
  if (!box.children.length) {
    box.innerHTML = CREATORS.map(([h, angle], i) => `<div class="card cr"><div class="prev"><span class="pill live">${esc(angle)}</span></div>
      <h3>@${esc(h)}</h3><div class="nums"><div><b data-cw="${i}">0</b><span>Watching</span></div><div><b data-cs="${i}">0</b><span>Tickets sold</span></div></div></div>`).join('');
    $$('.cr .prev', box).forEach((el, i) => thumb(el, CREATORS[i][2], 3 + i));
  }
  const p = progress();
  CREATORS.forEach(([, , , wf, sf], i) => {
    $(`[data-cw="${i}"]`, box).textContent = Math.round(watching * wf).toLocaleString();
    $(`[data-cs="${i}"]`, box).textContent = Math.round((N.gan || 0) * sf * p).toLocaleString();
  });
}

/* ---------- after the show ---------- */
function chapters() {
  const list = [['0:00', 'Doors and the opener'], ['0:41', `${artist} walks out`], ['0:47', 'New single'], ['1:04', 'Crowd favorite'], ['1:19', 'Fan pick from the chat'], ['1:33', 'Encore']];
  $('#chapters').innerHTML = list.map(([t, n]) => `<div class="ch"><b>${t}</b><span>${esc(n)}</span></div>`).join('');
}

/* ---------- live sales: the team's view and the numbers at the top ---------- */
let shown = { tix: 0, vip: 0, tips: 0 };
function live() {
  const p = progress();
  const tix = Math.round((N.gan || 0) * p), vip = Math.round((N.vipn || 0) * p), tips = Math.round((N.tips || 0) * p);
  const gross = tix * (N.ga || 0) + vip * (N.vip || 0) + tips;
  const s = split(gross - tips, N.mgr || 0, 0); // the manager's cut never includes tips
  $('#dTix').textContent = tix.toLocaleString(); $('#dVip').textContent = vip.toLocaleString();
  $('#dGross').textContent = dollars(gross); $('#dCut').textContent = dollars(s.m);
  $('#dLink').textContent = Math.round(tix * 0.08).toLocaleString();
  $('#sTix').textContent = (tix + vip).toLocaleString(); $('#sMoney').textContent = dollars(gross);
  const box = $('#sales'), add = [];
  if (vip > shown.vip) add.push(`${ic('vip')}VIP · ${esc(pick(NAMES))}`, N.vip);
  else if (tix > shown.tix) add.push(`${ic('ticket')}Ticket · ${esc(pick(NAMES))}`, N.ga);
  else if (tips > shown.tips + 500) add.push(`${ic('tip')}Tip · ${esc(pick(NAMES))}`, tips - shown.tips);
  if (add.length && box) {
    const d = document.createElement('div'); d.className = 'sale'; d.innerHTML = `<span>${add[0]}</span><b>${money(add[1] || 0)}</b>`;
    box.prepend(d); while (box.children.length > 4) box.lastChild.remove();
  }
  shown = { tix, vip, tips: add[0] && add[0].includes('Tip · ') ? tips : shown.tips };
}

/* ---------- try it ---------- */
$('#aWave').addEventListener('click', () => {
  holdUntil = Date.now() + 9000;
  showWave('You', '', `Hey ${artist}!`, true);
  say(`${youVip ? vipBadge : ''}${who('You')}'s wave is on the venue screen`, 'sys');
  event('A new wave from home');
  toast('Your wave is on the venue screen. See it under "The room".');
});
$('#aTip').addEventListener('click', () => tip('You', 500, 'from the demo'));

/* ---------- send this pitch: the phone's own share sheet (Messages, Instagram DMs, email), or copy the link ---------- */
$('#sendPitch').addEventListener('click', async () => {
  const u = new URL('/sample', location.origin);
  if (artist !== 'Your artist') u.searchParams.set('artist', artist);
  const text = artist === 'Your artist' ? 'See what a night on Manifest Texas Live looks like.' : `${artist}: see what your night on Manifest Texas Live looks like.`;
  try {
    if (navigator.share) { await navigator.share({ title: 'Manifest Texas Live', text, url: u.href }); return }
    await navigator.clipboard.writeText(`${text} ${u.href}`); toast('Link copied. Paste it in a text or DM.');
  } catch (e) { if (e && e.name !== 'AbortError') toast('Couldn’t open sharing here. Copy the address bar instead.', true) }
});
$('#aVip').addEventListener('click', e => {
  youVip = true; e.currentTarget.disabled = true; e.currentTarget.innerHTML = ic('vip') + 'VIP';
  say(`${vipBadge}${who('You')} upgraded to VIP`, 'sys');
  toast('VIPs get a gold badge, the meet & greet, and keep the show for good.');
});
$('#say').addEventListener('submit', e => {
  e.preventDefault(); const t = clean(e.target.t.value).slice(0, 80); if (!t) return;
  say(`${youVip ? vipBadge : ''}${who('You')} ${esc(t)}`, 'mine'); e.target.t.value = '';
});

/* ---------- start ---------- */
f.artist.value = clean(qs.get('artist'));
f.addEventListener('input', paint);
f.addEventListener('submit', e => e.preventDefault());
say('This is a sample show with made-up fans.', 'sys');
paint(); crowd(); paintGoal(); for (let i = 0; i < 4; i++) join(); creators(); callTick(); autoWave();
const slow = still ? 2 : 1;
setInterval(() => { if (!document.hidden) { crowd(); live(); callTick() } }, 1200);
setInterval(() => { if (!document.hidden) creators() }, 2500 * slow);
setInterval(() => { if (!document.hidden) join() }, 3200 * slow);
setInterval(() => { if (!document.hidden) autoTip() }, 9000 * slow);
setInterval(() => { if (!document.hidden) autoWave() }, 6500 * slow);
setInterval(() => { if (!document.hidden) { talk = (talk + 1 + Math.floor(Math.random() * 3)) % (VIPS.length + 1); callGrid() } }, 2600 * slow);
setInterval(() => { if (MU.drop || /build/i.test($('#np').textContent)) return; $('#np').textContent = TRACKS[++ti % TRACKS.length] }, 20000);
(function loop() { if (!document.hidden) chat(); setTimeout(loop, (still ? 3500 : 1100) + Math.random() * 1600) })();
api('/api/studio?a=terms').then(r => { if (r && isFinite(+r.fee)) { fee = +r.fee; paint() } }).catch(() => { });
