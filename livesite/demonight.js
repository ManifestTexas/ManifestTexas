// A sample night (/demo/night): the host's own screen (nighthost.js) on a made-up competition. Three sets, three judges and a crowd that votes, all played
// out on this page: nothing is sent, saved or heard. Over it stands the big screen everybody sees, so a tap here shows what it does there.
import { $, ask, esc, toast } from './common.js';
import { nightHtml, paintNight, tickNight, nightMenu, crownSays, counting, called } from './nighthost.js';
import { bigName } from './bigname.js';
import { menu } from './sheets.js';

const HERE = 214, LEN = 600, CDS = [[0, 'Cut'], [5, '5s'], [10, '10s']], r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;
const JUDGES = [['Ava', 'ava'], ['Marcus', 'marcus'], ['Tess', 'tess']];
const SETS = () => [
  { id: 's1', num: 1, n: 'Glass Elevator', title: 'After Hours', ok: true, blind: true, d: LEN, will: [7, 8, 8], like: .82 },
  { id: 's2', num: 2, n: 'Nora Quill', live: true, ok: true, booth: { id: 'b2', ready: true }, will: [8, 9, 7], like: .71 },
  { id: 's3', num: 3, n: 'Velvet Static', title: 'Ninth Street', ok: true, blind: true, d: LEN, will: [9, 8, 9], like: .88 }
].map(e => ({ v: 0, h: 0, js: {}, bn: 0, ba: null, sc: null, rank: 1, tie: false, pk: 0, pl: 0, on: 0, shown: null, ...e }));

