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
// Nothing here closes a competition, declines a DJ or takes one off without asking first, and the question says what happens to them.
// Sits beside admin.js like the other control room cards; the server side is api/lesson.js (with lib/entries.js) and api/compete.js.
import { $, $$, api, esc, toast, store, busy, every, share, ask, modal, copy, VIP } from './common.js';
import { showTime } from './time.js';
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
const SPLITS = [[0.5, 'Judges and crowd, half each'], [0.7, 'Judges 70%, crowd 30%'], [0.3, 'Judges 30%, crowd 70%'], [1, 'Judges only'], [0, 'Crowd only']];
const splitText = w => (SPLITS.find(([v]) => Math.abs(v - w) < 0.05) || [0, `Judges ${Math.round(w * 100)}%, crowd ${Math.round((1 - w) * 100)}%`])[1];
const ctitle = () => (data && data.lesson && data.lesson.title) || 'Mix competition';
const AUDIO = "accept='audio/*,.wav,.mp3,.m4a,.aif,.aiff,.flac'";
// the countdown before a booth gets the stage (shared with the stage card, stagehost.js)
const CDS = [[0, 'Cut'], [5, '5s'], [10, '10s'], [15, '15s']];
const cdNow = () => { const v = store.get('mtl:stage:cd'); return v != null && CDS.some(([x]) => x === +v) ? +v : 10 };
let bdoneFor = '';
const many = (n, one, more) => `${n} ${n === 1 ? one : more || one + 's'}`;
const ago = ms => { const m = Math.round((Date.now() + off - ms) / 6e4); return m < 2 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} hr ago` : showTime(ms).day };
// an address you can write to. A channel running its own competition sees them masked, and those aren't links
const mailTo = e => !e ? '' : /•/.test(e) ? esc(e) : `<a href='mailto:${encodeURIComponent(e).replace(/%40/g, '@')}?subject=${encodeURIComponent(ctitle())}'>${esc(e)}</a>`;
// a question with more than one yes: what they picked, or '' if they left it
const choose = (title, text, opts) => new Promise(res => {
  let v = '';
  modal(`<h3>${esc(title)}</h3><p class='steel'>${esc(text)}</p><div class='yn'>${opts.map(([k, l, c]) => `<button type='button' class='btn block ${c || ''}' data-pick='${k}'>${esc(l)}</button>`).join('')}<button type='button' class='btn block ghost' data-close>Cancel</button></div>`,
    { onOpen: (sh, close) => sh.addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (b) { v = b.dataset.pick; close() } }), onClose: () => res(v) });
});
// where a mix is (lib/entries.js): it's in only when all of it is here and ready
const mixSays = e => e.ok ? `Mix in, ${mmss(e.d)}${e.next === 'failed' ? '. A new one failed, so this one stays' : e.next ? '. A new one is on its way' : ''}` : e.next === 'here' ? 'It’s here, getting ready' : e.next === 'sending' ? `Upload started ${ago(e.nextAt)}, not here yet` : e.err ? 'Their upload didn’t work. They can send it again' : e.wait ? 'Waiting for their mix' : 'Getting ready';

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
const suTime = (live, mix) => { const n = (+live || 0) + (+mix || 0), m = n * SET_MIN; return n ? `${n} sets at about 10 minutes each make a ${m >= 60 ? `${Math.floor(m / 60)} hour ${m % 60 ? (m % 60) + ' minute ' : ''}` : m + ' minute '}show.` : 'Set the spots to open sign-ups.' };
async function loadSu() {
  const id = cur; if (!id || !contest()) return;
  try { const r = await SU({ a: 'get', id }); if (id === cur) { su = r; paintSu() } } catch (e) { if (e.status !== 401) { const el = set && set.querySelector('[data-p=sulink]'); if (el) el.innerHTML = `<p class='err'>${esc(e.message)}</p>` } }
}
// room.js (the show checklist) hears what's new here
const tell = () => { window.mtlLesson = { id: cur, data, su }; window.dispatchEvent(new CustomEvent('mtl:lesson', { detail: window.mtlLesson })) };
function paintSu() {
  if (!set || !su) return;
  paintSub(); tell();
  const u = su.su, f = set.querySelector('[data-f=su]'), seen = JSON.stringify([u.on, u.ok, u.live, u.mix, u.note, u.prize]);
  if (f && !f.contains(document.activeElement) && f.dataset.seen !== seen) { f.on.checked = u.on; f.ok.checked = u.ok !== false; f.live.value = u.live; f.mix.value = u.mix; f.note.value = u.note; f.prize.value = u.prize || ''; f.dataset.seen = seen }
  suTimeLine(); lockFans();
  const all = su.wl || [], apps = all.filter(w => w.ap), wl = all.filter(w => !w.ap), old = u.moved || [], olds = old.filter(x => x.e);
  const who = w => `<div class='grow'><b>${esc(w.n)}</b><small>${w.how === 'live' ? 'Plays live' : 'Sends a mix'}${w.was ? `, first said ${w.was === 'live' ? 'live' : 'a mix'}` : ''}${w.city ? ', ' + esc(w.city) : ''}. Applied ${esc(ago(w.at))}</small><small class='lslinks'>${[w.ln ? `<a href='${esc(w.ln)}' target='_blank' rel='noopener'>Hear them</a>` : '', w.ig ? `<a href='https://instagram.com/${encodeURIComponent(w.ig)}' target='_blank' rel='noopener'>@${esc(w.ig)}</a>` : '', mailTo(w.e)].filter(Boolean).join('')}</small>${w.hp ? `<small class='warn'>Check this one: it filled in a box people can’t see, so it may be a bot. They got no email.</small>` : ''}</div>`;
  const spot = (n, of, label) => `<div><b>${n}<small> of ${of}</small></b><span>${label}</span></div>`;
  part(set, '[data-p=sulink]', `${old.length ? `<div class='lsnote'><b>The date moved, and ${many(old.length, 'DJ')} heard the old one</b><p>${old.slice(0, 12).map(x => esc(x.n)).join(', ')}${old.length > 12 ? ` and ${old.length - 12} more` : ''} ${old.length === 1 ? 'was' : 'were'} told ${esc(showTime(old[0].sa).main || 'another date')}. Nobody has been told about the change.</p><div class='row'>${olds.length ? `<a class='btn sm' href='mailto:?bcc=${olds.map(x => encodeURIComponent(x.e).replace(/%40/g, '@')).join(',')}&subject=${encodeURIComponent(ctitle() + ': the date moved')}'>Write to them</a>` : ''}<button type='button' class='btn sm ghost' data-x='sutold'>They know</button></div></div>` : ''}
    ${u.on ? `<div class='lsli wrapacts'><div class='grow'><b>Sign-up page</b><small>${esc(u.link.replace(/^https?:\/\//, ''))}</small></div><div class='acts'><button type='button' class='btn sm' data-x='sushare'>${ic('share')}Send link</button><button type='button' class='btn sm' data-x='suqr' aria-label='QR code for the sign-up page'>${ic('qr')}QR code</button></div></div>` : `<p class='fine' style='margin:0'>Sign-ups are closed. Turn on Open sign-ups and save to get the page’s link and QR code.</p>`}
    <div class='crstats lsspots'>${spot(u.taken.live, u.live, 'live spots taken')}${spot(u.taken.mix, u.mix, 'mix spots taken')}${spot(u.room, u.roomMax, 'booths in use')}</div>
    ${u.mail ? '' : `<p class='fine' style='margin:10px 0 0'>Emails aren’t switched on, so DJs see their link on screen when they sign up. You can always send it from Entries.</p>`}
    ${u.ok !== false ? `<h4 style='margin:20px 0 2px'>Applications${apps.length ? ` (${apps.length})` : ''}</h4>${apps.length ? apps.map(w => `<div class='lsli wrapacts'>${who(w)}<div class='acts'><button type='button' class='btn sm primary' data-wadd='${esc(w.id)}'>${ic('check')}Approve</button><button type='button' class='btn sm' data-wdrop='${esc(w.id)}'>Decline</button></div></div>`).join('') : `<p class='fine' style='margin:4px 0 0'>Nobody’s waiting. DJs who apply on the page show up here for your yes.</p>`}` : ''}
    ${wl.length ? `<h4 style='margin:20px 0 2px'>Waitlist (${wl.length})</h4>${wl.map(w => `<div class='lsli wrapacts'>${who(w)}<div class='acts'><button type='button' class='btn sm' data-wadd='${esc(w.id)}'>${ic('plus')}Add</button><button type='button' class='btn sm ghost' data-wdrop='${esc(w.id)}' aria-label='Remove ${esc(w.n)} from the waitlist'>Remove</button></div></div>`).join('')}` : ''}`);
}
// while you approve each DJ, nobody enters from the show page: the switch says why (the server refuses it too)
function lockFans() {
  const f = set && set.querySelector('[data-f=contest]'), no = !!(su && su.su.ok !== false && (su.su.on || su.su.signedUp || (su.wl || []).length)); if (!f) return;
  f.fanEntry.disabled = no; if (no) f.fanEntry.checked = false; else if (data && data.lesson && !f.contains(document.activeElement)) f.fanEntry.checked = data.lesson.fanEntry !== false;
  const t = f.querySelector('[data-p=fans]'); if (t) t.textContent = no ? 'Off while you approve each DJ: everyone applies on the sign-up page.' : 'They go straight in, without your yes.';
}
// how long the night runs with these spots (it updates as the numbers are typed)
function suTimeLine() {
  const f = set && set.querySelector('[data-f=su]'), tm = set && set.querySelector('[data-p=sutime]');
  if (f && tm) tm.textContent = suTime(f.live.value, f.mix.value);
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
        <label class='field'><span>Its name</span><input name='title' type='text' maxlength='60' placeholder='Holiday Mix-Off'></label>
        <label class='field'><span>Who picks the winner</span><select name='weight'>${SPLITS.map(([v, l]) => `<option value='${v}'>${l}</option>`).join('')}</select></label>
        <label class='field'><span>Last day to apply</span><input name='deadline' type='date'><small>Applications close at the end of that day, Central time.</small></label>
        <label class='field'><span>Contest pack link (optional)</span><input name='pack' type='url' placeholder='https://' inputmode='url'></label>
        <p class='fine' style='margin:-4px 0 10px'>Stems, a sample pack or the rules. Ticket holders get a Download button.</p>
        <label class='check'><input type='checkbox' name='fanEntry'><span>Ticket holders can put a mix in from the show page<br><small class='steel' data-p='fans'></small></span></label>
        <label class='check'><input type='checkbox' name='blind'><span>Blind round: mixes play as Mix #1, Mix #2 until you reveal who made them. Judges score blind too</span></label>
        <label class='field' style='margin-top:6px'><span>Baton tracks, one on each line</span><textarea name='baton' rows='4' maxlength='2000' placeholder='Track names from the pack'></textarea></label>
        <p class='fine' style='margin:-4px 0 10px'>During a live set, fans vote on one of three: the DJ on stage has to land on it, and the next DJ opens with it.</p>
        <button class='btn sm primary'>Save</button>
      </form>
      <details class='lsadd'><summary>Turn it off, or make it something else</summary><div data-p='kind'></div></details>
      </div>
      <div data-s='signups' hidden>
      <div data-p='sulink'></div>
      <div class='sep'></div>
      <h3 style='margin:0 0 2px'>Sign-up settings</h3>
      <p class='fine' style='margin:0 0 6px'>DJs sign up on the competition’s own page, to play live or to send a mix. With approval on, they apply and you pick who’s in. Without it they’re in right away, until the spots are full.</p>
      <form data-f='su'>
        <label class='check'><input type='checkbox' name='on'><span>Open sign-ups</span></label>
        <label class='check'><input type='checkbox' name='ok'><span>I approve each DJ</span></label>
        <div class='row' style='gap:10px;flex-wrap:wrap;align-items:flex-start'>
          <label class='field' style='flex:1;min-width:130px;margin:0 0 6px'><span>Live spots, up to 16</span><input name='live' type='number' min='0' max='16' step='1' inputmode='numeric'></label>
          <label class='field' style='flex:1;min-width:130px;margin:0 0 6px'><span>Mix spots</span><input name='mix' type='number' min='0' max='60' step='1' inputmode='numeric'></label>
        </div>
        <p class='fine' style='margin:0 0 10px' data-p='sutime'></p>
        <label class='field'><span>What the winner gets</span><input name='prize' type='text' maxlength='160' placeholder='The winner plays a live show at a Manifest partner venue.'><small>The first thing DJs read under “What DJs get”.</small></label>
        <label class='field'><span>The rules, as DJs will read them</span><textarea name='note' rows='3' maxlength='600' placeholder='10-minute sets. Original mixes only.'></textarea></label>
        <button class='btn sm primary'>Save sign-ups</button>
      </form>
      </div>
      <div data-s='judges' hidden>
      <p class='fine' style='margin:0 0 6px'>Each judge gets a private link. They score every set from 1 to 10 on their phone while it plays.</p>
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
        <p class='fine'><b>They’ll upload it:</b> the DJ gets their own upload link, with no login. A live DJ plays from their own booth, or on your stream.</p>
      </form></details>
      </div>
    </div>`;
}
// which part of the competition card is open: the one you picked for this show, or Sign-ups once they're open
const SUBKEY = () => 'mtl:crsub:' + cur;
const subNow = () => { let v = null; try { v = sessionStorage.getItem(SUBKEY()) } catch { } return ['setup', 'signups', 'judges', 'entries'].includes(v) ? v : su && su.su.on ? 'signups' : 'setup' };
function paintSub() {
  if (!set) return;
  const k = subNow(), chips = set.querySelector('.chips[role=radiogroup]'), on = contest() || mode === 'contest';
  for (const b of $$('.subtabs [data-sub]', set)) { b.classList.toggle('on', b.dataset.sub === k); b.setAttribute('aria-selected', String(b.dataset.sub === k)) }
  for (const el of $$('[data-s]', set)) el.hidden = el.dataset.s !== k;
  // once it's a competition, the Off / Lesson / Flip night / Competition switch is folded away at the end of Setup: one tap on it used to close sign-ups
  const box = set.querySelector('[data-p=kind]'); if (chips) { if (on && chips.parentNode !== box) box.append(chips); else if (!on && chips.parentNode === box) set.querySelector('[data-p=err]').before(chips) }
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
  part(set, '[data-p=stems]', stems.length ? stems.map((t, i) => `<div class='lsli'><div class='grow'><b>${esc(t.t)}</b><small>${t.err ? ic('alert') + 'Upload failed. Remove it and try again.' : t.ok ? `Ready, ${mmss(t.d)}` : 'Processing…'}</small></div>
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
    f.title.value = L.title || ''; f.deadline.value = L.deadline || ''; f.pack.value = L.pack || ''; lockFans();
    f.blind.checked = !!L.blind; f.baton.value = (L.baton || []).join('\n');
    const w = SPLITS.find(([v]) => Math.abs(v - (L.weight ?? 0.5)) < 0.05); f.weight.value = String(w ? w[0] : 0.5); f.dataset.seen = seen;
  }
  const nE = (data.flips || []).length;
  if (suFor !== cur || suN !== nE) { suFor = cur; suN = nE; loadSu() }
  const js = data.judges || [];
  part(set, '[data-p=judges]', js.length ? js.map(j => `<div class='lsli wrapacts'><div class='grow'><b>${esc(j.n)}</b><small>${pnl && (pnl.judges || []).some(x => x.id === j.id && x.live) ? ic('mic') + 'In the panel now' : 'Scores from their own private link'}</small></div>
      <div class='acts'><button type='button' class='btn sm' data-jshare='${esc(j.id)}'>${ic('share')}Send link</button><button type='button' class='btn sm' data-jqr='${esc(j.id)}' aria-label='QR code for ${esc(j.n)}'>${ic('qr')}QR code</button><button type='button' class='btn sm ghost ic1' data-deljudge='${esc(j.id)}' aria-label='Remove ${esc(j.n)}'>${ic('close')}</button></div></div>`).join('')
    : `<p class='muted small'>No judges yet. Add each one by name, then send them their link.</p>`);
  const es = data.flips || [], L2 = data.lesson || {};
  part(set, '[data-p=entries]', es.length ? es.map(e => { const send = e.live ? !DJ : !!e.up; return `<div class='lsli wrapacts'><div class='grow'><b>${esc(e.n)}</b><small>${e.live ? e.booth ? (e.booth.ready ? 'Live, their booth is on' : 'Live, their booth isn’t on yet') : 'Live on your stream' : esc(mixSays(e))}${!e.live && e.title && !['Mix', e.n].includes(e.title) ? `. “${esc(e.title)}”` : ''}${e.blind ? `. Plays as Mix #${e.num}` : ''}</small>${e.by === 'fan' ? `<small class='${su && su.su.ok !== false ? 'warn' : ''}'>Came in from the show page${su && su.su.ok !== false ? ', without your yes' : ''}</small>` : ''}<small class='lslinks'>${[e.ln ? `<a href='${esc(e.ln)}' target='_blank' rel='noopener'>Hear them</a>` : '', e.ig ? `<a href='https://instagram.com/${encodeURIComponent(e.ig)}' target='_blank' rel='noopener'>@${esc(e.ig)}</a>` : '', mailTo(e.e)].filter(Boolean).join('')}</small></div>
      <div class='acts'>${send ? `<button type='button' class='btn sm' data-${e.live ? 'booth' : 'upl'}='${esc(e.id)}'>${e.live ? 'Send booth link' : 'Send upload link'}</button><button type='button' class='btn sm ic1' data-eqr='${esc(e.id)}' aria-label='QR code for ${esc(e.n)}: ${e.live ? 'their booth' : 'their upload link'}'>${ic('qr')}</button>` : ''}${e.u ? `<button type='button' class='btn sm' data-listen='${esc(e.id)}'>${previewId === e.id ? 'Stop' : 'Listen'}</button>` : ''}${!e.live && L2.blind && !DJ ? `<button type='button' class='btn sm' data-booth='${esc(e.id)}'>Booth, for the reveal</button>` : ''}<button type='button' class='btn sm ghost ic1' data-delflip='${esc(e.id)}' aria-label='Take ${esc(e.n)} off'>${ic('close')}</button></div></div>` }).join('')
    : `<p class='muted small'>No entries yet. DJs you approve land here.</p>`);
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
    f.reset(); toast(`All of ${name}’s mix arrived. It’s ready in a minute or two`); await load();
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
  sel.innerHTML = `<option value=''>${lessons.length ? 'Pick one of your lessons' : 'No lessons yet: make one first'}</option>` + lessons.map(x => `<option value='${esc(x.id)}'>${esc(x.t)}${x.at ? ', ' + esc(showTime(x.at).day) : ''}</option>`).join('');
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
      <div class='lsrow' style='margin:4px 0 8px'><div data-p='nextup'></div><div class='row' style='gap:6px;align-items:center'><small class='steel'>Countdown</small><div class='chips' data-p='cds'></div></div></div>
      <div class='lsrow' style='margin-top:6px'><h3 style='margin:0'>Standings</h3><small class='steel' data-p='split'></small></div>
      <div data-p='rank' style='margin-top:6px'></div>
      <div data-p='crown'></div>
      <div data-p='jpanel'></div>
      <label class='check' style='margin-top:10px'><input type='checkbox' data-p='hear'><span>Hear the mixes here too. Leave it off if your stream already picks up this computer’s sound</span></label>
      <p class='fine'>The most-voted DJ gets a 10 from the crowd, and the rest get their share of that. A mix plays on every fan’s phone. A live DJ plays on your stream.</p>`;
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
// who still has to score what's on: he can nudge them, or show the scores knowing they're all in
const names = L => L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1];
const waitOn = e => { const js = data.judges || [], no = js.filter(j => !(e.js && e.js[j.id])); return !no.length ? js.length === 1 ? `${esc(js[0].n)} has scored` : `All ${js.length} judges have scored` : no.length === js.length ? 'No judge has scored yet' : `Waiting for ${esc(names(no.map(j => j.n)))} to score` };
// a place on the board comes with the first vote or score, not with walking on: a DJ who just started isn't "third with 0.0"
const scored = e => e.v || e.bn, rankRows = () => (data.flips || []).slice().sort((a, b) => !!scored(b) - !!scored(a) || (a.rank || 999) - (b.rank || 999)), place = e => scored(e) ? rankRows().filter(scored).findIndex(x => x.id === e.id) + 1 : 0;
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
    // the judges' panel: where each judge is, and the button that puts them on air (or back to the show)
    const jb = (pnl && pnl.judges) || data.judges || [], jin = jb.filter(j => j.live), jair = sg.on === 'panel' || (sgn && sgn.id === 'panel'), seated = jin.filter(j => j.seat >= 0).length;
    const where = j => !j.live ? 'Not in yet' : `${jair && j.seat >= 0 ? sg.on === 'panel' ? 'On air' : 'Going on air' : jair ? 'In, waiting for a screen' : 'In, ready to go on'}${j.cam === false ? ', camera off' : ''}${j.mic === false ? ', on mute' : ''}`;
    part(live, '[data-p=jpanel]', jb.length ? `<div class='sep'></div><div class='lsrow'><h3 style='margin:0'>${ic('mic')}The judges’ panel</h3><small class='steel'>${jin.length} of ${jb.length} in</small></div>
      <p class='fine' style='margin:4px 0 6px'>After the sets, the judges talk it over live from their own links, like a video call. On air, fans see and hear up to four of them on the show and in the Judges’ Chamber in VR.</p>
      ${jb.map(j => `<div class='lsli lsj'><i class='jdot${j.live ? jair && j.seat >= 0 ? ' air' : ' in' : ''}'></i><div class='grow'><b>${esc(j.n)}</b><small>${where(j)}</small></div>${j.live ? '' : `<button type='button' class='btn sm' data-jshare='${esc(j.id)}' aria-label='Send ${esc(j.n)} their link'>${ic('share')}Send link</button>`}</div>`).join('')}
      ${jair ? `<button type='button' class='btn block' style='margin-top:12px' data-x='panel-off'>${ic('stop')}Back to the show</button>` : `<button type='button' class='btn primary block' style='margin-top:12px' data-x='panel-on' ${jin.length ? '' : 'disabled'}>${ic('mic')}${jin.length > 1 ? `Put ${seated || Math.min(4, jin.length)} judges on air` : 'Put the judges on air'}</button>`}` : '');
    part(live, '[data-p=now]', now ? `<div class='lsnow'><small class='steel'>${now.live ? (now.booth ? 'On now, from their booth' : 'On now, live on your stream') : `Playing now${s.p ? '' : ' (stopped)'}`}</small><b>${esc(now.n)}</b><span class='steel'>${now.blind ? `Fans and judges see Mix #${now.num}. ` : ''}${now.live || !now.title ? '' : `“${esc(now.title)}”. `}${many(nv, 'vote')}${nj ? `. ${waitOn(now)}` : ''}</span>
        <div class='lsen'><span>${ic('energy')}Crowd energy</span><i><em style='width:${Math.round((s.en || 0) * 100)}%'></em></i><b>${Math.round((s.en || 0) * 100)}%</b></div>
        <div class='row' style='margin-top:8px;gap:6px;flex-wrap:wrap'><button type='button' class='btn sm' data-x='stop'>${ic('stop')}${now.live ? 'Their set is over' : 'Stop'}</button>
        ${now.blind ? `<button type='button' class='btn sm' data-reveal='${esc(now.id)}'>${ic('hidden')}Reveal</button>` : ''}
        <button type='button' class='btn sm' data-scores='${esc(now.id)}' ${now.bn ? '' : 'disabled'}>${ic('chart')}Show the scores</button>
        ${(L.baton || []).length > 1 ? `<button type='button' class='btn sm' data-x='bstart' ${s.bv && !s.bv.done ? 'disabled' : ''}>${ic('music')}Baton vote</button>` : ''}
        <button type='button' class='btn sm vip' data-win='${esc(now.id)}'>${ic('trophy')}Make it the winner</button></div></div>` : '');
    // the baton vote and its result
    const bv = s.bv, bname = id => { const e = es.find(x => x.id === id); return e ? (e.blind ? 'Mix #' + e.num : e.n) : '' };
    part(live, '[data-p=baton]', bv ? (bv.done ? `<div class='lswin'>${ic('music')}The baton is <b>${esc(bv.win || '–')}</b>${bv.f ? `. ${esc(bname(bv.f))} lands on it` : ''}${bv.nf ? `, ${esc(bname(bv.nf))} opens with it` : ''}</div>`
      : `<div class='lswin'>${ic('music')}Baton vote open, <span data-p='bvleft'>${Math.max(0, Math.ceil((bv.end - t) / 1000))}</span> seconds left<br>${bv.opts.map((o, i) => `${esc(o)} <b>${bv.counts[i]}</b>`).join(', ')}</div>`) : '');
    part(live, '[data-p=sr]', s.sr ? `<div class='lswin'>${ic('chart')}On screens for ${esc(s.sr.n)}: ${s.sr.js.map(j => `${esc(j.n)} ${j.v == null ? '–' : j.v}`).join(', ')}, crowd ${s.sr.crowd}. Total <b>${s.sr.total}</b>, number ${s.sr.rank} of ${s.sr.of}</div>` : '');
    if (bv && bv.done && !bv.sent && bdoneFor !== bv.id && !DJ) { bdoneFor = bv.id; LS({ a: 'bdone', id: cur }).catch(() => { }) }   // tell the room the result, once
    part(live, '[data-p=cds]', CDS.map(([x, l]) => `<button type='button' data-cd='${x}' class='${cdNow() === x ? 'on' : ''}'>${l}</button>`).join(''));
    // next up: the first one who can go on. Anyone before them whose booth is off is named, not offered
    const left = es.filter(e => e.ok && !e.pl && !(now && now.id === e.id)).sort((a, b) => (a.num || 0) - (b.num || 0)), can = e => !e.live || !e.booth || e.booth.ready, nx = left.find(can), out = left.slice(0, nx ? left.indexOf(nx) : left.length);
    part(live, '[data-p=nextup]', `${nx ? `<button type='button' class='btn sm primary' data-flip='${esc(nx.id)}'>${ic('next')}Next up: ${nx.blind ? `Mix #${nx.num}, ` : ''}${esc(nx.n)}</button>` : ''}${out.length ? `<p class='fine' style='margin:${nx ? 8 : 0}px 0 0'>${esc(out.map(e => e.n).join(', '))} ${out.length === 1 ? 'is first, but their booth isn’t on yet.' : `${nx ? 'come first, but' : 'are waiting to play, and'} their booths aren’t on yet.`}</p>` : ''}`);
    part(live, '[data-p=win]', s.w ? `<div class='lswin'>${ic('trophy')}<b>${esc(s.w.n)}</b>${s.w.live ? '' : ` with ${esc(s.w.t)}`} won ${esc(s.w.c || ctitle())}</div>` : '');
    part(live, '[data-p=split]', esc(splitText(L.weight == null ? 0.5 : L.weight)));
    const rows = rankRows(), first = rows.find(e => place(e) === 1);
    part(live, '[data-p=rank]', rows.length ? rows.map(e => { const on = now && now.id === e.id;
      return `<div class='lsli lsrank${on ? ' on' : ''}${place(e) === 1 ? ' lsfirst' : ''}'><span class='lsno'>${place(e) || '–'}</span><div class='grow'><b>${esc(e.n)}</b><small>${e.blind ? `Mix #${e.num} to fans and judges. ` : ''}${e.live ? (e.booth ? (e.booth.ready ? 'Booth on' : 'Booth off') : 'Live on your stream') : esc(mixSays(e))}${e.pl || scored(e) ? `. ${many(e.v, 'vote')}${nj ? `, judges ${e.ba == null ? '–' : e.ba.toFixed(1)} (${e.bn} of ${nj})` : ''}${e.pk ? `, energy ${e.pk}%` : ''}` : ''}</small></div>
        <span class='lsscore'>${scored(e) ? e.sc.toFixed(1) : '–'}</span>${on ? `<button type='button' class='btn sm' disabled>${e.live ? 'On now' : 'Playing'}</button>`
        : `<button type='button' class='btn sm primary' data-flip='${esc(e.id)}' ${e.ok && !(e.live && e.booth && !e.booth.ready) ? '' : 'disabled'}>${e.live ? e.booth && !e.booth.ready ? 'Booth off' : 'Put on' : e.ok ? 'Play' : e.err ? 'Failed' : e.wait ? 'No mix yet' : 'Getting ready'}</button>`}</div>` }).join('')
      : `<p class='muted'>No entries yet. DJs you approve in Pre-show land here.</p>`);
    part(live, '[data-p=crown]', first && !(s.w && s.w.id === first.id) ? `<button type='button' class='btn sm vip' style='margin-top:8px' data-win='${esc(first.id)}'>${ic('trophy')}Crown the leader: ${esc(first.n)}</button>` : '');
  } else if (night()) {
    const flips = data.flips || [], now = flips.find(f => s.m === 'flip' && f.id === s.f);
    part(live, '[data-p=now]', now ? `<div class='lsnow'><small class='steel'>Playing now${s.p ? '' : ' (stopped)'}</small><b>${esc(now.title)}</b><span class='steel'>By ${esc(now.n)}, ${many(s.fv || now.v || 0, 'vote')}</span>
        <div class='row' style='margin-top:8px;gap:6px'><button type='button' class='btn sm' data-x='stop'>${ic('stop')}Stop</button><button type='button' class='btn sm vip' data-win='${esc(now.id)}'>${ic('trophy')}Make it the winner</button></div></div>` : '');
    part(live, '[data-p=win]', s.w ? `<div class='lswin'>${ic('trophy')}<b>${esc(s.w.t)}</b> by ${esc(s.w.n)} won flip night</div>` : '');
    part(live, '[data-p=flips]', flips.length ? flips.map(f => `<div class='lsli${now && now.id === f.id ? ' on' : ''}'><div class='grow'><b>${esc(f.title)}</b><small>${esc(f.n)}, ${many(f.v, 'vote')}${f.ok ? '' : f.err ? '. The upload failed' : '. Getting ready'}</small></div>
        <button type='button' class='btn sm primary' data-flip='${esc(f.id)}' ${f.ok ? '' : 'disabled'}>${ic('play')}Play</button><button type='button' class='btn sm ghost ic1' data-delflip='${esc(f.id)}' aria-label='Remove'>${ic('close')}</button></div>`).join('')
      : `<p class='muted'>No flips yet. Fans send them in from the lesson's watch page before its deadline.</p>`);
  } else {
    const stems = (data.stems || []).filter(t => t.ok), want = s.m === 'stems' && s.mix ? s.mix : mix;
    part(live, '[data-p=mix]', stems.length ? stems.map(t => `<button type='button' data-mix='${esc(t.id)}' class='${want[t.id] === 0 ? 'mute' : 'on'}'>${esc(t.t)}</button>`).join('') : `<span class='muted small'>Add stems in Pre-show first.</span>`);
    const sk = live.querySelector('[data-p=seek]'), len = Math.ceil(stemLen()) || 1;
    if (sk && document.activeElement !== sk) { sk.max = len; sk.value = Math.min(len, s.m === 'stems' && s.p ? pos() : seekTo) }
    const hands = data.hands || [];
    part(live, '[data-p=hands]', hands.length ? hands.map(h => `<div class='lsli${h.chair ? ' on' : ''}'><div class='grow'><b>${esc(h.n)}</b>${VIP && h.vip ? ` <span class='pill vip'>VIP</span>` : ''}<small>${esc([h.city, h.chair ? 'in the chair' : ''].filter(Boolean).join(', '))}</small>${h.q ? `<q>${esc(h.q)}</q>` : ''}</div>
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
    part(after, '[data-p=list]', rows.length ? rows.map(e => `<div class='lsli lsrank${place(e) === 1 ? ' lsfirst' : ''}'><span class='lsno'>${place(e) || '–'}</span><div class='grow'><b>${esc(e.n)}</b><small>${e.live ? '' : `“${esc(e.title)}”. `}${e.pl ? `${e.live ? 'Played live, ' : ''}${many(e.v, 'vote')}` : 'Didn’t play'}</small>
        <small>${js.filter(j => e.js && e.js[j.id]).map(j => `${esc(j.n)} ${e.js[j.id]}`).join(', ') || 'No scores from the judges'}</small>${e.e ? `<small class='lslinks'>${mailTo(e.e)}</small>` : ''}</div>
        <span class='lsscore'>${scored(e) ? e.sc.toFixed(1) : '–'}</span>${e.u ? `<button type='button' class='btn sm' data-listen='${esc(e.id)}'>${previewId === e.id ? ic('stop') + 'Stop' : ic('play') + 'Listen'}</button>` : ''}</div>`).join('')
      : `<p class='muted'>No entries.</p>`);
    return;
  }
  const flips = data.flips || [], L = data.lesson || {};
  part(after, '[data-p=list]', `<p class='small steel' style='margin:0 0 8px'>${many(flips.length, 'flip')} in${L.deadline ? `, due by ${esc(showTime(L.deadline + 'T18:00:00Z').day)}${L.open ? '' : ' (closed)'}` : ''}</p>
    ${flips.map(f => `<div class='lsli'><div class='grow'><b>${esc(f.title)}</b><small>${esc(f.n)}, ${f.ok ? mmss(f.d) : f.err ? 'the upload failed' : 'getting ready'}</small>${f.e ? `<small>${mailTo(f.e)}</small>` : ''}</div>
      ${f.ok ? `<button type='button' class='btn sm' data-listen='${esc(f.id)}'>${previewId === f.id ? ic('stop') + 'Stop' : ic('play') + 'Listen'}</button>` : ''}<button type='button' class='btn sm ghost ic1' data-delflip='${esc(f.id)}' aria-label='Remove'>${ic('close')}</button></div>`).join('')}`);
}

/* ---------- events ---------- */
async function onClick(e) {
  const b = e.target.closest('button'); if (!b || !cur) return;
  const d = b.dataset;
  if (d.sub) { try { sessionStorage.setItem(SUBKEY(), d.sub) } catch { } paintSub(); return }
  if (d.mode) {
    // closing a competition reaches real people, so it's asked, with how many
    const inn = contest() ? (data.flips || []).length : 0, wait = contest() && su ? (su.wl || []).length : 0, open = contest() && su && su.su.on, off1 = d.mode === 'off';
    if (contest() && d.mode === 'contest') return;
    if (inn + wait || open) {
      const who = [inn ? `${many(inn, 'DJ is', 'DJs are')} in` : '', wait ? `${many(wait, 'is', 'are')} waiting` : ''].filter(Boolean).join(' and ');
      if (!(await ask(off1 ? 'Turn the competition off?' : `Make it a ${d.mode === 'night' ? 'flip night' : 'lesson'} instead?`, `${who ? who + '. ' : ''}Sign-ups close, the page leaves the site, and their links to send a mix stop working until you turn the competition back on. Nobody is told, and nothing is deleted.`, off1 ? 'Turn it off' : 'Change it', 'Leave it on'))) return;
    }
    if (d.mode === 'night') { mode = 'night'; paintSet(); return }
    mode = null;
    if (off1) return act({ a: 'setup', on: false, from: '' }, b);
    if (d.mode === 'contest') return act({ a: 'setup', on: true, from: '', kind: 'contest', ...((data && data.lesson && data.lesson.title) ? {} : { title: 'Mix competition' }) }, b).then(r => r && toast('Competition on. Name it, then open sign-ups'));
    return act({ a: 'setup', on: true, from: '', kind: 'lesson' }, b).then(r => r && toast('Lesson on. It plays like a recording session, with clips off'));
  }
  if (d.jshare) { const j = (data.judges || []).find(x => x.id === d.jshare); if (j) share(`Judge ${ctitle()}`, j.link); return }
  if (d.x === 'sushare' && su) return share(`DJs: apply for ${ctitle()}`, su.su.link);
  if (d.x === 'sutold') return suAct({ a: 'told' }, b);
  if (d.x === 'suqr' && su) return qr('signup', su.su.link, '');
  if (d.wadd) {
    const w = ((su && su.wl) || []).find(x => x.id === d.wadd), u = su && su.su, live = w && w.how === 'live';
    if (w && u && (live ? u.taken.live >= u.live : u.taken.mix >= u.mix) && !(await ask(`Add ${w.n} anyway?`, `The ${live ? 'live' : 'mix'} spots are full: ${live ? u.live : u.mix} of ${live ? u.live : u.mix}.`, `Add ${w.n}`))) return;
    const r = await suAct({ a: 'add', wid: d.wadd }, b); if (!r || !r.added) return; load();
    if (r.added.emailed) return toast(`${r.added.n} is in. Their link is on its way${w && w.e && !/•/.test(w.e) ? ' to ' + w.e : ' by email'}`);
    toast(`${r.added.n} is in, but the email didn’t go. Send them this link yourself`, true); return qr(r.added.how === 'live' ? 'booth' : 'upload', r.added.link, r.added.n);
  }
  if (d.wdrop) {
    const w = ((su && su.wl) || []).find(x => x.id === d.wdrop); if (!w) return;
    const pick = !w.ap || w.hp ? (await ask(`Take ${w.n} off the list?`, 'They aren’t told.', 'Take them off')) ? 'quiet' : '' : await choose(`Decline ${w.n}?`, 'The email is short and kind: thanks for applying, you’re not on the lineup for this one.', [['mail', 'Decline and email them', 'primary'], ['quiet', 'Decline without an email']]);
    if (!pick) return; const r = await suAct({ a: 'drop', wid: d.wdrop, tell: pick === 'mail' }, b); if (r) toast(r.declined ? `${w.n} declined${r.declined.emailed ? ', and told by email' : pick === 'mail' ? ', but the email didn’t go' : ''}` : `${w.n} is off the list`); return;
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
  if (d.deljudge) { if (!(await ask('Remove this judge?', 'Their link stops working and their scores stop counting.', 'Remove them'))) return; return act({ a: 'deljudge', jid: d.deljudge }, b) }
  if (d.x === 'laterentry') {
    const f = b.closest('form'), name = f.name.value.trim(); if (!name) return toast('Add the DJ name.', true);
    return act({ a: 'entry', name, title: f.title.value.trim(), later: true }, b).then(r => { if (r && r.added) { f.reset(); qr('upload', r.added.up, name) } });   // the QR sheet says what to do next
  }
  if (d.x === 'liveentry') {
    const f = b.closest('form'), name = f.name.value.trim(); if (!name) return toast('Add the DJ name.', true);
    return act({ a: 'entry', name, title: f.title.value.trim(), live: true }, b).then(r => { if (r) { f.reset(); toast(`${name} is in`) } });
  }
  if (d.x === 'night') { const f = set.querySelector('[data-p=from]').value; if (!f) return toast('Pick the lesson to play flips from.', true); mode = null; return act({ a: 'setup', on: true, from: f }, b).then(r => r && toast('Flip night is set. Find it in the Live tab.')) }
  if (d.stem) return act({ a: 'movestem', sid: d.stem, dir: +d.dir }, b);
  if (d.delstem) { if (!(await ask('Remove this stem?', '', 'Remove it'))) return; return act({ a: 'delstem', sid: d.delstem }, b) }
  if (d.mix) {
    const s = st(), m = { ...(s.m === 'stems' && s.mix ? s.mix : mix) }; m[d.mix] = m[d.mix] === 0 ? 1 : 0; mix = m;
    if (s.m === 'stems') return act({ a: 'mix', mix: m }); paintLive(); return;
  }
  if (d.x === 'play') { const sk = live.querySelector('[data-p=seek]'); seekTo = +sk.value || 0; return act({ a: 'play', pos: seekTo, mix }, b) }
  if (d.x === 'pause') return act({ a: 'pause' }, b).then(() => { seekTo = st().pos || 0 });
  if (d.x === 'stop') return act({ a: 'stop' }, b).then(() => { seekTo = 0 });
  if (d.x === 'clearhands') { if (!(await ask('Put every hand down?', '', 'Put them down'))) return; return act({ a: 'clearhands' }, b) }
  if (d.chair) return act({ a: 'chair', uk: d.chair }, b).then(r => r && toast('They’re in the chair. Their question is on screen'));
  if (d.done) return act({ a: 'done', uk: d.done }, b);
  if (d.step) return mark(d.step, b);
  if (d.flip) { const e = (data.flips || []).find(x => x.id === d.flip); return act({ a: 'play', flip: d.flip, cd: cdNow() }, b).then(r => { if (r && e && e.live && e.booth) { toast(cdNow() ? `The stage goes to ${e.n}'s booth in ${cdNow()} seconds` : `${e.n} is on`); load() } }) }
  if (d.cd !== undefined) { store.set('mtl:stage:cd', +d.cd); delete drawn['[data-p=cds]']; paintLive(); return }
  if (d.upl) {   // a DJ who sends a mix gets the page to send it on
    const x = (data.flips || []).find(y => y.id === d.upl); if (!x) return;
    try { if (navigator.share) return await navigator.share({ title: `${ctitle()}: send your mix`, text: `Send your mix for ${ctitle()} here. This link is yours alone, so keep it to yourself.`, url: x.up }) } catch (er) { if (er && er.name === 'AbortError') return }
    return copy(x.up, `Copied. Send it to ${x.n}`);
  }
  if (d.booth) {
    const r = await act({ a: 'booth', fid: d.booth }, b);
    if (r && r.booth) { try { if (navigator.share) { await navigator.share({ title: `${ctitle()}: your booth`, text: `Your booth for ${ctitle()}. Open it on the phone or computer you’ll stream from. This link is yours alone, so keep it to yourself.`, url: r.booth.link }); return } } catch (er) { if (er && er.name === 'AbortError') return } copy(r.booth.link, `Copied. Send it to ${r.booth.n}`) }
    return;
  }
  if (d.reveal) return act({ a: 'reveal', fid: d.reveal }, b).then(r => r && toast(r.cam === 'on' ? 'Revealed: their booth is on stage for 20 seconds' : 'Revealed'));
  if (d.scores) return act({ a: 'scores', fid: d.scores }, b).then(r => r && toast('The scores are going up on every screen'));
  if (d.x === 'bstart') return act({ a: 'bstart' }, b).then(r => r && toast('Baton vote open for 45 seconds'));
  if (d.win) {
    const e = (data.flips || []).find(x => x.id === d.win);
    if (!(await ask(contest() ? `Crown ${e ? e.n : 'this DJ'}?` : 'Make this flip the winner?', `Everyone watching is told${contest() ? ` who won ${ctitle()}` : ''}.`, 'Announce it'))) return;
    return act({ a: 'winner', fid: d.win }, b).then(r => r && toast('Winner announced'));
  }
  if (d.delflip) {
    const e = (data.flips || []).find(x => x.id === d.delflip); if (!e) return;
    if (!contest()) return (await ask('Remove this flip?', 'It can’t be undone.', 'Remove it')) && act({ a: 'delflip', fid: d.delflip }, b);
    const what = `${e.live ? 'Their booth closes' : 'Their mix is deleted'}, their link stops working, and any votes and scores go too.`, mailed = e.e && su && su.su.mail;
    const pick = mailed ? await choose(`Take ${e.n} off the lineup?`, what, [['mail', 'Take them off and email them'], ['quiet', 'Take them off without an email']]) : (await ask(`Take ${e.n} off the lineup?`, `${what} There’s no address on file, so tell them yourself.`, 'Take them off')) ? 'quiet' : '';
    if (!pick) return; const r = await act({ a: 'delflip', fid: d.delflip, tell: pick === 'mail' }, b); if (r) { toast(`${e.n} is off the lineup${r.removed && r.removed.emailed ? ', and told by email' : pick === 'mail' ? ', but the email didn’t go' : ''}`); loadSu() } return;
  }
  if (d.listen) {
    if (preview) { preview.pause(); preview = null }
    if (previewId === d.listen) { previewId = ''; paintSet(); return paintAfter() }
    const f = (data.flips || []).find(x => x.id === d.listen); if (!f || !f.u) return;
    previewId = f.id; preview = new Audio(f.u); preview.play().catch(() => { }); preview.onended = () => { previewId = ''; preview = null; paintAfter(); paintSet() }; paintAfter(); paintSet();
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
  if (f.dataset.f === 'contest') return act({ a: 'setup', title: f.title.value.trim(), weight: +f.weight.value, deadline: f.deadline.value, pack: f.pack.value.trim(), ...(f.fanEntry.disabled ? {} : { fanEntry: f.fanEntry.checked }), blind: f.blind.checked, baton: f.baton.value }, b).then(r => r && toast('Saved'));
  if (f.dataset.f === 'su') {
    const was = su && su.su.on;
    return suAct({ a: 'set', on: f.on.checked, ok: f.ok.checked, live: +f.live.value || 0, mix: +f.mix.value || 0, note: f.note.value.trim(), prize: f.prize.value.trim() }, b)
      .then(r => { if (r) { delete f.dataset.seen; paintSu(); load(); toast(r.su.on ? (was ? 'Sign-ups saved' : 'Sign-ups are open. Send the link or show the QR code') : 'Sign-ups are closed') } });
  }
  if (f.dataset.f === 'judge') { const n = f.name.value.trim(); if (!n) return; return act({ a: 'judge', name: n }, b).then(r => { if (r) { f.reset(); toast(`${n} is on the board. Send them their link next`) } }) }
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
      after.innerHTML = kind === 'contest' ? `<h2 style='margin:0 0 6px'>${ic('trophy')}Results</h2><div data-p='list'></div><p class='fine'>Each judge’s score, and the crowd’s votes. It all updates as they come in.</p>`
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
      const r = await ADM({ a: 'save', show: { title: 'Production lesson', slug: `Production lesson ${tomorrowAt8().slice(5, 10)}`, startsLocal: tomorrowAt8(), gaPrice: '0', sourceType: 'mux', tips: true, waves: true, replay: true, published: false } });
      await LS({ a: 'setup', id: r.show.id, on: true });
      toast('Lesson made. Set its date, price and flyer, and turn on Show it on the site');
      location.hash = '#edit/' + r.show.id;
    } catch (e) { toast(e.message, true); busy(b, false) }
  });
  anchor.after(b);
  const c = document.createElement('button'); c.className = 'btn'; c.type = 'button'; c.id = 'contestBtn'; c.innerHTML = `${ic('trophy')}<span>Mix competition</span><small>DJs apply, the crowd votes, your judges score</small>`;
  c.title = 'Run a mix competition: entries play for everyone, the crowd votes and your board of judges scores';
  c.addEventListener('click', async () => {
    busy(c, true);
    try {
      const r = await ADM({ a: 'save', show: { title: 'Mix competition', slug: `Mix competition ${tomorrowAt8().slice(5, 10)}`, startsLocal: tomorrowAt8(), gaPrice: '0', sourceType: 'mux', tips: true, waves: true, replay: true, published: false } });
      await LS({ a: 'setup', id: r.show.id, on: true, kind: 'contest', title: 'Mix competition' });
      toast('Competition made. Set its date and flyer, and turn on Show it on the site');
      location.hash = '#edit/' + r.show.id;
    } catch (e) { toast(e.message, true); busy(c, false) }
  });
  b.after(c);
}
let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; sync(); listButton() }) }).observe(app, { childList: true, subtree: true });
window.addEventListener('hashchange', () => queueMicrotask(sync));
sync(); listButton();
