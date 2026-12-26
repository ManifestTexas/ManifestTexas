"""Films a room of the VR venue for the films: a camera that moves, the room's own people, our own moving gold light on the big screen.
   await film('name', 'judges', sec, [(t, ex, ey, ez, lx, ly, lz, fov), ...], size=(720, 1280), each='JS run for every frame, v = seconds', setup='JS run once')
   the frames land in shot/vr_NAME/f0000.jpg"""
import asyncio, base64, os, sys, time
from playwright.async_api import async_playwright
SH = '/home/claude/evo/films/shot'; BASE = os.environ.get('BASE', 'http://127.0.0.1:8900')
WALL = r"""(() => { const W = 1280, H = 720, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
 Object.assign(c, { readyState: 4, paused: false, videoWidth: W, videoHeight: H, srcObject: 1, muted: true, volume: 0, currentTime: 0, play: () => Promise.resolve(), pause() { } });
 c.draw = t => { x.globalCompositeOperation = 'source-over'; x.fillStyle = '#050404'; x.fillRect(0, 0, W, H); const b = Math.exp(-((t * 2) % 1) * 3.2), g = x.createRadialGradient(W / 2, H * .62, 20, W / 2, H * .62, 760); g.addColorStop(0, `rgba(170,120,50,${.34 + .3 * b})`); g.addColorStop(1, 'rgba(6,5,4,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i++) { const p = i / 25, a = .1 + .5 * Math.pow(Math.sin(p * Math.PI), 2) * (.5 + .5 * b); x.strokeStyle = `rgba(${230 - 40 * p | 0},${190 - 30 * p | 0},${120 - 30 * p | 0},${a})`; x.lineWidth = 1.4 + 2.4 * (1 - Math.abs(p - .5) * 2); x.beginPath(); for (let u = -20; u <= W + 20; u += 20) { const q = u / W, y = H * .5 + (p - .5) * 330 * Math.sin(q * Math.PI * 1.3 + t * .7) + Math.sin(q * 7 + t * 1.6 + p * 3.1) * (46 + 34 * b) + Math.sin(q * 15 - t * 2.3 + p * 5) * 12; u < 0 ? x.moveTo(u, y) : x.lineTo(u, y) } x.stroke() }
  return c }; return c })()"""
sm = lambda u: u * u * (3 - 2 * u)
def cam(keys, t):
    if t <= keys[0][0]: return list(keys[0][1:])
    for a, b in zip(keys, keys[1:]):
        if t < b[0]: u = sm((t - a[0]) / (b[0] - a[0])); return [p + (q - p) * u for p, q in zip(a[1:], b[1:])]
    return list(keys[-1][1:])
async def film(name, stage, sec, keys, size=(720, 1280), each='', setup='', wall=True, hype=.72, fps=30, q=.92, pre=13., only=None, extra=''):
    o = f'{SH}/vr_{name}'; os.makedirs(o, exist_ok=True); todo = [i for i in (only or range(int(sec * fps)))]; W, H = size
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio']); pg = await b.new_page(viewport={'width': W, 'height': H}); er = []; pg.on('pageerror', lambda e: er.append(str(e)[:160]))
        await pg.goto(f'{BASE}/vr?stage={stage}&vrtest&vrstill&vrclean&vrq=high&fixres{extra}'); await pg.wait_for_selector('#goBtn', timeout=90000); await pg.evaluate("document.querySelector('#goBtn').click()"); await asyncio.sleep(2.5)
        await pg.add_style_tag(content='body>*:not(#stage){display:none!important}#stage>*:not(#gl){display:none!important}#stage{position:fixed!important;inset:0!important}'); await pg.evaluate("window.dispatchEvent(new Event('resize'))"); await asyncio.sleep(.5)
        await pg.evaluate(f"""() => {{ const V = __vr.V; V.cineMe = [0,0,0]; if (__vr.life && __vr.life.LIFE && __vr.life.LIFE.next) {{ const N = __vr.life.LIFE.next; N.fight = N.bust = N.cut = N.train = 1e12 }} try {{ if (window.__fest && __fest.F) __fest.F.asks = [] }} catch (e) {{ }}
          window.__w = {WALL}; __w.draw(0); if ({str(wall).lower()}) {{ V.video = __w; V.vidFail = false }} for (const o of __vr.OBJ()) if (['chat', 'crowd', 'spBug', 'marquee'].includes(o.cv)) {{ o.st = []; o.op = 0; if (o.m) o.m = Float32Array.from(o.m, (n, i) => i < 12 ? 0 : n) }}
          {setup};
          window.__f = (v, q, m) => {{ const t = 5000 + v; V.fz = {{ beat: 80.1 + Math.max(0, v) * 2, hype: {hype}, drop: false }}; if ({str(wall).lower()}) {{ __w.draw(v); V.video = __w }} V.camOv = {{ e: m.slice(0, 3), l: m.slice(3, 6), fov: m[6] }}; V.cineMe = [m[0], 99, m[2]]; V.bubbles.length = 0; if (V.talkQ) V.talkQ.length = 0; {each}; __vr.render(t * 1000); return q ? document.querySelector('#gl').toDataURL('image/jpeg', q) : '' }};
          const v0 = {todo[0] / fps}; for (let i = 0; i < {int(pre * 20)}; i++) {{ const v = v0 - {pre} + i * .05; V.fz = {{ beat: 80.1, hype: {hype}, drop: false }}; __vr.tick(5000 + v, .05) }} }}""")
        for k in (3, 2, 1): await pg.evaluate('([v, m]) => __f(v, 0, m)', [(todo[0] - k) / fps, cam(keys, todo[0] / fps)])
        t0 = time.time()
        for i in todo:
            d = await pg.evaluate('([v, q, m]) => __f(v, q, m)', [i / fps, q, cam(keys, i / fps)]); open(f'{o}/f{i:04d}.jpg', 'wb').write(base64.b64decode(d.split(',', 1)[1]))
        print(name, len(todo), f'{(time.time() - t0) / len(todo):.2f} s each', er[:2], flush=True); await b.close()
