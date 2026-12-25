// The control room's Channels tab (/admin#djs), on top: who has the most followers and who's rising, picking channels for a special event,
// and the two switches (who can start a channel, emails to followers). Opened by admin.js. Server: api/channels.js.
import { $, api, esc, money, when, toast, busy, modal } from './common.js';
import { ic } from './icons.js';
import { short } from './follow.js';
import { ask } from './sheets.js';

const css = document.createElement('style');
css.textContent = `
#board { display: grid; gap: 16px; } #board > * { min-width: 0; } #board h2 { margin: 0; }
#board .bh { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; } #board .seg { margin: 0; max-width: 100%; } #board .seg button { padding: 9px 13px; font-size: 13.5px; }
.brow { display: grid; grid-template-columns: 30px 44px minmax(0, 1fr) auto; gap: 4px 12px; align-items: center; width: 100%; min-height: 72px; padding: 12px 6px; border: 0; border-top: 1px solid var(--line); background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.brow:first-of-type { border-top: 0; } .brow .rk { font: 400 25px/1 var(--display); color: var(--muted); text-align: center; } .brow:nth-of-type(-n+3) .rk { color: var(--gold); } .brow .avatar { width: 44px; height: 44px; font-size: 19px; } .brow b { font-weight: 600; overflow-wrap: anywhere; } .brow small { display: block; margin-top: 2px; color: var(--steel); font-size: 13px; line-height: 1.4; }
.brow .nm { text-align: right; } .brow .nm b { display: block; font: 400 25px/1 var(--display); color: var(--gold2); } .brow .nm small { white-space: nowrap; } .brow .nm .up { color: var(--ok); }
.brow[aria-pressed] .rk { display: grid; place-items: center; width: 26px; height: 26px; margin: 0 auto; border: 1px solid var(--line2); border-radius: 3px; color: transparent; } .brow[aria-pressed] .rk svg { width: 16px; height: 16px; margin: 0; } .brow[aria-pressed=true] { background: var(--wash); } .brow[aria-pressed=true] .rk { background: var(--gold); border-color: var(--gold); color: var(--vip-ink); }
#board .pickbar { position: sticky; bottom: calc(12px + var(--safe-b, 0px)); z-index: 20; display: flex; align-items: center; gap: 10px; padding: 11px 12px; border: 1px solid var(--gold3); border-radius: var(--r); background: #121110; box-shadow: 0 14px 40px rgba(0,0,0,.6); } #board .pickbar b { flex: 1; min-width: 0; font-weight: 600; }
.evrow { padding: 14px 0; border-top: 1px solid var(--line); } .evrow:first-of-type { border-top: 0; } .evrow b { font-weight: 600; } .evrow small { display: block; color: var(--steel); font-size: 13.5px; margin-top: 2px; } .evrow .who { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 10px; } .evrow .who button { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 6px 12px; border: 1px solid var(--line2); border-radius: var(--r-sm); background: none; color: var(--chrome); font: 500 13.5px/1.3 var(--body); cursor: pointer; } .evrow .who em { font-style: normal; color: var(--muted); } .evrow .who .yes { border-color: rgba(147,215,169,.45); } .evrow .who .yes em { color: var(--ok); } .evrow .who .no { opacity: .65; }
.bnums { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); margin: 14px 0; }`;
document.head.appendChild(css);

const SORT = { followers: ['Most followed', r => r.followers], wk: ['Rising', r => r.wk], crowd: ['Biggest crowds', r => r.crowd], fee: ['Earnings', r => r.gross] };
const NM = { followers: r => [short(r.followers), r.wk > 0 ? `<small class="up">+${r.wk} this week</small>` : '<small>followers</small>'], wk: r => [(r.wk > 0 ? '+' : '') + r.wk, '<small>this week</small>'], crowd: r => [short(r.crowd), '<small>tickets</small>'], fee: r => [money(r.gross), '<small>fans paid</small>'] };
let by = 'followers', all = false;

