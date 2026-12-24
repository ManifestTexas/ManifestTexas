// Book a show for an artist right from their page. Only when you're signed in to the control room (/admin) in this browser:
// "Upcoming streams" gets a Schedule a show button. The show goes on the artist's account, exactly like picking them under
// "Artist account" in the control room: they and their team see it in their studio, they go live with their own stream key,
// and ticket money splits like their own streams. It books the soundcheck too, and the show appears on the page right away.
// The same sheet edits a show (the date, time, title, price…) from its show page in host view: editShow() below.
// Fans never see any of this; the server checks the control-room login on every save anyway.
import { $, $$, api, esc, modal, busy, store, when } from './common.js';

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
const clock = (ms, tz) => new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(new Date(ms));
const hhmmLabel = hm => { const [h, m] = hm.split(':').map(Number); return `${h % 12 || 12}:${pad2(m)} ${h < 12 ? 'AM' : 'PM'}` };
const dayLabel = ymd => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short', month: 'numeric', day: 'numeric' }).format(new Date(ymd + 'T12:00:00Z'));

const css = document.createElement('style');
css.textContent = `
.bookbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin: -4px 0 14px; }
.bookbar small { color: var(--muted); font-size: 12px; }
#bkf .chips { margin: 4px 0 0; }
#bkf .chips + .chips { margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--line); }
#bkf .chips button { min-height: 38px; padding: 7px 12px; }
#bkf .chips button[disabled] { opacity: .4; text-decoration: line-through; }
.bkdone p { margin: 0 0 10px; }
.bkdone .row { display: flex; flex-wrap: wrap; gap: 8px; margin: 14px 0 10px; }
`;
document.head.appendChild(css);

// d: the artist (public profile, with id); sec: the Upcoming streams section; reload(show): redraw the lists, showing this new show
export async function mountBooking({ d, sec, reload }) {
  if (!tok() || !d || !d.id || !sec) return;
  try { await A('shows') }   // still signed in? (a stale login just gets no button)
  catch (e) { if (e.status === 401) store.del(TK); return }
  if (sec.querySelector('.bookbar')) return;
  const bar = document.createElement('div');
  bar.className = 'bookbar';
  bar.innerHTML = `<button type="button" class="btn primary sm" id="bkBtn">＋ Schedule a show</button><small>Only you see this · you're signed in to the control room</small>`;
  sec.querySelector('h2').after(bar);
  $('#bkBtn', bar).addEventListener('click', () => openSheet(d, reload));
}

