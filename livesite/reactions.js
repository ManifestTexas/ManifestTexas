// The chat's reactions, drawn in the site's own line. A reaction travels as a short code (:fire:), so every screen draws it its own way: these icons on the
// show page and the big screen, and anything older still turns the code into an emoji (common.js). What people type themselves is left exactly as they typed it.
import { esc, EMOTES } from './common.js';

const D = {
  fire: '<path d="M12 3c.4 3.3 5.5 5 5.5 10.3A5.5 5.5 0 0 1 12 19a5.5 5.5 0 0 1-5.5-5.7c0-2 1-3.4 2-4.3.2 1.5.9 2.3 1.7 2.6C10 8.5 10.3 5.5 12 3z"/>',
  heart: '<path d="M12 20.3C6.5 16.5 3.3 13 3.3 9.1A4.7 4.7 0 0 1 12 6.5a4.7 4.7 0 0 1 8.7 2.6c0 3.9-3.2 7.4-8.7 11.2z"/>',
  bass: '<rect x="5.5" y="2.8" width="13" height="18.4" rx="1.5"/><circle cx="12" cy="14.6" r="4"/><circle cx="12" cy="14.6" r="1.1"/><circle cx="12" cy="6.7" r="1.5"/>',
  lit: '<path d="M13 3 5.5 13.5H11L10 21l8-11h-5.5z"/>',
  drop: '<path d="m12 2.3 1.9 5 4.9-2.1-2.1 4.9 5 1.9-5 1.9 2.1 4.9-4.9-2.1-1.9 5-1.9-5-4.9 2.1 2.1-4.9-5-1.9 5-1.9-2.1-4.9 4.9 2.1z"/>',
  horns: '<path d="M6.5 12.8V4.7a1.5 1.5 0 0 1 3 0v6.1M9.5 11.5V10a1.5 1.5 0 0 1 3 0v1.5M12.5 11.5V10a1.5 1.5 0 0 1 3 0v1.5M15.5 11.2V4.7a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7c-2.9 0-4.6-1.5-5.7-3.7"/><path d="M12.8 14.7H7.7a1.9 1.9 0 0 0 0 3.8h2.1"/>',
  clap: '<path d="m9.3 20.5-4.7-4.7a3.3 3.3 0 0 1-.5-4l1.3-2.3a1.3 1.3 0 0 1 2.4.7l-.2 1.7 5.6-5.6a1.3 1.3 0 0 1 1.8 1.8l1.4-1.3a1.3 1.3 0 0 1 1.8 1.8l-1 1.1a1.3 1.3 0 0 1 1.7 1.9l-1.1 1.1a1.3 1.3 0 0 1 1.5 2l-3.7 3.9c-1.9 2-4.5 2.6-6.3 1.9z"/><path d="M11.3 3.2 11 5M15 2.5l-.9 1.7M7.8 4.6l.7 1.5"/>',
  100: '<path d="M3.2 8.3 5.7 6v9.5"/><rect x="8.3" y="6" width="5" height="9.5" rx="2.5"/><rect x="15.8" y="6" width="5" height="9.5" rx="2.5"/><path d="M4 19.8c5.3-1.3 10.7-1.3 16 0"/>',
  wave: '<path d="M8 13V6.5a1.4 1.4 0 0 1 2.8 0V11M10.8 11V4.4a1.4 1.4 0 0 1 2.8 0V11M13.6 11V5.8a1.4 1.4 0 0 1 2.8 0V12M16.4 12V8.4a1.4 1.4 0 0 1 2.8 0V14a7 7 0 0 1-7 7c-3 0-4.6-1.3-6.1-3.8l-2-3.3a1.450 1.450 0 0 1 2.4-1.6L8 14.4"/>',
  crown: '<path d="m3.5 8 4 4L12 5.5l4.5 6.5 4-4-1.6 9.5H5.1zM5 20.5h14"/>',
  tx: '<path d="M7.3 13.6 8.5 7c.4-2 2.2-2.5 3.5-1.4C13.3 4.5 15.1 5 15.5 7l1.2 6.6"/><path d="M2.3 12.2c1 1.4 2.7 1.9 5 1.4 3.1 1.4 6.3 1.4 9.4 0 2.3.5 4-.0 5-1.4-.5 3.7-4.7 6-9.7 6s-9.2-2.3-9.7-6z"/>',
  alien: '<path d="M12 2.8c4.6 0 7.6 3.1 7.6 7.4 0 4.7-4.3 11-7.6 11s-7.6-6.3-7.6-11c0-4.3 3-7.4 7.6-7.4z"/><path d="M7.3 10.5c2.1-.1 3.5 1.2 3.6 3.4-2.1.1-3.5-1.2-3.6-3.4zM16.7 10.5c-2.1-.1-3.5 1.2-3.6 3.4 2.1.1 3.5-1.2 3.6-3.4z"/>',
  skull: '<path d="M12 3a8 8 0 0 0-8 8c0 2.7 1.2 4.7 3.2 5.9v3.6h9.6v-3.6c2-1.2 3.2-3.2 3.2-5.9a8 8 0 0 0-8-8z"/><circle cx="8.9" cy="11.5" r="1.8"/><circle cx="15.1" cy="11.5" r="1.8"/><path d="M12 14.3v1.4M10.4 20.5v-2.3M13.6 20.5v-2.3"/>',
  goat: '<path d="M8.8 8.3C5.6 8.2 3.7 5.7 4.3 2.7c1 2 2.9 2.9 5.5 3M15.2 8.3c3.2-.1 5.1-2.6 4.5-5.6-1 2-2.9 2.9-5.5 3"/><path d="M8.8 8.3c.5-1.7 1.7-2.6 3.2-2.6s2.7.9 3.2 2.6l-.6 6.3c-.2 2.4-1.3 3.7-2.6 3.7s-2.4-1.3-2.6-3.7zM8.7 9.5 5.3 11c.5 1.2 1.9 1.5 3.6.9M15.3 9.5l3.4 1.5c-.5 1.2-1.9 1.5-3.6.9"/><path d="M12 18.3v3M10.7 11v.1M13.3 11v.1M11 15.5h2"/>'
};
const NAME = { fire: 'Fire', heart: 'Heart', bass: 'Bass', lit: 'Lightning', drop: 'The drop', horns: 'Horns', clap: 'Applause', 100: 'One hundred', wave: 'Wave', crown: 'Crown', tx: 'Cowboy hat', alien: 'Alien', skull: 'Skull', goat: 'GOAT' };
// in the order fans reach for them (object keys that are numbers would jump to the front)
export const CODES = ['fire', 'heart', 'bass', 'lit', 'drop', 'horns', 'clap', '100', 'wave', 'crown', 'tx', 'alien', 'skull', 'goat'];
export const rx = k => D[k] ? `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${D[k]}</svg>` : '';
export const rxName = k => NAME[k] || k;
export const rxChar = k => EMOTES[k] || '';
// a message, safe to put in the page, with its reactions drawn. The word goes along unseen, for people who listen to the page and for a reported message
export const drawn = t => esc(t).replace(/:([a-z0-9]+):/g, (m, k) => D[k] ? `<span class="rx">${rx(k)}<span class="sr">${NAME[k]} </span></span>` : m);
// only reactions, nothing typed: drawn bigger
export const onlyRx = t => /^(?:\s*:([a-z0-9]+):)+\s*$/.test(t || '') && !/:([a-z0-9]+):/.test(String(t).replace(/:([a-z0-9]+):/g, (m, k) => D[k] ? '' : m));
