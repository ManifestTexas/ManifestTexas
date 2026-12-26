// Getting in. The control room's password; and for artists: logging in, starting a channel, picking a new password, and the wait for Manifest's yes.
// djjoin.js (invites) fills in these forms and opens the right one, so their ids and field names stay as they are.
import { $, $$, api, esc, toast, busy, slip } from './common.js';
import { icon } from './sheets.js';

export const KINDS = ['Rapper', 'Singer', 'DJ / producer', 'Band', 'Comedian', 'Collective', 'Venue', 'Promoter', 'Podcast or talk show', 'Content creator', 'Other'];   // Collective: a crew or label, one channel with everyone's own page on it (roster.js)
export const kindSelect = (v = '') => `<label class="field"><span>What kind of channel</span><select name="kind"><option value="">Pick one</option>${KINDS.map(k => `<option value="${k}" ${v === k ? 'selected' : ''}>${k === 'Collective' ? 'Collective or label' : k}</option>`).join('')}</select></label>`;
const slug = v => String(v || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+/, '').slice(0, 24).replace(/-+$/, '');
export const HELP = 'anthonyjones@manifesttexas.com';   // the address already on the site
const mail = (subject, body) => `mailto:${HELP}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
const send = (f, go) => f.addEventListener('submit', async e => { e.preventDefault(); const b = f.querySelector('button.primary'), err = f.querySelector('.err'); err.textContent = ''; busy(b, true); try { await go(f) } catch (x) { err.textContent = x.message; busy(b, false) } });

import { store } from './common.js';
export function door({ app, DJ, signIn }) {
  if (!DJ) {
    app.innerHTML = `<div class="enter"><h1>Control room</h1><p class="lead">Your shows, the crowd, the money and your email list.</p>
      <form id="lf"><label class="field"><span>Password</span><input type="password" name="pw" autocomplete="current-password" required></label><button class="btn primary block">Log in</button><p class="err" role="alert"></p></form></div>`;
    return send($('#lf'), async f => { const r = await api('/api/admin', { a: 'login', password: f.pw.value, door: store.get('mtl:door') || '' }); if (r.door) store.set('mtl:door', r.door); signIn(r.token, location.hash) });   // door: the site knows this phone next time (lib/guard.js). The page the link was for opens after
  }
  app.innerHTML = `<div class="enter"><h1 data-dt></h1><p class="lead" data-dl></p>
    <div class="seg"><button type="button" data-m="login" class="on">Log in</button><button type="button" data-m="apply">Start a channel</button></div>
    <div id="dm"></div></div>`;
  const show = m => {
    const up = m === 'apply'; $$('.seg button').forEach(b => { const on = b.dataset.m === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on) });
    $('[data-dt]').textContent = up ? 'Start a channel' : 'Studio';
    $('[data-dl]').textContent = up ? 'Go live from your phone, sell tickets, take tips and build a following. It’s free to start. For artists, DJs, crews, venues, promoters and creators.' : 'Run your channel: your shows, your tickets, your money. Managers and agents log in here too.';
    up ? applyForm(signIn) : loginForm(signIn);
  };
  $$('.seg button').forEach(b => b.addEventListener('click', () => show(b.dataset.m)));
  show(new URLSearchParams(location.search).get('apply') ? 'apply' : 'login');
}

function loginForm(signIn) {
  $('#dm').innerHTML = `<form id="lf"><label class="field"><span>Email</span><input type="email" name="email" autocomplete="email" required></label>
    <label class="field"><span>Password</span><input type="password" name="pw" autocomplete="current-password" required></label>
    <button class="btn primary block">Log in</button><p class="err" role="alert"></p>
    <p class="fine">Forgot your password? <a class="linkish" data-forgot href="#">Email Manifest</a> and we’ll send you a link to pick a new one. Manager or agent? Use the login you made from your team invite.</p></form>`;
  const f = $('#lf'), a = $('[data-forgot]');
  const link = () => { a.href = mail('New Studio password', `Please send me a link to pick a new password for my Manifest Studio.\n\nMy login email: ${f.email.value.trim()}`) }; f.email.addEventListener('input', link); link();
  send(f, async () => signIn((await api('/api/studio', { a: 'login', email: f.email.value, password: f.pw.value })).token));
}

function applyForm(signIn) {
  $('#dm').innerHTML = `<form id="af">
    ${kindSelect()}
    <div class="grid2" style="align-items:start"><label class="field"><span>Channel name</span><input type="text" name="name" maxlength="40" required></label>
    <label class="field"><span>Handle</span><input type="text" name="handle" maxlength="24" placeholder="yourname" autocapitalize="none" autocorrect="off" spellcheck="false" required><small data-hn></small></label></div>
    <p class="fine at">Your page: ${esc(location.host)}/artist/<b id="hp">handle</b></p>
    <div class="grid2 st"><label class="field"><span>Email</span><input type="email" name="email" autocomplete="email" required></label>
    <label class="field"><span>Password</span><input type="password" name="password" autocomplete="new-password" minlength="8" required><small>At least 8 characters</small></label></div>
    <div class="grid2"><label class="field"><span>City</span><input type="text" name="city" maxlength="60" placeholder="Austin, TX"></label>
    <label class="field"><span>Instagram</span><input type="text" name="instagram" maxlength="40" placeholder="@you" autocapitalize="none" autocorrect="off" spellcheck="false"></label></div>
    <label class="field"><span>A song, set or video we can check out</span><input type="url" name="mix" placeholder="https://…"><small data-mixs>Optional, but it helps us say yes faster.</small></label>
    <details class="fold"><summary>Music links and a bio<small>Now or later</small></summary><div class="in">
    <label class="field"><span>Genres or topics</span><input type="text" name="genres" maxlength="80" placeholder="Hip-hop, R&amp;B, bass"></label>
    <label class="field"><span>Spotify</span><input type="text" name="spotify" maxlength="300" inputmode="url" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Paste your Spotify link"><small>On your Spotify artist page, tap Share, then Copy link.</small></label>
    <label class="field"><span>SoundCloud</span><input type="text" name="soundcloud" maxlength="300" inputmode="url" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="soundcloud.com/yourname"><small>Your link, or just your SoundCloud name.</small></label>
    <label class="field"><span>About your channel</span><textarea name="bio" maxlength="800" placeholder="What you do, where you play, what fans can expect."></textarea></label></div></details>
    <input type="text" name="hp" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px">
    <p class="fine" style="margin-top:20px">Manifest keeps <b data-fee>20%</b> of your tickets, replays and tips, and your share goes up as your channel grows. The rest goes to your bank through Stripe. Payouts go to US bank accounts for now. <a href="/earn" target="_blank" rel="noopener">How getting paid works</a></p>
    <label class="check"><input type="checkbox" name="agree" required> <span>I’m 18 or older, I agree to the <a href="/terms" target="_blank" rel="noopener">terms</a>, and I’ll only stream music I have the rights to play.</span></label>
    <button class="btn primary block">Start a channel</button><p class="err" role="alert"></p></form>`;
  const f = $('#af');
  api('/api/studio?a=terms').then(({ fee, open }) => { $('[data-fee]').textContent = fee + '%'; if (open) $('[data-mixs]').textContent = 'Optional.' }).catch(() => { });
  let touched = false; const at = () => { const h = slug(f.handle.value), odd = !h && (f.handle.value.trim() || f.name.value.trim()); $('#hp').textContent = h || 'handle'; $('[data-hn]').textContent = odd ? 'The address of your page needs letters from a to z or numbers. Type one here.' : '' };
  f.handle.addEventListener('input', () => { touched = !!f.handle.value; at() });
  // the handle fills itself in from the name; 'change' lets the form's own notes notice it isn't empty any more
  f.name.addEventListener('input', () => { if (touched) return; f.handle.value = slug(f.name.value); at(); f.handle.dispatchEvent(new Event('change', { bubbles: true })) });
  send(f, async () => {
    if (slip(f.email)) return busy(f.querySelector('button.primary'), false);
    const body = { a: 'apply', agree: f.agree.checked };
    for (const k of ['name', 'handle', 'kind', 'email', 'password', 'city', 'genres', 'instagram', 'spotify', 'soundcloud', 'mix', 'bio', 'hp']) body[k] = f[k].value;
    signIn((await api('/api/studio', body)).token);
  });
}

export function resetView({ app, signIn, t }) {
  let o = {}; try { o = JSON.parse(atob(t.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))) } catch { }
  if (o.typ === 'djmail') {   // the link to a new login email (profile.js asked for it). It only does something when they tap
    app.innerHTML = `<div class="enter"><h1>Your new email</h1><p class="lead">From now on you log in to the Studio with <b>${esc(o.e)}</b>. Your password stays the same.</p><form id="rf"><button class="btn primary block">Yes, use this address</button><p class="err" role="alert"></p></form></div>`;
    return send($('#rf'), async () => { const r = await api('/api/studio', { a: 'setmail', token: t }); toast(`Done. You log in with ${r.email} now.`); location.replace('/studio#me/profile'); setTimeout(() => location.reload(), 900) });
  }
  app.innerHTML = `<div class="enter"><h1>New password</h1><p class="lead">Pick a new password for your Studio.</p>
    <form id="rf"><label class="field"><span>New password</span><input type="password" name="pw" autocomplete="new-password" minlength="8" required><small>At least 8 characters</small></label><button class="btn primary block">Save and log in</button><p class="err" role="alert"></p></form></div>`;
  send($('#rf'), async f => { const r = await api('/api/studio', { a: 'reset', token: t, password: f.pw.value }); toast('Password saved'); signIn(r.token) });
}

// the channel is made and Manifest hasn't answered yet: what happens next, and something useful to do meanwhile
export function pendingView({ app, me }) {
  const d = me.dj, row = (i, t, s) => `<div class="ln">${icon(i)}<div class="g"><b>${t}</b><small>${s}</small></div></div>`, off = d.status === 'rejected' || d.status === 'suspended';
  app.innerHTML = `<div class="enter"><h1 class="nm">${esc(d.name)}</h1>
    <p class="lead">${off ? `Your channel is ${d.status === 'suspended' ? 'paused' : 'closed'} right now. Email <a class="linkish" href="${mail('My channel: ' + d.name, '')}">${HELP}</a> if you think that’s a mistake.` : 'Your channel is made. Manifest looks at each new one, usually within a day or two. Log back in here to check.'}</p>
    ${off ? '' : `<a class="btn primary block" href="#me">Add a photo and finish your page</a>
    <section class="sec"><h2>Once you’re in</h2><div class="lns">${row('chan', 'Your page goes up', `${esc(location.host)}/artist/${esc(d.handle)}`)}${row('phone', 'You can go live', 'From your phone, or a laptop with OBS')}${row('ticket', 'You can sell tickets', 'After about 5 minutes of payout setup with Stripe')}</div></section>`}</div>`;
}
