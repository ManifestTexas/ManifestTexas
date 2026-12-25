// The record: every channel is cut into its grooves, and the one at the top plays in color. You turn it with a finger, a mouse or the arrow keys (/channels).
//   const r = record(el, { onPick, onOpen, onStill })     el holds .rc-ring (its height is how deep the pictures are) and gets a canvas, the numbers and a needle
//   r.set(items, at)     items: [{ id, no, img, live, mine, mark }], one per place on the record, in order. mark: 1 = no photo (their initial is cut instead), 2 = an open place
//   r.go(i)  r.by(-1)    turn to a place       r.at()   the place at the top       r.crop()   how the top picture is cut, for the page that opens
// How it's drawn: one WebGL shader. A photo is read twice, once for its color and once for its light and dark, which sets how wide each groove is, the way a
// banknote is engraved. So a small or badly lit photo still comes out sharp. It draws only while something moves. No WebGL: the same record, drawn plainly.
const still = matchMedia('(prefers-reduced-motion: reduce)');
const VS = `attribute vec2 a;uniform vec2 S,O;uniform vec3 G;uniform float A,B;varying vec2 P;
void main(){ if(B>.5){ P=vec2(a.x*S.x,a.y*S.y)-O; } else { float t=A+(a.x-.5)*G.z*1.03, r=mix(G.x-1.,G.y/cos(G.z*.515)+1.,a.y); P=vec2(sin(t),-cos(t))*r; } vec2 q=(P+O)/S*2.-1.; gl_Position=vec4(q.x,-q.y,0.,1.); }`;
const FS = `precision highp float;varying vec2 P;uniform vec3 G;uniform float A,B,sp,aa,near,cut,kind,lamp,pos,red;uniform vec4 K;uniform vec2 Z,S,O;uniform sampler2D C,T;
const vec3 lo=vec3(.42,.30,.145),mi=vec3(.87,.70,.415),hi=vec3(1.,.905,.69);
float fan(float a){ return .30+.70*pow(abs(cos((a-lamp)*2.5)),5.); }
vec3 sharp(vec2 u){ vec2 t=1./Z, x=u*Z-.5, f=fract(x); x=floor(x); vec2 w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f), s0=w0+w1, s1=w2+w3;
  vec2 c0=(x-.5+w1/s0+0.)*t, c1=(x+1.5+w3/s1)*t; return (texture2D(C,vec2(c0.x,c0.y)).rgb*s0.x+texture2D(C,vec2(c1.x,c0.y)).rgb*s1.x)*s0.y+(texture2D(C,vec2(c0.x,c1.y)).rgb*s0.x+texture2D(C,vec2(c1.x,c1.y)).rgb*s1.x)*s1.y; }
void main(){
  float r=length(P), a=atan(P.x,-P.y), foot=smoothstep(0.,64.,S.y-P.y-O.y), W=G.y-G.x, v=(r-G.x)/W, L=fan(a); vec3 o=vec3(0.);
  if(B>.5){
    if(v>1.||v>-.001) discard;
    float d=G.x-r, st=a/G.z+pos, t10=abs(fract(st*20.+.5)-.5)/20.*G.z*r, h=step(abs(fract(st*4.+.5)-.5)*5.,.5), one=step(abs(fract(st+.5)-.5),.02);
    float tick=(1.-smoothstep(.45,.45+aa,t10))*smoothstep(4.-aa,4.,d)*(1.-smoothstep(mix(9.,14.,h),mix(9.,14.,h)+aa,d))*(1.-one);
    o=mi*tick*(.35+.65*L);
    float g=abs(fract(d/13.-.5)-.5)*13.; o+=lo*(1.-smoothstep(.35,.35+aa,g))*.42*(.35+L)*smoothstep(52.,60.,d)*exp(-(d-52.)/90.)*smoothstep(.15,.34,abs(a));
    gl_FragColor=vec4(o*foot,1.); return;
  }
  if(v<0.||v>1.) discard;
  float c=cos(A), s=sin(A); vec2 q=vec2(P.x*c+P.y*s,P.y*c-P.x*s), u=q*K.xy+K.zw; float side=.5*G.z-abs(a-A), ed=smoothstep(.9,.9+aa,side*r);
  float t=kind>1.5?0.:texture2D(T,u).r*cut, f=abs(fract((r+t*sp*(kind>.5?.42:1.15))/sp)-.5)*2., e=aa*2./sp, w=mix(.085,kind>.5?.8:.93,t), ln=1.-smoothstep(w-e,w+e,f);
  vec3 g=mix(lo,mi,smoothstep(0.,.45,t)); g=mix(g,hi,smoothstep(.5,1.,t)*.7); g*=(.5+.85*L)*mix(.62,1.,t)*ln; g+=lo*.075*L;
  float back=mix(.62,1.,near); g*=back;
  if(kind<.5&&near>.001){
    // it opens from the outside in: the grooves widen until they close, and stay open near the dial
    float op=smoothstep(.02,.34,v+(near-1.)*.9)*near*cut; vec3 ph=sharp(u); float w2=mix(w,1.2,smoothstep(.05,.85,op)), l2=1.-smoothstep(w2-e,w2+e,f);
    g=mix(g,ph*mix(l2,1.,smoothstep(.45,1.,op)),smoothstep(.0,.6,op));
  } else if(kind>.5) g*=mix(1.,1.45,near);
  if(red>.5) g=mix(g,vec3(.875,.16,.286),(1.-smoothstep(2.6,2.6+aa,min(side*r,min(W*v,W*(1.-v)))))*back);
  gl_FragColor=vec4(g*ed*smoothstep(0.,aa,W*v)*smoothstep(0.,aa,W*(1.-v))*foot,1.);
}`;

