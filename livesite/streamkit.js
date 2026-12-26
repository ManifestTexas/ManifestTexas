// How to send your video: pick what you stream with (an iPhone, an Android phone or a laptop) and get only the steps for that.
//   streamKit(box, { server, key, show, token, name, overlay })    on a show's page (admin.js opens it with the stream card)
//   setupScreen({ app, nav, A, me, token, practice })                 the studio's Setup page (/studio#setup)
// The phone apps fill themselves in from one link, tapped on that phone or scanned from here (setupqr.js), so nobody types a stream key.
import { api, esc, toast, copy, every, busy } from './common.js';
import { ic } from './icons.js';
import { ask } from './sheets.js';

const MOBLIN = 'https://apps.apple.com/us/app/moblin/id6466745933', LARIX = 'https://play.google.com/store/apps/details?id=com.wmspanel.larix_broadcaster', PICK = 'mtl:kit';
const WAYS = [['iphone', 'iPhone'], ['android', 'Android'], ['laptop', 'Laptop']];
const mine = () => { try { const k = localStorage.getItem(PICK); if (k) return k } catch { } return /Android/i.test(navigator.userAgent) ? 'android' : 'iphone' };
const step = (n, t, s, more = '') => `<li><b class="k">${n}</b><div><b>${t}</b>${s ? `<p>${s}</p>` : ''}${more ? `<div class="acts2">${more}</div>` : ''}</div></li>`;
const line = (label, val, hide) => `<div class="kv"><span>${label}</span><div class="copybox"><code${hide ? ' data-hid' : ''}>${hide ? '••••••••••••' : esc(val)}</code>${hide ? `<button type="button" class="btn sm" data-see="${esc(val)}">Show</button>` : ''}<button type="button" class="btn sm" data-c="${esc(val)}">Copy</button></div></div>`;
const MIXER = '<b>For sound from a mixer:</b> run its booth or record out into a small USB audio interface, and plug that into the phone before you open the app. Skip Bluetooth mics: they sound like a phone call.';

export async function streamKit(box, { server, key, show, token, name, overlay, setup }) {
  let way = mine(), ph = null, failed = false; const then = `This page says <b>Video is coming in</b> when it arrives. ${setup ? 'Then open your show and press Go live.' : 'Look at the preview, then go live here.'}`;
  const open = (app, link, store) => link ? `<a class="btn" href="${esc(link)}">Set up ${app}</a><button type="button" class="btn" data-qr="${app === 'Moblin' ? 'moblin' : 'larix'}">${ic('qr')}Show the QR code</button>` : failed ? '<p class="err">The one-tap setup didn’t load. Use the laptop steps, or close this and open it again.</p>' : '<span class="muted">Getting your setup link…</span>';
  const draw = () => {
    box.innerHTML = `<div class="chips" role="group" aria-label="What you stream with">${WAYS.map(([k, l]) => `<button type="button" data-way="${k}" class="${way === k ? 'on' : ''}" aria-pressed="${way === k}">${l}</button>`).join('')}</div>
      <ol class="steps">${way === 'laptop' ? step(1, 'Get OBS Studio, free', 'In OBS, open Settings, then Stream. For Service choose Custom, and paste these two.', '') : way === 'iphone'
        ? step(1, 'Get Moblin, free', 'Open it once on the iPhone you’ll stream with.', `<a class="btn" href="${MOBLIN}" target="_blank" rel="noopener">Get Moblin</a>`) + step(2, 'Fill in your stream', 'Tap this on that iPhone, or scan the code with its camera. Everything is filled in for you.', open('Moblin', ph && ph.moblin)) + step(3, 'Press Go Live in Moblin', then)
        : step(1, 'Get Larix Broadcaster, free', 'Open it once on the phone you’ll stream with.', `<a class="btn" href="${LARIX}" target="_blank" rel="noopener">Get Larix</a>`) + step(2, 'Fill in your stream', 'Tap this on that phone, or scan the code with its camera. Everything is filled in for you.', open('Larix', ph && ph.larix)) + step(3, 'Press the red button in Larix', `${then} The free Larix adds its logo after 30 minutes and stops at an hour. For a longer set, get Larix Premium.`)}</ol>
      ${way === 'laptop' ? `<div class="kvs">${line('Server', server)}${line('Stream key, keep it secret', key, true)}</div><ol class="steps">${step(2, 'Set the quality', 'In Settings, Output, set Output Mode to Advanced first. Then video 4500, audio 320, keyframe interval 2. In Settings, Video: 1920 by 1080, 30 frames a second. Under 10 Mbps of upload, use 3000 and 1280 by 720.')}${step(3, 'Add your camera and your sound', 'Under Sources, add Video Capture Device for the camera, then Audio Input Capture for your mixer, controller or audio interface. Mute Mic/Aux, so the room stays out.')}${step(4, 'Start streaming in OBS', then)}</ol>` : `<p class="fine">${MIXER}</p>`}
      <details class="fold" style="margin-top:20px"><summary>Other apps and encoders<small>Links to paste</small></summary><div class="in"><div class="kvs">${ph && ph.srt ? line('SRT, steadier on cell signal', ph.srt, true) : ''}${line('One link, for apps that ask for a URL', server + '/' + key, true)}${way === 'laptop' ? '' : line('Server', server) + line('Stream key, keep it secret', key, true)}${overlay ? line('Tips on top of your video: in OBS add a Browser source, 1920 by 1080', overlay) : ''}</div></div></details>`;
  };
  draw();
  box.addEventListener('click', e => {
    const w = e.target.closest('[data-way]'), c = e.target.closest('[data-c]'), s = e.target.closest('[data-see]'), q = e.target.closest('[data-qr]');
    if (w) { way = w.dataset.way; try { localStorage.setItem(PICK, way) } catch { } const d = box.querySelector('details').open; draw(); box.querySelector('details').open = d; return }
    if (c) return copy(c.dataset.c, 'Copied');
    if (s) { const code = s.parentElement.querySelector('code'), on = !code.hasAttribute('data-hid'); code.textContent = on ? '••••••••••••' : s.dataset.see; code.toggleAttribute('data-hid', on); s.textContent = on ? 'Show' : 'Hide'; return }
    if (q) import('./setupqr.js').then(m => m.setupQR(q.dataset.qr, ph[q.dataset.qr], name)).catch(() => toast('The QR code didn’t load. Try again.', true));
  });
  try { ph = await api('/api/host', { a: 'phone', ...(show ? { id: show } : {}) }, { headers: { authorization: 'Bearer ' + token } }) } catch { failed = true }
  if (box.isConnected) draw();
}

