// The stage on the watch page. When the host puts someone on stage (a DJ in their booth, a green room guest, a crowd cam),
// every fan's player switches to them, and back to the main stream after. During the host's countdown the next stream loads
// out of sight, so the switch itself is instant: it fades in over half a second and the sound follows (if the fan had it on).
// The switch lands when the stream fans see reaches the moment the countdown ended (live video runs a few seconds behind),
// so the last seconds of one set and the first of the next both make it. A bar under the player says who's up next and who's on.
// The judges' panel (kind "panel"): a grid of up to four judges, each their own WebRTC player, sound only to start on a weak signal.
// watch.js passes on the stage from its chat poll (api/live.js) as a 'mtl:stage' event. Sits beside watch.js like cams.js.
import { $, esc, net } from './common.js';
import { ic } from './icons.js';
import { mount, mountWhep } from './whep.js';

const FADE = 450, DEF_LAT = { whep: 0.6, mux: 6 };
const S = { stg: null, off: 0, status: '', live: null, next: null, mainOff: false, sound: null, bar: null, layer: null, chip: null, gone: false };
const srv = () => Date.now() + S.off;
const keyOf = src => src ? (src.kind === 'panel' ? 'panel:' + (src.tiles || []).map(t => t.url).join('|') : src.kind === 'whep' ? src.url : src.playbackId) : 'main';
const css = document.createElement('style');
css.textContent = `
.stg-layer { position: absolute; inset: 0; z-index: 3; pointer-events: none; opacity: 0; transition: opacity ${FADE}ms ease; background: #000; }
.stg-layer.on { opacity: 1; pointer-events: auto; }
.stg-slot { position: absolute; inset: 0; opacity: 0; transition: opacity ${FADE}ms ease; background: #000; }
.stg-slot.on { opacity: 1; }
.stg-slot > video, .stg-slot > mux-player { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; --media-object-fit: contain; }
.stg-slot .mtl-bug { display: none; }
.stg-slot .stg-wait { position: absolute; inset: 0; display: grid; place-items: center; color: var(--steel, #a7adb5); font: 700 15px/1.3 var(--body, system-ui); text-align: center; padding: 20px; }
.stg-chip { position: absolute; left: 10px; top: 10px; z-index: 5; display: none; align-items: center; gap: 6px; min-height: 40px; padding: 0 14px; border: 0; border-radius: var(--r-sm); background: rgba(8,9,11,.82); color: #fff; font: 600 13px/1 var(--body, system-ui); box-shadow: 0 2px 10px rgba(0,0,0,.5); cursor: pointer; }
.stg-chip.on { display: inline-flex; }
#stgbar { display: none; align-items: center; gap: 10px; min-height: 40px; padding: 8px 14px; border-bottom: 1px solid var(--line, #24272c); background: linear-gradient(90deg, rgba(230,43,76,.14), rgba(230,43,76,.02)); font-size: 14px; }
#stgbar.on { display: flex; }
#stgbar.next { background: linear-gradient(90deg, rgba(217,185,120,.16), rgba(217,185,120,.02)); }
#stgbar small { flex: none; font: 600 11px/1 var(--body, system-ui); letter-spacing: .14em; text-transform: uppercase; color: var(--steel, #a7adb5); }
#stgbar b { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: 400 17px/1.1 var(--display, system-ui); text-transform: uppercase; letter-spacing: .02em; }
#stgbar .cd { flex: none; min-width: 34px; height: 34px; display: grid; place-items: center; border-radius: 50%; background: rgba(217,185,120,.2); color: var(--gold); font: 400 17px/1 var(--display, system-ui); font-variant-numeric: tabular-nums; }
#stgbar .dot { flex: none; width: 9px; height: 9px; border-radius: 50%; background: var(--live); box-shadow: 0 0 8px var(--live); }
.stg-panel { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); grid-auto-rows: 1fr; gap: 3px; padding: 3px; }
.stg-panel.p1 > .stg-pt { grid-column: 1 / 5; grid-row: 1 / 3; }
.stg-panel.p2 > .stg-pt { grid-column: span 2; grid-row: 1 / 3; }
.stg-panel.p3 > .stg-pt, .stg-panel.p4 > .stg-pt { grid-column: span 2; }
.stg-panel.p3 > .stg-pt:nth-child(3) { grid-column: 2 / 4; }
.stg-pt { position: relative; overflow: hidden; border-radius: 6px; background: #0b0c0f; min-height: 0; }
.stg-pt > video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center 30%; }
.stg-pt .stg-pn { position: absolute; left: 8px; bottom: 8px; z-index: 2; max-width: calc(100% - 16px); padding: 4px 10px; border-radius: 2px; background: rgba(8,9,11,.78); color: #fff; font: 600 12px/1.15 var(--body, system-ui); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.stg-pt .stg-pw { position: absolute; inset: 0; z-index: 1; display: grid; place-items: center; padding: 8px; text-align: center; color: var(--steel, #a7adb5); font: 700 13px/1.3 var(--body, system-ui); }
.stg-pt.snd .stg-pw { color: #fff; font: 400 clamp(15px, 3.4vw, 24px)/1.1 var(--display, system-ui); text-transform: uppercase; }
.stg-plite { position: absolute; right: 10px; top: 10px; z-index: 5; min-height: 40px; padding: 0 14px; border: 0; border-radius: var(--r-sm); background: rgba(8,9,11,.82); color: #fff; font: 600 12.5px/1 var(--body, system-ui); }`;
document.head.appendChild(css);

