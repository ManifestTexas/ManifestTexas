// Opening a ticket with the email it was bought with (the server's side: lib/tickets.js). A free one opens right away. One that cost money opens with the 6-digit
// code we email, with the last 4 digits of the card that paid, or straight away for someone signed in to Manifest Social with that email. One sheet for both
// places: a show's page (slug) and Tickets (every show at once).
//   findTicket({ slug, email, step, sent, at, err, none, got })   got(answer) does the rest and may be async; a sentence back from it is shown as what went wrong
//   openBy({ slug, email, code, card })                        just asks. Throws with .data.code when it takes a code (it's on its way), and after(error) says what next
//   fromLink()                                                  the buttons in the code's email: { email, code, copy }, taken out of the address
//   copyCode(link, open)                                        its Copy button: the code, copied, to paste where they were. open() opens the ticket right here
//   waiting(slug)                                               a code was asked for here a moment ago: going to Mail for it can make a phone reload the page
import { $, api, esc, modal, busy, store, toast } from './common.js';
import { who, remember } from './whoami.js';

const KEY = 'mtl:find', digits = v => String(v || '').replace(/\D/g, '');
export const signed = () => { const t = store.get('mtl:me'); return t && t.tok ? { headers: { authorization: 'Bearer ' + t.tok } } : {} };
export const openBy = ({ slug, ...x }) => api('/api/public', { a: slug ? 'restore' : 'restoreall', ...(slug ? { slug } : {}), ...x }, signed());
// a ticket that takes a code: which step the sheet opens on, once openBy() was told so. No email went out? Then it's the card that paid
export const after = x => x.data.sent === false ? { step: 'card', sent: false, err: x.status === 429 ? x.message : 'Our emails aren’t going out right now, so use the card that paid.' } : { step: 'code' };
export const waiting = (slug = '') => { const o = store.get(KEY); if (o && !(Date.now() - o.at < 14 * 6e4)) { store.del(KEY); return null } return o && o.slug === slug ? o : null };
export function fromLink() {
  const m = /^#(open|copy)=([\w-]{10,600})$/.exec(location.hash); if (!m) return null; history.replaceState(history.state, '', location.pathname + location.search);
  try { const o = JSON.parse(atob(m[2].replace(/-/g, '+').replace(/_/g, '/'))); return o.e && /^\d{6}$/.test(o.c) ? { email: String(o.e), code: o.c, copy: m[1] === 'copy' } : null } catch { return null }
}

export function copyCode({ email, code }, open) {
  modal(`<h3>Your code</h3><p class="steel" data-say>Copy it, then paste it on the page you came from.</p><p class="otpc">${code}</p><button type="button" class="btn primary block" data-copy2>Copy the code</button><button type="button" class="btn block" data-here>Open my ticket here</button><p class="err" role="alert"></p>`, {
    onOpen: (m, close) => {
      const b = $('[data-copy2]', m), say = () => { $('[data-say]', m).innerHTML = 'Copied. Go back to the page you came from and tap <b>Paste</b>.'; b.textContent = 'Copied' };
      const put = async () => { try { await navigator.clipboard.writeText(code); say(); return 1 } catch { return 0 } }; put();   // some phones let a page copy by itself, the rest need the tap
      b.addEventListener('click', async () => { if (await put()) return; getSelection().selectAllChildren($('.otpc', m)); if (document.execCommand('copy')) say(); else $('.err', m).textContent = 'Hold the number, then tap Copy.' });
      $('[data-here]', m).addEventListener('click', async e => { const h = e.currentTarget; busy(h, true); try { await open({ email, code }); close() } catch (x) { busy(h, false); $('.err', m).textContent = x.message } });
    }
  });
}

