"""The how-it-works films: 1080 x 1920, 30 fps. The real site on a phone drawn by one gold line, one headline at a time, our own music.
A film is a small script (see judges.py): say() the words, show() / seq() / scroll() / tap() what the phone does, cam() to go closer, full() for the room.
   python3 judges.py            the film        python3 judges.py stills 1 4.5 9      only those moments, as one picture to look at"""
import sys, os, math, wave, subprocess, cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont
D = '/home/claude/evo/films'; W, H, FPS = 1080, 1920, 30; SW, SH, B = 1170, 2370, 34; PW, PH = SW + 2 * B, SH + 2 * B; S0 = .492; CX, CY = 540, 1160
CH, ST, GO, G2 = (246, 241, 231), (186, 178, 165), (217, 185, 120), (241, 225, 180); bgr = lambda c: tuple(int(v) for v in c[::-1])
ease = lambda u: (lambda v: 4 * v ** 3 if v < .5 else 1 - (-2 * v + 2) ** 3 / 2)(min(1, max(0, u))); out = lambda u: 1 - (1 - min(1, max(0, u))) ** 3; c01 = lambda u: min(1., max(0., u))
def font(sz, disp=True, wt=500):
    f = ImageFont.truetype(f'{D}/f/manifest-{"display" if disp else "sans"}.ttf', sz)
    if not disp: f.set_variation_by_axes([wt])
    return f
def words(txt, sz=84, disp=True, col=CH, sp=-.018, lh=1.1, wt=500):   # a block of centered lines -> [(rgb, alpha) for each line], each W wide
    f, o = font(sz, disp, wt), []
    for l in txt.split('\n'):
        w = f.getlength(l) + sp * sz * max(0, len(l) - 1)
        if w > W - 100: return words(txt, sz - 3, disp, col, sp, lh, wt)
        a = Image.new('L', (W, int(sz * 1.5)), 0); d = ImageDraw.Draw(a); x = (W - w) / 2
        for i, c in enumerate(l): d.text((x, sz * .12), c, 255, font=f); x += f.getlength(l[i:i + 2]) - f.getlength(l[i + 1:i + 2]) + sp * sz   # keeps the kerning
        o.append(np.asarray(a))
    return o, sz * lh
def load(p):
    im = cv2.imread(p if '/' in p else f'{D}/shot/{p}') if isinstance(p, str) else p
    assert im is not None, p
    return im if im.shape[1] == SW else cv2.resize(im, (SW, round(im.shape[0] * SW / im.shape[1])), interpolation=cv2.INTER_CUBIC if im.shape[1] < SW else cv2.INTER_AREA)
def clips(n):   # the frames of a clip filmed with vr.py
    import glob
    return n if isinstance(n, list) else sorted(glob.glob(f'{D}/shot/vr_{n}/f*.jpg'))
def cover(im, w, h):
    k = max(w / im.shape[1], h / im.shape[0]); q = cv2.resize(im, (math.ceil(im.shape[1] * k), math.ceil(im.shape[0] * k)), interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_LINEAR); y, x = (q.shape[0] - h) // 2, (q.shape[1] - w) // 2; return q[y:y + h, x:x + w]
def rr(w, h, r, x=0, y=0, ss=4):   # a rounded rectangle's mask
    m = Image.new('L', (w, h), 0); k = Image.new('L', (r * 2 * ss, r * 2 * ss), 0); ImageDraw.Draw(k).ellipse([0, 0, r * 2 * ss - 1, r * 2 * ss - 1], 255); k = k.resize((r * 2, r * 2), Image.LANCZOS); d = ImageDraw.Draw(m); d.rectangle([r, 0, w - r, h], 255); d.rectangle([0, r, w, h - r], 255)
    for a, b in ((0, 0), (w - 2 * r, 0), (0, h - 2 * r), (w - 2 * r, h - 2 * r)): m.paste(k, (a, b))
    m2 = np.asarray(m).copy(); m2[r:h - r, :] = 255; m2[:, r:w - r] = 255
    for (ya, yb, xa, xb, u, v) in ((0, r, 0, r, 0, 0), (0, r, w - r, w, 0, r), (h - r, h, 0, r, r, 0), (h - r, h, w - r, w, r, r)): m2[ya:yb, xa:xb] = np.asarray(k)[u:u + r, v:v + r]
    return m2
