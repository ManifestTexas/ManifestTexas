// Live video straight from a web page (WebRTC), for crowd cams that go live from the Manifest Live app with no extra camera app.
// publishWhip sends a phone's camera to Cloudflare Stream (WHIP). mountWhep plays it back for fans (WHEP) with under a second of delay.
// mount() picks the right player for any crowd cam: WHEP for in-app cams, Mux Player for cams from Moblin, Larix or OBS.
// The judges' panel uses both: opts.voice on publish (no music-grade audio), opts.audioOnly on play (sound only on a weak signal).
// Playing looks after itself: when a camera stops arriving (their phone dropped, a tunnel, Wi-Fi to cellular) it connects again by itself, on the
// same <video>, so sound that a tap turned on stays on.
import { mountPlayer } from './player.js';

const ICE = [{ urls: 'stun:stun.cloudflare.com:3478' }];
const LF = String.fromCharCode(10), CR = String.fromCharCode(13);

function waitIce(pc, ms) {
  return new Promise(res => {
    if (pc.iceGatheringState === 'complete') return res();
    const done = () => { if (pc.iceGatheringState === 'complete') { pc.removeEventListener('icegatheringstatechange', done); res() } };
    pc.addEventListener('icegatheringstatechange', done);
    setTimeout(res, ms || 2500);
  });
}
// Ask for stereo, full-quality sound (WebRTC defaults to a voice-call bitrate, which flattens music).
function musicAudio(sdp) {
  const lines = String(sdp).split(LF).map(l => l.split(CR).join(''));
  const m = lines.map(l => new RegExp('^a=rtpmap:([0-9]+) opus/48000', 'i').exec(l)).find(Boolean);
  if (!m) return sdp;
  const out = lines.map(l => {
    if (!l.startsWith('a=fmtp:' + m[1] + ' ')) return l;
    let x = l;
    for (const p of ['stereo=1', 'sprop-stereo=1', 'maxaveragebitrate=192000']) if (!x.includes(p.split('=')[0] + '=')) x += ';' + p;
    return x;
  });
  return out.join(CR + LF);
}
async function exchange(url, pc, munge) {
  await pc.setLocalDescription(await pc.createOffer());
  await waitIce(pc);
  let r;
  try { r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/sdp' }, body: pc.localDescription.sdp, ...(AbortSignal.timeout ? { signal: AbortSignal.timeout(12000) } : {}) }) }
  catch { throw new Error('No connection to the live video service. Check your signal and try again.') }
  if (!r.ok) throw new Error(r.status === 404 || r.status === 409 ? 'This cam is not live right now.' : 'The live video service did not answer (' + r.status + '). Try again.');
  const loc = r.headers.get('location');
  const sdp = await r.text();
  await pc.setRemoteDescription({ type: 'answer', sdp: munge ? musicAudio(sdp) : sdp });
  return loc ? new URL(loc, url).toString() : '';
}

/* ---------- iPhones: sound for whoever comes on next ---------- */
// Safari (and every browser on an iPhone) lets a <video> make a sound by itself only once a tap has started that very one. On a show people come on one
// after another (a DJ, the next DJ, the judges), so every tap on the page quietly readies a few, and whoever comes on next gets one of those.
const APPLE = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) || /^((?!chrome|android|edg|firefox).)*safari/i.test(navigator.userAgent), POOL = [];
const readyUp = () => { while (POOL.length < 5) { const v = document.createElement('video'); v.playsInline = v.muted = true; v.setAttribute('playsinline', ''); try { const p = v.play(); if (p) p.catch(() => { }) } catch { } POOL.push(v) } };
if (APPLE) for (const e of ['click', 'touchend']) addEventListener(e, readyUp, { capture: true, passive: true });
const video = () => POOL.shift() || document.createElement('video');
// a stream from Moblin or OBS, on one of those (their own Mux Player would start silent again): Safari plays it as it is
function mountNative(box, src, title) {
  const v = video(); v.title = title || 'On stage'; v.controls = v.autoplay = v.playsInline = v.muted = true; v.setAttribute('playsinline', ''); v.setAttribute('x-webkit-airplay', 'allow');
  v.src = `https://stream.mux.com/${encodeURIComponent(src.playbackId)}.m3u8${src.token ? '?token=' + encodeURIComponent(src.token) : ''}`; box.appendChild(v); v.play().catch(() => { });
  return () => { v.pause(); v.removeAttribute('src'); v.load(); v.remove() };
}

