// A mix competition on the show page: what a fan sees of it. lesson.js keeps the data, plays the mixes and takes the taps; this file draws.
//   The line under the picture, whatever tab is open: who's on and your vote, the last call for the set before, the judges' scores as they go up, the winner.
//   The Contest tab: the same with room for it, the baton vote, the crowd's energy, and once there's a winner how everybody did.
import { esc } from './common.js';
import { ic } from './icons.js';

const CALL = 15e3;   // how long the line under the picture offers the last call for a set, for those who hadn't voted for it (the tab offers it as long as the vote is open)
const shown = sr => 12e3 + (sr.js || []).length * 700, two = v => v == null ? '–' : (+v).toFixed(2), nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const place = sr => sr.of > 1 ? `${sr.tie ? 'Tied for ' : ''}${nth(sr.rank)} of ${sr.of} so far` : 'The first score of the night';
// X: { st, info, t (the server's clock), voted: Set, title, over }
const live = X => X.st && X.st.m === 'flip' && X.st.f, called = X => X.st && X.st.last && X.t < X.st.last.until && !X.voted.has(X.st.last.f) ? X.st.last : null, up = X => X.st && X.st.sr && X.t - X.st.sr.at < shown(X.st.sr) ? X.st.sr : null;
// once a set's scores are on the screens its vote is closed: what was shown stays true
const shut = (X, f) => !!(X.st.w || (X.st.sr && X.st.sr.fid === f));
const btn = (X, f, text = 'Vote') => X.voted.has(f) ? `<span class='ctd'>${ic('check')}Voted</span>` : shut(X, f) ? '' : `<button type='button' class='btn primary' data-vote='${esc(f)}'>${text}</button>`;

const calling = X => { const l = called(X); return !!l && !shut(X, l.f) && (!live(X) || l.until - X.t > 45e3 - CALL) };   // the line is offering the last call right now

/* ---------- the line under the picture ---------- */
// the vote lives here and only here, always in the same place
export function row(X) {   // [html, class], or null for nothing
  const { st, t } = X; if (!st || X.over) return null; const sr = up(X), on = live(X), last = called(X), nx = st.nx;
  if (sr) return [`<div class='ctk'><small>The scores for ${esc(sr.n)}</small><span>${place(sr)}</span></div><div class='ctn'>${(sr.js.length > 6 ? [{ v: two(sr.js.reduce((a, j) => a + (j.v || 0), 0) / Math.max(1, sr.js.filter(j => j.v != null).length)) }] : sr.js).map((j, i) => `<i style='animation-delay:${.2 + i * .7}s'>${j.v == null ? '–' : j.v}</i>`).join('')}<b style='animation-delay:${.6 + Math.min(6, sr.js.length) * .7}s'>${two(sr.total)}</b></div>`, 'scr'];
  if (calling(X)) return [`<p><small>Last call</small><b>${esc(last.n)}</b></p>${btn(X, last.f)}`, ''];
  if (on) return [`<p><small>${nx && nx.at > t ? `${nx.f ? `${esc(nx.n)} is next` : 'The set is almost over'}, <span data-ctcd>${Math.max(0, Math.ceil((nx.at - t) / 1000))}</span>` : st.over ? 'That was' : 'On now'}</small><b>${esc(st.fn)}</b></p>${btn(X, st.f)}`, ''];
  if (st.w) return [`<p><small>The winner</small><b>${esc(st.w.n)}</b></p><button type='button' class='btn' data-x='tab'>How it went</button>`, 'win'];
  return null;
}

/* ---------- the Contest tab ---------- */
export function pane(X) {
  const { st, t } = X, on = live(X), last = called(X), out = {}, w = st && st.w, all = (w && w.all) || [];
  out.win = w ? `<div class='lsp-win'><p class='lsp-k'>The winner of ${esc(w.c || X.title)}</p><h3>${esc(w.n)}</h3>${w.live ? '' : `<p class='lsp-t'>With “${esc(w.t)}”</p>`}</div>${all.length > 1 ? `<div class='cttab'>${all.map(r => `<div><span>${r.r || '–'}</span><b>${esc(r.n)}</b><em>${two(r.s)}</em></div>`).join('')}</div>` : ''}` : '';
  out.now = on ? `<div class='lsp-now'><p class='lsp-k'>${st.live ? 'Playing live now' : st.over ? 'That was' : 'Playing now'}</p><h3>${esc(st.fn)}</h3>${st.blind ? `<p class='lsp-t'>A blind round: you find out who made it after the judges score.</p>` : !st.live && st.ft ? `<p class='lsp-t'>“${esc(st.ft)}”</p>` : ''}<p class='lsp-v' style='margin:12px 0 0'><b data-p='fv'>${st.fv || 0}</b> ${(st.fv || 0) === 1 ? 'vote' : 'votes'}${shut(X, st.f) ? '. The vote for this set is closed' : ''}</p>
      ${st.nx && st.nx.at > t && st.nx.f ? `<p class='lsp-t'>${esc(st.nx.n)} is next.</p>` : ''}</div>`
    : w || (!X.over && st && (st.sr || st.rvl)) ? '' : `<div class='lsp-now'><h3>${esc(X.title)}</h3><p class='lsp-t'>${X.over ? 'That’s the night.' : 'When a DJ is on, they show here, and your vote is right under the picture. Vote for every set you like.'}</p></div>`;
  out.last = last && !shut(X, last.f) && !calling(X) ? `<div class='lsp-bv'><h3>Last call for ${esc(last.n)}</h3><div class='lsp-act'><button type='button' class='btn' data-vote='${esc(last.f)}'>Vote for that set</button><span class='lsp-v'><span data-p='lcleft'>${Math.max(0, Math.ceil((last.until - t) / 1000))}</span> seconds</span></div></div>` : '';
  out.sr = st && st.sr ? `<div class='lsp-sr'><p class='lsp-k'>The scores for ${esc(st.sr.n)}</p>${st.sr.js.length ? `<div class='pads'>${st.sr.js.map((j, i) => `<div style='animation-delay:${.2 + i * .7}s'><b>${j.v == null ? '–' : j.v}</b><span>${esc(j.n)}</span></div>`).join('')}</div>` : ''}
      <p class='tot' style='animation-delay:${.4 + st.sr.js.length * .7}s'><b>${two(st.sr.total)}</b><span>${place(st.sr)}. ${st.sr.h ? `${st.sr.v} of the ${st.sr.h} people here voted for it.` : ''}</span></p></div>` : '';
  out.rvl = st && st.rvl ? `<div class='lsp-win'><p class='lsp-k'>Mix #${st.rvl.num} was</p><h3>${esc(st.rvl.n)}</h3></div>` : '';
  return out;
}
export const HOW = w => `${w >= .95 ? 'The judges decide who wins.' : w <= .05 ? 'Your votes decide who wins.' : w === .5 ? 'The judges and your votes each count for half.' : `The judges count for ${Math.round(w * 100)}%, your votes for ${100 - Math.round(w * 100)}%.`}${w >= .95 ? '' : ' The crowd’s score is the share of the people here who vote for a set, so it’s fair to play first or last.'}`;
