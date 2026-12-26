from cap import *
N = night('lead')
async def main():
    async with async_playwright() as p:
        b = await launch(p, 'chrome'); g = await phone(p, b, 'bk'); await g.goto(B + '/book'); await asyncio.sleep(3); await grab(g, 'k_page')
        await g.evaluate("[...document.querySelectorAll('input[name=pkg]')][1].click()"); await asyncio.sleep(.6); await grab(g, 'k_club'); await g.evaluate('scrollTo(0, 0)')
        for n, v in (('date', '2027-02-20'), ('venue', 'The Blue Door'), ('city', 'Marfa, TX'), ('cap', '300'), ('tix', '$25'), ('acts', 'Paloma Reyes, 9 PM'), ('name', 'Inez'), ('email', 'inez.film@example.com')): await g.fill(f'form [name={n}]', v)
        await g.evaluate('document.activeElement.blur()'); await asyncio.sleep(.6); await tall(g, 'k_form'); print(await g.evaluate("[['date', document.querySelector('[name=date]')], ['send', [...document.querySelectorAll('button')].find(e => /send booking/i.test(e.textContent))]].map(([k, e]) => [k, Math.round(e.getBoundingClientRect().y + scrollY)])"))
        await g.click('button:has-text("Send booking request")'); await asyncio.sleep(2.5); await grab(g, 'k_sent')
        c = await ctx(b, 540, 960, 2); s = await page(c, 'screen'); L = lambda **d: api(p, '/api/lesson', {'id': N['id'], **d}, N['admin'])
        for i, (n, ct, la, lo) in enumerate([('Ruth', 'Lubbock', 33.58, -101.85), ('Andre', 'Houston', 29.76, -95.37), ('Mei', 'El Paso', 31.76, -106.48), ('Gus', 'San Antonio', 29.42, -98.49)]):
            r = await p.request.new_context(); await r.post(B + '/api/live', data={'a': 'beat', 'slug': N['slug'], 'pass': N['fans'][i]['pass'], 'device': f'nightphone{i}', 'name': n, 'city': ct}, headers={'x-real-ip': f'10.1.1.{i}', 'x-vercel-ip-city': ct.replace(' ', '%20'), 'x-vercel-ip-country': 'US', 'x-vercel-ip-country-region': 'TX', 'x-vercel-ip-latitude': str(la), 'x-vercel-ip-longitude': str(lo)})
            await r.post(B + '/api/live', data={'a': 'rules', 'slug': N['slug'], 'pass': N['fans'][i]['pass']}); await r.post(B + '/api/live', data={'a': 'send', 'slug': N['slug'], 'pass': N['fans'][i]['pass'], 'name': n, 'text': ('Hello from Lubbock', 'Loud and clear in Houston', 'El Paso is here', 'Save me a spot')[i]})
        r = await api(p, '/api/admin', {'a': 'control', 'id': N['id']}, N['admin']); u = r.get('screenUrl') or (r.get('links') or {}).get('screenUrl'); await s.goto(B + u); await asyncio.sleep(9); await s.screenshot(path=f'{SH}/k_screen_up.jpg', type='jpeg', quality=94); await s.set_viewport_size({'width': 1280, 'height': 720}); await asyncio.sleep(3)
        await s.evaluate("(() => { const w = document.createTreeWalker(document.body, 4); while (w.nextNode()) w.currentNode.data = w.currentNode.data.replace('127.0.0.1:8900', 'manifesttexaslive.com'); [...document.querySelectorAll('button')].forEach(b => b.style.visibility = 'hidden') })()"); await s.evaluate("import('/assets/qr.js').then(q => { const e = document.querySelector('#spot .qr'); if (e) e.innerHTML = q.qrSvg('https://manifesttexaslive.com', { fg: '#0b0906', bg: '#f1e6cc', margin: 2 }) })"); await asyncio.sleep(.5); await s.screenshot(path=f'{SH}/k_screen.jpg', type='jpeg', quality=94); print(ERR[:4]); await b.close()
asyncio.run(main())
import cv2, numpy as np
im = cv2.resize(cv2.imread(f'{SH}/k_screen.jpg'), (960, 540), interpolation=cv2.INTER_AREA); c = np.zeros((1920, 1080, 3), np.uint8); y = 700; g = np.zeros((1920, 1080), np.float32); g[y - 6:y + 546, 54:1026] = 1; g = cv2.GaussianBlur(g, (0, 0), 70) * .34
c[:] = np.clip(np.dstack([g * v for v in (70, 120, 160)]), 0, 255); cv2.rectangle(c, (56, y - 4), (1023, y + 543), (120, 185, 217), 3, cv2.LINE_AA); c[y:y + 540, 60:1020] = im
for k in range(150): a = .20 * (1 - k / 150) ** 2; c[y + 560 + k, 60:1020] = np.clip(c[y + 560 + k, 60:1020] + im[539 - k] * a, 0, 255)
cv2.imwrite(f'{SH}/k_wall.jpg', c, [1, 95])
