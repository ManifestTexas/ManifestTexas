// Turns any stream source into a player: Mux (built in), YouTube, Twitch, Kick, Vimeo, Facebook, or a raw HLS/MP4 link.
// On this site the picture stays clear. A page that shows it somewhere else can ask for the Manifest logo in the corner, like a TV network's (bug: true).
// It can be sent to a TV: AirPlay from Safari, Chromecast from Chrome.
export function embedFor(url, host = (typeof location !== 'undefined' ? location.hostname : 'localhost')) {
  let u;
  try { u = new URL(url) } catch { return null }
  if (u.protocol !== 'https:') return null;
  const h = u.hostname.replace(/^(www|m)[.]/, '');
  const path = u.pathname.replace(/[/]+$/, '');
  if (/[.]m3u8$/i.test(path)) return { type: 'hls', src: url };
  if (/[.](mp4|webm|mov)$/i.test(path)) return { type: 'video', src: url };
  if (h === 'youtu.be') return yt(path.slice(1));
  if (h === 'youtube.com' || h === 'youtube-nocookie.com') {
    if (u.searchParams.get('v')) return yt(u.searchParams.get('v'));
    const m = /^[/](?:live|embed|shorts)[/]([A-Za-z0-9_-]{6,})/.exec(path);
    if (m) return yt(m[1]);
    return null;
  }
  if (h === 'twitch.tv' || h === 'player.twitch.tv') {
    if (h === 'player.twitch.tv') { u.searchParams.set('parent', host); return { type: 'iframe', src: u.toString() } }
    const v = /^[/]videos[/]([0-9]+)/.exec(path);
    if (v) return { type: 'iframe', src: `https://player.twitch.tv/?video=${v[1]}&parent=${encodeURIComponent(host)}&autoplay=true` };
    const ch = path.split('/')[1];
    return ch ? { type: 'iframe', src: `https://player.twitch.tv/?channel=${encodeURIComponent(ch)}&parent=${encodeURIComponent(host)}&autoplay=true` } : null;
  }
  if (h === 'kick.com' || h === 'player.kick.com') { const ch = path.split('/').filter(Boolean).pop(); return ch ? { type: 'iframe', src: `https://player.kick.com/${encodeURIComponent(ch)}?autoplay=true` } : null }
  if (h === 'vimeo.com' || h === 'player.vimeo.com') {
    const ev = /[/]event[/]([0-9]+)/.exec(path);
    if (ev) return { type: 'iframe', src: `https://vimeo.com/event/${ev[1]}/embed` };
    const id = /[/](?:video[/])?([0-9]+)(?:[/]([0-9a-f]+))?/.exec(path);
    if (id) return { type: 'iframe', src: `https://player.vimeo.com/video/${id[1]}?autoplay=1${id[2] ? '&h=' + id[2] : ''}` };
    return null;
  }
  if (h === 'facebook.com' || h === 'fb.watch') return { type: 'iframe', src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false&autoplay=true` };
  return { type: 'iframe', src: url, other: true };
  function yt(id) { return /^[A-Za-z0-9_-]{6,20}$/.test(id || '') ? { type: 'iframe', src: `https://www.youtube.com/embed/${id}?autoplay=1&playsinline=1&rel=0&modestbranding=1` } : null }
}

const loaded = {};
// The players come from another company's computers. Each has its exact version and a fingerprint, so a file that was changed there never runs here
const SEAL = { '@mux/mux-player@3.14.1/dist/mux-player.js': 'noxMZp3g5zWTJ/g+QoncaGB8Llo5Pdw8RUc1TOt14jk2h8zk7MjoqS4T1SwFujZM', 'hls.js@1.7.5/dist/hls.min.js': 'OYXwUsBNRex9vwWB4Qxhv5BJQXmysScivKT6Q/AC3xiCOcczxtUcVMrTZ4DbM7M2' };
const sealed = s => { const k = Object.keys(SEAL).find(k => s.src.endsWith('/' + k)); if (k) { s.crossOrigin = 'anonymous'; s.integrity = 'sha384-' + SEAL[k] } };
function loadScript(src) {
  if (!loaded[src]) loaded[src] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; sealed(s); s.async = true; s.onload = res; s.onerror = () => { delete loaded[src]; rej(new Error('The video player couldn’t load. Check your signal, then tap Try again.')) }; document.head.appendChild(s) });
  return loaded[src];
}
// Google’s cast script: once it’s on the page, Mux Player shows a Chromecast button whenever a TV is on the same Wi-Fi.
// It only helps in Chrome, and the player never waits long for it.
const CAST = 'https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1';
// The cast library is big, so it only loads in Chrome on Wi-Fi or a strong signal, and the stream never waits for it.
function castLater() {
  try {
    const c = navigator.connection || {};
    if (!window.chrome || /iPhone|iPad|iPod/.test(navigator.userAgent) || c.saveData || c.type === 'cellular' || /2g|3g/.test(c.effectiveType || '')) return;
    setTimeout(() => { if (!document.querySelector('script[src*="cast_sender"]')) loadScript(CAST).catch(() => {}) }, 1500);   // Mux Player asks for it too: a second copy only throws an error
  } catch { }
}
// Mux Player, pinned to one version so phones keep it cached instead of fetching it again
const MUXP = 'https://cdn.jsdelivr.net/npm/@mux/mux-player@3.14.1/dist/mux-player.js', MUXP2 = MUXP.replace('cdn.jsdelivr.net/npm', 'unpkg.com');   // the second is for a network that blocks the first
const muxPlayer = () => loadScript(MUXP).catch(() => loadScript(MUXP2));
const film = src => `https://stream.mux.com/${src.playbackId}.m3u8${src.token ? '?token=' + encodeURIComponent(src.token) : ''}`, apple = v => v.canPlayType('application/vnd.apple.mpegurl');
// a live show with no picture coming in yet (or right after it dropped): Mux says so before a player has to find out. No answer at all counts as yes, so the player tries
export const onAir = src => src.kind !== 'mux' || !src.live ? Promise.resolve(true) : fetch(film(src), { cache: 'no-store' }).then(r => r.ok, () => true);
// get the player on the phone before it's needed (while someone waits for a show to start), but never on a weak or paid-by-the-megabyte signal
export const warm = () => { if (!weak()) muxPlayer().catch(() => { }) };
const weak = () => { try { const c = navigator.connection || {}; return !!(c.saveData || /2g|3g/.test(c.effectiveType || '') || document.documentElement.classList.contains('lite')) } catch { return false } };

