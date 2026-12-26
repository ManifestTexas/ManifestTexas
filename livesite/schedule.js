// Good nights to pick from, and the soundcheck, on the show form (showform.js) of the control room and the studio. It watches the page and fills
// the two places the form keeps for it: #primeSlot under the start time, #scSlot under More options. Soundchecks are saved through /api/schedule.
import { $, $$, api, esc, toast } from './common.js';

const DJ = location.pathname.startsWith('/studio');
const TK = DJ ? 'mtl:dj' : 'mtl:admin';
const app = $('#app');
const token = () => { try { return JSON.parse(localStorage.getItem(TK) || 'null') } catch { return null } };
const S = body => api('/api/schedule', body, { headers: { authorization: 'Bearer ' + token() } });

/* ---------- Central time helpers ---------- */
const TXZ = 'America/Chicago';
const pad2 = n => String(n).padStart(2, '0');
const LRE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/;
const txParts = ms => Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TXZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(ms)).map(x => [x.type, x.value]));
const msToTx = ms => { const p = txParts(ms); return `${p.year}-${p.month}-${p.day}T${pad2(+p.hour % 24)}:${p.minute}` };
function txToMs(local) { // Texas wall-clock time -> real moment (handles daylight saving)
  const m = LRE.exec(local || ''); if (!m) return NaN;
  const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  const off = t => { const p = txParts(t); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute) - Math.floor(t / 60000) * 60000 };
  const t = wall - off(wall); return wall - off(t);
}
const noSuch = local => { const t = txToMs(local); return isFinite(t) && msToTx(t) !== String(local).slice(0, 16) }, GAP = 'There’s no such time that night: the clocks jump from 2 to 3 AM. Start it at 3 AM or later.';   // one night in March
const addMin = (local, mins) => { const m = LRE.exec(local || ''); if (!m) return ''; const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) + mins * 60000); return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}T${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}` };
const dowOf = local => { const m = LRE.exec(local || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay() : -1 };
const clock = (ms, tz) => new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(new Date(ms));
const hhmmLabel = hm => { const [h, m] = hm.split(':').map(Number); return `${h % 12 || 12}:${pad2(m)} ${h < 12 ? 'AM' : 'PM'}` };
const dayLabel = ymd => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(ymd + 'T12:00:00Z'));

/* ---------- the show form: good nights, and the soundcheck ---------- */
const PICKS_HTML = `<div class="field" id="primePicks"><span>Good nights</span>
  <small>Thursday to Sunday, 7 to 9 PM in Texas, is when the most people across the US can watch. Tap a night, then a time.</small>
  <div class="chips slip" id="slotDays"></div>
  <div class="chips slip" id="slotTimes"></div>
</div>`;
const SC_HTML = `<div class="field" id="scBox"><span>Soundcheck, in Texas time</span>
  <input type="datetime-local" name="scLocal" value="" aria-label="Soundcheck date and time">
  <div class="chips slip" id="scQuick"><button type="button" data-before="60">1 hr before</button><button type="button" data-before="45">45 min before</button><button type="button" data-before="30">30 min before</button><button type="button" data-before="none">No soundcheck</button></div>
  <small id="scHint"></small>
