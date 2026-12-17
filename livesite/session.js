// Recording sessions on the watch page: a studio banner, a please-don't-record note, and the VR button opens the studio.
const slug = decodeURIComponent(location.pathname.split('/')[2] || new URLSearchParams(location.search).get('show') || '');
if (slug) fetch('/api/fan?a=live&slug=' + encodeURIComponent(slug)).then(r => r.json()).then(d => {
  if (!d || d.kind !== 'session') return;
  const css = document.createElement('style');
  css.textContent = `#sessBar{display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;text-align:center;padding:10px 16px;background:linear-gradient(90deg,#1a0606,#2a0b0b 50%,#1a0606);border-bottom:1px solid rgba(255,77,77,.35);font-size:13px;color:#f3d9d9}
#sessBar b{font:900 15px/1 var(--display,'Big Shoulders Display',sans-serif);letter-spacing:.12em;color:#fff}
#sessBar .dot{width:10px;height:10px;border-radius:50%;background:#ff3b3b;box-shadow:0 0 10px #ff3b3b;animation:sessP 1.6s ease-in-out infinite}
#sessBar small{display:block;width:100%;color:#d3a9a9;font-size:12px}
@keyframes sessP{50%{opacity:.35}}`;
  document.head.appendChild(css);
  const bar = document.createElement('div'); bar.id = 'sessBar';
  bar.innerHTML = `<span class='dot'></span><b>RECORDING SESSION</b><span>Unreleased music, live from the studio</span><small>This music isn't out yet. Please don't record or share the audio.</small>`;
  const app = document.getElementById('app'); if (app) app.parentNode.insertBefore(bar, app);
  const vr = document.getElementById('vrBtn');
  if (vr) { vr.textContent = '🎙 Studio'; vr.title = 'Watch from the studio in the VR venue' }
}).catch(() => { });

// The ticket holder's name and email drift across the video in a session, so a leaked recording shows whose ticket it was.
// The player's own fullscreen and picture-in-picture are swapped for a fullscreen of the whole player, so the mark stays on.
const slug2 = slug;
if (slug2) fetch('/api/fan?a=live&slug=' + encodeURIComponent(slug2)).then(r => r.json()).then(d => { if (d && d.kind === 'session') mark() }).catch(() => { });

function who() {
  let t = null; try { t = JSON.parse(localStorage.getItem('mtl:pass:' + slug2) || 'null') } catch { }
  if (!t || !t.pass) { try { if (localStorage.getItem('mtl:admin')) return 'HOST PREVIEW' } catch { } return '' }
  let o = {}; try { o = JSON.parse(atob(t.pass.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))) } catch { }
  const e = String(o.e || ''), at = e.indexOf('@');
  const em = at > 0 ? e.slice(0, Math.min(3, at)) + '•••' + e.slice(at) : '';
  const code = t.pass.slice(-6).toUpperCase();
  return [t.name || o.n || 'Ticket holder', em, '#' + code].filter(Boolean).join(' · ');
}