export async function boardView(box, token) {
  const C = body => api('/api/channels', body, { headers: { authorization: 'Bearer ' + token } }); let d, pick = null;
  box.id = 'board'; box.innerHTML = '<div class="empty ld" style="min-height:220px"></div>';
  try { d = await C({ a: 'board' }) } catch (e) { box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return }
  const avatar = r => `<span class="avatar" style="${r.avatar ? `background-image:url('${esc(r.avatar)}')` : ''}">${r.avatar ? '' : esc((r.name || '?')[0])}</span>`;
  const row = (r, i) => { const [n, s] = NM[by](r), on = pick && pick.has(r.id); return `<button type="button" class="brow" data-ch="${esc(r.id)}" ${pick ? `aria-pressed="${on}"` : ''}><span class="rk">${pick ? ic('check') : i + 1}</span>${avatar(r)}<span style="min-width:0"><b>${esc(r.name)}</b>${r.live ? ' <span class="pill live">Live</span>' : ''}<small>${esc([r.level > 1 ? ['', '', 'Support', 'Headliner'][r.level] : '', r.kind, `${r.streams} show${r.streams === 1 ? '' : 's'}`].filter(Boolean).join(', '))}</small></span><span class="nm"><b>${n}</b>${s}</span></button>` };
  const ST = { sent: 'waiting', yes: 'in', no: 'can’t' };
  function draw() {
    const L = d.rows.slice().sort((a, b) => SORT[by][1](b) - SORT[by][1](a) || b.followers - a.followers || a.name.localeCompare(b.name)), few = all || pick ? L : L.slice(0, 10), inv = d.events.filter(e => e.invites.length), S = d.settings;
    box.innerHTML = `<section class="card"><div class="bh"><h2>${pick ? 'Pick channels' : 'Leaderboard'}</h2>${d.rows.length ? `<button type="button" class="btn sm ${pick ? '' : 'primary'}" data-b="${pick ? 'stop' : 'pick'}">${pick ? 'Cancel' : `${ic('crown')}Plan an event`}</button>` : ''}</div>
        ${d.rows.length > 1 ? `<div style="overflow-x:auto;margin:14px 0 6px"><div class="seg">${Object.entries(SORT).map(([k, [n]]) => `<button type="button" data-by="${k}" class="${by === k ? 'on' : ''}" aria-pressed="${by === k}">${n}</button>`).join('')}</div></div>` : ''}
        ${pick ? '<p class="small steel" style="margin:0 0 6px">Tap the channels you want on a show. They get an invite to say yes or no.</p>' : ''}
        ${few.map(row).join('') || '<p class="muted small" style="margin:12px 0 0">No channels yet. Send people the link below to start theirs.</p>'}${L.length > few.length ? `<button type="button" class="btn block" data-b="all" style="margin-top:10px">Show all ${L.length}</button>` : ''}</section>
      ${pick ? `<div class="pickbar"><b>${pick.size ? `${pick.size} picked` : 'Nobody picked yet'}</b><button type="button" class="btn sm" data-b="top5">Top 5</button><button type="button" class="btn sm primary" data-b="invite" ${pick.size ? '' : 'disabled'}>Invite</button></div>` : ''}
      ${inv.length ? `<section class="card"><h2>Event invites</h2>${inv.map(e => `<div class="evrow" data-ev="${esc(e.id)}"><b>${esc(e.title)}</b><small>${esc([e.when, e.venue].filter(Boolean).join(', '))}, ${e.invites.filter(v => v.st === 'yes').length} of ${e.invites.length} in</small><div class="who">${e.invites.map(v => `<button type="button" class="${v.st}" data-un="${esc(v.id)}" data-n="${esc(v.name)}">${esc(v.name)}<em>${ST[v.st] || ''}</em></button>`).join('')}</div></div>`).join('')}</section>` : ''}
      <section class="card"><h2>Who can start a channel</h2><p class="small steel" style="margin:8px 0 12px">${S.open ? 'Right now anyone who signs up can go live straight away.' : 'Right now you say yes to each new channel first.'} Every live stream costs you money at Mux (about $1.50 to $1.90 an hour), whoever is streaming. The Money page shows what it adds up to.</p>
        <div class="seg"><button type="button" data-open="0" class="${S.open ? '' : 'on'}" aria-pressed="${!S.open}">I approve each one</button><button type="button" data-open="1" class="${S.open ? 'on' : ''}" aria-pressed="${S.open}">Open to anyone</button></div>
        <form id="mailF" style="margin-top:20px;padding-top:16px;border-top:1px solid var(--line)"><h3 style="margin:0 0 4px">Email followers when a channel goes live</h3><p class="small steel" style="margin:0 0 12px">${S.wantMail ? 'On. One email per show, to people who follow that channel.' : 'Off. Followers who turned on phone alerts still get those.'}${S.mailReady ? '' : ' Email sending isn’t connected yet.'}</p>
          <label class="field"><span>Mailing address at the bottom of each email</span><input type="text" name="addr" maxlength="200" value="${esc(S.addr)}" placeholder="Business name, street or PO box, city, state, ZIP" autocomplete="street-address"><small>US email law asks for one. A PO box is fine.</small></label>
          <button class="btn sm ${S.wantMail ? '' : 'primary'}">${S.wantMail ? 'Turn off' : 'Turn on'}</button></form></section>`;
  }
  const put = r => { if (r && r.rows) { d = r; draw() } };
  function open(r) {
    modal(`<div class="chtop" style="margin-top:0">${avatar(r)}<div><h2>${esc(r.name)}</h2><p>${esc([r.kind, r.city].filter(Boolean).join(', '))}</p></div></div>
      <div class="kpis bnums">${[[r.followers, 'followers'], [(r.wk > 0 ? '+' : '') + r.wk, 'this week'], [(r.mo > 0 ? '+' : '') + r.mo, '30 days'], [r.streams, 'shows'], [r.crowd, 'tickets'], [money(r.gross), 'fans paid']].map(([n, l]) => `<div class="kpi"><b>${n}</b><span>${l}</span></div>`).join('')}</div>${r.last ? `<p class="small steel">Last show ${esc(when(r.last, { noTime: true }))}</p>` : ''}
      <div style="display:grid;gap:10px"><button type="button" class="btn primary block" data-iv>Invite to an event</button><a class="btn block" href="/artist/${encodeURIComponent(r.handle)}" target="_blank" rel="noopener">Open their channel</a></div>`, { onOpen: (sh, close) => sh.querySelector('[data-iv]').addEventListener('click', () => { close(); invite([r.id]) }) });
  }
  function invite(ids) {
    const names = ids.map(id => (d.rows.find(r => r.id === id) || {}).name).filter(Boolean), E = d.events;
    modal(`<h2>Invite ${names.length === 1 ? esc(names[0]) : `${names.length} channels`}</h2><p class="steel small" style="margin:6px 0 14px">${esc(names.join(', '))}</p>${E.length ? `<form id="evf"><label class="field"><span>Which show</span><select name="show">${E.map(s => `<option value="${esc(s.id)}">${esc(s.title)}, ${esc(when(s.startsAt, { noTime: true }))}</option>`).join('')}</select></label>
      <label class="field"><span>A note (optional)</span><textarea name="note" maxlength="400" rows="3" placeholder="What the night is, their set time, what they get"></textarea></label><button class="btn primary block">Send invite${names.length === 1 ? '' : 's'}</button><p class="err" role="alert"></p>
      <p class="fine" style="margin:8px 0 0">They see it in their Studio${d.settings.mailReady ? ' and get an email' : ''}. A yes puts them on the lineup and opens their booth in the green room.</p></form>` : '<p>You don’t have a show coming up yet. Make one first, then invite them to it.</p>'}<button type="button" class="btn block" data-new style="margin-top:10px">${ic('plus')}Make a new show</button>`, {
      onOpen: (sh, close) => {
        sh.querySelector('[data-new]').addEventListener('click', () => { close(); location.hash = '#edit/new' }); const f = sh.querySelector('#evf'); if (!f) return;
        f.addEventListener('submit', async e => { e.preventDefault(); const b = f.querySelector('button'); busy(b, true, 'Sending…'); try { const r = await C({ a: 'invite', show: f.show.value, ids, note: f.note.value }); pick = null; close(); put(r); toast(r.sent ? `Invited ${r.names.join(', ')}` : 'They already have an invite to that one.') } catch (x) { f.querySelector('.err').textContent = x.message; busy(b, false) } });
      }
    });
  }
  box.addEventListener('click', async e => {
    const b = e.target.closest('[data-b],[data-by],[data-ch],[data-open],[data-un]'); if (!b) return;
    if (b.dataset.by) { by = b.dataset.by; return draw() }
    if (b.dataset.ch) { if (!pick) return open(d.rows.find(r => r.id === b.dataset.ch)); pick.has(b.dataset.ch) ? pick.delete(b.dataset.ch) : pick.add(b.dataset.ch); return draw() }
    if (b.dataset.open !== undefined) {
      const on = b.dataset.open === '1'; if (on === d.settings.open) return; if (on && !(await ask({ title: 'Open channels to anyone?', text: 'New sign-ups can go live right away, without you seeing them first. You can still pause any channel, and switch this back any time.', yes: 'Open it up', no: 'Keep approving' }))) return;
      busy(b, true); try { put(await C({ a: 'settings', open: on })); toast(on ? 'Anyone can start a channel now.' : 'You approve each new channel again.') } catch (x) { toast(x.message, true); draw() } return;
    }
    if (b.dataset.un) { if (!(await ask({ title: `Take back ${b.dataset.n}’s invite?`, text: 'If they said yes, they come off the lineup and their booth closes.', yes: 'Take it back', no: 'Leave it', kind: 'quiet' }))) return; busy(b, true); try { put(await C({ a: 'uninvite', show: b.closest('[data-ev]').dataset.ev, id: b.dataset.un })); toast('Invite taken back') } catch (x) { toast(x.message, true); draw() } return }
    const x = b.dataset.b; if (x === 'all') { all = true; return draw() } if (x === 'pick') { pick = new Set(); return draw() } if (x === 'stop') { pick = null; return draw() }
    if (x === 'top5') { d.rows.slice().sort((p, q) => SORT[by][1](q) - SORT[by][1](p) || q.followers - p.followers).slice(0, 5).forEach(r => pick.add(r.id)); return draw() } if (x === 'invite') return invite([...pick]);
  });
  box.addEventListener('submit', async e => { if (e.target.id !== 'mailF') return; e.preventDefault(); const b = e.target.querySelector('button'); busy(b, true); try { put(await C({ a: 'settings', mail: !d.settings.wantMail, addr: e.target.addr.value })); toast(d.settings.wantMail ? 'Followers get an email when a channel goes live.' : 'Follower emails are off.') } catch (x) { toast(x.message, true); busy(b, false) } });
  draw();
}
