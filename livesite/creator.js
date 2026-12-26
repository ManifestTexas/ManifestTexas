// The creator cam page (/creator?k=KEY): a content creator opens the link from their invite on the phone they will film with.
// The same page is a green room guest's booth (a DJ, a co-host, a competition finalist): they go live from it and wait out of
// sight until the host puts them on stage. It shows where they stand (green room, on deck, a countdown, live on stage), the
// host's cues, and a competition's baton track.
// Two ways to go live: right from this page with no app (This phone), or with a camera app (Moblin, Larix, or any RTMP app).
// Where they stand stays pinned on top, one step is open at a time, and the bar at the bottom holds the one thing to do next.
// It saves them on this phone (and in the Manifest Live app), shows when they are live and how many are watching,
// and gives them a fan link that credits ticket sales to them.
import { $, $$, api, esc, toast, copy, share, store, busy, every, billing, ask, VIP } from '/assets/common.js';
import { showTime } from '/assets/time.js';
import { mount, publishWhip, setBitrates } from '/assets/whep.js';

const box = $('#cr');
const qs = new URLSearchParams(location.search);
const COOKIE = 'mtl_cam';
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isAndroid = /android/i.test(navigator.userAgent);
const own = isIOS || isAndroid ? 'This phone' : 'This computer';
// guest: what a DJ in the green room reads about it. note: what someone filming from the crowd reads
const APPS = {
  web: { name: own, guest: 'Nothing to install. Your camera and sound go live from this page. It isn’t recorded.', note: 'Nothing to install: your camera goes live from this page. It isn’t recorded, so it won’t become a replay.' },
  ios: { name: 'Moblin', get: 'https://apps.apple.com/app/moblin/id6466745933', guest: 'A free iPhone app with more controls. What you play is recorded.', note: 'A free iPhone app. No time limit, no logo on your video, and your cam can become a replay.' },
  android: { name: 'Larix Broadcaster', get: 'https://play.google.com/store/apps/details?id=com.wmspanel.larix_broadcaster', guest: 'For Android. The free one adds its logo after 30 minutes and stops at an hour. What you play is recorded.', note: 'For Android. The free one adds its logo after 30 minutes and stops at an hour, then you tap the button again. Your cam can become a replay.' },
  other: { name: 'Another app', guest: 'OBS on a computer, or anything that streams to a custom server.', note: 'OBS, Streamlabs, PRISM, IRL Pro, or a camera that goes live on its own (DJI Osmo, GoPro, Insta360).' }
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
const KIND_TXT = { bt: 'Bluetooth', ext: 'plugged in', phone: 'built in' };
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
  const v = { k, artist: billing(d.show)[0], startsAt: d.show.startsAt, name: d.cam.name, ...(d.cam.role === 'guest' ? { booth: 1 } : {}) };   // booth: Tickets says "your booth", not "your cam"
  store.set('mtl:creator:' + d.cam.id, v);
  try { const all = savedCams(); all[d.cam.id] = v; const s = enc(JSON.stringify(all)); if (s.length < 3500) document.cookie = `${COOKIE}=${s}; path=/; max-age=31536000; SameSite=Lax; Secure` } catch { }
}
function forget(id) {
  store.del('mtl:creator:' + id);
  try { const all = savedCams(); delete all[id]; document.cookie = `${COOKIE}=${enc(JSON.stringify(all))}; path=/; max-age=31536000; SameSite=Lax; Secure` } catch { }
}

