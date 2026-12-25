// Counts for the analytics (api/stats.js, lib/stats.js): that a page was opened, the kind of place they came from (Instagram, a search, the record), phone or
// computer, and a few taps. Never who. shell.js loads it on every page fans see. Not counted: anyone signed in to the control room on this phone, a channel
// looking at its own page and shows, robots, and browsers that ask sites not to track them.
//   document.dispatchEvent(new CustomEvent('mtl:stat', { detail: ['t', handle, 'sp'] }))     something they tapped: sp Spotify, sc SoundCloud, ig Instagram, wb a link, sh share
//   document.dispatchEvent(new CustomEvent('mtl:stat', { detail: ['r', handle] }))           a channel they stopped at on the record
const get = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { } }, N = navigator, d = document;
const P = location.pathname.split('/'), kind = P[1] || 'home', id = decodeURIComponent(P[2] || ''), PAGE = { home: 'home', channels: 'channels', artist: 'channel', dj: 'channel', watch: 'show', vr: 'vr', friends: 'social', u: 'social', f: 'social', p: 'social', compete: 'compete', app: 'tickets', start: 'start', studio: 'start' };
const quiet = () => !!get('mtl:admin') || kind === 'admin' || kind === 'studio' && !!get('mtl:dj') || N.webdriver || N.globalPrivacyControl === true || N.doNotTrack === '1', own = h => (get('mtl:mychan') || '').toLowerCase() === String(h).toLowerCase(), mine = s => (get('mtl:myshows') || []).includes(s);
const HOSTS = [[/(^|\.)instagram\.com$/, 'ig'], [/tiktok/, 'tt'], [/youtu\.?be/, 'yt'], [/(^|\.)(facebook|fb)\.(com|me)$|messenger/, 'fb'], [/^(t\.co|(www\.|mobile\.)?(twitter|x)\.com)$/, 'x'], [/threads\./, 'th'], [/snapchat/, 'sn'], [/whatsapp|^wa\.me$/, 'wa'], [/discord/, 'dc'], [/reddit/, 'rd'], [/linktr\.ee|beacons\.ai|lnk\.bio|bio\.site/, 'lt'], [/spotify/, 'sp'], [/soundcloud/, 'sc'], [/posh\.vip/, 'po'], [/google\.|bing\.|duckduckgo|yahoo\.|ecosia|brave\.com/, 'go'], [/mail\.|outlook\.|mailchi/, 'em'], [/(^|\.)manifesttexas\.com$/, 'mx']];
const APPS = [[/Instagram/i, 'ig'], [/TikTok|musical_ly|Bytedance/i, 'tt'], [/FBAN|FBAV|FB_IAB/i, 'fb'], [/Snapchat/i, 'sn'], [/Barcelona/i, 'th'], [/Twitter/i, 'x'], [/Discord/i, 'dc']];
const NAMED = { instagram: 'ig', ig: 'ig', tiktok: 'tt', youtube: 'yt', facebook: 'fb', fb: 'fb', twitter: 'x', x: 'x', threads: 'th', snapchat: 'sn', whatsapp: 'wa', discord: 'dc', reddit: 'rd', linktree: 'lt', spotify: 'sp', soundcloud: 'sc', posh: 'po', google: 'go', email: 'em', newsletter: 'em', mailchimp: 'em' };
// where this page view came from. From one of our own pages it's that page's name, except between a channel and its shows, where the first answer stands
function from() {
  let was = '', via = ''; try { was = sessionStorage.mtlsrc || ''; via = sessionStorage.mtlvia || ''; delete sessionStorage.mtlvia } catch { }
  const q = new URLSearchParams(location.search), tag = NAMED[(q.get('utm_source') || '').toLowerCase()]; let h = '', p = ''; try { const u = new URL(d.referrer); h = u.hostname.replace(/^www\./, ''); p = u.pathname } catch { }
  let s = via; if (!s && h === location.hostname.replace(/^www\./, '')) s = /^\/channels/.test(p) ? 'rec' : p === '/' ? 'home' : /^\/(friends|u|f|p)\b/.test(p) ? 'soc' : /^\/vr/.test(p) ? 'vr' : /^\/(artist|dj|watch|compete)\//.test(p) ? was || 'site' : 'site';
  if (!s) s = q.get('ref') ? 'team' : tag || (h && (HOSTS.find(([r]) => r.test(h)) || [0, 'web'])[1]) || (APPS.find(([r]) => r.test(N.userAgent)) || [0, 'link'])[1];
  try { sessionStorage.mtlsrc = s } catch { } return s;
}
const on = () => /OculusBrowser|Quest|PicoBrowser|XR/i.test(N.userAgent) ? 'vr' : /iPad|Tablet|PlayBook/i.test(N.userAgent) || /Android/i.test(N.userAgent) && !/Mobile/i.test(N.userAgent) || /Macintosh/.test(N.userAgent) && N.maxTouchPoints > 2 ? 'tb' : /Mobi|iPhone|Android/i.test(N.userAgent) ? 'ph' : 'pc';
function device() { let v = get('mtl:device'); if (!v || !/^[A-Za-z0-9]{8,40}$/.test(v)) { v = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 56]).join(''); put('mtl:device', v) } return v }
// the first time on the site, or on a channel: this phone remembers, the server doesn't
function first(k) { const L = get('mtl:been') || []; if (L.includes(k)) return 0; put('mtl:been', [...L.slice(-240), k]); return 1 }

let E = [], src = '', timer = 0; const once = new Set();
function send() { clearTimeout(timer); timer = 0; if (!E.length || quiet()) { E = []; return } const b = JSON.stringify({ a: 'hit', d: device(), s: src, v: on(), e: E.splice(0, 12) }); try { if (N.sendBeacon && N.sendBeacon('/api/stats', new Blob([b], { type: 'text/plain' }))) return } catch { } fetch('/api/stats', { method: 'POST', body: b, keepalive: true }).catch(() => { }) }
const soon = (e, ms) => { E.push(e); if (!timer) timer = setTimeout(send, ms) };
function start() {
  if (quiet()) return; src = from(); soon(['p', PAGE[kind] || 'other', first('.')], 700);
  if (/^(artist|dj)$/.test(kind) && id && !own(id)) soon(['c', id, first(id.toLowerCase())], 700); if (/^(watch|compete|vr)$/.test(kind) && id && !mine(id)) soon(['w', id], 700);
}
d.prerendering ? d.addEventListener('prerenderingchange', start, { once: true }) : start();
d.addEventListener('mtl:stat', e => { const x = e.detail; if (!Array.isArray(x) || own(x[1])) return; const k = x.join('|'); if (once.has(k)) return; once.add(k); soon(x, 1500) });
// a replay: every minute it really plays. Live shows are counted by the crowd, once a minute, on the server
if (kind === 'watch' && id) { let s = 0, at = 0; d.addEventListener('timeupdate', e => { const v = e.target; if (!v || v.streamType === 'live' || v.duration === Infinity || !d.documentElement.classList.contains('replaying')) return; const t = performance.now(); if (at && t - at < 1500) s += t - at; at = t; if (s >= 6e4) { s -= 6e4; soon(['m', id, 1], 1500) } }, true) }
addEventListener('pagehide', send); d.addEventListener('visibilitychange', () => { if (d.hidden) send() });
