// An artist's own page on a collective's channel (/backstage?k=KEY). The link is theirs for good: no account, no password. They add
// their photo, links and a few words, and every show the channel puts them on shows up here with a button into their stream booth.
// The data is api/roster.js {me, save}. The link is kept on this phone, so opening /backstage again brings them back.
import { $, api, esc, toast, busy, store, shrinkImage, share, every } from './common.js';
import { ic } from './icons.js';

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
    box.innerHTML = `<div class='bcam'><video autoplay playsinline muted></video><span class='bmic' aria-hidden='true'><i></i></span></div><p class='fine' style='margin:9px 0 0'>Say something: the gold bar moves when your mic hears you. Only you see this.</p>`; box.querySelector('video').srcObject = s;
    try { const AC = window.AudioContext || window.webkitAudioContext, ac = cam.ac = new AC(), an = ac.createAnalyser(), buf = new Uint8Array(256), bar = box.querySelector('.bmic i'); an.fftSize = 512; ac.createMediaStreamSource(s).connect(an); const go = () => { if (!cam) return; an.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); bar.style.transform = `scaleY(${Math.min(1, m / 60).toFixed(3)})`; cam.raf = requestAnimationFrame(go) }; go() } catch { }
    busy(btn, false); btn.textContent = 'Turn it off';
  } catch (e) { busy(btn, false); box.innerHTML = `<p class='err'>${e && e.name === 'NotAllowedError' ? 'Your phone blocked the camera. Allow the camera and microphone for this site in your browser’s settings, then try again.' : 'No camera or microphone was found on this phone.'}</p>` }
}
const showHtml = s => `<article class='bshow'><div><b>${esc(s.title)}</b>${s.status === 'live' ? ` <span class='pill live'>Live</span>` : ''}<small>${esc([s.when, s.venue].filter(Boolean).join(' · '))}</small></div><a class='btn primary block' href='${esc(s.booth)}'>${ic('live')}Open my booth</a>${s.practice ? '' : `<button type='button' class='btn block' data-x='tell' data-s='${esc(s.slug)}'>${ic('share')}Share the show</button>`}</article>`;
const shows = () => d.shows.length ? d.shows.map(showHtml).join('') : `<div class='empty'>You're not on a show yet. When ${esc(d.channel.name)} puts you on one, it shows up here with your booth.</div>`;
function draw() {
  const m = d.me, L = m.links || {}, c = d.channel; document.title = `${m.name} · ${c.name} · Manifest Texas Live`;
  app.innerHTML = `<p class='kick'>${esc(c.name)} · Backstage</p><h1>${esc(m.name)}</h1>
    <p class='sub'>${m.done ? 'You’re set up. Keep this link: it’s your way in for every show.' : `${esc(c.name)} put you on their channel. Set up your page, and this link opens your stream booth on show night.`}</p>
    <section class='card' id='bsShows'><h2 style='margin-bottom:12px'>Your shows</h2><div data-p='shows'>${shows()}</div></section>
    <form class='card' id='bsF'><h2>Your page</h2><p class='small steel' style='margin:4px 0 14px'>Fans see this on the ${esc(c.name)} channel.</p>
      <div class='row' style='margin-bottom:14px'><div class='avatar' style="${m.photo ? `background-image:url('${esc(m.photo)}')` : ''}">${m.photo ? '' : esc(m.name[0] || '?')}</div><label class='btn sm'>${m.photo ? 'Change photo' : 'Add your photo'}<input type='file' accept='image/*' hidden></label></div>
      <label class='field'><span>Artist name</span><input type='text' name='name' maxlength='40' value='${esc(m.name)}' required></label>
      <label class='field'><span>What you do</span><input type='text' name='role' maxlength='60' value='${esc(m.role)}' placeholder='Rapper, singer, producer'></label>
      <label class='field'><span>Instagram</span><input type='text' name='instagram' maxlength='40' autocapitalize='none' value='${esc(L.instagram || '')}' placeholder='@you'></label>
      <label class='field'><span>Spotify</span><input type='text' name='spotify' maxlength='300' inputmode='url' autocapitalize='none' autocorrect='off' spellcheck='false' value='${esc(L.spotify || '')}' placeholder='Paste your Spotify link'><small>In Spotify, open your artist page, tap Share, then Copy link.</small></label>
      <label class='field'><span>SoundCloud</span><input type='text' name='soundcloud' maxlength='300' inputmode='url' autocapitalize='none' autocorrect='off' spellcheck='false' value='${esc(L.soundcloud || '')}' placeholder='soundcloud.com/yourname'></label>
      <label class='field'><span>About you</span><textarea name='bio' maxlength='500' rows='4' placeholder='Your sound, where you’ve played, what you’re working on.'>${esc(m.bio)}</textarea></label>
      ${m.agreed ? '' : `<label class='check'><input type='checkbox' name='agree' required> <span>I’m 18 or older, I’ll only stream music I have the rights to play, and I agree to the <a href='/terms' target='_blank' rel='noopener'>terms</a>.</span></label>`}
      <button class='btn primary block'>${m.done ? 'Save' : 'Save my page'}</button>${m.done ? `<a class='btn block' style='margin-top:9px' href='${esc(c.url)}' target='_blank' rel='noopener'>See the ${esc(c.name)} channel</a>` : ''}<p class='err'></p></form>
    <section class='card'><h2>Check your phone</h2><p class='small steel' style='margin:4px 0 12px'>Do this on the phone you'll perform with.</p><button type='button' class='btn block' data-x='cam'>Test my camera and mic</button><div data-p='cam' style='margin-top:12px'></div></section>
    <section class='card'><h2>On show night</h2><ol class='bhow'><li><b>Open your booth</b> from this page and start your camera.</li><li><b>Wait in the green room.</b> Fans can't see you yet, and your booth tells you when you're next.</li><li><b>You're on.</b> ${esc(c.name)} puts you on stage after a countdown, on the watch page and the big screen in the VR venue.</li></ol></section>`;
  photo = ''; stopCam();
}
async function load() {
  if (!k) { app.innerHTML = `<div class='empty' style='margin-top:40px'>Open the private link your channel sent you.<br><br><a class='btn' href='/'>See all shows</a></div>`; return }
  try { const r = await B('me'); const h = JSON.stringify(r.shows); if (!d) { d = r; draw() } else { d.shows = r.shows; if (h !== drawn) { const e = app.querySelector('[data-p=shows]'); if (e) e.innerHTML = shows() } } drawn = h }
  catch (e) { if (e.status === 404) store.del(K); if (!d) app.innerHTML = `<div class='empty' style='margin-top:40px'>${esc(e.message)}<br><br><a class='btn' href='/'>See all shows</a></div>` }
}
app.addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (!b) return; if (b.dataset.x === 'cam') return testCam(app.querySelector('[data-p=cam]'), b); if (b.dataset.x === 'tell') { const s = d.shows.find(x => x.slug === b.dataset.s); share(`${s.title} · ${d.channel.name}`, `${location.origin}/watch/${encodeURIComponent(s.slug)}`) } });
app.addEventListener('change', async e => { if (e.target.type !== 'file') return; try { photo = await shrinkImage(e.target.files[0], 480, 0.8); const a = app.querySelector('#bsF .avatar'); a.style.backgroundImage = `url('${photo}')`; a.textContent = '' } catch (x) { toast(x.message, true) } });
app.addEventListener('submit', async e => {
  if (e.target.id !== 'bsF') return; e.preventDefault(); const f = e.target, b = f.querySelector('button'), err = f.querySelector('.err'); busy(b, true); err.textContent = '';
  try { const was = d.me.done; d = await B('save', { ...Object.fromEntries(['name', 'role', 'instagram', 'spotify', 'soundcloud', 'bio'].map(n => [n, f[n].value])), photo: photo || undefined, agree: !!(f.agree && f.agree.checked) }); draw(); toast(was ? 'Saved' : 'You’re set up'); if (!was) window.scrollTo({ top: 0, behavior: 'smooth' }) }
  catch (x) { err.textContent = x.message; busy(b, false) }
});
window.addEventListener('pagehide', stopCam);
load(); every(20000, () => { if (!document.hidden) return load() });
