# Stills of a venue with my own dark-gold picture on its screen. still.py STAGE WxH OUT 'ex,ey,ez,lx,ly,lz,fov' [...]
import asyncio, base64, sys, os, time, json
from playwright.async_api import async_playwright
ST, WH, OUT = sys.argv[1:4]; W, H = map(int, WH.split('x')); CAMS = [list(map(float, a.split(','))) for a in sys.argv[4:]]; os.makedirs(OUT, exist_ok=True)
HYPE = os.environ.get('HYPE', '.7')
WALL = r"""(() => { const W = 1600, H = 900, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
 Object.assign(c, { readyState: 4, paused: false, videoWidth: W, videoHeight: H, srcObject: 1, muted: true, volume: 0, currentTime: 0, play: () => Promise.resolve(), pause() { } });
 const G = (a, k = 0) => `rgba(${[[217, 185, 120], [248, 235, 198], [177, 139, 76]][k]},${a})`;
 const key = (x0, y, n, s, a) => { x.strokeStyle = G(a); x.lineWidth = s * 0.34; x.beginPath(); x.moveTo(x0 + s * 0.17, y + s * 3.3); for (let i = 0; i < n; i++) { const X = x0 + i * s * 4 + s * 0.17; x.lineTo(X, y + s * 0.17); x.lineTo(X + s * 3, y + s * 0.17); x.lineTo(X + s * 3, y + s * 2.17); x.lineTo(X + s * 2, y + s * 2.17); x.lineTo(X + s * 2, y + s * 1.17); x.lineTo(X + s, y + s * 1.17); x.lineTo(X + s, y + s * 3.17); x.lineTo(X + s * 4, y + s * 3.17) } x.stroke() };
 c.draw = (t, green) => { x.setTransform(1, 0, 0, 1, 0, 0); if (green) { x.fillStyle = '#00ff00'; x.fillRect(0, 0, W, H); return c }
  x.fillStyle = '#070606'; x.fillRect(0, 0, W, H); const g = x.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 900); g.addColorStop(0, 'rgba(120,88,38,.55)'); g.addColorStop(.55, 'rgba(48,34,14,.5)'); g.addColorStop(1, 'rgba(7,6,6,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const n = 33, s = 12, wk = n * s * 4 + s * .3; key((W - wk) / 2, 26, n, s, .95); key((W - wk) / 2, H - 26 - s * 3.4, n, s, .95); return c }; return c })()"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'])
        c = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1, service_workers='block'); pg = await c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160])); t0 = time.time()
        await pg.goto(f'http://127.0.0.1:8821/vr?stage={ST}&vrtest&vrstill&vrclean&vrq=high&fixres'); await pg.wait_for_selector('#goBtn', timeout=60000); await pg.evaluate("document.querySelector('#goBtn').click()"); await asyncio.sleep(2.5)
        await pg.add_style_tag(content='body>*:not(#stage){display:none!important}#stage>*:not(#gl){display:none!important}#stage{position:fixed!important;inset:0!important}'); await pg.evaluate("window.dispatchEvent(new Event('resize'))"); await asyncio.sleep(.4)
        await pg.evaluate(f"""() => {{ const V = __vr.V; V.cineMe = [0,0,0]; if (__vr.life && __vr.life.LIFE && __vr.life.LIFE.next) {{ const N = __vr.life.LIFE.next; N.fight = N.bust = N.cut = N.train = 1e12 }} try {{ if (window.__fest && __fest.F) __fest.F.asks = [] }} catch (e) {{ }}
          window.__w = {WALL}; __w.draw(0); V.video = __w; V.vidFail = false; for (const o of __vr.OBJ()) if (['chat', 'crowd', 'spBug', 'marquee'].includes(o.cv)) {{ o.st = []; o.op = 0; if (o.m) o.m = Float32Array.from(o.m, (n, i) => i < 12 ? 0 : n) }} }}""")
        await pg.evaluate("() => { const V = __vr.V; for (let i = 0; i < 220; i++) { V.fz = { beat: 80 + (i % 150) * .1, hype: HYPE, drop: false }; __vr.tick(4990 + i * .05, .05) } }".replace("HYPE", HYPE))
        for k, m in enumerate(CAMS):
            for green in (0, 1) if os.environ.get('GREEN') else (0,):
                d = await pg.evaluate("""([m, green]) => { const V = __vr.V; let t = 5001; __w.draw(0, green); V.video = __w; for (let i = 0; i < 6; i++) { t += .033; V.fz = { beat: 84 + i * .073, hype: HYPE, drop: false }; __vr.tick(t, .033); V.camOv = { e: m.slice(0, 3), l: m.slice(3, 6), fov: m[6] }; V.cineMe = [m[0], 99, m[2]]; V.bubbles.length = 0; if (V.talkQ) V.talkQ.length = 0; __vr.render(t * 1000) } return document.querySelector("#gl").toDataURL("image/jpeg", .95) }""".replace("HYPE", HYPE), [m, green])
                open(f'{OUT}/{ST}_{W}x{H}_{k}{"g" if green else ""}.jpg', 'wb').write(base64.b64decode(d.split(',', 1)[1]))
        print(ST, round(time.time() - t0, 1), 's', errs[:2]); await b.close()
asyncio.run(main())
