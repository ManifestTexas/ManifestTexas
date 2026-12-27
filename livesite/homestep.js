// Putting the site on an iPhone's home screen, in the words of the iPhone in hand. Share has moved: Safari 27 keeps it behind the lines by the address, 26 behind
// the three dots, and older ones (and other browsers) have it on the screen. Safari says its own number in "Version/27.0", whatever it says about iOS.
const ua = navigator.userAgent, other = /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua), v = other ? 0 : +(ua.match(/Version\/(\d+)/) || [])[1] || 0;
const lines = '<svg class="i alone" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.500h16M4 12h16M4 17.500h10"/></svg>';
// one line, for a message: "tap the lines by the address, then Share, then Add to Home Screen"
export const addLine = `tap ${v >= 27 ? 'the lines by the address, then Share' : v === 26 ? '••• by the address, then Share' : 'Share'}, then Add to Home Screen`;
// the steps, for a list. share: the Share icon, from icons.js
export const addSteps = share => [v >= 27 ? `Tap the lines ${lines} by the address, then Share. If you already see ${share} Share, tap that.` : v === 26 ? `Tap ••• by the address, then Share. If you already see ${share} Share, tap that.` : `Tap Share ${share} ${other ? 'by the address' : 'in Safari'}.`,
  'Tap Add to Home Screen. If it isn’t there, tap View More or scroll down.', v >= 26 ? 'Leave Open as Web App on, and tap Add.' : 'Tap Add.'];
