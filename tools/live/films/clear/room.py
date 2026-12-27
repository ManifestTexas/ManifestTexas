"""Films a room for the clear film. The big screen holds the site's own standby picture (Manifest, YOUR STREAM HERE) until `on` seconds, then a stream plays on it (our own stage footage).
   await shoot('name', 'crystal', sec, keys, size, on=None|seconds, only=[frames], each='', setup='') -> shot/NAME/f0000.jpg"""
import asyncio, base64, os, sys, time, glob
sys.path.insert(0, '/home/claude/evo/films')
from vr import cam, BASE
from playwright.async_api import async_playwright
D = '/home/claude/evo/films/clear/shot'; CL = sorted(glob.glob('/home/claude/evo/films/shot/vr_out/f*.jpg'))
WALL = r"""(() => { const W = 1280, H = 720, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); Object.assign(c, { readyState: 4, paused: false, videoWidth: W, videoHeight: H, srcObject: 1, muted: true, volume: 0, currentTime: 0, play: () => Promise.resolve(), pause() { } }); c.im = [];
 c.draw = t => { const n = c.im.length; if (!n) return; let i = Math.floor(Math.max(0, t) * 30) % (2 * n - 2); if (i >= n) i = 2 * n - 2 - i; const m = c.im[i], k = Math.max(W / m.width, H / m.height); x.drawImage(m, (W - m.width * k) / 2, (H - m.height * k) / 2, m.width * k, m.height * k); x.fillStyle = `rgba(0,0,0,${window.__dim || 0})`; x.globalCompositeOperation = 'source-over'; x.fillRect(0, 0, W, H) }; return c })()"""
async def shoot(name, stage, sec, keys, size=(864, 1536), on=None, only=None, each='', setup='', hype=.72, pre=9., fps=30, q=.93, start=0):
    o = f'{D}/{name}'; os.makedirs(o, exist_ok=True); todo = list(only) if only else list(range(start, round(sec * fps))); W, H = size
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio']); pg = await b.new_page(viewport={'width': W, 'height': H}); er = []; pg.on('pageerror', lambda e: er.append(str(e)[:160]))
        await pg.route('**/__club/*', lambda r: r.fulfill(path=CL[int(r.request.url.split('/')[-1])], content_type='image/jpeg'))
        await pg.goto(f'{BASE}/vr?stage={stage}&vrtest&vrstill&vrclean&vrq=high&fixres'); await pg.wait_for_selector('#goBtn', timeout=90000); await pg.evaluate("document.querySelector('#goBtn').click()"); await pg.wait_for_function('window.__vrReal && __vrReal.RL.on', timeout=120000); await asyncio.sleep(1)
        await pg.add_style_tag(content='body>*:not(#stage){display:none!important}#stage>*:not(#gl){display:none!important}#stage{position:fixed!important;inset:0!important}'); await pg.evaluate("window.dispatchEvent(new Event('resize'))"); await asyncio.sleep(.5)
        await pg.evaluate(f"""async () => {{ const V = __vr.V; V.cineMe = [0,0,0]; if (__vr.life && __vr.life.LIFE && __vr.life.LIFE.next) {{ const N = __vr.life.LIFE.next; N.fight = N.bust = N.cut = N.train = 1e12 }} try {{ if (window.__fest && __fest.F) __fest.F.asks = [] }} catch (e) {{ }}
          window.__w = {WALL}; const ON = {'null' if on is None else on}; if (ON != null) for (let i = 0; i < {len(CL)}; i++) {{ const m = new Image(); m.src = '/__club/' + i; await m.decode(); __w.im.push(m) }}
          for (const o of __vr.OBJ()) if (['chat', 'crowd', 'spBug', 'marquee'].includes(o.cv)) {{ o.st = []; o.op = 0; if (o.m) o.m = Float32Array.from(o.m, (n, i) => i < 12 ? 0 : n) }}
          {setup};
          window.__f = (v, q, m) => {{ const t = 5000 + v; V.fz = {{ beat: 80.1 + Math.max(0, v) * 2, hype: {hype}, drop: false }}; if (ON != null && v >= ON) {{ __w.draw(v - ON); V.video = __w; V.vidFail = false }} V.camOv = {{ e: m.slice(0, 3), l: m.slice(3, 6), fov: m[6] }}; V.cineMe = [m[0], 99, m[2]]; V.bubbles.length = 0; V.fx.length = 0; if (V.talkQ) V.talkQ.length = 0; {each}; __vr.render(t * 1000); return q ? document.querySelector('#gl').toDataURL('image/jpeg', q) : '' }};
          const v0 = {todo[0] / fps}; for (let i = 0; i < {int(pre * 20)}; i++) {{ const v = v0 - {pre} + i * .05; V.fz = {{ beat: 80.1, hype: {hype}, drop: false }}; __vr.tick(5000 + v, .05) }} }}""")
        for k in (3, 2, 1): await pg.evaluate('([v, m]) => __f(v, 0, m)', [(todo[0] - k) / fps, cam(keys, todo[0] / fps)])
        t0 = time.time()
        for i in todo:
            d = await pg.evaluate('([v, q, m]) => __f(v, q, m)', [i / fps, q, cam(keys, i / fps)]); open(f'{o}/f{i:04d}.jpg', 'wb').write(base64.b64decode(d.split(',', 1)[1]))
        print(name, len(todo), f'{(time.time() - t0) / len(todo):.2f} s each', er[:2], flush=True); await b.close()
