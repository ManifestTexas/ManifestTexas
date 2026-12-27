# the new moments, cut and saved for the demo: posts 864 wide with a 360 thumb, stories 720x1280 with the maker's own words on them, faces 176
import asyncio, base64, io, sys, os
from PIL import Image
from playwright.async_api import async_playwright
OUT = '/home/claude/manifesttexas/livesite/img/social/'; S = '/tmp/w9/'; LZ = Image.LANCZOS; ST = dict(z=1, r=0, a=0)
WORDS = {'s1': [dict(t='Doors are open.\nWhere are you?', x=.5, y=.135, s=1.15, f=0, c=0, b=0)], 's2': [dict(t='Everybody made it', x=.5, y=.10, s=1.1, f=0, c=0, b=0)], 's3': [dict(t='The Dome is loud tonight', x=.5, y=.72, s=1.15, f=2, c=5, b=2)], 's4': [dict(t='Golden Hour', x=.5, y=.13, s=1.35, f=10, c=1, b=0)]}
JS = """async ([src, W, w, h]) => { const m = await import('/assets/write.js'); await Promise.all(m.FACES.map((_, k) => m.face(k))); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }), i = new Image(); i.src = src; await i.decode(); g.drawImage(i, 0, 0, w, h); for (const T of W) m.drawWords(g, w, h, T); return c.toDataURL('image/png').split(',')[1] }"""
def sv(im, n, q): im.save(OUT + n + '.webp', quality=q, method=6)
async def main():
    for n in ('a1', 'a2', 'm1', 'j1', 'b1', 'n1', 't2', 'l1'):
        im = Image.open(S + n + '.jpg').convert('RGB'); ar = im.height / im.width; sv(im.resize((864, round(864 * ar)), LZ), n, 78); sv(im.resize((360, round(360 * ar)), LZ), n + 's', 72)
    for n in ('ava', 'nia', 'tess', 'marcus', 'jay', 'leo'): im = Image.open(S + f'f_{n}.jpg').convert('RGB'); sv(im.resize((176, 176), LZ), 'f_' + n, 82)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome'); g = await (await b.new_context(service_workers='block')).new_page(); await g.goto('http://127.0.0.1:8900/friends')
        for n, W in WORDS.items():
            d = 'data:image/jpeg;base64,' + base64.b64encode(open(S + n + '.jpg', 'rb').read()).decode(); w = Image.open(io.BytesIO(base64.b64decode(await g.evaluate(JS, [d, [dict(ST, **x) for x in W], 1080, 1920])))).convert('RGB'); w.save(f'/tmp/w9/{n}w.jpg', quality=92); sv(w.resize((720, 1280), LZ), n, 78); sv(w.crop((0, 240, 1080, 1590)).resize((180, 225), LZ), n + 's', 70)
        await b.close()
asyncio.run(main())
