// Manifest Texas's fee on tips, one artist at a time (0 to 20%), for a bigger artist's deal.
//   /admin#djs   each approved channel's level and cut (set on the Money page) and a Tip fee picker on its card
//   /studio#me   the payouts card says what the artist keeps of each tip, when their tip rate isn't the ticket rate
// Sits beside what admin.js draws, so admin.js does not change.
import { $, $$, api, esc, toast, store, busy } from './common.js';

const app = $('#app');
const STUDIO = location.pathname.startsWith('/studio');
const A = body => api('/api/admin', body, { headers: { authorization: 'Bearer ' + store.get(STUDIO ? 'mtl:dj' : 'mtl:admin') } });
const STRIPE_ON_10 = 59; // Stripe's card fee on a $10 tip (2.9% + 30¢), in cents
const usd = c => '$' + (c / 100).toFixed(2);

const css = document.createElement('style');
css.textContent = `
.tipfee { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--line); }
.tipfee > b { flex: 1 1 100%; font-size: 14px; }
.tipfee select { width: auto; flex: 1 1 160px; min-width: 0; min-height: 44px; margin: 0; padding: 8px 10px; border-radius: var(--r); border: 1px solid var(--line2); background: var(--panel2); color: inherit; font: inherit; }
.tipfee .btn { flex: none; min-height: 44px; }
.tipfee .tfnote { flex: 1 1 100%; margin: 0; font-size: 12.5px; color: var(--steel); }
.tipfee .tfnote.loss { color: var(--warn, #ffb547); }
`;
document.head.appendChild(css);

let data = null, loading = null;
function load() {
  if (data) return Promise.resolve(data);
  const P = a => api('/api/pay', { a }, { headers: { authorization: 'Bearer ' + store.get(STUDIO ? 'mtl:dj' : 'mtl:admin') } });
  if (!loading) loading = (STUDIO ? P('cut').then(r => ({ fee: r.cut, tip: r.tip })) : Promise.all([A({ a: 'tipfees' }), P('cuts')]).then(([r, c]) => ({ ...r, by: c.by }))).then(r => (data = r)).catch(() => null).finally(() => { loading = null });
  return loading;
}

/* ---------- Manifest Texas: the Artists tab ---------- */
// What a $10 tip turns into at this rate, so a very low rate shows plainly that the card fee comes out of Manifest Texas's side.
function note(pct) {
  const mt = Math.round(1000 * pct / 100), net = mt - STRIPE_ON_10;
  return { loss: net < 0, text: `On a $10 tip: the artist gets ${usd(1000 - mt)}, you keep ${usd(mt)} and Stripe's card fee (about ${usd(STRIPE_ON_10)}) comes out of yours${net < 0 ? `, so you lose ${usd(-net)} on it` : ''}.` };
}
const cutOf = id => { const x = (data.by || {})[id]; return x ? x.own != null ? x.own : x.usual : data.fee };   // this channel's cut on tickets
function picker(id) {
  const own = data.fees[id], usual = cutOf(id), max = data.max, lv = data.by[id];
  const opts = [`<option value="">Same as tickets (${esc(usual)}%)</option>`];
  for (let v = Math.min(max, 100); v >= 0; v--) if (v !== usual) opts.push(`<option value="${v}" ${own === v ? 'selected' : ''}>${v}%</option>`);
  const cur = own != null ? own : usual, n = note(cur);
  return `${lv ? `<div class="tipfee"><b>${esc(lv.name)} · keeps ${esc(+(100 - usual).toFixed(1))}% of tickets${lv.own != null ? ' (own deal)' : ''}</b><button type="button" class="btn sm" data-go="#money">Level and cut</button></div>` : ''}<form class="tipfee" data-tf="${esc(id)}"><b>Tip fee</b>
    <select name="fee" aria-label="Manifest Texas fee on this artist's tips">${opts.join('')}</select>
    <button class="btn sm" type="submit">Save</button>
    <p class="tfnote${n.loss ? ' loss' : ''}">${esc(n.text)}</p></form>`;
}
function syncAdmin() {
  if (location.hash !== '#djs' || !store.get('mtl:admin')) return;
  const dv = $('#dv', app); if (!dv) return;
  const btns = $$('[data-reset]', dv); if (!btns.length) return;
  if (!data) { load().then(r => r && syncAdmin()); return }
  for (const b of btns) {
    const card = b.closest('.card');
    if (!card || card.querySelector('.tipfee')) continue;
    card.insertAdjacentHTML('beforeend', picker(b.dataset.reset));
  }
}
app.addEventListener('change', e => {
  const f = e.target.closest('form.tipfee'); if (!f || !data) return;
  const v = f.fee.value, n = note(v === '' ? cutOf(f.dataset.tf) : +v), p = f.querySelector('.tfnote');
  p.textContent = n.text; p.classList.toggle('loss', n.loss);
});
app.addEventListener('submit', async e => {
  const f = e.target.closest('form.tipfee'); if (!f) return;
  e.preventDefault(); e.stopPropagation();
  const b = f.querySelector('button'); busy(b, true);
  try {
    const r = await A({ a: 'settipfee', dj: f.dataset.tf, fee: f.fee.value });
    if (r.own == null) delete data.fees[r.dj]; else data.fees[r.dj] = r.own;
    toast(r.own == null ? `${r.name}'s tips are back to ${r.tip}%, the same as tickets.` : `Manifest Texas now keeps ${r.tip}% of ${r.name}'s tips. New tips only.`);
  } catch (x) { toast(x.message, true) }
  busy(b, false);
}, true);

/* ---------- the artist: Payouts & profile ---------- */
function syncStudio() {
  if (location.hash !== '#me' || !store.get('mtl:dj')) return;
  const p = $$('p', app).find(x => !x.dataset.tf && /of every ticket and tip/.test(x.textContent));
  if (!p) return;
  if (!data) { load().then(r => r && syncStudio()); return }
  p.dataset.tf = '1';
  const { fee, tip } = data;
  if (!(isFinite(fee) && isFinite(tip)) || fee === tip) return;
  p.innerHTML = p.innerHTML
    .replace(/(<b>)?(\d+(?:\.\d+)?)%(<\/b>)? of every ticket and tip goes/, (m, b1, v, b2) => `${b1 || ''}${v}%${b2 || ''} of every ticket and ${b1 || ''}${100 - tip}%${b2 || ''} of every tip go`)
    .replace(/Manifest Texas keeps (\d+(?:\.\d+)?)%\./, `Manifest Texas keeps ${esc(fee)}% of tickets and ${esc(tip)}% of tips.`);
}

const sync = () => { try { STUDIO ? syncStudio() : syncAdmin() } catch (e) { console.error('[tipfee]', e) } };
let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; sync() }) }).observe(app, { childList: true, subtree: true });
window.addEventListener('hashchange', () => queueMicrotask(sync));
sync();
