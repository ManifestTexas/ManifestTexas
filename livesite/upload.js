// A DJ's own upload page (/upload/SLUG?k=…): the host made a mix competition entry for them ("They'll upload it") and sent this
// link or its QR code. No ticket or login: the link is their key. The mix goes straight from this page to Mux, then into the entry;
// uploading again replaces it, until it plays. The server side is api/lesson.js (upinfo, upmix).
import { $, api, esc, toast, copy, when } from './common.js';
import { ic } from './icons.js';

const slug = decodeURIComponent(location.pathname.split('/')[2] || new URLSearchParams(location.search).get('show') || '');
const key = new URLSearchParams(location.search).get('k') || '';
const root = $('#up');
const AUDIO = 'audio/*,.wav,.mp3,.m4a,.aif,.aiff,.flac';
let info = null, sending = false, pct = 0, file = null, timer = null;
const mmss = s => { s = Math.max(0, Math.floor(+s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` };   // as the control room shows it
const mb = n => n >= 1e9 ? (n / 1e9).toFixed(1) + ' GB' : Math.max(0.1, n / 1e6).toFixed(n < 1e7 ? 1 : 0) + ' MB';
const U = body => api('/api/lesson', { slug, k: key, ...body });
const maxMB = () => (info && info.max) || 500;

async function load() {
  try { info = await U({ a: 'upinfo' }); paint() }
  catch (e) { root.innerHTML = `<div class='uperr'><h1>Upload your mix</h1><p>${esc(e.message)}</p></div>` }
}
// after an upload: check every 5 seconds until the mix is ready (or failed), for up to 15 minutes. Only the status line
// redraws, so nothing they're typing or picking is touched.
function watch() {
  clearInterval(timer); const t0 = Date.now();
  timer = setInterval(async () => {
    if (Date.now() - t0 > 15 * 60 * 1000) return clearInterval(timer);
    let r; try { r = await U({ a: 'upinfo' }) } catch { return }
    info = { ...r, entry: r.entry }; const st = $('#upst'); if (st) st.innerHTML = stateHtml();
    if (r.entry.ok || r.entry.err) {
      clearInterval(timer);
      if (r.entry.ok) toast('Your mix is ready');
      const f = $('#upf'); if (!f || !f.contains(document.activeElement)) paint();
    }
  }, 5000);
}

function stateHtml() {
  const e = info.entry;
  if (sending) return `<div class='upstate' role='status'><span class='ic'><span class='spin'></span></span><div><b>Uploading… <span data-pct>${pct}</span>%</b><span>Keep this page open until it says it's in.</span></div></div>`;
  if (e.ok) return `<div class='upstate ok' role='status'><span class='ic'>${ic('check')}</span><div><b>Your mix is in: ${esc(e.title)}${e.d ? ` · ${mmss(e.d)}` : ''}</b><span>It plays on the night. Upload again only to replace it.</span></div></div>`;
  if (e.err) return `<div class='upstate bad' role='status'><span class='ic'>!</span><div><b>That upload didn't work</b><span>Try again below. An MP3 is the safest pick.</span></div></div>`;
  if (!e.wait) return `<div class='upstate' role='status'><span class='ic'><span class='spin'></span></span><div><b>Your mix is in. It's processing</b><span>That takes a minute or two. You can close this page.</span></div></div>`;
  return '';
}
function fileBits() {
  const l = root.querySelector('.upfile'), n = $('#upname'); if (!l || !n) return;
  l.classList.toggle('has', !!file); l.querySelector('span').innerHTML = ic('music') + (file ? 'Pick a different file' : 'Choose the mix');
  n.textContent = file ? `${file.name} · ${mb(file.size)}` : `MP3 is best. WAV, M4A, AIFF or FLAC work too, up to ${maxMB()} MB.`;
}
function paint() {
  const c = info.contest, e = info.entry, keep = $('#upf'), title = keep ? keep.title.value : null, rights = keep ? keep.rights.checked : false;
  const sub = [e.n, c.artist && c.artist !== c.title ? c.artist : '', c.startsAt ? when(c.startsAt) : ''].filter(Boolean).map(esc).join(' · ');
  const form = info.closed ? `<div class='upcard'><p style='margin:0'>${esc(info.closed)}</p></div>` : `
    <form class='upcard' id='upf'>
      <h2>${e.ok ? 'Replace your mix' : 'Your mix'}</h2>
      <label class='field'><span>Mix title</span><input name='title' type='text' maxlength='60' value='${esc(e.title && e.title !== 'Mix' ? e.title : '')}' placeholder='Winter mix' autocomplete='off'></label>
      <label class='upfile'><input type='file' name='file' accept='${AUDIO}'><span></span></label>
      <p class='upname' id='upname'></p>
      <label class='check'><input type='checkbox' name='rights'><span>It's my mix, and it's OK to play it live</span></label>
      <div data-p='go'></div>
    </form>`;
  root.innerHTML = `<div class='uphead'><div class='kick'>${esc(c.title || 'Mix competition')}</div><h1>Upload your mix</h1><p class='sub'>${sub}</p></div>
    <div id='upst'>${stateHtml()}</div>${form}
    ${info.closed ? '' : `<div class='upmore'>Mix on a computer? Open this same link there.<br><button type='button' class='btn sm' id='uplink'>Copy the link</button></div>`}
    <p class='fine' style='text-align:center;margin-top:18px'>This link is your key to this entry. Keep it to yourself.</p>`;
  const f = $('#upf');
  if (f) {
    if (title !== null) f.title.value = title;
    f.rights.checked = rights;
    f.file.addEventListener('change', () => { file = (f.file.files && f.file.files[0]) || null; fileBits() });
    f.addEventListener('submit', send);
    fileBits(); goBits();
  }
  const cl = $('#uplink'); if (cl) cl.addEventListener('click', () => copy(location.href, 'Link copied. Open it on the computer with your mix.'));
}
// the form's last row: the button, or the progress bar while it sends
function goBits() {
  const f = $('#upf'); if (!f) return;
  for (const el of f.querySelectorAll('input')) el.disabled = sending;
  f.querySelector('[data-p=go]').innerHTML = sending ? `<p class='uppct'><span data-pct>${pct}</span>% sent</p><div class='upbar'><i style='width:${pct}%'></i></div>`
    : `<button class='btn primary block' type='submit'>${info.entry.ok ? 'Upload and replace' : 'Upload the mix'}</button>`;
}

async function send(ev) {
  ev.preventDefault(); if (sending) return;
  const f = ev.target, title = f.title.value.trim();
  if (!file) return toast('Choose the mix file first.', true);
  if (file.size > maxMB() * 1024 * 1024) return toast(`That file is too big (${maxMB()} MB most). Try an MP3.`, true);
  if (!f.rights.checked) return toast('Tick the box to confirm it\u2019s OK to play this mix live.', true);
  clearInterval(timer); sending = true; pct = 0; goBits(); $('#upst').innerHTML = stateHtml();
  try {
    const r = await U({ a: 'upmix', title, rights: true });
    await put(r.url, file, p => {
      const n = Math.floor(p * 100); if (n === pct) return; pct = n;
      const bar = root.querySelector('.upbar i'); if (bar) bar.style.width = n + '%';
      for (const s of root.querySelectorAll('[data-pct]')) s.textContent = n;
    });
    sending = false; file = null;
    info.entry = { ...info.entry, title: title || info.entry.title, wait: false, ok: false, err: false };
    toast('Uploaded. It finishes processing in a minute or two.');
    paint(); const ff = $('#upf'); if (ff) { ff.rights.checked = false; ff.title.value = title }
    watch();
  } catch (e) { sending = false; goBits(); $('#upst').innerHTML = stateHtml(); toast(e.message, true) }
}
function put(url, f, prog) {
  return new Promise((res, rej) => {
    const x = new XMLHttpRequest(); x.open('PUT', url);
    x.upload.onprogress = e => { if (e.lengthComputable) prog(e.loaded / e.total) };
    x.onload = () => x.status < 300 ? res() : rej(new Error('The upload stopped. Try again.'));
    x.onerror = () => rej(new Error('The upload stopped. Check your connection and try again.'));
    x.send(f);
  });
}
// leaving mid-upload loses it, so the browser asks first
addEventListener('beforeunload', e => { if (sending) { e.preventDefault(); e.returnValue = '' } });

if (!slug || !key) root.innerHTML = `<div class='uperr'><h1>Upload your mix</h1><p>This link is missing its key. Ask the host to send it again.</p></div>`;
else load();
