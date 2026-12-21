// The creator cam page (/creator?k=KEY): a content creator opens the link from their invite on the phone they will film with.
// The same page is a green room guest's booth (a DJ, a co-host, a competition finalist): they go live from it and wait out of
// sight until the host puts them on stage. It shows where they stand (green room, on deck, a countdown, live on stage), the
// host's cues, and a competition's baton track.
// Two ways to go live: right from this page with no app (This phone), or with a camera app (Moblin, Larix, or any RTMP app).
// It saves them on this phone (and in the Manifest Live app), shows when they are live and how many are watching,
// and gives them a fan link that credits ticket sales to them.
import { $, $$, api, esc, toast, copy, share, store, busy, every, billing } from '/assets/common.js';
import { ic } from './icons.js';
import { mount, publishWhip, setBitrates } from '/assets/whep.js';

const box = $('#cr');
const qs = new URLSearchParams(location.search);
const COOKIE = 'mtl_cam';
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isAndroid = /android/i.test(navigator.userAgent);
const APPS = {
  web: { name: 'This phone', note: 'Nothing to install: your camera goes live right from this page. Live only: it is not recorded, so it will not become a replay. Use Moblin or Larix to have your cam saved.' },
  ios: { name: 'Moblin', get: 'https://apps.apple.com/app/moblin/id6466745933', note: 'Free iPhone app, no time limit, no logo on your video.' },
  android: { name: 'Larix Broadcaster', get: 'https://play.google.com/store/apps/details?id=com.wmspanel.larix_broadcaster', note: 'Free Larix adds its logo after 30 minutes and stops at an hour. Tap the button again to keep going, or use Larix Premium for no limits. IRL Pro (free) also works with the copy and paste setup below.' }
};
let k = qs.get('k') || '';
let os = store.get('mtl:creator:os') || '';
let me = null, links = null, showKey = false, pvOpen = false, pvTear = null, pvId = '';
// The in-app camera: this phone's camera and mic, sent to Cloudflare Stream while live.
const cam = { stream: null, facing: 'environment', pub: null, whip: '', live: false, connecting: false, ending: false, beatT: null, lock: null, retry: 0, n: 0, watching: 0, note: '',
  camId: store.get('mtl:cam:vid') || '', micId: store.get('mtl:cam:mic') || '', mode: store.get('mtl:cam:mode') || 'music', q: store.get('mtl:cam:q') || 'hd',
  muted: false, cams: [], mics: [], zoom: null, torch: false, torchOn: false, sig: null };
// Inside the Manifest Live iPhone or Android app (window.mtlNative comes from the app).
const inApp = () => typeof window.mtlNative === 'function';
const nat = (cmd, data) => inApp() ? window.mtlNative(cmd, data || {}).catch(() => null) : Promise.resolve(null);
// Picture quality. Fans' players adapt down on slow connections either way.
const QUALITY = {
  sd: { w: 854, h: 480, kbps: 1200, label: 'Data saver', sub: '480p' },
  hd: { w: 1280, h: 720, kbps: 2500, label: 'HD', sub: '720p' },
  fhd: { w: 1920, h: 1080, kbps: 4500, label: 'Full HD', sub: '1080p' }
};
const Q = () => QUALITY[cam.q] || QUALITY.hd;
// Music: the room or the mixer exactly as it sounds (no phone-call filters), stereo. Voice: talking to camera, cleaned up.
const SOUND = { music: { label: 'Music', sub: 'Stage or mixer sound, untouched' }, voice: { label: 'Voice', sub: 'Talking to camera' } };
const audioKbps = () => cam.mode === 'voice' ? 64 : 160;
// What kind of microphone a device is, from the name the phone gives it.
function micKind(label) {
  const l = String(label || '').toLowerCase();
  if (/bluetooth|airpods|buds|beats|headset|hands-free|handsfree|bose|jabra/.test(l)) return 'bt';
  if (/usb|interface|mixer|scarlett|focusrite|irig|rode|shure|zoom|tascam|behringer|motu|audient|presonus|line|external|wired|lightning|headphone|codec|audio device|uac/.test(l)) return 'ext';
  return 'phone';
}
const KIND_TXT = { bt: 'Bluetooth', ext: 'Plugged in', phone: 'Built-in' };
const css = document.createElement('style');
css.textContent = `
.camprev .lvl { position: absolute; left: 10px; right: 10px; bottom: 10px; height: 6px; border-radius: 3px; background: rgba(255,255,255,.18); overflow: hidden; }
.camprev .lvl i { display: block; height: 100%; width: 0; background: var(--ok, #2fd27e); transition: width .06s linear; }
.camprev .lvl.hot i { background: var(--live, var(--live)); }
.camprev .sig { position: absolute; top: 10px; right: 10px; padding: 4px 8px; border-radius: 6px; background: rgba(0,0,0,.6); color: #fff; font: 700 11px/1.2 var(--body); }
.camprev .sig.weak { background: var(--live, var(--live)); } .camprev .sig.ok { background: #a87b12; }
.stat.soon, .stat.deck { border-color: var(--vip, var(--gold)); box-shadow: 0 0 0 1px var(--vip, var(--gold)); background: linear-gradient(180deg, rgba(217,185,120,.14), rgba(217,185,120,0) 70%), var(--panel); }
.stat.soon .big { font-size: 34px; } .stat.deck .dot { background: var(--vip, var(--gold)); animation: blink 1.4s ease-in-out infinite; }
.stat .gcd { display: inline-grid; place-items: center; min-width: 1.4em; font-variant-numeric: tabular-nums; color: var(--vip, var(--gold)); }
.stat .gcue { margin: 12px auto 0; max-width: 420px; padding: 10px 14px; border-radius: var(--r); background: var(--panel2, #15171b); border: 1px solid var(--line2); font-weight: 600; font-size: 16px; }
.stat .gbaton { margin: 12px auto 0; max-width: 420px; padding: 10px 14px; border-radius: var(--r); background: rgba(217,185,120,.1); border: 1px solid rgba(217,185,120,.45); font-size: 15px; }
.camprev .gtag { position: absolute; left: 50%; bottom: 24px; transform: translateX(-50%); padding: 7px 14px; border-radius: 2px; background: rgba(8,9,11,.78); color: #fff; font: 400 15px/1 var(--display, system-ui); letter-spacing: .08em; text-transform: uppercase; white-space: nowrap; }
.camprev .gtag.live { background: var(--live, var(--live)); } .camprev .gtag.soon, .camprev .gtag.deck { background: #a87b12; }
.camprev .muted { position: absolute; top: 40px; left: 10px; padding: 4px 8px; border-radius: 6px; background: var(--live, var(--live)); color: #fff; font: 600 11px/1 var(--body); letter-spacing: .08em; }
.gear { margin-top: 12px; display: grid; gap: 10px; }
.gear label { display: grid; gap: 4px; font-size: 13px; color: var(--steel); font-weight: 700; }
.gear select { width: 100%; min-height: 44px; border-radius: var(--r); border: 1px solid var(--line2); background: var(--panel2); color: var(--chrome); padding: 0 10px; font: inherit; font-weight: 600; }
.gear input[type=range] { width: 100%; }
.seg { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 6px; }
.seg button { min-height: 48px; border-radius: var(--r); border: 1px solid var(--line2); background: var(--panel2); color: var(--steel); font-weight: 600; font-size: 13.5px; line-height: 1.15; padding: 6px 4px; }
.seg button small { display: block; font-weight: 600; font-size: 11px; opacity: .8; }
.seg button.on { background: rgba(217,185,120,.13); color: var(--gold2); border-color: var(--gold); }
.micnote { font-size: 13px; color: var(--steel); margin: 2px 0 0; }
.micnote.warn { color: var(--gold); }
`;
document.head.appendChild(css);

