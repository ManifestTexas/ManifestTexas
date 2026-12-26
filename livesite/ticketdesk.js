// Everyone with a ticket to a show (/admin#tickets/ID, and the Studio's own shows): who they are, how they got it, and what he can do about it with one
// hand at the door: find a name, send the ticket again, cancel it, let somebody back in, put a person on the list by email. An artist and their team see
// first names only. Also the shows deleted lately, which can come back. The server is api/admin.js (tickets, resend, revoke, letin, guest) and lib/holders.js.
import { $, esc, money, toast, modal, busy, copy } from './common.js';
import { ic } from './icons.js';
import { menu, plural, DOTS } from './sheets.js';
import { nameOf } from './needs.js';

const day = t => new Date(t).toLocaleDateString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric' });
export function saveFile(name, csv) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = name.replace(/[^\p{L}\p{N} ._-]/gu, '').trim() + '.csv'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000) }
// a question with something to fill in or tick. Resolves to the answers, or null for every way out but yes
export const askFor = ({ title, html = '', yes, no = 'Never mind', quiet }) => new Promise(res => {
  let out = null;
  modal(`<h2>${esc(title)}</h2><form>${html}<div class="acts"><button class="btn ${quiet ? '' : 'primary'}">${esc(yes)}</button><button type="button" class="btn quiet" data-close>${esc(no)}</button></div></form>`, {
    onOpen: (sh, close) => sh.querySelector('form').addEventListener('submit', e => { e.preventDefault(); out = Object.fromEntries(new FormData(e.target)); close() }), onClose: () => res(out)
  });
});
const tick = (name, t, on = true) => `<label class="check"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}> <span>${t}</span></label>`;

const how = (r, DJ) => r.wait ? `${r.from ? esc(r.from) : 'A friend'} bought it for a friend, who hasn’t opened it yet` : r.to ? `Given to ${esc(r.to)}` : {
  paid: r.paid ? `Bought it for ${money(r.paid)}` : r.back ? 'Refunded' : 'Bought it', friend: `${r.from ? esc(r.from) : 'A friend'} bought it for them`, guest: r.note || r.from ? `Guest list, ${esc(r.note || r.from)}` : 'You put them on the list',
  free: 'Free ticket', gift: 'A gift', member: 'Channel member', keep: 'Kept the show'
}[r.how] || 'Free ticket';

