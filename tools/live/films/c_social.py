from cap import *
BTN = "[...document.querySelectorAll('button, a')].filter(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden').map(e => { const r = e.getBoundingClientRect(); return [(e.getAttribute('aria-label') || e.textContent).trim().slice(0, 20), Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)] }).filter(x => x[2] > 0 && x[2] < 790 && x[1] > 0 && x[1] < 390)"
async def main():
    async with async_playwright() as p:
        b = await launch(p, 'chrome'); g = await phone(p, b, 'so'); await g.goto(B + '/friends'); await asyncio.sleep(5); await grab(g, 's_feed'); n = await g.evaluate("(() => { const L = [...document.querySelectorAll('*')].filter(e => e.scrollHeight > e.clientHeight + 200 && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.clientHeight > 300); window.__sc = L[0] || document.scrollingElement; return [L.length, __sc.className, __sc.scrollHeight] })()"); print('scroller', n)
        for i in range(45): u = i / 44; e = u * u * (3 - 2 * u); await g.evaluate("y => { __sc.scrollTop = y }", 640 * e); await grab(g, f's_sc_{i:02}')
        await g.evaluate("__sc.scrollTop = 0"); await asyncio.sleep(.5); print('feed', await g.evaluate(BTN))
        await g.evaluate("[...document.querySelectorAll('button, a')].find(e => e.offsetParent && /Open a story/.test(e.textContent)).click()"); await asyncio.sleep(2); await grab(g, 's_story'); print('story', await g.evaluate(BTN)); await g.keyboard.press('Escape'); await asyncio.sleep(1)
        for t in ('Explore', 'Tonight'): await g.evaluate("t => [...document.querySelectorAll('button, a')].find(e => e.offsetParent && e.textContent.trim() === t)?.click()", t); await asyncio.sleep(2); await grab(g, 's_' + t.lower())
        await g.evaluate("[...document.querySelectorAll('button, a')].find(e => e.offsetParent && e.textContent.trim() === 'Friends')?.click()"); await asyncio.sleep(1.2)
        await g.evaluate("[...document.querySelectorAll('button, a')].find(e => e.offsetParent && /Post one/.test(e.textContent)).click()"); await asyncio.sleep(2); await grab(g, 's_make'); print('make', await g.evaluate(BTN)); print(ERR[:3]); await b.close()
asyncio.run(main())
