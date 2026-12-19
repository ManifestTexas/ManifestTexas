// A sponsor's own report: views, people reached and taps, show by show. Opened from a private link.
import { $, api, esc, when } from './common.js';

const app = $('#app');
const t = new URLSearchParams(location.search).get('t') || '';
const n = v => (v || 0).toLocaleString('en-US');
async function main() {
  let r;
  try { r = await api('/api/fan?a=sponsor&t=' + encodeURIComponent(t)) } catch (e) { app.innerHTML = `<div class='card' style='max-width:520px;margin:30px auto'><h1>Sponsor report</h1><p class='err'>${esc(e.message)}</p></div>`; return }
  const rate = r.views ? (r.taps / r.views * 100).toFixed(1) + '%' : '0%';
  app.innerHTML = `<div style='max-width:820px;margin:0 auto'>
    <div class='row' style='gap:14px;align-items:center'>${r.logo ? `<img src='${esc(r.logo)}' alt='' style='height:48px;max-width:160px;object-fit:contain'>` : ''}<h1 style='margin:0'>${esc(r.name)}</h1></div>
    <p class='steel'>Your sponsorship on Manifest Texas Live streams. Views count each time your logo was on a fan's screen (at most once every 30 minutes per fan).</p>
    <div class='kpis' style='margin:14px 0'><div class='kpi'><b>${n(r.views)}</b><span>Views</span></div><div class='kpi'><b>${n(r.people)}</b><span>People reached</span></div><div class='kpi'><b>${n(r.taps)}</b><span>Taps · ${rate}</span></div></div>
    <div class='card'><h2>By show</h2>${r.shows.length ? r.shows.map(s => `<div class='crowdrow small'><div class='grow'><b>${esc(s.title)}</b><div class='muted'>${esc(when(s.startsAt))}</div></div><span>${n(s.views)} views · ${n(s.people)} people · ${n(s.taps)} taps</span></div>`).join('') : `<p class='muted small'>No shows yet.</p>`}</div>
    <p class='fine'>Updated live. Questions? Reach out to Manifest Texas.</p></div>`;
}
main();