/* ---------- a photo, made ready to engrave ---------- */
const SM = 300, luma = (d, i) => d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c };
function blur(src, w, h, r) {   // a quick box blur, twice
  let a = src, b = new Float32Array(w * h);
  for (let n = 0; n < 2; n++) {
    for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let x = -r; x <= r; x++) s += a[o + clamp(x, 0, w - 1)]; for (let x = 0; x < w; x++) { b[o + x] = s / (2 * r + 1); s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)] } }
    const c = new Float32Array(w * h); for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += b[clamp(y, 0, h - 1) * w + x]; for (let y = 0; y < h; y++) { c[y * w + x] = s / (2 * r + 1); s += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x] } } a = c;
  } return a;
}
// light and dark, stretched so every photo uses the whole range, with the small shapes picked out; and where the interesting part is, so the cut keeps it
function read(img) {
  const k = Math.min(1, SM / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.max(8, Math.round(img.naturalWidth * k)), h = Math.max(8, Math.round(img.naturalHeight * k)), x = canvas(w, h).getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, n = w * h, l = new Float32Array(n), H = new Uint32Array(256);
  for (let i = 0; i < n; i++) { l[i] = luma(d, i * 4); H[l[i] | 0]++ }
  let c = 0, lo = 0, hi = 255; for (let i = 0; i < 256; i++) { c += H[i]; if (c < n * .02) lo = i; if (c < n * .985) hi = i } hi = Math.max(hi, lo + 24);
  for (let i = 0; i < n; i++) l[i] = clamp((l[i] - lo) / (hi - lo), 0, 1);
  const soft = blur(l, w, h, Math.max(3, Math.round(Math.max(w, h) / 22))); let m = 0; for (let i = 0; i < n; i++) m += l[i]; m = clamp(m / n, .06, .9);
  const g = clamp(Math.log(.4) / Math.log(m), .45, 1.5), out = new Uint8Array(n), cols = new Float32Array(48), rows = new Float32Array(48);
  for (let i = 0; i < n; i++) { const v = Math.pow(clamp(l[i] + (l[i] - soft[i]) * .75, 0, 1), g); out[i] = clamp(v * v * (3 - 2 * v) * .55 + v * .45, 0, 1) * 255 }
  for (let y = 1; y < h - 1; y++) for (let q = 1; q < w - 1; q++) {
    const i = y * w + q, j = i * 4, R = d[j], G = d[j + 1], B = d[j + 2], edge = Math.min(.5, Math.abs(l[i + 1] - l[i - 1]) + Math.abs(l[i + w] - l[i - w])), skin = R > 95 && G > 45 && B > 25 && R > G && G > B && R - B > 25 && R - G > 12 && R - G < 90 ? .3 : 0, s = edge + (edge > .02 ? skin : 0);
    cols[q / w * 48 | 0] += s; rows[y / h * 48 | 0] += s;
  }
  return { w, h, tone: out, cols, rows };
}
// what's cut into a place with no photo: an initial, over a pattern of its own (the same name always gives the same one)
function mark(text, id, plain) {
  const n = 256, c = canvas(n, n), x = c.getContext('2d', { willReadFrequently: true }); let s = 2166136261; for (const q of id) s = Math.imul(s ^ q.charCodeAt(0), 16777619); const R = () => { s = Math.imul(s ^ s >>> 15, 2246822519); s = Math.imul(s ^ s >>> 13, 3266489917); return ((s ^= s >>> 16) >>> 0) / 4294967296 };
  x.fillStyle = '#000'; x.fillRect(0, 0, n, n); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; const z = text.length > 2 ? 84 : text.length > 1 ? 118 : 160; x.font = `400 ${z}px 'Manifest Display', 'Avenir Next', Arial, sans-serif`; x.fillText(text, 128, 122 + z * .36);
  // two turned rosettes woven through each other, the way a watch dial or a banknote is
  const d = x.getImageData(0, 0, n, n).data, t = new Uint8Array(n * n), k1 = 7 + (R() * 6 | 0), k2 = k1 + 2 + (R() * 5 | 0), f1 = .075 + R() * .07, f2 = .07 + R() * .07, p1 = R() * 6.28, p2 = R() * 6.28, w1 = 1 + (R() * 3 | 0), am = 9 + R() * 10;
  for (let y = 0; y < n; y++) for (let q = 0; q < n; q++) {
    const i = y * n + q, a = d[i * 4] / 255, dx = q - 128, dy = y - 122, r = Math.hypot(dx, dy), z = Math.atan2(dy, dx); let v = 0;
    if (!plain) { const A = Math.sin(k1 * z + (r + am * Math.sin(w1 * z)) * f1 + p1), B = Math.sin(-k2 * z + (r + am * Math.cos(w1 * z)) * f2 + p2); v = Math.max(Math.pow(.5 + .5 * A, 8), Math.pow(.5 + .5 * B, 8) * .85) * clamp((r - 26) / 46, 0, 1) }
    t[i] = clamp((plain ? .05 : .035 + .5 * v) * (1 - a) + a * .97, 0, 1) * 255;
  }
  return { w: n, h: n, tone: t };
}

export function record(el, { onPick = () => { }, onOpen = () => { }, onStill = () => { }, quiet = false } = {}) {   // quiet: no turn on arrival, and the record only shows once the top picture is ready
  const ring = el.querySelector('.rc-ring'), cv = document.createElement('canvas'), nums = document.createElement('div'), pin = document.createElement('i');
  cv.className = 'rc-c'; nums.className = 'rc-n'; pin.className = 'rc-pin'; for (const x of [cv, nums, pin]) { x.setAttribute('aria-hidden', 'true') } el.prepend(cv); ring.after(nums, pin);
  let gl = null, pr = null, U = {}, x2 = null, D = 1, g = null, items = [], pos = 0, vel = 0, goal = 0, mode = '', rate = 0, top = -1, last = 0, on = false, lamp = .1, lampTo = .1, slow = [], cap = 3, box = '';
  const pics = new Map(), pool = []; let loop = false, up = false;

  /* ---------- the drawing ---------- */
  function boot() {
    const opt = { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'low-power' };
    try { gl = cv.getContext('webgl', opt) || cv.getContext('experimental-webgl', opt); const p = gl && gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT); if (!p || p.precision < 20) gl = null } catch { gl = null }
    if (gl) {
      const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o }; pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { if (!gl.isContextLost()) console.warn('record', gl.getProgramInfoLog(pr)); gl = null; blank(); x2 = cv2.getContext('2d'); return }
      gl.useProgram(pr); U = {}; for (const n of ['S', 'O', 'G', 'A', 'B', 'sp', 'aa', 'near', 'cut', 'kind', 'lamp', 'pos', 'red', 'K', 'Z', 'C', 'T']) U[n] = gl.getUniformLocation(pr, n);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.uniform1i(U.C, 0); gl.uniform1i(U.T, 1); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.clearColor(0, 0, 0, 1);
    } else x2 = cv2.getContext('2d');
  }
  // a phone may take the 3D memory back while the page is away: draw everything again when it's returned, or on a new canvas if it never is
  let cv2 = cv; const again = () => { for (const p of pics.values()) p.c = p.t = null; boot(); size(true) };
  const blank = () => { const c = cv2.cloneNode(); cv2.replaceWith(c); cv2 = c; watch(c) }, watch = c => { c.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; on = false; setTimeout(() => { if (!gl && cv2 === c && !document.hidden) { blank(); again() } }, 1500) }); c.addEventListener('webglcontextrestored', () => { if (cv2 === c) again() }) }; watch(cv);
  const tex = (unit, fmt, w, h, src) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); src instanceof Uint8Array ? gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, h, 0, fmt, gl.UNSIGNED_BYTE, src) : gl.texImage2D(gl.TEXTURE_2D, 0, fmt, fmt, gl.UNSIGNED_BYTE, src); for (const [a, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, v); return t };
  // the pictures around the top come first; one that isn't here yet is a place with nothing cut in it
  function need(it) {
    const key = it.mark ? 'm:' + it.id + it.no : it.img; let p = pics.get(key); if (p) return p; p = { key, in: 0, ok: false, mark: it.mark ? 1 : 0 }; pics.set(key, p);
    if (it.mark) { const go = () => { p.r = mark(it.mark === 2 ? String(it.no) : it.initial, it.id, it.mark === 2); p.ok = true; p.at = performance.now(); wake() }; document.fonts && document.fonts.load ? Promise.race([document.fonts.load("400 40px 'Manifest Display'"), new Promise(r => setTimeout(r, 1500))]).then(go, go) : go() }
    else { const i = new Image(); i.decoding = 'async'; i.onload = async () => { try { if (i.decode) await i.decode().catch(() => { }); let s = i; if (Math.max(i.naturalWidth, i.naturalHeight) > 1400) { const k = 1400 / Math.max(i.naturalWidth, i.naturalHeight); s = canvas(Math.round(i.naturalWidth * k), Math.round(i.naturalHeight * k)); s.getContext('2d').drawImage(i, 0, 0, s.width, s.height) } p.im = i; p.src = s; p.w = s.naturalWidth || s.width; p.h = s.naturalHeight || s.height; p.r = read(i); p.ok = true; p.at = performance.now(); wake() } catch { fail() } }; const fail = () => { p.bad = true; it.mark = 1; wake() }; i.onerror = fail; i.src = it.img }
    return p;
  }
  // which part of a photo shows: all of the short side, and along the long side the window with the most to see, leaning to the top of a tall photo
  function crop(p) {
    const w = p.mark ? 1 : p.w, h = p.mark ? 1 : p.h, bw = g.bw, bh = g.bh, s = Math.max(bw / w, bh / h), dw = w * s, dh = h * s; let ox = .5, oy = .5;
    if (!p.mark && p.r.cols) { const pick = (a, part, lean, pull) => { let best = -1, at = lean; for (let k = 0; k <= 20; k++) { const o = k / 20, from = o * (1 - part) * 48, to = from + part * 48; let t = 0; for (let q = Math.floor(from); q < Math.min(48, to); q++) { const c = (q + .5 - from) / (to - from), z = 1 - Math.abs(c - .5) * 1.1; t += a[q] * z } t *= 1 - pull * Math.abs(o - lean); if (t > best) { best = t; at = o } } return at }; if (dw > bw * 1.02) ox = pick(p.r.cols, bw / dw, .5, .3); if (dh > bh * 1.02) oy = pick(p.r.rows, bh / dh, .1, .55) }
    // q (0,0 is the middle of the record, up is minus) to 0..1 on the photo
    const left = -bw / 2 - (dw - bw) * ox, up = -g.R1 - (dh - bh) * oy; return p.mark ? { k: [1 / dw, 1 / dh, .5, .476 + (g.R1 - g.T * .46) / dh] } : { k: [1 / dw, 1 / dh, -left / dw, -up / dh], ox, oy, dw, dh };
  }
  function size(force) {
    const css = getComputedStyle(el), num = (k, d) => parseFloat(css.getPropertyValue(k)) || d, wide = num('--w', .68), W = el.clientWidth, T = ring.offsetHeight, y0 = ring.offsetTop, R0 = Math.max(W * num('--k', 1.25), T * 1.3), R1 = R0 + T, half = Math.asin(W / 2 / R0), H = Math.min(el.clientHeight, y0 + T + Math.max(170, R0 - Math.sqrt(R0 * R0 - W * W / 4) + 76)); if (!W || !T) return; const n = items.length, key = [W, T, y0, H, n, devicePixelRatio, cap].join(); if (key === box && !force) return; box = key;
    D = Math.min(devicePixelRatio || 1, cap); cv2.width = Math.round(W * D); cv2.height = Math.round(H * D); cv2.style.height = cv2.height / D + 'px';
    // how wide one place is; a little wider when that lets a short list go all the way round without showing anyone twice
    const mid = R0 + T / 2, all = half * 2.004 / n; let th = Math.min(T * (wide > .7 ? 1 : .82), W * wide) / mid; if (n > 2 && th < all && all * mid <= T * 1.06) th = all;
    g = { W, H, T, R0, R1, th, cx: W / 2, cy: y0 + R1, sp: Math.max(T / 122, 4.4 / D, 2.35), bw: 2 * R1 * Math.sin(th / 2), bh: R1 - R0 * Math.cos(th / 2), see: half / th + .5, dy: W > 900 ? 31 : 26 };
    for (const p of pics.values()) p.k = null; loop = n >= 2 * Math.floor(g.see) + 1;
    // the shape of one place, for the link that lies over the top one
    const P = [], pt = (r, a) => P.push(`${(g.bw / 2 + Math.sin(a) * r).toFixed(1)}px ${(R1 - Math.cos(a) * r).toFixed(1)}px`); for (let k = 0; k <= 10; k++) pt(R1, (k / 10 - .5) * th); for (let k = 10; k >= 0; k--) pt(R0, (k / 10 - .5) * th); g.shape = `polygon(${P.join()})`;
    el.style.setProperty('--rc-w', g.bw + 'px'); el.style.setProperty('--rc-h', g.bh + 'px'); el.style.setProperty('--rc-shape', g.shape); el.style.setProperty('--rc-cy', g.cy + 'px'); el.style.setProperty('--rc-r', R0 + 'px');
    if (gl) { gl.viewport(0, 0, cv2.width, cv2.height); gl.uniform2f(U.S, cv2.width / D, cv2.height / D); gl.uniform2f(U.O, g.cx, g.cy); gl.uniform3f(U.G, R0, R1, th); gl.uniform1f(U.sp, g.sp); gl.uniform1f(U.aa, 1 / D) }
    draw(performance.now());
  }
  const wrap = i => { const n = items.length; return loop ? ((i % n) + n) % n : i }, item = i => items[wrap(i)];
  function draw(t) {
    if (!g) return false; let busy = false; const from = Math.floor(pos - g.see + .5), to = Math.ceil(pos + g.see - .5), quick = Math.abs(vel) > 9, L = [];
    for (let i = from; i <= to; i++) { const it = item(i), near = clamp(1 - Math.abs(i - pos) / .62, 0, 1), o = { i, it, a: (i - pos) * g.th, near: near * near * (3 - 2 * near), kind: 2 }; if (it) { const k = it.mark ? 'm:' + it.id + it.no : it.img, p = quick && !pics.has(k) ? null : need(it); if (p && p.ok) { p.in = still.matches || p.now ? 1 : clamp((t - p.at) / 620, 0, 1); if (p.in < 1) busy = true; p.k = p.k || crop(p); p.used = t; o.p = p; o.kind = p.mark ? 1 : 0 } } L.push(o) }
    const o = L.find(o => o.i === Math.round(pos)); if (!up && items.length && (!quiet || o && o.p)) { up = true; if (quiet && o.p) o.p.now = o.p.in = 1; el.classList.add('up') }
    gl ? glDraw(L) : x2 && flat(L); numbers(L); if (pics.size > 40) tidy(); return busy;
  }
  function glDraw(L) {
    gl.uniform1f(U.lamp, lamp); gl.uniform1f(U.pos, pos); gl.uniform1f(U.B, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.uniform1f(U.B, 0);
    for (const o of L) {
      const p = o.p; gl.uniform1f(U.A, o.a); gl.uniform1f(U.near, o.near); gl.uniform1f(U.kind, o.kind); gl.uniform1f(U.red, o.it && o.it.live ? 1 : 0);
      if (p) { if (!p.t) { p.t = tex(1, gl.LUMINANCE, p.r.w, p.r.h, p.r.tone); p.c = p.mark ? p.t : tex(0, gl.RGB, 0, 0, p.src) } gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p.c); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, p.t); gl.uniform4f(U.K, ...p.k.k); gl.uniform2f(U.Z, p.w || 256, p.h || 256); gl.uniform1f(U.cut, p.in * (2 - p.in)) }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }
  function flat(L) {   // no WebGL on this phone: the photos in their places, the ones at the sides in the dark
    const x = x2, { cx, cy, R0, R1, th } = g; x.setTransform(D, 0, 0, D, 0, 0); x.fillStyle = '#000'; x.fillRect(0, 0, g.W, g.H); x.lineWidth = .6; x.strokeStyle = 'rgba(160,122,60,.28)'; for (let r = R0; r < R1; r += 5) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke() }
    for (const o of L) if (o.p) {
      x.save(); x.translate(cx, cy); x.rotate(o.a); x.beginPath(); x.arc(0, 0, R1, -Math.PI / 2 - th / 2 + .002, -Math.PI / 2 + th / 2 - .002); x.arc(0, 0, R0, -Math.PI / 2 + th / 2 - .002, -Math.PI / 2 - th / 2 + .002, true); x.closePath(); x.clip();
      if (o.kind) { x.fillStyle = '#14100a'; x.fillRect(-g.bw, -R1, g.bw * 2, g.T * 1.1); x.fillStyle = '#d9b978'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `400 ${g.T * .5}px 'Manifest Display', Arial, sans-serif`; x.fillText(o.it.mark === 2 ? o.it.no : o.it.initial, 0, -R1 + g.T * .48) } else { const c = o.p.k; x.drawImage(o.p.src, -c.k[2] * c.dw, -c.k[3] * c.dh, c.dw, c.dh) }
      x.fillStyle = `rgba(0,0,0,${.68 * (1 - o.near)})`; x.fillRect(-g.bw, -R1 - 2, g.bw * 2, g.T * 1.2); x.restore();
    }
    x.strokeStyle = 'rgba(217,185,120,.6)'; x.lineWidth = 1; for (let k = Math.floor((pos - g.see) * 20); k < (pos + g.see) * 20; k++) { if (k % 20 === 0) continue; const a = (k / 20 - pos) * th, r = k % 5 ? 9 : 14; x.beginPath(); x.moveTo(cx + Math.sin(a) * (R0 - 4), cy - Math.cos(a) * (R0 - 4)); x.lineTo(cx + Math.sin(a) * (R0 - r), cy - Math.cos(a) * (R0 - r)); x.stroke() }
  }
  // the numbers on the dial are real text, so they're sharp at any size
  function numbers(L) {
    L.forEach((o, k) => { let n = pool[k]; if (!n) { n = pool[k] = document.createElement('b'); nums.append(n) } const t = o.it ? String(o.it.no) : ''; if (n.textContent !== t) n.textContent = t; const c = o.it ? (o.it.live ? 'live' : o.it.mine ? 'mine' : '') : ''; if (n.className !== c) n.className = c; n.style.transform = `translate(-50%,-50%) translate(${g.cx + Math.sin(o.a) * (g.R0 - g.dy)}px,${g.cy - Math.cos(o.a) * (g.R0 - g.dy)}px) rotate(${o.a}rad) scale(${1 + .55 * o.near})`; n.style.opacity = .5 + .5 * o.near });
    for (let k = L.length; k < pool.length; k++) if (pool[k].textContent) pool[k].textContent = '';
  }
  function tidy() { const old = [...pics.values()].filter(p => p.ok).sort((a, b) => (a.used || 0) - (b.used || 0)).slice(0, pics.size - 30); for (const p of old) { if (gl) { if (p.t) gl.deleteTexture(p.t); if (p.c && p.c !== p.t) gl.deleteTexture(p.c) } pics.delete(p.key) } }

  /* ---------- the turning ---------- */
  const end = () => items.length - 1, held = v => loop ? v : v < 0 ? v * .3 : v > end() ? end() + (v - end()) * .3 : v;
  function wake() { if (!on) { on = true; last = 0; requestAnimationFrame(tick) } }
  function tick(t) {
    const ms = last ? Math.min(48, t - last) : 16; last = t; let go = false;
    if (mode) {
      const dt = ms / 1000, left = goal - pos;
      if (mode === 'glide') { const was = pos; pos = goal - left * Math.exp(-rate * dt); vel = (pos - was) / dt; if (Math.abs(goal - pos) < .3) mode = 'spring' }
      if (mode === 'spring') for (let k = 0; k < 4; k++) { const h = dt / 4; vel += (92 * (goal - pos) - 19.2 * vel) * h; pos += vel * h }
      if (Math.abs(goal - pos) < .0008 && Math.abs(vel) < .01) { pos = goal; vel = 0; mode = ''; rest() } else go = true;
      // a phone that can't keep up draws it a little less finely
      if (gl && cap > 1.5) { slow.push(ms); if (slow.length > 24) { const m = slow.sort((a, b) => a - b)[12]; slow = []; if (m > 25 && D > 1.5) { cap = Math.max(1.5, D - .75); size() } } }
    }
    const to = lampTo + clamp(vel * .014, -.12, .12); if (Math.abs(to - lamp) > .0015) { lamp += (to - lamp) * Math.min(1, ms / 130); go = true }
    turned(); const more = draw(t); if (go || more || grab && moved) requestAnimationFrame(tick); else on = false;
  }
  function turned() { const i = clamp(wrap(Math.round(pos)), 0, Math.max(0, end())); if (i !== top && items.length) { const dir = Math.sign(vel) || Math.sign(goal - pos); top = i; onPick(items[i], i, dir) } }
  function rest() { if (loop && Math.abs(pos) > 1e4) { pos = goal = wrap(pos) } el.classList.remove('turning'); if (items.length) onStill(items[top], top) }
  function to(i, v = 0) { goal = i; vel = v; if (still.matches) { pos = i; vel = 0; mode = ''; wake(); turned(); rest(); return } mode = 'spring'; el.classList.add('turning'); wake() }
  // the short way round
  function go(i) { if (!loop) return to(clamp(i, 0, end())); const n = items.length, now = Math.round(pos); let d = (((i - now) % n) + n) % n; if (d > n / 2) d -= n; to(now + d) }
  function by(k) { const now = Math.round(mode ? goal : pos); to(loop ? now + k : clamp(now + k, 0, end())) }

  let grab = false, moved = false, caught = false, id = 0, x0 = 0, p0 = 0, hist = [];
  const px = () => g ? g.th * (g.R0 + g.T / 2) : 260;
  el.addEventListener('pointerdown', e => { if (e.button || !g || !items.length || grab || e.target.closest('button,.btn')) return; grab = true; moved = false; caught = !!mode && Math.abs(vel) > .6; id = e.pointerId; x0 = e.clientX; p0 = pos; hist = [[e.timeStamp, x0]]; if (caught) { mode = ''; vel = 0 } });
  el.addEventListener('pointermove', e => {
    if (!grab || e.pointerId !== id) { if (e.pointerType === 'mouse' && g) { lampTo = .1 + (e.clientX / innerWidth - .5) * .34; wake() } return }
    const dx = e.clientX - x0; if (!moved) { if (Math.abs(dx) < 7) return; moved = true; mode = ''; x0 = e.clientX - Math.sign(dx) * 2; p0 = pos; el.classList.add('turning'); try { el.setPointerCapture(id) } catch { } }
    pos = held(p0 - (e.clientX - x0) / px()); hist.push([e.timeStamp, e.clientX]); while (hist.length > 2 && e.timeStamp - hist[0][0] > 90) hist.shift(); wake();
  });
  const drop = e => {
    if (!grab || e.pointerId !== id) return; grab = false; if (!moved) { if (caught) to(loop ? Math.round(pos) : clamp(Math.round(pos), 0, end())); return }
    const a = hist[0], b = hist[hist.length - 1], dt = b[0] - a[0], v = dt > 8 && e.timeStamp - b[0] < 70 ? clamp(-(b[1] - a[1]) / dt * 1000 / px(), -34, 34) : 0; let far = Math.round(pos + v / 3.1); if (Math.abs(v) > 1.1 && far === Math.round(p0)) far += Math.sign(v); if (!loop) far = clamp(far, 0, end());
    const d = far - pos; if (still.matches || Math.abs(d) < 1.2 || Math.sign(d) !== Math.sign(v)) to(far, still.matches ? 0 : v * .6); else { goal = far; vel = v; rate = clamp(v / d, 2.2, 7); mode = 'glide'; wake() } setTimeout(() => { moved = false }, 60);
  };
  el.addEventListener('pointerup', drop); el.addEventListener('pointercancel', drop); el.addEventListener('dragstart', e => e.preventDefault());
  // a tap: on the top picture it opens, on one beside it the record turns there
  el.addEventListener('click', e => {
    if (e.target.closest('button,.rc-w')) return; if (moved || caught) { e.preventDefault(); e.stopPropagation(); moved = caught = false; return }
    const b = el.getBoundingClientRect(), x = e.clientX - b.left - g.cx, y = e.clientY - b.top - g.cy, r = Math.hypot(x, y); if (r > g.R1 + 8 || r < g.R0 - 46) return;
    const i = Math.round(pos + Math.atan2(x, -y) / g.th); if (i === Math.round(pos)) { if (!onOpen(items[top], e)) return; e.preventDefault() } else { e.preventDefault(); if (item(i)) to(i) }
  }, true);
  let wheel = 0; el.addEventListener('wheel', e => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || !g) return; e.preventDefault(); mode = ''; pos = held(pos + e.deltaX / px() * .9); goal = pos; el.classList.add('turning'); wake(); turned(); clearTimeout(wheel); wheel = setTimeout(() => to(loop ? Math.round(pos) : clamp(Math.round(pos), 0, end())), 110) }, { passive: false });

  boot(); new ResizeObserver(() => size()).observe(el); addEventListener('orientationchange', () => setTimeout(size, 250)); addEventListener('pageshow', e => { if (e.persisted) size(true) });
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (!gl && !x2) { blank(); again() } else wake() });
  return {
    // new list, same place: what's at the top stays there. at: where to start the first time
    set(L, at = 0) { const was = items.length ? items[top] : null, k = was ? L.findIndex(x => x.id === was.id) : -1, first = !items.length, mid = grab || mode; items = L; size(true); if (first) { pos = goal = at; top = -1; if (!still.matches && !quiet && L.length > 1) { pos = at - (loop ? 1.25 : at ? Math.min(1.25, at) : -Math.min(1.25, end())); to(at) } else turned() } else if (!mid) { pos = goal = k < 0 ? clamp(top, 0, end()) : k; top = k < 0 ? -1 : k } wake() },
    go, by, at: () => top, items: () => items, flat: () => !gl,
    // the cut of the top photo: where it sits inside its place, so the page that opens can start from the same picture
    crop() { const it = items[top], p = it && !it.mark && pics.get(it.img); if (!p || !p.ok || !p.k) return null; const c = p.k; return { src: it.img, w: g.bw, h: g.bh, dw: c.dw, dh: c.dh, x: -(c.dw - g.bw) * c.ox, y: -(c.dh - g.bh) * c.oy } },
  };
}
