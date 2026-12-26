# The demo's four stories again, with the writer's own faces on them (write.js), and a sheet of every face on a background to look at
import asyncio, base64, io, sys
from PIL import Image
from playwright.async_api import async_playwright
OUT = '/home/claude/manifesttexas/livesite/img/social/'; S = '/tmp/shoot5/'; LZ = Image.LANCZOS; ST = dict(z=1, r=0, a=0)
WORDS = [('s1', 's_ava', [dict(t='Tap to go on', x=.5, y=.865, s=1.3, f=1, c=1, b=0), dict(t='Hold to stay', x=.5, y=.935, s=1.15, f=4, c=0, b=0)]), ('s2', 's_crew', [dict(t='Swipe down to leave', x=.5, y=.9, s=.95, f=9, c=0, b=1)]), ('s3', 's_marcus', [dict(t='The Dome is loud tonight', x=.5, y=.88, s=1.3, f=2, c=5, b=2)]), ('s4', 's_tess', [dict(t='Golden Hour,\nevery hour', x=.5, y=.89, s=1.2, f=10, c=1, b=0)])]
JS = """async ([src, W, bk, w, h]) => { const m = await import('/assets/write.js'); await Promise.all(m.FACES.map((_, k) => m.face(k))); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); if (src) { const i = new Image(); i.src = src; await i.decode(); g.drawImage(i, 0, 0, w, h) } else await m.back(g, w, h, bk); for (const T of W) m.drawWords(g, w, h, T); return c.toDataURL('image/png').split(',')[1] }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome'); g = await (await b.new_context(service_workers='block')).new_page(); await g.goto('http://127.0.0.1:8900/friends'); go = lambda *a: g.evaluate(JS, list(a)); im = lambda d: Image.open(io.BytesIO(base64.b64decode(d))).convert('RGB')
        if 'sheet' in sys.argv:
            T = ['See you on the floor', 'The Dome is loud', 'Last train to the after', 'Sold out', 'Texas at midnight', 'Bring a friend', 'All dressed in gold', 'Set starts 9 PM', 'Bass test, one two', 'Best night yet', 'Good times only', 'Disco hour']; I = []
            for k in range(12): I.append(im(await go('', [dict(ST, t=T[k], x=.5, y=.5, s=1.75, f=k, c=[0, 1, 5, 2, 1, 0, 3, 0, 8, 10, 1, 11][k], b=[0, 0, 0, 0, 0, 1, 0, 2, 0, 0, 0, 0][k])], [5, 0, 1, 3, 9, 4, 2, 10, 7, 6, 8, 12][k], 1080, 1920)).resize((300, 533), LZ))
            Z = Image.new('RGB', (306 * 6, 539 * 2)); [Z.paste(x, (306 * (n % 6), 539 * (n // 6))) for n, x in enumerate(I)]; Z.save('/home/claude/manifesttexas/tools/live/films/tmp/z.jpg', quality=90)
        if 'save' in sys.argv:
            I = []
            for n, f, W in WORDS:
                if not W: continue
                o = io.BytesIO(); Image.open(S + f + '.jpg').convert('RGB').resize((1080, 1920), LZ).save(o, 'JPEG', quality=95); w = im(await go('data:image/jpeg;base64,' + base64.b64encode(o.getvalue()).decode(), [dict(ST, **x) for x in W], 0, 1080, 1920)); w.resize((720, 1280), LZ).save(OUT + n + '.webp', quality=74, method=6); w.crop((0, 240, 1080, 1590)).resize((180, 225), LZ).save(OUT + n + 's.webp', quality=66, method=6); I.append(w.resize((300, 533), LZ))
            Z = Image.new('RGB', (306 * len(I), 533)); [Z.paste(x, (306 * n, 0)) for n, x in enumerate(I)]; Z.save('/home/claude/manifesttexas/tools/live/films/tmp/z1.jpg', quality=90)
        await b.close()
asyncio.run(main())
