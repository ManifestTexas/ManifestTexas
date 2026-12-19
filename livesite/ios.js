// Runs only inside the Manifest Live iPhone app (the app loads it; window.mtlNative talks to Swift).
// Digital purchases (tickets, tips, Keep the show, squad tickets, Manifest Pass) go through Apple in-app purchase,
// as the App Store requires: the page's checkout call is answered here instead of opening Stripe. Merch is physical,
// so it keeps using Stripe. Nothing else on the page changes.
import { toast, modal, share, copy, esc } from './common.js';
import './alerts.js'; // the go-live alerts card on the app home

const N = window.mtlNative;
const realFetch = window.fetch.bind(window);
const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
const ios = b => realFetch('/api/ios', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) })
  .then(async r => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Something went wrong.'); return d });

function kindOf(url, b) {
  const p = new URL(url, location.href).pathname;
  if (p === '/api/public' && b.a === 'checkout') return 'ticket';
  if (p === '/api/public' && b.a === 'tip') return 'tip';
  if (p === '/api/public' && b.a === 'keep' && b.do === 'checkout') return 'keep';
  if (p === '/api/fan' && b.a === 'squad' && b.do === 'buy') return 'squad';
  if (p === '/api/fan' && b.a === 'pass' && b.do === 'checkout') return 'pass';
  return '';
}
async function buy(kind, b) {
  try {
    const it = await ios({ ...b, a: 'intent', kind });
    const r = await N('buy', { product: it.product, token: it.token, qty: it.qty });
    if (!r || r.cancelled) return J({ error: 'Purchase canceled.' }, 400);
    if (r.pending) return J({ error: 'Your purchase is waiting for approval. It shows up here once it goes through.' }, 400);
    const out = await ios({ a: 'redeem', tid: r.tid });
    await N('finish', { tid: r.tid }).catch(() => {});
    return J({ url: land(out) });
  } catch (e) { return J({ error: e.message || 'The purchase did not go through.' }, 400) }
}
// Where to go after a purchase, with the ticket or membership saved on this phone like the website does.
function land(o) {
  if (o.member) { localStorage.setItem('mtl:member', JSON.stringify(o.member)); return '/pass' }
  if (o.pass) localStorage.setItem('mtl:pass:' + o.slug, JSON.stringify({ pass: o.pass, tier: o.tier, name: o.name }));
  const base = '/watch/' + encodeURIComponent(o.slug);
  if (o.codes) { sessionStorage.setItem('mtl:sqcodes', JSON.stringify(o.codes)); return base + '?squadios=1' }
  return base + (o.kind === 'tip' ? '?tipped=1' : '');
}

if (typeof N === 'function' && !window.__mtlIos) {
  window.__mtlIos = 1;
  window.fetch = (input, init = {}) => {
    try {
      const url = typeof input === 'string' ? input : input.url;
      if (String(init.method || 'GET').toUpperCase() === 'POST' && typeof init.body === 'string') {
        const kind = kindOf(url, JSON.parse(init.body));
        if (kind) return buy(kind, JSON.parse(init.body));
      }
    } catch { }
    return realFetch(input, init);
  };
  // A purchase that went through while the app was closed or waiting for approval (Ask to Buy): the app
  // confirms it with the server and hands the result here, so the ticket or membership lands on this phone.
  window.__mtlRedeemed = o => { try { const url = land(o); toast('Your purchase went through 🎉'); setTimeout(() => { location.href = url }, 900) } catch { } };
  // Manifest Pass page: Apple's subscription terms under the Join button, and Restore for a new phone.
  if (location.pathname.replace(/[/]$/, '') === '/pass') {
    const addTerms = () => {
      const jf = document.getElementById('jf');
      if (!jf || document.getElementById('iosterms')) return;
      const p = document.createElement('div'); p.id = 'iosterms'; p.className = 'fine'; p.style.marginTop = '10px';
      p.innerHTML = `Billed to your Apple Account every month. It renews automatically unless you cancel at least 24 hours before the month ends. Cancel anytime in Settings → your name → Subscriptions. <a href='https://www.apple.com/legal/internet-services/itunes/dev/stdeula/'>Terms of Use</a> · <a href='/privacy'>Privacy Policy</a><br><button class='btn sm ghost' type='button' data-restore style='margin-top:8px'>Restore my App Store membership</button>`;
      jf.after(p);
    };
    new MutationObserver(addTerms).observe(document.getElementById('app') || document.body, { childList: true, subtree: true });
    addTerms();
    document.addEventListener('click', async e => {
      const b = e.target.closest('[data-restore]'); if (!b) return;
      b.disabled = true; b.textContent = 'Checking with Apple…';
      try {
        const r = await N('restore', {});
        if (!r || !r.tid) { toast('No Manifest Pass found on this Apple Account.', true); return }
        location.href = land(await ios({ a: 'redeem', tid: r.tid }));
      } catch (x) { toast(x.message || 'Could not restore your membership.', true) }
      finally { b.disabled = false; b.textContent = 'Restore my App Store membership' }
    });
  }
  const q = new URLSearchParams(location.search), clean = k => { const u = new URL(location.href); u.searchParams.delete(k); history.replaceState(null, '', u.pathname + u.search + u.hash) };
  if (q.get('tipped')) { clean('tipped'); setTimeout(() => toast('Tip sent. It shows up in the chat and on the venue screen.'), 400) }
  if (q.get('squadios')) {
    clean('squadios');
    const codes = JSON.parse(sessionStorage.getItem('mtl:sqcodes') || '[]'); sessionStorage.removeItem('mtl:sqcodes');
    const slug = location.pathname.split('/')[2] || '';
    const links = codes.map(c => `${location.origin}/watch/${slug}?code=${c}`);
    if (links.length) setTimeout(() => modal(`<h2>Tickets for your friends 🎟️</h2><p class='steel'>Send each friend one link. Each opens one ticket.</p>${links.map((l, i) => `<div class='copybox' style='margin-top:8px'><code>Friend ${i + 1}</code><button class='btn sm' data-l='${esc(l)}'>Send</button></div>`).join('')}<button class='btn block' style='margin-top:12px' data-all>Copy all links</button>`, {
      onOpen: sh => sh.addEventListener('click', e => { const b = e.target.closest('[data-l]'); if (b) share('Your ticket', b.dataset.l); if (e.target.closest('[data-all]')) copy(links.join(' '), 'All links copied') })
    }), 500);
  }
}