</div>`;

let ctl = null;      // the picker on the open form
let pending = null;  // a soundcheck to save once admin.js has saved the stream: { local, fromHash, t }
let lastHash = location.hash;

function enhanceForm() {
  const f = $('#ef', app);
  if (!f || f.dataset.sc || !f.startsLocal) return;
  f.dataset.sc = '1';
  const m = /^#edit\/(.+)$/.exec(location.hash), showId = m && m[1] !== 'new' ? decodeURIComponent(m[1]) : null;
  const label = f.startsLocal.closest('label');
  const ps = $('#primeSlot', f), ss = $('#scSlot', f);
  ps ? ps.innerHTML = PICKS_HTML : label.insertAdjacentHTML('beforebegin', PICKS_HTML);
  f.startsLocal.insertAdjacentHTML('afterend', '<small id="tzHint"></small>');
  ss ? ss.innerHTML = SC_HTML : label.insertAdjacentHTML('afterend', SC_HTML);
  ctl = picker(f, showId, f.startsLocal.value);
}

function picker(f, showId, origStart) {
  const data = { prime: { days: [4, 5, 6, 0], from: '19:00', to: '21:00', step: 30 }, scMins: 15, streams: [], soundchecks: [] };
  let scOrig = '', scAuto = !showId, pickDay = '';
  const startIn = f.startsLocal, scIn = f.scLocal;
  const slotTimes = () => { const out = []; const [fh, fm] = data.prime.from.split(':').map(Number), [th, tm] = data.prime.to.split(':').map(Number); for (let t = fh * 60 + fm; t <= th * 60 + tm; t += data.prime.step) out.push(`${pad2(Math.floor(t / 60))}:${pad2(t % 60)}`); return out };
  const streamTaken = local => { const t = txToMs(local); return isFinite(t) && data.streams.some(x => { const o = Date.parse(x); return o >= t - 15 * 60000 && o < t + 15 * 60000 }) };
  const scTaken = local => { const t = txToMs(local); return isFinite(t) && data.soundchecks.some(x => Math.abs(Date.parse(x.at) - t) < data.scMins * 60000) };
  const isPrime = local => { const hm = (local || '').slice(11, 16); return data.prime.days.includes(dowOf(local)) && hm >= data.prime.from && hm <= data.prime.to };

  function renderDays() {
    const today = msToTx(Date.now()).slice(0, 10), days = [];
    for (let i = 0; days.length < 8 && i < 21; i++) { const d = addMin(today + 'T12:00', i * 1440).slice(0, 10); if (data.prime.days.includes(dowOf(d + 'T12:00'))) days.push(d) }
    const mine = startIn.value.slice(0, 10); if (mine && mine >= today && !days.includes(mine)) days.unshift(mine);   // the night it's on now is always one of them
    if (!days.includes(pickDay)) pickDay = days.includes(mine) ? mine : '';
    $('#slotDays').innerHTML = days.map(d => `<button type="button" data-day="${d}" class="${d === pickDay ? 'on' : ''}">${esc(dayLabel(d))}</button>`).join('');
    renderTimes();
  }
  function renderTimes() {
    if (!pickDay) { $('#slotTimes').innerHTML = ''; return }
    const nowMs = Date.now();
    const btns = slotTimes().map(hm => {
      const local = `${pickDay}T${hm}`;
      if (!(txToMs(local) > nowMs + 10 * 60000)) return '';
      const taken = streamTaken(local), on = startIn.value === local;
      return `<button type="button" data-slot="${local}" class="${on ? 'on' : ''}" ${taken ? 'disabled' : ''}>${hhmmLabel(hm).replace(':00', '')}${taken ? ' taken' : ''}</button>`;
    }).join('');
    $('#slotTimes').innerHTML = btns || '<small>Nothing left that night. Pick another one.</small>';
  }
  function startHint() {
    const el = $('#tzHint'), v = startIn.value, ms = txToMs(v);
    if (!isFinite(ms)) { el.textContent = ''; return }
    const at = tz => clock(ms, tz).replace(':00', '');
    if (noSuch(v)) { el.style.color = 'var(--bad)'; el.textContent = GAP; return }
    if (ms < Date.now() - 36e5) { el.style.color = 'var(--bad)'; el.textContent = 'That night has already passed. Check the date and the year.'; return } el.style.color = '';
    el.textContent = `${at('America/New_York')} in New York, ${at('America/Los_Angeles')} in Los Angeles. ${isPrime(v) ? 'Prime time' : 'Outside prime time (Thursday to Sunday, 7 to 9 PM)'}.${streamTaken(v) ? ' Another show starts around then.' : ''}`;
  }
  function problem() {
    const v = scIn.value; if (!v) return '';
    if (v === scOrig && startIn.value === origStart) return ''; // already booked, nothing changed
    const t = txToMs(v), st = txToMs(startIn.value); if (noSuch(startIn.value)) return GAP;
    if (!isFinite(t)) return 'Pick a soundcheck date and time.';
    if (t < Date.now() - 5 * 60000) return 'That soundcheck time already passed. Pick a later one.';
    if (isFinite(st) && t + data.scMins * 60000 > st) return `Soundcheck has to finish before the show starts. Pick a time at least ${data.scMins} minutes before.`;
    if (isFinite(st) && st - t > 24 * 3600e3) return 'Soundcheck has to be within 24 hours of the show.';
    if (scTaken(v)) return 'Another artist already has a soundcheck then. Pick a time at least 15 minutes away.';
    return '';
  }
  function scHint() {
    const el = $('#scHint'), v = scIn.value, err = problem();
    $$('#scQuick button').forEach(b => b.classList.toggle('on', b.dataset.before === 'none' ? !v : !!v && v === addMin(startIn.value, -Number(b.dataset.before))));
    if (err) { el.style.color = 'var(--bad)'; el.textContent = err; return }
    el.style.color = '';
    if (!v) { el.textContent = 'A 15-minute test with Manifest before you go live: your sound, your picture and your stream key.'; return }
    const t = txToMs(v);
    el.textContent = `${scAuto ? 'Suggested: ' : ''}${dayLabel(v.slice(0, 10))}, ${clock(t, TXZ).replace(':00', '')} to ${clock(t + data.scMins * 60000, TXZ).replace(':00', '')}. Manifest checks your sound and picture with you.`;
  }
  function suggest() { // fill an open soundcheck slot 1 hour before (or 45 / 30 min) until the DJ picks one themselves
    if (!scAuto || !startIn.value) return;
    const pick = [60, 45, 30].map(n => addMin(startIn.value, -n)).find(x => !scTaken(x) && txToMs(x) > Date.now());
    scIn.value = pick || '';
  }
  const refresh = () => { startHint(); scHint() };

  const put = v => { startIn.value = v; startIn.dispatchEvent(new Event('input', { bubbles: true })) };   // calendar.js (set times) and host2.js (late starts) hear it too
  $('#slotDays').addEventListener('click', e => {   // a night on its own is enough: it starts at the time already picked, or 8 PM, or the first one that's open
    const b = e.target.closest('[data-day]'); if (!b) return; pickDay = b.dataset.day; $$('#slotDays button').forEach(x => x.classList.toggle('on', x === b));
    const ok = l => txToMs(l) > Date.now() + 10 * 60000 && !streamTaken(l), want = `${pickDay}T${(startIn.value || '').slice(11, 16) || '20:00'}`, open = [want, `${pickDay}T20:00`, ...slotTimes().map(x => `${pickDay}T${x}`)].find(ok);
    if (open) put(open); else renderTimes();
  });
  $('#slotTimes').addEventListener('click', e => { const b = e.target.closest('[data-slot]'); if (b && !b.disabled) put(b.dataset.slot) });
  startIn.addEventListener('input', () => { const d = startIn.value.slice(0, 10); if (d && d !== pickDay) { pickDay = d; renderDays() } else renderTimes(); suggest(); refresh() });
  scIn.addEventListener('input', () => { scAuto = false; scHint() });
  $('#scQuick').addEventListener('click', e => {
    const b = e.target.closest('[data-before]'); if (!b) return;
    if (b.dataset.before === 'none') { scIn.value = ''; scAuto = false; return scHint() }
    if (!startIn.value) { toast('Pick when the show starts first.', true); return }
    scIn.value = addMin(startIn.value, -Number(b.dataset.before)); scAuto = false; scHint();
  });

  renderDays(); refresh();
  Promise.all([
    api('/api/schedule?a=slots' + (showId ? '&exclude=' + encodeURIComponent(showId) : '')).catch(() => null),
    showId ? S({ a: 'get', ids: [showId] }).catch(() => null) : null
  ]).then(([slots, mine]) => {
    if (!f.isConnected) return;
    if (slots) Object.assign(data, slots);
    const sc = mine && mine.soundchecks && mine.soundchecks[showId];
    if (sc && !scIn.value) { scIn.value = sc.local || msToTx(Date.parse(sc.at)); scOrig = scIn.value }
    renderDays(); suggest(); refresh();
  });

  return {
    problem,
    // what to save after the show itself is saved (null = nothing changed)
    pendingSave() {
      const v = scIn.value;
      if (v === scOrig && !(v && startIn.value !== origStart)) return null;
      return { local: v, fromHash: location.hash, t: Date.now() };
    }
  };
}

/* ---------- hook into the form's Save button (runs before admin.js saves) ---------- */
app.addEventListener('submit', e => {
  if (!e.target || e.target.id !== 'ef' || !ctl) return;
  const err = ctl.problem();
  if (err) {
    e.preventDefault(); e.stopImmediatePropagation();
    const out = $('#saveErr'); if (out) out.textContent = err;
    e.target.scLocal && e.target.scLocal.focus();
    return;
  }
  pending = ctl.pendingSave();
}, true);

// admin.js opens the stream's control room (#show/<id>) once the save works; that's when we know the id.
window.addEventListener('hashchange', async () => {
  const from = lastHash; lastHash = location.hash;
  const job = pending; pending = null;
  const m = /^#show\/(.+)$/.exec(location.hash);
  if (!job || !m || from !== job.fromHash || Date.now() - job.t > 120000) return;
  const id = decodeURIComponent(m[1]);
  try { await S({ a: 'set', id, local: job.local }); if (job.local) toast('Soundcheck booked') }
  catch (err) {
    toast(`The show is saved, but not its soundcheck: ${err.message}`, true);
    if (err.status !== 401) location.hash = '#edit/' + encodeURIComponent(id);
  }
});

new MutationObserver(enhanceForm).observe(app, { childList: true, subtree: true });
enhanceForm();
