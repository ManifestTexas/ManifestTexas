// Manifest Pass (/pass): join, see your membership, sign in another phone, manage billing. The member sign-in lives on this phone (mtl:member); on any Manifest
// show, members tap Watch with your Manifest Pass (watch.js). The iPhone app adds Apple's terms under the form (ios.js looks for #app and #jf).
import { $, api, esc, money, toast, store, busy, copy, ask } from './common.js';
import { day } from './time.js';
import { fill, remember } from './whoami.js';

const app = $('#app'), P = body => api('/api/fan', { a: 'pass', ...body }), q = new URLSearchParams(location.search);
const two = (a, b) => `<div class="pw"><div>${a}</div><div>${b}</div></div>`;   // side by side on a computer, one after the other on a phone
const top = (title, text) => `<header class="pt"><h1>${title}</h1>${text ? `<p>${text}</p>` : ''}</header>`, clean = () => history.replaceState(history.state, '', location.pathname), bad = f => { const e = f.email; if (e.value.trim() && e.checkValidity()) return false; $('.err', f).textContent = 'Check your email address.'; e.focus(); return true };

let mem = '';   // a browser that keeps nothing: the membership lasts as long as the page, and the link by email brings it back
// back from paying: the receipt stays on this phone until the membership does, so a weak signal can't lose it
async function joined() {
  const K = 'mtl:joined', cs = q.get('joined'); if (cs) { store.set(K, { s: cs, at: Date.now() }); clean() } const due = store.get(K) || (cs ? { s: cs, at: Date.now() } : null); if (!due || !due.s || Date.now() - due.at > 14 * 864e5) return;
  for (let n = 0; n < 5; n++) {
    try { const r = await P({ do: 'claim', session: due.s }); store.set('mtl:member', r.token); store.del(K); if (store.get('mtl:member') !== r.token) mem = r.token; return toast('Welcome to Manifest Pass.') }
    catch (e) { if (e.status >= 400 && e.status < 500 && ![402, 408, 429].includes(e.status)) { store.del(K); return toast(e.message, true) } if (!n) app.innerHTML = top('You’ve paid', 'Getting your membership. It takes a few seconds, and you won’t be charged twice.'); await new Promise(r => setTimeout(r, 2000 * (n + 1))) }
  }
  toast('The signal is weak. Your membership is safe: open this page again in a minute.', true);
}
async function main() {
  await joined();
  try { if (q.get('add')) { const r = await P({ do: 'redeem', t: q.get('add') }); store.set('mtl:member', r.token); clean(); toast('This phone is signed in to Manifest Pass.') } else if (q.get('m')) { store.set('mtl:member', q.get('m')); clean() } } catch (e) { clean(); toast(e.message, true) }
  const token = store.get('mtl:member') || mem; let r;
  try { r = await P(token ? { token } : {}) } catch (e) {
    if (e.status === 401) { store.del('mtl:member'); toast(e.message, true); r = await P({}).catch(() => ({ conf: { on: false } })) }
    else { app.innerHTML = `${top('Manifest Pass', esc(e.message))}<button type="button" class="btn primary">Try again</button>`; $('.btn', app).addEventListener('click', () => location.reload()); return }
  }
  const c = r.conf || {}; if (r.member) return member(r.member);
  if (!c.on) { app.innerHTML = `${top('Manifest Pass', 'One membership for every Manifest show. It isn’t on sale yet.')}<a class="btn primary" href="/#shows">See the shows</a>`; return }
  const perks = String(c.perks || '').replace(/ Texas\b/g, '');
  app.innerHTML = two(`${top('Manifest Pass', 'One membership for every Manifest show.')}<p class="price">${esc(money(c.price))}<small>a month</small></p>
    <ul class="get"><li><b>Every Manifest show</b><span>Live, from your phone or a VR room.</span></li><li><b>Yours to keep</b><span>The replay and every crowd cam angle, for as long as you like.</span></li><li><b>Cancel anytime</b><span>It renews every month until you do.</span></li></ul>`,
    `<form id="jf" novalidate><label class="field"><span>First name</span><input type="text" name="name" autocomplete="given-name" autocapitalize="words" maxlength="30"></label><label class="field"><span>Email</span><input name="email" type="email" autocomplete="email" autocapitalize="none" required></label><button class="btn primary block">Join for ${esc(money(c.price))} a month</button><p class="err" role="alert" style="margin:0"></p></form>
    <p class="fine">${esc(perks)} Artists’ own channels are separate: their tickets pay the artist. You pay on Stripe’s secure page. <a href="/terms">Terms</a> and <a href="/privacy">privacy policy</a>.</p>
    <section><div class="sech"><h2>Already a member?</h2></div><p>Open your member link on the phone you joined with, or have it emailed to you.</p><form id="ef" novalidate style="margin:0"><label class="field"><span>Email</span><input name="email" type="email" autocomplete="email" autocapitalize="none" required></label><button class="btn block">Email my link</button><p class="err" role="alert" style="margin:0"></p></form></section>`);
  const jf = $('#jf'), ef = $('#ef'); fill(jf); fill(ef);
  jf.addEventListener('submit', async e => { e.preventDefault(); $('.err', jf).textContent = ''; if (bad(jf)) return; remember(jf); const b = $('button', jf); busy(b, true, 'Opening checkout…'); try { location.href = (await P({ do: 'checkout', email: jf.email.value, name: jf.name.value })).url } catch (x) { $('.err', jf).textContent = x.message; busy(b, false) } });
  ef.addEventListener('submit', async e => { e.preventDefault(); $('.err', ef).textContent = ''; if (bad(ef)) return; const b = $('button', ef); busy(b, true); try { const x = await P({ do: 'email', email: ef.email.value }); toast(x.sent ? 'If that email is a member, the link is on its way.' : 'Email isn’t set up yet. Ask Manifest to text you your member link.') } catch (x) { $('.err', ef).textContent = x.message } busy(b, false) });
}

