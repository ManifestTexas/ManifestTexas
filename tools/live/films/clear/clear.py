"""The slow promo: one idea at a time, the Your Stream Here screen first and last. Everything is placed in beats of the song (140 a minute).
   python3 clear.py stills 3 9.5 ...     those moments, side by side       python3 clear.py part 0 2   half of the frames       python3 clear.py join   the parts and the music"""
import sys, os, json, math, subprocess, functools, wave
sys.path.insert(0, '/home/claude/evo/films')
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont
import cut
cv2.setNumThreads(1); D = '/home/claude/evo/films'; C = D + '/clear'; W, H, FPS = 1080, 1920, 30; b = 60 / 140
CREAM, GOLD, SOFT = (246, 241, 231), (228, 200, 142), (190, 182, 168)
ease = lambda u: (lambda v: v * v * (3 - 2 * v))(min(1., max(0., u))); c01 = lambda u: min(1., max(0., u))
# ---- the words: (from beat, to beat, title, sentence)
SAY = [(0, 12, '', 'Manifest is a website\nyou can stream on.'),
       (12, 22, 'Go live', 'Open your channel\nand tap Go live.'), (22, 36, 'Go live', 'Your stream plays\non this screen.'), (36, 44, 'Go live', 'Fans watch from\nanywhere, and chat.'),
       (44, 56, 'Channels', 'Your own page. Fans follow\nand get an alert when you’re live.'), (56, 64, 'Channels', 'You see your numbers\nand what you earned.'),
       (64, 72, 'Social', 'See what your friends\nare up to.'), (72, 80, 'Social', 'Marcus is at a show.\nOne tap to join him.'), (80, 88, 'Social', 'Now you’re there\nwith him.'),
       (88, 96, 'Judges’ Chamber', 'This is where\nDJs compete.'), (96, 108, 'Judges’ Chamber', 'Judges hear each mix\nand tap a score.'), (108, 116, 'Judges’ Chamber', 'Fans vote\nfrom their phones.'),
       (116, 128, 'Judges’ Chamber', 'The scores go up\non the big screen.'), (128, 136, 'Judges’ Chamber', 'Judges count for half.\nFans count for half.'), (136, 144, 'Judges’ Chamber', 'The highest score wins.'),
       (144, 160, '', 'Put your stream here.\nIt’s free to start.')]
END = 160
# ---- the pictures: ('room', clip) fills the frame. ('phone', clip, at, width, top, width later, top later, from, over) in seconds of the scene
S = [(0, 12, 'room', 'open', 0.), (12, 22, 'phone', 'k_live', (760, 540), (940, -190, 1.6, 1.1)), (22, 36, 'both', 'flip', 'k_live'), (36, 44, 'phone', 'k_fan', (900, 540), None),
     (44, 50, 'phone', 'k_dial', (760, 540), None), (50, 56, 'phone', 'k_page', (760, 540), None), (56, 64, 'phone', 'k_num', (840, 540), None), (64, 72, 'phone', 'k_feed', (860, 540), None), (72, 80, 'phone', 'k_story', (700, 540), None),
     (80, 88, 'room', 'in', 0.),
     (88, 96, 'room', 'jwide', 0.), (96, 108, 'phone', 'k_judge', (940, 540), None), (108, 116, 'phone', 'k_vote', (920, 540), None), (116, 144, 'room', 'jscore', 0.), (144, 160, 'end', 'open', 0.)]
VID = {'k_fan': (0, 55, 390, 219), 'k_vote': (0, 55, 390, 219), 'k_judge': (0, 546, 390, 219)}; START = {'k_dial': .55}; HOLD = {'k_live': (2.3, .55)}   # a pause in the clip, before the second tap
FAD = .32
# ----
@functools.lru_cache(400)
def font(sz, disp=True, wt=500):
    f = ImageFont.truetype(f'{D}/f/manifest-{"display" if disp else "sans"}.ttf', sz)
    if not disp: f.set_variation_by_axes([wt])
    return f
@functools.lru_cache(None)
def block(txt, sz, col, disp=True, lh=1.2, wt=500):   # centered lines -> (alpha, height)
    f = font(sz, disp, wt); L = txt.split('\n'); h = int(sz * lh * len(L) + sz * .5); a = Image.new('L', (W, h), 0); d = ImageDraw.Draw(a)
    for i, l in enumerate(L):
        w = d.textlength(l, font=f); assert w < W - 90, (l, w); d.text(((W - w) / 2, int(i * sz * lh)), l, 255, font=f)
    return np.asarray(a)
def lay(fr, a, y, col, o):   # words onto the frame
    if o <= 0: return
    y = int(round(y)); h = a.shape[0]; r = fr[y:y + h]; m = cv2.convertScaleAbs(a, alpha=float(o)); m3 = cv2.merge([m] * 3); c = np.empty_like(r); c[:] = col[::-1]; r[:] = cv2.add(cv2.multiply(c, m3, scale=1 / 255.), cv2.multiply(r, 255 - m3, scale=1 / 255.))
