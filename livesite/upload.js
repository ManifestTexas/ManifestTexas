// A DJ's own upload page (/upload/SLUG?k=…). The link is their key: no ticket, no login. The mix goes straight from this page to Mux, and it's the
// entry's mix once all of it is here and ready, not before: until then the one they sent earlier stays. This page always says which of those is
// true. The server side is api/lesson.js (upinfo, upmix) and lib/lineup.js.
import { $, api, esc, toast, copy } from './common.js';
import { showTime } from './time.js';

const slug = decodeURIComponent(location.pathname.split('/')[2] || new URLSearchParams(location.search).get('show') || '');
const key = new URLSearchParams(location.search).get('k') || '', root = $('#up');
const AUDIO = 'audio/*,.wav,.mp3,.m4a,.aac,.aif,.aiff,.flac', SOUND = /\.(wav|mp3|m4a|aac|aif|aiff|flac|ogg|opus|wma)$/i;
let info = null, sending = false, pct = 0, file = null, long = 0, dropped = 0, timer = null, sent = 0;
const mmss = s => { s = Math.max(0, Math.floor(+s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}` };
const mb = n => !n ? 'Empty' : n >= 1e9 ? (n / 1e9).toFixed(1) + ' GB' : Math.max(.1, n / 1e6).toFixed(n < 1e7 ? 1 : 0) + ' MB';
const U = body => api('/api/lesson', { slug, k: key, ...body }), maxMB = () => (info && info.max) || 500;
const have = e => e.ok || e.next === 'here', name = e => e.title && e.title !== 'Mix' ? `“${e.title}”` : 'Your mix', at = ms => showTime(ms).at;
const oops = (h, p, again) => { root.innerHTML = `<div class='pt'><h1>${esc(h)}</h1><p>${esc(p)}</p>${again ? `<div class='cpgo'><button type='button' class='btn primary' id='upagain'>Try again</button></div>` : ''}</div>`; const b = $('#upagain'); if (b) b.addEventListener('click', load) };

async function load() {
  try { info = await U({ a: 'upinfo' }); paint(); if (moving()) watch() }
  catch (e) { oops('Send your mix', e.message, e.status !== 401) }
}
const moving = () => { const e = info && info.entry; return !!e && (e.next === 'sending' || e.next === 'here' || (!e.ok && !e.err && !e.wait)) };
// while something is on its way: asked every 5 seconds, for up to 15 minutes. Only the lines on top change, so nothing being typed is touched
function watch() {
  clearInterval(timer); const t0 = Date.now(); let was = JSON.stringify(info.entry);
  timer = setInterval(async () => {
    if (sending) return; if (Date.now() - t0 > 9e5) return clearInterval(timer);
    let r; try { r = await U({ a: 'upinfo' }) } catch { return } if (sending) return; info = r; const now = JSON.stringify(r.entry); if (now === was) return; was = now;
    if (!moving()) { clearInterval(timer); if (sent && r.entry.ok && !r.entry.next) toast('Your mix is in'); sent = 0 } paint();
  }, 5000);
}

// where the mix is, in words. One of these is always true
function state() {
  const e = info.entry, had = e.ok ? ` Until then, ${name(e)} stays in.` : '';
  if (info.closed && !sending) return e.ok ? ['Your mix is in', `${name(e)}${e.d ? `, ${mmss(e.d)} long` : ''}.`, 'ok'] : ['No mix came in', '', ''];   // too late to send one: the line under it says why
  if (sending) return ['Sending your mix', `Keep this page open until it says it’s here.${had}`, 'bar'];
  if (e.next === 'here' || (!e.next && !e.ok && !e.err && !e.wait)) return ['It’s here', `We’re getting it ready to play. That takes a minute or two, and you can close this page.${e.e ? ` We’ll email ${e.e} when it’s in.` : ''}${had}`, 'busy'];
  if (dropped) return [e.ok ? `The new one didn’t make it` : 'Your mix isn’t here yet', `The signal dropped at ${dropped}%. ${file ? 'Send it again below.' : 'Pick the file again and send it.'}${e.ok ? ` ${name(e)} is still in.` : ''}`, 'bad'];
  if (e.next === 'sending') return ['Not here yet', `An upload started at ${at(e.nextAt)} and hasn’t finished. If it’s running on another screen, leave it there. If not, send it again.${had}`, ''];
  if (e.next === 'failed' && e.ok) return ['The new one didn’t work', `${name(e)} is still in. To replace it, send the new one again. An MP3 is the safest pick.`, 'bad'];
  if (e.err || e.next === 'failed') return ['That upload didn’t work', 'Your spot is safe. Send it again below. An MP3 is the safest pick.', 'bad'];
  if (e.ok) return ['Your mix is in', `${name(e)}${e.d ? `, ${mmss(e.d)} long` : ''}. It plays on the night. Play it here to check it’s the right one.`, 'ok'];
  return ['Your spot is waiting for a mix', 'Send it any time before the show. You can replace it until it plays.', ''];
}
const top = () => { const [h, p, k] = state(), e = info.entry; return `<div class='cpst' role='status'><h2>${esc(h)}</h2><p>${esc(p)}</p>${k === 'bar' ? `<div class='upbar' role='progressbar' aria-label='Sent' aria-valuemin='0' aria-valuemax='100' aria-valuenow='${pct}'><i style='width:${pct}%'></i></div><p class='uppct'><b data-pct>${pct}</b>% sent${file ? ` of ${mb(file.size)}` : ''}</p>` : k === 'busy' ? `<div class='upbar go'><i></i></div>` : ''}${e.ok && e.u && !sending && !info.closed ? `<audio controls preload='none' src='${esc(e.u)}'></audio>` : ''}</div>` };
function pick() {
  const l = $('.upfile'), n = $('#upname'); if (!l) return; l.classList.toggle('has', !!file); l.querySelector('b').textContent = file ? file.name : 'Choose the file'; l.querySelector('small').textContent = file ? `${long ? mmss(long) + ' long, ' : ''}${mb(file.size)}. Tap to pick a different one.` : `MP3 is best. WAV, M4A, AIFF and FLAC work too, up to ${maxMB()} MB.`; if (n) n.textContent = '';
}
// how long it is, before it's sent: the quickest way to notice it's the wrong file
function measure(f) { long = 0; const a = new Audio(), u = URL.createObjectURL(f), end = () => URL.revokeObjectURL(u); a.preload = 'metadata'; a.onloadedmetadata = () => { if (f === file && Number.isFinite(a.duration)) { long = a.duration; pick() } end() }; a.onerror = end; a.src = u }

function paint() {
  const c = info.contest, e = info.entry, old = $('#upf'), title = old ? old.title.value : [e.next && e.next !== 'failed' && e.nextTitle, e.title, e.nextTitle].find(x => x && x !== 'Mix') || '', ok = old ? old.rights.checked : false, t = showTime(c.startsAt);
  document.title = `Send your mix: ${c.title || 'the competition'} · Manifest Live`;
  root.innerHTML = `<div class='pt'><h1>Send your mix</h1><p>${esc([e.n, c.title || 'the competition'].filter(Boolean).join(', '))}${t.ok ? `<br>${esc(t.line)}` : ''}</p></div><div class='upcols'><div>${top()}
    ${info.closed ? `<p class='upshut'>${esc(info.closed)}</p>` : `<form class='cf upform' id='upf' novalidate>
      <label class='field'><span>Its name</span><input name='title' type='text' maxlength='60' value='${esc(title)}' placeholder='Winter mix' autocomplete='off' enterkeyhint='done'></label>
      <label class='upfile'><input type='file' name='file' accept='${AUDIO}'><b></b><small></small></label>
      <label class='check'><input type='checkbox' name='rights'><span>I have the rights to play this mix, and it’s OK to play it live here.</span></label>
      <p class='err' role='alert'></p><button class='btn ${have(e) ? '' : 'primary'} block' type='submit'></button></form>`}</div>
    <aside><div class='lrows'>${info.note ? `<div><b>The rules</b><span>${esc(info.note)}</span></div>` : ''}<div><b>On a computer?</b><span>Open this same link there. <button type='button' class='linkish' id='uplink' style='min-height:44px'>Copy the link</button></span></div><div><b>Keep it to yourself</b><span>This link is your key. Anyone who has it can replace your mix.</span></div><div><b>The competition</b><span><a href='/compete/${encodeURIComponent(slug)}'>Dates, rules and how it’s judged</a></span></div></div></aside></div>`;
  if (info.closed && !sending) return done(c, e, t);
  const f = $('#upf'); if (f) {
    f.rights.checked = ok; f.file.addEventListener('change', () => { const x = f.file.files && f.file.files[0]; if (!x) return; clear(f); file = x; dropped = 0; pick(); measure(x) });
    f.addEventListener('submit', send); f.addEventListener('change', () => clear(f)); pick(); go();
  }
  $('#uplink').addEventListener('click', () => copy(location.href, 'Copied. Open it on the computer that has your mix.'));
}
// their mix has played, or the show is over: nothing left to send, and their link leads to how they did
function done(c, e, t) {
  const over = /over/.test(info.closed); clearInterval(timer);
  document.title = `${c.title || 'The competition'} · Manifest Live`;
  root.innerHTML = `<div class='pt'><h1>${e.ok ? 'Thanks for playing' : 'Send your mix'}</h1><p>${esc([e.n, c.title || 'the competition'].filter(Boolean).join(', '))}${t.ok ? `<br>${esc(t.line)}` : ''}</p></div>
    <div class='cpst'><p>${e.ok ? over ? 'The show is over.' : `${esc(name(e))} has played. Once the winner is named, how you did is on the competition’s page.` : esc(`${info.closed} No mix came in.`)}</p><div class='cpgo'><a class='btn ${over ? 'primary' : ''}' href='/compete/${encodeURIComponent(slug)}#k=${encodeURIComponent(key)}'>${over ? 'See how it came out' : 'The competition’s page'}</a></div></div>`;
}
function go() { const f = $('#upf'); if (!f) return; for (const x of f.querySelectorAll('input')) x.disabled = sending; const b = f.querySelector('[type=submit]'); b.disabled = sending; b.textContent = sending ? 'Sending…' : have(info.entry) ? 'Replace my mix' : 'Send my mix' }
const clear = f => { $('.err', f).textContent = ''; for (const m of f.querySelectorAll('.fx-msg')) m.remove(); for (const m of f.querySelectorAll('.fx-bad')) m.classList.remove('fx-bad') };
const mark = (el, msg) => { const m = document.createElement('small'); m.className = 'fx-msg'; m.setAttribute('role', 'alert'); m.textContent = msg; el.after(m); (el.matches('.check') ? el.firstElementChild : el).classList.add('fx-bad') };
const show = () => { const s = $('.cpst'); if (s) s.outerHTML = top(); go() };

async function send(ev) {
  if (ev) ev.preventDefault(); if (sending) return; const f = $('#upf'); clear(f);
  const bad = !file ? 'Choose the file first.' : !file.size ? 'That file is empty. Pick another one, or save the mix again as an MP3.' : !/^audio\//.test(file.type) && !SOUND.test(file.name) ? 'That isn’t a sound file. Pick an MP3, WAV, M4A, AIFF or FLAC.' : file.size > maxMB() * 1048576 ? `That file is ${mb(file.size)}, and the most is ${maxMB()} MB. Save it as an MP3 and it will fit.` : '';
  if (bad) mark($('.upfile'), bad); if (!f.rights.checked) mark(f.rights.closest('.check'), 'Tick this box to send it.');
  if (bad || !f.rights.checked) return $('.fx-msg').scrollIntoView({ block: 'center', behavior: 'smooth' });
  clearInterval(timer); sending = true; pct = 0; dropped = 0; show(); $('.cpst').scrollIntoView({ block: 'center', behavior: 'smooth' });
  let wake = null; try { wake = await navigator.wakeLock.request('screen') } catch { }   // a phone that falls asleep stops sending
  try {
    const title = f.title.value.trim(), r = await U({ a: 'upmix', title, rights: true });
    await put(r.url, file, p => { const n = Math.floor(p * 100); if (n === pct) return; pct = n; const b = $('.upbar'); if (b) { b.setAttribute('aria-valuenow', n); b.firstElementChild.style.width = n + '%' } const s = $('[data-pct]'); if (s) s.textContent = n });
    sending = false; sent = 1; file = null; f.rights.checked = false; const e = info.entry; info.entry = { ...e, next: 'here', nextTitle: title || e.title, nextAt: Date.now(), wait: false, err: false }; paint(); toast('All of it arrived'); watch();
  } catch (e) {
    sending = false; if (e.cut) { dropped = Math.max(1, pct); show(); if (navigator.onLine === false) { $('.err', f).textContent = 'It starts again by itself when you’re back online.'; addEventListener('online', () => { if (!sending && dropped && file) send() }, { once: true }) } $('.cpst').scrollIntoView({ block: 'center', behavior: 'smooth' }) } else { show(); $('.err', f).textContent = e.message }
  }
  try { if (wake) wake.release() } catch { }
}
function put(url, f, prog) {
  return new Promise((res, rej) => {
    const x = new XMLHttpRequest(), cut = () => rej(Object.assign(new Error('The signal dropped.'), { cut: 1 })); x.open('PUT', url);
    x.upload.onprogress = e => { if (e.lengthComputable) prog(e.loaded / e.total) }; x.onload = () => x.status < 300 ? res() : cut(); x.onerror = x.onabort = cut; x.send(f);
  });
}
addEventListener('beforeunload', e => { if (sending) { e.preventDefault(); e.returnValue = '' } });   // leaving now would lose it, so the browser asks first

if (!slug || !key) oops('Send your mix', 'This link is missing its key. Open the link in the email we sent you, or ask the host to send it again.'); else load();