/* ---------- the main player (mounted by watch.js) ---------- */
const mainBox = () => $('#player');
const mainMedia = () => { const b = mainBox(); return b && [...b.children].find(n => n.matches && n.matches('mux-player, video')) };
const mainFrame = () => { const b = mainBox(); return b && [...b.children].find(n => n.tagName === 'IFRAME') };
const blocked = () => { const b = mainBox(); return !b || !!b.querySelector(':scope > .blocker') };
// While a guest is on stage the main stream rests (it would only use data under the guest), and it wakes during the countdown back
function mainRest(on) {
  const m = mainMedia(), f = mainFrame();
  if (on === S.mainOff) return; S.mainOff = on;
  S.restEl = on ? m : null;
  if (m) { try { if (on) { m.muted = true; m.pause() } else { const p = m.play(); if (p && p.catch) p.catch(() => { }); toLive(m) } } catch { } }
  if (f) { if (on) { f.dataset.src = f.dataset.src || f.src; f.src = 'about:blank' } else if (f.dataset.src) { f.src = f.dataset.src; delete f.dataset.src } }
}
function toLive(m) {
  try { const r = m.seekable; if (r && r.length && r.end(r.length - 1) - m.currentTime > 12) m.currentTime = Math.max(0, r.end(r.length - 1) - 4) } catch { }
}
// How far behind real time a player shows its stream, in seconds (the program date time Mux puts in its streams, if the player
// gives it), so a switch lands on the moment the countdown ended
function latOf(el, kind) {
  if (!el) return DEF_LAT[kind] || DEF_LAT.mux;
  if (kind === 'whep') return DEF_LAT.whep;
  try { const d = el.currentPdt; if (d && d.getTime && d.getTime() > 0) { const l = (srv() - d.getTime()) / 1000; if (l > 0 && l < 45) return l } } catch { }
  try { const r = el.seekable; if (r && r.length) { const edge = r.end(r.length - 1) - el.currentTime; if (edge >= 0 && edge < 40) return edge + 4 } } catch { }
  return DEF_LAT[kind] || DEF_LAT.mux;
}
const soundOn = el => { try { return !!el && !el.muted && !el.paused } catch { return false } };

