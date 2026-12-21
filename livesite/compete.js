// DJ competitions. /compete lists every competition with sign-ups open; /compete/SLUG is one competition's sign-up: a DJ claims a
// spot, live (they get their booth link) or with a mix (they get their own upload link), and is added to the show's entries right
// away. Full spots put them on the waitlist. The server side is api/compete.js; the host sets the spots in the control room.
import { $, api, esc, toast, copy, when } from './common.js';
import { ic } from './icons.js';

const slug = decodeURIComponent(location.pathname.split('/').filter(Boolean)[1] || new URLSearchParams(location.search).get('show') || '');
const root = $('#cp');
const GETS = [['scale', 'Industry judges', 'Every set is scored from 1 to 10, and the crowd votes too.'], ['record', 'Your recording', 'Stream live from Moblin or Larix and you keep the recording.'],
  ['vr', 'The VR venues', 'Your set plays on the big screen inside the virtual venues.'], ['trophy', 'A real stage', 'The winner plays a live show at a Manifest Texas partner venue.']];
const day = ymd => new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });
// the numbers under the title: spots left to play live, spots left for a mix, and the last day to sign up
const left = (k, n, c) => c ? `<div class='cpspot${n ? '' : ' full'}'>${ic(k)}<b>${n || 'Full'}</b>${n ? `${k} spot${n === 1 ? '' : 's'} left of ${c}` : `${k} spots, waitlist open`}</div>` : '';
const nums = c => `<div class='cpspots'>${left('live', c.live.left, c.live.cap)}${left('mix', c.mix.left, c.mix.cap)}${c.deadline ? `<div class='cpspot'>${ic('calendar')}<b>${esc(day(c.deadline))}</b>last day to ${c.approve ? 'apply' : 'sign up'}</div>` : ''}</div>`;
const getsHtml = () => `<section class='cpsec'><h2>What DJs get</h2><div class='cpgets'>${GETS.map(([i, t, d]) => `<div>${ic(i)}<b>${esc(t)}</b>${esc(d)}</div>`).join('')}</div></section>`;
const KEY = `<div class='key' aria-hidden='true'></div>`;
const fail = msg => { root.innerHTML = `<div class='cperr'><h1>Compete</h1><p>${esc(msg)}</p><p><a class='btn' href='/compete'>All competitions</a></p></div>` };

