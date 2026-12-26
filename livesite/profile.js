// The studio's Profile page (/studio#me/profile, and #me while a channel waits for its yes): the photo, the name and what fans see on the channel's
// page; the password; the channel on your own site; and leaving. Payouts and earnings are on Earn (earn.js).
import { $, api, esc, toast, busy, copy, store, modal, slip } from './common.js';
import { ic } from './icons.js';
import { photo } from './sheets.js';
import { kindSelect } from './door.js';

export async function profilePage({ app, nav, A, token, me, setToken, again }) {
  const d = me.dj, L = d.links || {}, ok = d.status === 'approved', url = `${location.origin}/artist/${d.handle}`, txt = 'maxlength="300" inputmode="url" autocapitalize="none" autocorrect="off" spellcheck="false"';
  const embed = `<iframe src="${location.origin}/embed/${d.handle}" title="${d.name.replace(/[<>"&]/g, '')} on Manifest Live" width="100%" height="200" style="border:0;max-width:480px" loading="lazy"></iframe>`;
  app.innerHTML = `${nav ? `${nav}<div class="crbar pfb"><button type="button" class="crback" data-go="#shows">${ic('up')}Back</button></div>` : `<div class="crbar"><button type="button" class="crback" data-go="#">${ic('up')}Back</button></div>`}<div class="pagehead"><h1>${ok ? 'Profile' : 'Your page'}</h1>${ok ? `<a class="btn" href="/artist/${esc(d.handle)}" target="_blank" rel="noopener">${ic('eye')}See it</a>` : ''}</div>
  <form id="pf" class="shf">
    <div class="field"><span>Photo</span><div class="flyr"><label class="avatar" id="av" for="avFile"${d.avatar ? ` style="background-image:url('${esc(d.avatar)}')"` : ''}>${d.avatar ? '' : esc((d.name || '?')[0])}</label><div><label class="btn" for="avFile">${d.avatar ? 'Change it' : 'Add a photo'}</label><input type="file" accept="image/*" id="avFile" class="vh"><small>It shows beside your name everywhere on the site.</small></div></div></div>
    <label class="field"><span>Channel name</span><input type="text" name="name" maxlength="40" value="${esc(d.name)}" required></label>
    ${kindSelect(d.kind || '')}
    <div class="grid2"><label class="field"><span>City</span><input type="text" name="city" maxlength="60" value="${esc(d.city)}"></label><label class="field"><span>Genres or topics</span><input type="text" name="genres" maxlength="80" value="${esc(d.genres)}"></label></div>
    <label class="field"><span>About you</span><textarea name="bio" maxlength="800">${esc(d.bio)}</textarea></label>
    <h3 class="fh">Your music and links</h3>
    <label class="field"><span>Spotify</span><input type="text" name="spotify" ${txt} placeholder="Paste your Spotify link" value="${esc(L.spotify || '')}"><small>On your Spotify artist page, tap Share, then Copy link. It plays right on your channel page.</small></label>
    <label class="field"><span>SoundCloud</span><input type="text" name="soundcloud" ${txt} placeholder="soundcloud.com/yourname" value="${esc(L.soundcloud || '')}"><small>Your link, or just your SoundCloud name. It plays on your page too.</small></label>
    <label class="field"><span>Instagram</span><input type="text" name="instagram" maxlength="40" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="@you" value="${esc(L.instagram || '')}"></label>
    <label class="field"><span>Website or another link</span><input type="url" name="other" placeholder="https://…" value="${esc(L.other || '')}"></label><input type="hidden" name="listen" value="${esc(L.listen || '')}">
    <label class="field"><span>A song, set or video to show people</span><input type="url" name="mix" placeholder="https://…" value="${esc(d.mix || '')}"></label>
    ${me.member || !d.email ? '' : `<p class="sub" style="margin:26px 0 14px;overflow-wrap:anywhere">You log in with <b>${esc(d.email)}</b>.</p><details class="fold" id="mailF"><summary>Change your login email</summary><div class="in"><p class="sub" style="margin:0 0 14px">We send a link to the new address. It’s yours to log in with once you’ve tapped it.</p><label class="field"><span>New email</span><input type="text" inputmode="email" id="nmE" autocomplete="off" autocapitalize="none" spellcheck="false"></label><label class="field"><span>Your password</span><input type="password" id="nmP" autocomplete="current-password"></label><button type="button" class="btn" id="nmB">Send me the link</button><p class="err" id="nmX" role="alert"></p></div></details>`}
    <details class="fold"><summary>Change your password</summary><div class="in"><label class="field"><span>The one you have now</span><input type="password" name="oldpw" autocomplete="current-password"></label><label class="field"><span>New password</span><input type="password" name="newpw" autocomplete="new-password" minlength="8"><small>At least 8 characters</small></label></div></details>
    ${ok ? `<details class="fold"><summary>Your channel on your own site</summary><div class="in"><p class="sub" style="margin:0 0 14px">Paste this where your website takes code. It shows when you’re live or what’s next, and sends people here to watch.</p><div class="copybox"><code>${esc(embed)}</code><button type="button" class="btn sm" data-c="embed">Copy</button></div></div></details>` : ''}
    <details class="fold"><summary>Delete your account</summary><div class="in"><p class="sub" style="margin:0 0 14px">It takes away your profile, channel page, photo, email and password. Sales records stay with Manifest for taxes, and your Stripe account stays yours. Finish or delete your upcoming shows first.</p><button type="button" class="btn" data-bye>Delete my account</button></div></details>
    <div class="savebar"><p class="err" role="alert"></p><button class="btn primary" id="pfSave">Save</button></div>
  </form>`;
  const f = $('#pf'); let pic = '';
  const nb = $('#nmB'); if (nb) for (const x of [$('#nmE'), $('#nmP')]) x.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); nb.click() } });
  if (nb) nb.addEventListener('click', async () => {
    const e = $('#nmE'), p = $('#nmP'), x = $('#nmX'); x.textContent = ''; if (!e.value.trim() || !p.value) { x.textContent = 'Type the new address and your password.'; return } if (slip(e)) return; busy(nb, true);
    try { const r = await api('/api/studio', { a: 'newmail', email: e.value, password: p.value }, { headers: { authorization: 'Bearer ' + token } }); p.value = ''; $('#mailF').querySelector('.in').innerHTML = `<p class="sub" style="margin:0">The link is on its way to <b>${esc(r.email)}</b>. Until you tap it, you log in with ${esc(d.email)}.</p>` } catch (err) { x.textContent = err.message; busy(nb, false) }
  });
  $('#avFile').addEventListener('change', async e => { const p = e.target.files[0]; if (!p) return; try { pic = await photo(p, 900); $('#av').style.backgroundImage = `url('${pic}')`; $('#av').textContent = '' } catch (err) { toast(err.message, true) } });
  f.addEventListener('click', e => { if (e.target.closest('[data-c]')) copy(embed, 'Code copied'); if (e.target.closest('[data-bye]')) goodbye(token) });
  f.addEventListener('invalid', e => { const x = e.target.closest('details'); if (x) x.open = true }, true);
  f.addEventListener('submit', async e => {
    e.preventDefault(); const b = $('#pfSave'), err = f.querySelector('.err'); err.textContent = ''; busy(b, true, 'Saving…');
    const profile = {}; for (const k of ['name', 'kind', 'city', 'genres', 'instagram', 'spotify', 'soundcloud', 'other', 'listen', 'mix', 'bio']) profile[k] = f[k].value;
    try {
      const r = await A('profile', { profile, avatarData: pic || undefined, password: f.newpw.value || undefined, oldPassword: f.oldpw.value || undefined });
      if (r.token) setToken(r.token); 
      if (f.other.value.trim() && r.dj && !(r.dj.links || {}).other) { err.textContent = `Your website link couldn’t be used. Paste the whole address, like https://yoursite.com. Everything else is saved.`; busy(b, false); return }
      toast(f.newpw.value ? 'Saved, with your new password' : 'Saved'); again();
    } catch (x) { err.textContent = x.message; busy(b, false) }
  });
}
function goodbye(token) {
  modal(`<h2>Delete your account?</h2><p class="steel">You can’t undo this. Type your password to delete it.</p><form style="margin-top:18px"><label class="field"><span>Password</span><input type="password" name="pw" autocomplete="current-password" required></label><p class="err" role="alert"></p><div class="acts"><button class="btn">Delete my account</button><button type="button" class="btn quiet" data-close>Keep it</button></div></form>`, {
    onOpen: sh => sh.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target, b = f.querySelector('button'); busy(b, true, 'Deleting…');
      try { await api('/api/studio', { a: 'delete', password: f.pw.value }, { headers: { authorization: 'Bearer ' + token } }); store.del('mtl:dj'); location.href = '/' } catch (x) { f.querySelector('.err').textContent = x.message; busy(b, false) }
    })
  });
}