/* ---------- guest players ---------- */
function layer() {
  const b = mainBox(); if (!b) return null;
  if (!S.layer || !S.layer.isConnected) {
    if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
    S.layer = document.createElement('div'); S.layer.className = 'stg-layer';
    S.chip = document.createElement('button'); S.chip.type = 'button'; S.chip.className = 'stg-chip'; S.chip.innerHTML = ic('sound') + 'Tap for sound';
    S.chip.addEventListener('click', () => { const p = S.live && S.live.el; if (p) { try { p.muted = false; const q = p.play(); if (q && q.catch) q.catch(() => { }) } catch { } } S.sound = true; paintChip() });
    S.layer.appendChild(S.chip); b.appendChild(S.layer);
    if (S.live && S.live.box) S.layer.appendChild(S.live.box);   // watch.js redrew the player: put the guest back
    if (S.next && S.next.box) S.layer.appendChild(S.next.box);
  }
  return S.layer;
}
// Load a source into its own slot, out of sight and muted. resolves when it plays (or fails: the slot says so)
function load(src, id, name) {
  if (src && src.kind === 'panel') return loadPanel(src, id, name);
  const L = layer(); if (!L) return null;
  const box = document.createElement('div'); box.className = 'stg-slot';
  box.innerHTML = `<div class='stg-wait'>Connecting to ${esc(name || 'the stage')}…</div>`;
  L.appendChild(box);
  const o = { id, key: keyOf(src), src, name, box, tear: null, el: null, ready: false, kind: src.kind === 'whep' ? 'whep' : 'mux', dead: false };
  mount(box, src, { title: name || 'On stage' }).then(t => {
    if (o.dead) { try { t() } catch { } return }
    o.tear = t;
    o.el = box.querySelector('mux-player, video');
    if (o.el) {
      o.el.muted = true;
      const on = () => { o.ready = true; const w = box.querySelector('.stg-wait'); if (w) w.remove() };
      o.el.addEventListener('playing', on, { once: true });
      if (o.el.readyState >= 3 && !o.el.paused) on();
      try { const p = o.el.play(); if (p && p.catch) p.catch(() => { }) } catch { }
    }
  }).catch(e => { const w = box.querySelector('.stg-wait'); if (w) w.textContent = e.message || 'This stream could not load.'; o.err = true });
  return o;
}
// The judges' panel: a tile per judge (each their own WebRTC player). The panel's sound is every judge at once, so the group below
// stands in for one player (muted, play, paused). On a weak signal it starts as sound only: names on the tiles and their voices
// (a few dozen kbps each instead of a few hundred), with a button to bring the video in.
function loadPanel(src, id, name, video) {
  const L = layer(); if (!L) return null;
  const tiles = (src.tiles || []).slice(0, 4), box = document.createElement('div');
  box.className = `stg-slot stg-panel p${Math.max(1, tiles.length)}`;
  const o = { id, key: keyOf(src), src, name, box, tear: null, el: null, ready: false, kind: 'whep', dead: false, parts: [], lite: !video && net.lite };
  const vids = () => o.parts.map(p => p.v).filter(Boolean);
  o.el = { get muted() { const v = vids(); return !v.length || v.every(x => x.muted) }, set muted(m) { o.mute = m; for (const x of vids()) x.muted = m },
    get paused() { const v = vids(); return !v.length || v.every(x => x.paused) }, get readyState() { return o.ready ? 4 : 0 },
    play() { return Promise.all(vids().map(x => x.play())).then(() => { }) }, pause() { for (const x of vids()) { try { x.pause() } catch { } } }, addEventListener() { } };
  o.mute = true;
  const part = t => {
    const el = document.createElement('div'); el.className = 'stg-pt' + (o.lite ? ' snd' : '');
    el.innerHTML = `<div class='stg-pw'>${o.lite ? ic('sound') + esc(t.n) : 'Connecting…'}</div><span class='stg-pn'>${esc(t.n)}</span>`;
    box.appendChild(el);
    const p = { t, el, v: null, tear: null, tries: 0 };
    const go = () => {
      if (o.dead) return;
      mountWhep(el, { kind: 'whep', url: t.url }, { title: t.n, audioOnly: o.lite }).then(tear => {
        if (o.dead) { try { tear() } catch { } return }
        p.tear = tear; p.v = el.querySelector('video'); p.tries = 0;
        if (p.v) {
          p.v.muted = o.mute;
          const on = () => { o.ready = true; if (!o.lite) { const w = el.querySelector('.stg-pw'); if (w) w.remove() } };
          p.v.addEventListener('playing', on, { once: true }); if (p.v.readyState >= 3 && !p.v.paused) on();
          try { const q = p.v.play(); if (q && q.catch) q.catch(() => { }) } catch { }
        }
      }).catch(() => { const w = el.querySelector('.stg-pw'); if (w) w.innerHTML = o.lite ? ic('sound') + esc(t.n) : 'Stepped out'; p.tries++; if (!o.dead) setTimeout(go, Math.min(15000, 2500 * p.tries)) });
    };
    go(); o.parts.push(p);
  };
  for (const t of tiles) part(t);
  if (o.lite) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'stg-plite'; b.textContent = 'Sound only · Show video';
    b.addEventListener('click', () => {   // swap in the same panel with video, keeping the sound as it was
      const n = loadPanel(src, id, name, true); if (!n) return;
      n.mute = o.mute;
      if (S.live === o) { S.live = n; n.box.classList.add('on') } else if (S.next === o) S.next = n;
      drop(o); paintChip();
    });
    box.appendChild(b);
  }
  o.tear = () => { for (const p of o.parts) { try { if (p.tear) p.tear() } catch { } } };
  L.appendChild(box);
  return o;
}
function drop(o) { if (!o) return; o.dead = true; if (o.tear) { try { o.tear() } catch { } } o.box.remove() }
function paintChip() {
  if (!S.chip) return;
  const el = S.live && S.live.el;
  S.chip.classList.toggle('on', !!(S.live && S.live.id !== 'main' && el && el.muted && S.sound !== false));
}

