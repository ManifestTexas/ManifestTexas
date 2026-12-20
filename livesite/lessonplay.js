// The lesson's stems (or one flip) playing on this phone, in step with everyone else (used by lesson.js and lessonhost.js).
// Each track that should be heard is an <audio> element; a muted track doesn't play at all (so it uses no data) and joins in
// at the right spot when it's turned on. Twice a second each one is nudged a hair faster or slower, or jumped, to stay on
// the shared clock: `at` is the server time (ms) of position 0, `offset` is how far the server clock is ahead of this one.
export function deck({ onPlaying } = {}) {
  const T = new Map();            // id -> { el, d }
  let run = null;                 // { at, offset, mix } while playing; null when stopped or paused
  let held = 0, loop = null, wasPlaying = false, unlocked = false;
  const make = (id, u, d) => {
    let t = T.get(id);
    if (t && t.u === u) { t.d = d; return t }
    if (t) { t.el.pause(); t.el.removeAttribute('src'); t.el.load() }
    const el = new Audio(); el.preload = 'none'; el.src = u; el.playsInline = true;
    t = { el, u, d }; T.set(id, t); return t;
  };
  const now = () => run ? (Date.now() + run.offset - run.at) / 1000 : held;
  const audible = id => !run || !run.mix || run.mix[id] !== 0;
  function tick() {
    let any = false;
    const pos = now();
    for (const [id, t] of T) {
      const el = t.el, want = run && audible(id) && pos >= 0 && (!t.d || pos < t.d - 0.05);
      if (!want) { if (!el.paused) el.pause(); el.playbackRate = 1; continue }
      any = true;
      if (el.paused) {
        if (el.preload !== 'auto') el.preload = 'auto';
        try { el.currentTime = Math.max(0, pos) } catch { }
        const p = el.play(); if (p && p.catch) p.catch(() => { });
        continue;
      }
      const drift = el.currentTime - pos;
      if (Math.abs(drift) > 0.3) { try { el.currentTime = pos } catch { } el.playbackRate = 1 }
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
      for (const [id, t] of T) if (!keep.has(id)) { t.el.pause(); T.delete(id) }
      for (const t of list) make(t.id, t.u, t.d);
      if (unlocked) for (const t of T.values()) t.el.preload = 'metadata';
    },
    // call from a tap: phones only let sound start from a tap, so every track plays (silently) for a moment
    unlock() {
      unlocked = true;
      for (const t of T.values()) {
        const el = t.el; el.preload = 'metadata';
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