/* ---------- fans: play an in-app cam ---------- */
export async function mountWhep(box, src, opts) {
  box.querySelectorAll('iframe,video,mux-player,.waitcard,.blocker,.mtl-bug').forEach(n => n.remove());
  const v = (opts && opts.el) || video();
  v.playsInline = true; v.autoplay = true; v.muted = true; v.setAttribute('playsinline', '');
  v.title = (opts && opts.title) || 'Crowd cam';
  box.appendChild(v);
  const O = opts || {}, say = on => { if (O.onState) try { O.onState(on) } catch { } }; let cur = null, dead = false, busy = false, up = true, bytes = 0, still = 0, tries = 0, next = 0;
  const shut = c => { if (!c) return; try { c.pc.close() } catch { } if (c.res) fetch(c.res, { method: 'DELETE' }).catch(() => { }) };
  async function open() {
    const pc = new RTCPeerConnection({ iceServers: ICE, bundlePolicy: 'max-bundle' }), c = { pc, res: '', ms: new MediaStream() };
    if (!O.audioOnly) pc.addTransceiver('video', { direction: 'recvonly' });   // audioOnly: sound only, for a weak signal
    pc.addTransceiver('audio', { direction: 'recvonly' });
    pc.ontrack = e => { if (!c.ms.getTracks().includes(e.track)) c.ms.addTrack(e.track); if (v.srcObject === c.ms) v.play().catch(() => { }) };
    try { c.res = await exchange(src.url, pc, false) } catch (e) { shut(c); throw e }
    return c;
  }
  const use = c => { cur = c; v.srcObject = c.ms; v.play().catch(() => { }); bytes = still = 0; if (O.onPc) O.onPc(c.pc) };
  try { use(await open()) } catch (e) { v.remove(); throw e }
  // every 2 seconds: is anything still arriving? After 6 quiet seconds (or a lost connection) it connects again, slower each time it can't
  async function look() {
    if (dead || busy) return; const { pc } = cur, gone = ['failed', 'closed'].includes(pc.connectionState); let n = 0;
    if (!gone) { try { (await pc.getStats()).forEach(r => { if (r.type === 'inbound-rtp') n += r.bytesReceived || 0 }) } catch { return } if (dead || busy || cur.pc !== pc) return }
    if (!gone && n > bytes) { bytes = n; still = 0; tries = 0; if (!up) { up = true; say(true) } return }
    if (!gone && (still += 2) < 6) return; if (up) { up = false; say(false) } if (Date.now() < next) return;
    busy = true; try { const c = await open(); if (dead) return shut(c); shut(cur); use(c) } catch { } finally { busy = false; next = Date.now() + Math.min(15000, 3000 * ++tries) }
  }
  const T = setInterval(look, 2000), back = () => { if (!document.hidden) { next = 0; still = Math.max(still, 4); look() } };
  document.addEventListener('visibilitychange', back); addEventListener('online', back);
  return () => { dead = true; clearInterval(T); document.removeEventListener('visibilitychange', back); removeEventListener('online', back); shut(cur); v.srcObject = null; v.remove() };
}
// how loud the other end is right now, 0 to 1: a light on whoever is talking (the browser knows already, so it costs nothing)
export function loud(pc) { try { const r = pc.getReceivers().find(x => x.track && x.track.kind === 'audio'), q = r && r.getSynchronizationSources()[0]; return (q && q.audioLevel) || 0 } catch { return 0 } }
export const mount = async (box, src, opts) => src && src.kind === 'whep' ? mountWhep(box, src, opts) : opts && opts.next && src && src.kind === 'mux' && POOL.length ? mountNative(box, src, opts.title) : mountPlayer(box, src, opts);   // next: it comes on by itself, with no tap

/* ---------- creators: send this phone's camera ---------- */
export async function publishWhip(url, stream, opts) {
  const pc = new RTCPeerConnection({ iceServers: ICE, bundlePolicy: 'max-bundle' });
  for (const t of stream.getTracks()) {
    const tr = pc.addTransceiver(t, { direction: 'sendonly', streams: [stream] });
    if (t.kind === 'video' && tr.setCodecPreferences) {
      try {
        const all = RTCRtpReceiver.getCapabilities('video').codecs;
        const h264 = all.filter(c => /h264/i.test(c.mimeType) && /42e01f/i.test(c.sdpFmtpLine || ''));
        if (h264.length) tr.setCodecPreferences([...h264, ...all.filter(c => !h264.includes(c))]);
      } catch { }
    }
  }
  const res = await exchange(url, pc, !(opts && opts.voice));   // voice: a talking-head stream keeps WebRTC's small voice-call audio
  await setBitrates(pc, opts || {});
  return { pc, stop: () => { try { pc.close() } catch { } if (res) fetch(res, { method: 'DELETE' }).catch(() => { }) } };
}
// The most each stream may send: video in kbps (it drops lower by itself on a weak signal), audio in kbps (160 for music).
export async function setBitrates(pc, { kbps = 2500, audioKbps = 160 } = {}) {
  for (const s of pc.getSenders()) {
    if (!s.track) continue;
    try {
      const p = s.getParameters();
      if (!p.encodings || !p.encodings.length) p.encodings = [{}];
      p.encodings[0].maxBitrate = (s.track.kind === 'video' ? kbps : audioKbps) * 1000;
      if (s.track.kind === 'video') p.degradationPreference = 'maintain-framerate';
      await s.setParameters(p);
    } catch { }
  }
}