/* ---------- saved on this phone, and copied to the Manifest Live app ---------- */
const enc = s => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const dec = s => new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0)));
function savedCams() {
  const out = {};
  try { for (let i = 0; i < localStorage.length; i++) { const key = localStorage.key(i); if (key && key.startsWith('mtl:creator:c')) { const v = store.get(key); if (v && v.k) out[key.slice(12)] = v } } } catch { }
  try { const m = document.cookie.split('; ').find(x => x.startsWith(COOKIE + '=')); if (m) for (const [id, v] of Object.entries(JSON.parse(dec(m.slice(COOKIE.length + 1))))) if (!out[id] && v && v.k) { out[id] = v; store.set('mtl:creator:' + id, v) } } catch { }
  return out;
}
function saveCam(d) {
  const v = { k, artist: billing(d.show)[0], startsAt: d.show.startsAt, name: d.cam.name };
  store.set('mtl:creator:' + d.cam.id, v);
  try { const all = savedCams(); all[d.cam.id] = v; const s = enc(JSON.stringify(all)); if (s.length < 3500) document.cookie = `${COOKIE}=${s}; path=/; max-age=31536000; SameSite=Lax; Secure` } catch { }
}
function forget(id) {
  store.del('mtl:creator:' + id);
  try { const all = savedCams(); delete all[id]; document.cookie = `${COOKIE}=${enc(JSON.stringify(all))}; path=/; max-age=31536000; SameSite=Lax; Secure` } catch { }
}

