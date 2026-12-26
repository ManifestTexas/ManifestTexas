// The studio's Earn page (/studio#me): payouts first (nothing can be sold without them) or what's ready to cash out, then the channel's level, every way
// it gets paid stacked in layers, monthly members, sponsor money, and how each show did. Server: api/pay.js, and api/admin.js for the payout setup.
import { api, esc, money, when, toast, busy } from './common.js';
import { ic } from './icons.js';
import { ask, plural } from './sheets.js';

const n = v => (+v || 0).toLocaleString('en-US'), pct = v => +(+v).toFixed(1) + '%', m0 = c => c ? money(c) : '$0';
const NEED = 'Stripe asks for your name, birthday, the last 4 of your SSN and your bank. It takes about 5 minutes. Payouts go to US bank accounts for now.';

export async function earnPage({ app, nav, token, me, A }) {
  const p = me.payouts;
  app.innerHTML = `${nav}<div class="pagehead"><h1>Earn</h1></div>${!me.paymentsOn ? '<p class="sub">Manifest is still switching on card payments. Check back soon.</p>'
    : p.ready ? '<div data-cash></div>'
      : `<section class="first"><h2>${p.started ? 'Almost there' : 'Turn on payouts first'}</h2><p class="sub">${p.started ? `${p.due ? `Stripe needs ${plural(p.due, 'more thing')} from you.` : 'Stripe is checking your info.'} Until it’s done, nobody can buy a ticket or tip.` : `Nobody can buy a ticket or tip until your payouts are on. ${NEED}`}</p><button type="button" class="btn primary block" id="paySetup">${p.started ? 'Finish the setup' : 'Set up payouts'}</button></section>`}
    <div data-earn></div>`;
  const b = app.querySelector('#paySetup'); if (b) b.addEventListener('click', async () => { busy(b, true, 'Opening Stripe…'); try { location.href = (await A('payouts')).url } catch (e) { toast(e.message, true); busy(b, false) } });
  const cash = app.querySelector('[data-cash]'); if (cash) import('./cashout.js').then(m => m.studioCash(cash, token)).catch(e => console.error(e));
  await earnView(app.querySelector('[data-earn]'), token, me.dj, A && p.ready ? async btn => { busy(btn, true, 'Opening Stripe…'); try { location.href = (await A('payoutlogin')).url } catch (e) { toast(e.message, true); busy(btn, false) } } : null);
}

