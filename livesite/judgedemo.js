// The judges' rehearsal (/judge/demo, no link needed): the judge's own page (judge.js, judgepanel.js) with a made-up competition behind it instead of the
// server, so a judge can try the scorecard before the night, and anyone curious can sit in the chair. Nothing is sent and nothing is saved.
//   a set plays -> your score -> the scores turn over on the chamber's big screen -> the next set -> after three, the winner
// Where the host would tap on the night, the page has the button. The two mixes are our own (tools/live/beats.py).
import { esc } from './common.js';

const SETS = [
  { id: 's1', n: 'Mix #1', who: 'Glass Elevator', title: 'After Hours', blind: true, u: '/media/rehearsal-1c.m4a', d: 26.6, js: [7, 8], crowd: 8.2 },
  { id: 's2', n: 'Nora Quill', live: true, js: [8, 6], crowd: 7.1 },
  { id: 's3', n: 'Mix #2', who: 'Velvet Static', title: 'Ninth Street', blind: true, u: '/media/rehearsal-2c.m4a', d: 17.1, js: [8, 9], crowd: 9.4 }
];
const D = { at: -1, step: 'door', mine: {}, since: 0, from: '' }, now = () => Date.now(), set = () => SETS[D.at], one = x => Math.round(x * 10) / 10;
try { D.from = sessionStorage.getItem('mtl:board') || ''; sessionStorage.removeItem('mtl:board') } catch { }   // a judge who came from their own page gets a way back to it
// half the judges' average, half the crowd, as on a real night
const total = s => { const v = [D.mine[s.id], ...s.js].filter(x => x), b = v.reduce((a, x) => a + x, 0) / v.length; return one(b * .5 + s.crowd * .5) };
const name = s => s.told || !s.blind ? s.who || s.n : s.n, winner = () => SETS.slice().sort((a, b) => total(b) - total(a))[0];
const st = () => { const s = D.step === 'set' && set(); if (!s) return { r: 1, m: '', p: 0, now: now() }; if (s.u && now() - D.since > s.d * 1000) D.since += s.d * 1000; return { r: 1, m: 'flip', p: 1, f: s.id, at: D.since, pos: 0, live: s.live ? 1 : 0, fu: s.u || '', fd: s.d || 0, now: now() } };

export function answer(b) {
  if (b && b.a === 'score') { if (b.v == null) delete D.mine[b.fid]; else D.mine[b.fid] = b.v }
  const on = D.step === 'set', done = SETS.slice(0, D.at + 1);
  return { judge: { n: 'You' }, contest: { title: 'The rehearsal', weight: .5, blind: true, status: 'live', startsAt: '' }, total: SETS.length, st: st(), now: now(),
    entries: done.map(s => ({ id: s.id, n: name(s), title: s.told || !s.blind ? s.title || '' : '', blind: !!s.blind && !s.told, live: !!s.live, now: on && s === set(), mine: D.mine[s.id] || null })) };
}
export const state = st;
export const fromTop = () => { if (D.step === 'set' && set().u) D.since = now() };   // here the crowd is made up, so the mix starts when you ask to hear it
export function tap(x) {   // the buttons the host would have
  if (x === 'd-seat' || x === 'd-next') { D.at++; D.step = 'set'; D.since = now() }
  if (x === 'd-show') { D.step = 'scores'; set().told = 1 }
  if (x === 'd-win') D.step = 'win';
  if (x === 'd-again') { D.at = -1; D.step = 'door'; D.mine = {}; for (const s of SETS) delete s.told }
}
export const head = () => `<h1>The rehearsal</h1><p>Set ${D.at + 1} of ${SETS.length}. The DJs are made up, and nothing is saved.</p>`;
export const next = s => `<div class='jdn'>${D.mine[s.id] ? `<button type='button' class='btn primary block' data-x='d-show'>Show the scores</button><p>On the night the host does this. Here, it’s you.</p>` : `<p>Tap a number whenever you’re ready. You can change it until the end.</p>`}</div>`;
const card = (n, l, i, big) => `<div class='jc${big ? ' tot' : ''}' style='--i:${i}'><div><i></i><b>${n}</b></div><span>${l}</span></div>`;
// the chamber, with something on its big screen: at the door, when the scores turn over, and for the winner
export function room() {
  const s = set(), last = D.at === SETS.length - 1; if (D.step === 'set') return null;
  if (D.step === 'door') return { big: 'Judges', when: 'Sit in for two minutes', sub: 'Three made-up sets, your scores, and the moment they turn over on every screen. Nothing here is real, and nothing is saved.', act: `<button type='button' class='btn primary' data-x='d-seat'>Take your seat</button>${D.from ? `<a class='btn' href='${esc(D.from)}'>Back to your page</a>` : ''}` };
  if (D.step === 'scores') return { cards: `<p>${esc(s.n)}</p><div class='jcs'>${[card(D.mine[s.id] || '–', 'You', 0), ...s.js.map((v, i) => card(v, `Judge ${i + 2}`, i + 1)), card(s.crowd, 'Crowd', 3), card(total(s).toFixed(1), 'Total', 4.4, true)].join('')}</div>`, key: s.id,
    when: `${total(s).toFixed(1)} for ${s.n}`, sub: `${s.blind ? `It was made by ${s.who}, who is made up. ` : ''}Everyone watching sees this at the same moment, on the show and in the VR room.`, act: last ? `<button type='button' class='btn primary' data-x='d-win'>Crown the winner</button>` : `<button type='button' class='btn primary' data-x='d-next'>Next set</button>` };
  const w = winner(); return { big: name(w), when: 'The winner', sub: `${total(w).toFixed(1)} out of 10, half from the judges and half from the crowd. ${D.from ? 'On the night, your own page works just like this.' : 'That’s a night in the judge’s chair.'}`,
    act: `${D.from ? `<a class='btn primary' href='${esc(D.from)}'>Back to your page</a>` : `<a class='btn primary' href='/vr?stage=judges'>See the chamber in 3D</a><a class='btn' href='/demo/crowd'>See it from the crowd</a>`}<button type='button' class='btn' data-x='d-again'>Again</button>` };
}

/* ---------- the panel: your own camera and mic for real (they never leave the phone), two made-up judges, and a turn on air ---------- */
let inn = 0;
export async function panel(b) {
  if (b.a === 'jcam') inn = now(); if (b.a === 'jbeat' && b.on === false) inn = 0;
  const t = inn ? now() - inn : 0, air = t > 9000 && t < 30000 ? 'on' : t > 5000 && t <= 9000 ? 'soon' : '';
  return { panel: { ready: true, n: 'You', air, at: inn + 9000, max: 4, seat: air ? 0 : -1, now: now(), live: !!inn, demo: true, others: ['Judge 2', 'Judge 3'].map((n, i) => ({ id: 'd' + i, n, live: !!inn, cam: false, mic: i === 0, url: inn ? 'demo:' + i : '' })) } };
}
