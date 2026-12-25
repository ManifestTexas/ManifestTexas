// "Text me when it starts": a mobile number, and one text the moment the show goes live. It only shows when text alerts are switched on (Twilio keys in
// Vercel, lib/sms.js) and the show hasn't started yet. The ticket screen and the room give it a place: textRow(el, slug).
import { api, esc, store, busy } from './common.js';
import { ic } from './icons.js';
import { fanInfo } from './upnext.js';

const keyOf = slug => 'mtl:text:' + slug;

// (512) 555-0123 as it's typed; a number that starts with another country's + is left alone
function fmt(v) {
  const d = String(v || '').replace(/[^0-9]/g, '').replace(/^1(?=[0-9]{10}$)/, '').slice(0, 10);
  if (String(v || '').trim().startsWith('+') && !String(v).trim().startsWith('+1')) return v;
  if (d.length < 4) return d;
  if (d.length < 7) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

export async function textRow(el, slug) {
  if (!el || !slug) return; const i = await fanInfo(slug); if (!i || !i.sms || !el.isConnected) return;
  const draw = () => {
    const on = store.get(keyOf(slug));
    if (on && on.phone) {
      el.innerHTML = `<div class="tmd"><span>${ic('check')}We’ll text ${esc(on.phone)} when it starts.</span><button type="button" class="linkish" data-off>Stop texts</button></div>`;
      el.querySelector('[data-off]').addEventListener('click', async () => { try { if (on.raw) await api('/api/fan', { a: 'text', do: 'off', slug, phone: on.raw }) } catch { } store.del(keyOf(slug)); draw() });
      return;
    }
    el.innerHTML = `<details class="tmr"><summary>${ic('phone')}Text me when it starts</summary><form novalidate>
      <div class="tmf"><input type="tel" name="phone" inputmode="tel" autocomplete="tel" placeholder="(512) 555-0123" aria-label="Mobile number" required><button class="btn">Text me</button></div>
      <label class="check"><input type="checkbox" name="ok" required> <span>Text me when this show goes live. Msg &amp; data rates may apply. Reply STOP to opt out, HELP for help.</span></label>
      ${i.smsAll ? '<label class="check"><input type="checkbox" name="all"> <span>Also text me when future Manifest shows go live.</span></label>' : ''}<p class="err" role="alert"></p></form></details>`;
    const f = el.querySelector('form'), ph = f.phone, err = f.querySelector('.err');
    ph.addEventListener('input', () => { const a = ph.value, b = fmt(a); if (b !== a) ph.value = b });
    f.addEventListener('submit', async e => {
      e.preventDefault(); err.textContent = '';
      if (!f.ok.checked) { err.textContent = 'Tick the box to agree to get texts.'; return }
      const b = f.querySelector('button'); busy(b, true, 'Sending…');
      try { const r = await api('/api/fan', { a: 'text', slug, phone: ph.value, consent: true, all: !!(f.all && f.all.checked) }); store.set(keyOf(slug), { phone: r.phone, raw: ph.value }); draw() }
      catch (x) { err.textContent = x.message; busy(b, false) }
    });
  };
  draw();
}
