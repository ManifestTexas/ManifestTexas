from room import *
P=(864,1536); K=[(0,0,2.6,7.4,0,6.35,-20,.985),(6.4,0,2.6,5.2,0,5.95,-20,.95)]
SC="{ n: 'Mix #3', js: [{ n: 'Judge 1', v: 9 }, { n: 'Judge 2', v: 8 }, { n: 'Judge 3', v: 9 }, { n: 'Judge 4', v: 10 }], crowd: 8.6, total: 8.8, rank: 1, of: 3 }"
async def m():
    await shoot('open','crystal',6.0,K,size=P)
asyncio.run(m())
