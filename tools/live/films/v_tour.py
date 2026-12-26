from vr import *
R = {'temple': [(0, .5, 3.2, 7, 0, 6.2, -20, 1.02), (1.95, 0, 3.6, 4.8, 0, 6.6, -20, .96)], 'skyline': [(0, -.5, 3.2, 6.6, 0, 6, -20, 1.04), (1.95, .1, 3.6, 4.4, 0, 6.5, -20, .98)]}
async def main():
    for k in sys.argv[1:] or R: await film(k, k, 1.95, R[k], pre=9, hype=.85)
asyncio.run(main())