def outline(n=900):   # the phone's edge as one line, from the top middle, clockwise, in frame pixels
    w, h = PW * S0, PH * S0; r, x0, y0 = 150 * S0, CX - w / 2, CY - h / 2; p = []
    def arc(cx, cy, a0): p.extend((cx + r * math.cos(a0 + i * math.pi / 60), cy + r * math.sin(a0 + i * math.pi / 60)) for i in range(31))
    p.append((CX, y0)); arc(x0 + w - r, y0 + r, -math.pi / 2); arc(x0 + w - r, y0 + h - r, 0); arc(x0 + r, y0 + h - r, math.pi / 2); arc(x0 + r, y0 + r, math.pi); p.append((CX, y0))
    p = np.array(p); s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; u = np.linspace(0, s[-1], n); return np.c_[np.interp(u, s, p[:, 0]), np.interp(u, s, p[:, 1])]
class Film:
    def __init__(f, name, dur, bed='velvet', at=0., gain=.85, end=('manifesttexaslive.com', ''), intro=1.0):
        f.name, f.dur, f.bed, f.at, f.gain, f.end, f.intro = name, dur, bed, at, gain, end, intro; f.says, f.acts, f.cams, f.taps, f.fulls = [], [], [(0, 1., SW / 6, SH / 6, .01)], [], []; f.key = None; f.cu = {}
        yy, xx = np.mgrid[0:H // 4 + 120, 0:W // 4 + 120].astype(np.float32); g = np.exp(-(((xx - 200) / 190) ** 2 + ((yy - 300) / 150) ** 2)) * .10 + np.exp(-(((xx - 40) / 120) ** 2 + ((yy - 90) / 170) ** 2)) * .045
        n = np.random.default_rng(3).normal(0, .9, (H, W)).astype(np.float32); f.glow, f.noise = g, n
        m = rr(PW, PH, 150); inn = np.zeros_like(m); inn[B:B + SH, B:B + SW] = rr(SW, SH, 118); f.scrm = (inn[B:B + SH, B:B + SW, None] / 255.).astype(np.float32); f.body = m
        er = cv2.erode(cv2.copyMakeBorder(m, 8, 8, 8, 8, cv2.BORDER_CONSTANT, value=0), np.ones((9, 9), np.uint8))[8:-8, 8:-8]; rim = np.zeros((PH, PW, 3), np.uint8); gr = np.linspace(0, 1, PH)[:, None]; k = (.55 + .45 * np.cos(gr * 9) ** 2)
        for c in range(3): rim[..., c] = (bgr(GO)[c] * k)
        f.bez = np.where((m > er)[..., None], rim, np.uint8([8, 7, 7])).astype(np.uint8); f.bezin, f.scr1 = f.bez[B:B + SH, B:B + SW].copy(), f.scrm[..., 0].copy(); f.line = outline(); lg = cv2.imread(f'{D}/f/logo.png', cv2.IMREAD_UNCHANGED); f.logo = lg
    # --- the script
    def say(f, t0, t1, txt, sz=84): f.says.append((t0, t1, *words(txt, sz))); return f
    def show(f, t, im, how='cut', d=.45): f.acts.append((t, 'im', load(im), how, d)); return f
    def seq(f, t, ims, how='cut', d=.45, fps=30): f.acts.append((t, 'seq', [load(i) for i in ims], how, d, fps)); return f
    def scroll(f, t, y, d=.9): f.acts.append((t, 'sc', y * 3, d)); return f
    def vid(f, clip, x, y, w, h, fps=30, at=0):   # our own footage in the player of the picture just shown (a rectangle in the page, css pixels)
        f.acts[-1] = f.acts[-1] + (('vid', clips(clip), [round(v * 3) for v in (x, y, w, h)], fps, at),); return f
    def foot(f, im, px=58):   # the site's bottom menu, cut from a plain picture, stays put while a tall page moves
        f.acts[-1] = f.acts[-1] + (('foot', load(im)[-px * 3:].copy()),); return f
    def tap(f, t, x, y): f.taps.append((t, x * 3, y * 3)); return f
    def cam(f, t, z=1., x=SW / 6, y=SH / 6, d=.8): f.cams.append((t, z, x, y, d)); return f
    def full(f, t0, t1, ims, fps=30, fade=.35, last=False, clean=False): f.fulls.append((t0, t1, clips(ims), fps, fade, clean)); f.gone = t0 + fade if last else getattr(f, 'gone', 1e9); return f   # last: the phone doesn't come back
    # --- a moment
    def pic(f, a, t, sc):   # one act's picture, scrolled
        im = a[2] if a[1] == 'im' else a[2][min(len(a[2]) - 1, max(0, int((t - a[0]) * a[5])))]; y = int(min(max(0, sc), im.shape[0] - SH)) if im.shape[0] > SH else 0; v = im[y:y + SH]
        if y > 0: v = v.copy(); u = min(168, y); v[:168] = im[:168]   # the site's bar stays on top while the page moves
        v = v if v.shape[0] == SH else np.vstack([v, np.zeros((SH - v.shape[0], SW, 3), np.uint8)])
        X = {k[0]: k for k in a if isinstance(k, tuple)}
        if 'foot' in X and y > 0: v = v if v.base is None else v.copy(); st = X['foot'][1]; v[SH - st.shape[0]:] = st
        if 'vid' in X:
            _, fr, (x, yy, w, h), fps, at = X['vid']; i = int((t + at) * fps); L = len(fr); i = i % (2 * L - 2); i = i if i < L else 2 * L - 2 - i; q = cover(cv2.imread(fr[i]), w, h); top = yy - y; v = v.copy(); a0, a1 = max(0, top), min(SH, top + h)
            if a1 > a0: v[a0:a1, x:x + w] = q[a0 - top:a1 - top]
        return v
        return v if v.shape[0] == SH else np.vstack([v, np.zeros((SH - v.shape[0], SW, 3), np.uint8)])
    def screen(f, t):
        A = [a for a in f.acts if a[1] != 'sc' and a[0] <= t]; 
        if not A: return np.zeros((SH, SW, 3), np.uint8), None
        cur = A[-1]; s, y = 0., 0.
        def scat(t, lo, hi):
            y = 0.
            for a in f.acts:
                if a[1] == 'sc' and lo <= a[0] < hi and a[0] <= t: y = y + (a[2] - y) * ease((t - a[0]) / a[3])
            return y
        y = scat(t, cur[0], 1e9); k = c01((t - cur[0]) / cur[4]) if len(A) > 1 and cur[3] != 'cut' else 1; key = (len(A), round(y), int((t - cur[0]) * cur[5]) if cur[1] == 'seq' and (t - cur[0]) * cur[5] < len(cur[2]) else -1, round(k, 3), round(t * 30) if any(isinstance(k, tuple) and k[0] == 'vid' for k in cur) else 0)
        if key == f.key: return f.last, key
        p = f.pic(cur, t, y)
        if k < 1:
            pv = A[-2]; q = f.pic(pv, t, scat(cur[0], pv[0], cur[0])); e = out(k)
            if cur[3] == 'fade': p = cv2.addWeighted(p, e, q, 1 - e, 0)
            elif cur[3] == 'push': d = int(SW * e); n = np.empty_like(p); n[:, :SW - d] = (q[:, d // 3: d // 3 + SW - d] * (1 - .55 * e)).astype(np.uint8); n[:, SW - d:] = p[:, :d]; p = n
            elif cur[3] == 'up': d = int(SH * e); n = (q * (1 - .55 * e)).astype(np.uint8); n[SH - d:] = p[:d]; p = n
        f.key, f.last = key, p; return p, key
    def view(f, t):   # zoom and the point it looks at
        z, x, y = f.cams[0][1:4]
        for (t0, z1, x1, y1, d) in f.cams[1:]:
            if t0 <= t: e = ease((t - t0) / d); z, x, y = z + (z1 - z) * e, x + (x1 - x) * e, y + (y1 - y) * e
        return z, x, y
    def frame(f, t):
        T = f.dur; te = t - (T - 2.6); dx, dy = 60 + 55 * math.sin(t * .35), 60 + 50 * math.cos(t * .28); g = cv2.warpAffine(f.glow, np.float32([[4, 0, -dx * 4], [0, 4, -dy * 4]]), (W, H), flags=cv2.INTER_LINEAR); g = g * 255
        fr = np.dstack([np.clip(g * c + f.noise * .8, 0, 255) for c in (.42, .66, .86)]).astype(np.uint8)
        ph = c01((t - f.intro * .62) / .45) * (1 - c01(te / .4)) * (t < getattr(f, 'gone', 1e9)); z, x, y = f.view(t)
        if t < f.intro + .25 and ph < 1:   # the gold line draws the phone
            k = max(2, int(len(f.line) * ease(t / (f.intro * .95)))); L = np.zeros((H, W), np.uint8); cv2.polylines(L, [np.int32(f.line[:k] * 16)], False, 255, 3, cv2.LINE_AA, 4)
            hd = np.zeros((H // 4, W // 4), np.uint8); px = f.line[k - 1] / 4
            if k < len(f.line): cv2.circle(hd, (int(px[0]), int(px[1])), 9, 255, -1, cv2.LINE_AA)
            gl = cv2.resize(cv2.GaussianBlur(cv2.max(cv2.resize(L, (W // 4, H // 4), interpolation=cv2.INTER_AREA), hd), (0, 0), 7), (W, H)).astype(np.float32) / 255 * .8 + L / 255.; gl = np.minimum(1, gl)[..., None]
            fr = (fr * (1 - gl) + np.float32(bgr(G2)) * gl).astype(np.uint8)
        if ph > 0:
            s, key = f.screen(t); can = f.bez.copy(); can[B:B + SH, B:B + SW] = cv2.blendLinear(s, f.bezin, f.scr1, 1 - f.scr1)
            for (tt, tx, ty) in f.taps:
                u = (t - tt) / .55
                if 0 <= u < 1:
                    ly = can.copy(); r = int(30 + 70 * out(u)); cv2.circle(ly, (int(tx) + B, int(ty) + B), 34, bgr(G2), -1, cv2.LINE_AA); cv2.addWeighted(ly, .55 * (1 - u) ** 1.5, can, 1 - .55 * (1 - u) ** 1.5, 0, can); ly = can.copy(); cv2.circle(ly, (int(tx) + B, int(ty) + B), r, bgr(G2), 6, cv2.LINE_AA); cv2.addWeighted(ly, 1 - u, can, u, 0, can)
            sc = S0 * z * (1 - .04 * out(c01(te / .4))) * (.985 + .015 * out((t - f.intro * .6) / .9)); M = np.float32([[sc, 0, CX - sc * (x * 3 + B)], [0, sc, CY + (0 if z == 1 else 0) - sc * (y * 3 + B)]])
            p = cv2.warpAffine(can, M, (W, H), flags=cv2.INTER_AREA if sc < .6 else cv2.INTER_LINEAR); mk = tuple(np.round(M.ravel(), 4))
            if f.cu.get('k') != mk:
                a = cv2.warpAffine(f.body, M, (W, H), flags=cv2.INTER_LINEAR).astype(np.float32) / 255
                if z > 1.001: a *= np.clip((np.arange(H, dtype=np.float32)[:, None] - 500) / 90, 0, 1)   # closer: the words keep their black
                f.cu = {'k': mk, 'a': a}
            a = f.cu['a'] * float(ph); fr = cv2.blendLinear(p, fr, a, 1 - a)
        for (t0, t1, ims, fps, fd, clean) in f.fulls:
            if t0 <= t < t1:
                a = min(c01((t - t0) / fd), c01((t1 - t) / fd)); im = ims[min(len(ims) - 1, int((t - t0) * fps))]; im = cv2.imread(im) if isinstance(im, str) else im
                k = max(W / im.shape[1], H / im.shape[0]) * (1 + .02 * (t - t0)); q = cv2.warpAffine(im, np.float32([[k, 0, W / 2 - k * im.shape[1] / 2], [0, k, H / 2 - k * im.shape[0] / 2]]), (W, H), flags=cv2.INTER_CUBIC)
                q = q if clean else cv2.multiply(q, cv2.merge([np.repeat(np.clip(1 - .86 * np.exp(-((np.arange(H, dtype=np.float32) - 330) / 210) ** 4), .1, 1)[:, None].astype(np.float32), W, 1)] * 3), dtype=cv2.CV_8U); fr = cv2.addWeighted(q, a, fr, 1 - a, 0)
        for (t0, t1, ls, lh) in f.says:
            if not t0 <= t < t1: continue
            y0 = 375 - len(ls) * lh / 2; o = c01((t1 - t) / .18)
            for i, a in enumerate(ls):
                u = out((t - t0 - .07 * i) / .5); e = -160 + (W + 320) * u; m = a.astype(np.float32) / 255 * np.clip((e - np.arange(W, dtype=np.float32)) / 160, 0, 1)[None] * o; y = int(y0 + i * lh); r = fr[y:y + a.shape[0]].astype(np.float32); fr[y:y + a.shape[0]] = (r * (1 - m[..., None]) + np.float32(bgr(CH)) * m[..., None]).astype(np.uint8)
        if te > 0: f.card(fr, te)
        return fr
    def card(f, fr, t):   # the end: the line comes back as the Greek key under the name
        u = out((t - .2) / .6); lw = 620; lg = cv2.resize(f.logo, (lw, int(f.logo.shape[0] * lw / f.logo.shape[1])), interpolation=cv2.INTER_AREA); y, x = 780, (W - lw) // 2; a = lg[..., 3:] / 255. * u; r = fr[y:y + lg.shape[0], x:x + lw]; r[:] = (r * (1 - a) + lg[..., :3] * a).astype(np.uint8); y += lg.shape[0] + 74
        k = out((t - .35) / .8); n = 27; c = 6; L = np.zeros((90, W), np.uint8); w = n * 24; x0 = (W - w) // 2
        for i in range(n):
            p = np.array([(1, 20), (1, 1), (19, 1), (19, 13), (13, 13), (13, 7), (7, 7), (7, 19), (25, 19)]) + (x0 + i * 24, 10); cv2.polylines(L, [np.int32(p * 16)], False, 255, 2, cv2.LINE_AA, 4)
        cv2.line(L, (x0, 40), (x0 + w, 40), 255, 1, cv2.LINE_AA); half = int(w / 2 * k); L[:, :W // 2 - half] = 0; L[:, W // 2 + half:] = 0; m = L[..., None] / 255.; r = fr[y:y + 90]; r[:] = (r * (1 - m) + np.float32(bgr(GO)) * m).astype(np.uint8); y += 92
        for txt, sz, col, d in ((f.end[0], 50, CH, .55), (f.end[1], 38, ST, .7)):
            if not txt: continue
            ls, lh = words(txt, sz, False, col, 0, 1.3)
            for a in ls: m = a[..., None] / 255. * out((t - d) / .5); r = fr[y:y + a.shape[0]]; r[:] = (r * (1 - m) + np.float32(bgr(col)) * m).astype(np.uint8); y += int(lh)
            y += 8
    # --- the sound: our own bed, a soft click on each tap
    def sound(f, p):
        w = wave.open(f'/home/claude/evo/beats/{f.bed}.wav'); sr = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(-1, w.getnchannels()).astype(np.float32) / 32768; n = int(f.dur * sr); i = int(f.at * sr); x = np.tile(x, (1 + (i + n) // len(x), 1))[i:i + n] * f.gain
        if x.shape[1] == 1: x = np.repeat(x, 2, 1)
        t = np.arange(int(.09 * sr)) / sr; c = np.sin(2 * np.pi * 620 * t) * (1 - np.exp(-t / .004)) * np.exp(-t / .016) * .16   # a round tap, no crack
        for tt, *_ in f.taps: j = int(tt * sr); x[j:j + len(c)] += c[:max(0, n - j), None]
        e = np.minimum(1, np.minimum(np.arange(n) / (.5 * sr), (n - np.arange(n)) / (1.6 * sr)))[:, None]; x = np.clip(x * e, -.98, .98); o = wave.open(p, 'wb'); o.setnchannels(2); o.setsampwidth(2); o.setframerate(sr); o.writeframes((x * 32767).astype(np.int16).tobytes()); o.close()
    def go(f):
        a = sys.argv[1:]
        if a and a[0] == 'stills':
            ims = [cv2.resize(f.frame(float(t)), (360, 640), interpolation=cv2.INTER_AREA) for t in a[1:]]; k = 6; rows = [np.hstack(ims[i:i + k] + [np.zeros_like(ims[0])] * (k - len(ims[i:i + k])) if len(ims) > k else ims[i:i + k]) for i in range(0, len(ims), k)]; cv2.imwrite(f'{D}/tmp/{f.name}.jpg', np.vstack(rows), [1, 90]); print(f'{D}/tmp/{f.name}.jpg'); return
        if a and a[0] == 'sound':   # new sound under the pictures that are there: nothing is drawn again
            wv = f'{D}/tmp/{f.name}.wav'; f.sound(wv)
            for d, br in (('out', '160k'), ('site', '96k')): o = f'{D}/{d}/{f.name}.mp4'; t2 = f'{D}/tmp/{f.name}.{d}.mp4'; subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', o, '-i', wv, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', br, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=9', '-ar', '44100', '-movflags', '+faststart', '-t', str(f.dur), t2], check=True); os.rename(t2, o)
            print(f.name); return
        wv, tm, o = f'{D}/tmp/{f.name}.wav', f'{D}/tmp/{f.name}.part.mp4', f'{D}/out/{f.name}.mp4'; f.sound(wv)
        p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-i', wv, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-pix_fmt', 'yuv420p', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '160k', '-af', 'loudnorm=I=-15:TP=-1.2:LRA=9', '-ar', '44100', '-movflags', '+faststart', '-t', str(f.dur), tm], stdin=subprocess.PIPE)
        for i in range(int(f.dur * FPS)): p.stdin.write(f.frame(i / FPS).tobytes())
        p.stdin.close(); assert p.wait() == 0; os.rename(tm, o); print(o, os.path.getsize(o) // 1024, 'KB')
