from room import *
P=(864,1536); K=[(0,0,2.6,7.4,0,6.35,-20,.985),(6.4,0,2.6,5.2,0,5.95,-20,.95)]
SC="{ n: 'Mix #3', js: [{ n: 'Judge 1', v: 9 }, { n: 'Judge 2', v: 8 }, { n: 'Judge 3', v: 9 }, { n: 'Judge 4', v: 10 }], crowd: 8.6, total: 8.8, rank: 1, of: 3 }"
async def m():
    await shoot('open','crystal',6.0,K,size=P)
    await shoot('flip','crystal',6.0,[(0,0,2.6,5.2,0,5.95,-20,.95),(6,0,2.6,4.6,0,5.9,-20,.945)],size=P,on=2.0)
    await shoot('jwide','judges',4.2,[(0,-4.6,2.7,3.6,-3.6,3.3,-10,.86),(4.2,-.6,2.7,3.6,-.4,3.3,-10,.86)],size=P,each="const N = window.__nz || (window.__nz = 1)")
    await shoot('jscore','judges',11.2,[(0,0,3.2,.2,0,3.95,-10,.95),(7,0,3.3,-2.6,0,4.0,-10,.9),(11.2,0,3.3,-3.0,0,4.0,-10,.9)],size=P,setup='window.__sd=0',
      each="if (!window.__sd && v >= .9) { window.__sd = 1; __vrScores.show("+SC+"); __vrScores.SC.end = 1e9 } if (window.__sd === 1 && v >= 7.3) { window.__sd = 2; __vrScores.win({ n: 'Static Bloom', c: 'Frost Line' }); __vrScores.SC.end = 1e9 }")
asyncio.run(m())
