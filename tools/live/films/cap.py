"""Pictures of the site for the films, from my private copy (8900): a phone of 390 x 790 at three times the pixels.
   await grab(g, 'name')            one picture        await tall(g, 'name')     the whole page
   await anim(g, 'name', 2.4)       the page's own CSS animations, stepped frame by frame (30 a second)"""
import sys, os; sys.path.insert(0, '/home/claude/evo/beta/bin')
from kit import *
SH = '/home/claude/evo/films/shot'
async def phone(p, b, tag, passes=None, **k):
    g = await page(await ctx(b, 390, 790, 3, passes=passes, **k), tag); await g.add_init_script("addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '::-webkit-scrollbar{display:none}.toast{display:none!important}'; document.head.append(s) })"); return g
async def grab(g, n): await g.screenshot(path=f'{SH}/{n}.jpg', type='jpeg', quality=93, animations='allow'); return f'{n}.jpg'
async def tall(g, n): await g.evaluate("scrollTo(0, 0); [...document.querySelectorAll('body *')].filter(e => getComputedStyle(e).position === 'fixed' && e.getBoundingClientRect().bottom >= innerHeight - 1 && e.getBoundingClientRect().height < 120).forEach(e => { e.dataset.hid = 1; e.style.visibility = 'hidden' })"); await asyncio.sleep(.5); await g.screenshot(path=f'{SH}/{n}.jpg', type='jpeg', quality=93, full_page=True); await g.evaluate("document.querySelectorAll('[data-hid]').forEach(e => { e.style.visibility = ''; delete e.dataset.hid })"); return f'{n}.jpg'
async def anim(g, n, sec, sel='*'):
    o = []; await g.evaluate("s => { window.__A = document.getAnimations().filter(a => !a.effect || !a.effect.target || a.effect.target.closest(s) || a.effect.target.matches(s)); __A.forEach(a => a.pause()) }", sel)
    for i in range(int(sec * 30)): await g.evaluate("t => __A.forEach(a => { try { a.currentTime = t } catch {} })", i * 1000 / 30); await g.screenshot(path=f'{SH}/{n}_{i:03}.jpg', type='jpeg', quality=90, animations='allow'); o.append(f'{n}_{i:03}.jpg')
    await g.evaluate("__A.forEach(a => a.play())"); return o
