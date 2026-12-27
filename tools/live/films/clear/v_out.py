import sys; sys.path.insert(0,'/home/claude/evo/films')
from vr import *
V=open('/home/claude/soc/visual.js').read()
S=lambda k:"{ %s; const q = window.__visual('%s'), g = __w.getContext('2d'); __w.draw = () => { g.globalCompositeOperation = 'source-over'; g.drawImage(q, 0, 0, __w.width, __w.height) }; __w.draw(0) }"%(V,k)
if sys.argv[1]=='test':
    async def m():
        await film('o1','sun',6,[(0,0,5.4,11,0,5.6,-20,.72)],size=(1040,585),setup=S('sun'),only=[60],pre=6); await film('o2','canyon',6,[(0,0,5.4,11,0,5.6,-20,.72)],size=(1040,585),setup=S('sun'),only=[60],pre=6); await film('o3','sun',6,[(0,2.6,3.0,8,-.6,5.0,-20,.8)],size=(1040,585),setup=S('sun'),only=[60],pre=6)
    asyncio.run(m())
if sys.argv[1]=='go': asyncio.run(film('out','sun',6,[(0,-1.2,5.2,11.5,.3,5.5,-20,.73),(6,1.2,5.4,10.6,-.3,5.6,-20,.70)],size=(1040,585),setup=S('sun'),pre=8))
