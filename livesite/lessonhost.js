// Production lessons in the control room (/admin#show/ID, and the artist studio), plus a "🎓 Production lesson" button on
// the shows list. Three cards:
//   #lsset   Pre-show (top): turn the show into a lesson (stems, stem pack link, flip deadline) or a flip night.
//   #lslive  Live (top): the stems everyone hears in your mix, raised hands (take the chair), steps that become replay
//            chapters; on a flip night, the flips to play for everyone, live votes and the winner.
//   #lsafter Post-show (top): the flips that came in.
// The judges' panel (Live): who's in their booth from the board room link, and Put the judges on air / Back to the show.
// The same cards run a mixing competition (Pre-show: its name, who picks the winner, the board of judges with their private
// links, the entries; Live: what's on, the votes, the standings, crown the winner; Post-show: the results), and The Handoff:
// a blind first round (Mix #1, #2… until you reveal who made each), live finalists who play from their own booth (a green room
// link: putting them on hands the stage to their booth after a countdown), a baton vote, the judges' score reveal and the
// crowd's energy meter.
// Sits beside admin.js like the other control room cards; the server side is api/lesson.js.
import { $, $$, api, esc, toast, store, busy, every, share } from './common.js';
import { ic } from './icons.js';
import { deck, offsetFrom, mmss } from './lessonplay.js';

