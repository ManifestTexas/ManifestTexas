// The control room's Email page (/admin#email): write an email to the list, see it as people get it, send yourself a test, send it. Then who's new,
// what went out before, and bringing in the list from manifesttexas.com. Manifest Pass sits under it (host2.js). #email/live-ID, onsale-ID and
// replay-ID open it with that email already written.
import { $, api, esc, money, when, toast, busy, copy, store, billing, priceOf, VIP } from './common.js';
import { ask, plural } from './sheets.js';
import { nameOf } from './needs.js';
import { shareTime } from './time.js';

const FIELDS = ['subject', 'preview', 'headline', 'body', 'button', 'link'];
const T = {
  live: s => ({ subject: `Live now: ${billing(s)[0]}`, preview: 'Watch from your phone. The crowd is filling up.', headline: `${billing(s)[0]} is live`, body: `We’re live right now${s.venue ? ' from ' + s.venue : ''}. Get a ticket and join the crowd. Chat with everyone, send a wave to the venue screen, and you might get a shoutout from the stage.\n\nSee you inside.`, button: 'Watch live', link: `${location.origin}/watch/${s.slug}` }),
  onsale: s => ({ subject: `${billing(s)[0]}: tickets are up`, preview: `${shareTime(s.startsAt)}. Watch from anywhere.`, headline: `${billing(s)[0]}, live on your phone`, body: `Can’t make it out? Watch ${billing(s)[0]} live${s.venue ? ' from ' + s.venue : ''} on ${shareTime(s.startsAt)}.\n\nVirtual tickets ${s.ga.price || s.ga.nyp ? `are ${priceOf({ ...s, free: false }).replace('From ', 'from ')}${s.ff ? ', the streaming fee included' : ''}` : 'are free'}${VIP && s.vip && s.vip.enabled ? `, and VIP (${money(s.vip.price)}) gets you a video meet & greet with the artist` : ''}.`, button: 'Get your ticket', link: `${location.origin}/watch/${s.slug}` }),
  replay: s => ({ subject: `The replay is up: ${billing(s)[0]}`, preview: 'Missed it? Watch it back.', headline: 'The replay is up', body: `Missed ${billing(s)[0]}? Ticket holders can watch it back now.`, button: 'Watch the replay', link: `${location.origin}/watch/${s.slug}` }),
  custom: () => ({ subject: '', preview: '', headline: '', body: '', button: 'See shows', link: location.origin })
};
const embed = () => `<form id="mtl-follow" style="display:flex;gap:8px;flex-wrap:wrap">
  <input name="email" type="email" placeholder="Your email" required style="padding:12px;border-radius:2px;border:1px solid #444;flex:1">
  <input name="website" tabindex="-1" autocomplete="off" aria-hidden="true" data-1p-ignore data-lpignore="true" style="position:absolute;left:-9999px;width:1px;height:1px">
  <button style="padding:12px 18px;border-radius:2px;border:0;background:#d9b978;color:#161005;font-weight:700">Get show alerts</button>
</form>
<script>
document.getElementById('mtl-follow').addEventListener('submit', function (e) {
  e.preventDefault(); var f = e.target;
  fetch('${location.origin}/api/public', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ a: 'follow', src: 'embed', email: f.email.value, website: f.website.value }) })
  .then(function (r) { return r.json() }).then(function (d) { f.innerHTML = d.ok ? "You’re on the list." : (d.error || 'Try again') });
});
<\/script>`;

