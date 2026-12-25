# peek.py WxH OUT.jpg PATH [ms] [js]   one screen, as a phone or a computer sees it
import asyncio, sys
from playwright.async_api import async_playwright
W, H = map(int, sys.argv[1].split('x')); O, P = sys.argv[2:4]; T = float(sys.argv[4]) if len(sys.argv) > 4 else 3; J = sys.argv[5] if len(sys.argv) > 5 else ''
import os; B = os.environ.get('BASE', 'http://127.0.0.1:8840')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--mute-audio']); m = W < 760 or H < 500
        c = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2 if m else 1, is_mobile=m, has_touch=m, service_workers='block'); g = await c.new_page()
        g.on('pageerror', lambda e: print('ERR', str(e)[:300])); g.on('console', lambda q: print('CON', q.text[:200]) if q.type == 'error' else None)
        if not os.environ.get('ENTER'): await c.add_init_script("try{sessionStorage.mtlin=1}catch(e){}")
        if os.environ.get('REAL'):   # the live site's real list of shows, channels and competitions (read only), over the new pages
            import json, urllib.request as u
            for a in ('public?a=shows', 'channels?a=list', 'compete?a=list'):
                d = u.urlopen('https://manifesttexaslive.com/api/' + a, timeout=15).read().decode()
                await g.route((lambda url, a=a: '/api/' + a in url), (lambda d: (lambda r: r.fulfill(body=d, content_type='application/json')))(d))
        await g.goto(B + P); await asyncio.sleep(T)
        if J: r = await g.evaluate(J); print('->', str(r)[:900]) if r is not None else None; await asyncio.sleep(.6)
        await g.screenshot(path=O, type='jpeg', quality=88, full_page=bool(os.environ.get('FULL'))); await b.close()
asyncio.run(main())