function member(m) {
  const token = store.get('mtl:member') || mem, first = String(m.name || '').split(' ')[0];
  app.innerHTML = two(`${top('You’re a member', `${first ? `${esc(first)}, since` : 'Since'} ${esc(day(m.since))}${m.cancel && m.until ? `. It ends ${esc(day(m.until))}` : ''}.`)}
    <p class="steel" style="margin:20px 0 22px;font-size:16px;line-height:1.55">Open any Manifest show and tap “Watch with your Manifest Pass”.</p><a class="btn primary block" href="/#shows">See the shows</a>`,
    `<section><div class="sech"><h2>Your other phone or laptop</h2></div><p>Make a link and open it there. It works once, for 30 minutes.</p><button type="button" class="btn block" id="add">Make a sign-in link</button></section>
    <section><div class="sech"><h2>Billing</h2></div><p>Change your card, or cancel.</p><div class="yn"><button type="button" class="btn block" id="portal">Manage billing</button><button type="button" class="btn block" id="out">Log out here</button></div></section>`);
  const on = (id, fn) => $('#' + id).addEventListener('click', e => fn(e.currentTarget));
  on('add', async b => { busy(b, true); try { const r = await P({ do: 'add', token }); copy(r.link, 'Copied. Open it on your other device within 30 minutes.') } catch (x) { toast(x.message, true) } busy(b, false) });
  on('portal', async b => { busy(b, true, 'Opening…'); try { location.href = (await P({ do: 'portal', token })).url } catch (x) { toast(x.message, true); busy(b, false) } });
  on('out', async () => { if (await ask('Log out of Manifest Pass?', 'Your membership goes on. To come back, open this page and have your member link emailed to you.', 'Log out')) { store.del('mtl:member'); location.reload() } });
}
main();
