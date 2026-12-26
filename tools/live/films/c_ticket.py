from cap import *
import datetime
N = night('lead'); BTN = "[...document.querySelectorAll('button, a.btn')].filter(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden').map(e => { const r = e.getBoundingClientRect(); return [e.textContent.trim().slice(0, 22), Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)] }).filter(x => x[2] > 0 && x[2] < 790)"
async def main():
    async with async_playwright() as p:
        b = await launch(p, 'chrome'); tok = N['admin']; A = lambda a, **d: api(p, '/api/admin', {'a': a, **d}, tok); d0 = datetime.datetime.now() + datetime.timedelta(days=20)
        S = {'artist': 'Paloma Reyes', 'title': 'Midnight Canyon', 'startsLocal': d0.strftime('%Y-%m-%dT21:00'), 'gaPrice': '10', 'sourceType': 'mux', 'published': True, 'tips': True, 'waves': True, 'replay': True}; s = (await A('save', show=S))['show']; SL = s['slug']
        g = await phone(p, b, 'tk'); await g.goto(B + '/watch/' + SL); await asyncio.sleep(3.5); await grab(g, 't_page'); print(await g.evaluate(BTN))
        await g.evaluate("[...document.querySelectorAll('button')].filter(e => /get a ticket/i.test(e.textContent) && e.offsetParent).pop().click()"); await asyncio.sleep(1.4)
        await g.fill('form [name=name]', 'Ruth'); await g.fill('form [name=email]', 'ruth.film@example.com'); await g.evaluate('document.activeElement.blur()'); await asyncio.sleep(.5); await grab(g, 't_form'); print(await g.evaluate(BTN))
        await A('save', id=s['id'], show={**S, 'id': s['id'], 'gaPrice': '0'}); F = []
        for n in ('Ruth', 'Andre', 'Mei', 'Gus', 'Inez', 'Cole'):
            r = await api(p, '/api/public', {'a': 'rsvp', 'slug': SL, 'email': n.lower() + '.film@example.com', 'name': n}); F.append((n, r['pass']))
        await A('save', id=s['id'], show={**S, 'id': s['id']}); await A('status', id=s['id'], status='live')
        for i, (n, k) in list(enumerate(F))[1:]: await api(p, '/api/live', {'a': 'beat', 'slug': SL, 'pass': k, 'device': f'filmphone{i}x', 'name': n})
        a = await phone(p, b, 'in', passes={SL: {'pass': F[0][1], 'tier': 'ga', 'name': 'Ruth'}}); await a.goto(B + '/watch/' + SL); await a.wait_for_selector('.watch .tabs button', timeout=30000); await asyncio.sleep(4)
        for i, (n, t) in enumerate([(1, 'Hello from Lubbock'), (2, 'That voice'), (3, 'Turn it up'), (4, 'First show in the canyon'), (5, 'Watching with my sister')]): await api(p, '/api/live', {'a': 'rules', 'slug': SL, 'pass': F[n][1]}); r = await api(p, '/api/live', {'a': 'send', 'slug': SL, 'pass': F[n][1], 'text': t, 'msg': t, 'ok': True, 'agree': True}); r.get('error') and print(r)
        await asyncio.sleep(5); await grab(a, 't_room'); print(await a.evaluate(BTN)); print(ERR[:4]); await b.close()
asyncio.run(main())
