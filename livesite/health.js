// The control room's Health page (/admin#health): is everything working, what the site kept out this week, who logged in to the control room, and logging
// everybody out of it. Opened by admin.js. The numbers and the watching are the server's (api/health.js, lib/guard.js); the words are here.
import { $, api, esc, store, toast, busy } from './common.js';
import { ask, plural } from './sheets.js';

const n0 = v => (+v || 0).toLocaleString('en-US'), time = t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const when = (t, low) => { const d = new Date(t), x = new Date(), same = (a, b) => a.toDateString() === b.toDateString(); return `${same(d, x) ? low ? 'today' : 'Today' : same(d, new Date(x - 864e5)) ? low ? 'yesterday' : 'Yesterday' : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}, ${time(t)}` };
const ago = ms => { const m = Math.round(ms / 6e4); return m < 1 ? 'just now' : m < 60 ? `${plural(m, 'minute')} ago` : m < 2880 ? `${plural(Math.round(m / 60), 'hour')} ago` : `${plural(Math.round(m / 1440), 'day')} ago` };

const sum = (w, L) => L.reduce((t, k) => t + (+w[k] || 0), 0), over = (w, L) => sum(w, L.map(k => 'over:' + k));
const TIX = ['rsvp', 'getfree', 'buy', 'find', 'restore', 'redeem'], UPS = ['su', 'sunew', 'djapply', 'follow', 'flwch', 'mejoin'], CODES = ['mecode', 'mecodee', 'meenter', 'tkc', 'tkce', 'tktry', 'tkcard'], DOORS = ['login', 'djlogin', 'djreset', 'teamjoin', 'delconf'];
// what was kept out, in words: [how many, one, more, a line under it]
const KEPT = w => [
  [sum(w, ['pw']), 'wrong password at your control room', 'wrong passwords at your control room', 'After 8, that connection has to wait 15 minutes, and longer each time.'],
  [sum(w, ['held']), 'try at your control room turned away without a look', 'tries at your control room turned away without a look', 'So many wrong passwords came in that only phones that had logged in before could try.'],
  [sum(w, ['chpw']), 'wrong password at a channel’s Studio', 'wrong passwords at channels’ Studios', ''],
  [sum(w, ['shut']), 'connection shut out for a while', 'connections shut out for a while', 'They kept guessing passwords after they were told to wait.'],
  [sum(w, ['code']), 'wrong or old code', 'wrong or old codes', 'Mostly people mistyping the code from their email.'],
  [sum(w, ['link']), 'link that was changed or made up', 'links that were changed or made up', 'None of them opened anything.'],
  [sum(w, ['robot']), 'robot filling in a form', 'robots filling in forms', 'They fill in a box that people can’t see, so nothing they send is kept.'],
  [sum(w, ['sig:stripe', 'sig:mux']), 'message that only said it was from Stripe or Mux', 'messages that only said they were from Stripe or Mux', 'Their seal didn’t fit, so the site ignored them.'],
  [over(w, DOORS), 'login try over the limit', 'login tries over the limit', ''], [over(w, CODES), 'ask for a code over the limit', 'asks for codes over the limit', ''], [over(w, TIX), 'ask for tickets over the limit', 'asks for tickets over the limit', ''], [over(w, UPS), 'sign-up over the limit', 'sign-ups over the limit', ''],
  [Object.keys(w).filter(k => k.startsWith('over:') && ![...TIX, ...UPS, ...CODES, ...DOORS].includes(k.slice(5))).reduce((t, k) => t + w[k], 0), 'other thing somebody did too fast', 'other things somebody did too fast', 'Like chat, hearts and uploads. Usually an excited fan.']
].filter(r => r[0] > 0);

