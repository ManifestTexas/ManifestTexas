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
