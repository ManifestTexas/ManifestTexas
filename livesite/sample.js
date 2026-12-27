import { $, $$, allIn, api, esc, toast, net } from './common.js';
import { ic } from './icons.js';
import { bigName } from './bigname.js';

// The sample night (/sample?artist=Name): a self-running walk-through of a show on Manifest Live with made-up fans.
// The stage from four cameras, the chat, tips and waves, the venue's screen, the crowd by city, Keep the show,
// the money split, and the team's live sales. Nothing here is real, charged or saved.
const qs = new URLSearchParams(location.search), f = $('#calc'), stage = $('#stage');
const clean = v => String(v || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, pick = a => a[Math.floor(Math.random() * a.length)];
const TEAM_MAX = 50, RUN = 150000;   // the sales climb to the numbers in the calculator over 2.5 minutes
let fee = 20, ff = { pct: 10, flat: 50 }, artist = 'Your artist', N = {};   // ff: the streaming fee, as on every real ticket (api/pay a=plan)
const t0 = Date.now(), some = (n, one, many = one + 's') => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

/* ---------- money ---------- */
const money = c => '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
const dollars = c => '$' + Math.round(c / 100).toLocaleString('en-US');
const cents = v => Math.max(0, Math.round((parseFloat(v) || 0) * 100)), count = v => Math.max(0, Math.min(1e6, Math.floor(parseFloat(v) || 0)));
const pct = v => Math.max(0, Math.min(TEAM_MAX, Math.round((parseFloat(v) || 0) * 2) / 2));
function split(gross, mgrPct, agtPct) {
  const mt = Math.round(gross * fee / 100), share = gross - mt, m = Math.floor(share * mgrPct / 100), a = Math.floor(share * agtPct / 100);
  return { mt, share, m, a, artist: share - m - a };
}
const progress = () => { const p = Math.min(1, (Date.now() - t0) / RUN); return 1 - (1 - p) * (1 - p) };
function paint() {
  artist = clean(f.artist.value) || 'Your artist';
  $('#h').textContent = named() ? `${artist}, a sample night` : 'A sample night'; bigName($('#scr'), artist);
  $$('.sm-name').forEach(e => { if (e.textContent !== artist) e.textContent = artist });
  document.title = `${named() ? artist + ', a' : 'A'} sample night · Manifest Live`;
  // keep the address in step with the name, so a copied or shared link opens on the same artist
  try { const u = new URL(location.href); if (artist === 'Your artist') u.searchParams.delete('artist'); else u.searchParams.set('artist', artist); if (u.href !== location.href) history.replaceState(history.state, '', u) } catch { }
  const ga = cents(f.ga.value), gan = count(f.gan.value), tips = cents(f.tips.value), keep = cents(f.keep.value), keepn = count(f.keepn.value);
  const gross = ga * gan + tips + keep * keepn; let mgr = pct(f.mgr.value), agt = pct(f.agt.value), over = false;
  if (mgr + agt > TEAM_MAX) { agt = Math.max(0, TEAM_MAX - mgr); over = true }
  // the team's cuts come from tickets and Keep the show; tips go to the artist, less Manifest's part
  const sale = split(gross - tips, mgr, agt), tipped = split(tips, 0, 0), s = { mt: sale.mt + tipped.mt, m: sale.m, a: sale.a, artist: sale.artist + tipped.artist };
  const paid = allIn(ga, ff) * gan + tips + allIn(keep, ff) * keepn; N = { ga: allIn(ga, ff), base: ga, gan, tips, keep, keepn, mgr, gross };
  const w = x => paid ? (x / paid * 100).toFixed(2) + '%' : '0', line = (t, v, c = '') => `<div class="sm-l ${c}"><span>${t}</span><b>${v}</b></div>`;
  $('#money').innerHTML = `<div class="sm-b" aria-hidden="true"><i style="width:${w(s.artist)};background:var(--gold2)"></i><i style="width:${w(s.m)};background:var(--gold)"></i><i style="width:${w(s.a)};background:var(--gold3)"></i><i style="width:${w(s.mt + paid - gross)};background:var(--line2)"></i></div>
    ${line('Fans pay', money(paid), 'sm-first')}${line(`${esc(artist)} keeps`, money(s.artist), 'sm-you')}${line(`Manager, ${mgr}%`, money(s.m))}${line(`Agent, ${agt}%`, money(s.a))}${line(`Manifest, ${fee}%, card fees included`, money(s.mt))}${paid > gross ? line('Streaming fee, on top', money(paid - gross)) : ''}
    ${over ? `<p class="err" style="margin:10px 0 0">The team’s cuts can add up to ${TEAM_MAX}% at most, so the agent’s is shown at ${agt}%.</p>` : ''}
    <p class="i-fine">${paid > gross ? `Fans pay a small streaming fee on each ticket and each show they keep, so ${money(ga || keep)} is ${money(allIn(ga || keep, ff))} for them. ` : ''}The manager and agent take their cuts from the artist’s share of tickets and Keep the show. Tips skip them: they go to ${named() ? esc(artist) : 'the artist'}, less Manifest’s ${fee}%. Each part goes to its own bank through Stripe as sales clear. Sales in the iPhone app are paid monthly, after Apple pays out.</p>`;
  $('#kPrice').textContent = dollars(keep); $('#kCount').textContent = some(keepn, 'fan'); $('#kTotal').textContent = dollars(keep * keepn);
  target = Math.max(40, Math.round(gan * .85)); live();
}

/* ---------- made-up people: the six from the Manifest Social demo have faces ---------- */
const FACES = { Ava: 'ava', Jay: 'jay', Leo: 'leo', Marcus: 'marcus', Nia: 'nia', Tess: 'tess' };
const NAMES = [...Object.keys(FACES), 'Bri', 'Ale', 'Dee', 'Tori', 'Ray', 'Nico', 'Sam', 'Jess', 'Andre', 'Luis', 'Mia', 'Trey', 'Gabby', 'Omar'];
const CITY = [['Austin', 20], ['Houston', 16], ['Dallas', 14], ['San Antonio', 11], ['Fort Worth', 7], ['El Paso', 5], ['Chicago', 4], ['Los Angeles', 4], ['Atlanta', 3], ['Denver', 2]];
const cityPick = () => { let r = Math.random() * 86; for (const [c, w] of CITY) if ((r -= w) < 0) return c; return 'Austin' };
const LINES = ['sound is clean', 'turn it up', 'this one hits', 'run it back', 'first time at a show like this', 'watching from the couch', 'this set is unreal', 'the crowd camera is wild', 'need this on repeat', 'who else is here from work', 'London in the building', 'that front row angle'];
const WAVES = ['Let’s go!', 'Wish I was there', 'Play my song!', 'Here with the whole crew', 'Mexico City, stand up', 'Front row from my couch', 'Run it back!', 'Happy birthday, Mia!'];
const who = n => `<b>${esc(n)}</b>`, named = () => artist !== 'Your artist';

/* ---------- the stage: four cameras, and the room comes alive once the page has settled (only on a good connection, only while it's on screen) ---------- */
$$('.sm-cams [data-cam]').forEach(b => b.addEventListener('click', () => { stage.dataset.cam = b.dataset.cam; $$('.sm-cams [data-cam]').forEach(x => x.classList.toggle('on', x === b)) }));
function alive() {
  const c = navigator.connection; if (still || net.lite || (c && (c.saveData || /2g|3g/.test(c.effectiveType || '')))) return;
  const v = document.createElement('video'); v.muted = v.loop = v.playsInline = true; for (const a of ['muted', 'playsinline']) v.setAttribute(a, ''); v.setAttribute('aria-hidden', 'true'); v.preload = 'auto';
  v.src = `/media/room-club-w1${v.canPlayType('video/mp4; codecs="hvc1.1.6.L93.B0"') === 'probably' ? '-h' : ''}.mp4`; v.addEventListener('playing', () => v.classList.add('on'), { once: true }); v.addEventListener('error', () => v.remove()); $('.i-room > img').after(v);
  new IntersectionObserver(E => { E[0].isIntersecting ? v.play().catch(() => v.remove()) : v.pause() }).observe(stage);
}
addEventListener('load', () => setTimeout(alive, 900)); addEventListener('resize', () => bigName($('#scr'), artist));

/* ---------- the sound: a loop cut so it starts in the breakdown and the drop lands about 16 seconds in (122 beats a minute) ---------- */
const TRACKS = ['Opening set', 'New single', 'Crowd favorite', 'Freestyle', 'Fan pick', 'Encore'], T = { bpm: 122, drop: 33.7, el: null, last: 0, n: 0, built: -1, dropped: -1, want: false }, snd = $('#snd'), np = $('#np'); let ti = 0;
function soundOn() {
  if (!T.el) {
    const a = T.el = new Audio(); a.src = '/media/demo-drop-v2.m4a'; a.loop = true; a.preload = 'auto'; a.setAttribute('playsinline', '');
    a.addEventListener('playing', () => { snd.classList.remove('sm-big'); snd.innerHTML = ic('sound'); snd.setAttribute('aria-label', 'Turn the sound off'); snd.setAttribute('aria-pressed', 'true') });
    a.addEventListener('pause', () => { snd.innerHTML = ic('mute'); snd.setAttribute('aria-label', 'Turn the sound on'); snd.setAttribute('aria-pressed', 'false') });
    a.addEventListener('error', () => { snd.classList.remove('sm-big'); snd.innerHTML = ic('mute'); say('The sound didn’t load. The show goes on without it.', 'sm-sys') });
    setInterval(beat, 120);
  }
  T.want = true; const p = T.el.play(); if (p && p.catch) p.catch(() => { T.want = false });
}
snd.addEventListener('click', () => { if (T.el && !T.el.paused) { T.want = false; T.el.pause() } else soundOn() });
document.addEventListener('visibilitychange', () => { if (!T.el) return; if (document.hidden) T.el.pause(); else if (T.want) T.el.play().catch(() => { }) });
function beat() {
  const e = T.el; if (e.paused || e.readyState < 3) return; const b = e.currentTime * T.bpm / 60; if (b + 60 < T.last) T.n++; T.last = b;
  if (b >= 22 && b < T.drop && T.built !== T.n) { T.built = T.n; np.textContent = 'Here it comes'; say(`${who(pick(NAMES))} here it comes`); setTimeout(() => say(`${who(pick(NAMES))} wait for it`), 2600) }
  if (b >= T.drop && b < 66 && T.dropped !== T.n) { T.dropped = T.n; drop() }
  if (b >= 66 && np.textContent === 'The drop') np.textContent = TRACKS[ti % TRACKS.length];
}
function drop() {   // the lights come up once and settle; nothing flashes
  np.textContent = 'The drop'; ticker('The drop hit. The room went off'); if (!still) { stage.classList.add('hit'); setTimeout(() => stage.classList.remove('hit'), 900) }
  ['I felt that in my chest', 'run that back', 'oh my god', 'the room just exploded'].forEach((l, i) => setTimeout(() => say(`${who(pick(NAMES))} ${l}`), 250 + i * 500)); setTimeout(() => tip(pick(NAMES), 2000, 'that drop'), 2600);
}

/* ---------- chat, tips and the tip goal ---------- */
const msgs = $('#msgs');
function say(html, cls = '') { const d = document.createElement('p'); d.className = cls; d.innerHTML = html; msgs.append(d); while (msgs.children.length > 16) msgs.firstChild.remove() }
let said = []; const line = () => { const l = pick(LINES.filter(x => !said.includes(x))); said = [l, ...said].slice(0, 8); return l };   // nobody repeats what was just said
function chat() { const r = Math.random(); say(`${who(pick(NAMES))} ${esc(r < .12 ? `${cityPick()} checking in` : named() && r < .22 ? `${artist} never misses` : named() && r < .28 ? `${artist} sounds even better live` : line())}`) }
const GOALS = [[30000, 'Encore goal'], [60000, 'Second encore'], [100000, 'Afterparty set']]; let gi = 0, have = 0, popT = 0;
function goal() { const [need, name] = GOALS[gi]; $('#goalName').textContent = name; $('#goalHave').textContent = dollars(have); $('#goalNeed').textContent = dollars(need); $('#goalBar').style.width = Math.min(100, have / need * 100) + '%' }
function tip(n, amt, note) {
  say(`${who(n)} tipped ${money(amt)}${note ? ', ' + esc(note) : ''}`, 'sm-tip'); ticker(`${n} tipped ${money(amt)}`);
  const p = $('#pop'); p.textContent = `${n} tipped ${money(amt)}`; p.classList.add('on'); clearTimeout(popT); popT = setTimeout(() => p.classList.remove('on'), 2600);
  have += amt; if (have >= GOALS[gi][0]) { say(`${GOALS[gi][1]}: done. ${esc(artist)} owes the crowd one more`, 'sm-sys'); have = 0; gi = (gi + 1) % GOALS.length } goal();
}

/* ---------- the venue's screen ---------- */
let hold = 0, tickT = 0;
function ticker(t) { const el = $('#vtick'); el.textContent = t; clearTimeout(tickT); tickT = setTimeout(() => { el.textContent = '' }, 7000) }
function wave(n, city, msg) {
  const box = $('#vwave'), face = FACES[n]; box.classList.add('out');
  setTimeout(() => { $('#vwAva').innerHTML = face ? `<img src="/assets/img/social/f_${face}.webp?6" alt="" width="176" height="176">` : esc(n === 'You' ? 'You' : n[0]); $('#vwName').textContent = n; $('#vwCity').textContent = city ? `Waving from ${city}` : 'Waving from home'; $('#vwMsg').textContent = msg; box.classList.remove('out') }, still ? 0 : 340);
}

/* ---------- the crowd: how many, where from, who just came in ---------- */
let watching = 0, target = 500; const drift = Object.fromEntries(CITY.map(([c]) => [c, 1]));
function crowd() {
  watching = Math.max(0, Math.min(Math.round(target * 1.05), watching + Math.max(1, Math.round((target - watching) * .08 + (Math.random() - .4) * 6))));
  for (const c in drift) drift[c] = Math.max(.8, Math.min(1.2, drift[c] + (Math.random() - .5) * .04));
  const rows = CITY.slice(0, 5).map(([c, w]) => [c, Math.round(watching * w / 100 * drift[c])]), top = Math.max(1, ...rows.map(r => r[1])), more = 5 + Math.min(38, Math.floor(watching / 25));
  $('#cities').innerHTML = rows.map(([c, n]) => `<div class="sm-city"><span>${esc(c)}</span><i style="width:${(n / top * 100).toFixed(1)}%"></i><b>${n}</b></div>`).join('') + `<p class="i-fine" style="margin-top:6px">And ${more} more cities</p>`;
  $('#watching').textContent = `${watching.toLocaleString('en-US')} made-up fans`; $('#vcount').textContent = `${watching.toLocaleString('en-US')} watching from home`; $('#cw').textContent = Math.round(watching * .22).toLocaleString('en-US');
}
function join() {
  const n = pick(NAMES), c = cityPick(), box = $('#joins'), d = document.createElement('div'); d.innerHTML = `<span><b>${esc(n)}</b> came in from ${esc(c)}</span><button class="btn" type="button" data-shout="${esc(n)}" data-city="${esc(c)}" aria-label="Send ${esc(n)} a shoutout">Shoutout</button>`;
  box.prepend(d); while (box.children.length > 3) box.lastChild.remove();
}
let quiet = 0;   // nobody new comes in while a thumb is near the buttons
for (const e of ['pointerover', 'pointerdown', 'focusin']) $('#joins').addEventListener(e, () => { quiet = Date.now() + 4000 });
$('#joins').addEventListener('click', e => {
  const b = e.target.closest('[data-shout]'); if (!b || b.disabled) return; const n = b.dataset.shout, c = b.dataset.city; b.disabled = true; b.textContent = 'Sent';
  say(`${esc(artist)}: shoutout to ${esc(n)} in ${esc(c)}!`, 'sm-sys'); ticker(`Shoutout to ${n} in ${c}`); toast(`Sent. It fills ${n}’s phone, and it’s on the venue’s screen.`);
});

/* ---------- live sales: the team's view ---------- */
let shown = 0;
function live() {
  const p = progress(), tix = Math.round((N.gan || 0) * p), tips = Math.round((N.tips || 0) * p), gross = tix * (N.ga || 0) + tips, s = split(tix * (N.base || 0), N.mgr || 0, 0);   // the manager's cut never includes tips
  $('#dTix').textContent = tix.toLocaleString('en-US'); $('#dGross').textContent = dollars(gross); $('#dCut').textContent = dollars(s.m); $('#dLink').textContent = some(Math.round(tix * .08), 'ticket'); $('#cs').textContent = some(Math.round((N.gan || 0) * .09 * p), 'ticket');
  const add = tix > shown; shown = tix; if (!add) return;
  const box = $('#sales'), d = document.createElement('div'); d.className = 'sm-sale'; d.innerHTML = `<span>Ticket, ${esc(pick(NAMES))}</span><b>${money(N.ga || 0)}</b>`; box.prepend(d); while (box.children.length > 2) box.lastChild.remove();
}

/* ---------- try it ---------- */
$('#aWave').addEventListener('click', () => { hold = Date.now() + 9000; wave('You', '', named() ? `Hey, ${artist}!` : 'Hey from home!'); say('Your wave is on the venue’s screen', 'sm-sys'); ticker('A new wave from home'); toast('Your wave is on the venue’s screen, just below.') });
$('#aTip').addEventListener('click', () => tip('You', 500, ''));
$('#say').addEventListener('submit', e => { e.preventDefault(); const i = e.target.t, t = clean(i.value).slice(0, 80); if (!t) return; say(`${who('You')} ${esc(t)}`); i.value = '' });
// send this page: the phone's own share sheet (Messages, Instagram DMs, email), or copy the link
$('#sendPitch').addEventListener('click', async () => {
  const u = new URL('/sample', location.origin); if (artist !== 'Your artist') u.searchParams.set('artist', artist);
  const text = artist === 'Your artist' ? 'See what a night on Manifest Live looks like.' : `${artist}: see what your night on Manifest Live looks like.`;
  try { if (navigator.share) { await navigator.share({ title: 'Manifest Live', text, url: u.href }); return } await navigator.clipboard.writeText(`${text} ${u.href}`); toast('Link copied. Paste it in a text or DM.') }
  catch (e) { if (e && e.name !== 'AbortError') toast('Couldn’t open sharing here. Copy the address bar instead.', true) }
});

/* ---------- start ---------- */
f.artist.value = clean(qs.get('artist')); f.addEventListener('input', paint); f.addEventListener('submit', e => e.preventDefault());
for (let i = 0; i < 6; i++) chat(); paint(); crowd(); goal(); for (let i = 0; i < 3; i++) join(); wave('Ava', 'Houston', WAVES[0]);
const slow = still ? 2 : 1, every = (ms, fn) => setInterval(() => { if (!document.hidden) fn() }, ms);
every(1200, () => { crowd(); live() }); every(4200 * slow, () => { if (Date.now() > quiet) join() }); every(9000 * slow, () => tip(pick(NAMES), pick([500, 500, 1000, 1000, 2000, 5000]), pick(['for the encore', 'from ' + cityPick(), 'play it again', '']))); every(6500 * slow, () => { if (Date.now() > hold) wave(pick(NAMES), cityPick(), pick(WAVES)) });
every(20000, () => { if (/drop|comes/.test(np.textContent)) return; np.textContent = TRACKS[++ti % TRACKS.length] });
(function loop() { if (!document.hidden) chat(); setTimeout(loop, (still ? 3500 : 1500) + Math.random() * 1800) })();
api('/api/studio?a=terms').then(r => { if (r && isFinite(+r.fee)) { fee = +r.fee; paint() } }).catch(() => { });
api('/api/pay?a=plan').then(r => { if (r && 'ff' in r) { ff = r.ff; paint() } }).catch(() => { });
