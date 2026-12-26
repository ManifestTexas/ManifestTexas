import { $, toast, busy } from './common.js';

// The venue internet check (/speed): measures the delay to the site and how fast this network can send data up,
// which is what a live stream needs. A full HD show sends about 4.8 Mbps (4500 of video and 320 of sound, as Setup has it), and it needs
// some to spare. One rule on every page: under 6 isn't enough, 6 to 10 is one stream in 720p, 10 and up is full HD. Random bytes are sent so nothing compresses them.
const SAFE = 6, GOOD = 10, PER_CAM = 4.8;
const CHUNK = 1024 * 1024, ROUNDS = 4, PARALLEL = 2, ROUND_MAX = 20000;
let result = null;

const ms = () => performance.now();
const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 };
function bytes(n) {
  const b = new Uint8Array(n);
  for (let i = 0; i < n; i += 65536) crypto.getRandomValues(b.subarray(i, Math.min(n, i + 65536)));
  return b;
}
async function call(url, opts) {
  let r;
  try { r = await fetch(url, { cache: 'no-store', ...opts }) }
  catch (e) { if (e && e.name === 'AbortError') throw e; throw new Error('No connection. Check this phone is on the network you want to test.') }
  if (r.status === 429) throw new Error('Too many checks from this network. Try again in ten minutes.');
  if (!r.ok) throw new Error('The check could not finish. Try again in a minute.');
  return r.json();
}

function gauge(mbps, tone) {
  $('#arc').style.width = Math.min(1, Math.max(0, mbps) / 20) * 100 + '%';   // the line runs from 0 to 20 Mbps, with marks at 6 and 10
  $('#g').className = 'sp' + (tone ? ' ' + tone : '');
  $('#up').textContent = mbps >= 100 ? Math.round(mbps) : mbps.toFixed(1);
}
function verdict(title, text) {
  $('#v').innerHTML = `<h2>${title}</h2><p>${text}</p>`;
}
const toneOf = up => up >= GOOD ? 'good' : up >= SAFE ? 'ok' : up >= 3 ? 'low' : 'bad';

async function ping() {
  const times = [];
  for (let i = 0; i < 6; i++) { const t = ms(); await call('/api/speed?a=ping&r=' + Math.random()); times.push(ms() - t) }
  const t = times.slice(1);
  const jitter = t.slice(1).reduce((n, x, i) => n + Math.abs(x - t[i]), 0) / Math.max(1, t.length - 1);
  return { ping: median(t), jitter };
}
async function upload(onRound) {
  const body = bytes(CHUNK), warm = bytes(256 * 1024);
  await call('/api/speed', { method: 'POST', body: warm, headers: { 'content-type': 'application/octet-stream' } });
  const speeds = [];
  for (let r = 0; r < ROUNDS; r++) {
    const ctl = new AbortController(), stop = setTimeout(() => ctl.abort(), ROUND_MAX), t = ms();
    try {
      await Promise.all(Array.from({ length: PARALLEL }, () => call('/api/speed', { method: 'POST', body, signal: ctl.signal, headers: { 'content-type': 'application/octet-stream' } })));
    } catch (e) {
      if (e && e.name === 'AbortError') { speeds.push(CHUNK * PARALLEL * 8 / ROUND_MAX / 1000 / 2); onRound(median(speeds)); break }
      throw e;
    } finally { clearTimeout(stop) }
    speeds.push(CHUNK * PARALLEL * 8 / (ms() - t) / 1000);
    onRound(median(speeds));
  }
  return median(speeds.length > 2 ? speeds.slice(1) : speeds);
}

async function run(btn) {
  busy(btn, true, 'Checking…'); $('#share').hidden = $('#facts').hidden = $('#upBox').hidden = true; result = null;
  gauge(0); verdict('Checking the delay…', 'Hold on a few seconds. Keep this screen open.');
  try {
    const p = await ping();
    $('#ping').textContent = Math.round(p.ping);
    $('#jit').textContent = p.jitter < 15 ? 'Steady' : p.jitter < 40 ? 'Wobbly' : 'Shaky';
    verdict('Checking the upload…', 'Sending test data the way a live stream would.'); $('#upBox').hidden = false;
    const up = await upload(v => gauge(v, toneOf(v)));
    const tone = toneOf(up), cams = Math.max(1, Math.floor(up / PER_CAM));
    gauge(up, tone);
    const shaky = p.jitter >= 40 ? ' The connection is also shaky, so a cable or hotspot would help.' : '';
    const T = {
      good: ['Good for full HD', `Enough for a show in full HD (1080p)${cams > 2 ? `, with room for ${cams > 10 ? 'more than 10' : 'about ' + cams} cameras on this network at once` : ''}. Keep other devices off this network during the show.${shaky}`],
      ok: ['Good for one stream', `Enough for one stream in 720p, from a phone or a laptop. Full HD, or more than one camera, needs ${GOOD} Mbps. Keep other devices off this network during the show.${shaky}`],
      low: ['Not quite enough', `A show would stutter here. It needs at least ${SAFE} Mbps of upload. Plug in with a cable, move closer to the Wi-Fi or use a phone hotspot, then run this again.`],
      bad: ['Not enough to stream', `Switch to a cable or a phone hotspot and run this again. A show needs at least ${SAFE} Mbps of upload.`]
    }[tone];
    verdict(T[0], T[1]); $('#facts').hidden = false;
    result = { up, ping: Math.round(p.ping), title: T[0] };
    $('#share').hidden = false;
  } catch (e) {
    gauge(0, 'bad'); $('#upBox').hidden = true; verdict('The check stopped', e.message || 'Try again in a minute.');
  } finally { busy(btn, false); btn.textContent = result ? 'Run it again' : 'Run the check'; btn.classList.toggle('primary', !result); $('#share').classList.toggle('primary', !!result) }
}

$('#go').addEventListener('click', e => run(e.currentTarget));
$('#share').addEventListener('click', async () => {
  if (!result) return;
  const text = `Venue internet check: ${result.up.toFixed(1)} Mbps upload, ${result.ping} ms delay. ${result.title}.`;
  const url = location.origin + '/speed';
  try {
    if (navigator.share) { await navigator.share({ title: 'Venue internet check', text, url }); return }
    await navigator.clipboard.writeText(`${text} ${url}`); toast('Result copied. Paste it in a text or email.');
  } catch (e) { if (e && e.name !== 'AbortError') toast('Couldn’t open sharing here.', true) }
});