export function findTicket({ slug = '', email = '', step = 'email', sent = true, at = Date.now(), err = '', none = '', got }) {
  const all = !slug, its = `Open my ticket${all ? 's' : ''}`; let em = email || who().email, coded = step === 'code' && sent, rest = coded && !err ? at + 3e4 : 0, box, id, tick = 0;
  const S = {
    email: () => `<h3>Find my ticket</h3><p class="steel">Enter the email you used. ${all ? 'Every ticket under it opens here.' : 'It opens on this page.'}</p>
      <form novalidate><label class="field"><span>Email</span><input type="email" name="email" autocomplete="email" inputmode="email" autocapitalize="none" value="${esc(em)}" required></label><button class="btn primary block">Find my ticket</button><p class="err" role="alert"></p></form>`,
    code: () => `<h3>Check your email</h3><p class="steel">We sent a 6-digit code to <b>${esc(em)}</b>. It can take a minute, and it might be in spam.</p>
      <form novalidate><div class="otpw"><label class="field"><span>The code</span><input class="otp" type="text" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]*" maxlength="9" required></label>${navigator.clipboard && navigator.clipboard.readText ? '<button type="button" class="linkish" data-paste>Paste</button>' : ''}</div><button class="btn primary block">${its}</button><p class="err" role="alert"></p></form>
      <div class="otpx"><button type="button" class="linkish" data-again>Send it again</button><button type="button" class="linkish" data-to="card">Use my card instead</button><button type="button" class="linkish" data-to="email">Another email</button></div>`,
    card: () => `<h3>Use the card that paid</h3><p class="steel">Type its last 4 digits. It’s for the ticket under <b>${esc(em)}</b>.</p>
      <form novalidate><label class="field"><span>Last 4 digits</span><input class="otp" type="text" name="card" inputmode="numeric" autocomplete="off" pattern="[0-9]*" maxlength="4" required></label><button class="btn primary block">${its}</button><p class="err" role="alert"></p></form>
      <div class="otpx"><button type="button" class="linkish" data-to="code">Use a code instead</button><button type="button" class="linkish" data-to="email">Another email</button></div>`
  };
  // the code was asked for less than half a minute ago: the button to send another waits its turn
  const calm = () => { clearTimeout(tick); const b = $('[data-again]', box); if (!b) return; const w = rest - Date.now(); b.disabled = w > 0; b.textContent = w > 0 ? 'Sent just now' : 'Send it again'; if (w > 0) tick = setTimeout(calm, w + 50) };
  const draw = (to, m = '') => { step = to; box.innerHTML = S[to](); $('h3', box).id = id; $('.err', box).textContent = m; calm(); $('input', box).focus({ preventScroll: true }) };
  // the answer to "find it" when the ticket cost money: the code is on its way, or our emails aren't going out
  const asked = x => { if (x.data.sent === false) return draw('card', after(x).err); coded = true; rest = Date.now() + 3e4; store.set(KEY, { slug, email: em, at: Date.now() }); draw('code') };
  async function send(b) { busy(b, true); try { const r = await openBy({ slug, email: em }); await finish(r) } catch (x) { busy(b, false); if (!(x.data && x.data.code)) return void ($('.err', box).textContent = x.message); const again = step === 'code'; asked(x); if (again && x.data.sent !== false) toast('Sent again') } }
  async function finish(r) { const m = await got(r); if (typeof m === 'string') throw new Error(m); shut() }
  if (coded) store.set(KEY, { slug, email: em, at });
  const shut = modal(`<div data-f>${S[step]()}</div>`, {
    onOpen: m => {
      box = $('[data-f]', m); id = $('h3', box).id; $('.err', box).textContent = err; calm(); setTimeout(() => { const i = $('input', box); if (i && !i.value) i.focus({ preventScroll: true }) }, 60);
      box.addEventListener('input', e => { const i = e.target, pa = $('[data-paste]', box); if (step === 'email') return; if (pa) pa.hidden = !!i.value; i.value = digits(i.value).slice(0, step === 'code' ? 6 : 4); if (step === 'code' && i.value.length === 6 && !$('.btn', box).disabled) i.form.requestSubmit() });
      box.addEventListener('submit', async e => {
        e.preventDefault(); const f = e.target, i = $('input', f), b = $('.btn', f), er = $('.err', f), v = i.value.trim(); er.textContent = '';
        if (step === 'email') { if (!v || !i.checkValidity()) { er.textContent = 'Check your email address.'; return i.focus() } em = v; coded = false; remember(f) }
        else if (v.length !== (step === 'code' ? 6 : 4)) { er.textContent = step === 'code' ? 'The code has 6 digits.' : 'Type all 4 digits.'; return i.focus() }
        busy(b, true); try { await finish(await openBy({ slug, email: em, ...(step === 'email' ? {} : { [step]: v }) })) } catch (x) {
          busy(b, false); if (step === 'email' && x.data && x.data.code) return asked(x);
          er.textContent = step === 'email' && x.status === 404 && none ? none : x.message; if (step !== 'email') { i.value = ''; const pa = $('[data-paste]', box); if (pa) pa.hidden = false } i.focus();
        }
      });
      box.addEventListener('click', async e => {
        if (e.target.closest('[data-paste]')) { const c = (/\d{6}/.exec(await navigator.clipboard.readText().catch(() => '')) || [])[0], i = $('.otp', box); if (!c) return void ($('.err', box).textContent = 'Copy the code from the email first.'); i.value = c; return i.dispatchEvent(new Event('input', { bubbles: true })) }
        const b = e.target.closest('[data-to],[data-again]'); if (!b) return; if (b.dataset.to === 'code' && !coded || !b.dataset.to) return send(b); draw(b.dataset.to);
      });
    },
    onClose: () => { clearTimeout(tick); store.del(KEY) }
  });
  return shut;
}
