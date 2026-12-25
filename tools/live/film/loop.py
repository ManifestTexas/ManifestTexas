# Films a still camera inside a venue: 9 s at 24 fps (8 s loop + 1 s to blend). FMT=v 720x1280, FMT=w 1600x900. Saves raw color frames.
import asyncio, base64, os, time, re
from playwright.async_api import async_playwright
FMT = os.environ.get('FMT', 'v'); ST = os.environ.get('ST', 'club'); W, H = (720, 1280) if FMT == 'v' else (1600, 900); OUT = os.environ.get('OUT', f'/tmp/loop_{ST}_{FMT}'); os.makedirs(OUT, exist_ok=True); N = int(os.environ.get('N', '216')); HYPE = os.environ.get('HYPE', '.7')
CAM = list(map(float, os.environ.get('CAM', '0,3.4,2.0,0,4.4,-14,1.05').split(',')))
src = open('/home/claude/manifesttexas/tools/live/film/still.py').read(); WALL = re.search(r'WALL = r"""(.*?)"""', src, re.S).group(1).replace("'rgba(120,88,38,.55)'", "'rgba(110,80,34,' + (.36 + .05 * Math.sin(t * Math.PI / 4)) + ')'").replace("'rgba(48,34,14,.5)'", "'rgba(40,28,12,.4)'")
async def main():
    todo = [i for i in range(N) if not os.path.exists(f'{OUT}/f{i:04d}.jpg')]
    if not todo: return print('all there')
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'])
        pg = await b.new_page(viewport={'width': W, 'height': H}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
        await pg.goto(f'http://127.0.0.1:8821/vr?stage={ST}&vrtest&vrstill&vrclean&vrq=high&fixres'); await pg.wait_for_selector('#goBtn', timeout=90000); await pg.evaluate("document.querySelector('#goBtn').click()"); await asyncio.sleep(3)
        await pg.add_style_tag(content='body>*:not(#stage){display:none!important}#stage>*:not(#gl){display:none!important}#stage{position:fixed!important;inset:0!important}'); await pg.evaluate("window.dispatchEvent(new Event('resize'))"); await asyncio.sleep(.5)
        await pg.evaluate(f"""() => {{ const V = __vr.V; V.cineMe = [0,0,0]; if (__vr.life && __vr.life.LIFE && __vr.life.LIFE.next) {{ const N = __vr.life.LIFE.next; N.fight = N.bust = N.cut = N.train = 1e12 }} try {{ if (window.__fest && __fest.F) __fest.F.asks = [] }} catch (e) {{ }}
          window.__w = {WALL}; __w.draw(0); V.video = __w; V.vidFail = false; for (const o of __vr.OBJ()) if (['chat', 'crowd', 'spBug', 'marquee'].includes(o.cv)) {{ o.st = []; o.op = 0; if (o.m) o.m = Float32Array.from(o.m, (n, i) => i < 12 ? 0 : n) }}
          window.__f = (i, q, m) => {{ const v = i / 24, t = 5000 + v; V.fz = {{ beat: 80.1 + Math.max(0, v) * 1.75, hype: {HYPE}, drop: false }}; __w.draw(v); V.video = __w; V.camOv = {{ e: m.slice(0, 3), l: m.slice(3, 6), fov: m[6] }}; V.cineMe = [m[0], 99, m[2]]; V.bubbles.length = 0; if (V.talkQ) V.talkQ.length = 0; __vr.render(t * 1000); return q ? document.querySelector('#gl').toDataURL('image/jpeg', q) : '' }};
          const v0 = {todo[0]} / 24; for (let i = 0; i < 260; i++) {{ const v = v0 - 13 + i * .05; V.fz = {{ beat: 80.1 + Math.max(0, v) * 1.75, hype: {HYPE}, drop: false }}; __vr.tick(5000 + v, .05) }} }}""")
        for k in (3, 2, 1): await pg.evaluate('([i, m]) => __f(i, 0, m)', [todo[0] - k, CAM])
        t0 = time.time()
        for n, i in enumerate(todo):
            d = await pg.evaluate('([i, m]) => __f(i, .95, m)', [i, CAM]); open(f'{OUT}/f{i:04d}.tmp', 'wb').write(base64.b64decode(d.split(',', 1)[1])); os.replace(f'{OUT}/f{i:04d}.tmp', f'{OUT}/f{i:04d}.jpg')
            if n % 24 == 0: print(i, f'{(time.time() - t0) / (n + 1):.2f} s/frame', flush=True)
        print('done', errs[:2], flush=True); await b.close()
asyncio.run(main())