// The bug: the logo in the bottom-right corner, with a LIVE or REPLAY tag under it. It fades in when the stream starts. Only where a page asks for it.
const LOGO = '/assets/manifest-gold-bug.png';
const BUG_CSS = `.mtl-bug{position:absolute;right:max(3%,12px);bottom:max(10%,50px);z-index:4;width:clamp(78px,17%,230px);display:flex;flex-direction:column;align-items:center;gap:5px;pointer-events:none;opacity:0;transform:scale(.92);animation:mtlIn .9s .4s cubic-bezier(.2,.8,.2,1) forwards}
.mtl-bug .lg{position:relative;width:100%;aspect-ratio:400/164;filter:drop-shadow(0 1px 1px rgba(0,0,0,.9)) drop-shadow(0 2px 8px rgba(0,0,0,.55))}
.mtl-bug .lg img{width:100%;height:100%;display:block}
.mtl-bug .sh{position:absolute;inset:0;-webkit-mask:url(${LOGO}) center/100% 100% no-repeat;mask:url(${LOGO}) center/100% 100% no-repeat;background:linear-gradient(105deg,transparent 42%,rgba(255,255,255,.9) 50%,transparent 58%) no-repeat;background-size:300% 100%;background-position:120% 0;animation:mtlShine 10s 2s ease-in-out infinite}
.mtl-bug .tg{display:flex;align-items:center;gap:5px;padding:3px 7px;border-radius:4px;background:#df2949;color:#fff;font:600 10px/1 'Manifest Sans',system-ui,sans-serif;letter-spacing:.16em;text-transform:uppercase;box-shadow:0 1px 6px rgba(0,0,0,.5)}
.mtl-bug .tg i{width:5px;height:5px;border-radius:50%;background:#fff;animation:mtlDot 1.6s ease-in-out infinite}
.mtl-bug.replay .tg{background:rgba(12,12,14,.8);color:#f3efe7}
.mtl-bug.replay .tg i{display:none}
@keyframes mtlIn{to{opacity:.9;transform:none}}
@keyframes mtlShine{0%,78%{background-position:120% 0}100%{background-position:-20% 0}}
@keyframes mtlDot{50%{opacity:.25}}
@media (min-width:700px){.mtl-bug .tg{font-size:12px;padding:4px 9px}.mtl-bug .tg i{width:6px;height:6px}}
@media (prefers-reduced-motion:reduce){.mtl-bug{animation:none;opacity:.9;transform:none}.mtl-bug .sh,.mtl-bug .tg i{animation:none}}`;
function addBug(box, live) {
  if (!document.getElementById('mtlBugCss')) { const st = document.createElement('style'); st.id = 'mtlBugCss'; st.textContent = BUG_CSS; document.head.appendChild(st) }
  if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
  const b = document.createElement('div');
  b.className = 'mtl-bug' + (live ? '' : ' replay'); b.setAttribute('aria-hidden', 'true');
  const lg = document.createElement('div'); lg.className = 'lg';
  const img = document.createElement('img'); img.src = LOGO; img.alt = '';
  const sh = document.createElement('span'); sh.className = 'sh';
  lg.append(img, sh);
  const tg = document.createElement('span'); tg.className = 'tg';
  tg.append(document.createElement('i'), live ? 'Live' : 'Replay');
  b.append(lg, tg); box.appendChild(b);
  return b;
}

