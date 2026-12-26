// The show's picture on the judge's page, so nobody scores a set they haven't seen: the same player and the same stage the fans have (player.js, stage.js), no
// ticket needed. It starts silent, with the way to turn the sound on under it. It rests while the judges are on the screens themselves (they're in the call
// already, and would hear themselves), and it can be put away to save data. judge.js loads this file once the show is live.
import { $, esc, net, store } from './common.js';
import { ic } from './icons.js';
import { mountPlayer } from './player.js';
import { guestSound } from './stage.js';

const HID = 'mtl:jpic', S = { box: null, ask: null, off: () => 0, tear: null, on: false, rest: false, mix: false, busy: false };
const main = () => { const b = $('#player'); return b && [...b.children].find(n => n.matches && n.matches('mux-player, video')) };
const row = () => { const el = $('#snd'); if (!el) return; const g = guestSound(), m = main(); let off = false; try { off = g ? g.off : !!m && !!m.muted && !m.paused } catch { } el.hidden = !off || S.mix || S.rest };
function loud() { const g = guestSound(), m = main(); if (g) g.on(); else if (m) { try { m.muted = false; const q = m.play(); if (q && q.catch) q.catch(() => { m.muted = true; m.play().catch(() => { }) }) } catch { } } setTimeout(row, 120) }

export function watchShow(box, { ask, offset }) {
  if (S.box === box) return; S.box = box; S.ask = ask; S.off = offset;
  box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'snd') return loud(); if (b.dataset.x === 'picoff') { store.set(HID, 1); return shut() } if (b.dataset.x === 'picon') { store.set(HID, 0); open() } });
  setInterval(row, 900); if (store.get(HID) || net.lite) shut(); else open();
}
function shut() {
  S.on = false; if (S.tear) { try { S.tear() } catch { } S.tear = null } dispatchEvent(new CustomEvent('mtl:stage', { detail: { stg: null, status: 'ended', now: Date.now() + S.off() } }));
  S.box.innerHTML = `<button type='button' class='btn block' data-x='picon'>${ic('screen')}Watch the show here</button>`;
}
async function open() {
  if (S.busy) return; S.busy = true; S.on = true;
  S.box.innerHTML = `<div class='player' id='player'></div><button type='button' class='snd' id='snd' hidden>${ic('mute')}Sound is off<b>Turn it on</b></button><div id='stageAt' hidden></div><button type='button' class='linkish jhide' data-x='picoff'>Put the picture away</button>`;
  try { const src = await S.ask(); if (S.on) S.tear = src && src.kind !== 'none' ? await mountPlayer($('#player'), src, { title: 'The show' }) : null; if (src && src.kind === 'none') cover(src.reason); if (!S.on && S.tear) shut() } catch (e) { cover(e.message || 'The picture didn’t load.') }
  S.busy = false; if (S.last) show(S.last);
}
const cover = t => { const p = $('#player'); let c = p && p.querySelector('.jcov'); if (!p) return; if (!t) { if (c) c.remove(); return } if (!c) { c = document.createElement('p'); c.className = 'jcov'; p.append(c) } if (c.textContent !== t) c.textContent = t };
// what's on the stage now (from jinfo), and whether the show is live
export function show(o) {
  S.last = o; if (!S.on) return; const st = o.stg, panel = !!(st && st.on === 'panel' && !st.next), m = main();
  if (panel !== S.rest) { S.rest = panel; if (m) { try { if (panel) { S.was = !m.muted; m.muted = true; m.pause() } else { m.muted = !S.was; m.play().catch(() => { m.muted = true; m.play().catch(() => { }) }) } } catch { } } }
  cover(panel ? 'The judges are on the screens right now.' : '');
  dispatchEvent(new CustomEvent('mtl:stage', { detail: { stg: panel ? { ...st, on: 'main', src: null, next: null } : st, status: o.status === 'live' || o.test ? 'live' : 'ended', now: Date.now() + S.off() } }));
}
// a mix plays on this phone: the stream goes quiet under it (on an iPhone there's no other way), and comes back after
export function mix(on) {
  if (on === S.mix) return; S.mix = on; const m = main(); if (!m) return row();
  try { if (on) { S.had = !m.muted; m.muted = true } else if (S.had) { m.muted = false; const q = m.play(); if (q && q.catch) q.catch(() => { m.muted = true; m.play().catch(() => { }) }) } } catch { } row();
}
