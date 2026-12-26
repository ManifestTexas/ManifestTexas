# Our own music, made from nothing (no samples, no songs): short sets for the judges' rehearsal and beds for the promo videos.
#   python3 beats.py house|jungle|trap|velvet OUT.wav
import numpy as np, sys, wave
from numpy.fft import rfft, irfft, rfftfreq
SR = 44100; R = np.random.default_rng(7)
n = lambda s: int(round(s * SR)); T = lambda s: np.arange(n(s)) / SR
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def lp(x, fc, q=.7):   # gentle low-pass by spectrum (whole notes at a time, so no clicks)
    f = rfftfreq(len(x), 1 / SR); return irfft(rfft(x) / np.sqrt(1 + (f / fc) ** 4), len(x))
def hp(x, fc): f = rfftfreq(len(x), 1 / SR); return irfft(rfft(x) * (f / fc) ** 2 / np.sqrt(1 + (f / fc) ** 4), len(x))
def soft(y, a=.004, z=.004):   # nothing starts or stops from one sample to the next: that's a pop on a phone's speaker (Anthony heard it before we did, Dec 26, 2026)
    y = y.copy(); i, k = min(len(y), n(a)), min(len(y), n(z)); y[:i] *= .5 - .5 * np.cos(np.linspace(0, np.pi, i)); y[-k:] *= .5 + .5 * np.cos(np.linspace(0, np.pi, k)); return y
def adsr(L, a=.005, d=.1, s=.6, r=.1):
    a = max(a, .007); t = np.arange(L) / SR; e = (.5 - .5 * np.cos(np.pi * np.minimum(1, t / a))) * (s + (1 - s) * np.exp(-np.maximum(0, t - a) / d)); k = min(L, n(r)); e[-k:] *= np.linspace(1, 0, k) ** 1.5; return e
def saw(f, s, det=0, k=14):   # band-limited, a few detuned voices
    t = T(s); y = 0; V = [0] if not det else [-det, -det * .4, det * .45, det]
    for c in V:
        g = f * 2 ** (c / 1200); ph = R.random() * 6.28; H = int(min(k, SR * .42 / g)); y = y + sum(np.sin(2 * np.pi * g * h * t + ph * h) / h for h in range(1, H + 1))
    return y / len(V) * .6
def kick(p=52, L=.42, drive=1.6): t = T(L); f = p + 105 * np.exp(-t / .024) + 30 * np.exp(-t / .08); y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .17); return soft(np.tanh(y * min(drive, 1.25)) * .95, .005, .06)
def clap():   # three soft hands, no edge on any of them
    t = T(.24); x = hp(lp(R.normal(size=len(t)), 3600), 800); e = sum(np.where(t >= o, (1 - np.exp(-(t - o) / .0022)) * np.exp(-(t - o) / (.012 if o < .02 else .08)), 0) for o in (0, .011, .023)); return soft(x * e * .3, .003, .05)
def snare(): t = T(.24); return soft(np.sin(2 * np.pi * (185 + 45 * np.exp(-t / .025)) * t) * np.exp(-t / .07) * .5 + hp(lp(R.normal(size=len(t)), 4200), 900) * np.exp(-t / .085) * .26, .004, .05)
def hat(o=False): t = T(.28 if o else .07); return soft(lp(hp(R.normal(size=len(t)), 6200), 9500) * (1 - np.exp(-t / .003)) * np.exp(-t / (.09 if o else .018)) * .15, .003, .02)
def rim(): t = T(.08); return soft(np.sin(2 * np.pi * 860 * t) * np.exp(-t / .016) * .16, .004, .02)
def room(x, s=1.6, wet=.2, lo=250, hi=6000):   # a hall
    L = n(s); o = []
    for c in range(2): ir = hp(lp(R.normal(size=L), hi), lo) * np.exp(-np.arange(L) / SR / (s / 4.5)); ir /= np.sqrt((ir ** 2).sum()); N = len(x) + L; o.append(irfft(rfft(x[:, c], N) * rfft(ir, N), N)[:len(x)])
    return x + wet * np.stack(o, 1)
