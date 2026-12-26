"""The site filmed live: the page's own clock, animations and scrolling are stepped one film frame at a time, so what you see is the real page moving at real speed.
   await rec(g, 'name', 2.8, [(t, 'tap', sel), (t, 'type', sel, 'text', secs), (t, 'scroll', y or sel, secs), (t, 'js', code), (t, 'do', async_fn)])   -> live/name/0000.jpg ... and live/name.json (where the taps were)"""
from cap import *
LV = '/home/claude/manifesttexas/tools/live/films/live'; os.makedirs(LV, exist_ok=True)
STEP = """(dt) => { for (const a of document.getAnimations()) { try { if (a.__c === undefined) { a.__c = +a.currentTime || 0; a.pause() } else a.__c += dt; const T = a.effect ? a.effect.getComputedTiming() : null, end = T ? T.endTime : Infinity; if (a.__c >= end) { a.currentTime = end; a.finish() } else a.currentTime = a.__c } catch {} } }"""
async def live(p, b, tag, passes=None, w=390, h=790, k=3, **kw):   # a phone whose clock I hold
    g = await page(await ctx(b, w, h, k, passes=passes, **kw), tag); await g.clock.install(); await g.add_init_script("addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '::-webkit-scrollbar{display:none}*{caret-color:transparent!important;scroll-behavior:auto!important}.so-hint,.toast,.st-s,.st-t,.st-w{display:none!important}'; document.head.append(s); const R = [['Vulcan Gas Co', 'Velvet Room'], ['Venue in Austin, TX', 'Venue in Marfa, TX'], ['KLERGY', 'KORA'], ['Big Tex Laughs', 'Back Room Laughs'], ['Real channels', 'Channels']], go = () => { for (const e of document.querySelectorAll('p,div,span,i,b,small')) if (e.children.length < 3 && /^\\s*Tap to go on/.test(e.textContent)) e.style.visibility = 'hidden'; const w = document.createTreeWalker(document.body, 4); while (w.nextNode()) for (const [a, b] of R) if (w.currentNode.data.includes(a)) w.currentNode.data = w.currentNode.data.replaceAll(a, b) }; go(); new MutationObserver(go).observe(document.body, { childList: true, subtree: true, characterData: true }) })"); return g
CTR = "s => { const e = typeof s === 'string' ? [...document.querySelectorAll(s)].find(x => x.offsetParent) || document.querySelector(s) : s; if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)] }"
async def where(g, s): return await (g.locator(s[2:]).last.evaluate(CTR) if s.startswith('T:') else g.evaluate(CTR, s))
SC = "(() => { const L = [...document.querySelectorAll('*')].filter(e => e.scrollHeight > e.clientHeight + 200 && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.clientHeight > 300 && e.offsetParent); return window.__sc = L.pop() || document.scrollingElement })()"
async def rec(g, name, sec, acts=(), fps=30, clip=None, hold=True):
    import shutil, time; d = f'{LV}/{name}'; shutil.rmtree(d, ignore_errors=True); os.makedirs(d); dt = 1000 / fps; taps = []; J = []; n = round(sec * fps); t0 = time.time()
    if hold: now = await g.evaluate('Date.now()'); await g.clock.pause_at((now + 60) / 1000)
    for a in acts:
        t, k = a[0], a[1]
        if k == 'tap': J.append((t, 'mark', a[2])); J.append((t + .10, 'click', a[2]))
        elif k == 'type': m = len(a[3]); J += [(t + a[4] * i / m, 'val', a[2], a[3][:i + 1]) for i in range(m)]
        elif k == 'scroll': J.append((t, 'sc0', a[2], a[3]))
        else: J.append(a)
    J.sort(key=lambda x: x[0]); S = None; acc = 0
    for i in range(n):
        t = i / fps
        while J and J[0][0] <= t + 1e-6:
            a = J.pop(0); k = a[1]
            if k == 'mark': c = await where(g, a[2]); taps.append([a[0], *c]) if c else print(name, 'nothing to tap:', a[2])
            elif k == 'click': (await g.locator(a[2][2:]).last.evaluate('e => e.click()')) if a[2].startswith('T:') else await g.evaluate("s => { const e = [...document.querySelectorAll(s)].find(x => x.offsetParent) || document.querySelector(s); e && e.click() }", a[2])
            elif k == 'val': await g.evaluate("([s, v]) => { const e = [...document.querySelectorAll(s)].find(x => x.offsetParent) || document.querySelector(s); if (!e) return; const P = Object.getOwnPropertyDescriptor(e.constructor.prototype, 'value'); P.set.call(e, v); e.dispatchEvent(new Event('input', { bubbles: true })) }", [a[2], a[3]])
            elif k == 'sc0': await g.evaluate(SC + ';0'); y0 = await g.evaluate('__sc.scrollTop'); y1 = a[2] if not isinstance(a[2], str) else y0 + (await where(g, a[2]))[1] - 260; S = (a[0], a[3], y0, y1)
            elif k == 'js': await g.evaluate(a[2])
            elif k == 'do': await a[2]()
        if S: u = min(1, max(0, (t - S[0]) / S[1])); e = u * u * (3 - 2 * u); await g.evaluate('y => { __sc.scrollTop = y }', S[2] + (S[3] - S[2]) * e); S = None if u >= 1 else S
        acc += dt; k = int(acc); acc -= k; await g.clock.run_for(k); await g.evaluate(STEP, dt); await g.screenshot(path=f'{d}/{i:04}.jpg', type='jpeg', quality=90, animations='allow', **({'clip': clip} if clip else {}))
    json.dump({'n': n, 'taps': taps}, open(f'{LV}/{name}.json', 'w')); hold and await g.clock.resume(); print(name, n, 'frames', round(time.time() - t0, 1), 's', taps, flush=True)
async def show_(name, k=6):   # a strip to look at
    from PIL import Image; F = sorted(os.listdir(f'{LV}/{name}')); I = [Image.open(f'{LV}/{name}/{F[int(i * (len(F) - 1) / (k - 1))]}').convert('RGB') for i in range(k)]; w = 230; I = [i.resize((w, i.height * w // i.width)) for i in I]; S = Image.new('RGB', (sum(i.width + 6 for i in I), I[0].height)); x = 0
    for i in I: S.paste(i, (x, 0)); x += i.width + 6
    S.save(f'/home/claude/manifesttexas/tools/live/films/tmp/{name}.jpg', quality=85)
