# The picture people see when they share a page: the room, with the gold sign (or a few words) on its screen. card.py OUT.jpg [words]
import asyncio, sys, base64
from playwright.async_api import async_playwright
O = sys.argv[1]; T = sys.argv[2] if len(sys.argv) > 2 else ''; R = sys.argv[3] if len(sys.argv) > 3 else 'club-w1'
u = lambda f, m: f'data:{m};base64,' + base64.b64encode(open(f, 'rb').read()).decode()
S = '/home/claude/manifesttexas/livesite/'
F = sys.argv[4] if len(sys.argv) > 4 else '78'
SCR = {'club-w1': (29.9, 29.5, 27.5, 34), 'judges-w1': (32, 32, 26.8, 34.6)}[R]
W = {'club-w1': 1290, 'judges-w1': 1360}.get(R, 1290)
AR = {'club-w1': '16/9', 'judges-w1': '1600/780'}[R]
inner = f"<h1>{T}</h1>" if T else f"<img class='l' src='{u('/home/claude/gold/out/manifest-gold-1200.png', 'image/png')}'>"
H = f"""<style>@font-face{{font-family:MS;src:url({u(S + 'fonts/manifest-serif.woff2', 'font/woff2')})}}*{{box-sizing:border-box}}body{{margin:0;background:#000;width:1200px;height:630px;overflow:hidden;position:relative}}
.r{{position:absolute;left:50%;top:50%;width:{W}px;aspect-ratio:{AR};transform:translate(-50%,-47%)}}.r>img{{width:100%;height:100%;display:block}}.s{{position:absolute;left:{SCR[0]}%;right:{SCR[1]}%;top:{SCR[2]}%;height:{SCR[3]}%;display:grid;place-items:center;text-align:center}}
.l{{width:88%;filter:drop-shadow(0 0 26px rgba(255,205,120,.55)) drop-shadow(0 0 3px rgba(255,225,160,.5))}}h1{{margin:0;font:400 {F}px/1.02 MS;letter-spacing:.03em;text-transform:uppercase;background:linear-gradient(180deg,#fffaf0 4%,#f3dfae 46%,#dcb974 88%);-webkit-background-clip:text;color:transparent}}
.v{{position:absolute;inset:0;background:radial-gradient(75% 90% at 50% 46%,transparent 55%,rgba(0,0,0,.75))}}</style><div class=r><img src='{u(S + f'img/room/{R}.webp', 'image/webp')}'><div class=s>{inner}</div></div><div class=v></div>"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome'); g = await b.new_page(viewport={'width': 1200, 'height': 630}); await g.set_content(H); await g.evaluate("document.fonts.load('78px MS')"); await asyncio.sleep(.5); await g.screenshot(path=O, type='jpeg', quality=88); await b.close()
asyncio.run(main())
