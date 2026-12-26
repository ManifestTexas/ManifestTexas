from vr import *
T = sys.argv[1:]; only = [int(x) for x in T] or None
SC = "window.__sd = 0"
EA = "if (!window.__sd && v >= .2) { window.__sd = 1; __vrScores.show({ n: 'Mix #3', js: [{ n: 'Judge 1', v: 9 }, { n: 'Judge 2', v: 8 }, { n: 'Judge 3', v: 9 }, { n: 'Judge 4', v: 10 }], crowd: 8.6, total: 8.8, rank: 1, of: 3 }) }"
asyncio.run(film('chamber', 'judges', 5.2, [(0, 0, 3.0, 2.2, 0, 3.7, -10, .98), (5.2, 0, 3.4, -1.6, 0, 4.0, -10, .86)], each=EA, setup=SC, wall=False, only=only))