export async function earnView(box, token, d, dash) {
  const P = b => api('/api/pay', b, { headers: { authorization: 'Bearer ' + token } }); let r;
  box.id = 'earn'; box.innerHTML = '<div class="empty ld" style="min-height:260px;margin-top:30px"></div>';
  try { r = await P({ a: 'earn' }) } catch (e) { box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return }
  const lay = (i, t, s, amt, sub = '', cls = '', more = '') => `<div class="ln lay ${cls}">${ic(i)}<div class="g"><b>${t}</b><small>${s}</small>${more}</div>${amt ? `<span class="amt">${amt}${sub ? `<small>${sub}</small>` : ''}</span>` : ''}</div>`;
  function draw() {
    const nx = r.next, goal = (have, want, w) => `<div><span>${w}</span><span class="steel">${n(Math.min(have, want))} of ${n(want)}</span><i style="--v:${want ? Math.min(100, have / want * 100) : 100}%"></i></div>`, spOpen = r.level > 1, sp = r.sponsors.reduce((t, x) => t + x.amount, 0), total = r.earned.total + r.sponsors.filter(x => x.paid).reduce((t, x) => t + x.amount, 0);
    box.innerHTML = `<section class="sec"><div class="lv"><div><p class="lbl">Your level</p><b class="big">${esc(r.tag)}</b></div><div><b class="big">${pct(r.keep)}</b><p>of sales is yours</p></div></div>
        <div class="steps3">${r.names.map((x, i) => `<span class="${r.level >= i + 1 ? 'on' : ''}"><b>${x}</b>keep ${pct(r.keeps[i])}</span>`).join('')}</div>
        ${r.soon ? `<p class="sub"><b>From ${esc(r.soon.day)}</b> you keep ${pct(r.soon.keep)} of new ticket and replay sales${r.soon.tipKeep !== r.soon.keep ? `, and ${pct(r.soon.tipKeep)} of tips` : ' and tips'}${r.join.on ? `, and ${pct(r.soon.memKeep)} of new memberships` : ''}. We emailed you about it.</p>` : ''}
        ${r.own ? '<p class="sub">You have your own deal with Manifest, so your share stays the same at every level.</p>' : ''}
        ${nx ? r.ready ? `<p class="sub">You’ve hit the numbers for ${esc(nx.name)}. Manifest checks and moves you up.</p>` : `<div class="goal">${goal(r.followers, nx.followers, `Followers to ${esc(nx.name)}`)}${goal(r.shows_done, nx.shows, 'Shows of 15 minutes or more')}</div>` : r.own ? '' : '<p class="sub">You’re at the top: the best split, and top billing across the site.</p>'}</section>
      <section class="sec"><h2>How you get paid</h2>${total ? `<p class="sub" style="margin-top:0">So far you’ve earned <b>${m0(total)}</b>${r.join.n ? ', plus members' : ''}.</p>` : ''}<div class="lns">
        ${lay('ticket', 'Tickets', `You keep ${pct(r.keep)} of the price you set.${r.ff ? ' Fans pay a small streaming fee on top, not out of your share.' : ''}`, m0(r.earned.tickets))}
        ${lay('tip', 'Tips', `You keep ${pct(r.tipKeep)}. On for every show, free ones too.`, m0(r.earned.tips))}
        ${lay('keep', 'Replays', `Fans pay to keep the show after it ends. You keep ${pct(r.keep)}.`, m0(r.earned.keeps))}
        ${lay('crown', 'Members', r.join.on ? `Fans pay ${money(r.join.price)} every month. You keep ${pct(r.memKeep)}.` : `Fans pay you every month and get your regular shows free. You keep ${pct(r.memKeep)}.`, r.join.on ? m0(r.join.mo) : '', r.join.on ? `a month, ${plural(r.join.n, 'member')}` : '', '', r.payouts ? `<form id="jo"><label class="field"><span>Price a month</span><span class="pre"><i>$</i><input type="number" name="price" min="3" max="50" step="1" inputmode="numeric" value="${r.join.price / 100}"></span></label><button class="btn sm${r.join.on ? '' : ' primary'}" name="go" value="save">${r.join.on ? 'Save' : 'Turn on'}</button>${r.join.on ? '<button class="btn sm quiet" name="go" value="off">Turn off</button>' : ''}</form>` : '<small class="hot">Opens once your payouts are on</small>')}
        ${lay('deal', 'Sponsor money', spOpen ? `${pct(r.pool)} of what sponsors pay is shared by minutes watched.${r.sponsors.length ? '' : ' Nothing to share yet.'}` : `Opens at Support: ${pct(r.pool)} of what sponsors pay is shared by minutes watched.`, spOpen ? m0(sp) : '', '', spOpen ? '' : 'no', r.sponsors.map(x => `<small>${esc(x.name)}: ${m0(x.amount)}${x.paid ? ', paid' : x.over ? ', on the way' : ` so far, ends ${new Date(x.to + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`}</small>`).join(''))}</div>
        <p class="fine" style="margin-top:14px">Card fees come out of Manifest’s side. Your team’s cuts come out of tickets and replays, never tips or memberships.</p>${dash ? '<button type="button" class="btn" id="payDash" style="margin-top:14px">Open my payout dashboard</button>' : ''}</section>
      ${r.shows.length ? `<section class="sec"><h2>How your shows did</h2>${r.shows.map(s => `<div class="sh"><span class="n">${esc(s.title)}</span><small>${s.status === 'live' ? 'Live now' : esc(when(s.startsAt, { noTime: true }))}</small><div class="nums"><span><b>${m0(s.share)}</b>your share</span><span><b>${n(s.got)}</b>got a ticket</span><span><b>${n(s.visits)}</b>opened the page</span>${s.status === 'scheduled' ? '' : `<span><b>${n(s.watched)}</b>watched live</span><span><b>${n(s.avg)} min</b>average watch</span><span><b>${n(s.peak)}</b>at the peak</span>`}</div></div>`).join('')}<p class="fine" style="margin-top:14px">Page opens and minutes watched count from December 23, 2026.</p></section>` : ''}`;
  }
  box.addEventListener('click', e => { const b = e.target.closest('#payDash'); if (b && dash) dash(b) });
  box.addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target; if (f.id !== 'jo') return; const b = e.submitter, off = b && b.value === 'off';
    if (off && !(await ask({ title: 'Turn off memberships?', text: r.join.n ? `New people can’t join. Your ${plural(r.join.n, 'member')} ${r.join.n === 1 ? 'stays' : 'stay'} until they cancel.` : 'New people can’t join until you turn it back on.', yes: 'Turn it off', no: 'Keep it on', kind: 'quiet' }))) return;
    busy(b, true); try { r = await P({ a: 'setjoin', on: !off, price: Math.round(+f.price.value * 100) }); draw(); toast(off ? 'New memberships are closed' : 'Members can join from your channel page') } catch (x) { toast(x.message, true); busy(b, false) }
  });
  draw();
}