/* ---------- drawing ---------- */
const day = iso => iso ? new Date(iso).toLocaleString('en-US', { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }) : '';
const appFor = () => APPS[os === 'android' ? 'android' : os === 'web' ? 'web' : 'ios'];
const dur = sec => { sec = Math.round(sec || 0); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60); return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${Math.max(1, m)} min` };
// a green room guest: not connected, in the green room, on deck, counting down, live on stage
let boff = 0;
const isGuestPage = () => !!(me && me.cam && me.cam.role === 'guest');
const bnow = () => Date.now() + boff;
const secsTo = at => Math.max(0, Math.ceil((at - bnow()) / 1000));
function boothState(d) {
  const b = d.booth || {}, t = bnow();
  if (!(d.live || cam.live)) return 'off';
  if (b.goingOn && b.goingOn > t - 500) return 'soon';
  if (b.on) return 'live';
  return b.deck ? 'deck' : 'room';
}
function batonHtml(d, st) {
  const bt = d.baton;
  if (!bt || !((bt.role === 'land' && st === 'live') || (bt.role === 'open' && st !== 'off'))) return '';
  if (!bt.done) return `<div class='gbaton'>${ic('music')}The crowd is picking the baton track: ${bt.opts.map(esc).join(' · ')}</div>`;
  return bt.track ? `<div class='gbaton'>${ic('music')}${bt.role === 'land' ? 'Land your set on' : 'Open your set with'}: <b>${esc(bt.track)}</b></div>` : '';
}
function guestStatus(d) {
  const b = d.booth || {}, st = boothState(d), bt = batonHtml(d, st);
  const cue = b.cue ? `<div class='gcue'>${ic('chat')}${esc(b.cue.t)}</div>` : '';
  const pv = d.live && d.via === 'mux' ? `<div class='pv'><button class='btn sm block' type='button' id='pvBtn'>${pvOpen ? 'Hide preview' : 'Preview your stream'}</button><div class='player' id='pv' ${pvOpen ? '' : 'hidden'}></div></div>` : '';
  if (st === 'off') return `<div class='stat' id='stat'><div class='big'><span class='dot'></span>Not connected yet</div><p>Set up your camera below. Once it's on, you wait in the green room, where fans can't see you, until you're put on stage.</p>${cue}</div>`;
  if (st === 'soon') return `<div class='stat soon' id='stat'><div class='big'>You're on in&nbsp;<span class='gcd' data-to='${b.goingOn}'>${secsTo(b.goingOn)}</span></div><p>Start when it hits zero. Fans see you a few seconds after that.</p>${bt}${cue}</div>`;
  if (st === 'live') return `<div class='stat live' id='stat'><div class='big'><span class='dot'></span>Live on stage</div>
    <p>${b.goingOff ? `Handing off to ${esc(b.next)} in <span class='gcd' data-to='${b.goingOff}'>${secsTo(b.goingOff)}</span>. Keep going until it hits zero.` : b.until ? `Back to the main stage in <span class='gcd' data-to='${b.until}'>${secsTo(b.until)}</span>` : 'Everyone watching sees and hears you now.'}</p>${bt}${cue}${pv}</div>`;
  if (st === 'deck') return `<div class='stat deck' id='stat'><div class='big'><span class='dot'></span>On deck</div><p>You're up next. Keep your camera on: you'll get a countdown before you go on.</p>${bt}${cue}${pv}</div>`;
  return `<div class='stat wait' id='stat'><div class='big'><span class='dot'></span>In the green room</div><p>Your camera is on and fans can't see you yet. You'll get a countdown before you go on stage.</p>${bt}${cue}${pv}</div>`;
}
const TAGS = { room: 'Green room', deck: 'On deck', live: 'On stage', soon: '' };
function paintTag() {   // the big tag on the camera preview, for a guest going live from this page
  const el = document.getElementById('gtag'); if (!el || !me) return;
  const st = boothState(me), txt = st === 'soon' ? 'On in ' + secsTo(me.booth.goingOn) : TAGS[st] || '';
  el.textContent = txt; el.className = 'gtag ' + st; el.hidden = !txt;
}
setInterval(() => {   // the countdowns tick here; when one lands, the page moves on without waiting for the next check
  if (!isGuestPage()) return;
  const b = me.booth || {}, t = bnow();
  if (b.goingOn && t >= b.goingOn) { me.booth = { ...b, on: true, since: b.goingOn, goingOn: 0, deck: false }; paintStatus() }
  else if (b.goingOff && t >= b.goingOff) { me.booth = { ...b, on: false, goingOff: 0 }; paintStatus() }
  $$('.gcd[data-to]').forEach(n => { n.textContent = secsTo(+n.dataset.to) });
  paintTag();
}, 250);
function statusHtml(d) {
  if (d.cam && d.cam.role === 'guest' && !(d.show.status === 'ended' && d.rec && !d.live && !cam.live)) return guestStatus(d);
  if (d.show.status === 'ended' && d.rec && !d.live && !cam.live && !cam.connecting) {
    if (d.rec.parts) return `<div class='stat' id='stat' style='border-color:var(--ok)'><div class='big'>${ic('check')}Saved as a replay</div><p>${dur(d.rec.dur)} of your cam${d.rec.parts > 1 ? ' in ' + d.rec.parts + ' parts' : ''}. Fans with Keep the show or VIP can rewatch the night from your angle.</p></div>`;
    if (d.rec.busy) return `<div class='stat wait' id='stat'><div class='big'><span class='dot'></span>Saving your replay</div><p>Your recording is processing. Check back in a few minutes.</p></div>`;
  }
  const off = d.setting === 'off', vip = d.setting === 'vip', hidden = !d.cam.on;
  const note = hidden ? 'Manifest Texas has your cam hidden from fans right now.' : off ? 'Crowd cams are turned off for this show right now.' : vip ? 'Only VIP ticket holders can switch to crowd cams for this show.' : '';
  const N = note ? `<div class='note'>${esc(note)}</div>` : '';
  if (cam.live || cam.connecting) return `<div class='stat ${cam.live && !cam.note ? 'live' : 'wait'}' id='stat'><div class='big'><span class='dot'></span>${cam.connecting ? 'Connecting…' : cam.note ? esc(cam.note) : `You're live in the app`}</div>
    <p>${cam.live ? `${cam.watching} watching your cam now` : 'Starting your camera…'}</p>${N}</div>`;
  if (d.live) return `<div class='stat live' id='stat'><div class='big'><span class='dot'></span>You're live in the app</div>
    <p>${d.watching} watching your cam now${d.peak ? ' · peak ' + d.peak : ''}</p>${N}
    ${d.via === 'mux' ? `<div class='pv'><button class='btn sm block' type='button' id='pvBtn'>${pvOpen ? 'Hide preview' : 'Preview what fans see'}</button><div class='player' id='pv' ${pvOpen ? '' : 'hidden'}></div></div>` : ''}</div>`;
  if (os === 'web') return `<div class='stat' id='stat'><div class='big'><span class='dot'></span>Not live yet</div><p>Turn on your camera below, then tap Go live.</p>${N}</div>`;
  if (d.setup) return `<div class='stat wait' id='stat'><div class='big'><span class='dot'></span>Waiting for your camera</div>
    <p>Open ${esc(appFor().name)} and tap the red button to go live. This changes to You're live within about 15 seconds.</p>${N}</div>`;
  return `<div class='stat' id='stat'><div class='big'><span class='dot'></span>Not connected yet</div><p>Follow the 3 steps below. It takes about two minutes.</p>${N}</div>`;
}
function appStep() {
  const chips = (me.web ? [['ios', 'Moblin'], ['android', 'Larix'], ['other', 'Other app'], ['web', 'This phone']] : [['ios', 'iPhone'], ['android', 'Android'], ['other', 'Other app']])
    .map(([v, l]) => `<button type='button' data-os='${v}' class='${os === v ? 'on' : ''}' ${cam.live || cam.connecting ? 'disabled' : ''}>${l}</button>`).join('');
  const a = os === 'other' ? null : appFor();
  return `<section class='step'><h2><span class='n'>1</span>${os === 'web' ? 'How you go live' : 'Get the camera app'}</h2>
    <div class='os' role='tablist'>${chips}</div>
    ${a ? `<p><b>${esc(a.name)}</b>. ${esc(a.note)}</p>${a.get ? `<div class='acts'><a class='btn' href='${esc(a.get)}' target='_blank' rel='noopener'>Get ${esc(a.name)}</a></div>` : ''}`
      : `<p>Any app or camera that streams to a custom RTMP or SRT server works: Streamlabs, PRISM Live Studio, IRL Pro, OBS on a laptop with a camera and capture card, or cameras that go live on their own (DJI Osmo, GoPro, Insta360: pick RTMP in their app). Use the copy and paste setup in step 2. On cell signal, use the SRT link if your app has it.</p>`}</section>`;
}
function keyRows() {
  if (!links) return '';
  const masked = links.key.slice(0, 4) + '•'.repeat(12);
  return `<div class='kv'>
      <div><div style='min-width:0'><span>Server</span><code>${esc(links.server)}</code></div><div class='btns'><button class='btn' type='button' data-copy='server'>Copy</button></div></div>
      <div><div style='min-width:0'><span>Stream key</span><code>${esc(showKey ? links.key : masked)}</code></div><div class='btns'><button class='btn ghost' type='button' id='showKey'>${showKey ? 'Hide' : 'Show'}</button><button class='btn' type='button' data-copy='key'>Copy</button></div></div>
      <div><div style='min-width:0'><span>Full link (server and key together)</span><code>${esc(showKey ? links.url : links.server + '/' + masked)}</code></div><div class='btns'><button class='btn' type='button' data-copy='url'>Copy</button></div></div>
      ${links.srt ? `<div><div style='min-width:0'><span>SRT link (steadier on cell signal: Moblin, Larix, OBS, pro encoders)</span><code>${esc(showKey ? links.srt : links.srtHost + '?••••')}</code></div><div class='btns'><button class='btn' type='button' data-copy='srt'>Copy</button></div></div>` : ''}
    </div><div class='warnbox'>Your stream key works like a password. Don't post it or screenshot it.</div>`;
}
// The camera and sound controls for going live from this page (or the app).
function gearHtml() {
  const opt = (list, cur, none) => list.length ? list.map(d => `<option value='${esc(d.id)}' ${d.id === cur ? 'selected' : ''}>${esc(d.name)}</option>`).join('') : `<option value=''>${esc(none)}</option>`;
  const mic = cam.mics.find(m => m.id === cam.micId) || cam.mics[0];
  const kind = mic ? mic.kind : '';
  const note = kind === 'bt' ? 'Bluetooth mics sound like a phone call. Fine for talking, but plug in a wired mic or USB interface for music.'
    : kind === 'ext' ? 'Using your plugged-in mic or audio interface. Watch the green bar: keep it out of the red.'
    : 'Using the phone’s own mic. For a mixer or pro mic, plug in a USB or Lightning audio interface, then pick it here.';
  return `<div class='gear'>
      ${cam.zoom ? `<label>Zoom<input type='range' id='zoomR' min='${cam.zoom.min}' max='${cam.zoom.max}' step='${cam.zoom.step || 0.1}' value='${cam.zoom.value}'></label>` : ''}
      <label>Camera<select id='camSel'>${opt(cam.cams, cam.camId, 'Turn on your camera to pick one')}</select></label>
      <label>Microphone<select id='micSel'>${opt(cam.mics.map(m => ({ id: m.id, name: m.name + ' · ' + KIND_TXT[m.kind] })), mic ? mic.id : '', 'Turn on your camera to pick one')}</select></label>
      ${cam.stream ? `<p class='micnote${kind === 'bt' ? ' warn' : ''}'>${esc(note)}</p>` : ''}
      <label>Sound<div class='seg' role='radiogroup'>${Object.entries(SOUND).map(([k, v]) => `<button type='button' data-mode='${k}' class='${cam.mode === k ? 'on' : ''}'>${esc(v.label)}<small>${esc(v.sub)}</small></button>`).join('')}</div></label>
      <label>Picture<div class='seg' role='radiogroup'>${Object.entries(QUALITY).map(([k, v]) => `<button type='button' data-q='${k}' class='${cam.q === k ? 'on' : ''}'>${esc(v.label)}<small>${esc(v.sub)}</small></button>`).join('')}</div></label>
    </div>`;
}
function connectStep() {
  if (os === 'web') return `<section class='step'><h2><span class='n'>2</span>Camera and sound</h2>
    <div class='camprev${cam.facing === 'user' && !cam.camId ? ' mirror' : ''}'><video id='camv' playsinline muted autoplay></video>${cam.stream ? `<div class='lvl' id='lvl'><i></i></div>` : `<div class='camoff'>Camera is off</div>`}${cam.live ? `<span class='camlive'>Live</span>` : ''}${cam.live ? `<span class='sig' id='sig'>Checking signal…</span>` : ''}${cam.muted ? `<span class='muted'>MIC OFF</span>` : ''}${isGuestPage() ? `<span class='gtag' id='gtag' hidden></span>` : ''}</div>
    <div class='acts'>${cam.stream ? `<button class='btn' type='button' id='flipBtn'>↺ Flip</button><button class='btn${cam.muted ? ' live' : ''}' type='button' id='muteBtn'>${cam.muted ? ic('mic') + 'Turn mic on' : ic('mic') + 'Mute'}</button>${cam.torch ? `<button class='btn' type='button' id='torchBtn'>${cam.torchOn ? ic('torch') + 'Light off' : ic('torch') + 'Light'}</button>` : ''}` : `<button class='btn primary' type='button' id='camOnBtn'>Turn on camera</button>`}</div>
    ${gearHtml()}
    <p class='fine' style='margin-top:10px'>${cam.stream ? 'Changes apply right away, even while you are live.' : 'Plug in any mic or audio interface first, then turn on your camera. Allow the camera and microphone when your phone asks.'}</p></section>`;
  const deep = links && os !== 'other' ? (os === 'android' ? links.larix : links.moblin) : '';
  return `<section class='step'><h2><span class='n'>2</span>Connect your camera</h2>
    ${links ? (os === 'other' ? `<p>Paste these into your streaming app as a custom RTMP server.</p>`
        : `<p>Tap below. ${esc(appFor().name)} opens with your Manifest Live Cam filled in. If it asks, tap OK or Import.</p><div class='acts'><a class='btn primary' href='${esc(deep)}'>Open in ${esc(appFor().name)}</a><button class='btn' type='button' data-setupqr='${os === 'android' ? 'larix' : 'moblin'}'>QR code</button></div><p class='fine' style='margin-top:10px'>Nothing happened? Install the app from step 1 first, or use the copy and paste setup. Page open on a laptop? Tap <b>QR code</b> and scan it with your phone's camera.</p>`)
        + (os === 'other' ? keyRows() : `<details style='margin-top:10px'><summary class='small steel' style='cursor:pointer;font-weight:700'>Copy and paste setup</summary>${keyRows()}</details>`)
      : `<p>This makes your own private camera link for this show.</p><div class='acts'><button class='btn primary' type='button' id='setupBtn'>Set up my camera</button></div>`}
  </section>`;
}
const TIPS = `<li><b>Charge up.</b> Streaming drains a phone fast. Bring a power bank.</li>
      <li><b>Use 5G or LTE.</b> Venue Wi-Fi is usually slower than it looks.</li>
      <li><b>Hold it steady</b> at chest height or higher, and move slowly. Sideways or tall both work.</li>
      <li><b>Fans hear the main stage sound</b> unless they switch to your mic, so your mic is the crowd noise.</li>
      <li><b>Ask before filming anyone up close.</b> Skip anyone who says no.</li>`;
const GUEST_TIPS = `<li><b>Stay connected the whole time.</b> You wait in the green room, out of sight, and get a countdown before you go on.</li>
      <li><b>Real sound:</b> your mixer's booth or record out into a USB audio interface, plugged into the phone, gives fans the same mix as your speakers.</li>
      <li><b>Using Moblin?</b> Keep this page open on another phone, tablet or laptop so you can see your countdown and cues.</li>
      <li><b>Charge up</b> and use 5G or a strong Wi-Fi.</li>`;
function goStep() {
  if (isGuestPage()) return `<section class='step'><h2><span class='n'>3</span>Go live, then wait</h2>
    ${os === 'web' ? `<div class='acts'>${cam.live || cam.connecting ? `<button class='btn block' type='button' id='endBtn'>End my stream</button>` : `<button class='btn live block golive' type='button' id='goBtn'>Go live to the green room</button>`}</div>`
      : `<p>${esc(os === 'android' ? 'In Larix, tap the big round button.' : os === 'ios' ? 'In Moblin, check Manifest Live Cam is the stream picked, then tap Go live.' : 'Start streaming in your app.')} The box at the top says In the green room once you're connected.</p>`}
    <ul class='tips'>${GUEST_TIPS}</ul></section>`;
  if (os === 'web') return `<section class='step'><h2><span class='n'>3</span>Go live</h2>
    <div class='acts'>${cam.live || cam.connecting ? `<button class='btn block' type='button' id='endBtn'>End my cam</button>` : `<button class='btn live block golive' type='button' id='goBtn'>Go live</button>`}</div>
    <ul class='tips'>
      <li><b>Keep ${inApp() ? 'the app' : 'this page'} open.</b> The screen stays on while you are live. If you switch apps or lock your phone, your cam pauses and comes back when you return.</li>
      <li><b>Pro sound:</b> a mixer's record or booth out into a USB audio interface, plugged into the phone, gives fans the same mix as the speakers. Pick it under Microphone and choose Music.</li>
      <li><b>Watch the signal tag</b> on your preview while live. If it says Weak, switch Picture to Data saver.</li>
      ${TIPS}
    </ul></section>`;
  const how = os === 'android' ? 'In Larix, tap the big round button.' : os === 'ios' ? 'In Moblin, check Manifest Live Cam is the stream picked, then tap Go live.' : 'Start streaming in your app.';
  return `<section class='step'><h2><span class='n'>3</span>Go live</h2><p>${esc(how)} The box at the top of this page turns red when fans can see you.</p>
    <ul class='tips'>${TIPS}
      <li><b>Lost signal?</b> Just start again. Fans stay on your cam for a minute while you reconnect.</li>
      <li><b>Your cam is recorded.</b> After the show it becomes a replay fans can rewatch with Keep the show or VIP.</li>
    </ul></section>`;
}
function refStep(d) {
  return `<section class='step'><h2>${d.cam.role === 'guest' ? 'Your ticket link' : 'Your fan link'}</h2><p>Share it on your socials. Tickets bought through it are credited to you.</p>
    <div class='reflink'>${esc(d.refLink)}</div>
    <div class='acts'><button class='btn primary' type='button' id='shareRef'>Share</button><button class='btn' type='button' id='copyRef'>Copy</button></div>
    <div class='nums'><div><b>${d.clicks}</b><span>Link taps</span></div><div><b>${d.tickets}</b><span>Tickets</span></div><div><b>${d.peak}</b><span>Peak watching</span></div></div></section>`;
}
function render() {
  const d = me, s = d.show, name = billing(s)[0];
  document.title = `${d.cam.role === 'guest' ? 'Green room' : 'Creator cam'} · ${name}`;
  if (pvTear) { try { pvTear() } catch { } pvTear = null; pvId = '' }
  box.innerHTML = `<p class='kick'>${d.cam.role === 'guest' ? 'Green room' : 'Creator cam'} · ${esc(d.cam.name)}${d.cam.angle && d.cam.role !== 'guest' ? ' · ' + esc(d.cam.angle) : ''}</p>
    <div class='show${s.poster ? '' : ' noposter'}'><div class='poster' id='poster'></div><div style='min-width:0'><h1>${esc(name)}</h1>
      <div class='sub'>${esc([billing(s)[1], [s.venue, s.city].filter(Boolean).join(', ')].filter(Boolean).join(' · '))}${s.startsAt ? '<br>' + esc(day(s.startsAt)) : ''}</div></div></div>
    <div id='statWrap'>${statusHtml(d)}</div>${appStep()}${connectStep()}${goStep()}${refStep(d)}
    <p class='fine cfoot'>Keep this page private: it logs you in as ${esc(d.cam.name)}. To open it fast next time, add it to your home screen, then tap Creator cam in the Manifest Live app.</p>`;
  if (s.poster) $('#poster').style.backgroundImage = 'url(' + JSON.stringify(s.poster) + ')';
  wire();
}
let gSig = '';
function paintStatus() {
  const w = $('#statWrap'); if (!w) return;
  if (isGuestPage()) {   // a guest: redraw only when where they stand changes (an open preview stays put)
    const b = me.booth || {}, sig = JSON.stringify([boothState(me), b.cue, b.goingOn, b.goingOff, b.until, b.next, me.baton, me.live, me.via, cam.live, cam.connecting]);
    if (sig === gSig && w.firstElementChild) return;
    gSig = sig;
    if (pvTear) { try { pvTear() } catch { } pvTear = null; pvId = '' }
    w.innerHTML = statusHtml(me); wirePreview(); return;
  }
  const pv = $('#pv');
  const keep = pvOpen && pv && pvTear && me.live && me.src && me.src.playbackId === pvId && !cam.live;
  if (keep) {
    const p = $('#stat p'); if (p) p.textContent = `${me.watching} watching your cam now${me.peak ? ' · peak ' + me.peak : ''}`;
    return;
  }
  if (pvTear) { try { pvTear() } catch { } pvTear = null; pvId = '' }
  w.innerHTML = statusHtml(me);
  wirePreview();
}
function wirePreview() {
  const b = $('#pvBtn'); if (!b) return;
  b.addEventListener('click', () => { pvOpen = !pvOpen; if (!pvOpen && pvTear) { try { pvTear() } catch { } pvTear = null; pvId = '' } paintStatus(); });
  if (pvOpen && me.src && !pvTear) {
    const el = $('#pv'); el.hidden = false; pvId = me.src.playbackId;
    mount(el, me.src, { title: 'Your cam' }).then(t => { pvTear = t }).catch(e => { el.innerHTML = `<div class='empty'>${esc(e.message)}</div>` });
  }
}
function wire() {
  wirePreview();
  showPreview();
  $$('[data-os]').forEach(b => b.addEventListener('click', () => { if (cam.live || cam.connecting) return; os = b.dataset.os; store.set('mtl:creator:os', os); if (os !== 'web') camOff(); render() }));
  const sb = $('#setupBtn');
  if (sb) sb.addEventListener('click', async () => {
    busy(sb, true, 'Making your camera link…');
    try { links = await api('/api/creator', { a: 'setup', k }); me.setup = true; render(); toast('Your camera link is ready') }
    catch (e) { toast(e.message, true); busy(sb, false) }
  });
  const sk = $('#showKey'); if (sk) sk.addEventListener('click', () => { showKey = !showKey; render() });
  $$('[data-setupqr]').forEach(b => b.addEventListener('click', () => import('/assets/setupqr.js').then(m => m.setupQR(b.dataset.setupqr, links && (b.dataset.setupqr === 'larix' ? links.larix : links.moblin), 'creator-cam')).catch(() => toast('The QR code could not load. Try again.', true))));
  $$('[data-copy]').forEach(b => b.addEventListener('click', () => copy(links[b.dataset.copy], b.dataset.copy === 'server' ? 'Server copied' : b.dataset.copy === 'key' ? 'Stream key copied' : b.dataset.copy === 'srt' ? 'SRT link copied' : 'Link copied')));
  $('#shareRef').addEventListener('click', () => share(`${billing(me.show)[0]} live on Manifest Texas`, me.refLink));
  $('#copyRef').addEventListener('click', () => copy(me.refLink, 'Fan link copied'));
  const on = $('#camOnBtn'); if (on) on.addEventListener('click', async () => { busy(on, true, 'Starting camera…'); try { await camOn(); render() } catch (e) { toast(e.message, true); busy(on, false) } });
  const fl = $('#flipBtn'); if (fl) fl.addEventListener('click', flip);
  const cs = $('#camSel'); if (cs) cs.addEventListener('change', () => { if (!cs.value) return; cam.camId = cs.value; store.set('mtl:cam:vid', cam.camId); switchVideo() });
  const ms = $('#micSel'); if (ms) ms.addEventListener('change', () => { if (!ms.value) return; cam.micId = ms.value; store.set('mtl:cam:mic', cam.micId); switchAudio() });
  $$('[data-mode]').forEach(b => b.addEventListener('click', () => { if (cam.mode === b.dataset.mode) return; cam.mode = b.dataset.mode; store.set('mtl:cam:mode', cam.mode); cam.stream ? switchAudio() : render() }));
  $$('[data-q]').forEach(b => b.addEventListener('click', () => { if (cam.q === b.dataset.q) return; cam.q = b.dataset.q; store.set('mtl:cam:q', cam.q); applyQuality() }));
  const mb = $('#muteBtn'); if (mb) mb.addEventListener('click', () => { cam.muted = !cam.muted; applyMute(); nat('haptic'); render(); toast(cam.muted ? 'Mic off: fans hear nothing from your cam' : 'Mic on') });
  const tb = $('#torchBtn'); if (tb) tb.addEventListener('click', async () => {
    const v = cam.stream && cam.stream.getVideoTracks()[0]; if (!v) return;
    try { await v.applyConstraints({ advanced: [{ torch: !cam.torchOn }] }); cam.torchOn = !cam.torchOn } catch { toast('The light is not available on this camera.', true) }
    render();
  });
  const zr = $('#zoomR'); if (zr) zr.addEventListener('input', () => {
    const v = cam.stream && cam.stream.getVideoTracks()[0]; if (!v || !cam.zoom) return;
    cam.zoom.value = +zr.value; v.applyConstraints({ advanced: [{ zoom: cam.zoom.value }] }).catch(() => { });
  });
  paintSig();
  const go = $('#goBtn'); if (go) go.addEventListener('click', goLive);
  const end = $('#endBtn'); if (end) end.addEventListener('click', endLive);
}

/* ---------- the in-app camera ---------- */
const VIDEO = () => {
  const q = Q(), v = { width: { ideal: q.w }, height: { ideal: q.h }, frameRate: { ideal: 30, max: 30 } };
  if (cam.camId) v.deviceId = { exact: cam.camId }; else v.facingMode = { ideal: cam.facing };
  return v;
};
const AUDIO = () => {
  const music = cam.mode !== 'voice';
  const a = music ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 2 }, sampleRate: { ideal: 48000 } }
    : { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: { ideal: 1 } };
  if (cam.micId) a.deviceId = { exact: cam.micId };
  return a;
};
const camErr = e => new Error(e && e.name === 'NotAllowedError'
  ? (inApp() ? 'Camera or microphone is off for Manifest Live. Turn them on in your phone Settings under Manifest Live, then try again.' : 'Camera or microphone is blocked. Allow them for this site in your browser settings, then try again.')
  : e && e.name === 'NotFoundError' ? 'No camera was found on this device.'
  : e && e.name === 'OverconstrainedError' ? 'That camera or mic is not available anymore. Pick another one.'
  : 'Your camera could not start. Close other camera apps and try again.');
function showPreview() { const v = $('#camv'); if (v && cam.stream && v.srcObject !== cam.stream) { v.srcObject = cam.stream; v.play().catch(() => { }) } }
// Every camera lens and microphone on this device (names show once the camera is allowed).
async function listDevices() {
  try {
    const all = await navigator.mediaDevices.enumerateDevices();
    cam.cams = all.filter(d => d.kind === 'videoinput' && d.deviceId).map((d, i) => ({ id: d.deviceId, name: d.label || 'Camera ' + (i + 1) }));
    cam.mics = all.filter(d => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications').map((d, i) => ({ id: d.deviceId, name: d.label || 'Microphone ' + (i + 1), kind: micKind(d.label) }));
    const a = cam.stream && cam.stream.getAudioTracks()[0], v = cam.stream && cam.stream.getVideoTracks()[0];
    const as = a && a.getSettings ? a.getSettings() : {}, vs = v && v.getSettings ? v.getSettings() : {};
    if (as.deviceId && cam.mics.some(m => m.id === as.deviceId)) cam.micId = as.deviceId;
    if (vs.deviceId && cam.camId && cam.cams.some(c => c.id === vs.deviceId)) cam.camId = vs.deviceId;
  } catch { }
}
// Zoom and the flashlight, where the phone and browser allow them.
function readCaps() {
  const v = cam.stream && cam.stream.getVideoTracks()[0];
  cam.zoom = null; cam.torch = false; cam.torchOn = false;
  try {
    const c = v && v.getCapabilities ? v.getCapabilities() : {}, st = v.getSettings ? v.getSettings() : {};
    if (c.zoom && c.zoom.max > c.zoom.min) cam.zoom = { min: c.zoom.min, max: Math.min(c.zoom.max, 10), step: c.zoom.step || 0.1, value: st.zoom || c.zoom.min };
    cam.torch = !!c.torch;
  } catch { }
}
async function camOn() {
  if (cam.stream && cam.stream.getVideoTracks().some(t => t.readyState === 'live')) return cam.stream;
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) throw new Error('This browser cannot use the camera. Open this link in Safari or Chrome, or in the Manifest Live app.');
  try { cam.stream = await navigator.mediaDevices.getUserMedia({ video: VIDEO(), audio: AUDIO() }) }
  catch (e) {
    // A saved camera or mic that is unplugged now: fall back to the phone's own.
    if (e && (e.name === 'OverconstrainedError' || e.name === 'NotFoundError') && (cam.camId || cam.micId)) {
      cam.camId = ''; cam.micId = '';
      try { cam.stream = await navigator.mediaDevices.getUserMedia({ video: VIDEO(), audio: AUDIO() }) } catch (e2) { throw camErr(e2) }
    } else throw camErr(e);
  }
  for (const t of cam.stream.getTracks()) t.addEventListener('ended', onTrackEnded);
  applyMute();
  await listDevices();
  readCaps();
  meterOn();
  showPreview();
  return cam.stream;
}
function camOff() { meterOff(); if (cam.stream) { cam.stream.getTracks().forEach(t => t.stop()); cam.stream = null } }
const sender = kind => cam.pub && cam.pub.pc.getSenders().find(x => x.track && x.track.kind === kind);
// Swap the camera without dropping the stream.
async function switchVideo() {
  if (!cam.stream) return render();
  const old = cam.stream.getVideoTracks()[0];
  if (old) old.stop();
  try {
    let nv;
    try { nv = (await navigator.mediaDevices.getUserMedia({ video: VIDEO() })).getVideoTracks()[0] }
    catch (e) { if (!cam.camId) throw e; cam.camId = ''; nv = (await navigator.mediaDevices.getUserMedia({ video: VIDEO() })).getVideoTracks()[0] }
    nv.addEventListener('ended', onTrackEnded);
    cam.stream = new MediaStream([nv, ...cam.stream.getAudioTracks()]);
    const s = sender('video'); if (s) await s.replaceTrack(nv);
    readCaps();
  } catch (e) { toast(camErr(e).message, true) }
  render();
}
// Swap the microphone or the sound mode without dropping the stream.
async function switchAudio() {
  if (!cam.stream) return render();
  const old = cam.stream.getAudioTracks()[0];
  try {
    if (old) old.stop();
    let na;
    try { na = (await navigator.mediaDevices.getUserMedia({ audio: AUDIO() })).getAudioTracks()[0] }
    catch (e) { if (!cam.micId) throw e; cam.micId = ''; na = (await navigator.mediaDevices.getUserMedia({ audio: AUDIO() })).getAudioTracks()[0] }
    na.addEventListener('ended', onTrackEnded);
    cam.stream = new MediaStream([...cam.stream.getVideoTracks(), na]);
    const s = sender('audio'); if (s) await s.replaceTrack(na);
    applyMute();
    if (cam.pub) await setBitrates(cam.pub.pc, { kbps: Q().kbps, audioKbps: audioKbps() });
    await listDevices();
    meterOn();
  } catch (e) { toast(camErr(e).message, true) }
  render();
}
async function applyQuality() {
  const v = cam.stream && cam.stream.getVideoTracks()[0], q = Q();
  if (v) { try { await v.applyConstraints({ width: { ideal: q.w }, height: { ideal: q.h }, frameRate: { ideal: 30, max: 30 } }) } catch { } }
  if (cam.pub) await setBitrates(cam.pub.pc, { kbps: q.kbps, audioKbps: audioKbps() });
  render();
}
function applyMute() { const a = cam.stream && cam.stream.getAudioTracks()[0]; if (a) a.enabled = !cam.muted }
async function flip() {
  cam.facing = cam.facing === 'environment' ? 'user' : 'environment';
  cam.camId = ''; store.del('mtl:cam:vid');
  return switchVideo();
}

/* ---------- the mic level bar: green while it is working, red when it is too loud ---------- */
const meter = { ctx: null, src: null, an: null, raf: 0, buf: null, shown: 0 };
function meterOn() {
  meterOff(true);
  const t = cam.stream && cam.stream.getAudioTracks()[0];
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!t || !AC) return;
  try {
    meter.ctx = meter.ctx || new AC();
    if (meter.ctx.state === 'suspended') meter.ctx.resume().catch(() => { });
    meter.src = meter.ctx.createMediaStreamSource(new MediaStream([t]));
    meter.an = meter.ctx.createAnalyser(); meter.an.fftSize = 1024;
    meter.buf = new Float32Array(meter.an.fftSize);
    meter.src.connect(meter.an);
    const tick = () => {
      if (!meter.an) return;
      meter.an.getFloatTimeDomainData(meter.buf);
      let peak = 0, sum = 0;
      for (const x of meter.buf) { const a = Math.abs(x); if (a > peak) peak = a; sum += x * x }
      const db = 20 * Math.log10(Math.sqrt(sum / meter.buf.length) || 1e-6);
      const pct = cam.muted ? 0 : Math.max(0, Math.min(100, (db + 60) * 100 / 60));
      meter.shown = Math.max(pct, meter.shown * 0.85);
      const el = document.getElementById('lvl');
      if (el) { el.firstChild.style.width = meter.shown.toFixed(0) + '%'; el.classList.toggle('hot', peak > 0.97 && !cam.muted) }
      meter.raf = requestAnimationFrame(tick);
    };
    tick();
  } catch { }
}
function meterOff(keepCtx) {
  cancelAnimationFrame(meter.raf);
  try { if (meter.src) meter.src.disconnect() } catch { }
  meter.src = null; meter.an = null;
  if (!keepCtx && meter.ctx) { meter.ctx.close().catch(() => { }); meter.ctx = null }
}

/* ---------- signal: how well the stream is getting out ---------- */
let statsT = null, lastOut = null, weakN = 0;
async function readStats() {
  const p = cam.pub; if (!p) return;
  let bytes = 0, ts = 0, loss = null, rtt = null;
  try {
    (await p.pc.getStats()).forEach(r => {
      if (r.type === 'outbound-rtp' && r.kind === 'video') { bytes += r.bytesSent || 0; ts = r.timestamp }
      if (r.type === 'remote-inbound-rtp' && r.kind === 'video') { if (r.fractionLost != null) loss = r.fractionLost; if (r.roundTripTime != null) rtt = r.roundTripTime }
      if (r.type === 'candidate-pair' && r.nominated && r.currentRoundTripTime != null && rtt == null) rtt = r.currentRoundTripTime;
    });
  } catch { return }
  let kbps = 0;
  if (lastOut && ts > lastOut.ts) kbps = Math.round((bytes - lastOut.bytes) * 8 / (ts - lastOut.ts));
  lastOut = { bytes, ts };
  // The first seconds of any stream ramp up from a low speed, so speed only counts after that.
  const want = Q().kbps, warm = Date.now() - statsAt > 15000;
  if (!warm) kbps = kbps || 0;
  const slow = f => warm && kbps > 0 && kbps < want * f;
  const weak = slow(0.3) || (loss != null && loss > 0.08) || (rtt != null && rtt > 0.7);
  const fair = !weak && (slow(0.6) || (loss != null && loss > 0.03) || (rtt != null && rtt > 0.35));
  cam.sig = { kbps, level: weak ? 'weak' : fair ? 'ok' : 'strong' };
  paintSig();
  if (weak) { weakN++; if (weakN === 4 && cam.q !== 'sd') toast('Weak signal. Switch Picture to Data saver to keep your cam smooth.', true) } else weakN = 0;
}
function paintSig() {
  const el = document.getElementById('sig'); if (!el || !cam.sig) return;
  const { kbps, level } = cam.sig;
  el.className = 'sig ' + level;
  el.textContent = (level === 'weak' ? 'Weak signal' : level === 'ok' ? 'OK signal' : 'Strong signal') + (kbps ? ' · ' + (kbps >= 1000 ? (kbps / 1000).toFixed(1) + ' Mbps' : kbps + ' kbps') : '');
}
let statsAt = 0;
function statsOn() { clearInterval(statsT); lastOut = null; weakN = 0; statsAt = Date.now(); statsT = setInterval(readStats, 2500) }
function statsOff() { clearInterval(statsT); statsT = null; cam.sig = null }
// Keep the screen on while live: the app does it natively, browsers with a wake lock.
function awake(on) { if (inApp()) nat('awake', { on: !!on }); else if (on) lockScreen(); else if (cam.lock) { cam.lock.release().catch(() => { }); cam.lock = null } }
async function startPub() {
  if (cam.pub) { cam.pub.stop(); cam.pub = null }
  const p = await publishWhip(cam.whip, cam.stream, { kbps: Q().kbps, audioKbps: audioKbps() });
  cam.pub = p;
  statsOn();
  p.pc.addEventListener('connectionstatechange', () => {
    if (cam.pub !== p || !cam.live || cam.ending) return;
    const st = p.pc.connectionState;
    if (st === 'connected') { if (cam.note) { cam.note = ''; paintStatus() } }
    else if (st === 'failed') reconnectSoon();
    else if (st === 'disconnected') setTimeout(() => { if (cam.pub === p && ['disconnected', 'failed'].includes(p.pc.connectionState)) reconnectSoon() }, 5000);
  });
}
let rT = null;
function reconnectSoon() {
  if (rT || !cam.live || cam.ending) return;
  cam.note = 'Reconnecting…'; paintStatus();
  rT = setTimeout(async () => {
    rT = null;
    if (!cam.live || cam.ending || document.hidden) return;
    try { await camOn(); await startPub(); cam.retry = 0; cam.note = ''; paintStatus(); showPreview(); beat() }
    catch { cam.retry++; reconnectSoon() }
  }, Math.min(15000, 1500 * Math.pow(2, cam.retry)));
}
function onTrackEnded() { if (cam.live && !cam.ending && !document.hidden) reconnectSoon() }
async function lockScreen() {
  try { if ('wakeLock' in navigator && !cam.lock && !document.hidden && cam.live) { cam.lock = await navigator.wakeLock.request('screen'); cam.lock.addEventListener('release', () => { cam.lock = null }) } } catch { }
}
function snap() {
  const v = $('#camv'); if (!v || !v.videoWidth) return '';
  try { const w = 300, h = Math.round(v.videoHeight * w / v.videoWidth), c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(v, 0, 0, w, h); return c.toDataURL('image/jpeg', 0.6) } catch { return '' }
}
async function beat() {
  if (!cam.live) return;
  const body = { a: 'beat', k, on: true };
  if (cam.n++ % 2 === 0) { const t = snap(); if (t) body.thumb = t }
  try {
    const r = await api('/api/creator', body);
    cam.watching = r.watching;
    const p = $('#stat.live p'); if (p) p.textContent = `${cam.watching} watching your cam now`;
  } catch (e) { if (e.status === 404 || e.status === 409) { await endLive(true); toast(e.message, true) } }
}
async function goLive() {
  cam.ending = false; cam.connecting = true; cam.note = ''; render();
  try {
    await camOn();
    if (!cam.whip) cam.whip = (await api('/api/creator', { a: 'webcam', k })).whip;
    await startPub();
    cam.live = true; cam.connecting = false; cam.retry = 0; cam.n = 0;
    clearInterval(cam.beatT); cam.beatT = setInterval(beat, 8000); beat();
    awake(true);
    toast(`You're live`);
  } catch (e) {
    cam.connecting = false; cam.whip = '';
    if (cam.pub) { cam.pub.stop(); cam.pub = null }
    toast(e.message, true);
  }
  render();
}
async function endLive(quiet) {
  cam.ending = true; cam.live = false; cam.connecting = false; cam.note = '';
  clearInterval(cam.beatT); cam.beatT = null; clearTimeout(rT); rT = null;
  if (cam.pub) { cam.pub.stop(); cam.pub = null }
  statsOff(); awake(false);
  camOff();
  if (me && me.via === 'web') { me.live = false; me.via = ''; me.src = null; me.watching = 0 }
  api('/api/creator', { a: 'beat', k, on: false }).catch(() => { });
  if (quiet !== true) toast('Your cam is off');
  render();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !cam.live) return;
  awake(true);
  const dead = !cam.stream || cam.stream.getVideoTracks().every(t => t.readyState !== 'live');
  if (dead || !cam.pub || ['failed', 'disconnected', 'closed'].includes(cam.pub.pc.connectionState)) { cam.retry = 0; reconnectSoon() }
  else beat();
});
window.addEventListener('pagehide', () => {
  if (!cam.live) return;
  try { navigator.sendBeacon('/api/creator', JSON.stringify({ a: 'beat', k, on: false })) } catch { }
  if (cam.pub) cam.pub.stop();
});

