// Production lessons in the control room (/admin#show/ID, and the artist studio), plus a "🎓 Production lesson" button on
// the shows list. Three cards:
//   #lsset   Pre-show (top): turn the show into a lesson (stems, stem pack link, flip deadline) or a flip night.
//   #lslive  Live (top): the stems everyone hears in your mix, raised hands (take the chair), steps that become replay
//            chapters; on a flip night, the flips to play for everyone, live votes and the winner.
//   #lsafter Post-show (top): the flips that came in.
// Sits beside admin.js like the other control room cards; the server side is api/lesson.js.
import { $, $$, api, esc, toast, store, busy, every } from './common.js';
import { deck, offsetFrom, mmss } from './lessonplay.js';

const app = $('#app');
const DJ = location.pathname.startsWith('/studio');
const auth = () => ({ headers: { authorization: 'Bearer ' + store.get(DJ ? 'mtl:dj' : 'mtl:admin') } });
const LS = body => api('/api/lesson', body, auth());
const ADM = body => api('/api/admin', body, auth());
const showIdNow = () => { const m = /^#show[/]([A-Za-z0-9_-]+)$/.exec(location.hash); return m ? m[1] : null };
const STEPS = ['Drums', '808', 'Bass', 'Melody', 'Vocals', 'Mix', 'Master'];
const D = deck();
let cur = null, data = null, off = 0, set = null, live = null, after = null, timer = null, lessons = null, mode = null;
let mix = {}, seekTo = 0, hear = false, uploading = false, preview = null, previewId = '';
const drawn = {};
const part = (root, sel, html) => { const el = root && root.querySelector(sel); if (!el || drawn[sel] === html) return; drawn[sel] = html; el.innerHTML = html };
const st = () => (data && data.st) || {};
const pos = () => { const s = st(); return s.p ? (Date.now() + off - s.at) / 1000 : s.pos || 0 };
const stemLen = () => Math.max(0, ...((data && data.stems) || []).map(t => t.d || 0));
const lessonOn = () => !!(data && data.lesson && data.lesson.on);
const night = () => lessonOn() && !!data.lesson.from;

/* ---------- talking to the server ---------- */
async function load() {
  const id = cur; if (!id) return;
  try {
    const t0 = Date.now(), r = await LS({ a: 'get', id });
    if (id !== cur) return;
    off = offsetFrom(t0, r); data = r; paint();
  } catch (e) { if (e.status === 401) return; if (set && !data) set.querySelector('[data-p=err]').textContent = e.message }
}
async function act(body, b) {
  busy(b, true);
  try { const r = await LS({ id: cur, ...body }); if (r.st && data) data.st = r.st; if (r.lesson !== undefined) data = r; paint(); return r }
  catch (e) { toast(e.message, true) }
  finally { if (b && b.isConnected) busy(b, false) }
}

/* ---------- Pre-show: set it up ---------- */
function setHtml() {
  return `<h2 style='margin:0 0 4px'>🎓 Production lesson</h2>
    <p class='small steel' style='margin:0 0 10px'>Break down how you made a track. Fans hear the stems on their own phone, raise a hand to ask, grab the stem pack and send in a flip for a flip night.</p>
    <div class='chips' role='radiogroup' aria-label='Lesson'>${[['off', 'Off'], ['lesson', 'Lesson'], ['night', 'Flip night']].map(([k, l]) => `<button type='button' role='radio' data-mode='${k}'>${l}</button>`).join('')}</div>
    <p class='err' data-p='err'></p>
    <div data-p='lesson' hidden>
      <h3 style='margin:4px 0 6px'>Stems</h3>
      <div data-p='stems'></div>
      <label class='check' style='margin-top:10px'><input type='checkbox' data-p='rights'><span>I own these stems or have the rights to share them</span></label>
      <label class='btn sm'>+ Add stems<input type='file' data-p='files' accept='audio/*,.wav,.mp3,.m4a,.aif,.aiff,.flac' multiple hidden></label>
      <p class='fine'>One file per stem: drums, 808, melody, vocals. Each is named from its file name, and fans can solo or mute each one.</p>
      <div class='sep'></div>
      <form data-f='pack'>
        <label class='field'><span>Stem pack link (Dropbox, Google Drive…)</span><input name='pack' type='url' placeholder='https://' inputmode='url'></label>
        <label class='field'><span>Flips due by</span><input name='deadline' type='date'></label>
        <p class='fine' style='margin:-4px 0 10px'>Ticket holders get a Download button for the pack and can send in their flip until the end of that day.</p>
        <button class='btn sm primary'>Save</button>
      </form>
    </div>
    <div data-p='night' hidden>
      <label class='field'><span>Play flips from</span><select data-p='from'><option value=''>Loading your lessons…</option></select></label>
      <button type='button' class='btn sm primary' data-x='night'>Save</button>
      <p class='fine'>Fans who send a flip in on that lesson get played here. Their phones play each flip in sync while you react, and the crowd votes.</p>
    </div>`;
}
function paintSet() {
  if (!set) return;
  const m = mode || (!lessonOn() ? 'off' : night() ? 'night' : 'lesson');
  for (const b of $$('[data-mode]', set)) b.classList.toggle('on', b.dataset.mode === m), b.setAttribute('aria-checked', b.dataset.mode === m);
  set.querySelector('[data-p=lesson]').hidden = m !== 'lesson';
  set.querySelector('[data-p=night]').hidden = m !== 'night';
  if (!data) return;
  const stems = data.stems || [];
  part(set, '[data-p=stems]', stems.length ? stems.map((t, i) => `<div class='lsli'><div class='grow'><b>${esc(t.t)}</b><small>${t.err ? '⚠️ Upload failed. Remove it and try again.' : t.ok ? `Ready · ${mmss(t.d)}` : 'Processing…'}</small></div>
      <button type='button' class='btn sm ghost' data-stem='${esc(t.id)}' data-dir='-1' ${i ? '' : 'disabled'} aria-label='Move up'>↑</button><button type='button' class='btn sm ghost' data-stem='${esc(t.id)}' data-dir='1' ${i < stems.length - 1 ? '' : 'disabled'} aria-label='Move down'>↓</button><button type='button' class='btn sm ghost' data-delstem='${esc(t.id)}' aria-label='Remove'>✕</button></div>`).join('')
    : `<p class='muted small'>No stems yet.</p>`);
  const f = set.querySelector('[data-f=pack]'), L = data.lesson || {};
  if (f && !f.contains(document.activeElement) && f.dataset.seen !== JSON.stringify([L.pack, L.deadline])) { f.pack.value = L.pack || ''; f.deadline.value = L.deadline || ''; f.dataset.seen = JSON.stringify([L.pack, L.deadline]) }
  if (m === 'night') loadMine();
}
async function loadMine() {
  if (lessons) return paintMine();
  lessons = [];
  try { lessons = (await LS({ a: 'mine' })).lessons.filter(x => x.id !== cur) } catch (e) { toast(e.message, true) }
  paintMine();
}
function paintMine() {
  const sel = set && set.querySelector('[data-p=from]'); if (!sel) return;
  const want = (data && data.lesson && data.lesson.from) || sel.value;
  sel.innerHTML = `<option value=''>${lessons.length ? 'Pick one of your lessons' : 'No lessons yet: make one first'}</option>` + lessons.map(x => `<option value='${esc(x.id)}'>${esc(x.t)}${x.at ? ' · ' + esc(new Date(x.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'America/Chicago' })) : ''}</option>`).join('');
  sel.value = want || '';
}
async function addStems(files) {
  if (uploading) return toast('Stems are still uploading.', true);
  if (!set.querySelector('[data-p=rights]').checked) return toast('Tick the box to confirm you own these stems or have the rights to share them.', true);
  uploading = true;
  try {
    for (const [i, f] of files.entries()) {
      if (f.size > 300 * 1024 * 1024) { toast(`${f.name} is too big (300 MB most).`, true); continue }
      const name = f.name.replace(/\.[a-z0-9]+$/i, '').replace(/[_]+/g, ' ').trim().slice(0, 40) || 'Stem';
      toast(`Uploading ${name} (${i + 1} of ${files.length})…`);
      const r = await LS({ a: 'stem', id: cur, name, rights: true });
      await put(r.url, f, p => { const s = set.querySelector('[data-p=err]'); if (s) s.textContent = '' ; drawn.up = p; const t = set.querySelector('[data-p=stems] .lsli:last-child small'); if (t) t.textContent = `Uploading ${Math.round(p * 100)}%` });
      await load();
    }
    toast('Stems uploaded. They finish processing in a minute or two.');
  } catch (e) { toast(e.message, true) }
  finally { uploading = false; load() }
}
function put(url, file, prog) {
  return new Promise((res, rej) => {
    const x = new XMLHttpRequest(); x.open('PUT', url);
    x.upload.onprogress = e => { if (e.lengthComputable) prog(e.loaded / e.total) };
    x.onload = () => x.status < 300 ? res() : rej(new Error('The upload stopped. Try again.'));
    x.onerror = () => rej(new Error('The upload stopped. Check your connection and try again.'));
    x.send(file);
  });
}

/* ---------- Live: stems for everyone, hands, steps / flip night ---------- */
function liveHtml() {
  return night() ? `<h2 style='margin:0 0 6px'>🔥 Flip night</h2>
      <div data-p='now'></div><div data-p='win'></div>
      <div data-p='flips'></div>
      <label class='check' style='margin-top:10px'><input type='checkbox' data-p='hear'><span>Hear it here too (leave off if your stream already picks up this computer's sound)</span></label>
      <p class='fine'>Each flip plays on every fan's phone at the same moment, so react on the mic. Fans vote 🔥 while it plays.</p>`
    : `<h2 style='margin:0 0 6px'>🎓 Lesson</h2>
      <div class='lsrow'><b>Stems for everyone</b><span class='lspos' data-p='pos'>0:00</span></div>
      <div class='chips' data-p='mix'></div>
      <input type='range' class='lsseek' data-p='seek' min='0' max='1' step='1' value='0' aria-label='Where to play from'>
      <div class='row' style='gap:6px;flex-wrap:wrap'><button type='button' class='btn sm primary' data-x='play'>▶ Play for everyone</button><button type='button' class='btn sm' data-x='pause'>⏸ Pause</button><button type='button' class='btn sm ghost' data-x='stop'>⏹ Stop</button></div>
      <label class='check' style='margin-top:10px'><input type='checkbox' data-p='hear'><span>Hear it here too (leave off if your stream already picks up this computer's sound)</span></label>
      <p class='fine' style='margin-top:-4px'>Fans hear the stems on their own phone in your mix (tap a stem to solo or mute it for everyone), and can switch to their own mix. Pause your music software while the stems play.</p>
      <div class='sep'></div>
      <div class='lsrow'><h3 style='margin:0'>✋ Raised hands</h3><button type='button' class='btn sm ghost' data-x='clearhands'>Clear all</button></div>
      <div data-p='hands' style='margin-top:6px'></div>
      <div class='sep'></div>
      <h3 style='margin:0 0 4px'>Mark a step</h3><p class='fine' style='margin:0'>Fans see it as now playing, and each step becomes a chapter in the replay.</p>
      <div class='chips'>${STEPS.map(s => `<button type='button' data-step='${s}'>${s}</button>`).join('')}</div>
      <form data-f='step' class='row'><input class='grow' type='text' name='step' maxlength='60' placeholder='Another step (e.g. Chopping the sample)'><button class='btn sm'>Mark</button></form>`;
}
function paintLive() {
  if (!live || !data) return;
  const s = st();
  if (night()) {
    const flips = data.flips || [], now = flips.find(f => s.m === 'flip' && f.id === s.f);
    part(live, '[data-p=now]', now ? `<div class='lsnow'><small class='steel'>NOW PLAYING${s.p ? '' : ' (stopped)'}</small><b>${esc(now.title)}</b><span class='steel'>by ${esc(now.n)} · 🔥 ${s.fv || now.v || 0} vote${(s.fv || now.v) === 1 ? '' : 's'}</span>
        <div class='row' style='margin-top:8px;gap:6px'><button type='button' class='btn sm' data-x='stop'>⏹ Stop</button><button type='button' class='btn sm vip' data-win='${esc(now.id)}'>🏆 Make it the winner</button></div></div>` : '');
    part(live, '[data-p=win]', s.w ? `<div class='lswin'>🏆 <b>${esc(s.w.t)}</b> by ${esc(s.w.n)} won flip night</div>` : '');
    part(live, '[data-p=flips]', flips.length ? flips.map(f => `<div class='lsli${now && now.id === f.id ? ' on' : ''}'><div class='grow'><b>${esc(f.title)}</b><small>${esc(f.n)} · 🔥 ${f.v}${f.ok ? '' : f.err ? ' · ⚠️ failed' : ' · processing'}</small></div>
        <button type='button' class='btn sm primary' data-flip='${esc(f.id)}' ${f.ok ? '' : 'disabled'}>▶ Play</button><button type='button' class='btn sm ghost' data-delflip='${esc(f.id)}' aria-label='Remove'>✕</button></div>`).join('')
      : `<p class='muted'>No flips yet. Fans send them in from the lesson's watch page before its deadline.</p>`);
  } else {
    const stems = (data.stems || []).filter(t => t.ok), want = s.m === 'stems' && s.mix ? s.mix : mix;
    part(live, '[data-p=mix]', stems.length ? stems.map(t => `<button type='button' data-mix='${esc(t.id)}' class='${want[t.id] === 0 ? 'mute' : 'on'}'>${esc(t.t)}</button>`).join('') : `<span class='muted small'>Add stems in Pre-show first.</span>`);
    const sk = live.querySelector('[data-p=seek]'), len = Math.ceil(stemLen()) || 1;
    if (sk && document.activeElement !== sk) { sk.max = len; sk.value = Math.min(len, s.m === 'stems' && s.p ? pos() : seekTo) }
    const hands = data.hands || [];
    part(live, '[data-p=hands]', hands.length ? hands.map(h => `<div class='lsli${h.chair ? ' on' : ''}'><div class='grow'><b>${esc(h.n)}</b>${h.vip ? ` <span class='pill vip'>VIP</span>` : ''}<small>${esc(h.city || '')}${h.chair ? ' · in the chair' : ''}</small>${h.q ? `<q>${esc(h.q)}</q>` : ''}</div>
        ${h.chair ? '' : `<button type='button' class='btn sm primary' data-chair='${esc(h.uk)}'>Take the chair</button>`}<button type='button' class='btn sm ghost' data-done='${esc(h.uk)}'>Done</button></div>`).join('')
      : `<p class='muted small'>No hands up. Fans tap ✋ Ask on the watch page.</p>`);
  }
  tickPos();
}
function tickPos() {
  const s = st(), el = live && live.querySelector('[data-p=pos]');
  if (el) el.textContent = s.m === 'stems' && s.p ? `▶ ${mmss(pos())} / ${mmss(stemLen())}` : `${mmss(+((live.querySelector('[data-p=seek]') || {}).value || 0))} / ${mmss(stemLen())}`;
  // hear it here: this computer follows the same clock
  if (hear && s.m) {
    if (s.m === 'flip' && s.fu) D.tracks([{ id: s.f, u: s.fu, d: s.fd }]); else D.tracks(((data && data.stems) || []).filter(t => t.ok).map(t => ({ id: t.id, u: t.u, d: t.d })));
    D.follow(s, off);
  } else D.stop();
}

/* ---------- Post-show: the flips that came in ---------- */
function paintAfter() {
  if (!after || !data) return;
  const flips = data.flips || [], L = data.lesson || {};
  part(after, '[data-p=list]', `<p class='small steel' style='margin:0 0 8px'>${flips.length} flip${flips.length === 1 ? '' : 's'} in${L.deadline ? ` · due by ${esc(new Date(L.deadline + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }))}${L.open ? '' : ' (closed)'}` : ''}</p>
    ${flips.map(f => `<div class='lsli'><div class='grow'><b>${esc(f.title)}</b><small>${esc(f.n)}${f.e ? ' · ' + esc(f.e) : ''} · ${f.ok ? mmss(f.d) : f.err ? '⚠️ upload failed' : 'processing'}</small></div>
      ${f.ok ? `<button type='button' class='btn sm' data-listen='${esc(f.id)}'>${previewId === f.id ? '⏹ Stop' : '▶ Listen'}</button>` : ''}<button type='button' class='btn sm ghost' data-delflip='${esc(f.id)}' aria-label='Remove'>✕</button></div>`).join('')}`);
}

