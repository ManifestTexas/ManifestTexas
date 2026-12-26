// The night of a mix competition, run from the host's phone: the Live card in the control room (and in the Studio, for a channel's own competition).
// lessonhost.js puts the card in place, keeps the data fresh and takes the taps. This file draws it:
//   On now      who it is, a clock, the judges and the crowd, and what there is to do. If a DJ's picture stops, it says so here
//   Just played the scores to show and the name to reveal, for as long as that hasn't been done
//   Still to play, in the running order   Standings, best first   The judges' panel: who's in, who's on the screen
//   The bar     at the foot of the card, always in the same place: who's on, and the one next step. Every change counts down, and that's where it's called off
// Before the show is live it's all a rehearsal: fans see none of it, and going live clears it (lib/play.js).
import { esc } from './common.js';
import { ic } from './icons.js';
import { mmss } from './lessonplay.js';
import { DOTS, list, plural } from './sheets.js';
import { showTime } from './time.js';

const SET = 600;   // a set is about ten minutes: the clock turns gold for the last one
const two = v => v == null ? '–' : (+v).toFixed(2), fmt = s => mmss(Math.max(0, s)), more = (id, n) => `<button type='button' class='btn sm ghost ic1' data-nmore='${esc(id)}' aria-haspopup='menu' aria-expanded='false' aria-label='More for ${esc(n)}'>${DOTS}</button>`;
export const called = e => e.blind ? `Mix #${e.num}, ${e.n}` : e.n;   // what fans see, and who it is
const isOn = e => !e.live || !e.booth || e.booth.ready, ready = e => e.ok && isOn(e);
const toPlay = X => (X.data.flips || []).filter(e => !e.pl && !(X.now && X.now.id === e.id)), table = X => (X.data.flips || []).filter(e => e.pl || (X.now && X.now.id === e.id)).sort((a, b) => (a.sc === null) - (b.sc === null) || a.rank - b.rank || b.v - a.v);
const judged = X => (X.data.judges || []).length > 0 && (X.data.lesson || {}).weight !== 0;
const missing = (X, e) => judged(X) ? (X.data.judges || []).filter(j => !(e.js && e.js[j.id])) : [];
function waits(X, e) {   // who still has to score it
  const all = (X.data.judges || []).length, no = missing(X, e); if (!judged(X)) return '';
  return !no.length ? (all === 1 ? `${X.data.judges[0].n} has scored.` : `All ${all} judges have scored.`) : no.length === all ? 'No judge has scored yet.' : `Waiting for ${list(no.map(j => j.n))}.`;
}
const voted = e => e.h ? `${e.v} of ${plural(e.h, 'person', 'people')} here voted.` : e.v ? `${plural(e.v, 'vote')}.` : 'No votes yet.';
const where = e => e.live ? (e.booth ? (e.booth.ready ? 'Booth on' : 'Booth off') : 'On your stream') : '';

export const nightHtml = () => `<h2 style='margin:0 0 6px' data-p='ctitle'></h2>
  <div data-p='test'></div><div data-p='win'></div><div data-p='now'></div><div data-p='done'></div><div data-p='baton'></div><div data-p='held'></div>
  <div data-p='queue'></div><div data-p='table'></div><div data-p='jpanel'></div>
  <label class='check' style='margin-top:18px'><input type='checkbox' data-p='hear'><span>Hear the mixes here too. Leave it off if your stream already picks up this computer’s sound</span></label>
  <p class='fine'>The crowd’s score is the share of the people here who vote for a set: 62 of 100 is a 6.2. So it’s fair to play first or last, and a score that has been on the screens never moves because of somebody else’s votes. The same total is settled by the judges, then the crowd.</p>
  <div class='nbar' data-p='bar' role='group' aria-label='The next step'></div>`;