export function night(app) {
  let flips, st, stage, judges, cd = 5, drawn = {}, was = '';
  const live = document.createElement('div'); live.id = 'lslive'; live.innerHTML = nightHtml();
  app.innerHTML = `<div class='dd-t'><span class='tag'>Sample</span><h1>Run the night</h1><p>This is the screen a host runs a DJ competition from, on one phone. Start with the gold button. The people are made up, and nothing you tap reaches anyone.</p></div><div class='dn-s'><img src='/assets/img/room/judges-w1.webp' alt=''><div class='dn-c' aria-live='polite'></div><small>What everybody sees</small></div>`;
  app.append(live); live.querySelector('[data-p=hear]').closest('label').remove();
  app.insertAdjacentHTML('beforeend', `<div class='dn-e'><h2>That’s a night</h2><p>The scores and the winner show on every phone, on the venue’s projector and in VR at the same moment.</p><div class='i-go'><a class='btn' href='/demo/crowd'>See it from the crowd</a><a class='btn' href='/judge/demo'>Take a judge’s seat</a><a class='btn' href='/book'>Book a stream</a></div></div>`);
  const fresh = () => { flips = SETS(); st = { m: '', p: 0, now: 0 }; stage = { on: 'main', at: 0 }; judges = JUDGES.map(([n, f], i) => ({ id: 'j' + i, n, f, live: i < 2, seat: i < 2 ? i : -1, cam: true, mic: true, out: false })); was = '' };
  const part = (root, sel, h) => { const el = root.querySelector(sel); if (!el || drawn[sel] === h) return; drawn[sel] = h; el.innerHTML = h };
  const X = () => { const data = { status: 'live', flips, judges, stage, lesson: { weight: .5 }, locked: !!st.w, held: {} }; return { live, data, st, pnl: { judges, here: 0 }, off: 0, DJ: false, part, title: 'Sample Night', split: 'Judges 50%, crowd 50%', cd, CDS, mixSays: () => 'Mix in, 10:00', next: counting(data, st, 0), now: flips.find(e => st.m === 'flip' && st.f === e.id) || null } };
  const find = id => flips.find(e => e.id === id);

  // the same sums as on a real night (lib/score.js): the judges' average and the share of the room that voted, half each
  function sums() {
    for (const e of flips) { const v = Object.values(e.js); e.bn = v.length; e.ba = v.length ? r2(v.reduce((a, x) => a + x, 0) / v.length) : null; e.share = e.h ? e.v / e.h : 0; e.sc = e.ba === null ? null : r2(e.ba * .5 + e.share * 5) }
    for (const e of flips) e.rank = 1 + flips.filter(x => x !== e && x.sc !== null && (e.sc === null || x.sc > e.sc)).length;
  }
  function on(e) { if (st.f && st.f !== e.id) done(); st = { ...st, m: 'flip', f: e.id, p: 1, at: Date.now(), pos: 0, nx: null, sr: null, fd: e.d || 0 }; stage = { on: e.booth ? e.booth.id : 'main', at: Date.now(), fid: e.booth ? e.id : '' }; e.on = Date.now(); e.h = HERE }
  function done() { const e = find(st.f); if (e) e.pl = e.on } 
  function second() {
    const t = Date.now(), nx = st.nx; if (nx && t >= nx.at) { nx.f ? on(find(nx.f)) : stop() }
    const e = st.m === 'flip' && find(st.f);
    if (e) {
      const s = (t - st.at) / 1000; e.v = Math.min(Math.round(HERE * e.like), Math.round(HERE * e.like * (1 - Math.exp(-s / 7)))); e.will.forEach((x, i) => { if (s > 4 + i * 3.5) e.js['j' + i] = x });
      st.en = Math.max(.12, Math.min(.97, .45 + s / 40 + Math.sin(s * .9) * .14)); e.pk = Math.max(e.pk, Math.round(st.en * 100)); st.fv = e.v; if (s > 3) e.pl = e.pl || e.on;
    }
    sums(); draw();
  }
  function stop() { done(); st = { ...st, m: '', f: '', p: 0, nx: null }; stage = { on: 'main', at: Date.now() } }
  // the big screen: who's on, the scores as they turn over, the judges, the winner
  function screen() {
    const c = $('.dn-c', app), sr = st.sr && Date.now() - st.sr.at < 14000 ? find(st.sr.fid) : null, e = st.m === 'flip' && find(st.f), key = st.w ? 'w' : sr ? 's' + sr.id : stage.on === 'panel' ? 'p' + judges.map(j => j.out).join() : st.nx ? 'n' + Math.ceil((st.nx.at - Date.now()) / 1000) : e ? 'e' + e.id + e.blind : 'm';
    if (key === was) return; was = key; const name = t => { c.innerHTML = '<b></b>'; bigName(c.firstChild, t) };
    if (st.w) name(st.w.n);
    else if (sr) c.innerHTML = `<div class='dn-k'><p>${esc(sr.blind ? 'Mix #' + sr.num : sr.n)}</p><div>${[...Object.values(sr.js), r1(sr.share * 10).toFixed(1)].map((v, i) => `<span style='--i:${i}'>${v}</span>`).join('')}<span class='t' style='--i:5'>${sr.sc.toFixed(2)}</span></div></div>`;
    else if (stage.on === 'panel') c.innerHTML = `<div class='dn-j'>${judges.filter(j => j.live && !j.out).map(j => `<i><img src='/assets/img/social/f_${j.f}.webp' alt=''>${j.n}</i>`).join('')}</div>`;
    else name(st.nx && st.nx.f ? String(Math.max(1, Math.ceil((st.nx.at - Date.now()) / 1000))) : e ? e.blind ? 'Mix #' + e.num : e.n : 'Sample Night');
  }
  function draw() { paintNight(X()); screen() }

  async function tap(d, b) {
    const e = d.flip ? find(d.flip) : null, x = X();
    if (d.nmore) { const f = find(d.nmore); return menu(b, nightMenu(x, f, tap).filter(l => l && !(l.i === 'share' || l.i === 'trash' || l.i === 'screen')), { title: f.n }) }
    if (e) { if (st.m === 'flip') done(); st.nx = { f: e.id, n: called(e), at: Date.now() + cd * 1000 }; if (!cd) on(e) }
    else if (d.x === 'hold') { st.nx = null; toast('Called off') }
    else if (d.x === 'stop') stop();
    else if (d.scores) { const s = find(d.scores); s.shown = s.sc; st.sr = { fid: s.id, at: Date.now() } }
    else if (d.reveal) { find(d.reveal).blind = false; toast('Revealed on every screen') }
    else if (d.cd !== undefined) cd = +d.cd;
    else if (d.mv) { const i = flips.findIndex(f => f.id === d.mv), [f] = flips.splice(i, 1); flips.splice(+d.to, 0, f) }
    else if (d.x === 'panel-on') { st.sr = null; stage = { on: 'panel', at: Date.now() } }
    else if (d.x === 'panel-off') stage = { on: st.m === 'flip' && find(st.f).booth ? find(st.f).booth.id : 'main', at: Date.now() };
    else if (d.jon || d.joff) { const j = judges.find(j => j.id === (d.jon || d.joff)); j.out = !!d.joff; j.seat = j.out ? -1 : judges.indexOf(j) }
    else if (d.jshare) { const j = judges.find(j => j.id === d.jshare); j.live = true; j.seat = judges.indexOf(j); toast(`On a real night this sends ${j.n} a private link. Here, they’re in.`) }
    else if (d.win) { const w = find(d.win); if (!(await ask(`Crown ${w.n}?`, crownSays(x, w), 'Crown them'))) return; if (st.m === 'flip') stop(); for (const f of flips) f.blind = false; st.nx = null; st.sr = null; st.w = { id: w.id, n: w.n, at: Date.now() }; stage = { on: 'main', at: Date.now() }; app.querySelector('.dn-s').scrollIntoView({ block: 'center', behavior: 'smooth' }) }
    else if (d.x === 'uncrown') st.w = null;
    else if (d.x === 'again') { fresh(); drawn = {} }
    sums(); draw(); again();
  }
  // once somebody has won, the bar offers another go
  function again() { const n = live.querySelector('.nbar'), a = n && n.querySelector('[data-x=again]'); if (st.w && n && !a) n.insertAdjacentHTML('beforeend', `<button type='button' class='btn block' data-x='again' style='margin:10px 0 0;min-height:52px'>Start again</button>`); }
  live.addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) tap(b.dataset, b) });
  fresh(); sums(); draw(); const go = setInterval(() => { if (!live.isConnected) return clearInterval(go); second(); tickNight(X()); again() }, 500);
}