export async function healthPage({ app, nav, token, out }) {
  const P = b => api('/api/health', { ...b, door: store.get('mtl:door') || '' }, { headers: { authorization: 'Bearer ' + token }, timeout: 45000 }).catch(e => { if (e.status === 401) out(); throw e });
  app.innerHTML = `${nav}<div class="pagehead"><h1>Health</h1></div><div class="hl" data-hl><div class="empty ld" style="min-height:320px"></div></div>`;
  const box = $('[data-hl]'); let d; try { d = await P({ a: 'page' }) } catch (e) { box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return }
  const since = p => p.since ? ` since ${time(p.since)}` : '', p = k => d.parts[k] || { ok: true, set: true, none: 1 };
  const rows = () => {
    const part = (k, name, ok, bad, off) => { const x = p(k); return [x.ok, name, x.none ? 'Not checked yet' : !x.set && x.ok ? off || 'Not set up' : x.ok ? ok : x.why === 'key' ? `Its key isn’t being accepted${since(x)}` : bad + since(x), x.none || !x.set && x.ok] };
    return [
      part('site', 'The site', 'Pages open', 'Pages don’t open'),
      [d.db.ms < 1500, 'The site’s memory', `${d.db.ms < 1500 ? 'Answers right away' : 'Slow to answer'}${d.db.max ? `, ${n0(d.db.mb)} of ${n0(d.db.max)} MB used` : ''}`],
      part('payments', 'Card payments', 'Stripe is taking payments', 'Stripe isn’t answering', 'Not switched on yet'),
      part('video', 'Live video', 'Mux is ready', 'Mux isn’t answering'),
      part('cameras', 'Booths and judges’ cameras', 'Cloudflare is ready', 'Cloudflare isn’t answering'),
      [p('email').ok && d.mail.n < 80, 'Emails', p('email').ok ? p('email').set || p('email').none ? `${n0(d.mail.n)} of today’s ${d.mail.of} sent${d.mail.wait ? `, ${n0(d.mail.wait)} waiting to go out` : ''}` : 'Not set up' : part('email', '', '', 'Resend isn’t answering')[2]],
      [!d.late, 'Alerts, reminders and chores', d.beat ? d.late ? `Stopped. They last ran ${ago(d.now - d.beat)}` : 'They run every minute' : 'They haven’t run yet', !d.beat]
    ];
  };
  function draw() {
    const R = rows(), bad = R.filter(r => !r[0]), now = d.on.filter(x => x.lvl === 'now'), kept = KEPT(d.week), n = Math.max(d.on.length, bad.length);
    box.innerHTML = `
      <section class="hl-top${n ? ' no' : ''}"><p class="big">${!d.at ? 'Nothing checked yet.' : !n ? 'Everything’s working.' : now.length || bad.length ? n === 1 ? 'Something needs you.' : `${n} things need you.` : n === 1 ? 'Something to look at.' : `${n} things to look at.`}</p>
        <p class="sub">${d.at ? `Checked ${ago(d.now - d.at)}.` : ''} <button type="button" class="linkish" data-look>Check now</button></p></section>
      ${d.on.map(x => `<section class="hl-x${x.lvl === 'now' ? ' now' : ''}"><h2>${esc(x.h)}</h2>${(x.p || []).filter(Boolean).map(t => `<p>${esc(t)}</p>`).join('')}${/^Since /.test((x.p || [])[0] || '') ? '' : `<small>Since ${esc(when(x.at, 1))}</small>`}</section>`).join('')}
      <div class="lns hl-p">${R.map(([ok, name, say, dim]) => `<div class="ln${ok ? dim ? ' dim' : '' : ' bad'}"><i class="hl-d" aria-hidden="true"></i><div class="g"><b>${name}</b><small>${esc(say)}</small></div><span class="sr">${ok ? dim ? '' : 'Working' : 'Needs a look'}</span></div>`).join('')}</div>
      <section class="sec"><h2>Kept out in the last 7 days</h2>${kept.length ? `<div class="lns">${kept.map(([v, one, more, sub]) => `<div class="ln"><div class="g"><b><em>${n0(v)}</em> ${v === 1 ? one : more}</b>${sub ? `<small>${sub}</small>` : ''}</div></div>`).join('')}</div>` : '<p class="sub">Nothing. It’s been quiet.</p>'}</section>
      <section class="sec"><h2>Who logged in to your control room</h2>${d.logins.length ? `<div class="lns">${d.logins.slice(0, 8).map(l => `<div class="ln"><div class="g"><b>${esc(l.kind.replace(/^an? /, '').replace(/^./, c => c.toUpperCase()))}${/can’t tell/.test(l.place) ? '' : ', ' + esc(l.place)}</b><small>${esc(when(l.at))}${l.me ? ', this phone or computer' : l.fresh ? ', its first time' : ''}</small></div></div>`).join('')}</div>` : '<p class="sub">Nobody since the site started keeping track. The next login shows up here.</p>'}
        <p class="sub hl-o">See one that isn’t you? Log everybody out, then have the password changed. Tell Claude “change the control room’s password”.</p><button type="button" class="btn" data-out>Log everybody out</button></section>
      <p class="fine">The site looks after itself around the clock. It emails you${d.to ? ` at ${esc(d.to)}` : ''} only when something’s wrong: once for each problem, and one line when it’s over.</p>`;
  }
  draw(); const put = r => { if (box.isConnected) { d = r; draw() } };
  box.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.matches('[data-look]')) { busy(b, true); try { put(await P({ a: 'look' })) } catch (x) { toast(x.message, true); busy(b, false) } }
    if (b.matches('[data-out]') && await ask({ title: 'Log everybody out?', text: 'Every phone and computer that’s logged in to the control room has to type the password again, this one too. A show that’s on keeps going. Channels, judges and fans don’t notice.', yes: 'Log everybody out' })) {
      busy(b, true); try { await P({ a: 'out' }); store.del('mtl:door'); out(); toast('Everybody is logged out. Log in again to go on.') } catch (x) { toast(x.message, true); busy(b, false) }
    }
  });
  const t = setInterval(() => { if (!box.isConnected) return clearInterval(t); if (!document.hidden && !box.querySelector('button[disabled]')) P({ a: 'page' }).then(put).catch(() => { }) }, 6e4);
}