// X: { live, data, st, pnl, off, part, title, split, cd, CDS, mixSays } (lessonhost.js)
export function paintNight(X) {
  const { live, data, part } = X, s = X.st, es = data.flips || [], L = data.lesson || {}, t = Date.now() + X.off, sg = data.stage || { on: 'main' }, put = (k, h) => part(live, `[data-p=${k}]`, h);
  const now = X.now = es.find(e => s.m === 'flip' && e.id === s.f) || null, q = toPlay(X), nx = q.find(ready), rows = table(X), played = rows.filter(e => e.pl), on = data.status === 'live';
  put('ctitle', `${ic('trophy')}${esc(X.title)}`);
  put('test', data.status === 'scheduled' ? `<div class='lsnote'><b>Until you go live, this is a rehearsal</b><p>Try everything. The judges see it, fans don’t, and it’s cleared when you tap Go live.</p>${played.length || now ? `<button type='button' class='btn sm' data-x='fresh'>Clear it now</button>` : ''}</div>` : '');
  put('win', s.w ? `<div class='nwin'>${ic('trophy')}<div><b>${esc(s.w.n)}</b><small>${s.w.at ? `Named the winner at ${esc(showTime(s.w.at).at)}` : 'The winner'}${data.status === 'scheduled' ? ', in this rehearsal' : ''}</small></div><button type='button' class='btn sm' data-x='uncrown'>Take it back</button></div>` : '');

  // on now
  const shows = e => { const up = s.sr && s.sr.fid === e.id && t - s.sr.at < 14000; return `<button type='button' class='btn' data-scores='${esc(e.id)}' ${e.sc === null || up ? 'disabled' : ''}>${ic('chart')}${up ? 'On the screens' : e.shown != null ? 'Show them again' : 'Show the scores'}</button>` };
  const open = s.bv && !s.bv.done, baton = now && now.live && (L.baton || []).length > 1, away = now && now.live && now.booth && !X.next;
  put('now', now ? `<section class='nnow'><div class='nh'><div><small>${now.live ? now.booth && sg.on === now.booth.id ? 'On now, from their booth' : 'On now, on your stream' : s.over ? 'The mix has ended' : s.p ? 'Playing on every phone' : 'Stopped'}</small><b>${esc(called(now))}</b></div><span class='nclk' data-p='clk'></span></div>
      ${away && sg.on === now.booth.id && !now.booth.ready ? `<div class='nbad'>${ic('alert')}<p><b>Their picture stopped.</b> Fans see nothing move until it’s back.</p><button type='button' class='btn sm' data-main='${esc(now.id)}'>Back to your stream</button></div>`
      : away && sg.on === 'main' && now.booth.ready ? `<div class='nbad quiet'>${ic('screen')}<p>Fans see your stream, not their booth.</p><button type='button' class='btn sm' data-again='${esc(now.id)}'>Put them back on</button></div>` : ''}
      <p class='nst'>${esc(voted({ ...now, v: s.fv != null ? s.fv : now.v }))} ${esc(waits(X, now))}</p>
      <div class='lsen'><span>${ic('energy')}Crowd energy</span><i><em style='width:${Math.round((s.en || 0) * 100)}%'></em></i><b>${Math.round((s.en || 0) * 100)}%</b></div>
      <div class='nact'>${shows(now)}${now.live ? baton ? `<button type='button' class='btn' data-x='bstart' ${open ? 'disabled' : ''}>${ic('music')}Baton vote</button>` : '' : now.blind ? `<button type='button' class='btn' data-reveal='${esc(now.id)}'>${ic('hidden')}Reveal who it is</button>` : ''}<button type='button' class='btn' data-x='stop'>${ic('stop')}${now.live ? 'Their set is over' : 'Stop the mix'}</button></div></section>` : '');
  // just played: its scores haven't been on the screens, or nobody knows yet who made it
  const last = !data.locked && played.filter(e => !(now && now.id === e.id)).sort((a, b) => b.on - a.on)[0], todo = last && (last.shown == null || last.blind) && last;
  put('done', todo ? `<section class='nnow done'><div class='nh'><div><small>Just played</small><b>${esc(called(todo))}</b></div></div><p class='nst'>${esc(voted(todo))} ${esc(waits(X, todo))}</p>
      <div class='nact'>${shows(todo)}${todo.blind ? `<button type='button' class='btn' data-reveal='${esc(todo.id)}'>${ic('hidden')}Reveal who it is</button>` : ''}</div></section>` : '');
  const bv = s.bv, bn = id => { const e = es.find(x => x.id === id); return e ? called(e) : '' };
  put('baton', !bv ? '' : open ? `<div class='lswin'>${ic('music')}Baton vote, <span data-p='bvleft'>${Math.max(0, Math.ceil((bv.end - t) / 1000))}</span> seconds left<br>${bv.opts.map((o, i) => `${esc(o)} <b>${bv.counts[i]}</b>`).join(', ')}<div style='margin-top:10px'><button type='button' class='btn sm' data-x='bend'>Close the vote</button></div></div>`
    : now && (bv.f === now.id || bv.nf === now.id) ? `<div class='lswin'>${ic('music')}The baton is <b>${esc(bv.win || '–')}</b>. ${bv.f === now.id ? `${esc(now.n)} lands on it${bv.nf ? `, ${esc(bn(bv.nf))} opens with it` : ''}.` : `${esc(now.n)} opened with it.`}</div>` : '');
  const h = data.held || {}, whyH = [h.net ? `${h.net} came from one connection` : '', h.phone ? `${h.phone} from a phone that had voted already` : '', h.away ? `${h.away} from a ticket that isn’t in the room` : ''].filter(Boolean);
  put('held', h.n ? `<div class='lsnote'><b>${plural(h.n, 'vote')} ${h.n === 1 ? 'is' : 'are'} waiting for you</b><p>${esc(list(whyH))}. That’s a watch party on one Wi-Fi, or somebody voting again and again.</p><div class='row' style='gap:8px'><button type='button' class='btn sm' data-held='1'>Count ${h.n === 1 ? 'it' : 'them'}</button><button type='button' class='btn sm ghost' data-held='0'>Leave ${h.n === 1 ? 'it' : 'them'} out</button></div></div>` : '');

  // still to play, in the running order
  put('queue', es.length ? `<div class='lsrow nhd'><h3>Still to play</h3>${q.length ? `<div class='ncd'><small>Countdown</small><div class='chips' role='radiogroup' aria-label='Countdown before a change'>${X.CDS.map(([x, l]) => `<button type='button' role='radio' aria-checked='${X.cd === x}' data-cd='${x}' class='${X.cd === x ? 'on' : ''}'>${l}</button>`).join('')}</div></div>` : ''}</div>
      ${q.length ? q.map((e, i) => `<div class='lsli lsrank'><span class='lsno'>${i + 1}</span><div class='grow'><b>${esc(e.n)}</b><small>${e.live ? where(e) : `${e.blind ? `Mix #${e.num}. ` : ''}${esc(X.mixSays(e))}`}</small></div>
        ${e.live || e.ok ? `<button type='button' class='btn sm' data-flip='${esc(e.id)}'>${e.live ? 'Put on' : 'Play'}</button>` : ''}${more(e.id, e.n)}</div>`).join('') : `<p class='muted small' style='margin:8px 0 0'>Everybody has played.</p>`}` : `<p class='muted'>No entries yet. DJs you approve in Pre-show land here.</p>`);
  // the standings, once somebody has played
  const lead = played.filter(e => e.sc !== null && e.rank === Math.min(...played.filter(x => x.sc !== null).map(x => x.rank))), second = played.filter(e => e.sc !== null && !lead.includes(e))[0], holes = played.map(e => [e, missing(X, e)]).filter(([, m]) => m.length);
  put('table', rows.length ? `<div class='lsrow nhd'><h3>Standings</h3><small class='steel'>${esc(X.split)}</small></div>
      ${rows.map(e => `<div class='lsli lsrank${e.sc !== null && e.rank === 1 ? ' lsfirst' : ''}'><span class='lsno'>${e.sc === null ? '–' : e.rank}</span><div class='grow'><b>${esc(called(e))}</b><small>${e.h ? `${e.v} of ${e.h} voted` : plural(e.v, 'vote')}${judged(X) ? `, judges ${two(e.ba)} (${e.bn} of ${data.judges.length})` : ''}${e.pk ? `, energy ${e.pk}%` : ''}${e.tie ? '. A tie' : ''}</small>${e.shown != null && e.sc !== null && Math.abs(e.shown - e.sc) > .004 ? `<small class='nch'>${two(e.shown)} on the screens. A score came in after that</small>` : ''}</div><span class='lsscore'>${two(e.sc)}</span>${more(e.id, e.n)}</div>`).join('')}
      ${s.w || !lead.length ? '' : `<div class='ncrown'>${lead.length > 1 ? `<p><b>A tie at ${two(lead[0].sc)}.</b> The judges and the crowd both put them level, so it’s your pick.</p>` : `<p>${esc(lead[0].n)} leads with ${two(lead[0].sc)}${second ? `. Second is ${esc(second.n)}, ${two(second.sc)}` : ''}.</p>`}${holes.length ? `<p class='fine'>${holes.slice(0, 3).map(([e, m]) => `${esc(list(m.map(j => j.n)))} ${m.length === 1 ? 'hasn’t' : 'haven’t'} scored ${esc(e.n)}`).join('. ')}${holes.length > 3 ? `, and ${holes.length - 3} more` : ''}.</p>` : ''}
        <div class='row' style='gap:8px;flex-wrap:wrap'>${lead.slice(0, 4).map(e => `<button type='button' class='btn sm vip' data-win='${esc(e.id)}'>${ic('trophy')}Crown ${esc(e.n)}</button>`).join('')}</div></div>`}` : '');

  // the judges' panel: who's in, and who's on the screen
  const P = X.pnl || {}, jb = P.judges || data.judges || [], jin = jb.filter(j => j.live), air = sg.on === 'panel' || (sg.next && sg.next.id === 'panel'), seen = jin.filter(j => j.seat >= 0).length, cost = air || jin.length ? (P.here || 0) * Math.min(4, Math.max(1, seen || jin.length)) / 1000 : 0;
  const state = j => !j.live ? 'Not in yet' : `${j.out ? 'Off the screen' : !air ? 'In, ready to go on' : j.seat >= 0 ? sg.on === 'panel' ? 'On air' : 'Going on air' : 'In, waiting for a place'}${j.cam === false ? ', camera off' : ''}${j.mic === false ? ', on mute' : ''}`;
  put('jpanel', jb.length ? `<div class='lsrow nhd'><h3>The judges’ panel</h3><small class='steel'>${jin.length} of ${jb.length} in</small></div>
      <p class='fine' style='margin:2px 0 6px'>The judges talk it over live from their own links, like a video call. On air, fans see up to four of them, on the show and in the Judges’ Chamber in VR.${cost >= .02 ? ` With ${plural(P.here, 'person', 'people')} here the cameras cost about $${cost.toFixed(2)} a minute on air.` : ''}</p>
      ${jb.map(j => `<div class='lsli lsj'><i class='jdot${!j.live ? '' : air && j.seat >= 0 ? ' air' : ' in'}'></i><div class='grow'><b>${esc(j.n)}</b><small>${state(j)}</small></div>${!j.live ? `<button type='button' class='btn sm' data-jshare='${esc(j.id)}' aria-label='Send ${esc(j.n)} their link'>${ic('share')}Send link</button>`
        : j.out ? `<button type='button' class='btn sm' data-jon='${esc(j.id)}'>Let them on</button>` : air && j.seat < 0 ? `<button type='button' class='btn sm' data-jon='${esc(j.id)}'>Swap them in</button>` : `<button type='button' class='btn sm ghost' data-joff='${esc(j.id)}'>${air ? 'Take off' : 'Leave off'}</button>`}</div>`).join('')}` : '');

  /* ---------- the bar ---------- */
  const n = X.next, onAir = sg.on === 'panel', leadBtn = !s.w && !q.length && lead.length === 1 && !now, first = q[0], late = first && nx && first !== nx ? first : first && !nx ? first : null;
  const jbtn = jb.length && !onAir ? `<button type='button' class='btn' data-x='panel-on'>${ic('mic')}Judges</button>` : '';
  const main = nx ? `<button type='button' class='btn ${onAir ? '' : 'primary'}' data-flip='${esc(nx.id)}'>${ic('next')}<span>${onAir ? 'Next DJ' : `${played.length || now ? 'Next up' : 'Start with'}: ${esc(called(nx))}`}</span></button>` : now ? '' : leadBtn ? `<button type='button' class='btn primary' data-win='${esc(lead[0].id)}'>${ic('trophy')}<span>Crown ${esc(lead[0].n)}</span></button>` : '';
  const line = onAir ? `<i class='jdot air'></i><b>The judges are on air</b><span data-p='clk2'></span>` : now ? `<i class='jdot${on ? ' air' : ' in'}'></i><b>${esc(called(now))}</b><span data-p='clk2'></span>` : late ? `<span class='g'>${esc(late.n)} is ${nx ? 'first' : 'next'}, but ${late.live ? 'their booth isn’t on' : 'their mix isn’t in'}</span>` : s.w ? `<span class='g'>${esc(s.w.n)} won it</span>` : !es.length ? '' : `<span class='g'>${q.length ? 'Nobody is on' : 'Everybody has played'}</span>`;
  put('bar', !es.length && !jb.length ? '' : n ? `<div class='nb1'><span class='nbn' data-p='stcd'>${Math.max(0, Math.ceil((n.at - t) / 1000))}</span><p><small>${n.back ? 'Going back to' : 'Going on next'}</small><b>${esc(n.name)}</b></p><button type='button' class='btn' data-x='hold'>Call it off</button></div>`
    : `${line ? `<div class='nb0'>${line}</div>` : ''}<div class='nb2'>${onAir ? `<button type='button' class='btn primary' data-x='panel-off'>${ic('stop')}<span>Back to the show</span></button>` : ''}${main}${jbtn}</div>`);
  tickNight(X);
}

// what's counting down: a DJ or the end of a set (the competition), the judges or the way back (the stage)
export function counting(data, st, off) {
  const t = Date.now() + off, sg = (data && data.stage) || {}, nx = st && st.nx;
  if (nx && nx.at > t - 1500) { const e = (data.flips || []).find(x => x.id === nx.f); return { at: nx.at, name: nx.f ? (e ? called(e) : nx.n) : 'Your stream', back: !nx.f } }
  return sg.next && sg.next.at > t - 1500 ? { at: sg.next.at, name: sg.next.id === 'main' ? 'Your stream' : sg.next.name || 'A guest', back: sg.next.id === 'main' } : null;
}
// the clocks, every second, without drawing anything again
export function tickNight(X) {
  const { live, data } = X, s = X.st, t = Date.now() + X.off, q = k => live.querySelector(`[data-p=${k}]`), say = (el, v) => { if (el && el.textContent !== v) el.textContent = v };
  const sec = s.p ? (t - s.at) / 1000 : s.pos || 0, now = X.now, len = now && !now.live ? now.d : 0, a = q('clk'), b = q('clk2'), c = q('stcd'), v = q('bvleft'), sg = data.stage || {};
  if (now) {
    say(a, len ? `${fmt(Math.min(len, sec))} of ${fmt(len)}` : fmt(sec)); if (a) { a.classList.toggle('len', !!len); a.classList.toggle('soon', len ? sec > len - 30 : sec >= SET - 60) }
  }
  say(b, sg.on === 'panel' ? fmt((t - sg.at) / 1000) : now ? len ? `${fmt(Math.max(0, len - sec))} left` : fmt(sec) : '');
  if (c && X.next) say(c, String(Math.max(0, Math.ceil((X.next.at - t) / 1000)))); if (v && s.bv) say(v, String(Math.max(0, Math.ceil((s.bv.end - t) / 1000))));
}

/* ---------- the menu behind the three dots: what there is to do with one entry ---------- */
// tap: the same taps the buttons make (lessonhost.js)
export function nightMenu(X, e, tap) {
  const q = toPlay(X), i = q.indexOf(e), at = (X.data.flips || []).map(x => x.id), to = x => at.indexOf(x.id), b = null, two = [];
  if (!e.pl && i >= 0) {
    if (e.live && e.booth) two.push({ i: 'screen', t: 'Put them on from your stream', s: e.booth.ready ? 'They play through your own video, not their booth' : 'Their booth isn’t on. They play through your own video', on: () => tap({ main: e.id }, b) });
    if (i > 0) two.push({ i: 'next', t: 'Play them next', on: () => tap({ mv: e.id, to: to(q[0]) }, b) }, i > 1 && { i: 'up', t: 'Earlier', on: () => tap({ mv: e.id, to: to(q[i - 1]) }, b) });
    if (i < q.length - 1) two.push({ i: 'down', t: 'Later', on: () => tap({ mv: e.id, to: to(q[i + 1]) }, b) });
    two.push('-', !e.live && e.up ? { i: 'share', t: 'Send their upload link', on: () => tap({ upl: e.id }, b) } : e.live && !X.DJ ? { i: 'share', t: 'Send their booth link', on: () => tap({ booth: e.id }, b) } : null, { i: 'trash', t: 'Take them off the lineup', on: () => tap({ delflip: e.id }, b) });
  } else {
    two.push(e.sc !== null && { i: 'chart', t: e.shown != null ? 'Show the scores again' : 'Show the scores', s: 'On every phone, the venue’s screen and in VR', on: () => tap({ scores: e.id }, b) }, e.blind && { i: 'hidden', t: 'Reveal who it is', on: () => tap({ reveal: e.id }, b) },
      !(X.now && X.now.id === e.id) && { i: 'repeat', t: e.live ? 'Put them on again' : 'Play it again', on: () => tap({ flip: e.id, sure: 1 }, b) }, '-', { i: 'trophy', t: 'Crown them', on: () => tap({ win: e.id }, b) });
  }
  return two;
}
// what the question says before somebody is crowned: the score, who's second, and who still has to score
export function crownSays(X, e) {
  const all = table(X).filter(x => x.sc !== null), other = all.find(x => x !== e), up = other && other.sc !== null && (e.sc === null || other.rank < e.rank), no = table(X).map(x => [x, missing(X, x)]).filter(([, m]) => m.length), left = toPlay(X).filter(x => x.ok || x.live);
  return [e.sc === null ? 'They don’t have a score yet.' : `${two(e.sc)}${other ? up ? `, but ${other.n} is ahead with ${two(other.sc)}` : e.tie ? `, level with ${other.n}` : `. Second is ${other.n}, ${two(other.sc)}` : ''}.`, no.length ? `${list(no[0][1].map(j => j.n))} ${no[0][1].length === 1 ? 'hasn’t' : 'haven’t'} scored ${no[0][0].n}${no.length > 1 ? `, and ${plural(no.length - 1, 'more set')} ${no.length === 2 ? 'is' : 'are'} waiting` : ''}.` : '', left.length ? `${plural(left.length, 'DJ')} ${left.length === 1 ? 'hasn’t' : 'haven’t'} played.` : '',
    X.data.status === 'live' ? 'Everyone watching is told, and the votes and scores close.' : X.data.status === 'ended' ? 'It goes on the competition’s page.' : 'This is a rehearsal, so nobody is told.'].filter(Boolean).join(' ');
}
