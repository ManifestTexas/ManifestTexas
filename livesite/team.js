// Artist teams in the studio (and the control room): managers and agents.
//   artistTeam  the artist (or Manifest, for any artist) adds people, sets their cut and what they can do
//   memberTeam  a manager or agent: their cut, their sales link, free tickets, payouts, and the other artists they work with
//   joinTeam    the invite link (/studio?team=…): set a password, or use the one they already have
import { $, $$, api, esc, money, when, toast, busy, copy, modal, VIP } from './common.js';
import { ic } from './icons.js';
import { ask, plural, watchFree } from './sheets.js';

const ROLES = [['manager', 'Manager'], ['agent', 'Agent'], ['other', 'Other']];
const T = (token, a, body = {}) => api('/api/team', { a, ...body }, { headers: { authorization: 'Bearer ' + token } });
const m0 = c => c ? money(c) : '$0', roles = v => ROLES.map(([k, l]) => `<option value="${k}" ${v === k ? 'selected' : ''}>${l}</option>`).join('');
const RUN = 'Let them run the shows', RUNS = 'Make and edit shows, go live, look after the crowd and the chat';

/* ---------- the artist's view ---------- */
export async function artistTeam({ app, token, nav, artist, fee = 20 }) {
  const go = (a, body = {}) => T(token, a, artist ? { ...body, artist } : body), again = () => artistTeam({ app, token, nav, artist, fee });
  if (!$('#tv')) app.innerHTML = `${nav}<div id="tv"><div class="pagehead"><h1>Team</h1></div><div class="empty ld" style="min-height:220px"></div></div>`;
  let r; try { r = await go('list') } catch (e) { $('#tv').innerHTML = `<div class="empty">${esc(e.message)}</div>`; return }
  if (isFinite(+r.fee)) fee = +r.fee;
  const tip = isFinite(+r.tip) ? +r.tip : fee, used = r.team.reduce((n, x) => n + (+x.cut || 0), 0), share = 100 - fee, usd = v => '$' + v.toFixed(2);
  const cutBox = (v, attr) => `<label class="field"><span>Cut of ${artist ? 'the artist’s' : 'your'} share</span><span class="pre end"><input type="number" ${attr} min="0" max="${r.max}" step="0.5" inputmode="decimal" value="${esc(v)}"><i>%</i></span></label>`;
  const row = p => `<details class="fold bkc" data-pid="${esc(p.pid)}"><summary><span class="g"><span class="n">${esc(p.name)}</span><span class="s">${esc([p.roleName, +p.cut ? `${p.cut}% cut` : 'no cut', p.run ? 'runs the shows' : 'watches only'].join(', '))}</span></span><small${p.status === 'invited' ? ' class="hot"' : ''}>${p.status === 'invited' ? 'Invited' : m0(p.earned)}</small></summary><div class="in">
      <div class="kpis"><div class="kpi"><b>${m0(p.earned)}</b><span>Their cut so far</span></div><div class="kpi"><b>${p.tickets || 0}</b><span>Tickets from their link</span></div><div class="kpi"><b>${p.clicks || 0}</b><span>Taps on their link</span></div></div>
      <p class="sub" style="margin:0 0 18px">${esc(p.email)}</p>
      <div class="grid2"><label class="field"><span>Role</span><select data-k="role">${roles(p.role)}</select></label>${cutBox(p.cut, 'data-k="cut"')}</div>
      <label class="check"><input type="checkbox" data-k="run" ${p.run ? 'checked' : ''}> <span>${RUN}<small>${RUNS}</small></span></label>
      <div class="acts2"><button type="button" class="btn sm primary" data-save>Save</button>${p.invite ? `<button type="button" class="btn sm" data-copy="${esc(p.invite)}">Copy the invite link</button>` : ''}${p.status === 'invited' ? '<button type="button" class="btn sm" data-reinvite>New invite link</button>' : ''}<button type="button" class="btn sm quiet" data-remove>Take them off the team</button></div></div></details>`;
  $('#tv').innerHTML = `${artist ? `<div class="crbar"><button type="button" class="crback" data-go="#djs">${ic('up')}All channels</button></div>` : ''}<div class="pagehead"><h1${artist ? ' class="nm"' : ''}>${artist ? `${esc(r.artist.name)}’s team` : 'Team'}</h1><button type="button" class="btn primary" data-add>${ic('plus')}Add someone</button>
      <p>Everyone gets their own login. They can watch every show free, see ticket sales and share their own sales link. You pick their cut and whether they can run the shows.</p></div>
    ${r.team.map(row).join('') || `<div class="empty">Nobody yet. Add ${artist ? 'their' : 'your'} manager or agent.</div>`}
    <section class="sec"><h2>How the money splits</h2><p class="sub" style="margin-top:0">A cut comes out of ${artist ? 'the artist’s' : 'your'} share, never the fan’s price. On a $10 ticket ${artist ? 'the artist keeps' : 'you keep'} ${usd(share / 10)}. A manager with a 10% cut gets ${usd(share / 100)} of that. It reaches their own Stripe account the same day, and their bank about 2 business days later.</p>
      <p class="sub">Tips skip the team: ${artist ? 'the artist keeps' : 'you keep'} ${100 - tip}% of every tip.</p>
      <p class="sub">${used ? `${used}% is given to the team now. ` : ''}The most you can give is ${r.max}%. Cuts count from the moment you save them, and each person sets up payouts on their own login.</p></section>`;
  $('#tv').onclick = async e => {
    const b = e.target.closest('button'); if (!b) return; const card = b.closest('[data-pid]'), pid = card && card.dataset.pid, val = k => card.querySelector(`[data-k="${k}"]`), d = b.dataset;
    if (d.add !== undefined) return add();
    if (d.copy) return copy(d.copy, 'Invite link copied. Text it to them; it works for 14 days.');
    try {
      if (d.save !== undefined) { busy(b, true); await go('update', { pid, role: val('role').value, cut: val('cut').value, run: val('run').checked }); toast('Saved'); return again() }
      if (d.reinvite !== undefined) { const x = await go('invite', { pid }); return copy(x.link, 'New invite link copied. The old one stopped working.') }
      if (d.remove !== undefined && await ask({ title: `Take ${card.querySelector('.n').textContent} off the team?`, text: 'They lose access right away. Cuts they already earned still get paid.', yes: 'Take them off', no: 'Keep them', kind: 'quiet' })) { await go('remove', { pid }); toast('Done'); return again() }
    } catch (err) { toast(err.message, true); if (b.disabled) busy(b, false) }
  };
  const add = () => modal(`<h2>Add someone</h2><form id="addF" style="margin-top:18px">
      <label class="field"><span>Name</span><input type="text" name="name" maxlength="60" required></label><label class="field"><span>Email</span><input type="email" name="email" autocomplete="off" required></label>
      <div class="grid2"><label class="field"><span>Role</span><select name="role">${roles()}</select></label>${cutBox(0, 'name="cut"')}</div>
      <label class="check"><input type="checkbox" name="run" checked> <span>${RUN}<small>${RUNS}</small></span></label>
      <div class="acts"><button class="btn primary">Add and copy their invite</button></div><p class="err" role="alert"></p></form>`, {
    onOpen: (sh, close) => sh.querySelector('#addF').addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target, b = f.querySelector('button'), err = f.querySelector('.err'); busy(b, true); err.textContent = '';
      try {
        const x = await go('add', { name: f.name.value, email: f.email.value, role: f.role.value, cut: f.cut.value, run: f.run.checked });
        if (x.status === 'active') toast(`${f.name.value} is on the team. They already have a login, so they can sign in now.`); else await copy(x.link, x.mailed ? 'The invite is emailed, and its link is copied too.' : 'Invite link copied. Text it to them; it works for 14 days.');
        close(); again();
      } catch (x) { err.textContent = x.message; busy(b, false) }
    })
  });
}