/* ---------- loading ---------- */
async function load(first) {
  try {
    const d = await api('/api/creator', { a: 'me', k });
    const was = me;
    me = d;
    if (d.booth && d.booth.now) boff = d.booth.now - Date.now();
    // In the Manifest Live app, the app itself is the camera: no extra app needed.
    if (!os || (os === 'web' && !d.web)) os = inApp() && d.web ? 'web' : isAndroid ? 'android' : 'ios';
    if (first) { saveCam(d); render(); if (d.setup) api('/api/creator', { a: 'setup', k }).then(r => { links = r; render() }).catch(() => { }) }
    else if (was && (was.setup !== d.setup || was.setting !== d.setting || was.cam.on !== d.cam.on || was.web !== d.web)) render();
    else {
      paintStatus(); paintTag();
      const n = $$('.nums b'); if (n.length === 3) { n[0].textContent = d.clicks; n[1].textContent = d.tickets; n[2].textContent = d.peak }
    }
    if (d.live && was && !was.live && !cam.live) toast(`You're live in the app`);
  } catch (e) {
    if (e.status === 404) {
      if (cam.live) await endLive(true);
      const id = Object.entries(savedCams()).find(([, v]) => v.k === k);
      if (id) forget(id[0]);
      box.innerHTML = `<div class='empty'>${esc(e.message)}</div>`;
    } else if (first) {
      box.innerHTML = `<div class='empty'>${esc(e.message)} <button class='btn sm' id='again' type='button'>Try again</button></div>`;
      $('#again').addEventListener('click', () => load(true));
    }
  }
}
function pickSaved() {
  const all = Object.entries(savedCams()).sort((a, b) => String(b[1].startsAt || '').localeCompare(String(a[1].startsAt || '')));
  if (all.length === 1) { k = all[0][1].k; return true }
  if (!all.length) { box.innerHTML = `<div class='empty'>Open the link from your creator cam invite to get started. Lost it? Ask Manifest Texas to send it again.</div>`; return false }
  box.innerHTML = `<p class='kick'>Your creator cams</p><div class='saved'>${all.map(([id, v]) => `<a class='btn block' href='/creator?k=${encodeURIComponent(v.k)}'>${esc(v.artist || 'Show')}${v.startsAt ? ' · ' + esc(new Date(v.startsAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })) : ''}</a>`).join('')}</div>`;
  return false;
}
if (k || pickSaved()) {
  load(true);
  every(8000, () => me && !isGuestPage() && load());   // never two at once, and slower on a weak signal so the video upload gets the bandwidth
  every(2500, () => me && isGuestPage() && load(), 2);   // a green room guest: their countdown and cues come quickly
  document.addEventListener('visibilitychange', () => { if (!document.hidden && me) load() });
}