class Mix:
    def __init__(s, sec): s.b = {}; s.L = n(sec)
    def put(s, bus, at, y, g=1, pan=0):
        b = s.b.setdefault(bus, np.zeros((s.L, 2))); i = n(at); y = y[:max(0, s.L - i)]
        if i < s.L and len(y): b[i:i + len(y), 0] += y * g * np.cos((pan + 1) * np.pi / 4) * 1.414; b[i:i + len(y), 1] += y * g * np.sin((pan + 1) * np.pi / 4) * 1.414
    def duck(s, bus, hits, depth=.75, rel=.22):
        e = np.ones(s.L)
        for h in hits: i = n(h); k = min(s.L - i, n(.5)); 
        for h in hits:
            i = n(h); k = min(s.L - i, n(.5))
            if k > 0: e[i:i + k] = np.minimum(e[i:i + k], 1 - depth * np.exp(-np.arange(k) / SR / rel))
        w = np.hanning(n(.016)); e = np.convolve(np.pad(e, len(w), 'edge'), w / w.sum(), 'same')[len(w):-len(w)]   # the dip is a slope, not a step
        s.b[bus] *= e[:, None]
    def out(s, levels):   # the buses, leaned toward the balance of a finished record (so it carries on a phone's speaker too), then a soft ceiling
        y = sum(s.b[k] * g for k, g in levels.items() if k in s.b); L = len(y); f = rfftfreq(L, 1 / SR); Y = [rfft(y[:, c]) for c in (0, 1)]; P = sum(np.abs(q) ** 2 for q in Y)
        edge = np.array([20, 60, 120, 250, 500, 1000, 2000, 4000, 8000, 16000]); want = np.array([-9, -5, -7.5, -9.5, -12, -15, -20, -26, -34.]); e = np.array([P[(f >= u) & (f < v)].sum() for u, v in zip(edge[:-1], edge[1:])])
        for _ in range(2): d = np.clip(want - 10 * np.log10(e / e.sum()), -9, 5); g = 10 ** (np.interp(np.log2(np.maximum(f, 1)), np.log2(np.sqrt(edge[:-1] * edge[1:])), d) / 20)
        y = np.stack([irfft(q * g, L) for q in Y], 1); y = y / np.percentile(np.abs(y), 99.97); y = np.where(np.abs(y) > .8, np.sign(y) * (.8 + .2 * np.tanh((np.abs(y) - .8) / .2)), y); return y * .89
def chord(ms, s, fc, det=9, a=.006, d=.25, su=.35, r=.12): y = sum(saw(hz(m), s, det, 12) for m in ms); return lp(y, fc) * adsr(len(y), a, d, su, r) / len(ms)
def keys(m, s, bright=1.):   # a soft electric piano
    t = T(s); f = hz(m); I = 1.6 * bright * np.exp(-t / .35); return (np.sin(2 * np.pi * f * t + I * np.sin(2 * np.pi * f * t)) + .1 * np.sin(2 * np.pi * f * 5 * t) * np.exp(-t / .07)) * np.exp(-t / 1.1) * adsr(len(t), .012, 1, 1, .14)
