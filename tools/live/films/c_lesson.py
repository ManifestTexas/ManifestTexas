from cap import *
import datetime, urllib.request
N = night('lead'); BTN = "[...document.querySelectorAll('.watch button, .watch a.btn, .watch input')].filter(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden').map(e => { const r = e.getBoundingClientRect(); return [(e.textContent.trim() || e.type).slice(0, 18), Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)] }).filter(x => x[2] > 0 && x[2] < 790)"
async def main():
    async with async_playwright() as p:
        b = await launch(p, 'chrome'); tok = N['admin']; A = lambda a, **d: api(p, '/api/admin', {'a': a, **d}, tok)
        S = {'artist': 'DJ Lumen', 'title': 'How I made Night Bus', 'startsLocal': (datetime.datetime.now() + datetime.timedelta(minutes=30)).strftime('%Y-%m-%dT%H:%M'), 'gaPrice': '0', 'sourceType': 'mux', 'published': True}; s = (await A('save', show=S))['show']; SL = s['slug']; L = lambda **d: api(p, '/api/lesson', {'id': s['id'], **d}, tok)
        r = await L(a='setup', on=True); print({k: r.get(k) for k in ('error',)})
        for n in ('Drums', 'Bass', 'Chords', 'Voice'):
            r = await L(a='stem', name=n, rights=True); u = r.get('url'); u and urllib.request.urlopen(urllib.request.Request(u, data=b'x', method='PUT'))
        for _ in range(6): await asyncio.sleep(3); v = await L(a='get')
        st = v.get('stems') or []; print([(x.get('t') or x.get('n'), x.get('ok')) for x in st])
        F = []
        for n in ('Ruth', 'Andre', 'Mei', 'Gus'): r = await api(p, '/api/public', {'a': 'rsvp', 'slug': SL, 'email': n.lower() + '.film@example.com', 'name': n}); F.append(r['pass'])
        await A('status', id=s['id'], status='live'); r = await L(a='play', pos=20, mix={x['id']: 1 for x in st}); print(r.get('error'))
        a = await phone(p, b, 'les', passes={SL: {'pass': F[0], 'tier': 'ga', 'name': 'Ruth'}}); await a.goto(B + '/watch/' + SL); await a.wait_for_selector('.watch .tabs button[data-tab=lesson]', timeout=30000); await asyncio.sleep(3); await a.click('.watch .tabs button[data-tab=lesson]'); await asyncio.sleep(2); await grab(a, 'l_tab'); print(await a.evaluate(BTN))
        await a.evaluate("document.querySelector('[data-x=on]')?.click()"); await asyncio.sleep(2.5); await grab(a, 'l_on'); await tall(a, 'l_on_tall'); print(await a.evaluate(BTN)); await a.evaluate("document.querySelector('[data-mode=mine]').click()"); await asyncio.sleep(.8); await tall(a, 'l_mine0_tall')
        for n in ('Drums', 'Bass', 'Chords'): await a.evaluate("n => [...document.querySelectorAll('.watch button')].find(e => e.offsetParent && e.textContent.trim() === n).click()", n); await asyncio.sleep(.3)
        await asyncio.sleep(.8); await a.evaluate('scrollTo(0, 0)'); await grab(a, 'l_mine'); await tall(a, 'l_mine_tall'); print(await a.evaluate("[...document.querySelectorAll('.watch button')].filter(e => e.offsetParent).map(e => [e.textContent.trim().slice(0, 20), e.dataset.x || e.dataset.mode || e.dataset.s || '', Math.round(e.getBoundingClientRect().y + scrollY)])"))
        await a.evaluate("document.querySelector('[data-x=hand]').click()"); await asyncio.sleep(1); q = await a.query_selector('.modal textarea, .modal input'); q and await q.fill('How did you get that low end?'); await a.evaluate('document.activeElement.blur()'); await asyncio.sleep(.5); await grab(a, 'l_hand')
        print(await a.evaluate("[...document.querySelectorAll('.modal button')].map(e => { const r = e.getBoundingClientRect(); return [e.textContent.trim(), Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)] })")); print(ERR[:4]); await b.close()
asyncio.run(main())