@functools.lru_cache(None)
def files(d): return sorted(os.path.join(d, f) for f in os.listdir(d) if f.endswith('.jpg'))
@functools.lru_cache(6)
def pic(p): return cv2.imread(p)
def ramp(stops):   # a brightness for each row
    y = np.arange(H); return cv2.merge([np.repeat((np.interp(y, *zip(*stops)) * 255).astype(np.uint8)[:, None], W, 1)] * 3)
TOP = ramp([(0, .16), (430, .2), (560, 1), (H, 1)]); TOP2 = ramp([(0, .1), (520, .1), (600, 1), (H, 1)]); SHADE = ramp([(0, 1), (1180, 1), (1330, .45), (H, .35)]); BOT = ramp([(0, .16), (430, .2), (560, 1), (1120, 1), (1260, .16), (H, .1)])
def room(clip, t, grad=TOP):
    F = files(f'{C}/shot/{clip}' if os.path.isdir(f'{C}/shot/{clip}') else f'{D}/shot/vr_{clip}'); k = max(0, int(round(t * 30))); f = pic(F[min(len(F) - 1, k)])
    if clip == 'open' and k > 168: G = files(f'{C}/shot/flip'); e = ease((k - 168) / 11); f = cv2.addWeighted(f, 1 - e, pic(G[min(58, k - 168)]), e, 0)
    return cv2.multiply(cv2.resize(f, (W, H), interpolation=cv2.INTER_CUBIC), grad, scale=1 / 255.)
