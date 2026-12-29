// Keeps the venue the size of the screen (Dec 28, 2026).
// A phone can zoom a page: a pinch, a double tap, or the jump Safari makes when you type in a small box. Once a page is zoomed, whatever sits at
// the bottom ends up under Safari's address bar. That is how the stick and the Action button got hidden after pinching a booth photo.
//   1. The page itself never zooms: Safari's own pinch, two fingers anywhere, a double tap, a box being typed in.
//   2. If it is zoomed anyway (left over from before, or the phone's own zoom), the whole page is laid over the part of the screen you can
//      really see and shrunk by the same amount, so every button stays where it was and nothing is under the address bar.
//   3. After typing, the page goes back to the top (Safari can leave it pushed up by the keyboard).
//   4. A photo in the booth zooms on its own instead: pinch it, or double tap. Drag to move around it.
// A plain script, not a module: the Date Night page loads it too, from the other address.
(function () {
  'use strict';
  if (window.__vrFit) return; window.__vrFit = 1;
  var d = document, de = d.documentElement, vv = window.visualViewport, hard = { passive: false, capture: true };
  var meta = d.querySelector('meta[name=viewport]'), base = meta ? meta.content : '', tries = 0, zoomed = false;

  /* ---------- 1. no zooming the page ---------- */
  var st = d.createElement('style');
  st.textContent = 'html,body{touch-action:pan-x pan-y}' +
    '.yb-rs{overflow:hidden;touch-action:none}.yb-rs img{transform-origin:50% 50%;will-change:transform;cursor:zoom-in}.yb-rs img.zz{transition:transform .18s ease-out}' +
    /* a box smaller than 16px makes Safari zoom in when it is tapped */
    '@media (pointer:coarse){html body input:not([type=checkbox]):not([type=radio]):not([type=range]),html body textarea,html body select{font-size:max(16px,1em)}}';
  (d.head || de).appendChild(st);
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (n) { d.addEventListener(n, function (e) { e.preventDefault(); }, hard); });
  d.addEventListener('touchmove', function (e) { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, hard);

  /* ---------- 2. zoomed anyway: lay the page over what is visible ---------- */
  function fit() {
    if (!vv || !d.body) return;
    var s = vv.scale || 1, b = d.body.style;
    if (s > 1.01) {
      zoomed = true; de.classList.add('zoomed');
      b.position = 'fixed'; b.margin = '0'; b.left = vv.offsetLeft + 'px'; b.top = vv.offsetTop + 'px';
      b.width = Math.round(vv.width * s) + 'px'; b.height = Math.round(vv.height * s) + 'px'; b.minHeight = '0';
      b.transformOrigin = '0 0'; b.transform = 'scale(' + (1 / s) + ')';
      /* and ask the browser to let go of the zoom (it does where it honors the page's own limit) */
      if (meta && tries < 2) { tries++; meta.content = base + ', minimum-scale=1'; setTimeout(function () { meta.content = base; }, 350); }
    } else if (zoomed) {
      zoomed = false; tries = 0; de.classList.remove('zoomed');
      b.position = b.margin = b.left = b.top = b.width = b.height = b.minHeight = b.transformOrigin = b.transform = '';
      try { window.dispatchEvent(new Event('resize')); } catch (x) { }
    }
  }
  if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
  window.addEventListener('pageshow', fit); window.addEventListener('orientationchange', function () { setTimeout(fit, 350); });
  if (d.body) fit(); else d.addEventListener('DOMContentLoaded', fit);

  /* ---------- 3. back to the top after the keyboard ---------- */
  d.addEventListener('focusout', function () {
    setTimeout(function () {
      var a = d.activeElement, typing = a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
      if (!typing && (window.scrollX || window.scrollY)) window.scrollTo(0, 0);
      fit();
    }, 80);
  });

  /* ---------- 4. a booth photo zooms in its own frame ---------- */
  var Z = null, lastTap = 0, lastX = 0, lastY = 0;
  function photo(t) { var box = t && t.closest ? t.closest('.yb-rs') : null; return box ? box.querySelector('img') : null; }
  function state(im) { if (!Z || Z.im !== im) Z = { im: im, s: 1, x: 0, y: 0 }; return Z; }
  function put(z, smooth) {
    var im = z.im, box = im.parentNode.getBoundingClientRect();
    z.s = Math.max(1, Math.min(6, z.s));
    var mx = Math.max(0, (im.offsetWidth * z.s - box.width) / 2 + 14), my = Math.max(0, (im.offsetHeight * z.s - box.height) / 2 + 14);
    z.x = Math.max(-mx, Math.min(mx, z.x)); z.y = Math.max(-my, Math.min(my, z.y));
    im.classList.toggle('zz', !!smooth);
    im.style.transform = z.s > 1.01 ? 'translate(' + z.x.toFixed(1) + 'px,' + z.y.toFixed(1) + 'px) scale(' + z.s.toFixed(3) + ')' : '';
    im.style.cursor = z.s > 1.01 ? 'grab' : '';
  }
  /* zoom about a point on the screen, so what is under the fingers stays under them */
  function about(z, s, cx, cy) {
    var r = z.im.parentNode.getBoundingClientRect(), ox = cx - (r.left + r.width / 2), oy = cy - (r.top + r.height / 2), k;
    s = Math.max(1, Math.min(6, s)); k = s / z.s;
    z.x = ox - (ox - z.x) * k; z.y = oy - (oy - z.y) * k; z.s = s;
  }
  function flip(z, cx, cy) { if (z.s > 1.01) { z.s = 1; z.x = z.y = 0; } else about(z, 2.6, cx, cy); put(z, true); }
  var dist = function (a, b) { return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); };
  d.addEventListener('touchstart', function (e) {
    var im = photo(e.target); if (!im) return;
    var z = state(im), t = e.touches;
    if (t.length === 2) { z.d0 = dist(t[0], t[1]) || 1; z.s0 = z.s; z.pan = null; }
    else if (t.length === 1) {
      var now = e.timeStamp, x = t[0].clientX, y = t[0].clientY;
      if (now - lastTap < 320 && Math.hypot(x - lastX, y - lastY) < 34) { flip(z, x, y); lastTap = 0; if (e.cancelable) e.preventDefault(); return; }
      lastTap = now; lastX = x; lastY = y; z.pan = { x: x, y: y, x0: z.x, y0: z.y };
    }
  }, hard);
  d.addEventListener('touchmove', function (e) {
    if (!Z || !photo(e.target) || !d.body.contains(Z.im)) return;
    var t = e.touches, z = Z;
    if (t.length === 2 && z.d0) { about(z, z.s0 * dist(t[0], t[1]) / z.d0, (t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2); put(z); if (e.cancelable) e.preventDefault(); }
    else if (t.length === 1 && z.pan && z.s > 1.01) { z.x = z.pan.x0 + t[0].clientX - z.pan.x; z.y = z.pan.y0 + t[0].clientY - z.pan.y; put(z); if (e.cancelable) e.preventDefault(); }
  }, hard);
  d.addEventListener('touchend', function (e) {
    if (!Z) return;
    if (e.touches.length < 2) Z.d0 = 0;
    if (e.touches.length === 1) Z.pan = { x: e.touches[0].clientX, y: e.touches[0].clientY, x0: Z.x, y0: Z.y };
    if (!e.touches.length && Z.s < 1.06 && d.body.contains(Z.im)) { Z.s = 1; Z.x = Z.y = 0; put(Z, true); }
  }, true);
  /* a mouse or a trackpad: double click, or pinch on the pad */
  d.addEventListener('dblclick', function (e) { var im = photo(e.target); if (im) { flip(state(im), e.clientX, e.clientY); e.preventDefault(); } }, true);
  d.addEventListener('wheel', function (e) {
    var im = photo(e.target); if (!im || !e.ctrlKey) return;
    var z = state(im); about(z, z.s * Math.exp(-e.deltaY * 0.012), e.clientX, e.clientY); put(z); e.preventDefault();
  }, hard);
})();