/* Put the right player into `box`. Returns a function that tears it down. */
// sound: try to start with it on (someone just tapped their way in); where the browser says no, it starts muted
// onTrouble(why): the picture broke ('error'), a live one came to its end ('ended') or stands still ('stuck'). The page then says so in its own words, not the player's
export async function mountPlayer(box, src, { title = '', poster = '', accent = '#d9b978', bug = false, sound = false, onTrouble = null } = {}) {
  const clear = () => box.querySelectorAll('iframe,video,mux-player,.waitcard,.blocker,.mtl-bug').forEach(n => n.remove());   // only once there's something to put there: the player is big, and on a weak signal the flyer stays until it's here
  const watch = v => {
    if (!onTrouble) return () => { }; let done = 0, last = -1, still = 0; const say = why => { if (!done) { done = 1; clearInterval(t); onTrouble(why) } }, t = setInterval(() => { if (!src.live || document.hidden || v.paused || v.currentTime !== last) { last = v.currentTime; still = 0 } else if (++still > 4) say('stuck') }, 6000);
    v.addEventListener('error', e => { const x = e.detail || v.error; if (!x || x.fatal !== false) say('error') }); v.addEventListener('ended', () => { if (src.live) say('ended') }); return () => { done = 1; clearInterval(t) };
  };
  if (src.kind === 'mux') {
    try { await muxPlayer() } catch (e) {   // neither address lets us have the player: an iPhone, and most phones, play the film by themselves
      const v = document.createElement('video'); if (!apple(v)) throw e; clear(); v.controls = v.playsInline = v.autoplay = true; v.muted = !sound; v.setAttribute('x-webkit-airplay', 'allow'); v.src = film(src); box.appendChild(v); const off = watch(v); v.play().catch(() => { v.muted = true; v.play().catch(() => { }) }); return () => { off(); v.pause(); v.remove() };
    }
    clear(); castLater();
    const p = document.createElement('mux-player');
    // no bigger picture than the player can show (a phone never pulls 1080p into a small screen), and 720p at most on a weak signal
    p.setAttribute('cap-rendition-to-player-size', '');
    if (weak()) p.setAttribute('max-auto-resolution', '720p');
    p.setAttribute('playback-id', src.playbackId);
    p.setAttribute('stream-type', src.live ? 'live' : 'on-demand');
    if (src.token) p.setAttribute('playback-token', src.token);
    if (src.thumb) p.setAttribute('thumbnail-token', src.thumb);
    if (src.story) p.setAttribute('storyboard-token', src.story);
    p.setAttribute('autoplay', sound ? 'any' : 'muted');
    // the still before the film starts. A show that went live this second has none yet, and that must never open the night on a broken-picture mark: it goes in once it's here
    p.setAttribute('poster', ''); const still = `https://image.mux.com/${src.playbackId}/thumbnail.webp${src.thumb ? '?token=' + encodeURIComponent(src.thumb) : ''}`, im = new Image();
    im.onload = () => p.setAttribute('poster', still); im.src = still;
    p.setAttribute('accent-color', accent);
    p.setAttribute('metadata-video-title', title);
    p.setAttribute('playsinline', '');
    box.appendChild(p);
    const b = bug ? addBug(box, src.live) : null, off = watch(p);
    return () => { off(); p.remove(); if (b) b.remove() };
  }
  if (src.kind === 'link') {
    clear();
    const e = embedFor(src.url);
    if (!e) throw new Error('This stream link is not supported.');
    if (e.type === 'iframe') {
      const f = document.createElement('iframe');
      f.src = e.src; f.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media'; f.allowFullscreen = true; f.title = title || 'Live stream';
      f.referrerPolicy = 'strict-origin-when-cross-origin'; if (e.other) f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-presentation');   // a player we don't know can play, but never send the whole page somewhere else
      box.appendChild(f);
      const b = bug ? addBug(box, src.live !== false) : null;
      return () => { f.remove(); if (b) b.remove() };
    }
    const v = document.createElement('video');
    v.controls = true; v.playsInline = true; v.autoplay = true; v.muted = true; if (poster) v.poster = poster;
    v.setAttribute('x-webkit-airplay', 'allow');  // AirPlay button in Safari's own controls
    box.appendChild(v);
    const b = bug ? addBug(box, src.live !== false) : null, off = () => { v.remove(); if (b) b.remove() };
    if (e.type === 'hls' && !v.canPlayType('application/vnd.apple.mpegurl')) {
      await loadScript('https://cdn.jsdelivr.net/npm/hls.js@1.7.5/dist/hls.min.js');
      const hls = new window.Hls({ lowLatencyMode: true });
      hls.loadSource(e.src); hls.attachMedia(v);
      return () => { hls.destroy(); off() };
    }
    v.src = e.src;
    return () => { v.pause(); off() };
  }
  throw new Error(src.reason || 'The stream is not connected yet.');
}
