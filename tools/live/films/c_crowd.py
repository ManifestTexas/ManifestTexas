from cap import *
async def main():
    async with async_playwright() as p:
        b = await launch(p, 'chrome'); g = await phone(p, b, 'cr')
        await g.context.route('**/media/rehearsal-*', lambda r: r.fulfill(status=200, content_type='audio/mp4', path='/home/claude/evo/wt/assets/media/' + r.request.url.split('/')[-1].split('?')[0]))
        await g.goto(B + '/demo/crowd'); await g.wait_for_selector('[data-x=in]'); await asyncio.sleep(1.5); await grab(g, 'd_door'); print(await g.evaluate("(() => { const r = document.querySelector('[data-x=in]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })()"))
        await g.click('[data-x=in]'); await asyncio.sleep(7.5); await grab(g, 'd_vote'); print(await g.evaluate("(() => { const r = document.querySelector('[data-vote]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })()")); await g.click('[data-vote]'); await asyncio.sleep(.5); await grab(g, 'd_voted')
        await g.click('[data-tab=t]'); await asyncio.sleep(9); await grab(g, 'd_chat'); await g.click('[data-tab=c]')
        await g.click('[data-x=skip]'); await asyncio.sleep(.15); await anim(g, 'd_sc', 3.6, 'main'); await asyncio.sleep(3.2); await grab(g, 'd_who'); print(await g.evaluate("document.querySelector('.dn-c').textContent"))
        for _ in range(3): await g.click('[data-x=skip]'); await asyncio.sleep(.5)
        for _ in range(3): await g.click('[data-x=skip]'); await asyncio.sleep(.5)
        await asyncio.sleep(1.2); await grab(g, 'd_win'); print(await g.evaluate("document.querySelector('.dn-c').textContent"), ERR[:3]); await b.close()
asyncio.run(main())
