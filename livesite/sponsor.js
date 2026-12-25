// A sponsor's own report (/sponsor?t=KEY): how many times their logo was seen, by how many people, and how many tapped it, show by show.
import { $, api, esc, when } from './common.js';

const app = $('#app'), t = new URLSearchParams(location.search).get('t') || '', n = v => (v || 0).toLocaleString('en-US'), HELP = 'anthonyjones@manifesttexas.com';
const sorry = (title, text) => { app.innerHTML = `<div class="enter"><h1>${title}</h1><p class="lead">${esc(text)}</p><a class="btn" href="mailto:${HELP}?subject=${encodeURIComponent('My sponsor report link')}&body=${encodeURIComponent('Please send me the link to my sponsor report.\n\nSponsor: ')}">Email us for your link</a><p class="fine" style="margin-top:16px">Or write to ${HELP}</p></div>` };
(async () => {
  if (!t) return sorry('Sponsor report', 'This page opens from the private link Manifest sent you.');
  let r; try { r = await api('/api/fan?a=sponsor&t=' + encodeURIComponent(t)) } catch (e) { return sorry('Sponsor report', e.status >= 500 || !e.status ? e.message : 'That link doesn’t work any more. Ask us for a new one.') }
  app.innerHTML = `${r.logo ? `<img class="splogo" src="${esc(r.logo)}" alt="">` : ''}<div class="pagehead"><h1 class="nm">${esc(r.name)}</h1><p>What your sponsorship did on Manifest Live. This page keeps itself up to date.</p></div>
    <div class="kpis"><div class="kpi"><b>${n(r.views)}</b><span>Times seen</span></div><div class="kpi"><b>${n(r.people)}</b><span>People reached</span></div><div class="kpi"><b>${n(r.taps)}</b><span>Taps on your logo${r.views ? `, ${(r.taps / r.views * 100).toFixed(1)}%` : ''}</span></div></div>
    <section class="sec"><h2>Show by show</h2>${r.shows.length ? `<div class="lns">${r.shows.map(s => `<div class="ln"><div class="g"><span class="n">${esc(s.title)}</span><small>${esc(when(s.startsAt))}</small><small>${n(s.people)} people, ${n(s.taps)} taps</small></div><span class="amt">${n(s.views)}<small>times seen</small></span></div>`).join('')}</div>` : '<p class="sub" style="margin-top:-6px">Your first show will be here.</p>'}</section>
    <p class="fine" style="margin-top:22px">It counts once each time your logo is on a fan’s screen, at most every 30 minutes for the same person. Questions? <a href="mailto:${HELP}">${HELP}</a></p>`;
})();
