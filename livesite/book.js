// The booking form at /book: the list of packages, a live price estimate, and sending the request to /api/booking.
// Prices match lib/bookings.js on the server, which has the final say. Change both together.
import { $, $$, api, esc, toast, slip } from '/assets/common.js';

const P = {
  now: { name: 'Stream Now', price: 400, fee: 20, gear: 'venue' },
  club: { name: 'Club Cam', price: 750, fee: 20, gear: 'ours' },
  main: { name: 'Main Room', price: 1750, fee: 20, gear: 'ours' },
  big: { name: 'Big Room', price: 3500, fee: 20, gear: 'ours', from: true },
  share: { name: 'Revenue share', price: 0, share: 40, min: 1000, gear: 'ours' },
  self: { name: 'You stream it', price: 0, fee: 20, gear: 'venue' }
};
const ADD = {
  recap: { name: 'Highlight clip for socials', price: 300 },
  sponsor: { name: 'Sponsor graphics', price: 150 },
  cam: { name: 'Extra camera with an operator', price: 350, perNight: true, rigOnly: true }
};
const money = n => '$' + Math.round(n).toLocaleString('en-US');
const f = $('#bf');

function estimate(pkg, nights, addons) {
  const p = P[pkg] || P.now, n = Math.min(5, Math.max(1, nights | 0 || 1)), lines = [];
  let total = 0;
  if (p.price) {
    lines.push({ label: p.name + (n > 1 ? ', night 1' : ''), amt: p.price }); total += p.price;
    if (n > 1) { const more = Math.round(p.price * 0.8) * (n - 1); lines.push({ label: (n - 1) + (n === 2 ? ' more night' : ' more nights') + ' at 20% off', amt: more }); total += more }
  }
  for (const k of addons) {
    const a = ADD[k]; if (!a || (a.rigOnly && (p.gear !== 'ours' || pkg === 'share'))) continue;
    const amt = a.price * (a.perNight ? n : 1);
    lines.push({ label: a.name + (a.perNight && n > 1 ? ' x ' + n : ''), amt }); total += amt;
  }
  const plus = p.share ? `${p.share}% of online ticket sales, ${money(p.min)} minimum (${money(p.min * 2)} for a Big Room)` : `${p.fee}% of online ticket sales`;
  return { total, from: !!p.from, lines, plus };
}

const pkgNow = () => (f.querySelector('input[name=pkg]:checked') || {}).value || 'now';
const addonsNow = () => $$('input[name=addons]:checked', f).map(x => x.value);

function linesHtml(e, pkg) {
  const p = P[pkg];
  const rows = e.lines.length ? e.lines : [{ label: p.name, amt: 0 }];
  return rows.map(l => `<div class='bk-ln'><span>${esc(l.label)}</span><span>${l.amt ? money(l.amt) + (e.from && l === rows[0] ? '+' : '') : 'Nothing up front'}</span></div>`).join('');
}

function render() {
  const pkg = pkgNow(), p = P[pkg], rig = p.gear === 'ours' && pkg !== 'share';
  $$('.bk-pkc', f).forEach(c => c.classList.toggle('on', c.dataset.pkg === pkg));
  const camBox = $('[data-rig]', f), cam = $('input', camBox);
  cam.disabled = !rig; if (!rig) cam.checked = false;
  camBox.classList.toggle('bk-off', !rig);
  const e = estimate(pkg, +f.nights.value, addonsNow());
  $('#estLines').innerHTML = linesHtml(e, pkg);
  $('#estTotal').textContent = money(e.total) + (e.from ? '+' : '');
  $('#estPlus').textContent = (e.total ? 'plus ' : '') + e.plus;
  $('#estTravel').hidden = !f.far.checked; $('#estDep').hidden = !p.price;
}