export async function setupScreen({ app, nav, A, me, token, practice }) {
  const st = me.stream, pill = s => `<span class="pill${s === 'active' ? ' ok' : ''}" id="kitst">${s === 'active' ? 'Video is coming in' : 'No video coming in'}</span>`;
  app.innerHTML = `${nav}<div class="pagehead"><h1>Setup</h1>${st ? pill(st.status) : ''}<p>Set it up once. Your stream key stays the same for every show, so after this you only press Go live.</p></div>
    <div id="kit">${st ? '' : `<p class="err">${esc(me.streamError || 'Your stream key isn’t ready yet. Try again in a few minutes.')}</p>`}</div>
    <section class="sec"><h2>Try it before the real night</h2><p class="sub" style="margin-top:0">A practice session is a private show. Stream to it, then open its link on a second phone to see exactly what fans see.</p><button type="button" class="btn" data-prac style="margin-top:16px">${ic('eye')}Start a practice session</button></section>
    <section class="sec"><h2>Good to know</h2><p class="sub" style="margin-top:0">You need at least 6 Mbps of <a class="linkish" href="/speed">upload</a>: from 6 to 10 is one stream in 720p, 10 or more is full HD. Keep the phone sideways on a tripod, plugged in, with Do Not Disturb on. Only stream music you have the rights to play.</p>
      <p class="sub"><a class="linkish" href="/guide">The streaming guide</a> goes through it step by step for first-timers.</p></section>
    ${st && !me.member ? `<section class="sec"><h2>If your stream key gets out</h2><p class="sub" style="margin-top:0">Whoever has it could go live on your channel. A new one shuts them out.</p><button type="button" class="btn" data-newkey style="margin-top:16px">${ic('lock')}Make a new stream key</button></section>` : ''}`;
  const nk = app.querySelector('[data-newkey]'); if (nk) nk.addEventListener('click', async () => {
    if (!(await ask({ title: 'Make a new stream key?', text: 'Moblin, Larix and OBS need the new one before you can go live again, and the old one stops working right away.', yes: 'Make a new key', no: 'Keep this one' }))) return;
    busy(nk, true); try { await api('/api/studio', { a: 'newkey' }, { headers: { authorization: 'Bearer ' + token } }); toast('Your new key is ready. Set up your app again with it.'); const m = await A('me'); await setupScreen({ app, nav, A, me: m, token, practice }); scrollTo(0, 0) } catch (e) { toast(e.message, true); busy(nk, false) }
  });
  app.querySelector('[data-prac]').addEventListener('click', practice);
  if (!st) return; const at = app.querySelector('#kit'), t = every(10000, async () => { if (!at.isConnected) return clearInterval(t); const m = await A('me').catch(() => null), el = app.querySelector('#kitst'); if (m && m.stream && el) el.outerHTML = pill(m.stream.status) });   // it really does say when the video arrives
  return streamKit(at, { server: st.server, key: st.key, show: '', token, name: 'studio', setup: true });
}
