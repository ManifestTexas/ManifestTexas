from cap import *
N = night('lead')
async def main():
    async with async_playwright() as p:
        b = await launch(p, 'chrome'); L = lambda **d: api(p, '/api/lesson', {'id': N['id'], **d}, N['admin'])
        K = lambda i: N['judges'][i]['link'].split('k=')[1]; S = lambda i, n, v: api(p, '/api/lesson', {'a': 'score', 'slug': N['slug'], 'k': K(i), 'fid': N['entries'][n], 'v': v})
        for i in range(6): await S(i, 'Echo Park Drive', (7, 8, 7, 8, 8, 7)[i]); await S(i, 'Low Key', (8, 8, 9, 8, 7, 8)[i])
        await L(a='play', flip=N['entries']['Static Bloom'], cd=0); F = N['fans']
        j = await phone(p, b, 'judge'); await j.goto(N['judges'][4]['link']); await j.wait_for_selector('#jNow h2', timeout=30000); await asyncio.sleep(3); await grab(j, 'j_open'); await tall(j, 'j_tall')
        print(await j.evaluate("[...document.querySelectorAll('#jNow button')].map(b => { const r = b.getBoundingClientRect(); return [b.textContent.trim().slice(0, 12), Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)] })"))
        await j.click('#jNow [data-v="9"]'); await asyncio.sleep(1.2); await grab(j, 'j_saved'); await tall(j, 'j_saved_tall')
        a = await phone(p, b, 'fan', passes={N['slug']: {'pass': F[0]['pass'], 'tier': 'ga', 'name': F[0]['n']}}); await a.goto(N['pages']['watch']); await a.wait_for_selector('.watch .tabs button[data-tab=lesson]', timeout=30000); await asyncio.sleep(4); await grab(a, 'j_fan0')
        for i, x in enumerate(F): await api(p, '/api/lesson', {'a': 'vote', 'slug': N['slug'], 'pass': x['pass'], 'fid': N['entries']['Static Bloom'], 'd': f'nightphone{i}'})
        for i, v in enumerate((9, 8, 9, 10, 9, 9)): await S(i, 'Static Bloom', v)
        await L(a='scores', fid=N['entries']['Static Bloom']); await a.wait_for_selector('#ctRow .ctn', timeout=12000); await asyncio.sleep(.1); print(len(await anim(a, 'j_scores', 5.4, '#ctRow')))
        print(ERR[:3]); await b.close()
asyncio.run(main())
