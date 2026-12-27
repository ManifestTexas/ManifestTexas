from room import *
P=(864,1536); K=lambda d:[(0,0,2.6,7.0,0,6.3,-20,.98),(d,0,2.6,5.4,0,5.95,-20,.95)]
A={'a':[('canyon',3.6),('temple',3.6)],'b':[('cyber',3.6)]}
async def m():
    for s,d in A[sys.argv[1]]: await shoot('r_'+s,s,d,K(d),size=P)
    if sys.argv[1]=='b': await shoot('r_crowd','neon',4.6,[(0,-1.6,3.4,-8,-.4,1.6,6,.9),(4.6,1.2,3.1,-7,.4,1.5,6,.86)],size=P)
if sys.argv[1]=='t':
    async def m():
        await shoot('t_n1','neon',2,[(0,-1.6,2.15,-3.2,.4,1.15,6,.86)],size=(432,768),only=[30],pre=4); await shoot('t_n2','neon',2,[(0,0,1.9,5.5,-.6,1.5,-4,.86)],size=(432,768),only=[30],pre=4); await shoot('t_n3','neon',2,[(0,0,3.4,-8,0,1.6,6,.9)],size=(432,768),only=[30],pre=4)
        await shoot('t_n4','canyon',2,[(0,0,2.6,5.4,0,5.95,-20,.95)],size=(432,768),only=[30],pre=4); await shoot('t_n5','temple',2,[(0,0,2.6,5.4,0,5.95,-20,.95)],size=(432,768),only=[30],pre=4); await shoot('t_n6','cyber',2,[(0,0,2.6,5.4,0,5.95,-20,.95)],size=(432,768),only=[30],pre=4)
asyncio.run(m())