/* ---------- events ---------- */
async function onClick(e) {
  const b = e.target.closest('button'); if (!b || !cur) return;
  const d = b.dataset;
  if (d.mode) {
    if (d.mode === 'night') { mode = 'night'; paintSet(); return }
    mode = null; return act({ a: 'setup', on: d.mode === 'lesson', from: '' }, b).then(() => { if (d.mode === 'lesson') toast('Lesson on. It plays like a recording session: clips off, the VR opens in the Control Room.') });
  }
  if (d.x === 'night') { const f = set.querySelector('[data-p=from]').value; if (!f) return toast('Pick the lesson to play flips from.', true); mode = null; return act({ a: 'setup', on: true, from: f }, b).then(r => r && toast('Flip night is set. Find it in the Live tab.')) }
  if (d.stem) return act({ a: 'movestem', sid: d.stem, dir: +d.dir }, b);
  if (d.delstem) { if (!confirm('Remove this stem?')) return; return act({ a: 'delstem', sid: d.delstem }, b) }
  if (d.mix) {
    const s = st(), m = { ...(s.m === 'stems' && s.mix ? s.mix : mix) }; m[d.mix] = m[d.mix] === 0 ? 1 : 0; mix = m;
    if (s.m === 'stems') return act({ a: 'mix', mix: m }); paintLive(); return;
  }
  if (d.x === 'play') { const sk = live.querySelector('[data-p=seek]'); seekTo = +sk.value || 0; return act({ a: 'play', pos: seekTo, mix }, b) }
  if (d.x === 'pause') return act({ a: 'pause' }, b).then(() => { seekTo = st().pos || 0 });
  if (d.x === 'stop') return act({ a: 'stop' }, b).then(() => { seekTo = 0 });
  if (d.x === 'clearhands') { if (!confirm('Put every hand down?')) return; return act({ a: 'clearhands' }, b) }
  if (d.chair) return act({ a: 'chair', uk: d.chair }, b).then(r => r && toast("They're in the chair: their question is on screen and in chat."));
  if (d.done) return act({ a: 'done', uk: d.done }, b);
  if (d.step) return mark(d.step, b);
  if (d.flip) return act({ a: 'play', flip: d.flip }, b);
  if (d.win) { if (!confirm('Make this flip the winner? Everyone watching gets told.')) return; return act({ a: 'winner', fid: d.win }, b).then(r => r && toast('Winner announced 🏆')) }
  if (d.delflip) { if (!confirm('Remove this flip? It cannot be undone.')) return; return act({ a: 'delflip', fid: d.delflip }, b) }
  if (d.listen) {
    if (preview) { preview.pause(); preview = null }
    if (previewId === d.listen) { previewId = ''; return paintAfter() }
    const f = (data.flips || []).find(x => x.id === d.listen); if (!f || !f.u) return;
    previewId = f.id; preview = new Audio(f.u); preview.play().catch(() => { }); preview.onended = () => { previewId = ''; preview = null; paintAfter() }; paintAfter();
  }
}
async function mark(text, b) {
  busy(b, true);
  try { await api('/api/host', { a: 'track', id: cur, text: 'Step: ' + text }, auth()); toast(`Marked: ${text}`) }
  catch (e) { toast(e.message, true) } finally { if (b.isConnected) busy(b, false) }
}
function onSubmit(e) {
  const f = e.target; if (!f.dataset.f) return; e.preventDefault();
  const b = f.querySelector('button');
  if (f.dataset.f === 'pack') return act({ a: 'setup', pack: f.pack.value.trim(), deadline: f.deadline.value }, b).then(r => r && toast('Saved'));
  if (f.dataset.f === 'step') { const t = f.step.value.trim(); if (!t) return; mark(t, b).then(() => { f.step.value = '' }) }
}
function onChange(e) {
  const t = e.target;
  if (t.matches('[data-p=files]')) { const fs = [...(t.files || [])]; t.value = ''; if (fs.length) addStems(fs); return }
  if (t.matches('[data-p=hear]')) { hear = t.checked; if (hear) { D.unlock() } tickPos(); return }
  if (t.matches('[data-p=seek]')) { seekTo = +t.value || 0; const s = st(); if (s.m === 'stems' && s.p) act({ a: 'play', pos: seekTo, mix: s.mix || mix }); else tickPos() }
}

