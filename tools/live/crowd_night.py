# the whole night, untouched, listening for jumps in the music: python3 crowd3.py webkit [base]
import sys; sys.path.insert(0, '/home/claude/manifesttexas/tools/live/beta/bin')
from kit import *
BASE = sys.argv[2] if len(sys.argv) > 2 else 'http://127.0.0.1:8900'; ENG = sys.argv[1]
SPY = open('/home/claude/manifesttexas/tools/live/beta/lead/t/snd.py').read().split('SPY = """')[1].split('"""')[0]
async def main():
    async with async_playwright() as p:
        b = await launch(p, ENG); c = await ctx(b, 395, 723, 1, eng=ENG); await c.add_init_script(SPY); g = await page(c, 'c3')
        async def song(route):
            f = open('/home/claude/manifesttexas/assets/media/' + route.request.url.split('/')[-1].split('?')[0], 'rb').read(); r = route.request.headers.get('range'); h = {'content-type': 'audio/mp4', 'accept-ranges': 'bytes'}
            if r: a, z = r.split('=')[1].split('-'); a = int(a or 0); z = min(int(z) if z else len(f) - 1, len(f) - 1); await route.fulfill(status=206, body=f[a:z + 1], headers={**h, 'content-range': f'bytes {a}-{z}/{len(f)}'})
            else: await route.fulfill(status=200, body=f, headers=h)
        if '127' in BASE: await c.route('**/media/rehearsal-*', song)
        else: await c.route('**/*', lambda r: r.abort() if r.request.method != 'GET' else r.continue_())
        await g.goto(BASE + '/demo/crowd'); await g.wait_for_selector('[data-x=in]'); await g.wait_for_timeout(1200)
        await g.evaluate("""() => { window.__l = []; setInterval(() => { const r = __a.find(r => !r.e.paused && r.e.duration > 1), s = document.querySelector('.dn-c').textContent; __l.push([performance.now() / 1000, r ? r.e.currentTime : -1, r && r.e.muted ? 1 : 0, s]) }, 100) }"""); await g.click('[data-x=in]'); await g.wait_for_timeout(int(float(sys.argv[3]) * 1000) if len(sys.argv) > 3 else 142000)
        l = await g.evaluate('__l'); runs = []; prev = None
        for t, x, m, s in l:
            if x < 0: prev = None; continue
            if prev is None: runs.append({'at': round(t - l[0][0], 1), 'from': round(x, 2), 'jumps': [], 'screen': s, 'muted': 0})
            else:
                d = (x - prev[1]) - (t - prev[0])
                if abs(d) > .25: runs[-1]['jumps'].append((round(x, 1), round(d, 2)))
            runs[-1]['to'] = round(x, 2); runs[-1]['muted'] += m; prev = (t, x)
        for r in runs: print(r)
        print('end:', l[-1][3], 'errors', ERR); await b.close()
asyncio.run(main())
