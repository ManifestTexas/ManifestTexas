// Manifest's fee on tips, one channel at a time (0 to 20%), for a bigger artist's deal: on each channel under /admin#djs (chanadmin.js).
import { api, esc, toast, store, busy } from './common.js';

const auth = () => ({ headers: { authorization: 'Bearer ' + store.get('mtl:admin') } });
const STRIPE_ON_10 = 59;   // Stripe's card fee on a $10 tip (2.9% + 30¢), in cents
const usd = c => '$' + (c / 100).toFixed(2);

// what every channel keeps: { fees: { id: its own tip fee }, max, by: { id: { name: its level, usual, own } } }
export const shares = () => Promise.all([api('/api/admin', { a: 'tipfees' }, auth()), api('/api/pay', { a: 'cuts' }, auth())]).then(([t, c]) => ({ ...t, by: c.by })).catch(() => null);
// what a $10 tip turns into, so a very low fee shows plainly that the card fee comes out of Manifest's side
function note(pct) {
  const mt = Math.round(1000 * pct / 100), net = mt - STRIPE_ON_10;
  return `On a $10 tip they get ${usd(1000 - mt)} and you keep ${usd(mt)}. Stripe’s card fee, about ${usd(STRIPE_ON_10)}, comes out of yours${net < 0 ? `, so you lose ${usd(-net)} on it` : ''}.`;
}
export function tipForm(box, d, keep) {
  if (!keep) return; const own = keep.fees[d.id], x = keep.by[d.id], usual = x ? x.own != null ? x.own : x.usual : keep.fee, opts = [`<option value="">Same as tickets (${esc(usual)}%)</option>`];
  for (let v = Math.min(keep.max, 100); v >= 0; v--) if (v !== usual) opts.push(`<option value="${v}" ${own === v ? 'selected' : ''}>${v}%</option>`);
  box.innerHTML = `<details class="fold inner"><summary>Your fee on their tips<small>${own != null ? own + '%' : 'Same as tickets'}</small></summary><div class="in"><form><label class="field"><span>Your fee on tips</span><select name="fee">${opts.join('')}</select><small data-n>${note(own != null ? own : usual)}</small></label><button class="btn sm primary">Save the fee</button></form></div></details>`;
  const f = box.querySelector('form');
  f.addEventListener('change', () => { box.querySelector('[data-n]').textContent = note(f.fee.value === '' ? usual : +f.fee.value) });
  f.addEventListener('submit', async e => {
    e.preventDefault(); const b = f.querySelector('button'); busy(b, true);
    try { const r = await api('/api/pay', { a: 'settip', ch: d.id, fee: f.fee.value }, auth()); if (r.own == null) delete keep.fees[r.dj]; else keep.fees[r.dj] = r.own; toast(r.day ? `Saved. ${r.name} got an email, and it starts ${r.day}.` : r.own == null ? `${r.name}’s tips are back to ${r.tip}%, the same as tickets` : `You keep ${r.tip}% of ${r.name}’s tips from now on`); tipForm(box, d, keep) } catch (err) { toast(err.message, true); busy(b, false) }
  });
}