export async function ticketsPage({ app, nav, A, id, DJ, run, add }) {
  let show = null, T = null, q = '', f = '', n = 60, turn = 0;
  app.innerHTML = `${nav}<div class="crbar"><button type="button" class="crback" data-go="#show/${esc(id)}">${ic('up')}Back to the show</button></div><div class="pagehead"><h1>Tickets</h1>${DJ || !run ? '' : `<button type="button" class="btn primary" id="tkAdd">${ic('plus')}Add a guest</button>`}<p id="tkSum"></p></div>
    <div id="tkTop"></div><div id="tkRows"><div class="empty ld" style="min-height:220px"></div></div><div id="tkEnd"></div>`;
  const alive = () => app.contains(top) && location.hash.startsWith('#tickets/' + id), top = $('#tkTop');
  async function load() {
    const me = ++turn; const r = await A('tickets', { id, q, f, n }); if (me !== turn || !alive()) return; T = r; draw();
  }
  const cap = r => r.n || (r.e ? r.e.split('@')[0] : 'A friend’s ticket');
  const row = (r, i) => `<div class="ln${r.off ? ' off' : ''}"><div class="g"><b>${esc(cap(r))}</b>${r.here ? '<span class="pill ok">Watching</span>' : ''}${r.off ? `<span class="pill">${r.to ? 'Given away' : 'Canceled'}</span>` : ''}${r.e && r.n ? `<small>${esc(r.e)}</small>` : ''}<small>${how(r, DJ)}${r.at ? `, ${day(r.at)}` : ''}${r.back && r.paid ? `, ${money(r.back)} refunded` : ''}</small></div>${DJ || !run || (r.off && r.to) ? '' : `<button type="button" class="btn ic1" data-tk="${i}" aria-haspopup="menu" aria-expanded="false" aria-label="More for ${esc(cap(r))}">${DOTS}</button>`}</div>`;
  function draw() {
    const sold = T.paid && T.free ? `, ${T.paid.toLocaleString('en-US')} bought and ${T.free.toLocaleString('en-US')} free` : '';
    $('#tkSum').textContent = T.n ? `${plural(T.n, 'ticket')}${sold}${T.here ? `. ${T.here} watching now` : ''}.` : 'Nobody has a ticket yet.';
    if (!top.dataset.on) {
      top.dataset.on = 1;
      top.innerHTML = `${T.n + T.off > 6 ? `<label class="field tkq"><span>Find someone</span><input type="search" id="tkQ" placeholder="${DJ ? 'A first name' : 'A name or an email'}" autocapitalize="off" autocomplete="off" spellcheck="false" enterkeyhint="search"></label>` : ''}<div class="chips" id="tkF"></div>`;
      let t = null; const i = $('#tkQ'); if (i) i.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { q = i.value; n = 60; load().catch(bad) }, 280) });
    }
    const F = [['', 'Everyone', T.n], ['paid', 'Bought', T.paid], ['free', 'Free', T.free], ['off', 'Canceled', T.off]].filter(([k, , c]) => !k || c); $('#tkF').innerHTML = F.length > 2 || T.off ? F.map(([k, t, c]) => `<button type="button" data-f="${k}" class="${f === k ? 'on' : ''}" aria-pressed="${f === k}">${t} ${c.toLocaleString('en-US')}</button>`).join('') : '';
    $('#tkRows').innerHTML = T.rows.length ? `<div class="lns">${T.rows.map(row).join('')}</div>` : `<div class="empty">${q ? `Nobody called “${esc(q)}” has a ticket.` : f ? 'Nobody here.' : 'As soon as someone gets a ticket, they’re here.'}</div>`;
    $('#tkEnd').innerHTML = `${T.found > T.rows.length ? `<button type="button" class="btn block" data-morerows>Show ${T.found - T.rows.length > 200 ? 'more' : `the other ${T.found - T.rows.length}`}</button>` : ''}${!DJ && T.n + T.off ? `<button type="button" class="btn quiet" data-file style="margin-top:14px">${ic('upload')}Save the list as a file</button>` : ''}${DJ && T.n ? '<p class="fine" style="margin-top:16px">First names only. Fans’ emails stay with Manifest.</p>' : ''}`;
  }
  const bad = e => { if (alive()) { if (T) toast(e.message, true); else $('#tkRows').innerHTML = `<div class="empty">${esc(e.message)}<br><button type="button" class="btn" data-again style="margin-top:14px">Try again</button></div>` } };
  const sent = (r, ok) => ok ? toast(ok) : copy(r.link, 'The email couldn’t go out. Their ticket link is copied, so text it to them.');
  async function addOne() {
    const v = await askFor({ title: 'Add a guest', yes: 'Add them', html: `<p class="steel">A free ticket for one person. It works on any phone or computer.</p><label class="field"><span>Their email</span><input type="email" name="email" required maxlength="254" autocomplete="off" autocapitalize="off" spellcheck="false"></label><label class="field"><span>Their name</span><input type="text" name="name" maxlength="40" autocomplete="off"></label>${T && !T.mail ? '<p class="fine">Email isn’t set up yet, so you get their link to send them.</p>' : tick('tell', 'Email them their ticket')}` }); if (!v) return;
    try {
      const r = await A('guest', { id, email: v.email, name: v.name, tell: !!v.tell }), who = r.n || r.e; q = ''; f = ''; const i = $('#tkQ'); if (i) i.value = ''; await load().catch(() => 0);
      if (r.had) { const again = await askFor({ title: `${who} already has a ticket`, html: '<p class="steel">Want to send it again?</p>', yes: 'Send it again', no: 'No need' }); if (again) await resend(r.e, who) } else if (v.tell) sent(r, r.mailed ? `${who} is on the list, and the ticket is in their email` : ''); else copy(r.link, `${who} is on the list. Their ticket link is copied.`);
    } catch (e) { toast(e.message, true) }
  }
  async function resend(e, who) { try { const r = await A('resend', { id, email: e }); sent(r, r.mailed ? `Sent to ${e}` : '') } catch (x) { toast(x.message, true) } }
  async function cancel(r) {
    const paid = r.paid > 0, v = await askFor({ title: `Cancel ${cap(r)}’s ticket?`, quiet: 1, yes: 'Cancel the ticket', no: 'Keep it', html: `<p class="steel">Their link stops working right away${r.here ? ', and they’re watching right now' : ''}. ${paid ? `They paid ${money(r.paid)}, and this doesn’t give it back: refund it in Stripe.` : ''} You can let them back in later.</p>${T.mail ? tick('tell', 'Email them that it’s canceled', false) : ''}` }); if (!v) return;
    try { const x = await A('revoke', { id, email: r.e, tell: !!v.tell }); await load(); toast(x.mailed ? 'Canceled, and they got an email' : v.tell ? 'Canceled. The email couldn’t go out.' : 'Canceled. They haven’t been told.') } catch (e) { toast(e.message, true) }
  }
  async function back(r) {
    const v = await askFor({ title: `Let ${cap(r)} back in?`, yes: 'Let them in', html: `<p class="steel">The ticket they have works again.</p>${T.mail ? tick('tell', 'Email it to them again') : ''}` }); if (!v) return;
    try { const x = await A('letin', { id, email: r.e, tell: !!v.tell }); await load(); if (v.tell) sent(x, x.mailed ? `${cap(r)} is back in, and the ticket is in their email` : ''); else toast(`${cap(r)} is back in`) } catch (e) { toast(e.message, true) }
  }
  app.querySelector('.pagehead').parentNode.addEventListener('click', async e => {
    if (!alive()) return; const b = e.target.closest('[data-f],[data-tk],[data-morerows],[data-file]'); if (!b || !T) return;
    if (b.dataset.f !== undefined) { f = b.dataset.f; n = 60; return load().catch(bad) }
    if (b.dataset.morerows !== undefined) { n = 500; busy(b, true); return load().catch(bad) }
    if (b.dataset.file !== undefined) { busy(b, true); try { const { csv } = await A('tickets', { id, csv: 1 }); if (!show) show = ((await A('shows')).shows || []).find(s => s.id === id); saveFile(`${show ? nameOf(show, DJ) : 'Show'} tickets`, csv) } catch (x) { toast(x.message, true) } return busy(b, false) }
    const r = T.rows[+b.dataset.tk]; if (!r) return;
    if (r.wait) return menu(b, [{ i: 'link', t: 'Copy their ticket link', s: `For whoever ${r.from || 'they'} bought it for`, on: async () => { try { show ||= ((await A('shows')).shows || []).find(s => s.id === id); copy(`${location.origin}/watch/${show.slug}?code=${encodeURIComponent(r.code)}`, 'Ticket link copied') } catch (x) { toast(x.message, true) } } }], { title: 'A friend’s ticket' });
    menu(b, r.off ? [{ i: 'open', t: 'Let them back in', on: () => back(r) }] : [
      T.mail && { i: 'mail', t: 'Send their ticket again', s: r.e, on: () => resend(r.e, cap(r)) },
      { i: 'link', t: 'Copy their ticket link', s: 'It lets one person in, so only send it to them', on: async () => { try { copy((await A('resend', { id, email: r.e, mail: false })).link, 'Ticket link copied') } catch (x) { toast(x.message, true) } } }, '-',
      { i: 'ban', t: 'Cancel their ticket', on: () => cancel(r) }], { title: cap(r) });
  });
  const b0 = $('#tkAdd'); if (b0) b0.addEventListener('click', addOne);
  await load().catch(bad); if (add && alive() && !DJ && run) { history.replaceState(history.state, '', location.pathname + location.search + '#tickets/' + id); addOne() }
}

/* ---------- shows deleted in the last 60 days ---------- */
export function deletedShows({ A, gone, back }) {
  modal(`<h2>Deleted shows</h2><p class="steel">Their sales are still in Money and Analytics. For 60 days you can bring one back as it was, with its tickets.</p><div class="lns" style="margin-top:14px">${gone.map(g => `<div class="ln"><div class="g"><b>${esc(g.name)}</b><small>${esc([g.startsAt ? day(g.startsAt) : '', `deleted ${day(g.at)}`].filter(Boolean).join(', '))}</small></div><button type="button" class="btn sm" data-bk="${esc(g.id)}">Bring it back</button></div>`).join('')}</div><p class="err" role="alert"></p>`, {
    onOpen: (sh, close) => sh.addEventListener('click', async e => { const b = e.target.closest('[data-bk]'); if (!b) return; busy(b, true); try { const r = await A('bringback', { id: b.dataset.bk }); close(); setTimeout(() => back(r), 60) } catch (x) { sh.querySelector('.err').textContent = x.message; busy(b, false) } })
  });
}