/* ---------- drawing ---------- */
const appFor = () => APPS[os === 'android' ? 'android' : os === 'web' ? 'web' : 'ios'];
const dur = sec => { sec = Math.round(sec || 0); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60); return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${Math.max(1, m)} min` };
// a green room guest: not connected, in the green room, on deck, counting down, live on stage
let boff = 0;
const isGuestPage = () => !!(me && me.cam && me.cam.role === 'guest');
const bnow = () => Date.now() + boff;
const onStage = () => isGuestPage() && !!(me.booth || {}).on && me.show.status === 'live';   // the stage is theirs, camera or no camera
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
  if (!bt.done) return `<p class='gbaton'>The crowd is picking the baton track: ${bt.opts.map(esc).join(', ')}</p>`;
  return bt.track ? `<p class='gbaton'>${bt.role === 'land' ? 'Land your set on' : 'Open your set with'} <b>${esc(bt.track)}</b></p>` : '';
}
// on stage during the show, and off it again: that was their set. Kept on this phone, so a reload knows it too
const setKey = () => 'mtl:booth:' + me.cam.id, played = () => isGuestPage() && !!store.get(setKey()) && boothState(me) === 'room';
function noteSet() { if (isGuestPage() && me.show.status === 'live' && boothState(me) === 'live' && !store.get(setKey())) store.set(setKey(), Date.now()) }
// they've played and their camera is off, or the show is over: there's nothing left to set up. back: they tapped Go back on camera (the host may want them again)
let back = false;
const isOver = () => me.show.status === 'ended', finished = () => isGuestPage() && (isOver() ? !cam.live : me.show.status === 'live' && !!store.get(setKey()) && boothState(me) === 'off' && !back && !cam.stream && !cam.connecting && !onStage());
const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'), toComp = (t, cls = '') => me.comp ? `<div class='cpgo' style='margin-top:14px'><a class='btn ${cls}' href='/compete/${encodeURIComponent(me.show.slug)}#k=${encodeURIComponent(k)}'>${t}</a></div>` : '';
const stat = (cls, h, p, more = '') => `<div class='bstat ${cls}' id='stat'><div class='wrap'><h2>${h}</h2><p>${p}</p>${more}</div></div>`;
const preview = (on, label) => on ? `<div class='pv'><button class='btn sm' type='button' id='pvBtn'>${pvOpen ? 'Hide the preview' : label}</button><div class='player' id='pv' ${pvOpen ? '' : 'hidden'}></div></div>` : '';
function guestStatus(d) {
  const b = d.booth || {}, st = boothState(d), bt = batonHtml(d, st), over = d.show.status === 'ended', secs = at => `<span class='gcd' data-to='${at}'>${secsTo(at)}</span>`;
  const cue = b.cue ? `<p class='gcue'><span>From the host</span>${esc(b.cue.t)}</p>` : '', more = bt + cue + preview(d.live && d.via === 'mux', 'See your stream');
  if (cam.live && cam.note) return stat('wait', esc(cam.note), 'Your signal dropped. Stay on this page: it comes back by itself.', cue);
  if (over) return stat('', 'Thanks for playing', st === 'off' ? 'The show is over. You can close this page.' : 'The show is over. Fans can’t see you, so end your stream when you’re ready.', cue + toComp('See how it came out', 'primary'));
  if (finished()) return stat('', 'Thanks for playing', `Your set is done. You can close this page.${d.comp ? ' Once the winner is named, how you did is on the competition’s page.' : ''}`, cue + toComp('The competition’s page'));
  if (st === 'off' && onStage()) return stat('wait', cam.connecting ? 'Connecting…' : 'You’re on stage, with no picture', `${cam.stream ? 'Tap Go back on stage' : 'Turn your camera on'}: everyone watching sees and hears you ${cam.stream ? 'straight away' : 'as soon as you’re back'}.`, cue);
  if (st === 'off' && os !== 'web' && links) return stat('wait', 'Waiting for your camera', `Go live in ${os === 'other' ? 'your app' : esc(appFor().name)}, and this changes within about 15 seconds. You wait in the green room until you’re put on.`, cue);
  if (st === 'off' && cam.stream && !cam.connecting) return stat('', 'Your camera is on', 'Only you can see it. Next, go to the green room: fans can’t see you there, and you wait until you’re put on stage.', cue);
  if (st === 'off') return stat('', cam.connecting ? 'Connecting…' : 'Your camera is off', 'Set it up below. Once it’s on you wait in the green room, where fans can’t see you, until you’re put on stage.', cue);
  if (st === 'soon') return stat('soon', `You’re on in ${secs(b.goingOn)}`, 'Start when it hits zero. Fans see you a few seconds after that.', bt + cue);
  if (st === 'live') return stat('live', `<span class='pill live'>Live</span>You’re on stage`, b.goingOff ? `Handing over to ${esc(b.next)} in ${secs(b.goingOff)}. Keep going until it hits zero.` : b.until ? `Back to the main stage in ${secs(b.until)}.` : 'Everyone watching sees and hears you.', more);
  if (st === 'deck') return stat('deck', 'You’re next', 'Keep your camera on. You get a countdown before you go on.', more);
  if (played()) return stat('', 'That’s your set', 'You’re off stage and fans can’t see you. End your stream when you’re ready.', more);
  return stat('room', 'In the green room', 'Your camera is on, and fans can’t see you. You get a countdown before you go on.', more);
}
const TAGS = { room: 'Green room', deck: 'You’re next', live: 'On stage', soon: '' };
function paintTag() {   // the tag on the camera picture, for a guest going live from this page
  const el = document.getElementById('gtag'); if (!el || !me) return;
  const st = boothState(me), over = me.show.status === 'ended', txt = over ? st === 'off' ? '' : 'Off stage' : st === 'soon' ? 'On in ' + secsTo(me.booth.goingOn) : played() ? 'Off stage' : TAGS[st] || '';
  el.textContent = txt; el.className = 'gtag ' + (over ? '' : st); el.hidden = !txt;
}
setInterval(() => {   // the countdowns tick here; when one lands, the page moves on without waiting for the next check
  if (!isGuestPage()) return;
  const b = me.booth || {}, t = bnow();
  if (b.goingOn && t >= b.goingOn) { me.booth = { ...b, on: true, since: b.goingOn, goingOn: 0, deck: false }; paintStatus() }
  else if (b.goingOff && t >= b.goingOff) { me.booth = { ...b, on: false, goingOff: 0 }; paintStatus() }
  $$('.gcd[data-to]').forEach(n => { n.textContent = secsTo(+n.dataset.to) });
  paintTag();
}, 250);
const seen = d => `${d.watching} watching your cam now${d.peak ? `, ${d.peak} at most` : ''}`;
function statusHtml(d) {
  if (d.cam && d.cam.role === 'guest' && !(d.show.status === 'ended' && d.rec && (d.rec.parts || d.rec.busy) && !d.live && !cam.live)) return guestStatus(d);
  if (d.show.status === 'ended' && d.rec && !d.live && !cam.live && !cam.connecting) {
    if (d.rec.parts) return stat('', 'Saved as a replay', `${dur(d.rec.dur)} of your cam${d.rec.parts > 1 ? ' in ' + d.rec.parts + ' parts' : ''}. Fans who keep the show can rewatch the night from your angle.`);
    if (d.rec.busy) return stat('wait', 'Saving your replay', 'Your recording is being made ready. Check back in a few minutes.');
  }
  const off = d.setting === 'off', vip = VIP && d.setting === 'vip', hidden = !d.cam.on;
  const note = hidden ? 'Manifest has your cam hidden from fans right now.' : off ? 'Crowd cams are turned off for this show right now.' : vip ? 'Only VIP ticket holders can switch to crowd cams for this show.' : '';
  const N = note ? `<p class='bognote'>${esc(note)}</p>` : '', L = `<span class='pill live'>Live</span>`;
  if (cam.live || cam.connecting) return stat(cam.live && !cam.note ? 'live' : 'wait', cam.connecting ? 'Connecting…' : cam.note ? esc(cam.note) : L + 'Fans can see you', cam.live ? `${cam.watching} watching your cam now` : 'Starting your camera.', N);
  if (d.live) return stat('live', L + 'Fans can see you', seen(d), N + preview(d.via === 'mux', 'See what fans see'));
  if (os === 'web') return stat('', 'Not live yet', 'Turn on your camera, then tap Go live.', N);
  if (d.setup) return stat('wait', 'Waiting for your camera', `Open ${esc(appFor().name)} and tap the red button to go live. This changes within about 15 seconds.`, N);
  return stat('', 'Not connected yet', 'It takes about two minutes. Start below.', N);
}

/* ---------- the steps: one open at a time, the others folded to a line ---------- */
let peek = 0, more = false, hand = false;   // a folded step they opened, the extra camera settings, and the steps for setting it up by hand
const picked = () => !!store.get('mtl:creator:os') && (os !== 'web' || me.web), isOn = () => cam.live || cam.connecting || !!me.live;
const stepNow = () => !picked() ? 1 : isOn() || (os === 'web' ? !!cam.stream : !!links) ? 3 : 2;
function fold(n, title, line, html) {
  const at = stepNow(), open = peek ? peek === n : n === at || (n === 2 && at === 3 && (os === 'web' || (os === 'other' && !isOn()))), body = open && html;
  return `<section class='bs${open ? ' open' : ''}'><button type='button' class='bsh' data-step='${n}' aria-expanded='${open}'><i>${'I'.repeat(n)}</i><b>${title}</b>${line ? `<span>${line}</span>` : ''}</button>${body ? `<div class='bsb'>${html}</div>` : ''}</section>`;
}
function appStep() {
  const g = isGuestPage(), list = [...(me.web ? ['web'] : []), ...(isAndroid ? ['android', 'other', 'ios'] : isIOS ? ['ios', 'other', 'android'] : ['other', 'ios', 'android'])].filter(x => x === os || !(isIOS && x === 'android') && !(isAndroid && x === 'ios'));
  return fold(1, 'How you’ll go live', picked() && !peek ? esc(APPS[os].name) + (isOn() ? '' : ', change') : '', `<div class='cphow' role='radiogroup' aria-label='How you’ll go live'>${list.map(v => `<button type='button' class='cpopt${os === v && picked() ? ' on' : ''}' role='radio' aria-checked='${os === v && picked()}' data-os='${v}' ${isOn() ? 'disabled' : ''}><i></i><span><b>${esc(APPS[v].name)}</b><small>${esc(g ? APPS[v].guest : APPS[v].note)}</small></span></button>`).join('')}</div>`);
}
function keyRows() {
  if (!links) return '';
  const masked = links.key.slice(0, 4) + '•'.repeat(12), row = (n, v, btns) => `<div><b>${n}</b><code>${esc(v)}</code><span>${btns}</span></div>`, cp = x => `<button class='btn sm' type='button' data-copy='${x}'>Copy</button>`;
  return `<div class='bokv'>${row('Server', links.server, cp('server'))}${row('Stream key', showKey ? links.key : masked, `<button class='btn sm' type='button' id='showKey'>${showKey ? 'Hide' : 'Show'}</button>${cp('key')}`)}${row('Server and key in one link', showKey ? links.url : links.server + '/' + masked, cp('url'))}${links.srt ? row('SRT link, steadier on cell signal', showKey ? links.srt : links.srtHost + '?••••', cp('srt')) : ''}</div><p class='bofine'>Your stream key works like a password. Don’t post it or show it in a screenshot.</p>`;
}
// The camera and sound controls for going live from this page (or the app).
function gearHtml() {
  const opt = (list, cur, none) => list.length ? list.map(d => `<option value='${esc(d.id)}' ${d.id === cur ? 'selected' : ''}>${esc(d.name)}</option>`).join('') : `<option value=''>${esc(none)}</option>`;
  const mic = cam.mics.find(m => m.id === cam.micId) || cam.mics[0], kind = mic ? mic.kind : '';
  const note = kind === 'bt' ? 'Bluetooth sounds like a phone call. Fine for talking, but plug in a wired mic or a USB interface for music.'
    : kind === 'ext' ? 'That’s your plugged-in mic or interface. Watch the bar on the picture: keep it out of the red.'
    : 'That’s the built-in mic. For the sound of your mixer, plug its booth or record out into a USB audio interface, then pick it here.';
  const seg = (list, cur, k) => `<div class='boseg'>${Object.entries(list).map(([x, v]) => `<button type='button' data-${k}='${x}' class='${cur === x ? 'on' : ''}' aria-pressed='${cur === x}'>${esc(v.label)}<small>${esc(v.sub)}</small></button>`).join('')}</div>`;
  return `<div class='bogear'><label class='field'><span>Microphone</span><select id='micSel'>${opt(cam.mics.map(m => ({ id: m.id, name: `${m.name}, ${KIND_TXT[m.kind]}` })), mic ? mic.id : '', 'No microphone found')}</select><small class='${kind === 'bt' ? 'warn' : ''}'>${esc(note)}</small></label>
      <div class='field'><span>Sound</span>${seg(SOUND, cam.mode, 'mode')}</div>
      <details id='boMore' ${more ? 'open' : ''}><summary>Camera and picture</summary><label class='field'><span>Camera</span><select id='camSel'>${opt(cam.cams, cam.camId, 'No camera found')}</select></label>
      ${cam.zoom ? `<label class='field'><span>Zoom</span><input type='range' id='zoomR' min='${cam.zoom.min}' max='${cam.zoom.max}' step='${cam.zoom.step || 0.1}' value='${cam.zoom.value}'></label>` : ''}
      <div class='field'><span>Picture</span>${seg(QUALITY, cam.q, 'q')}</div></details></div>`;
}
function connectStep() {
  const g = isGuestPage();
  if (os === 'web') return fold(2, 'Camera and sound', cam.stream ? 'On' : '', !cam.stream && !cam.connecting ? `<p>Plug in your ${g ? 'mixer’s USB interface or your mic' : 'mic'} first if you have one. Then turn on your camera, and allow both the camera and the microphone when you’re asked.</p>`
    : `<div class='camprev${cam.facing === 'user' && !cam.camId ? ' mirror' : ''}'><video id='camv' playsinline muted autoplay></video>${cam.stream ? `<div class='lvl' id='lvl'><i></i></div>` : ''}${cam.live && !g ? `<span class='camlive'>Live</span>` : ''}${cam.live ? `<span class='sig' id='sig'>Checking signal…</span>` : ''}${cam.muted ? `<span class='muted'>Your mic is off</span>` : ''}${g ? `<span class='gtag' id='gtag' hidden></span>` : ''}</div>
    <div class='boacts'><button class='btn' type='button' id='flipBtn'>Flip</button><button class='btn' type='button' id='muteBtn' aria-pressed='${cam.muted}'>${cam.muted ? 'Turn the mic on' : 'Mute'}</button>${cam.torch ? `<button class='btn' type='button' id='torchBtn'>${cam.torchOn ? 'Light off' : 'Light'}</button>` : ''}</div>${gearHtml()}`);
  const a = appFor(), deep = links && os !== 'other';
  return fold(2, 'Connect your camera', links && (os !== 'other' || isOn()) ? 'Ready' : '', os === 'other' ? `<p>${links ? 'Put these into your app as a custom RTMP server. If it has SRT, use that on cell signal.' : 'This makes your own private camera link for this show.'}</p>${keyRows()}`
    : `<ol class='boapp'><li><a class='btn sm' href='${esc(a.get)}' target='_blank' rel='noopener'>Get ${esc(a.name)}</a><span>if it isn’t on your phone yet.</span></li><li><span>${links ? `Then tap <b>Open in ${esc(a.name)}</b> below. It opens with Manifest Live Cam filled in. If it asks, tap OK or Import.` : 'Then tap <b>Set up my camera</b> below. It makes your own private camera link for this show.'}</span></li></ol>
      ${deep ? `<div class='cplinks'><button type='button' data-setupqr='${os === 'android' ? 'larix' : 'moblin'}'>On a computer? Show the QR code</button></div><details class='bocp' ${hand ? 'open' : ''}><summary>Set it up by hand</summary>${keyRows()}</details>` : ''}`);
}
const TIPS = [['Charge up', 'Streaming drains a phone fast. Bring a power bank.'], ['Use 5G or LTE', 'Venue Wi-Fi is usually slower than it looks.'], ['Hold it steady', 'Chest height or higher, and move slowly. Sideways or tall both work.'], ['Fans hear the main stage', 'Unless they switch to your mic, so your mic is the crowd noise.'], ['Ask before you film anyone up close', 'Skip anyone who says no.']];
const GUEST_TIPS = [['Stay on the whole time', 'You wait out of sight, and get a countdown before you go on.'], ['Real sound', 'Your mixer’s booth or record out, into a USB audio interface, gives fans the same mix as your speakers.'], ['Power and signal', 'Plug in, and use 5G or strong Wi-Fi.']];
const tipRows = L => `<div class='lrows botips'>${L.map(([b, t]) => `<div><b>${b}</b><span>${t}</span></div>`).join('')}</div>`;
function goStep() {
  const g = isGuestPage(), how = os === 'android' ? 'In Larix, tap the big round button.' : os === 'ios' ? 'In Moblin, check that Manifest Live Cam is the stream picked, then tap Go live.' : 'Start streaming in your app.';
  if (g) return fold(3, 'Wait in the green room', '', `<p>${os === 'web' ? onStage() ? 'You’re on stage. Tap <b>Go back on stage</b> below, and everyone watching sees you again.' : 'Tap <b>Go to the green room</b> below. The line on top says where you stand, and it counts you in.' : `${esc(how)} The line on top says you’re in the green room once you’re connected. Keep this page open on another phone or computer, so you see your countdown.`}</p>`);
  return fold(3, 'Go live', '', `<p>${os === 'web' ? `Tap <b>Go live</b> below. Keep ${inApp() ? 'the app' : 'this page'} open: if you switch apps or lock your phone, your cam pauses and comes back when you return.` : `${esc(how)} The line on top turns red when fans can see you. Lost signal? Just start again: fans stay on your cam for a minute.`}</p>`);
}
// the one thing to do next
function barHtml() {
  const g = isGuestPage(), b = (id, t, cls) => `<button class='btn block ${cls}' type='button' id='${id}'>${t}</button>`; if (!picked() || (g && me.show.status === 'ended' && !isOn()) || finished()) return '';
  if (os === 'web') return cam.live || cam.connecting ? b('endBtn', cam.connecting ? 'Stop' : g ? 'End my stream' : 'End my cam', '') : cam.stream ? b('goBtn', g ? onStage() ? 'Go back on stage' : 'Go to the green room' : 'Go live', g && !onStage() ? 'primary' : 'live') : b('camOnBtn', 'Turn on my camera', 'primary');
  if (me.live) return ''; if (!links) return b('setupBtn', 'Set up my camera', 'primary');
  return os === 'other' ? '' : `<a class='btn primary block' href='${esc(os === 'android' ? links.larix : links.moblin)}'>Open in ${esc(appFor().name)}</a>`;
}
function refStep(d) {
  return `<section class='boref'><div class='sech'><h2>Bring your fans</h2></div><p>Your own link to the show. Everyone who comes through it counts for you.</p>
    <p class='reflink'>${esc(d.refLink.replace(/^https?:\/\//, ''))}</p>
    <div class='cpgo'><button class='btn' type='button' id='shareRef'>Share it</button><button class='btn' type='button' id='copyRef'>Copy</button></div>
    <div class='i-strip bonums'><div><b>${d.clicks}</b><i>Link taps</i></div><div><b>${d.tickets}</b><i>Tickets</i></div><div><b>${d.peak}</b><i>Most watching</i></div></div></section>`;
}
function render() {
  const d = me, s = d.show, g = isGuestPage(), [name, by] = billing(s), t = showTime(s.startsAt), where = [s.venue, s.city].filter(Boolean).join(', '), y = scrollY;
  document.title = `${g ? 'Your booth' : 'Your camera'}: ${name} · Manifest Live`;
  const w = $('.top .brand b'); if (w) w.textContent = g ? 'Booth' : 'Camera';
  if (pvTear) { try { pvTear() } catch { } pvTear = null; pvId = '' }
  box.innerHTML = `<div class='wrap bohd'><h1>${esc(name)}</h1><p>${esc(`${d.cam.name}, this is your ${g ? 'booth' : `camera${d.cam.angle ? ' (' + d.cam.angle + ')' : ''}`}.`)}${t.ok ? `<br>${esc(t.line)}${where ? ', ' + esc(where) : ''}` : ''}${d.comp && d.comp.of > 1 ? `<br>You’re ${ord(d.comp.place)} in the running order.` : ''}</p></div>
    <div id='statWrap' role='status'>${statusHtml(d)}</div>
    ${finished() ? isOver() ? '' : `<div class='wrap'><div class='cplinks'><button type='button' id='backOn'>Go back on camera</button></div></div><div class='wrap bocols'><div>${refStep(d)}</div></div>` : `<div class='wrap bocols'><div>${appStep()}${connectStep()}${goStep()}</div><aside>${refStep(d)}<div class='sech bogood'><h2>Good to know</h2></div>${tipRows(g ? GUEST_TIPS : TIPS)}<p class='bofine'>Keep this page to yourself: it’s your key, and it lets anyone in as ${esc(d.cam.name)}. Add Manifest to your home screen, and your ${g ? 'booth' : 'camera'} is under Tickets.</p></aside></div>`}
    <div class='bobar' id='boBar'>${barHtml()}</div>`;
  $('#boBar').hidden = !barHtml(); wire(); if (Math.abs(scrollY - y) > 2) scrollTo(0, y);
}
let gSig = '';
function paintStatus() {
  const w = $('#statWrap'); if (!w) return;
  if (isGuestPage()) {   // a guest: redraw only when where they stand changes (an open preview stays put)
    noteSet(); const b = me.booth || {}, sig = JSON.stringify([boothState(me), b.cue, b.goingOn, b.goingOff, b.until, b.next, me.baton, me.live, me.via, cam.live, cam.connecting, cam.note, me.show.status, played(), finished(), os, !!links]);
    if (sig === gSig && w.firstElementChild) return;
    gSig = sig;
    if (pvTear) { try { pvTear() } catch { } pvTear = null; pvId = '' }
    w.innerHTML = statusHtml(me); wirePreview(); return;
  }
  const pv = $('#pv');
  const keep = pvOpen && pv && pvTear && me.live && me.src && me.src.playbackId === pvId && !cam.live;
  if (keep) {
    const p = $('#stat p'); if (p) p.textContent = seen(me);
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
  $$('[data-os]').forEach(b => b.addEventListener('click', () => { if (cam.live || cam.connecting) return; os = b.dataset.os; peek = 0; store.set('mtl:creator:os', os); if (os !== 'web') camOff(); render() }));
  $$('[data-step]').forEach(b => b.addEventListener('click', () => { const n = +b.dataset.step; peek = peek === n || b.getAttribute('aria-expanded') === 'true' ? 0 : n; render(); const x = $(`[data-step='${n}']`); if (x) x.focus({ preventScroll: true }) }));
  const hd = $('.bocp'); if (hd) hd.addEventListener('toggle', () => { hand = hd.open });
  const bk = $('#backOn'); if (bk) bk.addEventListener('click', () => { back = true; render() });
  const mo = $('#boMore'); if (mo) mo.addEventListener('toggle', () => { more = mo.open });
  const sb = $('#setupBtn');
  if (sb) sb.addEventListener('click', async () => {
    busy(sb, true, 'Making your link…');
    try { links = await api('/api/creator', { a: 'setup', k }); me.setup = true; render(); toast('Your camera link is ready') }
    catch (e) { toast(e.message, true); busy(sb, false) }
  });
  const sk = $('#showKey'); if (sk) sk.addEventListener('click', () => { showKey = !showKey; render() });
  $$('[data-setupqr]').forEach(b => b.addEventListener('click', () => import('/assets/setupqr.js').then(m => m.setupQR(b.dataset.setupqr, links && (b.dataset.setupqr === 'larix' ? links.larix : links.moblin), 'creator-cam')).catch(() => toast('The QR code could not load. Try again.', true))));
  $$('[data-copy]').forEach(b => b.addEventListener('click', () => copy(links[b.dataset.copy], b.dataset.copy === 'server' ? 'Server copied' : b.dataset.copy === 'key' ? 'Stream key copied' : b.dataset.copy === 'srt' ? 'SRT link copied' : 'Link copied')));
  if ($('#shareRef')) $('#shareRef').addEventListener('click', () => share(`${billing(me.show)[0]} live on Manifest`, me.refLink));
  if ($('#copyRef')) $('#copyRef').addEventListener('click', () => copy(me.refLink, 'Fan link copied'));
  const on = $('#camOnBtn'); if (on) on.addEventListener('click', async () => { busy(on, true, 'Starting camera…'); try { await camOn(); peek = 0; render() } catch (e) { toast(e.message, true); busy(on, false) } });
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
  const end = $('#endBtn'); if (end) end.addEventListener('click', async () => { if (isGuestPage() && cam.live && boothState(me) === 'live' && me.show.status === 'live' && !(await ask('End your stream?', 'You’re on stage. Everyone watching loses your picture and your sound.', 'End it', 'Keep playing'))) return; endLive() });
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
  el.textContent = (level === 'weak' ? 'Weak signal' : level === 'ok' ? 'OK signal' : 'Strong signal') + (kbps ? ', ' + (kbps >= 1000 ? (kbps / 1000).toFixed(1) + ' Mbps' : kbps + ' kbps') : '');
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
    const p = !isGuestPage() && $('#stat.live p'); if (p) p.textContent = `${cam.watching} watching your cam now`;
  } catch (e) { if (e.status === 404 || e.status === 409) { await endLive(true); toast(e.message, true) } }
}
const inNow = () => !isGuestPage() ? 'You’re live' : onStage() ? 'You’re on stage. Everyone can see you' : 'You’re in the green room. Fans can’t see you yet';
async function goLive() {
  cam.ending = false; cam.connecting = true; cam.note = ''; render();
  try {
    await camOn();
    if (!cam.whip) cam.whip = (await api('/api/creator', { a: 'webcam', k })).whip;
    await startPub();
    cam.live = true; cam.connecting = false; cam.retry = 0; cam.n = 0;
    clearInterval(cam.beatT); cam.beatT = setInterval(beat, 8000); beat();
    awake(true);
    toast(inNow()); peek = 0; scrollTo({ top: 0, behavior: 'smooth' });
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
  if (quiet !== true) toast('Your camera is off');
  render();
}
addEventListener('beforeunload', e => { if (cam.live) { e.preventDefault(); e.returnValue = '' } });   // leaving takes them off the air, so the browser asks first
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
    if (!os || (os === 'web' && !d.web)) os = d.web && (inApp() || d.cam.role === 'guest') ? 'web' : isAndroid ? 'android' : 'ios';   // the likeliest one leads; step I asks
    if (first) { saveCam(d); render(); if (d.setup) api('/api/creator', { a: 'setup', k }).then(r => { links = r; render() }).catch(() => { }) }
    else if (was && (was.setup !== d.setup || was.setting !== d.setting || was.cam.on !== d.cam.on || was.web !== d.web || (!cam.live && (was.live !== d.live || was.show.status !== d.show.status || !!(was.booth || {}).on !== !!(d.booth || {}).on)))) { render(); paintTag() }
    else {
      paintStatus(); paintTag();
      const n = $$('.bonums b'); if (n.length === 3) { n[0].textContent = d.clicks; n[1].textContent = d.tickets; n[2].textContent = d.peak }
    }
    if (d.live && was && !was.live && !cam.live) toast(inNow());
  } catch (e) {
    if (e.status === 404) {
      if (cam.live) await endLive(true);
      const id = Object.entries(savedCams()).find(([, v]) => v.k === k);
      if (id) forget(id[0]);
      box.innerHTML = plain('This link doesn’t work', esc(e.message));
    } else if (first) {
      box.innerHTML = plain('We couldn’t open it', esc(e.message), `<div class='cpgo'><button class='btn primary' id='again' type='button'>Try again</button></div>`);
      $('#again').addEventListener('click', () => load(true));
    }
  }
}
const plain = (h, p, more = '') => `<div class='wrap'><div class='pt'><h1>${h}</h1><p>${p}</p>${more}</div></div>`;
function pickSaved() {
  const all = Object.entries(savedCams()).sort((a, b) => String(b[1].startsAt || '').localeCompare(String(a[1].startsAt || '')));
  if (all.length === 1) { k = all[0][1].k; return true }
  if (!all.length) { box.innerHTML = plain('Your booth', 'Open the link in the email we sent you. Lost it? Reply to any email from us and ask for it again.'); return false }
  box.innerHTML = plain('Your booths', 'Pick the show.', `<div class='lrows' style='margin-top:24px'>${all.map(([id, v]) => `<a href='/creator?k=${encodeURIComponent(v.k)}'><b>${esc(v.artist || 'A show')}</b><span>${esc(showTime(v.startsAt).short)}</span></a>`).join('')}</div>`);
  return false;
}
for (const a of $$('.top a')) { a.target = '_blank'; a.rel = 'noopener' }   // a tap up there never takes a DJ off the air
if (k || pickSaved()) {
  load(true);
  every(8000, () => me && !isGuestPage() && load());   // never two at once, and slower on a weak signal so the video upload gets the bandwidth
  every(2500, () => me && isGuestPage() && load(), 2);   // a green room guest: their countdown and cues come quickly
  document.addEventListener('visibilitychange', () => { if (!document.hidden && me) load() });
}