const app = $('#app');
const DJ = location.pathname.startsWith('/studio');
const auth = () => ({ headers: { authorization: 'Bearer ' + store.get(DJ ? 'mtl:dj' : 'mtl:admin') } });
const LS = body => api('/api/lesson', body, auth());
const PN = body => api('/api/panel', body, auth());   // the judges' panel (the live site's api/panel.js)
const ADM = body => api('/api/admin', body, auth());
const showIdNow = () => { const m = /^#show[/]([A-Za-z0-9_-]+)$/.exec(location.hash); return m ? m[1] : null };
const STEPS = ['Drums', '808', 'Bass', 'Melody', 'Vocals', 'Mix', 'Master'];
const D = deck();
let cur = null, data = null, off = 0, set = null, live = null, after = null, timer = null, lessons = null, mode = null;
// the judges' panel: who's in their booth (every 5 seconds while a competition's live card is open)
let pnl = null;
async function pollPanel() { if (!cur || !live || !contest()) return; try { const id = cur, r = await PN({ a: 'hview', id }); if (id === cur) { pnl = r.panel; paintLive(); paintSet() } } catch { } }
setInterval(pollPanel, 5000);
// new applications and sign-ups don't change the show itself, so the sign-ups list checks in on its own while it's open
setInterval(() => { if (set && set.isConnected && !document.hidden && su && su.su.on && cur && contest()) loadSu() }, 15000);
let mix = {}, seekTo = 0, hear = false, uploading = false, preview = null, previewId = '';
const drawn = {};
const part = (root, sel, html) => { const el = root && root.querySelector(sel); if (!el || drawn[sel] === html) return; drawn[sel] = html; el.innerHTML = html };
const st = () => (data && data.st) || {};
const pos = () => { const s = st(); return s.p ? (Date.now() + off - s.at) / 1000 : s.pos || 0 };
const stemLen = () => Math.max(0, ...((data && data.stems) || []).map(t => t.d || 0));
const lessonOn = () => !!(data && data.lesson && data.lesson.on);
const contest = () => lessonOn() && data.lesson.kind === 'contest';
const night = () => lessonOn() && !!data.lesson.from && !contest();
const SPLITS = [[0.5, 'Judges 50% · crowd 50%'], [0.7, 'Judges 70% · crowd 30%'], [0.3, 'Judges 30% · crowd 70%'], [1, 'Judges only'], [0, 'Crowd only']];
const splitText = w => (SPLITS.find(([v]) => Math.abs(v - w) < 0.05) || [0, `Judges ${Math.round(w * 100)}% · crowd ${Math.round((1 - w) * 100)}%`])[1];
const ctitle = () => (data && data.lesson && data.lesson.title) || 'Mix competition';
const AUDIO = "accept='audio/*,.wav,.mp3,.m4a,.aif,.aiff,.flac'";
// the countdown before a booth gets the stage (shared with the stage card, stagehost.js)
const CDS = [[0, 'Cut'], [5, '5s'], [10, '10s'], [15, '15s']];
const cdNow = () => { const v = store.get('mtl:stage:cd'); return v != null && CDS.some(([x]) => x === +v) ? +v : 10 };
let bdoneFor = '';

/* ---------- talking to the server ---------- */
async function load() {
  const id = cur; if (!id) return;
  try {
    const t0 = Date.now(), r = await LS({ a: 'get', id });
    if (id !== cur) return;
    off = offsetFrom(t0, r); data = r; paint();
  } catch (e) { if (e.status === 401) return; if (set && !data) set.querySelector('[data-p=err]').textContent = e.message }
}
// a private link as a QR code (setupqr.js, loaded the first time it's needed)
const qr = (what, link, name) => import('./setupqr.js').then(m => m.linkQR(what, link, name, ctitle())).catch(() => toast('The QR code could not open. Check your connection.', true));
async function act(body, b) {
  busy(b, true);
  try { const r = await LS({ id: cur, ...body }); if (r.st && data) data.st = r.st; if (r.lesson !== undefined) data = r; paint(); return r }
  catch (e) { toast(e.message, true) }
  finally { if (b && b.isConnected) busy(b, false) }
}

/* ---------- Pre-show: sign-ups (api/compete.js) ---------- */
// DJs claim a spot on /compete/SLUG and become entries; the spots are capped per kind, past that they wait on the waitlist
const SU = body => api('/api/compete', body, auth());
let su = null, suFor = '', suN = -1;
const SET_MIN = 11;   // a 10-minute set and the handoff
const suTime = (live, mix) => { const n = (+live || 0) + (+mix || 0), m = n * SET_MIN; return n ? `${n} sets at about 10 minutes each: a ${m >= 60 ? `${Math.floor(m / 60)} hr ${m % 60 ? (m % 60) + ' min ' : ''}` : m + ' min '}show.` : 'Set the spots to open sign-ups.' };
async function loadSu() {
  const id = cur; if (!id || !contest()) return;
  try { const r = await SU({ a: 'get', id }); if (id === cur) { su = r; paintSu() } } catch (e) { if (e.status !== 401) { const el = set && set.querySelector('[data-p=sulink]'); if (el) el.innerHTML = `<p class='err'>${esc(e.message)}</p>` } }
}
// room.js (the show checklist) hears what's new here
const tell = () => { window.mtlLesson = { id: cur, data, su }; window.dispatchEvent(new CustomEvent('mtl:lesson', { detail: window.mtlLesson })) };
function paintSu() {
  if (!set || !su) return;
  paintSub(); tell();
  const u = su.su, f = set.querySelector('[data-f=su]'), seen = JSON.stringify([u.on, u.ok, u.live, u.mix, u.note]);
  if (f && !f.contains(document.activeElement) && f.dataset.seen !== seen) { f.on.checked = u.on; f.ok.checked = u.ok !== false; f.live.value = u.live; f.mix.value = u.mix; f.note.value = u.note; f.dataset.seen = seen }
  suTimeLine();
  const all = su.wl || [], apps = all.filter(w => w.ap), wl = all.filter(w => !w.ap);
  const who = w => `<div class='grow'><b>${esc(w.n)}</b><small>${w.how === 'live' ? ic('live') + 'Plays live' : ic('mix') + 'Sends a mix'}${w.city ? ' · ' + esc(w.city) : ''}${w.ig ? ` · <a href='https://instagram.com/${encodeURIComponent(w.ig)}' target='_blank' rel='noopener'>@${esc(w.ig)}</a>` : ''}<br>${esc(w.e)}</small></div>`;
  const spot = (n, of, label) => `<div><b>${n}<small> of ${of}</small></b><span>${label}</span></div>`;
  part(set, '[data-p=sulink]', `${u.on ? `<div class='lsli wrapacts'><div class='grow'><b>Sign-up page</b><small>${esc(u.link.replace(/^https:\/\//, ''))}</small></div><div class='acts'><button type='button' class='btn sm' data-x='sushare'>${ic('share')}Send link</button><button type='button' class='btn sm' data-x='suqr' aria-label='QR code for the sign-up page'>${ic('qr')}QR code</button></div></div>` : `<p class='fine' style='margin:0'>Sign-ups are closed. Turn on Open sign-ups and save to get the page's link and QR code.</p>`}
    <div class='crstats lsspots'>${spot(u.taken.live, u.live, 'live spots taken')}${spot(u.taken.mix, u.mix, 'mix spots taken')}${spot(u.room, u.roomMax, 'booths in use')}</div>
    ${u.mail ? '' : `<p class='fine' style='margin:10px 0 0'>Emails aren't switched on, so each DJ sees their link on screen when they sign up and saves it. You can always show their QR code from Entries.</p>`}
    ${u.ok !== false ? `<h4 style='margin:20px 0 2px'>Applications${apps.length ? ` (${apps.length})` : ''}</h4>${apps.length ? apps.map(w => `<div class='lsli wrapacts'>${who(w)}<div class='acts'><button type='button' class='btn sm primary' data-wadd='${esc(w.id)}'>${ic('check')}Approve</button><button type='button' class='btn sm' data-wdrop='${esc(w.id)}'>Decline</button></div></div>`).join('') : `<p class='fine' style='margin:4px 0 0'>Nobody's waiting. DJs who apply on the page show up here for your yes.</p>`}` : ''}
    ${wl.length ? `<h4 style='margin:20px 0 2px'>Waitlist (${wl.length})</h4>${wl.map(w => `<div class='lsli wrapacts'>${who(w)}<div class='acts'><button type='button' class='btn sm' data-wadd='${esc(w.id)}'>${ic('plus')}Add</button><button type='button' class='btn sm ghost' data-wdrop='${esc(w.id)}' aria-label='Remove ${esc(w.n)} from the waitlist'>Remove</button></div></div>`).join('')}` : ''}`);
}
// how long the night runs with these spots (it updates as the numbers are typed)
function suTimeLine() {
  const f = set && set.querySelector('[data-f=su]'), tm = set && set.querySelector('[data-p=sutime]');
  if (f && tm) tm.textContent = suTime(f.live.value, f.mix.value) + ' Viewers\u2019 data doesn\u2019t grow with the number of DJs: everyone watches one stage at a time.';
}
async function suAct(body, b) {
  busy(b, true);
  try { const r = await SU({ id: cur, ...body }); su = r; paintSu(); return r }
  catch (e) { toast(e.message, true) }
  finally { if (b && b.isConnected) busy(b, false) }
}

/* ---------- Pre-show: set it up ---------- */
function setHtml() {
  return `<div data-p='head'></div>
    <div class='chips' role='radiogroup' aria-label='Lesson or competition'>${[['off', 'Off'], ['lesson', 'Lesson'], ['night', 'Flip night'], ['contest', 'Competition']].map(([k, l]) => `<button type='button' role='radio' data-mode='${k}'>${l}</button>`).join('')}</div>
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
    </div>
    <div data-p='contest' hidden>
      <div class='subtabs' role='tablist' aria-label='The competition'>${[['setup', 'Setup'], ['signups', 'Sign-ups'], ['judges', 'Judges'], ['entries', 'Entries']].map(([k, l]) => `<button type='button' role='tab' data-sub='${k}' aria-selected='false'>${l}<i data-n='${k}'></i></button>`).join('')}</div>
      <div data-s='setup'>
      <form data-f='contest'>
        <label class='field'><span>Competition name</span><input name='title' type='text' maxlength='60' placeholder='Holiday Mix-Off'></label>
        <label class='field'><span>Who picks the winner</span><select name='weight'>${SPLITS.map(([v, l]) => `<option value='${v}'>${l}</option>`).join('')}</select></label>
        <label class='field'><span>Entries due by</span><input name='deadline' type='date'></label>
        <label class='field'><span>Contest pack link (optional)</span><input name='pack' type='url' placeholder='https://' inputmode='url'></label>
        <p class='fine' style='margin:-4px 0 10px'>Stems, a sample pack or the rules. Ticket holders get a Download button.</p>
        <label class='check'><input type='checkbox' name='fanEntry'><span>Ticket holders can enter from the watch page</span></label>
        <label class='check'><input type='checkbox' name='blind'><span>${ic('hidden')}Blind round: uploaded mixes play as Mix #1, #2… until you reveal who made them (judges score blind too)</span></label>
        <label class='field' style='margin-top:6px'><span>${ic('music')}Baton tracks (one per line, from your contest pack)</span><textarea name='baton' rows='4' maxlength='2000' placeholder='Track names from the pack'></textarea></label>
        <p class='fine' style='margin:-4px 0 10px'>During a live set, fans vote on one of three: the DJ on stage has to land on it, and the next DJ opens with it.</p>
        <button class='btn sm primary'>Save</button>
      </form>
      </div>
      <div data-s='signups' hidden>
      <div data-p='sulink'></div>
      <div class='sep'></div>
      <h3 style='margin:0 0 2px'>Sign-up settings</h3>
      <p class='fine' style='margin:0 0 6px'>DJs sign up on the competition's own page, live (from their booth) or with a mix to upload. With approval on, they apply and you pick who's in. Without it, they're in right away, and join the waitlist when the spots are full.</p>
      <form data-f='su'>
        <label class='check'><input type='checkbox' name='on'><span>Open sign-ups</span></label>
        <label class='check'><input type='checkbox' name='ok'><span>I approve each DJ (they apply, I choose who's in)</span></label>
        <div class='row' style='gap:10px;flex-wrap:wrap;align-items:flex-start'>
          <label class='field' style='flex:1;min-width:130px;margin:0 0 6px'><span>Live spots (16 most)</span><input name='live' type='number' min='0' max='16' step='1' inputmode='numeric'></label>
          <label class='field' style='flex:1;min-width:130px;margin:0 0 6px'><span>Mix spots</span><input name='mix' type='number' min='0' max='60' step='1' inputmode='numeric'></label>
        </div>
        <p class='fine' style='margin:0 0 10px' data-p='sutime'></p>
        <label class='field'><span>Rules and prize (shown on the sign-up page)</span><textarea name='note' rows='3' maxlength='600' placeholder='10-minute sets. Original mixes only. The winner plays a live show at a partner venue.'></textarea></label>
        <button class='btn sm primary'>Save sign-ups</button>
      </form>
      </div>
      <div data-s='judges' hidden>
      <p class='fine' style='margin:0 0 6px'>Each judge gets a private link to the board room. They score each entry from 1 to 10 on their phone while it plays.</p>
      <div data-p='judges'></div>
      <form data-f='judge' class='row' style='margin-top:6px'><input class='grow' type='text' name='name' maxlength='30' placeholder='Judge name' autocomplete='off'><button class='btn sm'>${ic('plus')}Add judge</button></form>
      </div>
      <div data-s='entries' hidden>
      <div data-p='entries'></div>
      <details class='lsadd'><summary>${ic('plus')}Add an entry yourself</summary>
      <form data-f='entry'>
        <label class='field'><span>DJ name</span><input name='name' type='text' maxlength='30' autocomplete='off'></label>
        <label class='field'><span>Mix title</span><input name='title' type='text' maxlength='60' placeholder='Winter mix' autocomplete='off'></label>
        <label class='field'><span>The mix (MP3, WAV or M4A)</span><input name='file' type='file' ${AUDIO}></label>
        <label class='check'><input type='checkbox' name='rights'><span>It's OK to play this mix live</span></label>
        <div class='row' style='gap:6px;flex-wrap:wrap'><button class='btn sm primary'>Upload the mix</button><button type='button' class='btn sm' data-x='laterentry'>They'll upload it</button><button type='button' class='btn sm' data-x='liveentry'>Add as a live DJ</button></div>
        <p class='fine'><b>They'll upload it:</b> the DJ gets their own upload link and QR code, with no ticket or login, and their mix lands in this entry. A live DJ plays from their own booth (tap ${ic('live')}Booth or QR code: they wait in the green room until you put them on) or on your stream. The crowd and the board vote while they're on.</p>
      </form></details>
      </div>
    </div>`;
}
// which part of the competition card is open: the one you picked for this show, or Sign-ups once they're open
const SUBKEY = () => 'mtl:crsub:' + cur;
const subNow = () => { let v = null; try { v = sessionStorage.getItem(SUBKEY()) } catch { } return ['setup', 'signups', 'judges', 'entries'].includes(v) ? v : su && su.su.on ? 'signups' : 'setup' };
function paintSub() {
  if (!set) return;
  const k = subNow(), chips = set.querySelector('.chips[role=radiogroup]'), on = contest() || mode === 'contest', home = set.querySelector('[data-s=setup]');
  for (const b of $$('.subtabs [data-sub]', set)) { b.classList.toggle('on', b.dataset.sub === k); b.setAttribute('aria-selected', String(b.dataset.sub === k)) }
  for (const el of $$('[data-s]', set)) el.hidden = el.dataset.s !== k;
  // the Off / Lesson / Flip night / Competition switch lives under Setup once it's a competition: you rarely touch it again
  if (chips) { if (on && chips.parentNode !== home) home.prepend(chips); else if (!on && chips.parentNode === home) set.querySelector('[data-p=err]').before(chips) }
  const n = { signups: (su && su.wl || []).filter(w => w.ap).length, judges: ((data && data.judges) || []).length, entries: ((data && data.flips) || []).length };
  for (const el of $$('.subtabs i', set)) { const v = n[el.dataset.n] || 0, t = v ? String(v) : ''; if (el.textContent !== t) el.textContent = t; el.classList.toggle('hot', el.dataset.n === 'signups' && v > 0) }
}
function paintSet() {
  if (!set) return;
  paintSub();
  const m = mode || (!lessonOn() ? 'off' : contest() ? 'contest' : night() ? 'night' : 'lesson');
  for (const b of $$('[data-mode]', set)) b.classList.toggle('on', b.dataset.mode === m), b.setAttribute('aria-checked', b.dataset.mode === m);
  set.querySelector('[data-p=lesson]').hidden = m !== 'lesson';
  set.querySelector('[data-p=night]').hidden = m !== 'night';
  set.querySelector('[data-p=contest]').hidden = m !== 'contest';
  part(set, '[data-p=head]', m === 'contest' ? `<h2 style='margin:0 0 4px'>${ic('trophy')}Mix competition</h2><p class='small steel' style='margin:0 0 12px'>Each entry plays for everyone. The crowd votes, your judges score, and you crown the winner.</p>`
    : `<h2 style='margin:0 0 4px'>${ic('cap')}Production lesson</h2><p class='small steel' style='margin:0 0 10px'>Break down how you made a track. Fans hear the stems on their own phone, raise a hand to ask, grab the stem pack and send in a flip for a flip night. Or run a mix competition.</p>`);
  if (!data) return;
  if (m === 'contest') paintContestSet();
  paintSub(); tell();
  const stems = data.stems || [];
  part(set, '[data-p=stems]', stems.length ? stems.map((t, i) => `<div class='lsli'><div class='grow'><b>${esc(t.t)}</b><small>${t.err ? ic('alert') + 'Upload failed. Remove it and try again.' : t.ok ? `Ready · ${mmss(t.d)}` : 'Processing…'}</small></div>
      <button type='button' class='btn sm ghost ic1' data-stem='${esc(t.id)}' data-dir='-1' ${i ? '' : 'disabled'} aria-label='Move up'>↑</button><button type='button' class='btn sm ghost' data-stem='${esc(t.id)}' data-dir='1' ${i < stems.length - 1 ? '' : 'disabled'} aria-label='Move down'>↓</button><button type='button' class='btn sm ghost ic1' data-delstem='${esc(t.id)}' aria-label='Remove'>${ic('close')}</button></div>`).join('')
    : `<p class='muted small'>No stems yet.</p>`);
  const f = set.querySelector('[data-f=pack]'), L = data.lesson || {};
  if (f && !f.contains(document.activeElement) && f.dataset.seen !== JSON.stringify([L.pack, L.deadline])) { f.pack.value = L.pack || ''; f.deadline.value = L.deadline || ''; f.dataset.seen = JSON.stringify([L.pack, L.deadline]) }
  if (m === 'night') loadMine();
}
// the competition's settings, its board and its entries
function paintContestSet() {
  const L = data.lesson || {}, f = set.querySelector('[data-f=contest]'), seen = JSON.stringify([L.title, L.weight, L.deadline, L.pack, L.fanEntry, L.blind, L.baton]);
  if (f && !f.contains(document.activeElement) && f.dataset.seen !== seen) {
    f.title.value = L.title || ''; f.deadline.value = L.deadline || ''; f.pack.value = L.pack || ''; f.fanEntry.checked = L.fanEntry !== false;
    f.blind.checked = !!L.blind; f.baton.value = (L.baton || []).join('\n');
    const w = SPLITS.find(([v]) => Math.abs(v - (L.weight ?? 0.5)) < 0.05); f.weight.value = String(w ? w[0] : 0.5); f.dataset.seen = seen;
  }
  const nE = (data.flips || []).length;
  if (suFor !== cur || suN !== nE) { suFor = cur; suN = nE; loadSu() }
  const js = data.judges || [];
  part(set, '[data-p=judges]', js.length ? js.map(j => `<div class='lsli wrapacts'><div class='grow'><b>${esc(j.n)}</b><small>${pnl && (pnl.judges || []).some(x => x.id === j.id && x.live) ? ic('mic') + 'In the panel now' : 'Scores from their own private link'}</small></div>
      <div class='acts'><button type='button' class='btn sm' data-jshare='${esc(j.id)}'>${ic('share')}Send link</button><button type='button' class='btn sm' data-jqr='${esc(j.id)}' aria-label='QR code for ${esc(j.n)}'>${ic('qr')}QR code</button><button type='button' class='btn sm ghost ic1' data-deljudge='${esc(j.id)}' aria-label='Remove ${esc(j.n)}'>${ic('close')}</button></div></div>`).join('')
    : `<p class='muted small'>No judges yet. Add each one by name, then send them their link.</p>`);
  const es = data.flips || [];
  part(set, '[data-p=entries]', es.length ? es.map(e => `<div class='lsli wrapacts'><div class='grow'><b>#${e.num} ${esc(e.n)}</b>${e.blind ? ` <span class='pill'>${ic('hidden')}Mix #${e.num}</span>` : ''}<small>${e.live ? '' : e.title && e.title !== e.n ? esc(e.title) + ' · ' : ''}${e.live ? (e.booth ? (e.booth.ready ? ic('live') + 'Booth ready' : ic('live') + 'Live: booth not connected yet') : ic('live') + 'Live on your stream') : e.ok ? ic('check') + `Mix in · ${mmss(e.d)}` : e.wait ? ic('wait') + 'Waiting for their mix' : e.err ? ic('alert') + 'Upload failed' : ic('wait') + 'Processing…'}${e.by === 'fan' ? ' · entered from the watch page' : ''}</small></div>
      <div class='acts'>${DJ ? '' : `<button type='button' class='btn sm' data-booth='${esc(e.id)}'>${ic('share')}Booth</button>`}${(e.live && !DJ) || (!e.live && e.up) ? `<button type='button' class='btn sm' data-eqr='${esc(e.id)}' aria-label='QR code for ${esc(e.n)}: ${e.live ? 'their booth' : 'their upload link'}'>${ic('qr')}QR code</button>` : ''}<button type='button' class='btn sm ghost ic1' data-delflip='${esc(e.id)}' aria-label='Remove ${esc(e.n)}'>${ic('close')}</button></div></div>`).join('')
    : `<p class='muted small'>No entries yet. DJs you approve land here${(data.lesson || {}).fanEntry !== false ? ', and so does anyone who enters from the watch page' : ''}.</p>`);
}
async function addEntry(f, b) {
  const name = f.name.value.trim(), title = f.title.value.trim(), file = f.file.files && f.file.files[0];
  if (!name) return toast('Add the DJ name.', true);
  if (!file) return toast('Pick the mix file, or tap Add as a live DJ.', true);
  if (!f.rights.checked) return toast('Tick the box to confirm it\u2019s OK to play this mix live.', true);
  if (file.size > 500 * 1024 * 1024) return toast('That file is too big (500 MB most). Try an MP3.', true);
  if (uploading) return toast('Another upload is still going.', true);
  uploading = true; busy(b, true);
  try {
    const r = await LS({ a: 'entry', id: cur, name, title, rights: true });
    await put(r.url, file, p => { b.textContent = `Uploading ${Math.round(p * 100)}%` });
    f.reset(); toast(`${name}'s mix is in. It finishes processing in a minute or two.`); await load();
  } catch (e) { toast(e.message, true) }
  finally { uploading = false; if (b.isConnected) { busy(b, false); b.textContent = 'Upload the mix' } }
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
  if (contest()) return `<h2 style='margin:0 0 6px' data-p='ctitle'></h2>
      <div data-p='stage'></div>
      <div data-p='now'></div><div data-p='baton'></div><div data-p='sr'></div><div data-p='win'></div>
      <div class='lsrow' style='margin:4px 0 8px'><div data-p='nextup'></div><div class='row' style='gap:6px;align-items:center'><small class='steel'>Handoff countdown</small><div class='chips' data-p='cds'></div></div></div>
      <div class='lsrow' style='margin-top:6px'><h3 style='margin:0'>Standings</h3><small class='steel' data-p='split'></small></div>
      <div data-p='rank' style='margin-top:6px'></div>
      <div data-p='crown'></div>
      <div data-p='jpanel'></div>
      <label class='check' style='margin-top:10px'><input type='checkbox' data-p='hear'><span>Hear the mixes here too (leave off if your stream already picks up this computer's sound)</span></label>
      <p class='fine'>The score mixes the board's average with the crowd, as set in Pre-show. The crowd's part: the most-voted entry gets 10, the rest by their share of its votes. A mix plays on every fan's phone; a live DJ plays on your stream.</p>`;
  return night() ? `<h2 style='margin:0 0 6px'>${ic('flame')}Flip night</h2>
      <div data-p='now'></div><div data-p='win'></div>
      <div data-p='flips'></div>
      <label class='check' style='margin-top:10px'><input type='checkbox' data-p='hear'><span>Hear it here too (leave off if your stream already picks up this computer's sound)</span></label>
      <p class='fine'>Each flip plays on every fan's phone at the same moment, so react on the mic. Fans vote ${ic('flame')}while it plays.</p>`
    : `<h2 style='margin:0 0 6px'>${ic('cap')}Lesson</h2>
      <div class='lsrow'><b>Stems for everyone</b><span class='lspos' data-p='pos'>0:00</span></div>
      <div class='chips' data-p='mix'></div>
      <input type='range' class='lsseek' data-p='seek' min='0' max='1' step='1' value='0' aria-label='Where to play from'>
      <div class='row' style='gap:6px;flex-wrap:wrap'><button type='button' class='btn sm primary' data-x='play'>${ic('play')}Play for everyone</button><button type='button' class='btn sm' data-x='pause'>${ic('pause')}Pause</button><button type='button' class='btn sm ghost' data-x='stop'>${ic('stop')}Stop</button></div>
      <label class='check' style='margin-top:10px'><input type='checkbox' data-p='hear'><span>Hear it here too (leave off if your stream already picks up this computer's sound)</span></label>
      <p class='fine' style='margin-top:-4px'>Fans hear the stems on their own phone in your mix (tap a stem to solo or mute it for everyone), and can switch to their own mix. Pause your music software while the stems play.</p>
      <div class='sep'></div>
      <div class='lsrow'><h3 style='margin:0'>${ic('hand')}Raised hands</h3><button type='button' class='btn sm ghost' data-x='clearhands'>Clear all</button></div>
      <div data-p='hands' style='margin-top:6px'></div>
      <div class='sep'></div>
      <h3 style='margin:0 0 4px'>Mark a step</h3><p class='fine' style='margin:0'>Fans see it as now playing, and each step becomes a chapter in the replay.</p>
      <div class='chips'>${STEPS.map(s => `<button type='button' data-step='${s}'>${s}</button>`).join('')}</div>
      <form data-f='step' class='row'><input class='grow' type='text' name='step' maxlength='60' placeholder='Another step (e.g. Chopping the sample)'><button class='btn sm'>Mark</button></form>`;
}
const scored = e => e.pl || e.v || e.bn;
const rankRows = () => (data.flips || []).slice().sort((a, b) => (a.rank || 999) - (b.rank || 999));
function paintLive() {
  if (!live || !data) return;
  const s = st();
  if (contest()) {
    const es = data.flips || [], nj = (data.judges || []).length, L = data.lesson || {}, now = es.find(e => s.m === 'flip' && e.id === s.f);
    const nv = now ? (s.fv != null ? s.fv : now.v) : 0, sg = data.stage || { on: 'main' }, t = Date.now() + off;
    part(live, '[data-p=ctitle]', `${ic('trophy')}${esc(ctitle())}`);
    // the stage: a DJ's booth on, or counting down
    const sgn = sg.next && sg.next.at > t - 1500 ? sg.next : null;
    part(live, '[data-p=stage]', sgn ? `<div class='lswin' style='display:flex;align-items:center;gap:10px'><span class='lspos' data-p='stcd'>${Math.max(0, Math.ceil((sgn.at - t) / 1000))}</span><span class='grow'>The stage goes to <b>${esc(sgn.id === 'main' ? 'your main stream' : sgn.name || 'their booth')}</b></span></div>`
      : sg.on !== 'main' ? `<p class='small steel' style='margin:0 0 8px'>${ic('screen')}On stage: <b>${esc(sg.name || 'a guest')}</b>${sg.fid ? ' (their booth)' : ''}</p>` : '');
    // the judges' panel: who's in their booth, and the button that puts them on air (or back to the show)
    const jb = (pnl && pnl.judges) || data.judges || [], jin = jb.filter(j => j.live), jair = sg.on === 'panel' || (sgn && sgn.id === 'panel');
    part(live, '[data-p=jpanel]', jb.length ? `<div class='sep'></div><div class='lsrow'><h3 style='margin:0'>${ic('mic')}The judges' panel</h3><small class='steel'>${jin.length} of ${jb.length} in their booths</small></div>
      <p class='fine' style='margin:4px 0 8px'>After the mixes, the judges talk it over live from their board room links, like a video call. On air, fans see and hear them (four at most) on the show, the VR big screen and in the Judges' Chamber.${jin.length ? ' In now: ' + jin.map(j => esc(j.n)).join(', ') + '.' : ' Nobody has joined yet.'}</p>
      ${jair ? `<button type='button' class='btn sm' data-x='panel-off'>${ic('stop')}Back to the show</button>` : `<button type='button' class='btn sm primary' data-x='panel-on' ${jin.length ? '' : 'disabled'}>${ic('mic')}Put the judges on air</button>`}` : '');
    const tags = e => `${e.blind ? `Mix #${e.num} ${ic('hidden')}` : ''}`;
    part(live, '[data-p=now]', now ? `<div class='lsnow'><small class='steel'>${now.live ? (now.booth ? 'ON NOW · FROM THEIR BOOTH' : 'ON NOW · LIVE ON YOUR STREAM') : `NOW PLAYING${s.p ? '' : ' (stopped)'}`}</small><b>${esc(tags(now))}${esc(now.n)}</b><span class='steel'>${now.blind ? 'Fans and judges see Mix #' + now.num + ' · ' : ''}${now.live ? '' : esc(now.title) + ' · '}${ic('flame')}${nv} vote${nv === 1 ? '' : 's'} · ${ic('scale')}${now.bn || 0} of ${nj} judge${nj === 1 ? '' : 's'} scored</span>
        <div class='lsen'><span>${ic('energy')}Crowd energy</span><i><em style='width:${Math.round((s.en || 0) * 100)}%'></em></i><b>${Math.round((s.en || 0) * 100)}%</b></div>
        <div class='row' style='margin-top:8px;gap:6px;flex-wrap:wrap'><button type='button' class='btn sm' data-x='stop'>${ic('stop')}${now.live ? 'Their set is over' : 'Stop'}</button>
        ${now.blind ? `<button type='button' class='btn sm' data-reveal='${esc(now.id)}'>${ic('hidden')}Reveal</button>` : ''}
        <button type='button' class='btn sm' data-scores='${esc(now.id)}' ${now.bn ? '' : 'disabled'}>${ic('chart')}Show the scores</button>
        ${(L.baton || []).length > 1 ? `<button type='button' class='btn sm' data-x='bstart' ${s.bv && !s.bv.done ? 'disabled' : ''}>${ic('music')}Baton vote</button>` : ''}
        <button type='button' class='btn sm vip' data-win='${esc(now.id)}'>${ic('trophy')}Make it the winner</button></div></div>` : '');
    // the baton vote and its result
    const bv = s.bv, bname = id => { const e = es.find(x => x.id === id); return e ? (e.blind ? 'Mix #' + e.num : e.n) : '' };
    part(live, '[data-p=baton]', bv ? (bv.done ? `<div class='lswin'>${ic('music')}Baton: <b>${esc(bv.win || '–')}</b>${bv.f ? ` · ${esc(bname(bv.f))} lands on it` : ''}${bv.nf ? ` · ${esc(bname(bv.nf))} opens with it` : ''}</div>`
      : `<div class='lswin'>${ic('music')}Baton vote open · <span data-p='bvleft'>${Math.max(0, Math.ceil((bv.end - t) / 1000))}</span>s left<br>${bv.opts.map((o, i) => `${esc(o)} <b>${bv.counts[i]}</b>`).join(' · ')}</div>`) : '');
    part(live, '[data-p=sr]', s.sr ? `<div class='lswin'>${ic('chart')}On screens: ${esc(s.sr.n)} · ${s.sr.js.map(j => `${esc(j.n)} ${j.v == null ? '–' : j.v}`).join(' · ')} · crowd ${s.sr.crowd} → <b>${s.sr.total}</b> (#${s.sr.rank} of ${s.sr.of})</div>` : '');
    if (bv && bv.done && !bv.sent && bdoneFor !== bv.id && !DJ) { bdoneFor = bv.id; LS({ a: 'bdone', id: cur }).catch(() => { }) }   // tell the room the result, once
    part(live, '[data-p=cds]', CDS.map(([x, l]) => `<button type='button' data-cd='${x}' class='${cdNow() === x ? 'on' : ''}'>${l}</button>`).join(''));
    const nx = es.filter(e => e.ok && !e.pl && !(now && now.id === e.id)).sort((a, b) => (a.num || 0) - (b.num || 0))[0];
    part(live, '[data-p=nextup]', nx ? `<button type='button' class='btn sm primary' data-flip='${esc(nx.id)}'>${ic('next')}Next up: ${esc(tags(nx))}${esc(nx.n)}</button>` : '');
    part(live, '[data-p=win]', s.w ? `<div class='lswin'>${ic('trophy')}<b>${esc(s.w.n)}</b>${s.w.live ? '' : ` with ${esc(s.w.t)}`} won ${esc(s.w.c || ctitle())}</div>` : '');
    part(live, '[data-p=split]', esc(splitText(L.weight == null ? 0.5 : L.weight)));
    const rows = rankRows();
    part(live, '[data-p=rank]', rows.length ? rows.map(e => { const on = now && now.id === e.id;
      return `<div class='lsli lsrank${on ? ' on' : ''}${scored(e) && e.rank === 1 ? ' top' : ''}'><span class='lsno'>${scored(e) ? e.rank : '–'}</span><div class='grow'><b>${esc(tags(e))}${esc(e.n)}</b><small>${e.live ? (e.booth ? (e.booth.ready ? 'Booth ready' : 'Booth offline') : 'Live') : esc(e.title)} · ${ic('flame')}${e.v} · ${ic('scale')}${e.ba == null ? '–' : e.ba.toFixed(1)}${nj ? ` (${e.bn}/${nj})` : ''}${e.pk ? ` · ${ic('energy')}${e.pk}%` : ''}</small></div>
        <span class='lsscore'>${scored(e) ? e.sc.toFixed(1) : '–'}</span>${on ? `<button type='button' class='btn sm' disabled>${e.live ? '● On now' : ic('play') + 'Playing'}</button>`
        : `<button type='button' class='btn sm primary' data-flip='${esc(e.id)}' ${e.ok && !(e.live && e.booth && !e.booth.ready) ? '' : 'disabled'}>${e.live ? '● Put on' : e.ok ? ic('play') + 'Play' : e.wait ? 'No mix yet' : e.err ? 'Upload failed' : 'Processing'}</button>`}</div>` }).join('')
      : `<p class='muted'>No entries yet. Add them in Pre-show${L.fanEntry !== false ? ', or ticket holders enter from the watch page' : ''}.</p>`);
    const top = rows.find(e => e.rank === 1 && scored(e));
    part(live, '[data-p=crown]', top && !(s.w && s.w.id === top.id) ? `<button type='button' class='btn sm vip' style='margin-top:8px' data-win='${esc(top.id)}'>${ic('trophy')}Crown the leader: ${esc(top.n)}</button>` : '');
  } else if (night()) {
    const flips = data.flips || [], now = flips.find(f => s.m === 'flip' && f.id === s.f);
    part(live, '[data-p=now]', now ? `<div class='lsnow'><small class='steel'>NOW PLAYING${s.p ? '' : ' (stopped)'}</small><b>${esc(now.title)}</b><span class='steel'>by ${esc(now.n)} · ${ic('flame')}${s.fv || now.v || 0} vote${(s.fv || now.v) === 1 ? '' : 's'}</span>
        <div class='row' style='margin-top:8px;gap:6px'><button type='button' class='btn sm' data-x='stop'>${ic('stop')}Stop</button><button type='button' class='btn sm vip' data-win='${esc(now.id)}'>${ic('trophy')}Make it the winner</button></div></div>` : '');
    part(live, '[data-p=win]', s.w ? `<div class='lswin'>${ic('trophy')}<b>${esc(s.w.t)}</b> by ${esc(s.w.n)} won flip night</div>` : '');
    part(live, '[data-p=flips]', flips.length ? flips.map(f => `<div class='lsli${now && now.id === f.id ? ' on' : ''}'><div class='grow'><b>${esc(f.title)}</b><small>${esc(f.n)} · ${ic('flame')}${f.v}${f.ok ? '' : f.err ? ' · ' + ic('alert') + 'failed' : ' · processing'}</small></div>
        <button type='button' class='btn sm primary' data-flip='${esc(f.id)}' ${f.ok ? '' : 'disabled'}>${ic('play')}Play</button><button type='button' class='btn sm ghost ic1' data-delflip='${esc(f.id)}' aria-label='Remove'>${ic('close')}</button></div>`).join('')
      : `<p class='muted'>No flips yet. Fans send them in from the lesson's watch page before its deadline.</p>`);
  } else {
    const stems = (data.stems || []).filter(t => t.ok), want = s.m === 'stems' && s.mix ? s.mix : mix;
    part(live, '[data-p=mix]', stems.length ? stems.map(t => `<button type='button' data-mix='${esc(t.id)}' class='${want[t.id] === 0 ? 'mute' : 'on'}'>${esc(t.t)}</button>`).join('') : `<span class='muted small'>Add stems in Pre-show first.</span>`);
    const sk = live.querySelector('[data-p=seek]'), len = Math.ceil(stemLen()) || 1;
    if (sk && document.activeElement !== sk) { sk.max = len; sk.value = Math.min(len, s.m === 'stems' && s.p ? pos() : seekTo) }
    const hands = data.hands || [];
    part(live, '[data-p=hands]', hands.length ? hands.map(h => `<div class='lsli${h.chair ? ' on' : ''}'><div class='grow'><b>${esc(h.n)}</b>${h.vip ? ` <span class='pill vip'>VIP</span>` : ''}<small>${esc(h.city || '')}${h.chair ? ' · in the chair' : ''}</small>${h.q ? `<q>${esc(h.q)}</q>` : ''}</div>
        ${h.chair ? '' : `<button type='button' class='btn sm primary' data-chair='${esc(h.uk)}'>Take the chair</button>`}<button type='button' class='btn sm ghost' data-done='${esc(h.uk)}'>Done</button></div>`).join('')
      : `<p class='muted small'>No hands up. Fans tap ${ic('hand')}Ask on the watch page.</p>`);
  }
  tickPos();
}
function tickPos() {
  const s = st(), el = live && live.querySelector('[data-p=pos]');
  if (live && contest()) {   // the stage countdown and the baton vote's seconds
    const t = Date.now() + off, sg = data.stage, c = live.querySelector('[data-p=stcd]'), b = live.querySelector('[data-p=bvleft]');
    if (c && sg && sg.next) c.textContent = Math.max(0, Math.ceil((sg.next.at - t) / 1000));
    if (b && s.bv) b.textContent = Math.max(0, Math.ceil((s.bv.end - t) / 1000));
  }
  if (el) el.textContent = s.m === 'stems' && s.p ? `${mmss(pos())} / ${mmss(stemLen())}` : `${mmss(+((live.querySelector('[data-p=seek]') || {}).value || 0))} / ${mmss(stemLen())}`;
  // hear it here: this computer follows the same clock
  if (hear && s.m && !(s.m === 'flip' && !s.fu)) {
    if (s.m === 'flip') D.tracks([{ id: s.f, u: s.fu, d: s.fd }]); else D.tracks(((data && data.stems) || []).filter(t => t.ok).map(t => ({ id: t.id, u: t.u, d: t.d })));
    D.follow(s, off);
  } else D.stop();
}

/* ---------- Post-show: the flips that came in ---------- */
function paintAfter() {
  if (!after || !data) return;
  if (contest()) {
    const js = data.judges || [], rows = rankRows();
    part(after, '[data-p=list]', rows.length ? rows.map(e => `<div class='lsli lsrank${scored(e) && e.rank === 1 ? ' top' : ''}'><span class='lsno'>${scored(e) ? e.rank : '–'}</span><div class='grow'><b>${esc(e.n)}</b><small>${e.live ? 'Live' : esc(e.title)} · ${ic('flame')}${e.v} vote${e.v === 1 ? '' : 's'}${e.e ? ' · ' + esc(e.e) : ''}</small>
        <small>${ic('scale')}${js.filter(j => e.js && e.js[j.id]).map(j => `${esc(j.n)} ${e.js[j.id]}`).join(' · ') || 'No board scores'}</small></div>
        <span class='lsscore'>${scored(e) ? e.sc.toFixed(1) : '–'}</span>${e.u ? `<button type='button' class='btn sm' data-listen='${esc(e.id)}'>${previewId === e.id ? ic('stop') + 'Stop' : ic('play') + 'Listen'}</button>` : ''}</div>`).join('')
      : `<p class='muted'>No entries.</p>`);
    return;
  }
  const flips = data.flips || [], L = data.lesson || {};
  part(after, '[data-p=list]', `<p class='small steel' style='margin:0 0 8px'>${flips.length} flip${flips.length === 1 ? '' : 's'} in${L.deadline ? ` · due by ${esc(new Date(L.deadline + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }))}${L.open ? '' : ' (closed)'}` : ''}</p>
    ${flips.map(f => `<div class='lsli'><div class='grow'><b>${esc(f.title)}</b><small>${esc(f.n)}${f.e ? ' · ' + esc(f.e) : ''} · ${f.ok ? mmss(f.d) : f.err ? ic('alert') + 'upload failed' : 'processing'}</small></div>
      ${f.ok ? `<button type='button' class='btn sm' data-listen='${esc(f.id)}'>${previewId === f.id ? ic('stop') + 'Stop' : ic('play') + 'Listen'}</button>` : ''}<button type='button' class='btn sm ghost ic1' data-delflip='${esc(f.id)}' aria-label='Remove'>${ic('close')}</button></div>`).join('')}`);
}

/* ---------- events ---------- */
async function onClick(e) {
  const b = e.target.closest('button'); if (!b || !cur) return;
  const d = b.dataset;
  if (d.sub) { try { sessionStorage.setItem(SUBKEY(), d.sub) } catch { } paintSub(); return }
  if (d.mode) {
    if (d.mode === 'night') { mode = 'night'; paintSet(); return }
    mode = null;
    if (d.mode === 'off') return act({ a: 'setup', on: false, from: '' }, b);
    if (d.mode === 'contest') return act({ a: 'setup', on: true, from: '', kind: 'contest', ...((data && data.lesson && data.lesson.title) ? {} : { title: 'Mix competition' }) }, b).then(r => r && toast('Competition on. Name it, add your judges and entries here, then run it from the Live tab.'));
    return act({ a: 'setup', on: true, from: '', kind: 'lesson' }, b).then(r => r && toast('Lesson on. It plays like a recording session: clips off, the VR opens in the Control Room.'));
  }
  if (d.jshare) { const j = (data.judges || []).find(x => x.id === d.jshare); if (j) share(`Judge ${ctitle()}`, j.link); return }
  if (d.x === 'sushare' && su) return share(`DJs: sign up for ${ctitle()}`, su.su.link);
  if (d.x === 'suqr' && su) return qr('signup', su.su.link, '');
  if (d.wadd) {
    const w = ((su && su.wl) || []).find(x => x.id === d.wadd), u = su && su.su;
    if (w && u && (w.how === 'live' ? u.taken.live >= u.live : u.taken.mix >= u.mix) && !confirm(`The ${w.how === 'live' ? 'live' : 'mix'} spots are full (${w.how === 'live' ? u.live : u.mix}). Add ${w.n} anyway?`)) return;
  }
  if (d.wadd) return suAct({ a: 'add', wid: d.wadd }, b).then(r => { if (r && r.added) { load(); toast(`${r.added.n} is in${r.added.emailed ? ': their link is on its way by email' : ''}`); qr(r.added.how === 'live' ? 'booth' : 'upload', r.added.link, r.added.n) } });
  if (d.wdrop) {
    const w = ((su && su.wl) || []).find(x => x.id === d.wdrop);
    if (!confirm(w && w.ap ? `Decline ${w.n}? They get a short, kind email saying they're not on this one.` : `Take ${w ? w.n : 'this DJ'} off the waitlist?`)) return;
    return suAct({ a: 'drop', wid: d.wdrop }, b).then(r => { if (r && r.declined) toast(`${r.declined.n} declined${r.declined.emailed ? ': they got a kind email' : ''}`) });
  }
  if (d.jqr) { const j = (data.judges || []).find(x => x.id === d.jqr); if (j) qr('judge', j.link, j.n); return }
  if (d.eqr) {   // a live DJ: their booth (made now if it isn't yet); a mix: their own upload page
    const e = (data.flips || []).find(x => x.id === d.eqr); if (!e) return;
    if (!e.live) return qr('upload', e.up, e.n);
    const r = await act({ a: 'booth', fid: e.id }, b); if (r && r.booth) qr('booth', r.booth.link, r.booth.n);
    return;
  }
  if (d.x === 'panel-on' || d.x === 'panel-off') {
    const on = d.x === 'panel-on'; busy(b, true);
    try { const r = await PN({ a: 'panel', id: cur, on, cd: on ? 3 : 0 }); pnl = r.panel; toast(on ? 'The judges go on air in 3 seconds' : 'Back to the show'); await load() }
    catch (x) { toast(x.message, true) } finally { if (b.isConnected) busy(b, false) }
    return;
  }
  if (d.deljudge) { if (!confirm('Remove this judge? Their link stops working and their scores stop counting.')) return; return act({ a: 'deljudge', jid: d.deljudge }, b) }
  if (d.x === 'laterentry') {
    const f = b.closest('form'), name = f.name.value.trim(); if (!name) return toast('Add the DJ name.', true);
    return act({ a: 'entry', name, title: f.title.value.trim(), later: true }, b).then(r => { if (r && r.added) { f.reset(); qr('upload', r.added.up, name) } });   // the QR sheet says what to do next
  }
  if (d.x === 'liveentry') {
    const f = b.closest('form'), name = f.name.value.trim(); if (!name) return toast('Add the DJ name.', true);
    return act({ a: 'entry', name, title: f.title.value.trim(), live: true }, b).then(r => { if (r) { f.reset(); toast(`${name} is in, live on your stream when it's their turn.`) } });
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
  if (d.flip) { const e = (data.flips || []).find(x => x.id === d.flip); return act({ a: 'play', flip: d.flip, cd: cdNow() }, b).then(r => { if (r && e && e.live && e.booth) { toast(cdNow() ? `The stage goes to ${e.n}'s booth in ${cdNow()} seconds` : `${e.n} is on`); load() } }) }
  if (d.cd !== undefined) { store.set('mtl:stage:cd', +d.cd); delete drawn['[data-p=cds]']; paintLive(); return }
  if (d.booth) {
    const r = await act({ a: 'booth', fid: d.booth }, b);
    if (r && r.booth) { try { if (navigator.share) { await navigator.share({ title: `${ctitle()}: your booth`, text: `Your booth for ${ctitle()} on Manifest Live. Open this on the phone you'll stream from. You wait in the green room until you're put on stage. Keep it private.`, url: r.booth.link }); return } } catch (er) { if (er && er.name === 'AbortError') return } navigator.clipboard && navigator.clipboard.writeText(r.booth.link).then(() => toast(`Booth link copied. Send it to ${r.booth.n}.`), () => prompt('Copy their booth link:', r.booth.link)) }
    return;
  }
  if (d.reveal) return act({ a: 'reveal', fid: d.reveal }, b).then(r => r && toast(r.cam === 'on' ? 'Revealed: their booth is on stage for 20 seconds' : 'Revealed'));
  if (d.scores) return act({ a: 'scores', fid: d.scores }, b).then(r => r && toast('The scores are going up on every screen'));
  if (d.x === 'bstart') return act({ a: 'bstart' }, b).then(r => r && toast('Baton vote open for 45 seconds'));
  if (d.win) {
    const e = (data.flips || []).find(x => x.id === d.win);
    if (!confirm(contest() ? `Crown ${e ? e.n : 'this entry'} the winner of ${ctitle()}? Everyone watching gets told.` : 'Make this flip the winner? Everyone watching gets told.')) return;
    return act({ a: 'winner', fid: d.win }, b).then(r => r && toast('Winner announced '));
  }
  if (d.delflip) { if (!confirm(contest() ? 'Remove this entry? Its votes and scores go with it.' : 'Remove this flip? It cannot be undone.')) return; return act({ a: 'delflip', fid: d.delflip }, b) }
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
  if (f.dataset.f === 'contest') return act({ a: 'setup', title: f.title.value.trim(), weight: +f.weight.value, deadline: f.deadline.value, pack: f.pack.value.trim(), fanEntry: f.fanEntry.checked, blind: f.blind.checked, baton: f.baton.value }, b).then(r => r && toast('Saved'));
  if (f.dataset.f === 'su') {
    const was = su && su.su.on;
    return suAct({ a: 'set', on: f.on.checked, ok: f.ok.checked, live: +f.live.value || 0, mix: +f.mix.value || 0, note: f.note.value.trim() }, b)
      .then(r => { if (r) { delete f.dataset.seen; paintSu(); toast(r.su.on ? (was ? 'Sign-ups saved' : 'Sign-ups are open. Send the link or show the QR code.') : 'Sign-ups are closed') } });
  }
  if (f.dataset.f === 'judge') { const n = f.name.value.trim(); if (!n) return; return act({ a: 'judge', name: n }, b).then(r => { if (r) { f.reset(); toast(`${n} is on the board. Tap Send link to give them their board room.`) } }) }
  if (f.dataset.f === 'entry') return addEntry(f, b);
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
  const on = lessonOn(), kind = contest() ? 'contest' : night() ? 'night' : 'lesson';
  const ml = $('#crMountLive', app), ma = $('#crMountAfter', app);
  if (on && ml) {
    if (!live || live.dataset.kind !== kind) { if (live) live.remove(); live = document.createElement('section'); live.id = 'lslive'; live.className = 'card'; live.dataset.kind = kind; live.innerHTML = liveHtml(); for (const k of Object.keys(drawn)) delete drawn[k]; wire(live) }
    if (live.parentNode !== ml) ml.prepend(live);
    paintLive();
  } else if (live) { live.remove(); live = null }
  if (on && !night() && ma) {
    if (!after || after.dataset.kind !== kind) {
      if (after) after.remove(); after = document.createElement('section'); after.id = 'lsafter'; after.className = 'card'; after.dataset.kind = kind; delete drawn['[data-p=list]'];
      after.innerHTML = kind === 'contest' ? `<h2 style='margin:0 0 6px'>${ic('trophy')}Results</h2><div data-p='list'></div><p class='fine'>The standings, with each judge's score. They update as votes and scores come in.</p>`
        : `<h2 style='margin:0 0 6px'>${ic('repeat')}Flips</h2><div data-p='list'></div><p class='fine'>To play them for a crowd: schedule a new stream, then in its Pre-show tab pick Flip night and this lesson.</p>`;
      wire(after);
    }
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
    su = null; suFor = ''; suN = -1;
    if (set) set.remove(); set = document.createElement('section'); set.id = 'lsset'; set.className = 'card'; set.innerHTML = setHtml(); wire(set);
    set.addEventListener('input', e => { if (e.target.closest('[data-f=su]')) suTimeLine() });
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
  const b = document.createElement('button'); b.className = 'btn'; b.type = 'button'; b.id = 'lessonBtn'; b.innerHTML = `${ic('cap')}<span>Production lesson</span><small>Break down how you made a track</small>`;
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
  const c = document.createElement('button'); c.className = 'btn'; c.type = 'button'; c.id = 'contestBtn'; c.innerHTML = `${ic('trophy')}<span>Mix competition</span><small>DJs apply, the crowd votes, your judges score</small>`;
  c.title = 'Run a mix competition: entries play for everyone, the crowd votes and your board of judges scores';
  c.addEventListener('click', async () => {
    busy(c, true);
    try {
      const r = await ADM({ a: 'save', show: { title: 'Mix competition', startsLocal: tomorrowAt8(), gaPrice: '0', sourceType: 'mux', tips: true, waves: true, replay: true, published: false } });
      await LS({ a: 'setup', id: r.show.id, on: true, kind: 'contest', title: 'Mix competition' });
      toast('Competition made. Set the date, price and flyer, tick Published, then add judges and entries in its control room (Pre-show).');
      location.hash = '#edit/' + r.show.id;
    } catch (e) { toast(e.message, true); busy(c, false) }
  });
  b.after(c);
}
let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; sync(); listButton() }) }).observe(app, { childList: true, subtree: true });
window.addEventListener('hashchange', () => queueMicrotask(sync));
sync(); listButton();
