"""The recap's own track, made from nothing: 174 BPM. Four half-time bars, a two-bar climb, half a beat of nothing, then the drop.
   python3 recapbeat.py OUT.wav      BAR = 1.3793 s"""
import sys; sys.path.insert(0, '/home/claude/manifesttexas/tools/live')
from beats import *
import beats as Z
BPM = 140 if 'film' in sys.argv else 174; b = 60 / BPM; BAR = 4 * b; DROP, END, BARS = 6, 28, 31
def boom(L=2.4): t = T(L); f = 38 + 60 * np.exp(-t / .06); return soft(np.tanh(np.sin(2 * np.pi * np.cumsum(f) / SR) * 1.5) * np.exp(-t / .7), .006, .3)
def wash(L=2.2, lo=700, hi=9000, k=.55): t = T(L); return soft(lp(hp(R.normal(size=len(t)), lo), hi) * np.exp(-t / k) * .22, .008, .4)
def back(L=1.2): return soft(wash(L, 900, 8000, .4)[::-1] * 1.1, .2, .012)   # a cymbal played backwards, into the hit
def bigsnare(): t = T(.42); body = np.sin(2 * np.pi * (178 + 70 * np.exp(-t / .018)) * t) * np.exp(-t / .09) * .8; nz = lp(hp(R.normal(size=len(t)), 1100), 7600) * np.exp(-t / .13) * .34; return soft(np.tanh((body + nz) * 1.3) * .8, .003, .12)
def punch(): t = T(.30); f = 54 + 140 * np.exp(-t / .016) + 24 * np.exp(-t / .07); return soft(np.tanh(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .12) * 1.8) * .85, .003, .08)
def reese(m, L, wob=1.5, lo=260, hi=1500, seed=0):   # two saws leaning on each other, a filter that opens and closes, a clean sub under it
    y = saw(hz(m), L, 26, 26) + .7 * saw(hz(m) * 1.003, L, 14, 22); t = np.arange(len(y)) / SR; w = (.5 - .5 * np.cos(2 * np.pi * t / b * wob)) ** 1.4; bands = [lp(y, lo), lp(y, lo * 2.4), lp(y, hi)]; z = bands[0] * np.clip(1 - 2 * w, 0, 1) + bands[1] * (1 - np.abs(2 * w - 1)) + bands[2] * np.clip(2 * w - 1, 0, 1); return np.tanh(z * 2.1) * .62 * adsr(len(y), .008, .4, .85, .04)
def sub(m, L): t = T(L); return np.sin(2 * np.pi * hz(m) * t) * adsr(len(t), .01, .5, .9, .05)
def rave(ms, L=.34, fc=3200): return chord(ms, L, fc, 16, .008, .16, .3, .1)
def riser(L):
    t = T(L); u = t / L; nz = R.normal(size=len(t)); o = np.zeros(len(t)); k = 24; h = len(t) // k
    for i in range(k): q = hp(nz, 300 + 5200 * (i / k) ** 2); w = np.clip(1 - np.abs(np.arange(len(t)) - (i + .5) * h) / h, 0, 1); o += lp(q, 9500) * w
    f = 110 * 2 ** (2.2 * u ** 1.6); s = sum(np.sin(2 * np.pi * np.cumsum(f * c) / SR + p) for c, p in ((1, 0), (1.006, 1), (2.01, 2), (2.99, .4))) / 4; return soft((o * .17 + s * .16) * u ** 1.7, .05, .012)
