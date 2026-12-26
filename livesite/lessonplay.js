// The lesson's stems (or one flip) playing on this phone, in step with everyone else (used by lesson.js and lessonhost.js).
// Each track that should be heard is an <audio> element; a muted track doesn't play at all (so it uses no data) and joins in
// at the right spot when it's turned on. Twice a second each one is nudged a hair faster or slower, or jumped, to stay on
// the shared clock: `at` is the server time (ms) of position 0, `offset` is how far the server clock is ahead of this one.
// An iPhone (and Safari on a Mac) gets its own, calmer way: see `calm` below.
// An iPhone lets an <audio> make a sound by itself only once a tap has started that very one. So the ones a tap has started are kept (free), and the
// next mix, minutes later, plays through one of them. onBlocked: the phone refused to play anyway, so the page can ask for a tap.
const HUSH = () => 'data:audio/wav;base64,' + btoa('RIFF\xb4\x01\0\0WAVEfmt \x10\0\0\0\x01\0\x01\0\x40\x1f\0\0\x40\x1f\0\0\x01\0\x08\0data\x90\x01\0\0' + '\x80'.repeat(400));   // a twentieth of a second of silence
/* calm: the iPhone's way. Anthony's recording of Dec 26, 2026 (iOS 27): the first third of a second of the mix, again and again. Starting a player muted,
   as unlock() did, leaves it thinking every song is over at once (WebKit bug 328633), play() on a song that's over starts it from the top, and the
   twice-a-second check did just that. So here: never muted (the silence that unlocks it is silent anyway); a player gets its song only when it's time
   to play it; the speed is never touched (that's a gap in the sound too); it jumps only when it's really off, a second for one mix, with time between
   tries and an end to them; and a song that says it's over too soon is loaded afresh. A mix that's a bit behind beats one that stutters. */
