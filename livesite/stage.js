// The stage, in the room. When the host puts someone on stage (a DJ in their booth, a green room guest, a crowd cam), every fan's player switches to them, and
// back to the main stream after. During the host's countdown the next stream loads out of sight, so the switch itself is instant: it fades in over half a second
// and the sound follows (if the fan had it on). The switch lands when the stream fans see reaches the moment the countdown ended (live video runs a few seconds
// behind), so the last seconds of one set and the first of the next both make it. A row under the player says who's up next and who's on.
// The judges' panel (kind "panel"): a grid of up to four judges, each their own WebRTC player, sound only to start on a weak signal. A judge who joins,
// leaves or turns their camera off changes their own tile and nobody else's.
// showroom.js passes on the stage from its chat poll (api/live.js) as a 'mtl:stage' event, and asks guestSound() whether a guest is waiting for a tap for sound.
import { $, esc, net } from './common.js';
import { ic } from './icons.js';
import { mount, mountWhep, loud } from './whep.js';

const FADE = 450, DEF_LAT = { whep: 0.6, mux: 6 };
const S = { stg: null, off: 0, status: '', live: null, next: null, mainOff: false, sound: null, bar: null, layer: null };
const srv = () => Date.now() + S.off;
const keyOf = src => src ? (src.kind === 'panel' ? 'panel:' + (src.tiles || []).map(t => t.url + (t.off ? '-' : '')).join('|') : src.kind === 'whep' ? src.url : src.playbackId) : 'main';
const css = document.createElement('style');
css.textContent = `
.stg-layer { position: absolute; inset: 0; z-index: 3; pointer-events: none; opacity: 0; transition: opacity ${FADE}ms ease; background: #000; }
.stg-layer.on { opacity: 1; pointer-events: auto; }
.stg-slot { position: absolute; inset: 0; opacity: 0; transition: opacity ${FADE}ms ease; background: #000; }
.stg-slot.on { opacity: 1; }
.stg-slot > video, .stg-slot > mux-player { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; --media-object-fit: contain; }
.stg-slot .stg-wait.low { inset: auto 0 0; padding: 26px 20px 14px; background: linear-gradient(transparent, rgba(0,0,0,.85)); color: #fff; }
.stg-slot .stg-wait { position: absolute; inset: 0; display: grid; place-items: center; color: var(--steel, #a7adb5); font: 400 15px/1.3 var(--body, system-ui); text-align: center; padding: 20px; }
.stg-panel { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); grid-auto-rows: 1fr; gap: 3px; padding: 3px; }
.stg-panel.p1 > .stg-pt { grid-column: 1 / 5; grid-row: 1 / 3; }
.stg-panel.p2 > .stg-pt { grid-column: span 2; grid-row: 1 / 3; }
.stg-panel.p3 > .stg-pt, .stg-panel.p4 > .stg-pt { grid-column: span 2; }
.stg-panel.p3 > .stg-pt.lone { grid-column: 2 / 4; }
.stg-pt { position: relative; overflow: hidden; background: #0b0c0f; min-height: 0; }
.stg-pt > video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center 30%; }
.stg-pt .stg-pn { position: absolute; left: 0; bottom: 0; z-index: 2; max-width: 100%; padding: 5px 10px; background: rgba(0,0,0,.72); color: #fff; font: 550 12.5px/1.15 var(--body, system-ui); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.stg-pt .stg-pw { position: absolute; inset: 0; z-index: 1; display: grid; place-items: center; padding: 8px; text-align: center; color: var(--steel, #a7adb5); font: 400 14px/1.3 var(--body, system-ui); }
.stg-pt .stg-pw[hidden] { display: none; }
.stg-pt.card .stg-pw { align-content: center; gap: 5px; background: radial-gradient(circle at 50% 45%, #1c150b, #0a0907 72%); color: var(--gold2, #f0d9a8); font: 400 clamp(15px, 3.4vw, 26px)/1.1 var(--display, system-ui); } .stg-pt.card .stg-pw small { color: var(--steel, #a7adb5); font: 400 clamp(11.5px, 1.6vw, 14px)/1.3 var(--body, system-ui); } .stg-pt.card .stg-pn { display: none; } .stg-panel.p1 .stg-pt.card .stg-pw { font-size: clamp(24px, 6.4vw, 44px); } .stg-panel.p1 .stg-pt.card .stg-pw small { font-size: 15px; }
.player.guest > :is(mux-player, video, iframe) { visibility: hidden; }
.stg-full { position: absolute; right: 0; bottom: 0; z-index: 6; display: grid; place-items: center; width: 48px; height: 48px; padding: 0; border: 0; background: none; color: #fff; cursor: pointer; filter: drop-shadow(0 1px 3px rgba(0,0,0,.9)); -webkit-tap-highlight-color: transparent; } .stg-full .i { width: 23px; height: 23px; margin: 0; } .stg-full[hidden] { display: none; }
.stg-pt::after { content: ''; position: absolute; inset: 0; z-index: 3; border: 2px solid var(--gold, #d9b978); opacity: 0; transition: opacity .18s; pointer-events: none; } .stg-pt.talk::after { opacity: 1; }`;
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
// the whole screen: the picture with everyone on it, or on an iPhone (where only a single video can) the guest's own video
const fullWay = () => { const b = mainBox(), v = S.live && !S.live.sync && S.live.box.querySelector('video'); return b && (b.requestFullscreen || b.webkitRequestFullscreen) ? b : v && v.webkitEnterFullscreen ? v : null };
function full() {
  const out = document.exitFullscreen || document.webkitExitFullscreen, el = fullWay(); if (document.fullscreenElement || document.webkitFullscreenElement) return out.call(document); if (!el) return;
  try { const p = (el.requestFullscreen || el.webkitRequestFullscreen || el.webkitEnterFullscreen).call(el); if (p && p.catch) p.catch(() => { }) } catch { }
}
function layer() {
  const b = mainBox(); if (!b) return null;
  if (!S.layer || !S.layer.isConnected) {
    if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
    S.layer = document.createElement('div'); S.layer.className = 'stg-layer';
    S.layer.innerHTML = `<button type='button' class='stg-full' aria-label='Full screen'>${ic('expand')}</button>`; S.layer.firstChild.addEventListener('click', full);
    b.appendChild(S.layer);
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
  const lost = on => { let w = box.querySelector('.stg-wait'); if (on) { if (w) w.remove() } else if (!w) { w = document.createElement('div'); w.className = 'stg-wait low'; w.textContent = `${name || 'Their'}${name ? '’s' : ''} signal dropped. It comes back by itself.`; box.append(w) } };
  mount(box, src, { title: name || 'On stage', next: true, onState: lost }).then(t => {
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
  const box = document.createElement('div'); box.className = 'stg-slot stg-panel';
  const o = { id, key: keyOf(src), src, name, box, tear: null, el: null, ready: false, kind: 'whep', dead: false, parts: [], lite: !video && net.lite };
  const vids = () => o.parts.map(p => p.v).filter(Boolean);
  o.el = { get muted() { const v = vids(); return !v.length || v.some(x => x.muted) }, set muted(m) { o.mute = m; for (const x of vids()) x.muted = m },
    get paused() { const v = vids(); return !v.length || v.every(x => x.paused) }, get readyState() { return o.ready ? 4 : 0 },
    play() { return Promise.all(vids().map(x => x.play())).then(() => { }) }, pause() { for (const x of vids()) { try { x.pause() } catch { } } }, addEventListener() { } };
  o.mute = true;
  const part = t => {
    const el = document.createElement('div'); el.className = 'stg-pt'; el.innerHTML = `<div class='stg-pw'></div><span class='stg-pn'>${esc(t.n)}</span>`; box.appendChild(el);
    const p = { t, el, v: null, tear: null, tries: 0, dead: false, gone: false, hot: 0 };
    const go = () => {
      if (o.dead || p.dead) return;
      mountWhep(el, { kind: 'whep', url: t.url }, { title: t.n, audioOnly: o.lite, onPc: pc => { p.pc = pc }, onState: on => { p.gone = !on; o.look() } }).then(tear => {
        if (o.dead || p.dead) { try { tear() } catch { } return }
        p.tear = tear; p.v = el.querySelector('video'); p.tries = 0;
        if (p.v) {
          p.v.muted = o.mute;
          const on = () => { o.ready = true; o.look() };
          p.v.addEventListener('playing', on, { once: true }); if (p.v.readyState >= 3 && !p.v.paused) on();
          try { const q = p.v.play(); if (q && q.catch) q.catch(() => { if (p.v.muted) return; p.v.muted = true; p.v.play().catch(() => { }) }) } catch { }   // wants a tap: they're on screen, and the row under the picture asks
        }
      }).catch(() => { p.tries++; setTimeout(go, Math.min(15000, 2500 * p.tries)); o.look() });
    };
    go(); o.parts.push(p);
  };
  // what each tile shows: the judge, or a card with their name (camera off, sound only, their signal dropped), and a light on whoever is talking
  o.look = () => {
    for (const p of o.parts) {
      const v = p.v, seen = v && v.videoWidth > 2 && v.readyState > 1, dark = p.t.off || (seen && v.videoWidth === v.videoHeight), why = p.gone ? 'Back in a moment' : o.lite ? 'Sound only' : !p.tear || !(seen || dark) ? p.tries > 1 ? 'Stepped out for a moment' : 'Connecting…' : dark ? 'Camera off' : '';
      const w = p.el.querySelector('.stg-pw'), h = why && `<b>${esc(p.t.n)}</b><small>${why}</small>`; if (w.dataset.h !== h) { w.dataset.h = h; w.innerHTML = h; w.hidden = !h; p.el.classList.toggle('card', !!h) }
      if (p.pc && loud(p.pc) > .02) p.hot = Date.now(); p.el.classList.toggle('talk', o.parts.length > 1 && Date.now() - p.hot < 700);
    }
  };
  // the board changed: only what changed is touched, so the others don't blink
  o.sync = src => {
    const T = (src.tiles || []).slice(0, 4); o.src = src; o.key = keyOf(src);
    for (const p of [...o.parts]) if (!T.some(t => t.url === p.t.url)) { p.dead = true; try { if (p.tear) p.tear() } catch { } p.el.remove(); o.parts.splice(o.parts.indexOf(p), 1) }
    for (const t of T) { const p = o.parts.find(p => p.t.url === t.url); if (p) p.t = t; else part(t) }
    T.forEach((t, i) => { const el = o.parts.find(p => p.t.url === t.url).el; el.style.order = i; el.classList.toggle('lone', T.length === 3 && i === 2) });
    box.className = box.className.replace(/ ?\bp\d\b/, '') + ' p' + Math.max(1, T.length); o.look();
  };
  o.sync(src); const eye = setInterval(() => { if (o.dead) return clearInterval(eye); o.look() }, 250);
  o.more = () => {   // the row under the picture asks: swap in the same panel with video, keeping the sound as it was
    const n = loadPanel(o.src, id, name, true); if (!n) return; n.mute = o.mute;
    if (S.live === o) { S.live = n; n.box.classList.add('on') } else if (S.next === o) S.next = n;
    drop(o);
  };
  o.tear = () => { for (const p of o.parts) { try { if (p.tear) p.tear() } catch { } } };
  L.appendChild(box);
  return o;
}
function drop(o) { if (!o) return; o.dead = true; if (o.tear) { try { o.tear() } catch { } } o.box.remove() }
// for the "Sound is off" row under the picture: null while the main stream is on, else whether the guest is muted and how to turn them on
export function guestSound() {
  const el = S.live && S.live.id !== 'main' && S.live.el; if (!el) return null;
  return { off: !!el.muted, on() { try { el.muted = false; const q = el.play(); if (q && q.catch) q.catch(() => { }) } catch { } S.sound = true } };
}

/* ---------- the switch ---------- */
// what was playing has sound? then what comes next gets it too (the browser may still want a tap: the row under the picture asks for it)
function giveSound(toEl, fromEl) {
  const want = S.sound === true || soundOn(fromEl);
  if (fromEl) { try { fromEl.muted = true } catch { } }
  if (!want || !toEl) return;
  S.sound = true;
  try { toEl.muted = false; const p = toEl.play(); if (p && p.catch) p.catch(() => { try { toEl.muted = true; const q = toEl.play(); if (q && q.catch) q.catch(() => { }) } catch { } }) } catch { }
}
function showGuest(o) {   // a guest takes the stage
  const prev = S.live, fromEl = prev ? prev.el : mainMedia();
  S.live = o; S.next = null;
  const L = layer(); if (!L) return;
  o.box.classList.add('on'); L.classList.add('on');
  giveSound(o.el, fromEl);
  L.querySelector('.stg-full').hidden = !fullWay();
  setTimeout(() => { if (prev && prev !== S.live) drop(prev); if (S.live === o) { mainRest(true); mainBox().classList.add('guest') } }, FADE + 60);   // the main player's own buttons go with it
}
function showMain() {   // back to the main stream
  const prev = S.live; S.live = null; S.next = null; const b = mainBox(); if (b) b.classList.remove('guest');
  mainRest(false);
  giveSound(mainMedia(), prev && prev.el);
  if (S.layer) S.layer.classList.remove('on');
  setTimeout(() => { if (prev && prev !== S.live) drop(prev) }, FADE + 60);
}

/* ---------- every 200 ms: what should be on, what to load ---------- */
function tick() {
  const st = S.stg;
  if (!st || S.status === 'ended' || blocked()) { if (S.live || S.next) { drop(S.next); S.next = null; if (S.live) showMain() } paintBar(); return }
  layer();
  if (S.mainOff) { mainBox().classList.toggle('guest', !!S.live); const m = mainMedia(); if (m && m !== S.restEl) { try { m.muted = true; m.pause() } catch { } S.restEl = m } }   // watch.js put up a new main player under the guest
  const t = srv(), n = st.next;
  const curId = S.live ? S.live.id : 'main';
  if (n) {
    // the countdown: load what comes next (or wake the main stream), then switch when the stream reaches the countdown's end
    if (n.id === 'main') { if (S.mainOff) mainRest(false) }
    else if (n.id !== curId && S.next && S.next.sync && n.src && n.src.kind === 'panel') { if (S.next.key !== keyOf(n.src)) S.next.sync(n.src) }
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
    else if (want === curId && S.live && S.live.sync && st.src && st.src.kind === 'panel') { if (S.live.key !== keyOf(st.src)) S.live.sync(st.src) }
    else if (want !== 'main' && st.src && (curId !== want || S.live.key !== keyOf(st.src))) {
      if (S.next && S.next.sync && st.src.kind === 'panel') { if (S.next.key !== keyOf(st.src)) S.next.sync(st.src) }
      else if (!S.next || S.next.key !== keyOf(st.src)) { drop(S.next); S.next = load(st.src, want, st.name) }
      if (S.next && (S.next.ready || S.next.err || !S.live)) showGuest(S.next);
    }
  }
  paintBar();
}

/* ---------- the row under the player ---------- */
function paintBar() {
  const at = $('#stageAt'); if (!at) return;
  if (!S.bar || !S.bar.isConnected) { S.bar = document.createElement('div'); S.bar.id = 'stgbar'; S.bar.setAttribute('role', 'status'); S.bar.addEventListener('click', e => { if (e.target.closest('button') && S.live && S.live.more) S.live.more() }); at.append(S.bar) }
  const st = S.stg, t = srv(); let html = '', cls = '';
  if (st && S.status !== 'ended' && !blocked()) {
    const n = st.next;
    if (n && n.at > t - 1500) { html = `<small>Next</small><b>${esc(n.id === 'main' ? 'Back to the main stage' : n.name || 'A guest')}</b><span class="cd">${Math.max(0, Math.ceil((n.at - t) / 1000))}</span>`; cls = 'on' }
    else if (S.live && S.live.id !== 'main') { html = `<small>On stage</small><b>${esc(S.live.name || st.name || 'A guest')}</b>${S.live.lite ? '<button type="button">Show the video</button>' : ''}`; cls = 'on' }
  }
  if (S.bar.dataset.h !== html) { S.bar.dataset.h = html; S.bar.innerHTML = html } S.bar.className = cls;
}

window.addEventListener('mtl:stage', e => {
  const d = e.detail || {};
  if (typeof d.now === 'number') S.off = d.now - Date.now();
  if ('status' in d) S.status = d.status || '';
  S.stg = d.stg || null;
  tick();
});
setInterval(tick, 200);
