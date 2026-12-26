// An artist's own page on a collective's channel (/backstage?k=KEY). The link is theirs for good: no account, no password. They add
// their photo, links and a few words, and every show the channel puts them on shows up here with a button into their stream booth.
// The data is api/roster.js {me, save}. The link is kept on this phone, so opening /backstage again brings them back.
import { $, api, esc, toast, busy, store, share, every, when } from './common.js';
import { ic } from './icons.js';
import { photo as small } from './sheets.js';

const app = $('#bs'), K = 'mtl:backstage', q = new URLSearchParams(location.search);
if (q.get('k')) { store.set(K, q.get('k')); history.replaceState(null, '', location.pathname) }
const k = store.get(K) || '';
let d = null, photo = '', drawn = '', cam = null;
const B = (a, body = {}) => api('/api/roster', { a, k, ...body });

function stopCam() { if (!cam) return; cam.s.getTracks().forEach(t => t.stop()); cancelAnimationFrame(cam.raf); try { cam.ac && cam.ac.close() } catch { } cam = null }
async function testCam(box, btn) {   // the camera and mic on this phone, only here: nothing is sent anywhere
  if (cam) { stopCam(); box.innerHTML = ''; btn.textContent = 'Test my camera and mic'; return }
  busy(btn, true, 'Asking for your camera…');
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: true }); cam = { s, raf: 0, ac: null };
    box.innerHTML = `<div class='bcam'><video autoplay playsinline muted></video><span class='bmic' aria-hidden='true'><i></i></span></div><p class='fine' style='margin-top:10px'>Say something: the gold bar moves when your mic hears you. Only you see this.</p>`; box.querySelector('video').srcObject = s;
    try { const AC = window.AudioContext || window.webkitAudioContext, ac = cam.ac = new AC(), an = ac.createAnalyser(), buf = new Uint8Array(256), bar = box.querySelector('.bmic i'); an.fftSize = 512; ac.createMediaStreamSource(s).connect(an); const go = () => { if (!cam) return; an.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); bar.style.transform = `scaleY(${Math.min(1, m / 60).toFixed(3)})`; cam.raf = requestAnimationFrame(go) }; go() } catch { }
    busy(btn, false); btn.textContent = 'Turn it off';
  } catch (e) { busy(btn, false); box.innerHTML = `<p class='err'>${e && e.name === 'NotAllowedError' ? 'Your phone blocked the camera. Allow the camera and microphone for this site in your browser’s settings, then try again.' : 'No camera or microphone was found on this phone.'}</p>` }
}
const showHtml = s => `<article class='bshow'><span class='n'>${esc(s.title)}</span><p class='s'>${s.status === 'live' ? `<span class='pill live'>Live</span> ` : ''}${esc([s.startsAt && !s.practice ? when(s.startsAt, { both: true }) : String(s.when || '').replace(':00 ', ' '), s.venue].filter(Boolean).join(', '))}</p><div class='acts2'><a class='btn${d.me.done ? ' primary' : ''}' href='${esc(s.booth)}'>${ic('live')}Open my booth</a>${s.practice ? '' : `<button type='button' class='btn' data-x='tell' data-s='${esc(s.slug)}'>${ic('share')}Share the show</button>`}</div></article>`;
const shows = () => d.shows.length ? d.shows.map(showHtml).join('') : `<p class='sub' style='margin-top:-6px'>You’re not on one yet. When ${esc(d.channel.name)} puts you on, it shows up here with your booth.</p>`;
function draw() {
  const m = d.me, L = m.links || {}, c = d.channel, txt = `maxlength='300' inputmode='url' autocapitalize='none' autocorrect='off' spellcheck='false'`; document.title = `${m.name}, ${c.name} · Manifest Live`;
  const page = `<form id='bsF'><p class='sub' style='margin:0 0 20px'>Fans see this on the ${esc(c.name)} channel.</p>
      <div class='field'><span>Photo</span><div class='flyr'><label class='avatar' for='bsPh'${m.photo ? ` style="background-image:url('${esc(m.photo)}')"` : ''}>${m.photo ? '' : esc(m.name[0] || '?')}</label><div><label class='btn' for='bsPh'>${m.photo ? 'Change it' : 'Add a photo'}</label><input type='file' id='bsPh' accept='image/*' class='vh'></div></div></div>
      <label class='field'><span>Artist name</span><input type='text' name='name' maxlength='40' value='${esc(m.name)}' required></label>
      <label class='field'><span>What you do</span><input type='text' name='role' maxlength='60' value='${esc(m.role)}' placeholder='Rapper, singer, producer'></label>
      <label class='field'><span>About you</span><textarea name='bio' maxlength='500' rows='4' placeholder='Your sound, where you’ve played, what you’re working on.'>${esc(m.bio)}</textarea></label>
      <label class='field'><span>Instagram</span><input type='text' name='instagram' maxlength='40' autocapitalize='none' autocorrect='off' spellcheck='false' value='${esc(L.instagram || '')}' placeholder='@you'></label>
      <label class='field'><span>Spotify</span><input type='text' name='spotify' ${txt} value='${esc(L.spotify || '')}' placeholder='Paste your Spotify link'><small>On your Spotify artist page, tap Share, then Copy link.</small></label>
      <label class='field'><span>SoundCloud</span><input type='text' name='soundcloud' ${txt} value='${esc(L.soundcloud || '')}' placeholder='soundcloud.com/yourname'></label>
      ${m.agreed ? '' : `<label class='check'><input type='checkbox' name='agree' required> <span>I’m 18 or older, I’ll only stream music I have the rights to play, and I agree to the <a href='/terms' target='_blank' rel='noopener'>terms</a>.</span></label>`}
      <button class='btn ${m.done ? '' : 'primary '}block'>Save my page</button><p class='err' role='alert'></p></form>`;
  app.innerHTML = `<div class='pagehead'><h1 class='nm'>${esc(m.name)}</h1><p>${m.done ? `You’re on ${esc(c.name)}’s channel. Keep this link: it’s your way in for every show.` : `${esc(c.name)} put you on their channel. Set up your page here, and this link opens your booth on show night.`}</p></div>
    ${m.done ? '' : `<section class='sec' style='padding-top:10px'><h2>Your page</h2>${page}</section>`}
    <section class='sec' id='bsShows'><h2>Your shows</h2><div data-p='shows'>${shows()}</div></section>
    <section class='sec'><h2>On show night</h2><ol class='steps'><li><b class='k'>1</b><div><b>Open your booth</b><p>From this page, and start your camera.</p></div></li><li><b class='k'>2</b><div><b>Wait in the green room</b><p>Fans can’t see you yet. Your booth says when you’re next.</p></div></li><li><b class='k'>3</b><div><b>You’re on</b><p>${esc(c.name)} puts you on stage after a countdown, on the show’s page and in the VR rooms.</p></div></li></ol>
      <div class='acts2'><button type='button' class='btn' data-x='cam'>Test my camera and mic</button></div><p class='fine' style='margin-top:10px'>Test on the phone you’ll perform with.</p><div data-p='cam' style='margin-top:14px'></div></section>
    ${m.done ? `<details class='fold' style='margin-top:38px'><summary>Your page<small>Photo, links and a few words</small></summary><div class='in'>${page}<a class='btn quiet block' href='${esc(c.url)}' target='_blank' rel='noopener'>See the ${esc(c.name)} channel</a></div></details>` : ''}`;
  photo = ''; stopCam();
}
const sorry = t => { app.innerHTML = `<div class='enter'><h1>Backstage</h1><p class='lead'>${esc(t)}</p><a class='btn' href='/'>See what’s on</a></div>` };
async function load() {
  if (!k) return sorry('This page opens from the private link your channel sent you. It’s yours for every show.');
  try { const r = await B('me'); const h = JSON.stringify(r.shows); if (!d) { d = r; draw() } else { d.shows = r.shows; if (h !== drawn) { const e = app.querySelector('[data-p=shows]'); if (e) e.innerHTML = shows() } } drawn = h }
  catch (e) { if (e.status === 404) store.del(K); if (!d) sorry(e.status === 404 ? 'That link doesn’t work any more. Ask your channel to send you a new one.' : e.message) }
}
app.addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (!b) return; if (b.dataset.x === 'cam') return testCam(app.querySelector('[data-p=cam]'), b); if (b.dataset.x === 'tell') { const s = d.shows.find(x => x.slug === b.dataset.s); share(`${s.title}, ${d.channel.name}`, `${location.origin}/watch/${encodeURIComponent(s.slug)}`) } });
app.addEventListener('change', async e => { if (e.target.type !== 'file') return; try { photo = await small(e.target.files[0], 512); const a = app.querySelector('#bsF .avatar'); a.style.backgroundImage = `url('${photo}')`; a.textContent = '' } catch (x) { toast(x.message, true) } });
app.addEventListener('submit', async e => {
  if (e.target.id !== 'bsF') return; e.preventDefault(); const f = e.target, b = f.querySelector('button'), err = f.querySelector('.err'); busy(b, true); err.textContent = '';
  try { const was = d.me.done; d = await B('save', { ...Object.fromEntries(['name', 'role', 'instagram', 'spotify', 'soundcloud', 'bio'].map(n => [n, f[n].value])), photo: photo || undefined, agree: !!(f.agree && f.agree.checked) }); draw(); toast(was ? 'Saved' : 'You’re set up'); if (!was) scrollTo(0, 0) }
  catch (x) { err.textContent = x.message; busy(b, false) }
});
window.addEventListener('pagehide', stopCam);
load(); every(20000, () => { if (!document.hidden) return load() });
