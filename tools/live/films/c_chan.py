from cap import *
SD = seed('lead'); BTN = "[...document.querySelectorAll('button, a')].filter(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden').map(e => { const r = e.getBoundingClientRect(); return [(e.getAttribute('aria-label') || e.textContent).trim().slice(0, 20), Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)] }).filter(x => x[2] > 0 && x[2] < 790 && x[1] > 0 && x[1] < 390)"
async def main():
    async with async_playwright() as p:
        b = await launch(p, 'chrome'); H = await api(p, '/__run', ['HGETALL', 'mtl:shows']); H = H.get('result', H) if isinstance(H, dict) else H
        for i in range(1, len(H), 2):   # no real flyers in a film
            x = json.loads(H[i]); x['poster'] = ''; await api(p, '/__run', ['HSET', 'mtl:shows', x['id'], json.dumps(x)])
        await asyncio.sleep(5); g = await phone(p, b, 'ch'); await g.goto(B + '/channels'); await asyncio.sleep(4); await grab(g, 'n_dial'); print(await g.evaluate(BTN))
        for i in range(3): await g.evaluate("[...document.querySelectorAll('button')].filter(e => /next|forward/i.test(e.getAttribute('aria-label') || '')).pop()?.click()"); await asyncio.sleep(1.4); await grab(g, f'n_dial{i + 1}'); print(await g.evaluate("(document.querySelector('h1,h2') || {}).textContent"))
        await g.goto(B + '/artist/dj-lumen'); await asyncio.sleep(3.5); await grab(g, 'n_page'); await tall(g, 'n_page_tall'); print(await g.evaluate(BTN))
        await g.goto(B + '/demo/numbers'); await asyncio.sleep(3.5); await grab(g, 'n_num'); await tall(g, 'n_num_tall'); print(ERR[:3]); await b.close()
asyncio.run(main())
