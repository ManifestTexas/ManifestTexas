// The control room's Money page (/admin#money): what came in and what it cost this month, how close that is to paying for itself, streams left running,
// who's ready for the next level, sponsor money, and every rate that decides who keeps what. Opened by admin.js. Server: api/pay.js.
import { $, api, esc, money, toast, busy, modal } from './common.js';
import { ic } from './icons.js';
import { ask, plural, list } from './sheets.js';

const cents = c => (c < 0 ? '−' : '') + '$' + (Math.abs(c) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), pct = v => +(+v).toFixed(1) + '%', card = c => c > 0 ? Math.round(c * .029) + 30 : 0;
const day = s => new Date(s + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), n0 = v => (+v || 0).toLocaleString('en-US');
const hrs = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 60 ? `${Math.max(1, m)} min` : `${Math.floor(m / 60)} h ${m % 60} min` };
const L3 = ['Opener', 'Support', 'Headliner'];

export async function moneyView(box, token) {
  const P = b => api('/api/pay', b, { headers: { authorization: 'Bearer ' + token }, timeout: 45000 }); let d;
  box.id = 'mny'; box.innerHTML = '<div class="empty ld" style="min-height:320px"></div>';
  try { d = await P({ a: 'money' }) } catch (e) { box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return }
  const month = () => new Date(d.month + '-15T12:00:00').toLocaleDateString('en-US', { month: 'long' }), total = L => L.reduce((t, r) => t + r[1], 0);
  const sums = (rows, tot) => `<dl class="sums"><div class="tot"><dt>${tot}</dt><dd>${cents(total(rows))}</dd></div>${rows.filter(r => r[1]).map(([n, v, s]) => `<div><dt>${esc(n)}${s ? `<small>${esc(s)}</small>` : ''}</dt><dd>${cents(v)}</dd></div>`).join('')}</dl>`;
  function example(c) {   // what a $10 ticket turns into at each level
    const f = c.ff.on ? Math.round(1000 * c.ff.pct / 100) + +c.ff.flat : 0, keep = p => Math.round(1000 * p / 100) + f - card(1000 + f);
    return `On a $10 ticket the fan pays <b>${cents(1000 + f)}</b>. After the card fee you keep <b>${cents(keep(c.cuts[0]))}</b> on an Opener, <b>${cents(keep(c.cuts[1]))}</b> on Support and <b>${cents(keep(c.cuts[2]))}</b> on a Headliner.${keep(c.cuts[2]) < 0 ? ' <b>That loses money at the top.</b>' : ''}`;
  }
  const unit = (label, attr, sign, more = '') => `<label class="field"><span>${label}</span><span class="pre end"><input type="number" ${attr}><i>${sign}</i></span>${more}</label>`;
  function draw() {
    const c = d.conf, up = d.net >= 0, ready = d.rows.filter(r => r.ready), off = d.run.filter(r => !r.on), on = d.run.filter(r => r.on), open = box.querySelector('#rates') && box.querySelector('#rates').closest('details').open;
    box.innerHTML = `
      ${off.map(r => `<section class="first" data-run="${esc(r.id)}"><h2>${esc(r.name)} is streaming to nothing</h2><p class="sub">${r.since ? `On for ${hrs(r.since)} with no show, practice or soundcheck. ` : ''}It can cost you up to ${cents(d.hour)} an hour.${r.ok ? ' You said to leave it on.' : ' It stops by itself after 3 hours.'}</p><div class="acts2"><button type="button" class="btn" data-m="stop">Stop it</button>${r.ok ? '' : '<button type="button" class="btn quiet" data-m="keepon">Leave it on</button>'}</div></section>`).join('')}
      <section class="net"><p class="lbl">${esc(month())} so far</p><b class="big${up ? '' : ' dn'}">${cents(d.net)}</b><p class="sub">${up ? 'The site is paying for itself this month.' : d.need != null ? `About ${plural(d.need, 'more ticket')} at ${money(d.price)} on an artist’s show covers it.` : ''} ${on.length ? `Streaming now: ${esc([...new Set(on.map(r => r.name))].join(', '))}.` : ''}</p></section>
      <div class="io">${sums(d.in, 'Came in')}${sums(d.out, 'Went out')}</div>
      ${d.by.length ? `<details class="fold"><summary>What streaming cost, by channel</summary><div class="in"><dl class="sums">${d.by.map(x => `<div><dt>${esc(x.name)}<small>${(x.min / 60).toFixed(1)} hours</small></dt><dd>${cents(x.c)}</dd></div>`).join('')}</dl></div></details>` : ''}
      <p class="fine" style="margin-top:14px">Streaming costs come from Mux at its list prices, before any credits. Card and payout fees use Stripe’s standard rates. The exact bills are in Stripe and Mux.</p>
      ${d.miss.length ? `<section class="sec"><h2>Refunds to look at</h2><div class="lns">${d.miss.map(m => `<div class="ln"><div class="g"><b>${cents(m.amount)} is still with ${esc(m.name)}</b><small>A fan was refunded, but Stripe couldn’t take the artist’s share back: ${esc(m.err)}</small></div></div>`).join('')}</div><p class="fine" style="margin-top:12px">In Stripe, open that payment and reverse its transfer, or settle it with the artist.</p></section>` : ''}
      <section class="sec"><h2>Channels and their level</h2><p class="sub" style="margin:-6px 0 14px">Channels keep more as they grow. You say yes to each move up.</p><div class="lns">
        ${ready.map(r => `<div class="ln" data-ch="${esc(r.id)}"><div class="g"><b>${esc(r.name)} is ready for ${esc(r.next.name)}</b><small class="hot">${n0(r.followers)} followers, ${plural(r.shows, 'show')}. Would keep ${pct(r.next.keep)}.</small></div><button type="button" class="btn sm primary" data-m="up">Move up</button></div>`).join('')}
        ${d.rows.length ? d.rows.slice().sort((a, b) => b.level - a.level || b.followers - a.followers).map(r => `<div class="ln" data-ch="${esc(r.id)}"><div class="g"><b>${esc(r.name)}</b><small>${esc(r.tag)}, keeps ${pct(100 - (r.own != null ? r.own : c.cuts[r.level - 1]))}${r.own != null ? ', their own deal' : ''}</small>${r.next && !r.ready ? `<small>${n0(r.followers)} of ${n0(r.next.followers)} followers, ${r.shows} of ${r.next.shows} shows to ${esc(r.next.name)}</small>` : ''}</div><button type="button" class="btn sm" data-m="deal1">Change</button></div>`).join('') : '<p class="sub">No channels yet.</p>'}</div></section>
      <section class="sec"><h2>Sponsor money</h2><p class="sub" style="margin:-6px 0 14px">Add what a sponsor pays you and the days it covers. ${pct(c.pool)} goes to the Support and Headliner channels that streamed on those days, by how many minutes people watched. You keep the rest.</p><div class="lns">
        ${d.deals.map(x => { const left = x.rows.filter(r => !r.paid && r.amount >= 100), paid = x.rows.some(r => r.paid); return `<div class="ln" data-deal="${esc(x.id)}"><div class="g"><b>${esc(x.name)}, ${cents(x.amount)}</b><small>${day(x.from)} to ${day(x.to)}, ${cents(x.pot)} for channels</small>${x.rows.length ? x.rows.map(r => `<small>${esc(r.name)}: ${cents(r.amount)} for ${n0(r.min)} min${r.paid ? ', paid' : r.ready ? '' : ', payouts not set up'}</small>`).join('') : `<small>${x.over ? 'Nobody at Support or Headliner streamed on those days.' : 'Nobody has streamed for it yet.'}</small>`}</div>${left.length && x.over ? '<button type="button" class="btn sm primary" data-m="paydeal">Pay them</button>' : ''}${paid ? '' : '<button type="button" class="btn sm quiet" data-m="undeal">Remove</button>'}</div>` }).join('')}</div>
        <button type="button" class="btn" data-m="adddeal" style="margin-top:16px">${ic('plus')}Add a sponsor deal</button></section>
      <details class="fold" style="margin-top:38px"${open ? ' open' : ''}><summary>Fees, cuts and levels<small>You keep ${c.cuts.map(x => +x).join(', ')}%${c.ff.on ? `, plus ${pct(c.ff.pct)} and ${+c.ff.flat}¢` : ''}</small></summary><div class="in"><form id="rates"><p class="sub" style="margin:0">Changes count for new sales only.</p>
        <h3>Streaming fee</h3><p class="sub">Fans pay it on top of paid tickets. It’s all yours, and the price they see already has it in. Never on tips, free shows or memberships.</p>
        <label class="check"><input type="checkbox" name="on" ${c.ff.on ? 'checked' : ''}> <span>Charge a streaming fee</span></label>
        <div class="grid2" style="margin-top:16px">${unit('Percent of the ticket', `name="pct" required min="0" max="25" step="0.5" inputmode="decimal" value="${esc(c.ff.pct)}"`, '%')}${unit('Plus', `name="flat" required min="0" max="500" step="5" inputmode="numeric" value="${esc(c.ff.flat)}"`, '¢')}</div>
        <h3>Your cut</h3><div class="grid2" style="margin-top:12px">${L3.map((n, i) => unit(n, `name="cut${i}" required min="0" max="50" step="0.5" inputmode="decimal" value="${esc(c.cuts[i])}"`, '%')).join('')}${unit('Memberships', `name="mem" required min="5" max="50" step="0.5" inputmode="decimal" value="${esc(c.mem)}"`, '%')}</div>
        <p class="sub eg" id="eg">${example(c)}</p>
        <h3>To move up</h3><div class="lvs"><span></span><span>Followers</span><span>Shows</span>${[1, 2].map(i => `<b>${L3[i]}</b><input type="number" required name="f${i}" aria-label="Followers for ${L3[i]}" min="0" inputmode="numeric" value="${esc(c.need[i][0])}"><input type="number" required name="s${i}" aria-label="Shows for ${L3[i]}" min="0" inputmode="numeric" value="${esc(c.need[i][1])}">`).join('')}</div>
        <h3>The rest</h3><div class="grid2" style="margin-top:12px">${unit('Sponsor money for channels', `name="pool" required min="0" max="90" step="1" inputmode="numeric" value="${esc(c.pool)}"`, '%')}<label class="field"><span>Your monthly bills</span><span class="pre"><i>$</i><input type="number" required name="bills" min="0" step="1" inputmode="decimal" value="${esc(c.bills / 100)}"></span></label></div>
        <button class="btn primary block">Save</button><p class="err" role="alert"></p></form></div></details>`;
  }
  const put = r => { if (r && r.conf) { d = r; draw() } }, val = f => ({ ff: { on: f.on.checked, pct: f.pct.value, flat: f.flat.value }, cuts: [0, 1, 2].map(i => +f['cut' + i].value) });
  const act = async (b, body, msg) => { busy(b, true); try { const r = await P(body); put(r); if (msg) toast(typeof msg === 'function' ? msg(r) : msg) } catch (e) { toast(e.message, true); busy(b, false) } };
  function dealSheet(r) {   // one channel: its level and its own cut
    const c = d.conf;
    modal(`<h2>${esc(r.name)}</h2><form id="ch1" style="margin-top:18px"><label class="field"><span>Level</span><select name="level">${d.levels.map((n, i) => `<option value="${i + 1}" ${r.level === i + 1 ? 'selected' : ''}>${n}: keeps ${pct(100 - c.cuts[i])}</option>`).join('')}</select></label>
      ${unit('Your cut on this channel', `name="cut" min="0" max="50" step="0.5" inputmode="decimal" placeholder="Same as its level" value="${r.own != null ? esc(r.own) : ''}"`, '%', '<small>Leave it empty to use the level. For a 90/10 deal, put 10. It covers tickets and replays, and tips unless they have their own tip fee.</small>')}
      <div class="acts"><button class="btn primary">Save</button></div><p class="err" role="alert"></p></form>`, { onOpen: (sh, close) => sh.querySelector('#ch1').addEventListener('submit', async e => { e.preventDefault(); const f = e.target, b = f.querySelector('button'), l = +f.level.value; busy(b, true); try { await P({ a: 'setcut', ch: r.id, cut: f.cut.value }); put(l !== r.level ? await P({ a: 'level', ch: r.id, level: l }) : await P({ a: 'money' })); close(); toast(`Saved for ${r.name}`) } catch (x) { f.querySelector('.err').textContent = x.message; busy(b, false) } }) });
  }
  function addDeal() {
    const t = new Date(), iso = x => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(x);
    modal(`<h2>Add a sponsor deal</h2><form id="spf" style="margin-top:18px"><label class="field"><span>Sponsor</span><input type="text" name="name" maxlength="60" required></label><label class="field"><span>What they’re paying</span><span class="pre"><i>$</i><input type="number" name="amount" min="1" step="0.01" inputmode="decimal" required></span></label><div class="grid2"><label class="field"><span>First day</span><input type="date" name="from" value="${iso(t)}" required></label><label class="field"><span>Last day</span><input type="date" name="to" value="${iso(new Date(+t + 30 * 864e5))}" required></label></div><p class="sub" id="spx" style="margin:0"></p><div class="acts"><button class="btn primary">Add it</button></div><p class="err" role="alert"></p></form>`, { onOpen: (sh, close) => {
      const f = sh.querySelector('#spf'), say = () => { const a = Math.round(+f.amount.value * 100) || 0; sh.querySelector('#spx').textContent = a ? `${cents(Math.floor(a * d.conf.pool / 100))} for channels, ${cents(a - Math.floor(a * d.conf.pool / 100))} for you.` : 'Only add money they’ve agreed to pay you.' }; say(); f.addEventListener('input', say);
      f.addEventListener('submit', async e => { e.preventDefault(); const b = f.querySelector('button'); busy(b, true); try { put(await P({ a: 'deal', name: f.name.value, amount: f.amount.value, from: f.from.value, to: f.to.value })); close(); toast('Added') } catch (x) { f.querySelector('.err').textContent = x.message; busy(b, false) } });
    } });
  }
  box.addEventListener('click', async e => {
    const b = e.target.closest('[data-m]'); if (!b) return; const m = b.dataset.m, at = k => (b.closest(`[data-${k}]`) || { dataset: {} }).dataset[k], ch = d.rows.find(r => r.id === at('ch')), deal = d.deals.find(x => x.id === at('deal'));
    if (m === 'stop') return act(b, { a: 'stop', id: at('run') }, 'Stopped. Their key works again in 15 minutes, or as soon as a show needs it.'); if (m === 'keepon') return act(b, { a: 'keepon', id: at('run') }, 'Left on');
    if (m === 'up') { if (await ask({ title: `Move ${ch.name} up to ${ch.next.name}?`, text: `They keep ${pct(ch.next.keep)} of new sales, and they get an email.`, yes: 'Move them up' })) act(b, { a: 'level', ch: ch.id, level: ch.level + 1 }, `${ch.name} moved up`); return }
    if (m === 'deal1') return dealSheet(ch); if (m === 'adddeal') return addDeal();
    if (m === 'undeal') { if (await ask({ title: `Remove ${deal.name}?`, text: 'Nobody has been paid from it yet.', yes: 'Remove it', no: 'Keep it', kind: 'quiet' })) act(b, { a: 'undeal', id: deal.id }, 'Removed'); return }
    if (m === 'paydeal') { const L = deal.rows.filter(r => !r.paid && r.amount >= 100 && r.ready); if (!L.length) return toast('They need to turn on payouts first.', true); if (await ask({ title: `Send ${cents(L.reduce((t, r) => t + r.amount, 0))}?`, text: `From your Stripe balance to ${esc(list(L.map(r => r.name)))}.`, yes: 'Send it' })) act(b, { a: 'paydeal', id: deal.id }, r => r.result.miss.length ? `Paid ${r.result.sent}. ${r.result.miss.join('. ')}` : `Paid ${cents(r.result.amount)}`) }
  });
  box.addEventListener('input', e => { const f = e.target.closest('#rates'); if (f) $('#eg').innerHTML = example(val(f)) });
  box.addEventListener('submit', async e => {
    const f = e.target; if (f.id !== 'rates') return; e.preventDefault(); const b = f.querySelector('.btn.primary'), v = val(f); busy(b, true); f.querySelector('.err').textContent = '';
    try { put(await P({ a: 'set', fee: v.cuts[0], cuts: v.cuts.slice(1), ff: v.ff, mem: f.mem.value, pool: f.pool.value, bills: Math.round(+f.bills.value * 100), need: [1, 2].map(i => [f['f' + i].value, f['s' + i].value]) })); toast('Saved') } catch (x) { f.querySelector('.err').textContent = x.message; busy(b, false) }
  });
  draw();
}