// what the list knows about somebody, in words (the tags the site and Mailchimp keep: show:slug, follows:handle)
const TAG = { follower: 'Follows a channel', 'live-site': 'Signed up on this site', people: 'On Manifest Social', 'virtual-ticket': 'Bought a virtual ticket', 'virtual-rsvp': 'Got a free ticket', 'guest-list': 'Was on a guest list', 'keep-the-show': 'Kept a show', 'manifest-pass': 'Has the Manifest Pass', member: 'Channel member', ios: 'From the iPhone app', 'manifesttexas.com': 'From manifesttexas.com' };
const nice = v => v.replace(/-?\d\d-\d\d$/, '').replace(/[-_]+/g, ' ').replace(/(^| )\w/g, x => x.toUpperCase());
function tagSay(t, shows) {
  if (TAG[t]) return TAG[t]; const m = /^(show|vip|kept|rsvp|follows|member):(.+)$/.exec(t); if (!m) return nice(t); const s = shows.find(x => x.slug === m[2]), n = s ? nameOf(s) : nice(m[2]);
  return { show: `Had a ticket to ${n}`, vip: `VIP at ${n}`, kept: `Kept ${n}`, rsvp: `RSVP’d for ${n}`, follows: `Follows @${m[2]}`, member: `Member of @${m[2]}` }[m[1]];
}
export async function emailPage({ app, nav, A, arg }) {
  app.innerHTML = `${nav}<div class="pagehead"><h1>Email</h1></div><div id="ev"><div class="empty ld" style="min-height:300px"></div></div>`;
  let fans, shows; try { let pub; [fans, shows, pub] = await Promise.all([A('fans'), A('shows').then(r => r.shows.filter(s => !s.practice)), api('/api/public?a=shows').catch(() => ({}))]); const ff = ((pub.shows || []).find(x => x.ff) || {}).ff; if (ff) shows.forEach(s => { s.ff = ff }) }   // the streaming fee, so a price here is what fans pay
  catch (e) { $('#ev').innerHTML = `<div class="empty">${esc(e.message)}</div>`; return }
  const who = f => `<div class="ln"><div class="g"><b>${esc(f.name || f.email)}</b><small>${esc([f.name ? f.email : '', ...(f.tags || []).filter(t => !/^(live-site|ios|vip:)/.test(t) && !(t === 'follower' && f.tags.some(x => /^follows:/.test(x))) && !(/^(virtual-|guest-list|keep-the)/.test(t) && f.tags.some(x => /^(show|kept):/.test(x)))).slice(0, 3).map(t => tagSay(t, shows))].filter(Boolean).join('. '))}</small></div></div>`;
  const mcx = fans.mailchimp, pre = /^(live|onsale|replay)-(.+)$/.exec(arg || ''), draft = store.get('mtl:draft') || {}, n = v => (+v || 0).toLocaleString('en-US');
  $('#ev').innerHTML = `<p class="sub" style="margin:-4px 0 0">${mcx ? `${n(mcx.members)} people on your list. ${fans.unsynced ? `${plural(fans.unsynced, 'new one isn’t', 'new ones aren’t')} in Mailchimp yet.` : ''}` : `${plural(fans.total, 'person has', 'people have')} signed up here.`}</p>
  ${fans.mailchimpError ? `<p class="err">Mailchimp: ${esc(fans.mailchimpError)}</p>` : !mcx ? '<p class="err">Mailchimp isn’t connected, so nothing can go out yet. <a href="#setup">Open Setup</a></p>' : ''}
  <form id="bf" class="shf" style="margin-top:26px">
    <div class="grid2"><label class="field"><span>Start from</span><select name="tpl"><option value="custom">Blank</option><option value="live">We’re live</option><option value="onsale">Tickets are up</option><option value="replay">The replay is up</option></select></label>
      <label class="field"><span>Show</span><select name="show">${shows.map(s => `<option value="${esc(s.id)}">${esc(billing(s)[0])}, ${esc(when(s.startsAt, { noTime: true }))}</option>`).join('') || '<option value="">No shows yet</option>'}</select></label></div>
    <label class="field"><span>Send it to</span><select name="audience"><option value="all">Everyone on the list${mcx ? ` (${n(mcx.members)})` : ''}</option>${(fans.tags || []).map(t => `<option value="tag:${esc(t.name)}">${esc(tagSay(t.name, shows))} (${n(t.count)})</option>`).join('')}</select></label>
    <label class="field"><span>Subject</span><input type="text" name="subject" maxlength="150" required></label>
    <label class="field"><span>Headline</span><input type="text" name="headline" maxlength="120"></label>
    <label class="field"><span>Message</span><textarea name="body" maxlength="5000" style="min-height:150px"></textarea></label>
    <details class="fold"><summary>More options<small>Button, flyer, who it’s from</small></summary><div class="in">
      <label class="field"><span>The line under the subject in their inbox</span><input type="text" name="preview" maxlength="150"></label>
      <div class="grid2"><label class="field"><span>Button says</span><input type="text" name="button" maxlength="40"></label><label class="field"><span>Button opens</span><input type="url" name="link"></label></div>
      <label class="check"><input type="checkbox" name="useImage" checked> <span>Put the show’s flyer in it</span></label>
      <div class="grid2" style="margin-top:18px"><label class="field"><span>From</span><input type="text" name="fromName" placeholder="${esc((mcx && mcx.fromName) || 'Manifest')}"></label><label class="field"><span>Replies go to</span><input type="email" name="replyTo" placeholder="${esc((mcx && mcx.fromEmail) || '')}"></label></div></div></details>
    <details class="fold" id="pvBox"><summary>See it as they get it</summary><div class="in"><iframe class="preview-frame" id="pv" title="How the email looks" sandbox=""></iframe></div></details>
    <label class="field" style="margin-top:24px"><span>Send yourself a test first</span><span class="two"><input type="email" name="testTo" value="${esc(store.get('mtl:testTo') || (mcx && mcx.fromEmail) || '')}"><button type="button" class="btn" id="testBtn">Send a test</button></span></label>
    <button class="btn primary block" id="sendBtn">Send it</button><p class="err" id="bErr" role="alert"></p>
  </form>
  <section class="sec"><h2>Sent before</h2>${fans.blasts.length ? `<div class="lns">${fans.blasts.map(x => `<div class="ln"><div class="g"><b>${esc(x.subject)}</b><small>${esc([/^Tag: /.test(x.audience || '') ? tagSay(x.audience.replace(/^Tag: /, '').replace(/ \(\d+\)$/, ''), shows) : 'Everyone', x.count ? plural(x.count, 'person', 'people') : ''].filter(Boolean).join(', '))}</small></div><span class="muted">${esc(new Date(x.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }))}</span></div>`).join('')}</div>` : '<p class="sub" style="margin-top:-6px">Nothing yet.</p>'}</section>
  <section class="sec"><h2>New on the list</h2>${fans.recent.length ? `<div class="lns">${fans.recent.slice(0, 5).map(who).join('')}</div>${fans.recent.length > 5 ? `<details class="fold inner"><summary>${fans.recent.length - 5} more</summary><div class="in"><div class="lns">${fans.recent.slice(5).map(who).join('')}</div></div></details>` : ''}` : '<p class="sub" style="margin-top:-6px">Nobody yet.</p>'}
    <div class="acts2">${fans.unsynced ? `<button type="button" class="btn sm" id="syncFans">Send ${n(fans.unsynced)} to Mailchimp</button>` : ''}<button type="button" class="btn sm" id="csvBtn">Download every email</button></div></section>
  <div style="margin-top:38px"><details class="fold"><summary>Bring in your manifesttexas.com list</summary><div class="in"><p class="sub" style="margin:0 0 16px">It pulls the RSVPs and sign-ups from manifesttexas.com/list into Mailchimp. Run it as often as you like: nobody is added twice, and people who unsubscribed stay off.</p><form id="imf"><label class="field"><span>Your manifesttexas.com/list passcode</span><span class="two"><input type="password" name="passcode" required><button class="btn">Bring them in</button></span></label></form></div></details>
    <details class="fold"><summary>A sign-up form for any website</summary><div class="in"><p class="sub" style="margin:0 0 14px">Paste this into any page. Sign-ups land here and in Mailchimp.</p><textarea readonly id="embedCode" aria-label="The form’s code" style="font:12.5px/1.5 ui-monospace,monospace;min-height:150px">${esc(embed())}</textarea><button type="button" class="btn sm" id="embedBtn" style="margin-top:12px">Copy the code</button></div></details></div>`;
  const f = $('#bf'), again = () => emailPage({ app, nav, A, arg }), showFor = () => shows.find(s => s.id === f.show.value); let pvT, campaign = null;
  const payload = () => { const s = showFor(); return { ...Object.fromEntries(FIELDS.map(k => [k, f[k].value])), image: f.useImage.checked && s ? s.poster : '', audience: f.audience.value, fromName: f.fromName.value, replyTo: f.replyTo.value, testTo: f.testTo.value } };
  const refresh = () => { clearTimeout(pvT); pvT = setTimeout(async () => { try { const p = payload(); store.set('mtl:draft', p); if (!$('#pvBox').open) return; const r = await A('preview_email', p); $('#pv').srcdoc = r.html.replace(/src="\//g, `src="${location.origin}/`) } catch { } }, 350) };
  const fill = tpl => { const s = showFor(), t = s || tpl === 'custom' ? T[tpl](s || {}) : T.custom(); for (const k of FIELDS) f[k].value = t[k] || ''; refresh() };
  f.tpl.addEventListener('change', () => fill(f.tpl.value)); f.show.addEventListener('change', () => { if (f.tpl.value !== 'custom') fill(f.tpl.value); else refresh() }); $('#pvBox').addEventListener('toggle', refresh);
  if (pre) { f.tpl.value = pre[1]; if (shows.find(s => s.id === pre[2])) f.show.value = pre[2]; fill(pre[1]); if (pre[1] === 'live' && (fans.tags || []).some(t => t.name === 'follower')) f.audience.value = 'tag:follower' }
  else if (draft.subject) for (const k of FIELDS) f[k].value = draft[k] || ''; else { f.button.value = 'See shows'; f.link.value = location.origin }
  f.addEventListener('input', () => { campaign = null; refresh() }); refresh();
  $('#testBtn').addEventListener('click', async e => {
    const b = e.currentTarget; busy(b, true); $('#bErr').textContent = '';
    try { store.set('mtl:testTo', f.testTo.value); const r = await A('blast', { ...payload(), mode: 'test' }); campaign = r.campaign; toast(`Test sent to ${r.test.join(', ')}`) } catch (err) { $('#bErr').textContent = err.message }
    busy(b, false);
  });
  f.addEventListener('submit', async e => {
    e.preventDefault(); const b = $('#sendBtn'), label = f.audience.options[f.audience.selectedIndex].text;
    if (!(await ask({ title: 'Send it now?', text: `“${esc(f.subject.value)}” goes to ${f.audience.value === 'all' ? 'everyone on the list' : `only these: ${esc(label)}`}, right away. You can’t take it back.`, yes: 'Send it', no: 'Not yet' }))) return;
    busy(b, true, 'Sending…'); $('#bErr').textContent = '';
    try {
      const go = again2 => A('blast', { ...payload(), mode: 'send', campaign, ...(again2 ? { again: true } : {}) }), r = await go().catch(async x => { if (!(x.data && x.data.sent)) throw x; if (await ask({ title: 'This one went out already', text: `${esc(x.message)} Sending it again puts the same email in their inbox twice.`, yes: 'Send it again anyway', no: 'Leave it', kind: 'quiet' })) return go(true); return null });
      if (!r) return again(); store.del('mtl:draft'); toast(`Sent${r.count ? ' to ' + plural(r.count, 'person', 'people') : ''}`); again() } catch (err) { $('#bErr').textContent = err.status ? err.message : `${err.message} Nobody gets it twice: if it did go out, the site says so.`; busy(b, false) }
  });
  $('#imf').addEventListener('submit', async e => { e.preventDefault(); const b = e.target.querySelector('button'); busy(b, true); try { const r = await A('importmain', { passcode: e.target.passcode.value }); toast(`Found ${plural(r.found, 'email')}${r.mailchimp ? `, ${r.mailchimp.added} new in Mailchimp` : ''}`); again() } catch (err) { toast(err.message, true); busy(b, false) } });
  const sync = $('#syncFans'); if (sync) sync.addEventListener('click', async () => { busy(sync, true); try { const r = await A('fanssync'); toast(r.note || `Sent ${r.sent} to Mailchimp`); again() } catch (err) { toast(err.message, true); busy(sync, false) } });
  $('#csvBtn').addEventListener('click', async () => { try { const { csv } = await A('fanscsv'), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `manifest-fans-${new Date().toISOString().slice(0, 10)}.csv`; a.click() } catch (err) { toast(err.message, true) } });
  $('#embedBtn').addEventListener('click', () => copy($('#embedCode').value, 'Code copied'));
}
