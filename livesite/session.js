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