def velvet(bars=20, bpm=118, full=True):   # deep, slow-dressed house: soft keys, a warm bass, four on the floor. Quiet in, one lift, a clean end
    b = 60 / bpm; bar = 4 * b; M = Mix(bars * bar + 2.5); C = [[57, 60, 64, 67, 71], [53, 57, 60, 64, 67], [50, 57, 60, 65, 69], [52, 56, 59, 62, 67]]; root = [33, 29, 26, 28]; kk = []; drop = bars * 2 // 5
    for i in range(bars):
        t = i * bar; c = C[i % 4]; on = i >= drop and i < bars - 1; half = i >= drop // 2
        for q, g in ((0, 1), (1.5, .7), (2.75, .55)):
            for j, m in enumerate(c): M.put('keys', t + q * b + j * .006, keys(m, 1.5 * b if q else 2.2 * b, .7 + .5 * on), g * .2, (j - 2) * .22)
        M.put('pad', t, chord([m + 12 for m in c[:4]], bar + .3, 900 + 1500 * (i / bars), 11, .5, 2, .8, .5), .5)
        if half:
            for q in range(4):
                if on or i >= drop - 2: kk.append(t + q * b); M.put('kick', t + q * b, kick(48, .4, 1.4), .95 if on else .6)
                if on: M.put('hat', t + (q + .5) * b, hat(True), .5, .12)
                for z in range(4): M.put('hat', t + (q + z / 4) * b, hat(), (.42, .16, .3, .2)[z] * (1 if on else .6), -.2 if z % 2 else .2)
            for q in (1, 3): M.put('clap', t + q * b, clap(), .8 if on else .35)
        if on:
            for q, d, o in ((.5, .45, 0), (1.5, .4, 0), (2.25, .22, 12), (2.5, .45, 0), (3.5, .4, 7 if i % 4 == 3 else 0)): y = lp(saw(hz(root[i % 4] + 12 + o), d * b, 0, 10), 420) + np.sin(2 * np.pi * hz(root[i % 4] + 12 + o) * T(d * b)) * .7; M.put('bass', t + q * b, y * adsr(len(y), .006, .12, .75, .05), .62)
            if i % 4 == 3: M.put('rim', t + 3.75 * b, rim(), .5, .4)
    M.put('kick', (bars - 1) * bar, kick(48, .4, 1.4), .95)
    if kk: M.duck('pad', kk, .65); M.duck('bass', kk, .7, .1); M.duck('keys', kk, .35)
    M.b['keys'] = room(M.b['keys'], 2.0, .3); M.b['clap'] = room(M.b['clap'], .9, .18) if 'clap' in M.b else np.zeros((M.L, 2)); y = M.out({'kick': .8, 'bass': .62, 'keys': .95, 'pad': .3, 'hat': .62, 'clap': .72, 'rim': .5}); k = n(2.2); y[-k:] *= np.linspace(1, 0, k)[:, None] ** 1.6; return y
def house(bars=14, bpm=126):
    b = 60 / bpm; bar = 4 * b; M = Mix(bars * bar); C = [[57, 60, 64, 69], [57, 60, 65, 69], [55, 59, 62, 67], [55, 59, 64, 67]]; root = [33, 29, 31, 28]; kk = []
    for i in range(bars):
        t = i * bar; c = C[i % 4]; full = i >= 2
        for q in range(4):
            kk.append(t + q * b); M.put('kick', t + q * b, kick(50, .4, 1.8)); M.put('hat', t + (q + .5) * b, hat(True), .62, .1)
            for z in range(4): M.put('hat', t + (q + z / 4) * b, hat(), (.4, .2, .34, .24)[z], .25 if z % 2 else -.15)
        for q in (1, 3): M.put('clap', t + q * b, clap())
        for q, g in ((0, .9), (.75, .7), (1.5, .85), (2.75, .7), (3.5, .6)): M.put('stab', t + q * b, chord([m + 12 for m in c], .2, 1200 + 260 * i, 12, .012, .11, .25, .07), g, .15)
        if full:
            for q in (.5, 1.5, 2.5, 3.25, 3.5): y = lp(saw(hz(root[i % 4] + 12), .4 * b, 0, 14), 700); M.put('bass', t + q * b, np.tanh(y * 1.6) * adsr(len(y), .004, .09, .6, .04), .7)
    M.duck('bass', kk, .6, .08); M.duck('stab', kk, .5, .12); M.b['stab'] = room(M.b['stab'], 1.3, .28); return M.out({'kick': .9, 'bass': .5, 'stab': 1.1, 'hat': .7, 'clap': .8})