def make():
    M = Mix(BARS * BAR + 1.6); root = [29, 29, 32, 27]; pads = [[53, 60, 63, 67], [53, 60, 63, 68], [56, 60, 63, 67], [55, 58, 63, 65]]; hits, sn = [], []
    for i in range(4):   # one hit a bar, half-time under it
        t = i * BAR; M.put('boom', t, boom(), .9); M.put('fx', t, wash(2.4, 900, 8000, .5), .8); M.put('kick', t, punch(), .8); M.put('snare', t + 2 * b, bigsnare(), .62); M.put('kick', t + 2.75 * b, punch(), .45)
        M.put('pad', t, chord([m + 12 for m in pads[i % 4]], BAR + .4, 900 + 500 * i, 15, .05, 2, .8, .3), .9); M.put('sub', t, sub(root[i % 4] + 12, 1.6 * b), .6)
        for z in range(16): M.put('hat', t + z * b / 4, hat(), (.42, .16, .28, .2)[z % 4] * (.4 + .2 * i), .3 * np.sin(z * 2.1))
        for q, m in ((0, 0), (.75, 1), (1.5, 2), (2.25, 3), (3, 2), (3.5, 1)): M.put('bell', t + q * b, keys(pads[i % 4][m] + 24, .5, 1.6), .22 + .05 * i, .4 * (-1) ** m)
        if i: M.put('fx', t - 1.0, back(1.0), .8)
    t = 4 * BAR; M.put('rise', t, riser(2 * BAR - .55 * b), 1.0); M.put('pad', t, chord([m + 12 for m in pads[2]], 2 * BAR - .6 * b, 2600, 16, .1, 3, .9, .1), .8); M.put('boom', t, boom(1.6), .6)
    q = 0.
    while q < 7.35: st = .5 if q < 4 else .25 if q < 6 else .125; M.put('roll', t + q * b, snare(), .22 + .5 * (q / 7.4) ** 1.5); q += st   # the climb
    d0 = DROP * BAR; M.put('boom', d0, boom(), 1); M.put('fx', d0, wash(3, 600, 9500, .8), 1.2)
    for i in range(DROP, END):
        t = i * BAR; k = i - DROP; r = root[(k // 2) % 4]; fill = k % 4 == 3; two = k >= 12
        for q in (0, 2.5) + ((1.5,) if k % 2 and two else ()) + ((3.25,) if fill else ()): hits.append(t + q * b); M.put('kick', t + q * b, punch(), 1)
        for q in (1, 3): sn.append(t + q * b); M.put('snare', t + q * b, bigsnare(), 1)
        for q in (1.75, 2.25, 3.75) + ((3.5, 3.625, 3.875) if fill else ()): M.put('ghost', t + q * b, snare(), .20 + .12 * R.random())
        for z in range(16): M.put('hat', t + z * b / 4, hat(z % 8 == 6), (.5, .14, .34, .2)[z % 4], .25 * (-1) ** z)
        if k % 4 == 0 and k: M.put('fx', t, wash(2.2, 1200, 9500, .5), .9); M.put('fx', t - .9, back(.9), .7)
        P = [((0, 1.4, 1.5, 0), (1.5, .95, 3, 0), (2.5, 1.45, 1.5, 0)), ((0, .7, 3, 0), (.75, .7, 3, 0), (1.5, .95, 1.5, 3), (2.5, .7, 3, 0), (3.25, .7, 6, -2))][k % 2] if not two else [((0, .45, 2, 0), (.5, .45, 2, 0), (1.25, 1.2, 3, 0), (2.5, .45, 2, 7), (3, .95, 6, 0)), ((0, 1.2, 1.5, 0), (1.5, .45, 2, 12), (2, .45, 2, 10), (2.5, 1.45, 3, 0))][k % 2]
        for q, d, w, o in P: M.put('bass', t + q * b, reese(r + 12 + o, d * b, w, 260, 1500 if not two else 2300), .62); M.put('sub', t + q * b, sub(r + 12 + (o if o < 5 else o - 12), d * b), .62)
        if k % 2 == 0: M.put('pad', t, chord([m + 12 for m in pads[(k // 2) % 4]], 2 * BAR + .2, 2000 + 60 * k, 14, .2, 2, .8, .4), .55)
        for q in ((0, 1.5) if k % 4 != 3 else (0, .75, 1.5, 2.75, 3.5)) if two or k % 4 in (0, 3) else (): M.put('stab', t + q * b, rave([m + 12 for m in pads[(k // 2) % 4]]), .8, .2 * (-1) ** int(q))
    t = END * BAR; M.put('boom', t, boom(3.0), 1.1); M.put('fx', t, wash(4, 500, 9000, 1.1), 1.2); M.put('kick', t, punch(), 1); M.put('snare', t, bigsnare(), .6); M.put('pad', t, chord([m + 12 for m in pads[0]], 3 * BAR + 1.2, 2200, 16, .02, 3, .7, 2.6), 1.1); M.put('sub', t, sub(41, 2.2 * BAR), .5)
    for j, m in enumerate((3, 2, 1, 0, 1, 2, 3, 3)): M.put('bell', t + j * b * 1.5, keys(pads[0][m] + 24, 1.2, 1.4), .3 - .025 * j, .4 * (-1) ** j)
    M.duck('bass', hits, .72, .06); M.duck('sub', hits, .6, .05); M.duck('pad', hits + sn, .5, .12); M.duck('stab', hits, .3, .08)
    M.b['snare'] = room(M.b['snare'], .9, .16); M.b['pad'] = room(M.b['pad'], 2.4, .4); M.b['bell'] = room(M.b['bell'], 2.4, .5); M.b['stab'] = room(M.b['stab'], 1.4, .3); M.b['fx'] = room(M.b['fx'], 2., .25); M.b['ghost'] = room(M.b['ghost'], .5, .12)
    return M.out({'kick': 1.0, 'snare': .92, 'ghost': .8, 'hat': .5, 'bass': .62, 'sub': .55, 'pad': .40, 'bell': .8, 'stab': .75, 'fx': .7, 'boom': .8, 'rise': 1.0, 'roll': .8})
def film():   # the same instruments, laid under the recap film shot for shot (140 BPM, 102 beats, the drop on beat 20, a hole every eight beats)
    M = Mix(104 * b); at = lambda q: q * b; root = [29, 29, 32, 27]; pads = [[53, 60, 63, 67], [53, 60, 63, 68], [56, 60, 63, 67], [55, 58, 63, 65]]; hits, sn = [], []
    for i in range(3):
        q0 = i * 4; M.put('boom', at(q0), boom(), .9); M.put('fx', at(q0), wash(2.4, 900, 8000, .5), .7); M.put('pad', at(q0), chord([m + 12 for m in pads[i]], BAR + .3, 900 + 500 * i, 15, .05, 2, .8, .3), .9); M.put('sub', at(q0), sub(root[i] + 12, 1.6 * b), .6)
        for z in range(16): M.put('hat', at(q0 + z / 4), hat(), (.42, .16, .28, .2)[z % 4] * (.4 + .2 * i), .3 * np.sin(z * 2.1))
        for q, m in ((0, 0), (.75, 1), (1.5, 2), (2.25, 3), (3, 2), (3.5, 1)): M.put('bell', at(q0 + q), keys(pads[i][m] + 24, .5, 1.6), .22 + .05 * i, .4 * (-1) ** m)
    for q in range(4, 16): M.put('kick', at(q), punch(), .7)
    M.put('rise', at(8), riser(8 * b), .9); q = 10.
    while q < 15.9: st = .5 if q < 12 else .25 if q < 14 else .125; M.put('roll', at(q), snare(), .15 + .5 * ((q - 10) / 6) ** 1.5); q += st
    M.put('boom', at(16), boom(1.4), .5)
    for j, q in enumerate((16, 16.75, 17.5, 18.25, 19)): M.put('bell', at(q), keys(pads[2][j % 4] + 24, .9, 1.5), .34, .3 * (-1) ** j)
    M.put('snare', at(19.5), bigsnare(), .6); M.put('boom', at(20), boom(), 1); M.put('fx', at(20), wash(3, 600, 9500, .8), 1.1)
    for c in range(8):   # each cell: four beats of weight, one of nothing, then four hits
        q0 = 20 + 8 * c; r = root[c // 2 % 4]; last = c == 7
        for q in (0, 1.5, 2.5): hits.append(at(q0 + q)); M.put('kick', at(q0 + q), punch(), 1)
        for q in (1, 3): sn.append(at(q0 + q)); M.put('snare', at(q0 + q), bigsnare(), 1)
        for z in range(15): M.put('hat', at(q0 + z / 4), hat(z == 14), (.5, .14, .34, .2)[z % 4], .25 * (-1) ** z)
        for q in (1.75, 2.25): M.put('ghost', at(q0 + q), snare(), .24)
        for q, d, w in ((0, 1.45, 2), (1.5, .95, 3), (2.5, 1.4, 3)): M.put('bass', at(q0 + q), reese(r + 12, d * b, w, 260, 1700 + 80 * c), .62); M.put('sub', at(q0 + q), sub(r + 12, d * b), .62)
        M.put('pad', at(q0), chord([m + 12 for m in pads[c // 2 % 4]], 3.9 * b, 2200, 14, .03, 2, .8, .12), .5); M.put('bell', at(q0 + 4), keys(pads[c // 2 % 4][c % 4] + 24, .8, 1.5), .3)
        for q, o in ((5, 0), (5.5, 7), (6, 10), (7, 12)): g = .5 if last else 1; hits.append(at(q0 + q)); M.put('kick', at(q0 + q), punch(), g); M.put('stab', at(q0 + q), rave([m + 12 for m in pads[c // 2 % 4]], .3), .95 * g); M.put('bass', at(q0 + q), reese(r + 12 + (o if o < 11 else 0), .42 * b if q == 5 else .8 * b, 4, 300, 2300), .6 * g); M.put('sub', at(q0 + q), sub(r + 12, .42 * b), .5 * g)
        if not last: M.put('snare', at(q0 + 7), bigsnare(), .9); M.put('fx', at(q0 + 7.1), back(.88 * b), .5)
    M.put('fx', at(84), wash(2.6, 700, 9500, .7), 1)
    for i in range(2):
        q0 = 84 + 4 * i; r = root[2 + i]
        for q in range(4): hits.append(at(q0 + q)); M.put('kick', at(q0 + q), punch(), .95); M.put('hat', at(q0 + q + .5), hat(True), .5); q % 2 and M.put('snare', at(q0 + q), bigsnare(), .8); M.put('bass', at(q0 + q + .5), reese(r + 12, .45 * b, 2), .6); M.put('stab', at(q0 + q), rave([m + 12 for m in pads[2 + i]], .25), .6)
    t = at(92); M.put('boom', t, boom(3.0), 1.1); M.put('fx', t, wash(3.6, 500, 9000, 1.1), 1.2); M.put('kick', t, punch(), 1); M.put('pad', t, chord([m + 12 for m in pads[0]], 4.6, 2200, 16, .02, 3, .7, 2.6), 1.1); M.put('sub', t, sub(41, 2.6), .5)
    for j, m in enumerate((3, 2, 1, 0, 1, 2, 3)): M.put('bell', t + j * b * 1.5, keys(pads[0][m] + 24, 1.2, 1.4), .3 - .03 * j, .4 * (-1) ** j)
    M.duck('bass', hits, .6, .05); M.duck('sub', hits, .5, .05); M.duck('pad', hits + sn, .5, .12); M.b['snare'] = room(M.b['snare'], .9, .16); M.b['pad'] = room(M.b['pad'], 1.2, .25); M.b['bell'] = room(M.b['bell'], 2.4, .5); M.b['stab'] = room(M.b['stab'], 1.0, .2); M.b['fx'] = room(M.b['fx'], 2., .25); M.b['ghost'] = room(M.b['ghost'], .5, .12)
    return M.out({'kick': 1.0, 'snare': .92, 'ghost': .8, 'hat': .5, 'bass': .62, 'sub': .55, 'pad': .40, 'bell': .8, 'stab': .8, 'fx': .7, 'boom': .8, 'rise': 1.0, 'roll': .8})
if __name__ == '__main__':
    if 'film' in sys.argv: DROP = 5
    y = film() if 'film' in sys.argv else make(); g = int(DROP * BAR * SR); k = int(.45 * b * SR); y[g - k:g - int(.006 * SR)] *= np.linspace(1, 0, k - int(.006 * SR))[:, None] ** 3   # the breath before the drop
    f = rfftfreq(len(y), 1 / SR); eq = 10 ** (np.interp(np.log2(np.maximum(f, 20)), np.log2([20, 70, 150, 300, 700, 1400, 3000, 7000, 12000]), [0, -1.5, -1.5, 1, 2.5, 5.5, 5, 4.5, 5]) / 20)   # forward enough for a phone's speaker
    y = np.stack([irfft(rfft(y[:, c]) * eq, len(y)) for c in (0, 1)], 1); y = y / np.percentile(np.abs(y), 99.9); y = np.where(np.abs(y) > .72, np.sign(y) * (.72 + .28 * np.tanh((np.abs(y) - .72) / .28)), y) * .9
    e = int(1.4 * SR); y[-e:] *= np.linspace(1, 0, e)[:, None] ** 1.5; w = wave.open(sys.argv[1], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y, -1, 1) * 32767).astype('<i2').tobytes()); w.close(); print(round(len(y) / SR, 2), 's')