/* ---------- keep the cards in place as admin.js redraws ---------- */
function paint() {
  if (!cur) return;
  paintSet();
  const on = lessonOn(), kind = night() ? 'night' : 'lesson';
  const ml = $('#crMountLive', app), ma = $('#crMountAfter', app);
  if (on && ml) {
    if (!live || live.dataset.kind !== kind) { if (live) live.remove(); live = document.createElement('section'); live.id = 'lslive'; live.className = 'card'; live.dataset.kind = kind; live.innerHTML = liveHtml(); for (const k of Object.keys(drawn)) delete drawn[k]; wire(live) }
    if (live.parentNode !== ml) ml.prepend(live);
    paintLive();
  } else if (live) { live.remove(); live = null }
  if (on && !night() && ma) {
    if (!after) { after = document.createElement('section'); after.id = 'lsafter'; after.className = 'card'; after.innerHTML = `<h2 style='margin:0 0 6px'>🔁 Flips</h2><div data-p='list'></div><p class='fine'>To play them for a crowd: schedule a new stream, then in its Pre-show tab pick Flip night and this lesson.</p>`; wire(after) }
    if (after.parentNode !== ma) ma.prepend(after);
    paintAfter();
  } else if (after) { after.remove(); after = null }
}
const wire = el => { el.addEventListener('click', onClick); el.addEventListener('submit', onSubmit); el.addEventListener('change', onChange) };
function sync() {
  const id = showIdNow(), cr = $('#cr', app);
  if (!id || !cr) { if (set && set.isConnected) set.remove(); if (live) live.remove(); if (after) after.remove(); live = after = null; if (cur) { cur = null; data = null; D.stop(); clearInterval(timer); timer = null } return }
  if (cur !== id) {
    cur = id; data = null; lessons = null; mode = null; mix = {}; seekTo = 0; hear = false; for (const k of Object.keys(drawn)) delete drawn[k];
    if (set) set.remove(); set = document.createElement('section'); set.id = 'lsset'; set.className = 'card'; set.innerHTML = setHtml(); wire(set);
    if (live) { live.remove(); live = null } if (after) { after.remove(); after = null }
    load();
    clearInterval(timer); timer = every(4000, () => { if (cur && $('#cr', app)) return load() });
  }
  const ms = $('#crMountSetup', app); if (ms && set.parentNode !== ms) ms.appendChild(set);   // the top of Pre-show (inside #cr, so it never fights other cards for a spot)
  if (data && ((lessonOn() && !live) || (lessonOn() && !night() && !after))) paint();
}
setInterval(() => { if (live && live.isConnected && !document.hidden) tickPos() }, 1000);

