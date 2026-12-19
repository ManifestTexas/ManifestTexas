// Manifest Pass (/pass): join, see your membership, sign in another phone, manage billing. The member sign-in lives on
// this phone (mtl:member). On any Manifest Texas show page, members tap Watch with my Pass.
import { $, api, esc, money, when, toast, store, busy, copy } from './common.js';

const app = $('#app');
const q = new URLSearchParams(location.search);
const P = body => api('/api/fan', { a: 'pass', ...body });
const clean = () => history.replaceState(null, '', location.pathname);

async function main() {
  try {
    if (q.get('joined')) { const r = await P({ do: 'claim', session: q.get('joined') }); store.set('mtl:member', r.token); clean(); toast('Welcome to Manifest Pass 🎉') }
    else if (q.get('add')) { const r = await P({ do: 'redeem', t: q.get('add') }); store.set('mtl:member', r.token); clean(); toast('This phone is signed in to Manifest Pass.') }
    else if (q.get('m')) { store.set('mtl:member', q.get('m')); clean() }
  } catch (e) { clean(); toast(e.message, true) }
  const token = store.get('mtl:member');
  let r;
  try { r = await P(token ? { token } : {}) }
  catch (e) { if (e.status === 401) { store.del('mtl:member'); toast(e.message, true); r = await P({}).catch(() => ({ conf: { on: false } })) } else { app.innerHTML = `<div class='card'><p class='err'>${esc(e.message)}</p></div>`; return } }
  const c = r.conf || {};
  if (r.member) return memberView(r.member, c);
  if (!c.on) { app.innerHTML = `<div class='card' style='max-width:520px;margin:30px auto'><h1>Manifest Pass</h1><p class='steel'>Coming soon: one monthly membership for every Manifest Texas live stream.</p><a class='btn primary' href='/'>See shows</a></div>`; return }
  app.innerHTML = `<div style='max-width:560px;margin:0 auto'>
    <div class='card' style='border-color:rgba(240,199,102,.5)'><h1 style='margin:0'>Manifest Pass</h1>
      <div style='font:900 44px/1 var(--display);margin:12px 0 2px'>${esc(money(c.price))}<span class='steel' style='font-size:18px'> / month</span></div>
      <p class='steel'>${esc(c.perks)}</p>
      <ul class='small' style='margin:0 0 14px;padding-left:18px;line-height:1.7'><li>Watch every Manifest Texas live stream</li><li>Every show is yours to keep: replays and crowd cams for good</li><li>Cancel anytime</li></ul>
      <form id='jf'><label class='field'><span>Email</span><input name='email' type='email' autocomplete='email' required></label><label class='field'><span>Name</span><input name='name' autocomplete='name' maxlength='30'></label><button class='btn vip block'>Join Manifest Pass</button></form>
      <p class='fine' style='margin-top:10px'>Artist streams are separate: their tickets pay the artist. Renews every month until you cancel. <a href='/terms'>Terms</a> · <a href='/privacy'>Privacy</a></p></div>
    <div class='card'><h2>Already a member?</h2><p class='small steel'>Open the member link on the phone you joined with, or have it emailed to you.</p>
      <form id='ef' class='row' style='gap:8px'><input name='email' type='email' placeholder='Your email' required style='flex:1;min-width:0'><button class='btn'>Email my link</button></form></div></div>`;
  $('#jf').addEventListener('submit', async e => { e.preventDefault(); const b = e.target.querySelector('button'); busy(b, true, 'Opening checkout…'); try { location.href = (await P({ do: 'checkout', email: e.target.email.value, name: e.target.name.value })).url } catch (x) { toast(x.message, true); busy(b, false) } });
  $('#ef').addEventListener('submit', async e => { e.preventDefault(); const b = e.target.querySelector('button'); busy(b, true); try { const x = await P({ do: 'email', email: e.target.email.value }); toast(x.sent ? 'If that email is a member, the link is on its way.' : 'Email is not set up yet. Ask Manifest Texas to text you your member link.') } catch (x) { toast(x.message, true) } busy(b, false) });
}

function memberView(m, c) {
  const token = store.get('mtl:member');
  app.innerHTML = `<div style='max-width:560px;margin:0 auto'>
    <div class='card' style='border-color:rgba(240,199,102,.5)'><span class='pill ok'>Member</span><h1 style='margin:10px 0 2px'>You're in${m.name ? ', ' + esc(m.name.split(' ')[0]) : ''}</h1>
      <p class='steel'>Member since ${esc(when(new Date(m.since).toISOString(), { noTime: true }))}${m.cancel && m.until ? ` · ends ${esc(when(new Date(m.until).toISOString(), { noTime: true }))}` : ''}. Open any Manifest Texas show and tap <b>Watch with my Pass</b>.</p>
      <a class='btn vip block' href='/'>See shows</a></div>
    <div class='card'><h2>Your other phone or laptop</h2><p class='small steel'>Make a sign-in link and open it there. It works once, for 30 minutes.</p><button class='btn block' id='add'>Make a sign-in link</button></div>
    <div class='card'><h2>Billing</h2><p class='small steel'>Change your card or cancel.</p><button class='btn block' id='portal'>Manage billing</button>
      <button class='btn ghost block' id='out' style='margin-top:8px'>Sign out on this phone</button></div></div>`;
  $('#add').addEventListener('click', async e => { busy(e.target, true); try { const r = await P({ do: 'add', token }); copy(r.link, 'Sign-in link copied. Open it on your other device within 30 minutes.') } catch (x) { toast(x.message, true) } busy(e.target, false) });
  $('#portal').addEventListener('click', async e => { busy(e.target, true, 'Opening…'); try { location.href = (await P({ do: 'portal', token })).url } catch (x) { toast(x.message, true); busy(e.target, false) } });
  $('#out').addEventListener('click', () => { if (confirm('Sign out of Manifest Pass on this phone?')) { store.del('mtl:member'); location.reload() } });
}
main();