/* ---------- start: today's date in Texas as the earliest pick, ?pkg= and ?date= from links ---------- */
const txToday = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).map(x => [x.type, x.value])); return `${p.year}-${p.month}-${p.day}` };
f.date.min = txToday();
const q = new URLSearchParams(location.search);
const qp = (q.get('pkg') || location.hash.replace('#', '')).toLowerCase();
if (P[qp]) { const r = f.querySelector(`input[name=pkg][value=${qp}]`); if (r) r.checked = true }
if (/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(q.get('date') || '') && q.get('date') >= f.date.min) f.date.value = q.get('date');
f.addEventListener('change', render);
f.addEventListener('input', e => { if (e.target.name === 'nights') render() });
render();

/* ---------- send ---------- */
const err = $('#err'), send = $('#send');
// what's missing is said under its own box, and goes away as they type
const note = (el, msg) => { const m = document.createElement('small'); m.className = 'bk-no'; m.style.cssText = 'display:block;color:var(--bad);font-size:14px;line-height:1.45'; m.textContent = msg; el.after(m); el.style.borderColor = 'var(--bad)'; el.setAttribute('aria-invalid', 'true') };
const fine = el => { const m = el.nextElementSibling; if (m && m.className === 'bk-no') m.remove(); el.style.borderColor = ''; el.removeAttribute('aria-invalid') };
f.addEventListener('input', e => { err.textContent = ''; fine(e.target) });
f.addEventListener('submit', async ev => {
  ev.preventDefault();
  err.textContent = '';
  for (const el of [f.date, f.venue, f.name, f.email]) el.value = el.value.trim();
  const say = { date: ['Pick the date of the show.', 'Pick a date that’s still to come.'], venue: ['Add the venue.'], name: ['Add your name.'], email: ['Add an email we can reply to.', 'That doesn’t look like an email address. Check it.'] }, bad = $$('input, select, textarea', f).filter(x => !x.checkValidity());
  for (const el of [f.date, f.venue, f.name, f.email]) fine(el);
  if (bad.length) { for (const x of bad) { const s = say[x.name] || ['Check this one.'], fold = x.closest('details'); if (fold) fold.open = true; note(x, x.value && s[1] || s[0]) } bad[0].focus({ preventScroll: true }); return bad[0].closest('.field').scrollIntoView({ block: 'center', behavior: 'smooth' }) }
  if (slip(f.email)) return;
  const d = Object.fromEntries(new FormData(f));
  const body = { a: 'request', ...d, addons: addonsNow(), has: $$('input[name=has]:checked', f).map(x => x.value), far: f.far.checked };
  const label = send.textContent;
  send.disabled = true; send.textContent = 'Sending…';
  try {
    const r = await api('/api/booking', body);
    const pkg = pkgNow(), e = { ...estimate(pkg, +f.nights.value, body.addons) }; if (r.est) for (const k of ['total', 'from', 'lines']) e[k] = r.est[k];   // the server's numbers, this page's words
    const when = new Date(f.date.value + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' });
    $('#doneMsg').textContent = `Thanks, ${d.name.split(' ')[0]}. Anthony has your request for ${f.venue.value} on ${when} and will get back to you at ${f.email.value} with your quote.`;
    $('#doneEst').innerHTML = `<div class='bk-pn'>Your estimate</div>${linesHtml(e, pkg)}<div class='bk-tot'><span>Up front</span><b>${money(e.total)}${e.from ? '+' : ''}</b></div><p class='bk-plus'>${esc((e.total ? 'plus ' : '') + e.plus)}</p>${f.far.checked ? `<p class='fine'>Plus travel, quoted.</p>` : ''}`;
    document.body.classList.add('bk-sent'); f.hidden = true; $('#done').hidden = false; scrollTo(0, 0);
  } catch (x) {
    err.textContent = x.message || 'That did not send. Try again, or email anthonyjones@manifesttexas.com.';
    toast(err.textContent, true);
  } finally { send.disabled = false; send.textContent = label }
});
