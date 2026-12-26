// The lesson's stems (or one flip) playing on this phone, in step with everyone else (used by lesson.js and lessonhost.js).
// Each track that should be heard is an <audio> element; a muted track doesn't play at all (so it uses no data) and joins in
// at the right spot when it's turned on. Twice a second each one is nudged a hair faster or slower, or jumped, to stay on
// the shared clock: `at` is the server time (ms) of position 0, `offset` is how far the server clock is ahead of this one.
// An iPhone lets an <audio> make a sound by itself only once a tap has started that very one. So the ones a tap has started are kept (free), and the
// next mix, minutes later, plays through one of them. onBlocked: the phone refused to play anyway, so the page can ask for a tap.
const HUSH = () => 'data:audio/wav;base64,' + btoa('RIFF\xb4\x01\0\0WAVEfmt \x10\0\0\0\x01\0\x01\0\x40\x1f\0\0\x40\x1f\0\0\x01\0\x08\0data\x90\x01\0\0' + '\x80'.repeat(400));   // a twentieth of a second of silence
export function deck({ onPlaying, onBlocked } = {}) {
  const T = new Map(), free = new Set(), spare = [];   // T: id -> { el, u, d }
  let run = null;                 // { at, offset, mix } while playing; null when stopped or paused
  let held = 0, loop = null, wasPlaying = false, unlocked = false;
  const make = (id, u, d) => {
    let t = T.get(id);
    if (t && t.u === u) { t.d = d; return t }
    const el = t ? t.el : spare.pop() || new Audio(); if (!el.paused) el.pause();
    el.preload = unlocked ? 'metadata' : 'none'; el.muted = false; el.src = u; el.playsInline = true;
    t = { el, u, d }; T.set(id, t); return t;
  };
  const letGo = t => { t.el.pause(); t.el.playbackRate = 1; if (free.has(t.el)) spare.push(t.el) };
  const now = () => run ? (Date.now() + run.offset - run.at) / 1000 : held;
  const audible = id => !run || !run.mix || run.mix[id] !== 0;
  // to the right spot, plus the time the last jump took to get going, so a slow signal lands on the beat instead of jumping for ever
  const jump = (t, pos) => { t.sk = performance.now(); try { t.el.currentTime = Math.max(0, pos + (t.lag || 0)) } catch { } t.el.playbackRate = 1 };
  function tick() {
    let any = false;
    const pos = now();
    for (const [id, t] of T) {
      const el = t.el, want = run && audible(id) && pos >= 0 && (!t.d || pos < t.d - 0.05);
      if (!want) { if (!el.paused) el.pause(); el.playbackRate = 1; continue }
      any = true;
      if (el.paused) {
        if (el.preload !== 'auto') el.preload = 'auto';
        jump(t, pos);
        const p = el.play(); if (p && p.catch) p.catch(e => { if (e && e.name === 'NotAllowedError' && onBlocked && run) onBlocked() });
        continue;
      }
      const drift = el.currentTime - pos;
      if (el.seeking || el.readyState < 3) { if (performance.now() - t.sk > 8000) jump(t, pos); continue }   // still loading: let it
      if (Math.abs(drift) > 0.3) { t.lag = Math.max(0, Math.min(2, (t.lag || 0) - drift)); jump(t, pos) }
      else if (Math.abs(drift) > 0.025) el.playbackRate = Math.max(0.96, Math.min(1.04, 1 - drift * 0.6));
      else el.playbackRate = 1;
    }
    if (run && T.size && [...T.values()].every(t => t.d && now() >= t.d - 0.05)) { held = 0; run = null }   // the end
    if (any !== wasPlaying) { wasPlaying = any; if (onPlaying) onPlaying(any) }
    if (!run && !any) { clearInterval(loop); loop = null }
  }
  const go = () => { tick(); if (!loop) loop = setInterval(tick, 500) };
  return {
    // the tracks: [{ id, u (audio url), d (seconds) }]; tracks no longer listed are let go
    tracks(list) {
      const keep = new Set(list.map(t => t.id));
      for (const [id, t] of T) if (!keep.has(id)) { letGo(t); T.delete(id) }
      for (const t of list) make(t.id, t.u, t.d);
    },
    // call from a tap: phones only let sound start from a tap, so every track plays (silently) for a moment. With nothing on yet, one is made ready
    unlock() {
      unlocked = true; if (!T.size && !spare.length) spare.push(new Audio(HUSH()));
      for (const el of [...[...T.values()].map(t => t.el), ...spare]) {
        free.add(el); el.preload = 'metadata';
        if (!el.paused) continue;
        el.muted = true; const p = el.play();
        const back = () => { if (!wasPlaying || !run) el.pause(); el.muted = false };
        if (p && p.then) p.then(back, () => { el.muted = false }); else back();
      }
    },
    get unlocked() { return unlocked },
    // play from position `pos` seconds now (my own transport): offset 0, at = now - pos
    playFrom(pos, mix) { run = { at: Date.now() - pos * 1000, offset: 0, mix: mix || null }; go() },
    // follow the shared clock: { p (playing), at, pos, mix }, offset = server minus local ms
    follow(st, offset) {
      if (st && st.p) run = { at: st.at, offset: offset || 0, mix: st.mix || null };
      else { held = st ? st.pos || 0 : 0; run = null }
      go();
    },
    mix(m) { if (run) run.mix = m || null; go() },
    pause() { held = now(); run = null; go() },
    stop() { held = 0; run = null; go() },
    position: () => Math.max(0, now()),
    playing: () => !!run,
    length: () => Math.max(0, ...[...T.values()].map(t => t.d || 0))
  };
}
// server clock offset (server minus local, ms) from a response that carries `now`, measured around the request
export function offsetFrom(sentAt, r) { const back = Date.now(); return r && r.now ? r.now - (sentAt + back) / 2 : 0 }
export const mmss = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') };