/* ---------- the switch ---------- */
// what was playing has sound? then what comes next gets it too (the browser may still want a tap: the chip asks for it)
function giveSound(toEl, fromEl) {
  const want = S.sound === true || soundOn(fromEl);
  if (fromEl) { try { fromEl.muted = true } catch { } }
  if (!want || !toEl) return;
  S.sound = true;
  try { toEl.muted = false; const p = toEl.play(); if (p && p.catch) p.catch(() => { try { toEl.muted = true; const q = toEl.play(); if (q && q.catch) q.catch(() => { }) } catch { } paintChip() }) } catch { }
}
function showGuest(o) {   // a guest takes the stage
  const prev = S.live, fromEl = prev ? prev.el : mainMedia();
  S.live = o; S.next = null;
  const L = layer(); if (!L) return;
  o.box.classList.add('on'); L.classList.add('on');
  giveSound(o.el, fromEl);
  setTimeout(() => { if (prev && prev !== S.live) drop(prev); if (S.live === o) mainRest(true); paintChip() }, FADE + 60);
}
function showMain() {   // back to the main stream
  const prev = S.live; S.live = null; S.next = null;
  mainRest(false);
  giveSound(mainMedia(), prev && prev.el);
  if (S.layer) S.layer.classList.remove('on');
  setTimeout(() => { if (prev && prev !== S.live) drop(prev); paintChip() }, FADE + 60);
}

/* ---------- every 200 ms: what should be on, what to load ---------- */
function tick() {
  const st = S.stg;
  if (!st || S.status === 'ended' || blocked()) { if (S.live || S.next) { drop(S.next); S.next = null; if (S.live) showMain() } paintBar(); return }
  layer();
  if (S.mainOff) { const m = mainMedia(); if (m && m !== S.restEl) { try { m.muted = true; m.pause() } catch { } S.restEl = m } }   // watch.js put up a new main player under the guest
  const t = srv(), n = st.next;
  const curId = S.live ? S.live.id : 'main';
  if (n) {
    // the countdown: load what comes next (or wake the main stream), then switch when the stream reaches the countdown's end
    if (n.id === 'main') { if (S.mainOff) mainRest(false) }
    else if (n.id !== curId && (!S.next || S.next.key !== keyOf(n.src))) { drop(S.next); S.next = n.src ? load(n.src, n.id, n.name) : null }
    const outLat = latOf(S.live ? S.live.el : mainMedia(), S.live ? S.live.kind : 'mux');
    const inLat = n.id === 'main' ? latOf(mainMedia(), 'mux') : latOf(S.next && S.next.el, S.next ? S.next.kind : 'mux');
    const at = n.at + Math.max(outLat, inLat) * 1000;
    if (t >= at && n.id !== curId) {
      if (n.id === 'main') showMain();
      else if (S.next && (S.next.ready || S.next.err || t >= at + 8000)) showGuest(S.next);   // wait a moment for it to start, never long
    }
  } else {
    // no countdown: be on what's on (a cut, a page opened mid-set, a short visit that ended)
    const want = st.until && t >= st.until ? 'main' : st.on;
    if (want === 'main' && curId !== 'main') showMain();
    else if (want !== 'main' && st.src && (curId !== want || S.live.key !== keyOf(st.src))) {
      if (!S.next || S.next.key !== keyOf(st.src)) { drop(S.next); S.next = load(st.src, want, st.name) }
      if (S.next && (S.next.ready || S.next.err || !S.live)) showGuest(S.next);
    }
  }
  paintBar();
}

/* ---------- the bar under the player ---------- */
function paintBar() {
  const p = mainBox(); if (!p) return;
  if (!S.bar || !S.bar.isConnected) { S.bar = document.createElement('div'); S.bar.id = 'stgbar'; S.bar.setAttribute('role', 'status'); p.after(S.bar) }
  const st = S.stg, t = srv();
  let html = '', cls = '';
  if (st && S.status !== 'ended' && !blocked()) {
    const n = st.next;
    if (n && n.at > t - 1500) {
      const s = Math.max(0, Math.ceil((n.at - t) / 1000));
      html = `<small>Up next</small><b>${esc(n.id === 'main' ? 'Back to the main stage' : n.name || 'Guest')}</b><span class='cd'>${s}</span>`; cls = 'on next';
    } else if (S.live && S.live.id !== 'main') { html = `<span class='dot'></span><small>On stage</small><b>${esc(S.live.name || st.name || 'Guest')}</b>`; cls = 'on' }
  }
  if (S.bar.dataset.h !== html) { S.bar.dataset.h = html; S.bar.innerHTML = html }
  S.bar.className = cls;
}

window.addEventListener('mtl:stage', e => {
  const d = e.detail || {};
  if (typeof d.now === 'number') S.off = d.now - Date.now();
  if ('status' in d) S.status = d.status || '';
  S.stg = d.stg || null;
  tick();
});
setInterval(tick, 200);
