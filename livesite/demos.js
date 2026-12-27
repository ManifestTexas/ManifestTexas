// See how it works (/demo): each part has a short film, 9:16 with sound, at /media/how/NAME.mp4 with its still NAME.webp. A film opens over the page at
// full size when it's tapped, and nothing of it is asked for before that. Its still isn't there yet: the part shows a picture of ours, and its picture is
// simply the way to try it, so there's never an empty frame or a play button that does nothing.
import { $, $$, over, share } from './common.js';
import { ic } from './icons.js';

for (const a of $$('.hw article')) {
  const b = $('.hw-p', a), im = $('img', b), name = $('h3', a).textContent, go = $('.hw-go a', a);
  const none = () => { if (a.classList.contains('nofilm')) return; a.classList.add('nofilm'); im.src = im.dataset.or; b.setAttribute('aria-label', go.textContent) };
  b.setAttribute('aria-label', `Watch the film: ${name}`); b.insertAdjacentHTML('beforeend', `<i aria-hidden='true'>${ic('play')}</i>`);
  im.addEventListener('error', none); if (im.complete && !im.naturalWidth && im.src) none();   // it failed before this file was here
  b.addEventListener('click', () => a.classList.contains('nofilm') ? location.assign(go.href) : film(a.id, name, go));
}

$('[data-share]')?.addEventListener('click', () => share('How Manifest Live works', location.origin + '/demo'));

function film(id, name, go) {
  const f = document.createElement('div'); f.className = 'flm'; f.setAttribute('role', 'dialog'); f.setAttribute('aria-modal', 'true'); f.setAttribute('aria-label', name); f.tabIndex = -1;
  f.innerHTML = `<p class='flm-w' role='status'>Loading the film…</p><video playsinline preload='auto' src='/media/how/${id}.mp4?10'></video><div class='flm-b'><button type='button' data-s aria-label='Turn the sound off'>${ic('sound')}</button><button type='button' data-x aria-label='Close'>${ic('close')}</button></div><div class='flm-e' hidden><a class='btn primary' href='${go.getAttribute('href')}'>${go.textContent}</a><button type='button' class='btn' data-r>Watch again</button></div><div class='flm-l'><i></i></div>`;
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
