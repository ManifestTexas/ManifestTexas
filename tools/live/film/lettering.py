"""The promo's lettering: wide metal letters with a cut through the middle, and the colors that come apart on the beat."""
import cv2, numpy as np, functools
from PIL import Image, ImageDraw, ImageFont
W, H = 1080, 1920
def ttf(pkg, wt=400, sub='latin'):
    import glob, os; from fontTools.ttLib import TTFont; o = f'/home/claude/manifesttexas/tools/live/films/f2/{pkg}-{wt}.ttf'
    if not os.path.exists(o): f = TTFont(f'/home/claude/manifesttexas/tools/live/films/ft/node_modules/@fontsource/{pkg}/files/{pkg}-{sub}-{wt}-normal.woff2'); f.flavor = None; f.save(o)
    return o
STOPS = [(0, (255, 253, 246)), (.44, (244, 230, 190)), (.50, (226, 196, 132)), (.505, (126, 92, 42)), (.62, (190, 148, 80)), (.82, (246, 226, 176)), (1, (255, 246, 222))]   # sky, horizon, ground: metal
@functools.lru_cache(None)
def word(txt, font, width=.88, maxh=230, sp=.0, sx=1.):   # -> rgb float, alpha float (padded)
    lines = txt.split('\n'); f = ImageFont.truetype(font, 300); ws = [sum(f.getlength(c) for c in l) + sp * 300 * (len(l) - 1) for l in lines]; k = min(W * width / (max(ws) * sx), maxh / 300); sz = int(300 * k); f = ImageFont.truetype(font, sz * 2)
    bb = f.getbbox('H'); ch = bb[3] - bb[1]; lh = int(ch * 1.42); A = []
    for l in lines:
        w = int(sum(f.getlength(c) for c in l) + sp * sz * 2 * (len(l) - 1)) + 80; a = Image.new('L', (w, ch + 80), 0); d = ImageDraw.Draw(a); x = 40
        for c in l: d.text((x, 40 - bb[1]), c, 255, font=f); x += f.getlength(c) + sp * sz * 2
        a = np.asarray(a.resize((max(1, int(w * sx / 2)), (ch + 80) // 2), Image.LANCZOS)); A.append(a)
    hh = lh // 2; TH = hh * (len(A) - 1) + A[0].shape[0]; al = np.zeros((TH + 120, W), np.float32); rgb = np.zeros((TH + 120, W, 3), np.float32); g = ch // 2
    for i, a in enumerate(A):
        y, x = 60 + i * hh, (W - a.shape[1]) // 2; x0, x1 = max(0, x), min(W, x + a.shape[1]); al[y:y + a.shape[0], x0:x1] = np.maximum(al[y:y + a.shape[0], x0:x1], a[:, x0 - x:x1 - x] / 255.)
        yy = (np.arange(a.shape[0]) - 20) / g; col = np.stack([np.interp(yy, [s[0] for s in STOPS], [s[1][c] for s in STOPS]) for c in range(3)], 1); rgb[y:y + a.shape[0]] = np.where(al[y:y + a.shape[0], :, None] > 0, col[:, None, ::-1], rgb[y:y + a.shape[0]])
        cy = y + 20 + int(g * .5); al[cy - 2:cy + 2] = 0   # the cut
    return rgb, al
def shift(a, dx): return a if not dx else cv2.warpAffine(a, np.float32([[1, 0, dx], [0, 1, 0]]), (a.shape[1], a.shape[0]))
def stamp(fr, w, cy, split=5., op=1., sc=1., tear=0., seed=0, dark=.45):   # fr uint8 bgr, drawn on in place
    rgb, al = w; 
    if abs(sc - 1) > .002: M = cv2.getRotationMatrix2D((W / 2, al.shape[0] / 2), 0, sc); al = cv2.warpAffine(al, M, (W, al.shape[0])); rgb = cv2.warpAffine(rgb, M, (W, al.shape[0]))
    if tear:   # slices slide sideways
        r = np.random.default_rng(seed); al, rgb = al.copy(), rgb.copy(); h = al.shape[0]; y = 0
        while y < h: d = int(r.integers(8, 46)); o = r.normal(0, tear); q = slice(y, min(h, y + d)); al[q] = shift(al[q], o); rgb[q] = shift(rgb[q], o); y += d
    h = al.shape[0]; y0 = int(cy - h / 2); a0, a1 = max(0, -y0), min(h, H - y0); R = fr[y0 + a0:y0 + a1]; 
    gl = cv2.GaussianBlur(cv2.resize(al, (W // 4, h // 4)), (0, 0), 9); gl = cv2.resize(gl, (W, h))[a0:a1, :, None]; v = R.astype(np.float32) * (1 - np.minimum(1, gl * 1.5) * dark * op)
    for c, s in ((0, split), (1, 0), (2, -split)): a = shift(al, s)[a0:a1] * op; v[..., c] = v[..., c] * (1 - a) + shift(rgb[..., c].copy(), s)[a0:a1] * a
    R[:] = np.clip(v, 0, 255)