function mark() {
  const css = document.createElement('style');
  css.textContent = `#player mux-player{--fullscreen-button:none;--pip-button:none}
.wm{position:absolute;inset:0;z-index:5;pointer-events:none;overflow:hidden;user-select:none;-webkit-user-select:none}
.wm .tile{position:absolute;inset:-50%;transform:rotate(-24deg);display:flex;flex-wrap:wrap;gap:46px 70px;align-content:center;justify-content:center;font:700 12px/1 Archivo,sans-serif;color:rgba(255,255,255,.07);white-space:nowrap}
.wm .tag{position:absolute;font:800 13px/1.2 Archivo,sans-serif;color:rgba(255,255,255,.42);text-shadow:0 1px 2px rgba(0,0,0,.6);white-space:nowrap;transition:left 7s linear,top 7s linear}
.wmFs{position:absolute;right:10px;top:10px;z-index:6;pointer-events:auto;border:0;border-radius:8px;padding:6px 9px;background:rgba(0,0,0,.55);color:#fff;font-size:15px;cursor:pointer}
#player.wmTheater{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;height:100dvh!important;aspect-ratio:auto!important;z-index:9999!important;top:0!important}`;
  document.head.appendChild(css);
  const label = who();
  const build = p => {
    const w = document.createElement('div'); w.className = 'wm'; w.setAttribute('aria-hidden', 'true');
    if (label) {
      const tile = document.createElement('div'); tile.className = 'tile';
      for (let i = 0; i < 60; i++) { const s = document.createElement('span'); s.textContent = label; tile.appendChild(s) }
      const tag = document.createElement('div'); tag.className = 'tag'; tag.textContent = label;
      w.append(tile, tag);
    }
    const fs = document.createElement('button'); fs.className = 'wmFs'; fs.type = 'button'; fs.textContent = '⛶'; fs.title = 'Full screen';
    fs.onclick = () => {
      const on = document.fullscreenElement || p.classList.contains('wmTheater');
      if (on) { if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); p.classList.remove('wmTheater'); return }
      if (p.requestFullscreen) p.requestFullscreen().catch(() => p.classList.add('wmTheater')); else p.classList.add('wmTheater');
    };
    p.append(w, fs);
    return w;
  };
  const move = w => {
    const tag = w.querySelector('.tag'); if (!tag) return;
    const W = w.clientWidth, H = w.clientHeight, tw = tag.offsetWidth, th = tag.offsetHeight;
    tag.style.left = Math.max(6, 6 + Math.random() * (W - tw - 12)) + 'px'; tag.style.top = (8 + Math.random() * Math.max(0, H - th - 16)) + 'px';
  };
  // keep the mark on the current player: the watch page redraws the stage when the show changes state, and someone may delete it
  let tick = 0;
  setInterval(() => {
    const p = document.getElementById('player'); if (!p) return;
    let w = p.querySelector(':scope > .wm');
    if (!w) { p.querySelectorAll(':scope > .wmFs').forEach(x => x.remove()); w = build(p); move(w) }
    if (++tick % 7 === 0) move(w);
    // a player fullscreened on its own (a double tap) hides the mark: bring the whole player up instead
    const fe = document.fullscreenElement;
    if (fe && fe !== p && p.contains(fe)) document.exitFullscreen().then(() => p.requestFullscreen && p.requestFullscreen()).catch(() => { });
    const v = p.querySelector('video'); if (v) v.disablePictureInPicture = true;
  }, 1000);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { const p = document.getElementById('player'); if (p) p.classList.remove('wmTheater') } });
}

// Motion flyers: a show listed here plays its video flyer in the flyer spot on the ticket page (muted, with a sound button),
// and its still flyer is used for the share picture when the show has no poster uploaded.
const MOTION = {
  'zevitro-12-26': { video: 'https://manifesttexas.com/assets/video/flyer-zevitro-motion.mp4', still: 'https://manifesttexas.com/assets/img/flyer-zevitro-vr-mainstage.jpg' },
};
(() => {
  const m = MOTION[slug]; if (!m) return;
  const st = document.createElement('style');
  st.textContent = `.poster.mf{position:relative;overflow:hidden;background:#000 center/cover no-repeat}.poster.mf>.ph{display:none}
.poster.mf>video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.mfSnd{position:absolute;right:10px;bottom:10px;z-index:2;border:1px solid rgba(255,255,255,.25);border-radius:999px;padding:8px 13px;background:rgba(0,0,0,.6);color:#fff;font:800 13px/1 Archivo,sans-serif;cursor:pointer;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}`;
  document.head.appendChild(st);
  const put = () => {
    const p = document.querySelector('#app .gate > .poster'); if (!p || p.querySelector('video')) return;
    p.classList.add('mf'); p.style.backgroundImage = `url('${m.still}')`;
    const v = document.createElement('video'); Object.assign(v, { src: m.video, poster: m.still, muted: true, autoplay: true, loop: true, playsInline: true, preload: 'metadata' });
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-label', 'Motion flyer');
    const b = document.createElement('button'); b.type = 'button'; b.className = 'mfSnd'; b.textContent = '🔈 Sound';
    b.onclick = e => { e.preventDefault(); v.muted = !v.muted; if (!v.muted) { v.currentTime = 0; v.play().catch(() => { }) } b.textContent = v.muted ? '🔈 Sound' : '🔊 Sound on' };
    p.append(v, b); v.play().catch(() => { });
  };
  const app = document.getElementById('app'); if (app) { new MutationObserver(put).observe(app, { childList: true, subtree: true }); put() }
})();

