// A pretend iPhone: whenever a track starts, jumps or changes speed, its sound (and its clock) stops for a while.
import { pathToFileURL } from 'node:url';
let T = 1e12, timers = [], seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
Date.now = () => T; globalThis.performance = { now: () => T - 1e12 };
globalThis.setInterval = (f, ms) => { const t = { f, ms, at: T + ms }; timers.push(t); return t }; globalThis.clearInterval = t => { timers = timers.filter(x => x !== t) };
let all = [], GAP = [350, 650], FORGETS = false, BUG = 'ios27';
class A {
  constructor() { this.p = 0; this._r = 1; this.paused = true; this.quiet = 0; this.muted = false; this.readyState = 0; this.h = []; this.heard = 0; this.stall = 0; this.ended = false; all.push(this); if (arguments[0]) this.src = arguments[0] }
  hush(k = 1) { this.quiet = Math.max(this.quiet, T + k * (GAP[0] + rnd() * (GAP[1] - GAP[0]))) }
  set src(v) { const f = /#t=([\d.]+)/.exec(v); this._s = v.replace(/#.*/, ''); this.paused = true; this.ended = false; this.heard = 0; this.p = f ? +f[1] : 0; this.readyState = 0; this.load = T + (BUG === 'slow' ? 3200 : 250); this.got = T; this.d = /^data/.test(v) ? .05 : 900 } get src() { return this._s }
  addEventListener(n, f) { this.h.push([n, f]) }
  get currentTime() { return this.p } set currentTime(v) { if (!this.readyState && FORGETS) return; if (BUG === 'slow' && v > (T - this.got - 3200) / 1000 * 1.6) { this.readyState = 0; this.load = T + 2500; this.got = T - v / 1.6 * 1000 - 700 } this.p = BUG === 'nojump' ? 0 : v; this.jumps = (this.jumps || 0) + 1; this.hush() }
  get buffered() { const e = BUG === 'slow' ? Math.max(0, (T - this.got - 3200) / 1000 * 1.6) : 1e9; return { length: 1, start: () => 0, end: () => e } }
  get playbackRate() { return this._r } set playbackRate(v) { if (v === this._r) return; this._r = v; this.rates = (this.rates || 0) + 1; if (!this.paused) this.hush() }
  get seeking() { return false }
  play() { if (this.muted && BUG === 'ios27') this.broken = true; if (this.paused) { if (this.ended) { this.p = 0; this.ended = false; this.heard = 0; this.tops = (this.tops || 0) + 1 } this.paused = false; this.hush(.6) } return Promise.resolve() } pause() { this.paused = true }
  step(dt) {
    if (this.load && T >= this.load) { this.load = 0; this.readyState = 4; const h = this.h; this.h = []; h.forEach(([, f]) => f()) }
    const on = !this.paused && this.readyState > 2 && T >= this.quiet && T >= this.stall; if (on) { this.p += dt / 1000 * this._r; this.heard += dt } this.on = on && !this.muted && this.d > 1;
    if (on && (this.p >= this.d || (this.broken && this.heard > 360))) { this.ended = true; this.paused = true }
  }
}
globalThis.Audio = A;
const run = async (ms, each) => { const end = T + ms; while (T < end) { T += 20; for (const a of all) a.step(20); for (const t of timers.slice()) if (T >= t.at) { t.at += t.ms; t.f() } if (each) each(); await null } };
const { deck } = await import(pathToFileURL(process.argv[2])); const calm = process.argv[3] !== 'normal';
const gaps = l => { let n = 0, q = 0; for (let i = 1; i < l.length; i++) if (l[i - 1] && !l[i]) n++; q = l.filter(x => !x).length * 20; return `${n} drop-outs, ${(q / 1000).toFixed(1)} s silent of ${(l.length * .02).toFixed(0)}` };
const fresh = () => { all = []; timers = []; const D = deck({ calm }); return D };
const poll = (D, st) => { let n = 0; return () => { if (++n % 100 === 0) D.follow(st(), Math.round((rnd() - .5) * 160)) } };   // the server's answer every 2 s, its clock a little off each time
const live = () => all.find(a => !a.paused && a.d > 1) || all.find(a => a._s && a.d > 1);
const trail = l => { const o = []; let c = null; for (let i = 0; i < l.length; i++) { if (l[i] && !c) c = i; if (!l[i] && c !== null) { o.push(((i - c) * .02).toFixed(2)); c = null } } return o.slice(0, 6).join(' ') };
for (const bug of ['ios27', 'none', 'nojump', 'slow']) { BUG = bug; for (const forgets of bug === 'none' ? [false, true] : [false]) { FORGETS = forgets; console.log(`-- phone: ${bug}${forgets ? ', forgets' : ''}`);
  const D = fresh(); let at = T - 3000, cur = 'a'; const st = () => ({ p: 1, at }), f = poll(D, st);
  D.unlock(); D.tracks([{ id: 'm1', u: 'a', d: 600 }]); D.follow(st(), 0); let l = []; await run(40000, () => { f(); l.push(live() && live().on) }); console.log('  joins 3 s in    :', gaps(l), l.filter(x => !x).length > 200 ? '| bits of ' + trail(l) + ' s' : '', `| off by ${(live().p - (T - at) / 1000).toFixed(2)} s, from the top ${all.reduce((n, a) => n + (a.tops || 0), 0)} times`);
  D.stop(); await run(5000); at = T; D.tracks([{ id: 'm2', u: 'b', d: 600 }]); D.follow(st(), 0); l = []; await run(40000, () => { f(); l.push(live() && live().on) }); console.log('  the next mix    :', gaps(l), `| ${live()._s}, off by ${(live().p - (T - at) / 1000).toFixed(2)} s | players ${all.length}`);
  live().pause(); l = []; await run(20000, () => { f(); l.push(live() && live().on) }); console.log('  a call stops it :', gaps(l), `| off by ${(live().p - (T - at) / 1000).toFixed(2)} s`);
  const E = fresh(), a2 = T - 200000; at = a2; const g = poll(E, st); E.unlock(); E.tracks([{ id: 'm1', u: 'a', d: 900 }]); E.follow(st(), 0); l = []; await run(40000, () => { g(); l.push(live() && live().on) }); console.log('  walks in at 3:20:', gaps(l), `| off by ${(live().p - (T - at) / 1000).toFixed(2)} s`);
  const S = fresh(); at = T - 30000; const h = poll(S, st); S.tracks(['k', 'b', 's', 'v'].map(id => ({ id, u: id, d: 300 }))); S.unlock(); S.follow(st(), 0); l = []; await run(40000, () => { h(); l.push(all.filter(a => a.d > 1 && a.on).length === 4) }); const ps = all.filter(a => a.d > 1).map(a => a.p); console.log('  four at once    :', gaps(l), `| apart by ${(Math.max(...ps) - Math.min(...ps)).toFixed(2)} s`) } }
