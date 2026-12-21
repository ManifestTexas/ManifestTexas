// "Text me when it's live" on the watch page (before a show starts). Fans leave a mobile number and get one text when it goes live.
// Shows only when text alerts are switched on (Twilio keys in Vercel, lib/sms.js) and the show hasn't started yet.
import { api, esc, store, every } from './common.js';
import { ic } from './icons.js';

const slug = decodeURIComponent(location.pathname.split('/')[2] || new URLSearchParams(location.search).get('show') || '');
const KEY = 'mtl:text:' + slug;
let info = null, card = null;

const css = document.createElement('style');
css.textContent = `
#textme{margin:14px 16px;max-width:680px}
@media (min-width:712px){#textme{margin:14px auto}}
#textme h3{margin:0 0 4px}
#textme .tm-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;margin:10px 0 8px}
#textme input[type=tel]{min-height:46px;font-size:16px}
#textme label.tm-ok{display:flex;gap:10px;align-items:flex-start;font-size:13px;line-height:1.35;margin:8px 0;color:var(--steel)}
#textme label.tm-ok input{margin-top:2px;flex:none;width:18px;height:18px}
#textme .tm-done{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
`;
document.head.appendChild(css);

function fmt(v) {
  const d = String(v || '').replace(/[^0-9]/g, '').replace(/^1(?=[0-9]{10}$)/, '').slice(0, 10);
  if (String(v || '').trim().startsWith('+') && !String(v).trim().startsWith('+1')) return v;
  if (d.length < 4) return d;
  if (d.length < 7) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

function render() {
  if (!card) return;
  const done = store.get(KEY);
  if (done && done.phone) {
    card.innerHTML = `<div class='tm-done'><div><h3>${ic('phone')}You're on the list</h3><p class='small steel' style='margin:0'>We'll text ${esc(done.phone)} when it goes live.</p></div><button class='btn sm ghost' type='button' data-tm-off>Stop texts</button></div>`;
    return;
  }
  card.innerHTML = `<h3>${ic('phone')}Text me when it's live</h3>
    <p class='small steel' style='margin:0'>One text the moment the show starts. No spam.</p>
    <form id='tmForm' novalidate>
      <div class='tm-row'><input type='tel' name='phone' inputmode='tel' autocomplete='tel' placeholder='(512) 555-0123' aria-label='Mobile number' required><button class='btn primary'>Text me</button></div>
      <label class='tm-ok'><input type='checkbox' name='ok' required><span>Text me when this show goes live. Msg &amp; data rates may apply. Reply STOP to opt out, HELP for help.</span></label>
      ${info.smsAll ? `<label class='tm-ok'><input type='checkbox' name='all'><span>Also text me when future Manifest Texas shows go live.</span></label>` : ''}
      <p class='err' style='margin:4px 0 0'></p>
    </form>`;
  const f = card.querySelector('#tmForm'), ph = f.phone;
  ph.addEventListener('input', () => { const a = ph.value, b = fmt(a); if (b !== a) ph.value = b });
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const err = f.querySelector('.err'), btn = f.querySelector('button');
    err.textContent = '';
    if (!f.ok.checked) { err.textContent = 'Tick the box to agree to get texts.'; return }
    btn.disabled = true; btn.textContent = 'Sending…';
    try {
      const r = await api('/api/fan', { a: 'text', slug, phone: ph.value, consent: true, all: !!(f.all && f.all.checked) });
      store.set(KEY, { phone: r.phone, raw: ph.value });
      render();
    } catch (x) { err.textContent = x.message; btn.disabled = false; btn.textContent = 'Text me' }
  });
}

document.addEventListener('click', async e => {
  if (!e.target.closest || !e.target.closest('[data-tm-off]')) return;
  const done = store.get(KEY);
  try { if (done && done.raw) await api('/api/fan', { a: 'text', do: 'off', slug, phone: done.raw }) } catch { }
  store.del(KEY); render();
});

// Keep the card just after the live extras (live2.js redraws #xtra), or at the end of the page.
function place() {
  if (!card) return;
  const app = document.getElementById('app'), x = document.getElementById('xtra');
  if (!app || app.querySelector('.empty')) return;
  if (x) { if (card.previousElementSibling !== x) x.after(card) }
  else if (!card.isConnected) app.appendChild(card);
}

async function start() {
  if (!slug) return;
  try { info = await api('/api/fan?a=live&slug=' + encodeURIComponent(slug)) } catch { return }
  if (!info || !info.sms) return;
  card = document.createElement('section');
  card.className = 'card'; card.id = 'textme';
  render(); place();
  new MutationObserver(() => place()).observe(document.getElementById('app'), { childList: true, subtree: true });
  // once the show goes live the sign-up is pointless: take it away
  every(60000, async () => {
    try { const d = await api('/api/fan?a=live&slug=' + encodeURIComponent(slug)); if (!d.sms && card) { card.remove(); card = null } } catch { }
  });
}
start();