// Share menu for live show pages: a story picture for Instagram, plus Facebook, X, a text, the link and the phone's own share sheet.
// The watch page's Share button opens it, and the ticket page gets a Share button too, so anyone who lands on the link can pass it on.
(() => {
  if (!slug) return;
  const S = { busy: false, file: null, url: '', show: null, kind: '' };
  const FONT = "'Big Shoulders Display', Impact, sans-serif", BODY = "Archivo, 'Helvetica Neue', Arial, sans-serif";
  const link = via => { const u = new URL('/watch/' + encodeURIComponent(slug), location.origin); if (via) u.searchParams.set('via', via); return u.toString() };
  const who = () => (S.show && (S.show.artist || S.show.title)) || 'This show';
  const whenTag = iso => {
    const d = new Date(iso); if (isNaN(d)) return 'SOON';
    const tm = d.toLocaleTimeString([], { hour: 'numeric', minute: d.getMinutes() ? '2-digit' : undefined }).replace(/\s/g, ' ').toUpperCase();
    const days = Math.round((new Date(d.toDateString()) - new Date(new Date().toDateString())) / 864e5);
    return `${days === 0 ? 'TONIGHT' : days === 1 ? 'TOMORROW' : days > 1 && days < 7 ? d.toLocaleDateString([], { weekday: 'short' }).toUpperCase() : d.toLocaleDateString([], { month: 'short', day: 'numeric' }).toUpperCase()} · ${tm}`;
  };
  const when = iso => { const d = new Date(iso); return isNaN(d) ? 'soon' : d.toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) };
  const status = () => (S.show && S.show.status) || 'scheduled';
  const line = () => status() === 'live' ? `${who()} is live right now on Manifest Texas Live. Come watch with me:`
    : status() === 'ended' ? `Watch ${who()} on Manifest Texas Live:` : `${who()} goes live ${when(S.show && S.show.startsAt)} on Manifest Texas Live. Get in the virtual crowd:`;
  const say = t => { const n = document.getElementById('shrN'); if (n) n.textContent = t };

  function style() {
    if (document.getElementById('shrCss')) return;
    const st = document.createElement('style'); st.id = 'shrCss';
    st.textContent = `.shr{display:grid;grid-template-columns:minmax(0,38%) minmax(0,1fr);gap:14px;align-items:start;margin-top:14px}
.shr-p{position:relative;aspect-ratio:9/16;border-radius:16px;overflow:hidden;background:#0d0e11 linear-gradient(160deg,#2a2210,#0b0c0f 60%);border:1px solid rgba(255,255,255,.1)}
.shr-p img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.shr-p span{position:absolute;inset:0;display:grid;place-items:center;color:#a9b2bb;font:700 12px/1.3 ${BODY};text-align:center;padding:10px}
.shr-b{display:grid;gap:8px;align-content:start}
.shr-b button{min-height:44px;border-radius:999px;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.07);color:#eef1f4;font:700 14px/1.15 ${BODY};display:flex;align-items:center;gap:10px;padding:5px 14px;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}
.shr-b button.pri{background:#f4f5f7;color:#0b0c0f;border-color:#f4f5f7}
.shr-b button[disabled]{opacity:.45}
.shr-n{margin:12px 2px 0;color:#c4ccd4;font:600 13px/1.4 ${BODY};min-height:2.8em}
.shr-sub{margin:0;color:#a3acb5;font:600 14px/1.35 ${BODY}}
#shrGate{margin-left:auto}
@media (max-width:359px){.shr{grid-template-columns:1fr}.shr-p{width:132px;justify-self:center}}`;
    document.head.appendChild(st);
  }

  const img = src => new Promise(res => { if (!src) return res(null); const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src });
  async function card(withPoster = true) {
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
    const x = c.getContext('2d'), s = S.show || {}, st = status(), live = st === 'live';
    try { await Promise.race([Promise.all([document.fonts.load(`900 120px ${FONT}`), document.fonts.load(`700 40px ${BODY}`)]), new Promise(r => setTimeout(r, 1500))]) } catch { }
    const [lg, po] = await Promise.all([img('/assets/vr-logo.png'), withPoster ? img(s.poster || (MOTION[slug] && MOTION[slug].still)) : null]);
    x.fillStyle = '#060608'; x.fillRect(0, 0, 1080, 1920);
    if (po) {
      // a soft, dark copy of the poster fills the background (drawn tiny and stretched, so it blurs on every phone), and the whole poster sits in a card
      const t = document.createElement('canvas'); t.width = 27; t.height = 48; const tx = t.getContext('2d');
      const k = Math.max(27 / po.width, 48 / po.height); tx.drawImage(po, (27 - po.width * k) / 2, (48 - po.height * k) / 2, po.width * k, po.height * k);
      x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.globalAlpha = .55; x.drawImage(t, 0, 0, 1080, 1920); x.globalAlpha = 1;
      x.fillStyle = 'rgba(6,6,8,.35)'; x.fillRect(0, 0, 1080, 1920);
      const f = Math.min(940 / po.width, 760 / po.height), pw = po.width * f, ph = po.height * f, px = (1080 - pw) / 2, py = 520 + (760 - ph) / 2;
      x.save(); x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = 60; x.shadowOffsetY = 18; x.fillStyle = '#000'; x.beginPath(); x.roundRect ? x.roundRect(px, py, pw, ph, 28) : x.rect(px, py, pw, ph); x.fill(); x.restore();
      x.save(); x.beginPath(); x.roundRect ? x.roundRect(px, py, pw, ph, 28) : x.rect(px, py, pw, ph); x.clip(); x.drawImage(po, px, py, pw, ph); x.restore();
    }
    else { const g = x.createRadialGradient(540, 760, 40, 540, 760, 980); g.addColorStop(0, 'rgba(232,193,90,.34)'); g.addColorStop(.55, 'rgba(232,193,90,.07)'); g.addColorStop(1, 'rgba(6,6,8,0)'); x.fillStyle = g; x.fillRect(0, 0, 1080, 1920) }
    const g1 = x.createLinearGradient(0, 0, 0, 600); g1.addColorStop(0, 'rgba(6,6,8,.9)'); g1.addColorStop(1, 'rgba(6,6,8,0)'); x.fillStyle = g1; x.fillRect(0, 0, 1080, 600);
    if (!po) { const g2 = x.createLinearGradient(0, 1020, 0, 1920); g2.addColorStop(0, 'rgba(6,6,8,0)'); g2.addColorStop(.42, 'rgba(6,6,8,.8)'); g2.addColorStop(1, 'rgba(6,6,8,.97)'); x.fillStyle = g2; x.fillRect(0, 1020, 1080, 900) }
    x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    if (lg) x.drawImage(lg, 240, 92, 600, 600 * lg.naturalHeight / lg.naturalWidth);
    const tag = live ? '●  LIVE NOW' : st === 'ended' ? 'WATCH THE REPLAY' : whenTag(s.startsAt);
    x.font = `800 40px ${BODY}`; const tw = x.measureText(tag).width + 76, ty = 438;
    x.fillStyle = live ? '#ff2d55' : '#e8c15a'; x.beginPath(); x.roundRect ? x.roundRect((1080 - tw) / 2, ty - 50, tw, 76, 38) : x.rect((1080 - tw) / 2, ty - 50, tw, 76); x.fill();
    x.fillStyle = live ? '#fff' : '#0b0c0f'; x.fillText(tag, 540, ty);
    const title = who().toUpperCase(); let z = po ? 140 : 190;
    do { x.font = `900 ${z}px ${FONT}`; z -= 4 } while (x.measureText(title).width > 960 && z > 40);
    const ny = po ? 1428 : 1060; x.fillStyle = '#fff'; x.fillText(title, 540, ny);
    const sub = S.kind === 'session' ? 'RECORDING SESSION · UNRELEASED MUSIC' : [s.title && s.title !== s.artist ? s.title : '', s.venue && s.venue !== 'VR' ? s.venue : '', s.city].filter(Boolean).join(' · ');
    if (sub) { x.font = `700 44px ${BODY}`; x.fillStyle = 'rgba(233,237,241,.92)'; x.fillText(sub, 540, ny + 80, 960) }
    if (live && s.watching > 0) { x.font = `700 38px ${BODY}`; x.fillStyle = '#e8c15a'; x.fillText(`${Number(s.watching).toLocaleString()} watching right now`, 540, ny + (sub ? 156 : 90)) }
    x.font = `800 46px ${BODY}`; x.fillStyle = '#fff'; x.fillText(live ? 'Watch live on your phone' : st === 'ended' ? 'Watch it on your phone' : 'Get in the virtual crowd', 540, 1670);
    x.font = `700 40px ${BODY}`; x.fillStyle = 'rgba(233,237,241,.7)'; x.fillText(location.host.replace(/^www\./, ''), 540, 1730);
    let b = null;
    try { b = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)) } catch { return withPoster && po ? card(false) : null }
    return b ? new File([b], 'manifest-live-story.jpg', { type: 'image/jpeg' }) : null;
  }

  const copyText = t => {
    try { if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(() => true, () => false) } catch { }
    try { const a = document.createElement('textarea'); a.value = t; a.style.position = 'fixed'; a.style.opacity = '0'; document.body.appendChild(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return Promise.resolve(ok) } catch { return Promise.resolve(false) }
  };
  const save = () => { if (!S.url) return; const a = document.createElement('a'); a.href = S.url; a.download = 'manifest-live-story.jpg'; document.body.appendChild(a); a.click(); a.remove() };
  const pop = u => { const w = window.open(u, '_blank', 'noopener'); if (!w) location.href = u };

  function tap(k) {
    if (k === 'fb') { pop('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(link('fb'))); say('Facebook opens: post it to your feed, a group or a page.'); return }
    if (k === 'x') { pop('https://x.com/intent/tweet?text=' + encodeURIComponent(line()) + '&url=' + encodeURIComponent(link('x'))); say('X opens with the post written for you.'); return }
    if (k === 'sms') { location.href = 'sms:?&body=' + encodeURIComponent(line() + ' ' + link('sms')); return }
    if (k === 'copy') { const l = link('link'); copyText(l).then(ok => say(ok ? 'Link copied. Paste it anywhere.' : l)); return }
    if (k === 'more') {
      if (navigator.share) navigator.share({ title: `${who()} live on Manifest Texas`, text: line(), url: link('share') }).catch(() => { });
      else { save(); copyText(link('link')); say('Picture saved and link copied.') }
      return;
    }
    // Instagram story: the picture goes out through the phone's share sheet, and the link is copied for the Link sticker
    copyText(link('ig'));
    if (S.file && navigator.canShare && navigator.canShare({ files: [S.file] })) {
      navigator.share({ files: [S.file] }).then(() => say('Posted? Add the link: tap the sticker button, pick Link and paste.'),
        e => { if (e && e.name !== 'AbortError') { say('Your phone couldn’t share the picture, so it was saved. Post it from your camera roll, then add a Link sticker (the link is copied).'); save() } });
      say('Pick Instagram in the share sheet, then Story. The link is copied: add it with a Link sticker.');
    } else { save(); say('Picture saved and link copied. Post it to your Instagram story from your phone, then add a Link sticker.') }
  }

  async function open() {
    if (S.busy) return; S.busy = true; style();
    let modal = null; try { ({ modal } = await import('/assets/common.js')) } catch { }
    const info = Promise.all([
      fetch('/api/public?a=show&slug=' + encodeURIComponent(slug)).then(r => r.json()).then(d => d && d.show).catch(() => null),
      fetch('/api/fan?a=live&slug=' + encodeURIComponent(slug)).then(r => r.json()).then(d => d && d.kind).catch(() => ''),
    ]);
    if (!modal) { const [sh] = await info; S.show = sh; S.busy = false; if (navigator.share) navigator.share({ title: `${who()} live on Manifest Texas`, url: link('share') }).catch(() => { }); else copyText(link('link')); return }
    const can = !!navigator.share;
    modal(`<h3>Share this show</h3><p class='shr-sub' id='shrSub'>Get your people in here.</p>
      <div class='shr'><div class='shr-p'><span id='shrWait'>Making your story picture…</span><img id='shrImg' alt='Your story picture' hidden></div>
      <div class='shr-b'><button class='pri' data-sh='ig' disabled>📸 Instagram story</button><button data-sh='fb'>💬 Facebook</button><button data-sh='x'>𝕏 Post on X</button>
      <button data-sh='sms'>📱 Text a friend</button><button data-sh='copy'>🔗 Copy link</button><button data-sh='more'>› ${can ? 'More ways to share' : 'Save the picture'}</button></div></div>
      <p class='shr-n' id='shrN'>Stories: the link is copied for you. Post the picture, tap the sticker button, pick Link and paste.</p>`, {
      onOpen: sh => sh.addEventListener('click', e => { const b = e.target.closest('[data-sh]'); if (b && !b.disabled) tap(b.dataset.sh) }),
    });
    try {
      const [sh, kind] = await info; S.show = sh || S.show; S.kind = kind || '';
      const sub = document.getElementById('shrSub');
      if (sub) sub.textContent = status() === 'live' ? 'It’s live: get your people in here.' : status() === 'ended' ? 'Send people the replay.' : 'Get people in before it starts.';
      S.file = await card();
      const im = document.getElementById('shrImg'), w = document.getElementById('shrWait');
      if (S.file && im) { if (S.url) URL.revokeObjectURL(S.url); S.url = URL.createObjectURL(S.file); im.src = S.url; im.hidden = false; if (w) w.remove() }
      document.querySelectorAll('[data-sh=ig]').forEach(b => b.disabled = !S.file);
      if (!S.file) say('Couldn’t make the picture. Copy the link and share that instead.');
    } catch (e) { console.error(e); say('Couldn’t make the picture. Copy the link and share that instead.') }
    S.busy = false;
  }

  // the watch page's own Share button and the one added to the ticket page both open the menu
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('#shareBtn, #shrGate'); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation(); open();
  }, true);
  const app = document.getElementById('app');
  const addGate = () => { const r = app && app.querySelector('.gate > div:not(.poster) > .row'); if (r && !r.querySelector('#shrGate')) r.insertAdjacentHTML('beforeend', `<button class='btn sm' id='shrGate' type='button'>↗ Share</button>`) };
  if (app) { new MutationObserver(addGate).observe(app, { childList: true, subtree: true }); addGate() }
})();
