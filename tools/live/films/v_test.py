from vr import *
C = {'skyline': (0,3.4,6,0,6,-20,1.0), 'canyon': (0,3.4,6,0,7,-20,1.0), 'cyber': (0,3.4,4,0,6,-20,1.05), 'crystal': (0,3.4,6,0,6,-20,1.0), 'neon': (0,3,3,0,4,-14,1.0), 'sun': (0,3.4,6,0,6,-20,1.0), 'temple': (0,3.4,6,0,6,-20,1.0), 'under': (0,2.8,3,0,4,-14,1.0)}
async def main():
    for k, m in C.items(): await film('t_' + k, k, 1, [(0, *m)], only=[30], pre=6)
asyncio.run(main())
