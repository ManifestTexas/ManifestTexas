// See how it works (/demo): each part has a short film, 9:16 with sound, at /media/how/NAME.mp4 with its still NAME.webp. A film opens over the page at
// full size when it's tapped, and nothing of it is asked for before that. Its still isn't there yet: the part shows a picture of ours, and its picture is
// simply the way to try it, so there's never an empty frame or a play button that does nothing.
import { $, $$, share } from './common.js';
import { ic } from './icons.js';
import { film } from './film.js';

for (const a of $$('.hw article')) {
  const b = $('.hw-p', a), im = $('img', b), name = $('h3', a).textContent, go = $('.hw-go a', a);
  const none = () => { if (a.classList.contains('nofilm')) return; a.classList.add('nofilm'); im.src = im.dataset.or; b.setAttribute('aria-label', go.textContent) };
  b.setAttribute('aria-label', `Watch the film: ${name}`); b.insertAdjacentHTML('beforeend', `<i aria-hidden='true'>${ic('play')}</i>`);
  im.addEventListener('error', none); if (im.complete && !im.naturalWidth && im.src) none();   // it failed before this file was here
  b.addEventListener('click', () => a.classList.contains('nofilm') ? location.assign(go.href) : film(a.id, name, { href: go.getAttribute('href'), text: go.textContent }));
}

$('[data-share]')?.addEventListener('click', () => share('How Manifest Live works', location.origin + '/demo'));
