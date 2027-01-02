# The wide picture a show's link shows on Facebook and the rest (1200x630): the flyer whole and centered on its own colors, a few gold words either side.
# flyer_card.py FLYER OUT.jpg "LEFT|WORDS" "RIGHT|WORDS"   (| is a line break)
import asyncio, sys, base64
from playwright.async_api import async_playwright
FL, O, L, R = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
u = lambda f, m: f'data:{m};base64,' + base64.b64encode(open(f, 'rb').read()).decode()
S = '/home/claude/manifesttexas/livesite/'; fly = u(FL, 'image/jpeg'); logo = u('/home/claude/gold/out/manifest-gold-1200.png', 'image/png')
side = lambda t: "<div class=p><i></i><h1>" + t.replace('|', '<br>') + f"</h1><i></i><img class=l src='{logo}'></div>"
H = f"""<style>@font-face{{font-family:MS;src:url({u(S + 'fonts/manifest-serif.woff2', 'font/woff2')})}}*{{box-sizing:border-box}}
body{{margin:0;background:#000;width:1200px;height:630px;overflow:hidden;position:relative;display:grid;grid-template-columns:1fr auto 1fr;align-items:center}}
.bg{{position:absolute;inset:-60px;background:url({fly}) center/cover;filter:blur(30px) saturate(1.2) brightness(.55)}}.v{{position:absolute;inset:0;background:radial-gradient(70% 95% at 50% 50%,transparent 40%,rgba(0,0,0,.72))}}
.f{{position:relative;height:590px;border:2px solid #e3c586;outline:1px solid rgba(227,197,134,.55);outline-offset:5px;box-shadow:0 20px 70px rgba(0,0,0,.8);display:block}}
.p{{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;padding:0 18px;text-align:center}}
.p i{{display:block;width:150px;height:1px;background:linear-gradient(90deg,transparent,#e3c586,transparent)}}
h1{{margin:0;font:400 68px/1.04 MS;letter-spacing:.035em;text-transform:uppercase;background:linear-gradient(180deg,#fffaf0 4%,#f3dfae 46%,#dcb974 88%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 2px 10px rgba(0,0,0,.7))}}
.l{{width:170px;margin-top:2px;filter:drop-shadow(0 0 14px rgba(255,205,120,.35))}}</style>
<div class=bg></div><div class=v></div>{side(L)}<img class=f src='{fly}'>{side(R)}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome'); g = await b.new_page(viewport={'width': 1200, 'height': 630}); await g.set_content(H); await g.evaluate("document.fonts.load('60px MS')"); await asyncio.sleep(.6)
        await g.screenshot(path=O, type='jpeg', quality=90); await b.close()
asyncio.run(main())
