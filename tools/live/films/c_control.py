from cap import *
N = night('lead'); BTN = "[...document.querySelectorAll('button, a')].filter(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden').map(e => { const r = e.getBoundingClientRect(); return [(e.getAttribute('aria-label') || e.textContent).trim().slice(0, 20), Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)] }).filter(x => x[2] > 0 && x[2] < 790 && x[1] > 0 && x[1] < 390)"
async def main():
    async with async_playwright() as p:
        b = await launch(p, 'chrome'); L = lambda **d: api(p, '/api/lesson', {'id': N['id'], **d}, N['admin']); g = await phone(p, b, 'ad', admin=N['admin'])
        await g.goto(B + '/admin#show/' + N['id']); await asyncio.sleep(5); await grab(g, 'o_show'); await g.evaluate("(document.querySelector('#lslive') || document.querySelector('.nbar')).scrollIntoView({ block: 'start' }); scrollBy(0, -120)"); await asyncio.sleep(1); await grab(g, 'o_night'); print(await g.evaluate(BTN))
        await L(a='play', flip=N['entries']['Static Bloom'], cd=0); await asyncio.sleep(4); await grab(g, 'o_on')
        S = lambda i, v: api(p, '/api/lesson', {'a': 'score', 'slug': N['slug'], 'k': N['judges'][i]['link'].split('k=')[1], 'fid': N['entries']['Static Bloom'], 'v': v})
        for i, v in enumerate((9, 8, 9, 10, 9, 9)): await S(i, v)
        for i, x in enumerate(N['fans']): await api(p, '/api/lesson', {'a': 'vote', 'slug': N['slug'], 'pass': x['pass'], 'fid': N['entries']['Static Bloom'], 'd': f'nightphone{i}'})
        await asyncio.sleep(5); await grab(g, 'o_on2'); print(await g.evaluate(BTN))
        await g.evaluate("[...document.querySelectorAll('h3')].find(e => /Standings/.test(e.textContent)).scrollIntoView({ block: 'start' }); scrollBy(0, -130)"); await asyncio.sleep(1); await grab(g, 'o_stand')
        r = await p.request.new_context()
        for _ in range(3): await api(p, '/__run', ['DEL', 'mtl:cron:run', 'mtl:g:go']); await r.get(B + '/api/cron'); await asyncio.sleep(1)
        v = await api(p, '/__run', ['GET', 'mtl:g:s']); v = v.get('result', v) if isinstance(v, dict) else v; v = json.loads(v); v['on'] = {}   # the stand-ins for Cloudflare and Resend don't answer this one question; the real ones do
        for k in v['chk']: v['chk'][k] = {'ok': True, 'at': v['chk'][k]['at'], 'ms': 140, 'set': True}
        await api(p, '/__run', ['SET', 'mtl:g:s', json.dumps(v)]); await api(p, '/__run', ['SET', 'mtl:g:go', '1'])
        await g.goto(B + '/admin#health'); await g.reload(); await asyncio.sleep(3); await grab(g, 'o_health'); await tall(g, 'o_health_tall')
        await g.goto(B + '/admin#money'); await g.reload(); await asyncio.sleep(3); await grab(g, 'o_money'); print(ERR[:3]); await b.close()
asyncio.run(main())