/* ---------- the shows list: one tap makes a lesson ---------- */
function tomorrowAt8() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(Date.now() + 864e5)).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T20:00`;
}
function listButton() {
  const anchor = $('#sessBtn', app) || $('#quickLive', app) || $('#practiceBtn', app);
  if (!anchor || $('#lessonBtn', app)) return;
  const b = document.createElement('button'); b.className = 'btn'; b.id = 'lessonBtn'; b.textContent = '🎓 Production lesson';
  b.title = 'Sell tickets to a breakdown of how you made a track';
  b.addEventListener('click', async () => {
    busy(b, true);
    try {
      const r = await ADM({ a: 'save', show: { title: 'Production lesson', startsLocal: tomorrowAt8(), gaPrice: '0', sourceType: 'mux', tips: true, waves: true, replay: true, published: false } });
      await LS({ a: 'setup', id: r.show.id, on: true });
      toast('Lesson made. Set the date, price and flyer, tick Published, then add your stems in its control room (Pre-show).');
      location.hash = '#edit/' + r.show.id;
    } catch (e) { toast(e.message, true); busy(b, false) }
  });
  anchor.after(b);
}
let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; sync(); listButton() }) }).observe(app, { childList: true, subtree: true });
window.addEventListener('hashchange', () => queueMicrotask(sync));
sync(); listButton();
