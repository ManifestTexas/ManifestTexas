from cap import *
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio', '--use-fake-ui-for-media-stream'])
        c = await b.new_context(viewport={'width': 390, 'height': 790}, device_scale_factor=3, is_mobile=True, has_touch=True); g = await c.new_page()
        async def s(n, w=1.6): await asyncio.sleep(w); await g.screenshot(path=f'{SH}/a_{n}.jpg', type='jpeg', quality=93, timeout=90000); print(n, await g.evaluate("[...document.querySelectorAll('#yb [data-y].on, #yb [aria-pressed=true]')].slice(0,4).map(e => { const r = e.getBoundingClientRect(); return [e.dataset.v || e.dataset.y, Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)] })"))
        await g.goto(B + '/vr?stage=club&vrtest&vrstill&vrq=low'); await g.wait_for_selector('#yRow', timeout=60000); await g.evaluate("document.querySelector('#yRow').click()"); await g.wait_for_selector('#yb canvas', timeout=60000); await s('open', 5)
        print(await g.evaluate("[...document.querySelectorAll('#yb [data-y]')].map(e => { const r = e.getBoundingClientRect(); return [e.dataset.y, e.dataset.v, Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)] }).filter(x => x[2] > 0 && x[2] < 390).slice(0, 40)"))
        F = await g.query_selector_all('.yfc'); await F[5].click(); await s('who1', 2.5); await g.click('[data-y=tab][data-v=hair]'); await s('hair', 2)
        await g.click('[data-y=tab][data-v=fit]'); await s('fit'); await g.click('[data-y=tab][data-v=style]')
        for gr, k in (('fest', 'techno'), ('rap', 'texas'), ('pop', 'y2k')): await g.click(f'[data-y=grp][data-v={gr}]'); await asyncio.sleep(.3); await g.click(f'[data-y=style][data-v={k}]'); await s('st_' + k, 2.5)
        await g.click('[data-y=save]'); await g.wait_for_selector('#yb', state='detached', timeout=60000); await g.evaluate("document.querySelector('#goBtn').click()"); await g.wait_for_selector('#fC', timeout=60000); await asyncio.sleep(2)
        await g.evaluate("document.querySelector('#fC').click()"); await asyncio.sleep(1); print(await g.evaluate("[...document.querySelectorAll('#vrSheet [data-a], #vrSheet button')].map(e => [e.dataset.a || e.dataset.y, e.textContent.trim().slice(0, 24)]).slice(0, 12)")); await s('b_sheet', .5)
        await g.evaluate("(document.querySelector('[data-a=booth]') || [...document.querySelectorAll('#vrSheet button')].find(e => /booth/i.test(e.textContent)))?.click()"); await g.wait_for_selector('#yb canvas', timeout=60000); await s('b_open', 5)
        await g.click('[data-y=back][data-v=snow]'); await s('b_snow', 2.5); await g.click('[data-y=back][data-v=nye]'); await asyncio.sleep(2)
        await g.click('[data-y=go]'); await g.wait_for_selector('.yb-rs img', timeout=90000); await asyncio.sleep(3); await s('b_done', 1)
        print(await g.evaluate("[...document.querySelectorAll('#yb [data-y]')].map(e => { const r = e.getBoundingClientRect(); return [e.dataset.y, e.dataset.v, e.textContent.trim().slice(0, 14), Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)] }).filter(x => x[3] > 0 && x[3] < 390 && x[4] < 790)"))
        for f in ('story', 'all'):
            await g.click(f'[data-y=fmt][data-v={f}]'); await asyncio.sleep(3); d = await g.evaluate("(async () => { const b = await (await fetch(document.querySelector('.yb-rs img').src)).blob(); return new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b) }) })()"); import base64; open(f'{SH}/a_pic_{f}.jpg', 'wb').write(base64.b64decode(d.split(',', 1)[1]))
        await b.close()
asyncio.run(main())
