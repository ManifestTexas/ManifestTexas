"""The sample photos' rooms, with today's crowd: python3 night3.py -> /tmp/night3/NAME.jpg (posts 864x1080) and /tmp/night2/ROOM.jpg (behind the portraits)"""
import asyncio, os, shutil, sys
sys.path.insert(0, '/home/claude/manifesttexas/tools/live/films')
from vr import *
V = open('/home/claude/soc/visual.js').read()
P = {'a3': ('temple', 'keys', (0, 1.95, 7.5, 0, 5.2, -20, 1.2)), 'a4': ('crystal', 'gems', (3.2, 2.1, 9, -.4, 6, -20, 1.22)), 'b2': ('bass', 'pulse', (-1.4, 2.0, 5.6, .4, 4.2, -14, 1.15)), 'j2': ('canyon', 'sun', (0, 5.6, 11, 0, 4.4, -20, 1.12)), 'l2': ('neon', 'gems', (2.4, 2.05, 6.4, -.6, 7, -20, 1.18)), 'm2': ('cyber', 'grid', (-.6, 2.0, 5.4, 0, 5.2, -14, 1.2)), 'm3': ('cyber', 'grid', (-6, 6.4, 9, 0, 3.4, -14, 1.12)), 'n2': ('club', 'keys', (0, 5.4, 8, 0, 4.4, -14, 1.2)), 't1': ('sun', 'sun', (.5, 2.05, 5.2, 0, 4.4, -14, 1.15)), 't3': ('sun', 'sun', (0, 7.2, 11, 0, 3.2, -14, 1.08))}
R = {'cyber': 'grid', 'crystal': 'gems', 'canyon': 'sun', 'sun': 'sun', 'bass': 'pulse', 'skyline': 'wave', 'club': 'keys', 'neon': 'gems'}
async def one(n, st, vis, cam, size, out):
    if os.path.exists(out) and '-f' not in sys.argv: return
    s = "{ %s; const q = window.__visual('%s'), g = __w.getContext('2d'); __w.draw = () => { g.globalCompositeOperation = 'source-over'; g.drawImage(q, 0, 0, __w.width, __w.height) }; __w.draw(0) }" % (V, vis)
    await film('soc_' + n, st, .04, [(0, *cam)], size=size, pre=8, hype=1., only=[0], setup=s, q=.95); shutil.copy(f'{SH}/vr_soc_{n}/f0000.jpg', out)
async def main():
    os.makedirs('/tmp/night3', exist_ok=True); os.makedirs('/tmp/night2n', exist_ok=True)
    for n, (st, vis, cam) in P.items(): await one(n, st, vis, cam, (864, 1080), f'/tmp/night3/{n}.jpg')
    for st, vis in ([] if 'posts' in sys.argv else R.items()): await one('bk_' + st, st, vis, (0, 2.5, 6.5, 0, 4.6, -14, 1.02), SZ, f'/tmp/night2n/{st}.jpg')
from PIL import Image
SZ = Image.open('/tmp/night2/sun.jpg').size
asyncio.run(main())