def jungle(bars=20, bpm=172):
    b = 60 / bpm; bar = 4 * b; M = Mix(bars * bar); root = [29, 29, 32, 27]; pads = [[53, 60, 63, 67], [53, 60, 63, 68], [56, 60, 63, 67], [55, 58, 63, 65]]; K = (0, 2.5); S = (1, 3); G = (1.75, 2.25, 3.75)
    for i in range(bars):
        t = i * bar; fill = i % 4 == 3
        for q in K + ((3.5,) if fill else ()): M.put('drum', t + q * b, kick(56, .25, 2), .95)
        for q in S: M.put('drum', t + q * b, snare(), 1)
        for q in G + ((3.25, 3.5) if fill else ()): M.put('drum', t + q * b, snare(), .26 + .1 * R.random())
        for z in range(8): M.put('hat', t + z * b / 2, hat(z % 8 == 7), .5 if z % 2 == 0 else .3, .2 * (-1) ** z)
        if i % 2 == 0: M.put('pad', t, chord([m + 12 for m in pads[(i // 2) % 4]], 2 * bar + .2, 1700, 14, .3, 2, .8, .4), .8)
        if i >= 4:
            r = root[(i // 2) % 4]
            for q, d in ((0, 1.4), (1.5, .9), (2.5, 1.4)): y = saw(hz(r + 12), d * b, 22, 18); t2 = np.arange(len(y)) / SR; w = .5 + .5 * np.sin(2 * np.pi * t2 / b * 1.5); y = lp(y, 300) * (1 - w) + lp(y, 1100) * w + np.sin(2 * np.pi * hz(r + 12) * t2) * .5; M.put('bass', t + q * b, np.tanh(y * 1.5) * adsr(len(y), .008, .3, .8, .05), .6)
    M.b['pad'] = room(M.b['pad'], 2.4, .4); M.b['drum'] = room(M.b['drum'], .5, .1); return M.out({'drum': .95, 'hat': .4, 'pad': .42, 'bass': .46})
def trap(bars=10, bpm=140):
    b = 60 / bpm; bar = 4 * b; M = Mix(bars * bar); mel = [69, 72, 76, 74, 69, 72, 77, 76]; root = [33, 33, 29, 28]
    for i in range(bars):
        t = i * bar; r = root[i % 4]
        for q, d in ((0, 1.4), (1.75, .7), (2.5, 1.3)): L = T(d * b); f = hz(r + 12) * (1 + .9 * np.exp(-L / .02)); y = np.tanh(np.sin(2 * np.pi * np.cumsum(f) / SR) * 1.5) * adsr(len(L), .008, .6, .5, .08); M.put('808', t + q * b, y, .8)
        for q in (0, 1.75, 2.5): M.put('drum', t + q * b, kick(54, .2, 2), .7)
        M.put('drum', t + 2 * b, clap() + snare()[:n(.24)] * .7, 1)
        for z in range(16): M.put('hat', t + z * b / 4, hat(), .5 if z % 2 == 0 else .3, .3 * np.sin(z))
        if i % 2: 
            for z in range(6): M.put('hat', t + 3 * b + z * b / 6, hat(), .3 + .05 * z, -.3)
        for z in range(8): y = keys(mel[(z + i * 3) % 8] + (12 if i % 4 == 2 and z % 3 == 0 else 0), .6, 1.7); M.put('bell', t + z * b / 2, y, .3 if z in (0, 3, 6) else .13, .35 * (-1) ** z)
    M.b['bell'] = room(M.b['bell'], 2.2, .5); return M.out({'808': .7, 'drum': .9, 'hat': .7, 'bell': 1.1})
if __name__ == '__main__':
    y = {'house': house, 'jungle': jungle, 'trap': trap, 'velvet': velvet}[sys.argv[1]](*[int(a) for a in sys.argv[3:]]); w = wave.open(sys.argv[2], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y, -1, 1) * 32767).astype('<i2').tobytes()); w.close(); print(sys.argv[1], round(len(y) / SR, 2), 's')
