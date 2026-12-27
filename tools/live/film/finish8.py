# The demo's posts retaken without the logo wall (Dec 26): only the pictures that changed
# The demo's pictures, cut and saved small: posts 864 wide with a 360 thumb, stories 720x1280 with the maker's own words on them, faces 176.
import asyncio, base64, io, os, sys
from PIL import Image
from playwright.async_api import async_playwright
OUT = '/home/claude/manifesttexas/livesite/img/social'; os.makedirs(OUT, exist_ok=True); S = '/tmp/shoot8/'; N = '/tmp/night/'
LZ = Image.LANCZOS; tot = 0
def cut(im, box=None, ar=None):
    im = im.convert('RGB'); W, H = im.size
    if box: im = im.crop(tuple(round(v * s) for v, s in zip(box, (W, H, W, H))))
    if ar:
        w, h = im.size; k = h / w
        if k > ar: d = (h - w * ar) / 2; im = im.crop((0, round(d), w, round(h - d)))
        elif k < ar: d = (w - h / ar) / 2; im = im.crop((round(d), 0, round(w - d), h))
    return im
def save(im, name, q):
    global tot; b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6); open(f'{OUT}/{name}.webp', 'wb').write(b.getvalue()); tot += len(b.getvalue()); return len(b.getvalue()) // 1024
def post(name, src, box=None, ar=1.25, q=74):
    im = cut(Image.open(src), box, ar); w = 864; big = im.resize((w, round(w * ar)), LZ); sm = im.resize((360, round(360 * ar)), LZ); print(name, big.size, save(big, name, q), 'KB', save(sm, name + 's', 68), 'KB')
post('a1', S + 'a1.jpg', (0.105, 0.278, 0.965, 0.278 + 0.86 / 1.25), 1); post('a2', S + 'a2.jpg', (0.04, 0.262, 0.96, 0.262 + 0.92 / 1.25), 1)
for k in ('m1', 'j1', 't2', 'n1', 'l1', 'b1'): post(k, S + k + '.jpg')
for k in ('a3', 'a4', 'b2', 'j2', 'l2', 'm2', 'm3', 'n2', 't1', 't3'): post(k, '/tmp/night3/' + k + '.jpg', q=66)
for n in ('ava', 'marcus', 'tess', 'jay', 'nia', 'leo'): im = cut(Image.open(S + f'face_{n}.jpg'), (0.06, 0.0, 0.94, 0.88)).resize((176, 176), LZ); print('f_' + n, save(im, 'f_' + n, 80), 'KB')
print('total', tot // 1024, 'KB')
