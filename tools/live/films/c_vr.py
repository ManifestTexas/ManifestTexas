from cap import *
# the VR room as it looks on a phone, with its buttons (one drawn frame, our own light show on the screen)
from vr import WALL
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'])
        for st, cm in (('canyon', None), ('neon', None)):
            c = await b.new_context(viewport={'width': 390, 'height': 790}, device_scale_factor=3, is_mobile=True, has_touch=True); g = await c.new_page()
            await g.goto(B + f'/vr?stage={st}&vrtest&vrstill&vrq=high'); await g.wait_for_selector('#goBtn', timeout=60000); await g.click('#goBtn'); await asyncio.sleep(3)
            await g.add_style_tag(content='.hint,.toast{display:none!important}')
            await g.evaluate(f"() => {{ const V = __vr.V; window.__w = {WALL}; for (let i = 0; i < 160; i++) __vr.tick(5000 + i * .05, .05); __w.draw(3.1); V.video = __w; V.vidFail = false; V.bubbles.length = 0; for (let i = 0; i < 4; i++) {{ V.video = __w; __vr.render((5008 + i * .03) * 1000) }} }}"); await asyncio.sleep(.6)
            await g.screenshot(path=f'{SH}/r_{st}.jpg', type='jpeg', quality=93, timeout=90000); await c.close(); print(st)
        await b.close()
asyncio.run(main())
