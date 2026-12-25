# Tall pictures of each room for the home page and the VR door: the gold Manifest logo on the screen, the crowd in front. rooms.py OUT WxH stage:ex,ey,ez,lx,ly,lz,fov[:hype[:beat]] ...
import asyncio, base64, sys, os, time, re
from playwright.async_api import async_playwright
OUT = sys.argv[1]; W, H = map(int, sys.argv[2].split('x')); os.makedirs(OUT, exist_ok=True)
LOGO = 'data:image/png;base64,' + base64.b64encode(open(os.environ.get('LOGO', '/home/claude/gold/out/manifest-gold-1200.png'), 'rb').read()).decode()
WALL = re.search(r'WALL = r"""(.*?)"""', open('/home/claude/manifesttexas/tools/live/film/still.py').read(), re.S).group(1)
WALL = WALL.replace("key((W - wk) / 2, H - 26 - s * 3.4, n, s, .95); return c }", "key((W - wk) / 2, H - 26 - s * 3.4, n, s, .95); const L = window.__logo; if (L) { const w = 1080, h = w * L.height / L.width; x.save(); x.shadowColor = 'rgba(255,205,120,.75)'; x.shadowBlur = 60; x.drawImage(L, (W - w) / 2, (H - h) / 2, w, h); x.restore(); x.drawImage(L, (W - w) / 2, (H - h) / 2, w, h) } return c }")
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'])
        for a in sys.argv[3:]:
            q = a.split(':'); st = q[0]; m = list(map(float, q[1].split(','))); hype = q[2] if len(q) > 2 else '.7'; beat = q[3] if len(q) > 3 else '84'; tag = q[4] if len(q) > 4 else ''
            if os.path.exists(f'{OUT}/{st}{tag}.jpg') and not os.environ.get('FORCE'): continue
            t0 = time.time(); pg = await b.new_page(viewport={'width': W, 'height': H}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
            await pg.goto(f'http://127.0.0.1:8821/vr?stage={st}&vrtest&vrstill&vrclean&vrq=high&fixres'); await pg.wait_for_selector('#goBtn', timeout=90000); await pg.evaluate("document.querySelector('#goBtn').click()"); await asyncio.sleep(3)
            await pg.add_style_tag(content='body>*:not(#stage){display:none!important}#stage>*:not(#gl){display:none!important}#stage{position:fixed!important;inset:0!important}'); await pg.evaluate("window.dispatchEvent(new Event('resize'))"); await asyncio.sleep(.5)
            if not os.environ.get('BLANK'): await pg.evaluate("async u => { const i = new Image(); i.src = u; await i.decode(); window.__logo = i }", LOGO)
            d = await pg.evaluate(f"""m => {{ const V = __vr.V; V.cineMe = [0,0,0]; V.me = {{ x: m[0], z: m[2] + 3, lv: 0 }}; V.okMe = null; if (__vr.life && __vr.life.LIFE && __vr.life.LIFE.next) {{ const N = __vr.life.LIFE.next; N.fight = N.bust = N.cut = N.train = 1e12 }} try {{ if (window.__fest && __fest.F) __fest.F.asks = [] }} catch (e) {{ }}
              window.__w = {WALL}; __w.draw(0); V.video = __w; V.vidFail = false; for (const o of __vr.OBJ()) if (/^sp/.test(o.cv || '') || ['chat', 'crowd', 'marquee', 'shout'].includes(o.cv)) {{ o.st = []; o.op = 0; if (o.m) o.m = Float32Array.from(o.m, (n, i) => i < 12 ? 0 : n) }}
              for (let i = 0; i < 260; i++) {{ V.fz = {{ beat: {beat} - 20 + i * .077, hype: {hype}, drop: false }}; __vr.tick(4990 + i * .04, .04) }}
              for (let i = 0; i < 5; i++) {{ const t = 5001 + i * .033; V.fz = {{ beat: {beat} + i * .06, hype: {hype}, drop: false }}; __w.draw(0); V.video = __w; V.camOv = {{ e: m.slice(0, 3), l: m.slice(3, 6), fov: m[6] }}; V.cineMe = [m[0], 99, m[2]]; V.bubbles.length = 0; if (V.talkQ) V.talkQ.length = 0; __vr.render(t * 1000) }} return document.querySelector('#gl').toDataURL('image/jpeg', .95) }}""", m)
            open(f'{OUT}/{st}{tag}.jpg', 'wb').write(base64.b64decode(d.split(',', 1)[1])); print(st, round(time.time() - t0), 's', errs[:1], flush=True); await pg.close()
        await b.close()
asyncio.run(main())
