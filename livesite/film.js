// One of our short films (9:16 with sound, /media/how/NAME.mp4), over the page at full size: film('getapp', 'Get the app', { href, text }). Nothing of it is asked
// for before it's opened. At the end: the way to try what it showed (href), and Watch again. Without an href, a Done button. Used by demos.js and the Get the app window.
import { $, over } from './common.js';
import { ic } from './icons.js';

const CSS = `
.flm { position: fixed; inset: 0; z-index: 160; display: grid; place-items: center; background: #000; } .flm video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; outline: 0; cursor: pointer; }
.flm-b { position: absolute; left: 0; right: 0; top: env(safe-area-inset-top, 0px); display: flex; justify-content: space-between; max-width: calc(100vh * 9 / 16 + 8px); margin: 0 auto; padding: 6px 8px; } .flm-b button { display: grid; place-items: center; width: 48px; height: 48px; padding: 0; border: 0; border-radius: 50%; background: rgba(0,0,0,.45); color: #fff; } .flm .i { width: 24px; height: 24px; margin: 0; }
.flm .flm-l { position: absolute; left: 0; right: 0; bottom: 0; height: 3px; background: rgba(255,255,255,.16); } .flm-l i { display: block; width: 0; height: 100%; background: var(--gold); }
.flm-w { position: relative; z-index: 1; margin: 0; pointer-events: none; color: var(--steel); font-size: 15px; } .flm-e { position: absolute; left: 0; right: 0; bottom: 0; display: grid; gap: 10px; max-width: 420px; margin: 0 auto; padding: 70px var(--edge) calc(26px + var(--safe-b)); background: linear-gradient(transparent, rgba(0,0,0,.9) 40%); } .flm-e[hidden] { display: none; } .flm-e .btn { min-height: 52px; font-size: 16px; } .flm-e .btn:not(.primary) { background: #0c0a08; }
@media (max-height: 480px) and (orientation: landscape) { .flm-e { left: auto; right: var(--edge); bottom: 50%; width: 240px; margin: 0; padding: 0; background: none; transform: translateY(50%); } }`;

export function film(id, name, go) {
  if (!document.getElementById('flmcss')) { const c = document.createElement('style'); c.id = 'flmcss'; c.textContent = CSS; document.head.append(c) }
  const f = document.createElement('div'); f.className = 'flm'; f.setAttribute('role', 'dialog'); f.setAttribute('aria-modal', 'true'); f.setAttribute('aria-label', name); f.tabIndex = -1;
  f.innerHTML = `<p class='flm-w' role='status'>Loading the film…</p><video playsinline preload='auto' src='/media/how/${id}.mp4?10'></video><div class='flm-b'><button type='button' data-s aria-label='Turn the sound off'>${ic('sound')}</button><button type='button' data-x aria-label='Close'>${ic('close')}</button></div><div class='flm-e' hidden>${go ? `<a class='btn primary' href='${go.href}'>${go.text}</a>` : `<button type='button' class='btn primary' data-x>Done</button>`}<button type='button' class='btn' data-r>Watch again</button></div><div class='flm-l'><i></i></div>`;
  document.body.append(f); const v = $('video', f), say = $('.flm-w', f), end = $('.flm-e', f), bar = $('.flm-l i', f), s = $('[data-s]', f); let done = () => { }, gone = false;
  const close = () => { if (gone) return; gone = true; v.pause(); v.removeAttribute('src'); v.load(); f.remove(); done() }; done = over(f, close);
  const sound = on => { v.muted = !on; s.innerHTML = ic(on ? 'sound' : 'mute'); s.setAttribute('aria-label', on ? 'Turn the sound off' : 'Turn the sound on') };
  const play = () => { end.hidden = true; const p = v.play(); if (p) p.catch(e => { if (e && e.name === 'NotAllowedError' && !v.muted) { sound(false); v.play().catch(() => { }) } }) };   // a phone that won't start with sound starts without
  v.addEventListener('playing', () => { say.textContent = '' }); v.addEventListener('waiting', () => { say.textContent = 'Loading the film…' });
  v.addEventListener('error', () => { if (!gone) { say.textContent = 'The film didn’t load. Check your signal and try again.'; end.hidden = false } });
  v.addEventListener('timeupdate', () => { bar.style.width = v.duration ? v.currentTime / v.duration * 100 + '%' : '0' }); v.addEventListener('ended', () => { end.hidden = false });
  f.addEventListener('click', e => { if (e.target.closest('[data-x]')) return close(); if (e.target.closest('[data-s]')) return sound(v.muted); if (e.target.closest('[data-r]')) { if (v.error) v.load(); else v.currentTime = 0; return play() } if (e.target === v && end.hidden) return v.paused ? play() : v.pause(); if (e.target === f) close() });
  document.addEventListener('visibilitychange', () => { if (document.hidden && !gone) v.pause() }); play();
}
