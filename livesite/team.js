import { $, $$, api, esc, money, when, toast, busy, copy } from './common.js';

// Artist teams in the Artist Studio (and the control room): managers and agents.
//   artistTeam  the artist (or Manifest Texas, for any artist) adds people, sets their cut and what they can do
//   memberTeam  a manager or agent: their cut, sales links, free tickets, payouts, other artists they work with
//   joinTeam    the invite link (/studio?team=…): set a password, or use the one they already have
const ROLES = [['manager', 'Manager'], ['agent', 'Agent'], ['other', 'Other']];
const T = (token, a, body = {}) => api('/api/team', { a, ...body }, { headers: { authorization: 'Bearer ' + token } });
const m0 = c => money(c || 0);

/* ---------- the artist's view ---------- */
export async function artistTeam({ app, token, nav, artist, fee = 20 }) {
  const ask = (a, body = {}) => T(token, a, artist ? { ...body, artist } : body);
  app.innerHTML = `${nav}<div id="tv"><div class="empty">Loading your team…</div></div>`;
  let r;
  try { r = await ask('list') } catch (e) { $('#tv').innerHTML = `<div class="empty">${esc(e.message)}</div>`; return }
  if (isFinite(+r.fee)) fee = +r.fee;
  const tip = isFinite(+r.tip) ? +r.tip : fee;
  const used = r.team.reduce((n, x) => n + (+x.cut || 0), 0), share = 100 - fee;
  const row = p => `<div class="card" data-pid="${esc(p.pid)}">
    <div class="row" style="align-items:flex-start;gap:10px"><div class="avatar sm">${esc((p.name || '?')[0])}</div>
      <div class="grow"><b>${esc(p.name)}</b> <span class="pill">${esc(p.roleName)}</span> ${p.status === 'invited' ? '<span class="pill warn">Invite sent</span>' : '<span class="pill ok">Joined</span>'}
        <div class="small muted">${esc(p.email)}</div></div></div>
    <div class="kpis" style="margin-top:10px"><div class="kpi"><b>${p.clicks || 0}</b><span>Link clicks</span></div><div class="kpi"><b>${p.tickets || 0}</b><span>Tickets from link</span></div><div class="kpi"><b>${m0(p.earned)}</b><span>Their cut so far</span></div></div>
    <div class="grid2" style="margin-top:10px">
      <label class="field"><span>Role</span><select data-k="role">${ROLES.map(([k, l]) => `<option value="${k}" ${p.role === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="field"><span>Their cut of your share (%)</span><input type="number" data-k="cut" min="0" max="${r.max}" step="0.5" inputmode="decimal" value="${esc(p.cut)}"></label></div>
    <label class="check"><input type="checkbox" data-k="run" ${p.run ? 'checked' : ''}> <span><b>Run the shows</b>: make and edit your streams, go live, run the crowd and chat</span></label>
    <div class="row" style="margin-top:10px;flex-wrap:wrap;gap:6px"><button class="btn sm primary" data-save>Save</button>
      ${p.invite ? `<button class="btn sm" data-copy="${esc(p.invite)}">Copy invite link</button>` : ''}${p.status === 'invited' ? '<button class="btn sm ghost" data-reinvite>New invite link</button>' : ''}
      <button class="btn sm ghost" data-remove style="color:var(--bad)">Remove</button></div>
  </div>`;
  $('#tv').innerHTML = `
  <div class="row" style="justify-content:space-between;margin-bottom:6px"><h1>${artist ? esc(r.artist.name) + ' · team' : 'Team'}</h1></div>
  <p class="steel" style="margin:0 0 14px">Add your manager, agent or anyone else on your team. Each person gets their own login. They can watch every stream free, see ticket sales, and share their own sales link. You choose their cut and whether they can run the shows.</p>
  <div class="panelgrid">
    <div style="display:grid;gap:14px;align-content:start">
      ${r.team.length ? r.team.map(row).join('') : '<div class="empty">No one on your team yet. Add your manager or agent here.</div>'}
    </div>
    <div style="display:grid;gap:14px;align-content:start">
      <form class="card" id="addF"><h2>Add someone</h2>
        <div class="grid2"><label class="field"><span>Name</span><input type="text" name="name" maxlength="60" required></label>
        <label class="field"><span>Email</span><input type="email" name="email" autocomplete="off" required></label></div>
        <div class="grid2"><label class="field"><span>Role</span><select name="role">${ROLES.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>
        <label class="field"><span>Their cut of your share (%)</span><input type="number" name="cut" min="0" max="${r.max}" step="0.5" inputmode="decimal" value="0"></label></div>
        <label class="check"><input type="checkbox" name="run" checked> <span><b>Run the shows</b> (they can go live and run the control room)</span></label>
        <button class="btn primary block">Add and get invite link</button><p class="err"></p></form>
      <div class="card"><h2>How the money splits</h2>
        <p class="small steel" style="margin-top:-4px">A cut comes out of <b>your</b> share, never the fan's price. On a $10 ticket you keep $${(10 * share / 100).toFixed(2)} (${share}%). A manager with a 10% cut gets $${(10 * share / 1000).toFixed(2)} of that, paid to their own bank through Stripe, the same day.</p>
        <p class="small steel"><b>Tips skip the team.</b> Your manager and agent never get a cut of them: you keep ${100 - tip}% of every tip and Manifest Texas keeps ${tip}%${tip !== fee ? ', your own tip rate' : ''}.</p>
        <div class="kpis"><div class="kpi"><b>${used}%</b><span>Given to the team</span></div><div class="kpi"><b>${r.max}%</b><span>Most you can give</span></div></div>
        <p class="fine">Cuts count from the moment you save them: earlier sales stay as they were. Each person sets up payouts on their own login.</p></div>
    </div>
  </div>`;
  $$('[data-copy]').forEach(b => b.addEventListener('click', () => copy(b.dataset.copy, 'Invite link copied. Text it to them; it works for 14 days.')));
  $('#addF').addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target, b = f.querySelector('button'); busy(b, true); f.querySelector('.err').textContent = '';
    try {
      const x = await ask('add', { name: f.name.value, email: f.email.value, role: f.role.value, cut: f.cut.value, run: f.run.checked });
      if (x.status === 'active') toast(`${f.name.value} is on your team. They already have a login, so they can sign in now.`);
      else { await copy(x.link, x.mailed ? 'Invite emailed, and the link is copied too.' : 'Invite link copied. Text it to them; it works for 14 days.') }
      artistTeam({ app, token, nav, artist, fee });
    } catch (err) { f.querySelector('.err').textContent = err.message; busy(b, false) }
  });
  $$('[data-pid]').forEach(card => {
    const pid = card.dataset.pid, val = k => card.querySelector(`[data-k="${k}"]`);
    card.querySelector('[data-save]').addEventListener('click', async e => {
      busy(e.target, true);
      try { await ask('update', { pid, role: val('role').value, cut: val('cut').value, run: val('run').checked }); toast('Saved'); artistTeam({ app, token, nav, artist, fee }) }
      catch (err) { toast(err.message, true); busy(e.target, false) }
    });
    const re = card.querySelector('[data-reinvite]');
    re && re.addEventListener('click', async () => { try { const x = await ask('invite', { pid }); copy(x.link, 'New invite link copied. The old one no longer works.') } catch (err) { toast(err.message, true) } });
    card.querySelector('[data-remove]').addEventListener('click', async e => {
      if (!confirm('Take them off the team? They lose access right away. Cuts already earned are still paid.')) return;
      busy(e.target, true);
      try { await ask('remove', { pid }); toast('Removed'); artistTeam({ app, token, nav, artist, fee }) } catch (err) { toast(err.message, true); busy(e.target, false) }
    });
  });
}

/* ---------- a manager's or agent's view ---------- */
export async function memberTeam({ app, token, nav, setToken }) {
  app.innerHTML = `${nav}<div id="tv"><div class="empty ld">Loading…</div></div>`;
  let r;
  try { r = await T(token, 'mine') } catch (e) { $('#tv').innerHTML = `<div class="empty">${esc(e.message)}</div>`; return }
  const me = r.me, e = r.earnings, p = me.payouts;
  const payCard = !r.paymentsOn ? '<p class="err">Manifest Texas is still switching on payments.</p>'
    : p.ready ? `<p><span class="pill ok">Payouts are on</span></p><p class="small steel">Your cut goes to your bank through Stripe when each sale clears.</p><button class="btn" id="payDash">Open my payout dashboard</button>`
    : `<p class="small steel">Your ${me.cut}% cut is held for you until Stripe can pay you. Stripe needs your name, birthday, the last 4 of your SSN and your bank. It takes about 5 minutes.</p>
       ${p.started ? `<p><span class="pill warn">Almost there</span> <span class="small steel">${p.due ? `Stripe needs ${p.due} more thing${p.due === 1 ? '' : 's'}.` : 'Stripe is checking your info.'}</span></p>` : ''}
       <button class="btn vip block" id="paySetup">${p.started ? 'Finish payout setup' : 'Set up payouts with Stripe'}</button>`;
  $('#tv').innerHTML = `
  <h1>${esc(me.roleName)} for ${esc(r.artist.name)}</h1>
  <p class="steel" style="margin:4px 0 14px">Signed in as ${esc(me.name)}. ${me.cut ? `Your cut: <b>${esc(me.cut)}%</b> of ${esc(r.artist.name)}'s share of every ticket and Keep the show sale. Tips go straight to the artist.` : 'No cut is set for you yet.'} ${me.run ? 'You can run their shows.' : 'You can watch and see sales.'}</p>
  ${r.teams.length > 1 ? `<label class="field" style="max-width:360px"><span>Switch artist</span><select id="sw">${r.teams.map(t => `<option value="${esc(t.id)}" ${t.id === r.artist.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>` : ''}
  <div class="panelgrid">
    <div style="display:grid;gap:14px;align-content:start">
      <div class="card"><h2>Your money</h2>
        <div class="kpis"><div class="kpi"><b>${m0(e.earned)}</b><span>Your cut so far</span></div><div class="kpi"><b>${m0(e.paid)}</b><span>Paid to you</span></div><div class="kpi"><b>${m0(e.owed)}</b><span>Waiting</span></div></div>
        <p class="fine">${e.sales} sale${e.sales === 1 ? '' : 's'} with your cut. Sales in the iPhone app are paid by Manifest Texas each month, after Apple pays out.</p></div>
      <div class="card"><h2>Your sales link</h2>
        <div class="kpis"><div class="kpi"><b>${r.links.clicks}</b><span>Clicks</span></div><div class="kpi"><b>${r.links.tickets}</b><span>Tickets</span></div><div class="kpi"><b>${r.links.vip}</b><span>VIP</span></div></div>
        <label class="field"><span>Channel (every show)</span><div class="copybox"><code>${esc(r.channel)}</code><button class="btn sm" data-c="${esc(r.channel)}">Copy</button></div></label>
        <p class="fine">Fans who open your link and get a ticket within 3 days count as yours.</p></div>
      <div class="card"><h2>Upcoming streams</h2>
        ${r.shows.length ? r.shows.map(s => `<div class="crowdrow small"><div class="grow"><b>${esc(s.title)}</b><div class="muted">${s.status === 'live' ? '<span class="pill live">Live</span> ' : ''}${esc(when(s.startsAt))}</div></div>
          <button class="btn sm" data-c="${esc(s.link)}">Copy link</button><button class="btn sm primary" data-watch="${esc(s.id)}">Watch free</button></div>`).join('') : '<p class="muted small">No streams on the calendar yet.</p>'}
      </div>
    </div>
    <div style="display:grid;gap:14px;align-content:start">
      <div class="card"><h2>Payouts</h2>${payCard}</div>
      <form class="card" id="acct"><h2>Your login</h2>
        <label class="field"><span>Your name</span><input type="text" name="name" maxlength="60" value="${esc(me.name)}"></label>
        <details class="card" style="padding-inline:12px;margin-bottom:12px"><summary>Change password</summary>
          <label class="field"><span>Current password</span><input type="password" name="oldpw" autocomplete="current-password"></label>
          <label class="field"><span>New password</span><input type="password" name="newpw" autocomplete="new-password" minlength="8"></label></details>
        <button class="btn primary block">Save</button><p class="err"></p>
        <p class="fine">To leave the team, ask ${esc(r.artist.name)} or Manifest Texas.</p></form>
    </div>
  </div>`;
  $$('[data-c]').forEach(b => b.addEventListener('click', () => copy(b.dataset.c, 'Sales link copied')));
  $$('[data-watch]').forEach(b => b.addEventListener('click', () => watchFree(token, b.dataset.watch, b)));
  const sw = $('#sw');
  sw && sw.addEventListener('change', async () => { try { const x = await T(token, 'switch', { artist: sw.value }); setToken(x.token); location.hash = '#team'; location.reload() } catch (err) { toast(err.message, true) } });
  const ps = $('#paySetup'), pd = $('#payDash');
  ps && ps.addEventListener('click', async ev => { busy(ev.target, true, 'Opening Stripe…'); try { location.href = (await T(token, 'payouts')).url } catch (err) { toast(err.message, true); busy(ev.target, false) } });
  pd && pd.addEventListener('click', async ev => { busy(ev.target, true); try { location.href = (await T(token, 'paydash')).url } catch (err) { toast(err.message, true); busy(ev.target, false) } });
  $('#acct').addEventListener('submit', async ev => {
    ev.preventDefault(); const f = ev.target, b = f.querySelector('button'); busy(b, true); f.querySelector('.err').textContent = '';
    try {
      if (f.name.value.trim() !== me.name) await T(token, 'name', { name: f.name.value });
      if (f.newpw.value) { const x = await T(token, 'password', { old: f.oldpw.value, new: f.newpw.value }); setToken(x.token); f.oldpw.value = f.newpw.value = '' }
      toast('Saved'); busy(b, false);
    } catch (err) { f.querySelector('.err').textContent = err.message; busy(b, false) }
  });
}

// A free VIP ticket for the artist or their team, opened in a new tab.
export async function watchFree(token, id, btn) {
  const w = window.open('about:blank', '_blank');
  if (btn) busy(btn, true);
  try { const x = await T(token, 'watch', { id }); if (w) w.location.href = x.url; else location.href = x.url }
  catch (err) { if (w) w.close(); toast(err.message, true) }
  if (btn) busy(btn, false);
}

/* ---------- the invite link ---------- */
export async function joinTeam({ app, t, signIn }) {
  app.innerHTML = '<div class="empty">Opening your invite…</div>';
  let r;
  try { r = await api('/api/team', { a: 'peek', t }) } catch (e) { app.innerHTML = `<div class="card" style="max-width:480px;margin:40px auto;text-align:center"><h1>Invite link</h1><p class="steel">${esc(e.message)}</p><a class="btn" href="/studio">Go to the Artist Studio</a></div>`; return }
  app.innerHTML = `<div class="card" style="max-width:480px;margin:24px auto">
    <h1>Join ${esc(r.artist)}'s team</h1>
    <p class="steel" style="margin:6px 0 14px">${esc(r.artist)} added you as <b>${esc(r.role)}</b>${r.cut ? ` with a <b>${esc(r.cut)}%</b> cut of their share` : ''}. You'll watch every stream free, see ticket sales and get your own sales link.</p>
    <form id="jf">
      <label class="field"><span>Your name</span><input type="text" name="name" maxlength="60" value="${esc(r.name)}" required></label>
      <label class="field"><span>Email</span><input type="email" value="${esc(r.email)}" readonly></label>
      <label class="field"><span>${r.hasLogin ? 'Your Manifest Texas Live password' : 'Pick a password'}</span><input type="password" name="pw" autocomplete="${r.hasLogin ? 'current-password' : 'new-password'}" minlength="8" required></label>
      ${r.hasLogin ? '<p class="fine">You already have a team login from another artist. Use the same password.</p>' : ''}
      <button class="btn primary block">Join the team</button><p class="err"></p></form></div>`;
  $('#jf').addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target, b = f.querySelector('button'); busy(b, true);
    try { const x = await api('/api/team', { a: 'join', t, name: f.name.value, password: f.pw.value }); toast(`You're on ${x.artist}'s team`); signIn(x.token, '#team') }
    catch (err) { f.querySelector('.err').textContent = err.message; busy(b, false) }
  });
}
