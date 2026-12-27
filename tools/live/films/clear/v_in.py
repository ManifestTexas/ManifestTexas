import sys; sys.path.insert(0,'/home/claude/evo/films')
from vr import *
V=open('/home/claude/soc/visual.js').read()
S=lambda k:"{ %s; const q = window.__visual('%s'), g = __w.getContext('2d'); __w.draw = () => { g.globalCompositeOperation = 'source-over'; g.drawImage(q, 0, 0, __w.width, __w.height); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, __w.width, __w.height) }; __w.draw(0) }"%(V,k)
if sys.argv[1]=='t':
    async def m():
        for i,k in enumerate([(0,.3,1.85,6.2,-.4,2.3,-6,.92),(0,-1.2,1.8,4.6,.6,2.5,-8,.95),(0,1.6,1.9,7.4,-.8,2.6,-8,.9)]): await film(f'i{i}','cyber',2,[k],size=(432,768),setup=S('grid'),only=[30],pre=6)
    asyncio.run(m())
else: asyncio.run(film('in','cyber',3.8,eval(sys.argv[2]),size=(864,1536),setup=S('grid'),pre=8))