const APPLE = /^Apple/.test((typeof navigator !== 'undefined' && navigator.vendor) || '');
export function deck({ onPlaying, onBlocked, calm = APPLE } = {}) {
  const T = new Map(), free = new Set(), spare = [];   // T: id -> { el, u, d }
  let run = null;                 // { at, offset, mix } while playing; null when stopped or paused
  let held = 0, loop = null, wasPlaying = false, unlocked = false;
  const make = (id, u, d) => {
    let t = T.get(id);
    if (t && t.u === u) { t.d = d; return t }
    const el = t ? t.el : spare.pop() || new Audio(); if (!el.paused && !(calm && el.quietly)) el.pause();
    if (calm) { t = { id, el, u, d, cold: true }; T.set(id, t); return t }
    el.preload = unlocked ? 'metadata' : 'none'; el.muted = false; el.src = u; el.playsInline = true;
    t = { el, u, d }; T.set(id, t); return t;
  };
  // it comes in over a second instead of all at once, where the browser lets a page set the volume (an iPhone doesn't)
  let fades = null; const soft = el => {
    if (fades === null) { const v = el.volume; try { el.volume = 0.5; fades = el.volume === 0.5; el.volume = v } catch { fades = false } } if (!fades) return;
    clearInterval(el.fade); const t0 = performance.now(); el.volume = 0; el.fade = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / 1100); el.volume = k * k; if (k === 1) clearInterval(el.fade) }, 40);
  };
  const letGo = t => { t.el.pause(); if (!calm) t.el.playbackRate = 1; if (free.has(t.el)) spare.push(t.el) };
  const now = () => run ? (Date.now() + run.offset - run.at) / 1000 : held;
  const audible = id => !run || !run.mix || run.mix[id] !== 0;
  // to the right spot, plus the time the last jump took to get going, so a slow signal lands on the beat instead of jumping for ever
  const jump = (t, pos) => { t.sk = performance.now(); try { t.el.currentTime = Math.max(0, pos + (t.lag || 0)) } catch { } t.el.playbackRate = 1 };
  // the song goes into its player and starts at the right spot. `by` 2: the spot is part of the address, for a phone that won't jump
  const took = { start: [], jump: [] }, usual = k => { const l = took[k].slice().sort((a, b) => a - b); return l.length ? l[l.length >> 1] : 0 };   // how long this phone takes to get going, and to jump
  function begin(t, pos, alone) {   // (one mix by itself can start a moment behind: nothing to make up for)
    t.how = 'start'; t.lag = alone ? 0 : usual('start'); const el = t.el, to = Math.max(0, pos + t.lag), far = to > 1.2; t.cold = el.quietly = false; t.sk = performance.now(); t.read = false; t.to = to;
    el.muted = false; el.preload = 'auto'; el.playsInline = true; el.src = t.by === 2 && far ? `${t.u}#t=${to.toFixed(2)}` : t.u;
    if (t.by !== 2 && far) { try { el.currentTime = to } catch { }
      el.addEventListener('loadedmetadata', () => { const p = now(); if (T.get(t.id) === t && run && t.to === to && Math.abs(el.currentTime - p) > 1.5) try { el.currentTime = p } catch { } }, { once: true }) }   // some forget a spot they're given before they know the song
    const p = el.play(); if (p && p.catch) p.catch(e => { if (e && e.name === 'NotAllowedError' && onBlocked && run) onBlocked() });
  }
  function ease(t, pos, alone) {
    const el = t.el, since = performance.now() - t.sk, tries = t.tries || 0;
    if (t.cold) return begin(t, pos, alone);
    if (el.paused || el.ended) {   // a call, headphones out, or "it's over" when it isn't
      if (since < (tries < 3 ? 1500 : 10000)) return; t.tries = tries + 1; if (el.ended || el.currentTime < 1) t.by = 2; return begin(t, pos, alone);
    }
    if (el.seeking || el.readyState < 3) { if (since > 15000 && tries < 6) { t.tries = tries + 1; begin(t, pos, alone) } return }   // still loading: let it
    const drift = el.currentTime - pos, off = Math.abs(drift);
    if (since < 1500) return;
    if (!t.read) { t.read = true; const g = t.lag - drift; if (g >= 0 && g < 2) { took[t.how].push(g); if (took[t.how].length > 9) took[t.how].shift() } }
    // one mix by itself, a bit behind (a slow start on a weak signal): let it be. Starting over to catch up is what stutters
    const there = p => { try { const b = el.buffered; for (let i = 0; i < b.length; i++) if (p >= b.start(i) && p + 1 < b.end(i)) return true } catch { } return false };
    if (off <= (alone ? drift < 0 ? 4 : 1 : 0.15) || (alone && drift < 0 && off < 20 && !there(pos))) { if (since > 30000) t.tries = 0; return }
    if (tries && since < 5000 || tries >= 4) return;   // four tries: it plays on from where it is
    t.tries = tries + 1; if (t.how === 'jump' && el.currentTime < t.to - 2) { t.by = 2; return begin(t, pos, alone) }   // it was told where to go and went to the top
    t.sk = performance.now(); t.read = false; t.how = 'jump'; t.lag = usual('jump'); t.to = Math.max(0, pos + t.lag); try { el.currentTime = t.to } catch { }
  }
  const afresh = () => { if (calm) for (const t of T.values()) { if (!t.cold) t.el.pause(); t.cold = true; t.tries = 0 } };   // over, or played again from another spot: the next start is a new one
  function tick() {
    let any = false;
    const pos = now(), alone = [...T.keys()].filter(audible).length < 2;
    for (const [id, t] of T) {
      const el = t.el, want = run && audible(id) && pos >= 0 && (!t.d || pos < t.d - 0.05);
      if (!want) { t.on = false; if (calm) { if (!t.cold && !el.paused) el.pause(); if (!run || !audible(id)) t.cold = true; continue } if (!el.paused) el.pause(); el.playbackRate = 1; continue }
      any = true; if (!t.on) { t.on = true; soft(el) }
      if (calm) { ease(t, pos, alone); continue }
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
    if (run && T.size && [...T.values()].every(t => t.d && now() >= t.d - 0.05)) { held = 0; run = null; afresh() }   // the end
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
      unlocked = true;
      if (calm) {   // a moment of silence out loud, in every player there is (and one to spare)
        if (!spare.length) spare.push(new Audio());
        for (const el of [...[...T.values()].filter(t => t.cold).map(t => t.el), ...spare]) if (!free.has(el)) { free.add(el); el.quietly = true; el.playsInline = true; el.src = HUSH(); const p = el.play(); if (p && p.catch) p.catch(e => { if (e && e.name === 'NotAllowedError') free.delete(el) }) }
        return;
      }
      if (!T.size && !spare.length) spare.push(new Audio(HUSH()));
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
      if (st && st.p && run && Math.abs(st.at - run.at) > 1500) afresh();
      if (st && st.p) run = { at: st.at, offset: offset || 0, mix: st.mix || null };
      else { held = st ? st.pos || 0 : 0; run = null }
      go();
    },
    mix(m) { if (run) run.mix = m || null; go() },
    pause() { held = now(); run = null; go() },
    stop() { held = 0; run = null; go() },
    position: () => Math.max(0, now()),
    // for /judge/demo?look: what the player is up to, in a line somebody can send as a picture
    look: () => [...T.values()].map(t => `${calm ? 'calm' : 'close'} · crowd ${now().toFixed(1)} · here ${t.el.currentTime.toFixed(1)} · ${t.cold ? 'waiting' : t.el.ended ? 'ended' : t.el.paused ? 'paused' : 'playing'} · ready ${t.el.readyState} · tries ${t.tries || 0}${t.by ? ' · by address' : ''} · long ${(t.el.duration || 0).toFixed(1)} · jumps to ${t.el.seekable.length ? t.el.seekable.end(0).toFixed(1) : 0}${t.el.error ? ' · error ' + t.el.error.code : ''}`).join('\n') || 'nothing on',
    playing: () => !!run,
    length: () => Math.max(0, ...[...T.values()].map(t => t.d || 0))
  };
}
// server clock offset (server minus local, ms) from a response that carries `now`, measured around the request
export function offsetFrom(sentAt, r) { const back = Date.now(); return r && r.now ? r.now - (sentAt + back) / 2 : 0 }
export const mmss = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') };