@functools.lru_cache(None)
def back():
    f = cv2.resize(pic(files(f'{C}/shot/open')[100]), (W // 8, H // 8), interpolation=cv2.INTER_AREA); f = cv2.resize(cv2.GaussianBlur(f, (0, 0), 9), (W, H), interpolation=cv2.INTER_CUBIC); return cv2.multiply(cv2.convertScaleAbs(f, alpha=.42), ramp([(0, .15), (500, .3), (1100, 1), (H, .6)]), scale=1 / 255.)
@functools.lru_cache(None)
def taps(clip): p = f'{D}/live/{clip}.json'; return json.load(open(p))['taps'] if os.path.exists(p) else []
def screen(clip, t):
    F = files(f'{D}/live/{clip}'); s = pic(F[min(len(F) - 1, max(0, int(round(t * 30))))]).copy()
    if clip in VID: x, y, w, h = VID[clip]; Q = files(f'{D}/shot/vr_out'); s[y * 3:(y + h) * 3, x * 3:(x + w) * 3] = cv2.resize(cv2.imread(Q[int(t * 30) % len(Q)]), (w * 3, h * 3), interpolation=cv2.INTER_AREA)[: s.shape[0] - y * 3]
    for at, x, y in taps(clip):   # a fingertip comes in, presses, and goes
        d = t - at; o = c01((d + .75) / .3) * (1 - c01((d - .22) / .3))
        if o <= 0: continue
        g = 1 - ease((d + .75) / .6); X, Y = int((x + 46 * g) * 3), int((y + 90 * g) * 3); R = int(3 * (23 - 5 * math.exp(-(d / .09) ** 2))); q = s.copy(); cv2.circle(q, (X, Y), R, (255, 255, 255), -1, cv2.LINE_AA); cv2.addWeighted(q, .5 * o, s, 1 - .5 * o, 0, s); cv2.circle(s, (X, Y), R, (255, 255, 255), 5, cv2.LINE_AA)
        if 0 <= d < .5: q = s.copy(); cv2.circle(q, (int(x * 3), int(y * 3)), int(70 + 150 * d), (150, 205, 240), 7, cv2.LINE_AA); cv2.addWeighted(q, 1 - d / .5, s, d / .5, 0, s)
    return s
_p = cv2.copyMakeBorder(cut.MSK, 12, 12, 12, 12, cv2.BORDER_CONSTANT, value=0); _e = cv2.subtract(_p, cv2.erode(_p, np.ones((9, 9), np.uint8)))[12:-12, 12:-12]; cut.BODY[:] = (20, 18, 17); cut.BODY[_e > 90] = (112, 172, 210)
MASK = np.clip((np.arange(H, dtype=np.float32) - 505) / 50, 0, 1)
def phone(fr, s, w, top):   # straight on, w wide, its top edge at `top`
    dv = cut.device(s); k = w / cut.CV[0]; M = np.float32([[k, 0, W / 2 - w / 2], [0, k, top]]); lo = dv if k > .62 else cv2.GaussianBlur(dv, (0, 0), .55 / k - .6 if .55 / k > .9 else .3)
    p = cv2.warpAffine(lo, M, (W, H), flags=cv2.INTER_LINEAR if k > .62 else cv2.INTER_AREA); m = cv2.warpAffine(cut.MSK, M, (W, H), flags=cv2.INTER_LINEAR)
    if top < 530: m = cv2.multiply(m, np.repeat((MASK * 255).astype(np.uint8)[:, None], W, 1), scale=1 / 255.)
    m3 = cv2.merge([m] * 3); return cv2.add(cv2.multiply(p, m3, scale=1 / 255.), cv2.multiply(fr, 255 - m3, scale=1 / 255.))
def cam(i, t):   # this scene's phone: its width and its top edge
    s = S[i]; w, top = s[4]
    if s[5]: w2, t2, at, d = s[5]; e = ease((t - at) / d); w, top = w + (w2 - w) * e, top + (t2 - top) * e
    return w, top
def scene(i, t):   # the picture alone; t = seconds since this scene began
    a, z, kind, clip = S[i][:4]
    if kind == 'room': f = room(clip, t, TOP2 if clip != 'open' else TOP); return scores(f, t) if clip == 'jscore' else f
    if kind == 'end': f = room(clip, t); e = ease((t - 2.6) / .8); return cv2.addWeighted(f, 1 - e, cv2.multiply(f, BOT, scale=1 / 255.), e, 0) if e > 0 else f
    if kind == 'both': f = room(clip, t, TOP2); q = files(f'{D}/live/k_live'); return phone(f, pic(q[-1]).copy(), 600, 1185 + 750 * (1 - ease((t - .05) / .75)))
    w, top = cam(i, t); u = t / ((z - a) * b)
    q = t + START.get(clip, 0)
    if clip in HOLD: h, d = HOLD[clip]; q = q if q < h else max(h, q - d)
    return phone(back(), screen(clip, q), w * (1 + .012 * u), top)
FLIP = (.9, 1.6, 2.3, 3.0, 4.0)
def card(fr, x, y, w, h, num, lab, u, big=88, bright=False):   # one score, turning over
    if u <= 0: return
    k = max(.02, ease(u)); hh = max(2, int(h * k)); q = Image.new('RGB', (w, h), (20, 16, 10)); d = ImageDraw.Draw(q); d.rectangle([0, 0, w - 1, h - 1], outline=(217, 185, 120) if bright else (120, 98, 58), width=3); f = font(big); d.text(((w - d.textlength(num, font=f)) / 2, h * .10), num, GOLD if not bright else (255, 226, 160), font=f); g = font(32, False, 550); d.text(((w - d.textlength(lab, font=g)) / 2, h * .70), lab, CREAM, font=g)
    im = cv2.resize(np.asarray(q)[:, :, ::-1], (w, hh), interpolation=cv2.INTER_AREA); y0 = y + (h - hh) // 2; o = c01(u * 2); r = fr[y0:y0 + hh, x:x + w]; r[:] = cv2.addWeighted(im, o, r, 1 - o, 0)
def plus(fr, x, y, ch, o): lay2 = font(70); q = Image.new('L', (90, 110), 0); ImageDraw.Draw(q).text((45 - lay2.getlength(ch) / 2, 8), ch, 255, font=lay2); a = np.zeros((110, W), np.uint8); a[:, x - 45:x + 45] = np.asarray(q); lay(fr, a, y, CREAM, o)
def scores(f, t):   # under the big screen, large enough for a small phone: each score as it goes up, then the two halves and the total
    A, Z = 12 * b, 20 * b; o1 = 1 - ease((t - A + .1) / .3); o2 = ease((t - A) / .3) * (1 - ease((t - Z + .3) / .3))
    if max(o1, o2) <= 0: return f
    f = cv2.multiply(f, SHADE, scale=1 / 255.) if t > .3 else f; g = f.copy()
    if o1 > 0:
        for i, (n, l) in enumerate((('9', 'Judge 1'), ('8', 'Judge 2'), ('9', 'Judge 3'), ('10', 'Judge 4'), ('8.6', 'Fans'))): card(g, 52 + i * 198, 1370, 184, 208, n, l, (t - FLIP[i]) / .3)
        return cv2.addWeighted(g, o1, f, 1 - o1, 0) if o1 < 1 else g
    q = t - A; card(g, 62, 1350, 290, 250, '9.0', 'Judges, half', (q - .1) / .35, 112); card(g, 378, 1350, 290, 250, '8.6', 'Fans, half', (q - .7) / .35, 112); e = ease((q - 1.2) / .35)
    if e > 0: x1 = 684 + int(44 * e); cv2.line(g, (684, 1475), (x1, 1475), GOLD[::-1], 4, cv2.LINE_AA); cv2.polylines(g, [np.int32([(x1 - 13, 1461), (x1, 1475), (x1 - 13, 1489)])], False, GOLD[::-1], 4, cv2.LINE_AA)
    card(g, 744, 1330, 280, 290, '8.8', 'Final score', (q - 1.4) / .35, 124, True)
    return cv2.addWeighted(g, o2, f, 1 - o2, 0) if o2 < 1 else g
def frame(n):
    t = n / FPS; i = max(k for k, s in enumerate(S) if s[0] * b <= t + 1e-6); f = scene(i, t - S[i][0] * b); d = t - S[i][0] * b
    if i and d < FAD: e = ease(d / FAD); f = cv2.addWeighted(f, e, scene(i - 1, t - S[i - 1][0] * b), 1 - e, 0)
    f = f.copy()
    for k, (a, z, ti, se) in enumerate(SAY):
        A, Z = a * b, z * b
        if not A <= t < Z: continue
        o = lambda first, last: (ease((t - A) / .4) if first else 1) * (1 - ease((t - Z + .22) / .22) if last else 1)
        rise = 16 * (1 - ease((t - A) / .5))
        if ti: lay(f, block(ti, 84, 0), 196, GOLD, o(SAY[k - 1][2] != ti, k + 1 == len(SAY) or SAY[k + 1][2] != ti)); lay(f, block(se, 60, 0), 318 + rise, CREAM, o(True, True))
        else: lay(f, block(se, 82, 0), 222 + rise, CREAM, (1 if n < 1 else o(k > 0, k + 1 < len(SAY))))
    d = t - 144 * b
    if d > 2.6:
        lay(f, block('manifesttexaslive.com', 78, 0), 1290 + 14 * (1 - ease((d - 2.9) / .5)), CREAM, ease((d - 2.9) / .45)); lay(f, block('Start your channel today', 54, 0), 1408, GOLD, ease((d - 3.3) / .45))
        lay(f, block('The shows and people in this video are samples.\nMusic: Feeling, by Lushreds', 28, 0, False, 1.45), 1545, SOFT, ease((d - 3.7) / .45))
    if t > END * b - .35: f = cv2.convertScaleAbs(f, alpha=max(0., (END * b - t) / .35))
    return f
N = round(END * b * FPS); PARTS = [round(q * b * FPS) for q in (0, 22, 37, 65, 89, 117, 145, END)]
def sound(out):   # the song from its first beat, from the original file in full quality; a little lower under the busy parts, a soft end
    ph = float(np.load(f'{D}/song/ph.npy')); sr = 44100; n = int(N / FPS * sr); x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{D}/song/src.mp3', '-ac', '2', '-ar', '44100', '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).reshape(-1, 2)[int(ph * sr):][:n].copy(); t = np.arange(len(x)) / sr
    g = np.interp(t, [0, .02, 87 * b, 88 * b, 143 * b, 144 * b, N / FPS - 3., N / FPS], [0, 1, 1, .74, .74, .8, .8, 0]) * 10 ** (-7.4 / 20); x *= g[:, None]; x.astype(np.float32).tofile(out + '.f32')
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', '44100', '-ac', '2', '-i', out + '.f32', '-af', 'alimiter=limit=0.56:attack=3:release=60:level=false', '-c:a', 'pcm_f32le', out], check=True)
if __name__ == '__main__':
    m = sys.argv[1]
    if m == 'stills':
        T = [float(x) for x in sys.argv[2:]]; Q = [frame(round(x * FPS)) for x in T]
        if len(Q) == 1: cv2.imwrite('/tmp/one.jpg', Q[0], [1, 92])
        else: cv2.imwrite('/tmp/st.jpg', np.hstack([cv2.resize(q, (432, 768), interpolation=cv2.INTER_AREA) for q in Q]), [1, 90])
    if m == 'part':
        k = int(sys.argv[2]); a, z = PARTS[k], PARTS[k + 1]; o = f'{C}/part{k}.mp4'
        p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', '30', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-maxrate', '14M', '-bufsize', '20M', '-g', '60', '-pix_fmt', 'yuv420p', '-threads', '1', '-f', 'mp4', o + '.tmp.mp4'], stdin=subprocess.PIPE)
        for i in range(a, z): p.stdin.write(frame(i).tobytes())
        p.stdin.close(); assert p.wait() == 0; os.rename(o + '.tmp.mp4', o); print('part', k, z - a)
    if m == 'join':
        n = len(PARTS) - 1; open(f'{C}/l.txt', 'w').write(''.join(f"file '{C}/part{i}.mp4'\n" for i in range(n))); sound(f'{C}/snd.wav')
        subprocess.run(f"ffmpeg -y -v error -f concat -safe 0 -i {C}/l.txt -i {C}/snd.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart {C}/clear.mp4", shell=True, check=True)
