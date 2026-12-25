// /earn: how channels get paid. The page carries the usual numbers; this puts in what the control room has set right now (api/pay.js).
import { $, $$, api, money, store } from './common.js';

let keep = [80, 85, 90];
const pct = v => +(+v).toFixed(1) + '%', f = $('#calc');
function calc() { const n = +f.n.value, p = +f.p.value; $('#cN').textContent = n.toLocaleString('en-US'); $('#cP').textContent = '$' + p; keep.forEach((k, i) => { $('#c' + i).textContent = '$' + Math.round(n * p * k / 100).toLocaleString('en-US') }); for (const r of [f.n, f.p]) r.style.setProperty('--at', (r.value - r.min) / (r.max - r.min) * 100 + '%') }
f.addEventListener('input', calc);
function paint(r) {
  keep = r.keep; keep.forEach((k, i) => { $(`[data-l='${i}']`).textContent = pct(k) }); for (const i of [1, 2]) $(`[data-n='${i}']`).textContent = `${r.need[i][0].toLocaleString('en-US')} followers and ${r.need[i][1]} show${r.need[i][1] === 1 ? '' : 's'}`;
  const range = keep[0] === keep[2] ? pct(keep[0]) : `${+keep[0].toFixed(1)} to ${pct(keep[2])}`, put = (k, v, s) => $$(`[data-k='${k}']`).forEach(el => { el.innerHTML = `${v}<small>${s}</small>` });
  put('main', range, 'is yours'); put('mem', pct(r.mem), 'is yours'); put('pool', pct(r.pool), 'is shared');
  if (r.ff) $('#ffT').textContent = `Paid tickets carry a streaming fee of ${pct(r.ff.pct)}${r.ff.flat ? ` plus ${r.ff.flat}¢` : ''}, so a $10 ticket is ${money(1000 + Math.round(10 * r.ff.pct) + r.ff.flat)}. It pays for streaming the show and running the site. It’s added to your price, not taken out of your share, and fans always see the full price first.`; else $('#ffT').textContent = 'Nothing right now. Fans pay the price you set.';
  $('#spT').textContent = `${pct(r.pool)} of what each sponsor pays goes to the Support and Headliner channels that streamed on those days, split by the minutes people spent watching each one. How much depends on the sponsors we sign, and some months there may be none.`; calc();
}
paint({ keep, need: [[0, 0], [100, 3], [500, 10]], mem: 80, pool: 55, ff: { pct: 10, flat: 50 } });
api('/api/pay?a=plan').then(paint).catch(() => { });
if (store.get('mtl:dj')) for (const a of $$('main [data-start]')) { a.href = '/studio#me'; a.textContent = 'My studio' }