/* ---------- a manager's or agent's view ---------- */
export async function memberTeam({ app, token, nav, setToken }) {
  app.innerHTML = `${nav}<div id="tv"><div class="empty ld" style="min-height:260px;margin-top:26px"></div></div>`;
  let r; try { r = await T(token, 'mine') } catch (e) { $('#tv').innerHTML = `<div class="empty">${esc(e.message)}</div>`; return }
  const me = r.me, e = r.earnings, p = me.payouts, who = esc(r.artist.name), box = (l, u) => `<div class="copybox"><code>${esc(u)}</code><button type="button" class="btn sm" data-c="${esc(u)}">Copy</button></div>`;
  $('#tv').innerHTML = `<div class="pagehead"><h1>My team</h1><p>You’re ${/^[aeiou]/i.test(me.roleName) ? 'an' : 'a'} ${esc(me.roleName.toLowerCase())} for ${who}. ${me.cut ? `Your cut is ${esc(me.cut)}% of ${who}’s share of every ticket and replay. Tips go straight to the artist.` : 'No cut is set for you yet.'} ${me.run ? 'You can run their shows.' : 'You can watch, and see sales.'}</p></div>
    ${r.teams.length > 1 ? `<label class="field"><span>Which artist</span><select id="sw">${r.teams.map(t => `<option value="${esc(t.id)}" ${t.id === r.artist.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>` : ''}
    ${!r.paymentsOn ? '<p class="sub">Manifest is still switching on card payments.</p>' : p.ready ? '' : `<section class="first"><h2>${p.started ? 'Almost there' : 'Turn on your payouts'}</h2><p class="sub">${p.started ? (p.due ? `Stripe needs ${plural(p.due, 'more thing')} from you.` : 'Stripe is checking your info.') : `Your ${me.cut}% is held for you until Stripe can pay you. It asks for your name, birthday, the last 4 of your SSN and your bank. It takes about 5 minutes. Payouts go to US bank accounts for now.`}</p><button type="button" class="btn primary block" id="paySetup">${p.started ? 'Finish the setup' : 'Set up payouts'}</button></section>`}
    <section class="sec"><h2>Your money</h2><div class="kpis"><div class="kpi"><b>${m0(e.earned)}</b><span>Your cut so far</span></div><div class="kpi"><b>${m0(e.paid)}</b><span>Paid to you</span></div><div class="kpi"><b>${m0(e.owed)}</b><span>Waiting</span></div></div>
      <p class="fine">${plural(e.sales, 'sale')} with your cut. Sales in the iPhone app are paid each month, after Apple pays out.</p>${p.ready ? '<div data-cash></div><button type="button" class="btn" id="payDash" style="margin-top:14px">Open my payout dashboard</button>' : ''}</section>
    <section class="sec"><h2>Your sales link</h2><p class="sub" style="margin:0 0 14px">Fans who open it and get a ticket within 3 days count as yours. It works for every show.</p>${box('', r.channel)}
      <div class="kpis"><div class="kpi"><b>${r.links.clicks}</b><span>Taps</span></div><div class="kpi"><b>${r.links.tickets}</b><span>Tickets</span></div>${VIP ? `<div class="kpi"><b>${r.links.vip}</b><span>VIP</span></div>` : ''}</div></section>
    <section class="sec"><h2>Coming up</h2>${r.shows.length ? `<div class="lns">${r.shows.map(s => `<div class="ln"><div class="g"><span class="n">${esc(s.title)}</span><small>${s.status === 'live' ? 'Live now' : esc(when(s.startsAt))}</small></div><button type="button" class="btn sm" data-c="${esc(s.link)}">Copy link</button><button type="button" class="btn sm" data-watch="${esc(s.id)}">Watch free</button></div>`).join('')}</div>` : '<p class="sub" style="margin-top:0">No shows on the calendar yet.</p>'}</section>
    <section class="sec"><h2>Your login</h2><form id="acct"><label class="field"><span>Your name</span><input type="text" name="name" maxlength="60" value="${esc(me.name)}"></label>
      <details class="fold" style="margin-bottom:18px"><summary>Change your password</summary><div class="in"><label class="field"><span>The one you have now</span><input type="password" name="oldpw" autocomplete="current-password"></label><label class="field"><span>New password</span><input type="password" name="newpw" autocomplete="new-password" minlength="8"><small>At least 8 characters</small></label></div></details>
      <button class="btn">Save</button><p class="err" role="alert"></p><p class="fine">To leave the team, ask ${who} or Manifest.</p></form></section>`;
  $$('[data-c]').forEach(b => b.addEventListener('click', () => copy(b.dataset.c, 'Sales link copied')));
  $$('[data-watch]').forEach(b => b.addEventListener('click', () => watchFree(b.dataset.watch, token)));
  const on = (id, f) => { const el = $(id); if (el) el.addEventListener(id === '#sw' ? 'change' : 'click', () => f(el)) }, stripe = a => async b => { busy(b, true, 'Opening Stripe…'); try { location.href = (await T(token, a)).url } catch (err) { toast(err.message, true); busy(b, false) } };
  on('#sw', async sw => { try { const x = await T(token, 'switch', { artist: sw.value }); setToken(x.token); location.hash = '#team'; location.reload() } catch (err) { toast(err.message, true) } });
  on('#paySetup', stripe('payouts')); on('#payDash', stripe('paydash'));
  const cash = $('[data-cash]'); if (cash) import('./cashout.js').then(m => m.studioCash(cash, token)).catch(x => console.error(x));
  $('#acct').addEventListener('submit', async ev => {
    ev.preventDefault(); const f = ev.target, b = f.querySelector('button'); busy(b, true); f.querySelector('.err').textContent = '';
    try {
      if (f.name.value.trim() !== me.name) await T(token, 'name', { name: f.name.value });
      if (f.newpw.value) { const x = await T(token, 'password', { old: f.oldpw.value, new: f.newpw.value }); setToken(x.token); f.oldpw.value = f.newpw.value = '' }
      toast('Saved');
    } catch (err) { f.querySelector('.err').textContent = err.message }
    busy(b, false);
  });
}

/* ---------- the invite link ---------- */
export async function joinTeam({ app, t, signIn }) {
  app.innerHTML = '<div class="enter"><div class="empty ld" style="min-height:260px"></div></div>';
  let r; try { r = await api('/api/team', { a: 'peek', t }) } catch (e) { app.innerHTML = `<div class="enter"><h1>Team invite</h1><p class="lead">${esc(e.message)}</p><a class="btn" href="/studio">Go to the Studio</a></div>`; return }
  app.innerHTML = `<div class="enter"><h1>Join the team</h1><p class="lead">${esc(r.artist)} added you as ${esc(r.role.toLowerCase())}${r.cut ? `, with a ${esc(r.cut)}% cut of their share` : ''}. You’ll watch every show free, see ticket sales and get your own sales link.</p>
    <form id="jf"><label class="field"><span>Your name</span><input type="text" name="name" maxlength="60" value="${esc(r.name)}" required></label>
      <label class="field"><span>Email</span><input type="email" value="${esc(r.email)}" readonly></label>
      <label class="field"><span>${r.hasLogin ? 'Your Studio password' : 'Pick a password'}</span><input type="password" name="pw" autocomplete="${r.hasLogin ? 'current-password' : 'new-password'}" minlength="8" required><small>${r.hasLogin ? 'You already have a team login from another artist. Use the same password.' : 'At least 8 characters'}</small></label>
      <button class="btn primary block">Join the team</button><p class="err" role="alert"></p></form></div>`;
  $('#jf').addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target, b = f.querySelector('button'); busy(b, true);
    try { const x = await api('/api/team', { a: 'join', t, name: f.name.value, password: f.pw.value }); toast(`You’re on ${x.artist}’s team`); signIn(x.token, '#team') } catch (err) { f.querySelector('.err').textContent = err.message; busy(b, false) }
  });
}