/* ---------- /compete: every competition with sign-ups open ---------- */
async function hub() {
  let r; try { r = await api('/api/compete?a=list') } catch (e) { return fail(e.message) }
  const cs = r.comps || [];
  root.innerHTML = `${KEY}<div class='cphero'><div class='kick'>Manifest Texas Live</div><h1 class='foil'>DJ competitions</h1>
      <p class='sub'>Get a spot, then play live from your own booth or send a mix. The crowd votes from the show and the VR venue, and industry judges score every set.</p></div>
    ${cs.length ? `<div class='cplist'>${cs.map(c => `<article class='cpitem'>${c.poster ? `<img src='${esc(c.poster)}' alt='${esc(c.title)} flyer' loading='lazy'>` : `<div class='ph' aria-hidden='true'>${ic('headphones')}</div>`}
      <div><span class='kick'>${c.approve ? 'Applications open' : 'Sign-ups open'}</span><h3>${esc(c.title)}</h3><p class='when'>${esc([c.show !== c.title ? c.show : '', c.startsAt ? when(c.startsAt) : '', c.city].filter(Boolean).join(' · '))}</p></div>
      ${nums(c)}
      <div class='row'><a class='btn primary' href='/compete/${encodeURIComponent(c.slug)}'>${c.approve ? 'Apply for a spot' : c.live.left + c.mix.left ? 'Claim a spot' : 'Join the waitlist'}</a><a class='btn' href='${esc(c.watch)}'>The show</a></div></article>`).join('')}</div>`
      : `<div class='cpcard' style='text-align:center'><h2>Nothing open right now</h2><p>Get on the DJ list and you'll hear about the next competition first.</p><a class='btn primary' href='https://manifesttexas.com/mix'>Join the DJ list</a></div>`}
    ${getsHtml()}`;
}

/* ---------- /compete/SLUG: claim a spot ---------- */
let comp = null, sending = false;
async function page() {
  let r; try { r = await api('/api/compete?a=info&slug=' + encodeURIComponent(slug)) } catch (e) { return fail(e.message) }
  comp = r.comp; paint();
}
function opt(k, title, text) {
  const s = comp[k], full = s.cap && !s.left, off = !s.cap;
  if (off) return '';
  return `<label class='cpopt'><input type='radio' name='how' value='${k}'>${ic(k)}<span class='tx'><b>${title}</b><small>${text}</small></span>
    <span class='left${full ? ' full' : ''}'>${full ? 'Full,<br>waitlist' : `${s.left} left`}</span></label>`;
}
function paint() {
  const c = comp, where = [c.show !== c.title ? c.show : '', c.startsAt ? when(c.startsAt) : '', [c.venue, c.city].filter(Boolean).join(', ')].filter(Boolean).map(esc).join(' · ');
  document.title = `${c.title} · Sign up · Manifest Texas Live`;
  const form = !c.open ? `<div class='cpcard' style='text-align:center'><h2>Sign-ups are closed</h2><p>${esc(c.why)}</p><div class='cpbtns'><a class='btn primary' href='${esc(c.watch)}'>Watch the show</a><a class='btn' href='/compete'>Other competitions</a></div></div>` : `
    <form class='cpcard' id='cpf' novalidate>
      <h2>${c.approve ? 'Apply for a spot' : 'Claim your spot'}</h2>
      <p>${c.approve ? 'Manifest Texas picks every DJ. It takes about a minute.' : 'It takes about a minute.'}</p>
      <label class='field'><span>DJ name</span><input name='n' type='text' maxlength='30' autocomplete='nickname' required></label>
      <label class='field'><span>Email</span><input name='e' type='email' maxlength='254' autocomplete='email' inputmode='email' required><small>Your link goes here.</small></label>
      <label class='field'><span>Instagram (optional)</span><input name='ig' type='text' maxlength='40' placeholder='@yourdjname' autocomplete='off' autocapitalize='off'></label>
      <label class='field'><span>City (optional)</span><input name='city' type='text' maxlength='40' placeholder='Austin, TX' autocomplete='address-level2'></label>
      <div class='field'><span>How you'll compete</span><div class='cphow' role='radiogroup'>
        ${opt('live', 'Stream it live', 'From your phone, in your own booth. You keep the recording.')}
        ${opt('mix', 'Send a mix', 'Upload it any time before the night. It plays for the crowd and the judges.')}</div></div>
      <label class='cphp' aria-hidden='true'>Website<input name='hp' type='text' tabindex='-1' autocomplete='off'></label>
      <label class='check'><input type='checkbox' name='agree'><span>It's my music (or I have the rights), it's OK to play it live, and I agree to the rules.</span></label>
      <button class='btn primary block' type='submit' id='cpgo'>Claim my spot</button>
    </form>`;
  root.innerHTML = `${KEY}<div class='cphero'><div class='kick'>DJ competition</div><h1 class='foil'>${esc(c.title)}</h1><p class='sub'>${where}</p>
      ${nums(c)}
      ${c.open ? `<button type='button' class='btn primary block' id='cpjump'>${c.approve ? 'Apply for a spot' : c.live.left + c.mix.left ? 'Claim a spot' : 'Join the waitlist'}</button>` : ''}
      ${c.poster ? `<img class='cpflyer' src='${esc(c.poster)}' alt='${esc(c.title)} flyer'>` : ''}</div>
    ${c.note ? `<section class='cpsec'><h2>The rules</h2><p class='cpnote'>${esc(c.note)}</p></section>` : ''}
    <div id='cpmain'>${form}</div>
    <section class='cpsec'><h2>How it works</h2><ol class='cpsteps'>
      <li><span>${c.approve ? `<b>Apply.</b> Manifest Texas picks the lineup. If you're in, your link comes by email: it's your key, no login.` : `<b>Claim a spot.</b> Your link comes by email: it's your key, no login.`}</span></li>
      <li><span><b>Get ready.</b> Playing live? Open your booth on the phone you'll stream from and set it up. Sending a mix? Upload it any time before the night.</span></li>
      <li><span><b>Play.</b> On the night you wait in the green room until you're on. The crowd votes and the judges score your set.</span></li></ol>
      <a class='btn block' href='/guide'>${ic('phone')}Never streamed before? See the guide</a></section>
    ${getsHtml()}
    <p class='cpfoot'><a href='/compete'>All competitions</a><a href='${esc(c.watch)}'>The show</a></p>`;
  const jump = $('#cpjump'); if (jump) jump.addEventListener('click', () => { const m = $('#cpf') || $('#cpmain'); m.scrollIntoView({ block: 'start', behavior: 'smooth' }) });
  const f = $('#cpf'); if (!f) return;
  const first = f.querySelector('input[name=how]:not([disabled])'); if (first && f.querySelectorAll('input[name=how]').length === 1) first.checked = true;
  f.addEventListener('change', e => { if (e.target.name === 'how') goLabel() });
  f.addEventListener('submit', send); goLabel();
}
// the button says what will happen: a spot, or the waitlist when that kind is full
function goLabel() {
  const f = $('#cpf'), k = f && (f.querySelector('input[name=how]:checked') || {}).value, b = $('#cpgo'); if (!b) return;
  b.textContent = comp.approve ? 'Send my application' : k && comp[k].cap && !comp[k].left ? 'Join the waitlist' : 'Claim my spot';
}
async function send(ev) {
  ev.preventDefault(); if (sending) return;
  const f = ev.target, how = (f.querySelector('input[name=how]:checked') || {}).value;
  if (!f.n.value.trim()) { toast('Add your DJ name.', true); return f.n.focus() }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.e.value.trim())) { toast('Add an email we can send your link to.', true); return f.e.focus() }
  if (!how) return toast('Pick how you\u2019ll compete: live or a mix.', true);
  if (!f.agree.checked) return toast('Tick the box to agree to the rules.', true);
  sending = true; const b = $('#cpgo'), was = b.textContent; b.disabled = true; b.textContent = comp.approve ? 'Sending…' : 'Claiming your spot…';
  try {
    const r = await api('/api/compete', { a: 'sign', slug, n: f.n.value.trim(), e: f.e.value.trim(), ig: f.ig.value.trim(), city: f.city.value.trim(), how, agree: true, hp: f.hp.value });
    done(r, f.n.value.trim());
  } catch (e) {
    sending = false; b.disabled = false; b.textContent = was; toast(e.message, true);
    if (e.status === 409) page();   // closed or full meanwhile: show what's true now
  }
}
function done(r, name) {
  const c = comp, main = $('#cpmain'); if (!main) return;
  const mailLine = r.emailed ? 'We emailed you this link too.' : 'Save this link now: it\u2019s your key, and it opens your spot. Don\u2019t share it.';
  let html;
  if (r.applied) html = `<div class='cpcard cpdone'><div class='ic wait'>${ic('check')}</div><h2>${r.again ? 'You\u2019ve already applied' : 'Application sent'}</h2><p>Manifest Texas picks every DJ for ${esc(c.title)}. If you're in, your ${r.how === 'live' ? 'booth' : 'upload'} link comes to your email${r.again ? '' : r.emailed ? ' (we just sent you a confirmation)' : ''}.</p><p class='fine'>Want to be ready? <a href='/guide'>The streaming guide</a> shows you how to go live from your phone or laptop.</p></div>`;
  else if (r.already) html = `<div class='cpcard cpdone'><div class='ic'>${ic('check')}</div><h2>You're already in</h2><p>${r.emailed ? 'We sent your link to your email again.' : 'Your link went to your email when you signed up. Can\u2019t find it? Ask Manifest Texas to resend it.'}</p></div>`;
  else if (r.wait) html = `<div class='cpcard cpdone'><div class='ic wait'>${ic('wait')}</div><h2>You're on the waitlist</h2><p>The ${r.how === 'live' ? 'live' : 'mix'} spots are full right now. If one opens, your link comes by email${r.emailed ? '' : ' or from Manifest Texas'}.</p></div>`;
  else {
    const live = r.how === 'live';
    html = `<div class='cpcard cpdone'><div class='ic'>${ic('check')}</div><h2>You're in, ${esc(r.n || name)}</h2>
      <p>${live ? 'Your booth is ready. Open it on the phone you\u2019ll stream from and set it up now. On the night, go live there and wait in the green room.' : 'Upload your mix any time before the night. You can replace it until it plays.'}</p>
      <div class='cpbtns'><a class='btn primary' href='${esc(r.link)}'>${live ? 'Open my booth' : 'Upload my mix'}</a><button type='button' class='btn' id='cpcopy'>Copy my link</button></div>
      <p class='fine'>${mailLine}</p></div>
      <div class='cpcard'><h2>Bring your fans</h2><p>They watch and vote for you on the night, and they can step inside the show in the VR venue.</p>
      <div class='cpbtns'><button type='button' class='btn primary' id='cpshare'>Share the show</button><a class='btn' href='${esc(r.vr || c.vr)}'>See the VR venue</a></div>${r.ref ? `<p class='fine'>That share link is your own fan link: tickets bought from it count for you.</p>` : ''}</div>`;
  }
  const jump = $('#cpjump'); if (jump) jump.remove();
  main.innerHTML = html; main.scrollIntoView({ block: 'start', behavior: 'smooth' });
  const cp = $('#cpcopy'); if (cp) cp.addEventListener('click', () => copy(r.link, 'Link copied. Keep it to yourself.'));
  const sh = $('#cpshare');
  if (sh) sh.addEventListener('click', async () => {
    const url = r.ref || r.watch || c.watch, text = `I'm competing in ${c.title} on Manifest Texas Live${c.startsAt ? ', ' + when(c.startsAt) : ''}. Watch and vote for me, or step inside the show in the VR venue.`;
    try { if (navigator.share) { await navigator.share({ title: c.title, text, url }); return } } catch (e) { if (e && e.name === 'AbortError') return }
    copy(url, 'Show link copied. Post it in your stories.');
  });
  sending = false;
}

if (slug) page(); else hub();
