// Live video straight from a web page (WebRTC), for crowd cams that go live from the Manifest Live app with no extra camera app.
// publishWhip sends a phone's camera to Cloudflare Stream (WHIP). mountWhep plays it back for fans (WHEP) with under a second of delay.
// mount() picks the right player for any crowd cam: WHEP for in-app cams, Mux Player for cams from Moblin, Larix or OBS.
// The judges' panel uses both: opts.voice on publish (no music-grade audio), opts.audioOnly on play (sound only on a weak signal).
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
  try { r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/sdp' }, body: pc.localDescription.sdp }) }
  catch { throw new Error('No connection to the live video service. Check your signal and try again.') }
  if (!r.ok) throw new Error(r.status === 404 || r.status === 409 ? 'This cam is not live right now.' : 'The live video service did not answer (' + r.status + '). Try again.');
  const loc = r.headers.get('location');
  const sdp = await r.text();
  await pc.setRemoteDescription({ type: 'answer', sdp: munge ? musicAudio(sdp) : sdp });
  return loc ? new URL(loc, url).toString() : '';
}

/* ---------- fans: play an in-app cam ---------- */
export async function mountWhep(box, src, opts) {
  box.querySelectorAll('iframe,video,mux-player,.waitcard,.blocker,.mtl-bug').forEach(n => n.remove());
  const v = document.createElement('video');
  v.playsInline = true; v.autoplay = true; v.muted = true; v.setAttribute('playsinline', '');
  v.title = (opts && opts.title) || 'Crowd cam';
  box.appendChild(v);
  const pc = new RTCPeerConnection({ iceServers: ICE, bundlePolicy: 'max-bundle' });
  if (!(opts && opts.audioOnly)) pc.addTransceiver('video', { direction: 'recvonly' });   // audioOnly: sound only, for a weak signal
  pc.addTransceiver('audio', { direction: 'recvonly' });
  const ms = new MediaStream();
  v.srcObject = ms;
  pc.ontrack = e => { if (!ms.getTracks().includes(e.track)) ms.addTrack(e.track); v.play().catch(() => { }) };
  let res = '';
  try { res = await exchange(src.url, pc, false) } catch (e) { pc.close(); v.remove(); throw e }
  if (opts && opts.onPc) opts.onPc(pc);
  return () => { try { pc.close() } catch { } v.srcObject = null; v.remove(); if (res) fetch(res, { method: 'DELETE' }).catch(() => { }) };
}
export const mount = (box, src, opts) => src && src.kind === 'whep' ? mountWhep(box, src, opts) : mountPlayer(box, src, opts);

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