// Edit a show from its show page (host view): the full show comes from the control room, so the fields this sheet doesn't
// show (flyer, VIP, lineup, stream link…) are saved back exactly as they were. onSaved(show) runs once it's saved.
export async function editShow({ slug, onSaved }) {
  let cur = null, sc = null;
  try { cur = ((await A('shows')).shows || []).find(x => x.slug === slug) }
  catch (e) { throw new Error(e.status === 401 ? 'Your control room login expired. Log in at /admin, then try again.' : e.message) }
  if (!cur) throw new Error("That show wasn't found in the control room.");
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
  modal(`<h3>${edit ? 'Edit show' : 'Schedule a show'}</h3>
    ${edit ? `<p class="steel" style="margin:0 0 14px"><b>${esc(d.name)}</b> · now ${esc(when(cur.startsAt))}. Change anything below. Tickets already sold, the show link and their stream key all stay the same.</p>`
    : `<p class="steel" style="margin:0 0 14px">For <b>${esc(d.name)}</b>. It goes on their account: they see it in their studio, go live with their own stream key, and ticket money splits like their own streams.</p>`}
    <form id="bkf">
      <div class="field"><span>Prime-time picks</span><small>Thursday to Sunday, 7 to 9 PM Central time, reaches the most fans. Tap a night, then a time.</small>
        <div class="chips" id="bkDays"></div><div class="chips" id="bkTimes"></div></div>
      <label class="field"><span>Date &amp; start time (Central time)</span><input type="datetime-local" name="startsLocal" required><small id="bkTz"></small></label>
      <label class="field"><span>Show title (optional)</span><input type="text" name="title" maxlength="90" placeholder="${esc(d.name)} live"></label>
      <div class="grid2"><label class="field"><span>Venue (optional)</span><input type="text" name="venue" maxlength="80"></label>
        <label class="field"><span>City (optional)</span><input type="text" name="city" maxlength="60" placeholder="${esc(d.city ? d.city + ', TX' : 'Austin, TX')}"></label></div>
      <label class="field"><span>Ticket price (USD)</span><input type="number" name="gaPrice" min="0" step="0.01" inputmode="decimal" value="10"><small>0 = free with email (tips stay on). Paid artist streams start at $3.</small></label>
      <div class="field"><span>Soundcheck</span>
        <div class="chips" id="bkSc"><button type="button" data-b="60">1 hr before</button><button type="button" data-b="45">45 min before</button><button type="button" data-b="30">30 min before</button><button type="button" data-b="0">No soundcheck</button></div>
        <small id="bkScHint"></small></div>
      <label class="check"><input type="checkbox" name="published" ${!edit || cur.published !== false ? 'checked' : ''}> <span>${edit ? 'Show it on the site (fans can buy tickets)' : 'Show it on the site right away (fans can buy tickets)'}</span></label>
      <button class="btn primary block" id="bkSave">${edit ? 'Save changes' : 'Schedule show'}</button>
      <p class="err" id="bkErr"></p>
      <p class="fine">${edit ? 'Flyer, VIP tickets, lineup or the stream link: edit those in the control room.' : 'Flyer, VIP tickets or a YouTube / Twitch link instead of their stream key: open the show in the control room after.'}</p>
    </form>`, {
    onOpen: (sheet, close) => {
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
          return `<button type="button" data-slot="${local}" class="${startIn.value === local ? 'on' : ''}" ${taken ? 'disabled' : ''}>${hhmmLabel(hm)}${taken ? ' · taken' : ''}</button>`;
        }).join('');
        $('#bkTimes', sheet).innerHTML = btns || '<small class="muted">No prime-time slots left that night. Pick another night.</small>';
      }
      function hints() {
        const v = startIn.value, ms = txToMs(v), tz = $('#bkTz', sheet);
        if (!isFinite(ms)) tz.textContent = '';
        else {
          const bits = [`${clock(ms, 'America/New_York')} ET`, `${clock(ms, 'America/Denver')} MT`, `${clock(ms, 'America/Los_Angeles')} PT`];
          bits.push(isPrime(v) ? 'Prime time' : 'Outside prime time (Thu–Sun, 7–9 PM is best)');
          if (streamTaken(v)) bits.push('Another stream starts around then');
          tz.textContent = bits.join(' · ');
        }
        // the soundcheck: 1 hour before unless that slot's taken (then 45 or 30 minutes), until you pick one yourself
        if (scAuto && isFinite(ms)) scBefore = [60, 45, 30].find(scOK) || 0;
        $$('#bkSc button', sheet).forEach(b => b.classList.toggle('on', +b.dataset.b === scBefore));
        const h = $('#bkScHint', sheet), sc = scLocal(), t = txToMs(sc);
        h.style.color = '';
        if (!scBefore) h.textContent = isFinite(ms) && scAuto ? 'No open soundcheck slot in the hour before. You can book one later in the control room.' : 'No soundcheck. You can book one later in the control room.';
        else if (!isFinite(ms)) h.textContent = 'Pick a start time first.';
        else if (!scOK(scBefore)) { h.style.color = 'var(--bad)'; h.textContent = t <= Date.now() ? 'That soundcheck time already passed.' : 'Another artist has a soundcheck then. Pick another.' }
        else h.textContent = `${clock(t, TXZ)} to ${clock(t + data.scMins * 60000, TXZ)} Central time, a 15-minute test before they go live.`;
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
        if (scBefore && !scKeep && !scOK(scBefore)) { err.textContent = 'That soundcheck time doesn’t work. Pick another one or No soundcheck.'; return }
        busy(b, true);
        const show = edit ? {   // everything else goes back exactly as it was (no owner and no flyer fields: those stay put)
          id: cur.id, artist: cur.artist, title: f.title.value, startsLocal: startIn.value, venue: f.venue.value, city: f.city.value,
          about: cur.about || '', lineup: (cur.lineup || []).join('\n'), gaPrice: f.gaPrice.value, nyp: !!(cur.ga && cur.ga.nyp),
          vipOn: !!(cur.vip && cur.vip.enabled), vipPrice: ((cur.vip && cur.vip.price) || 4000) / 100, vipCap: (cur.vip && cur.vip.cap) || 0, vipPerks: (cur.vip && cur.vip.perks) || '',
          sourceType: (cur.source && cur.source.type) || 'none', sourceUrl: (cur.source && cur.source.url) || '',
          tips: cur.tips !== false, waves: cur.waves !== false, replay: !!cur.replay, published: f.published.checked
        } : {
          artist: d.name, owner: d.id, title: f.title.value, startsLocal: startIn.value, venue: f.venue.value, city: f.city.value,
          about: '', lineup: '', gaPrice: f.gaPrice.value, nyp: false, vipOn: false, vipPrice: 40, vipCap: 0, vipPerks: '',
          sourceType: 'mux', sourceUrl: '', tips: true, waves: true, replay: true, published: f.published.checked
        };
        let r;
        try { r = await A('save', { show }) }
        catch (x) { err.textContent = x.status === 401 ? 'Your control room login expired. Log in at /admin, then try again.' : x.message; busy(b, false); return }
        const s = r.show, notes = [];
        if (r.note) notes.push(r.note);
        let scLine = 'No soundcheck booked.';
        if (scKeep) scLine = `Soundcheck ${clock(Date.parse(curSc.at), TXZ)} Central time (unchanged).`;
        else if (scBefore) {
          try { const q = await S({ a: 'set', id: s.id, local: scLocal() }); if (q.soundcheck) scLine = `Soundcheck ${edit && curSc ? 'moved to' : ''} ${clock(Date.parse(q.soundcheck.at), TXZ)} Central time.`.replace('  ', ' ') }
          catch (x) { scLine = `The soundcheck didn’t book: ${x.message}`; notes.push(scLine) }
        } else if (edit && curSc) {
          try { await S({ a: 'set', id: s.id, local: '' }); scLine = 'Soundcheck cancelled.' } catch (x) { notes.push(`The old soundcheck is still booked: ${x.message}`) }
        }
        if (edit) {   // the show page updates right away; the sheet just confirms
          reload && reload(s);
          sheet.innerHTML = `<button class="x" aria-label="Close" data-close>×</button><div class="bkdone"><h3>Saved</h3>
            <p><b>${esc(s.title || s.artist)}</b> · ${esc(when(s.startsAt))}</p><p class="steel">${esc(scLine)}</p>${notes.map(n => `<p class="steel">${esc(n)}</p>`).join('')}
            <button type="button" class="btn primary block" id="bkOk">Done</button></div>`;
          $('#bkOk', sheet).addEventListener('click', close);
          return;
        }
        reload && reload(s);
        sheet.innerHTML = `<button class="x" aria-label="Close" data-close>×</button><div class="bkdone">
          <h3>Scheduled</h3>
          <p><b>${esc(s.title || s.artist)}</b> · ${esc(when(s.startsAt))}</p>
          <p class="steel">${esc(scLine)} ${s.published === false ? 'Hidden from the site until you turn it on in the control room.' : 'It’s on this page and the show list now.'} ${esc(d.name)} sees it in their studio with their stream key.</p>
          ${notes.filter(n => n !== scLine).map(n => `<p class="steel">${esc(n)}</p>`).join('')}
          <div class="row"><a class="btn primary" href="/admin#show/${encodeURIComponent(s.id)}">Open in control room</a><a class="btn" href="/watch/${encodeURIComponent(s.slug)}">Show page</a></div>
          <button type="button" class="btn ghost block" data-close>Done</button></div>`;
      });
    }
  });
}
