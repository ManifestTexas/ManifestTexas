// Put a show on for an artist right from their page. Only when you're logged in to the control room (/admin) in this browser: "Next show" gets a
// New show button. The show goes on the artist's channel, exactly like picking them under "Whose channel is it on?" in the control room: they and
// their team see it in their Studio, they go live with their own stream key, and ticket money splits like their own shows. It books the soundcheck
// too, and the show appears on the page right away. The same sheet edits a show from its own page, in host view: editShow() below.
// Fans never see any of this; the server checks the control room login on every save anyway.
import { $, $$, api, esc, modal, busy, store, when, VIP } from './common.js';
import { ic } from './icons.js';

const TK = 'mtl:admin';
const tok = () => store.get(TK);
const A = (a, body = {}) => api('/api/admin', { a, ...body }, { headers: { authorization: 'Bearer ' + tok() } });
const S = body => api('/api/schedule', body, { headers: { authorization: 'Bearer ' + tok() } });

/* ---------- Central time ---------- */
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
const addMin = (local, mins) => { const m = LRE.exec(local || ''); if (!m) return ''; const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) + mins * 60000); return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}T${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}` };
const dowOf = local => { const m = LRE.exec(local || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay() : -1 };
const clock = (ms, tz) => new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(new Date(ms)).replace(':00', '');
const hhmmLabel = hm => { const [h, m] = hm.split(':').map(Number); return `${h % 12 || 12}${m ? ':' + pad2(m) : ''} ${h < 12 ? 'AM' : 'PM'}` };
const dayLabel = ymd => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(ymd + 'T12:00:00Z'));

// d: the artist (public profile, with id); sec: the Next show section; reload(show): redraw the lists, showing this new show
export async function mountBooking({ d, sec, reload }) {
  if (!tok() || !d || !d.id || !sec) return;
  try { await A('shows') }   // still signed in? (a stale login just gets no button)
  catch (e) { if (e.status === 401) store.del(TK); return }
  if (sec.querySelector('.bookbar')) return;
  const bar = document.createElement('div');
  bar.className = 'bookbar';
  bar.innerHTML = `<button type="button" class="btn" id="bkBtn">${ic('plus')}New show</button><small>Only you see this. You’re logged in to the control room.</small>`;
  (sec.querySelector('.sech') || sec.querySelector('h2')).after(bar);
  $('#bkBtn', bar).addEventListener('click', () => openSheet(d, reload));
}

// Edit a show from its show page (host view): the full show comes from the control room, so the fields this sheet doesn't
// show (flyer, VIP, lineup, stream link…) are saved back exactly as they were. onSaved(show) runs once it's saved.
export async function editShow({ slug, onSaved }) {
  let cur = null, sc = null;
  try { cur = ((await A('shows')).shows || []).find(x => x.slug === slug) }
  catch (e) { throw new Error(e.status === 401 ? 'Your control room login ran out. Log in at /admin, then try again.' : e.message) }
  if (!cur) throw new Error('That show isn’t in the control room any more.');
  try { sc = ((await S({ a: 'get', ids: [cur.id] })).soundchecks || {})[cur.id] || null } catch { }
  openSheet({ id: cur.owner || '', name: cur.artist || cur.title, city: '' }, onSaved, cur, sc);
}

async function openSheet(d, reload, cur, curSc) {
  const edit = !!cur;
  let data = { prime: { days: [4, 5, 6, 0], from: '19:00', to: '21:00', step: 30 }, scMins: 15, streams: [], soundchecks: [] };
  let pickDay = '', scBefore = 60, scAuto = true;
  if (edit) {   // keep their soundcheck the same time before the show (or none, if they had none)
    const st0 = txToMs(cur.startsLocal), t0 = curSc ? Date.parse(curSc.at) : NaN;
    scBefore = isFinite(st0) && isFinite(t0) && st0 > t0 ? Math.round((st0 - t0) / 60000) : 0; scAuto = false;
  }
  modal(`<h2>${edit ? 'Edit show' : `New show for ${esc(d.name)}`}</h2>
    <p class="steel">${edit ? `${esc(d.name)}, now ${esc(when(cur.startsAt))}. Tickets already sold, the show’s link and the stream key all stay the same.` : 'It goes on their channel. They go live with their own stream key, and ticket money splits like their own shows.'}</p>
    <form id="bkf">
      <div class="field"><span>Good nights</span><small>Thursday to Sunday, 7 to 9 PM in Texas, is when the most people across the US can watch. Tap a night, then a time.</small>
        <div class="chips" id="bkDays"></div><div class="chips" id="bkTimes"></div></div>
      <label class="field"><span>Starts, in Texas time</span><input type="datetime-local" name="startsLocal" required><small id="bkTz"></small></label>
      <label class="field"><span>Show name (optional)</span><input type="text" name="title" maxlength="90" placeholder="${esc(d.name)} live"></label>
      <div class="grid2"><label class="field"><span>Venue (optional)</span><input type="text" name="venue" maxlength="80"></label>
        <label class="field"><span>City (optional)</span><input type="text" name="city" maxlength="60" placeholder="${esc(!d.city ? 'Austin, TX' : /,/.test(d.city) ? d.city : d.city + ', TX')}"></label></div>
      <label class="field"><span>Ticket price</span><span class="pre"><i>$</i><input type="number" name="gaPrice" min="0" step="0.01" inputmode="decimal" value="10"></span><small>0 is free, with an email. Tips stay on. Paid tickets on an artist’s channel start at $3.</small></label>
      <div class="field"><span>Soundcheck</span>
        <div class="chips" id="bkSc"><button type="button" data-b="60">1 hour before</button><button type="button" data-b="45">45 minutes</button><button type="button" data-b="30">30 minutes</button><button type="button" data-b="0">None</button></div>
        <small id="bkScHint"></small></div>
      <label class="check"><input type="checkbox" name="published" ${!edit || cur.published !== false ? 'checked' : ''}> <span>Show it on the site<small>Off keeps it hidden while you get it ready</small></span></label>
      <p class="err" id="bkErr" role="alert"></p>
      <div class="acts"><button class="btn primary" id="bkSave">${edit ? 'Save' : 'Save show'}</button></div>
      <p class="fine">${edit ? 'The flyer, the lineup and the stream are in the control room.' : 'Add a flyer, a lineup or a link from YouTube or Twitch in the control room after.'}</p>
    </form>`, {
    onOpen: (sheet, close) => {
      sheet.parentElement.classList.add('stu');   // the control room's form styles, on a page that isn't the control room
      const f = $('#bkf', sheet), startIn = f.startsLocal;
      if (edit) {
        startIn.value = cur.startsLocal || ''; pickDay = startIn.value.slice(0, 10);
        f.title.value = cur.title || ''; f.venue.value = cur.venue || ''; f.city.value = cur.city || '';
        f.gaPrice.value = ((cur.ga && cur.ga.price) || 0) / 100;
      }
      const slotTimes = () => { const out = []; const [fh, fm] = data.prime.from.split(':').map(Number), [th, tm] = data.prime.to.split(':').map(Number); for (let t = fh * 60 + fm; t <= th * 60 + tm; t += data.prime.step) out.push(`${pad2(Math.floor(t / 60))}:${pad2(t % 60)}`); return out };
      const streamTaken = local => { const t = txToMs(local); return isFinite(t) && data.streams.some(x => { const o = Date.parse(x); return o >= t - 15 * 60000 && o < t + 15 * 60000 }) };
      const scTaken = local => { const t = txToMs(local); return isFinite(t) && data.soundchecks.some(x => Math.abs(Date.parse(x.at) - t) < data.scMins * 60000) };
      const isPrime = local => { const hm = (local || '').slice(11, 16); return data.prime.days.includes(dowOf(local)) && hm >= data.prime.from && hm <= data.prime.to };
      const scLocal = () => scBefore ? addMin(startIn.value, -scBefore) : '';
      const scOK = b => { const v = addMin(startIn.value, -b), t = txToMs(v); return isFinite(t) && t > Date.now() + 60000 && !scTaken(v) };

      function days() {
        const today = msToTx(Date.now()).slice(0, 10), out = [];
        for (let i = 0; out.length < 8 && i < 21; i++) { const dd = addMin(today + 'T12:00', i * 1440).slice(0, 10); if (data.prime.days.includes(dowOf(dd + 'T12:00'))) out.push(dd) }
        if (!pickDay || !out.includes(pickDay)) pickDay = (startIn.value && out.includes(startIn.value.slice(0, 10))) ? startIn.value.slice(0, 10) : out[0];
        $('#bkDays', sheet).innerHTML = out.map(dd => `<button type="button" data-day="${dd}" class="${dd === pickDay ? 'on' : ''}">${esc(dayLabel(dd))}</button>`).join('');
        times();
      }
      function times() {
        const btns = slotTimes().map(hm => {
          const local = `${pickDay}T${hm}`;
          if (!(txToMs(local) > Date.now() + 10 * 60000)) return '';
          const taken = streamTaken(local);
          return `<button type="button" data-slot="${local}" class="${startIn.value === local ? 'on' : ''}" ${taken ? 'disabled' : ''}>${hhmmLabel(hm)}${taken ? ', taken' : ''}</button>`;
        }).join('');
        $('#bkTimes', sheet).innerHTML = btns || '<small class="muted">Nothing left that night. Pick another.</small>';
      }
      function hints() {
        const v = startIn.value, ms = txToMs(v), tz = $('#bkTz', sheet);
        if (!isFinite(ms)) tz.textContent = '';
        else {
          const bits = [`${clock(ms, 'America/New_York')} ET`, `${clock(ms, 'America/Denver')} MT`, `${clock(ms, 'America/Los_Angeles')} PT`];
          
          tz.textContent = `That’s ${bits.join(', ')}.${isPrime(v) ? ' A good time.' : ''}${streamTaken(v) ? ' Another show starts around then.' : ''}`;
        }
        // the soundcheck: 1 hour before unless that slot's taken (then 45 or 30 minutes), until you pick one yourself
        if (scAuto && isFinite(ms)) scBefore = [60, 45, 30].find(scOK) || 0;
        $$('#bkSc button', sheet).forEach(b => b.classList.toggle('on', +b.dataset.b === scBefore));
        const h = $('#bkScHint', sheet), sc = scLocal(), t = txToMs(sc);
        h.style.color = '';
        if (!scBefore) h.textContent = isFinite(ms) && scAuto ? 'Nothing is open in the hour before. You can book one later in the control room.' : 'You can book one later in the control room.';
        else if (!isFinite(ms)) h.textContent = 'Pick a start time first.';
        else if (!scOK(scBefore)) { h.style.color = 'var(--bad)'; h.textContent = t <= Date.now() ? 'That time has already passed.' : 'Another artist has a soundcheck then. Pick another time.' }
        else h.textContent = `${clock(t, TXZ)} to ${clock(t + data.scMins * 60000, TXZ)} in Texas. A 15-minute test before they go live.`;
      }

      sheet.addEventListener('click', e => {
        const day = e.target.closest('[data-day]'), slot = e.target.closest('[data-slot]'), sc = e.target.closest('#bkSc [data-b]');
        if (day) { pickDay = day.dataset.day; days() }
        if (slot && !slot.disabled) { startIn.value = slot.dataset.slot; times(); hints() }
        if (sc) { scBefore = +sc.dataset.b; scAuto = false; hints() }
      });
      startIn.addEventListener('input', () => { if (startIn.value) pickDay = startIn.value.slice(0, 10); days(); hints() });
      days(); hints();
      api('/api/schedule' + (edit ? '?exclude=' + encodeURIComponent(cur.id) : '')).then(r => { if (r && r.prime) { data = r; days(); hints() } }).catch(() => { });

      f.addEventListener('submit', async e => {
        e.preventDefault();
        const b = $('#bkSave', sheet), err = $('#bkErr', sheet); err.textContent = '';
        const st = txToMs(startIn.value);
        if (!(st > Date.now()) && !(edit && startIn.value === cur.startsLocal)) { err.textContent = 'Pick a date and time that hasn’t passed yet.'; return }
        const scKeep = edit && curSc && scBefore && scLocal() === (curSc.local || '').slice(0, 16);
        if (scBefore && !scKeep && !scOK(scBefore)) { err.textContent = 'That soundcheck time doesn’t work. Pick another one, or None.'; return }
        busy(b, true);
        const show = edit ? {   // everything else goes back exactly as it was (no owner and no flyer fields: those stay put)
          id: cur.id, artist: cur.artist, title: f.title.value, startsLocal: startIn.value, venue: f.venue.value, city: f.city.value,
          about: cur.about || '', lineup: (cur.lineup || []).join('\n'), gaPrice: f.gaPrice.value, nyp: !!(cur.ga && cur.ga.nyp),
          vipOn: VIP && !!(cur.vip && cur.vip.enabled), vipPrice: ((cur.vip && cur.vip.price) || 4000) / 100, vipCap: (cur.vip && cur.vip.cap) || 0, vipPerks: (cur.vip && cur.vip.perks) || '',
          sourceType: (cur.source && cur.source.type) || 'none', sourceUrl: (cur.source && cur.source.url) || '',
          tips: cur.tips !== false, waves: cur.waves !== false, replay: !!cur.replay, published: f.published.checked
        } : {
          artist: d.name, owner: d.id, title: f.title.value, startsLocal: startIn.value, venue: f.venue.value, city: f.city.value,
          about: '', lineup: '', gaPrice: f.gaPrice.value, nyp: false, vipOn: false, vipPrice: 40, vipCap: 0, vipPerks: '',
          sourceType: 'mux', sourceUrl: '', tips: true, waves: true, replay: true, published: f.published.checked
        };
        if (!edit) show.slug = `${d.name} ${startIn.value.slice(5, 10)}`;   // the address carries the night in Texas (the server's own would say the next day for an evening show)
        let r;
        try { r = await A('save', { show }) }
        catch (x) { err.textContent = x.status === 401 ? 'Your control room login ran out. Log in at /admin, then try again.' : x.message; busy(b, false); return }
        const s = r.show, notes = [];
        if (r.note) notes.push(r.note);
        let scLine = 'No soundcheck booked.';
        if (scKeep) scLine = `Soundcheck ${clock(Date.parse(curSc.at), TXZ)} in Texas, as before.`;
        else if (scBefore) {
          try { const q = await S({ a: 'set', id: s.id, local: scLocal() }); if (q.soundcheck) scLine = `Soundcheck ${edit && curSc ? 'moved to' : ''} ${clock(Date.parse(q.soundcheck.at), TXZ)} in Texas.`.replace('  ', ' ') }
          catch (x) { scLine = `The soundcheck didn’t book: ${x.message}`; notes.push(scLine) }
        } else if (edit && curSc) {
          try { await S({ a: 'set', id: s.id, local: '' }); scLine = 'The soundcheck is off.' } catch (x) { notes.push(`The soundcheck is still booked: ${x.message}`) }
        }
        if (reload) reload(s);   // the page behind updates right away; the sheet just says so
        sheet.innerHTML = `<button type="button" class="x" aria-label="Close" data-close>×</button><h2>${edit ? 'Saved' : 'The show is up'}</h2>
          <p class="steel">${esc(s.title || s.artist)}, ${esc(when(s.startsAt))}. ${esc(scLine)}${edit ? '' : s.published === false ? ' It’s hidden until you show it on the site.' : ` It’s on this page and in ${esc(d.name)}’s Studio.`}</p>${notes.filter(n => n !== scLine).map(n => `<p class="steel">${esc(n)}</p>`).join('')}
          <div class="acts">${edit ? '' : `<a class="btn primary" href="/admin#show/${encodeURIComponent(s.id)}">Open it in the control room</a><a class="btn" href="/watch/${encodeURIComponent(s.slug)}">See its page</a>`}<button type="button" class="btn${edit ? ' primary' : ' quiet'}" data-close>Done</button></div>`;
      });
    }
  });
}
