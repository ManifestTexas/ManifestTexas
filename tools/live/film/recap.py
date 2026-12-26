"""The recap: the whole site, cut to the song. 140 BPM; the film starts on the song's beat 52, the drop is film beat 20.
   python3 recap.py stills 20.2 24.1 ...  (beats)     python3 recap.py part 0 2     python3 recap.py join SONG|OURS"""
from cut import *
b = 60 / 140; SONG0 = .065 + 52 * b; END = 102; N = round(END * b * FPS); LVE = f'{D}/live'; SHT = f'{D}/shot'
S, WD, HT = [], [], []
def s(a, z, f): S.append((a, z, f))
def w(a, n, txt, **k): WD.append((a, n, txt, k))
def h(a, p=1., split=16, flash=0., tear=0., blur=0): HT.append((a, p, split, flash, tear, blur))
A1, A2 = (590, 1010, 760, -34, 6, -8), (545, 965, 850, -15, 2, -2); B1, B2 = (490, 1020, 760, 33, 5, 8), (535, 970, 850, 16, 2, 2); C1, C2 = (540, 1290, 840, 0, 42, 0), (540, 1010, 860, 0, 14, 0); D1, D2 = (540, 960, 640, -42, 0, 12), (540, 960, 860, -10, 0, 1)
# --- the climb
s(0, 4, full('x_drone', 0, .69, (1.0, 1.07)))
for i, (c, t) in enumerate((('x_cyber', 'YOUR'), ('x_crystal', 'PHONE'), ('x_neon', 'IS'), ('x_canyon', 'THE'))): s(4 + i, 5 + i, full(c, .7, 1.2, (1.0, 1.1))); w(4 + i, .92, t); h(4 + i, .8, 14, blur=40)
s(8, 10, full('x_stage2', .25, .5, (1.0, 1.12))); w(8, 1.7, 'VENUE'); h(8, 1, 20, .25, blur=60); h(9, .5, 8)
s(10, 11, phone('w_room', 'x_neon', .6, 1, A1, A2)); s(11, 12, phone('n_dial', 'x_crystal', .2, 1.3, B1, B2)); s(12, 13, phone('v_vote', 'x_cyber', 1.0, 1, C1, C2)); s(13, 13.5, close('s_feed', .3, 1.3)); s(13.5, 14, full('x_neon', .4, 1.4)); s(14, 14.5, close('j_score', .9, 1, (195, 330, 1.2), (195, 330, 1.35))); s(14.5, 15, full('x_canyon', 1.0, 1.4)); s(15, 15.5, close('v_score', 1.2, 1, (195, 560, 1.3), (195, 560, 1.5))); s(15.5, 16, full('x_cyber', 1.2, 1.4, (1.1, 1.3)))
for q in (10, 11, 12, 13, 14, 15): h(q, .7, 14, blur=50)
for q in (13.5, 14.5, 15.5): h(q, .5, 10)
def breath(t, u): f = rings(np.zeros((H, W, 3), np.uint8), t, sp=300, op=.75 * min(1, t * 2)); return logo(f, H / 2, 700 * (1 + .10 * u), min(1, t * 2.5), 2 + (18 if u > .96 else 0))
s(16, 19.5, breath); s(19.5, 20, black()); h(16, 1, 24)
# --- the drop
s(20, 21, full('x_cyber', .5, 1.5, (1.05, 1.2))); s(21, 22, full('x_crystal', .6, 1.4, (1.25, 1.05))); s(22, 23, full('x_canyon', .2, 1.5, (1.0, 1.15))); s(23, 24, full('x_neon', .5, 1.4, (1.2, 1.0), 'lr')); w(20, 1.5, 'WALK IN'); h(20, 1.8, 40, .8, 60)
s(24, 25, black('crystal')); w(24, .95, 'ANY\nROOM'); s(25, 25.5, full('x_temple', .1, 1.3)); s(25.5, 26, full('x_stage', 0, 1.4)); s(26, 27, full('x_skyline', .1, 1.6, (1.0, 1.15))); s(27, 28, full('x_stage2', .45, .7, (1.0, 1.15)))
s(28, 30.25, phone('w_join', 'x_canyon', .55, 1.55, A1, A2)); s(30.25, 32, close('w_join', 2.05, .9, (195, 330, 1.0), (195, 345, 1.07))); w(28, 1.05, 'GET IN')
s(32, 33, black('club')); w(32, .95, 'WATCH\nLIVE'); s(33, 33.5, close('w_room', .5, 1, (195, 330, 1.0), (195, 330, 1.05))); s(33.5, 34, phone('w_room', 'x_cyber', .8, 1, B1, B2)); s(34, 35, close('w_room', 1.2, 1.1, (195, 470, 1.0), (195, 440, 1.06))); s(35, 36, phone('w_room', 'x_neon', 1.8, 1.1, C1, C2))
for i in range(8): s(36 + i / 2, 36.5 + i / 2, still(f'{LVE}/av/{i}.jpg', (1.0, 1.05), .1)); i and h(36 + i / 2, .45, 9)
w(36, 1.02, 'BE\nANYONE')
s(40, 41, black('club')); w(40, .95, 'STRIKE\nA POSE'); s(41, 42, phone(f'{SHT}/a_b_open.jpg', 'x_crystal', 0, 1, D1, D2)); s(42, 43, still(f'{SHT}/a_pic_story.jpg', (1.0, 1.1))); s(43, 44, still(f'{SHT}/a_pic_all.jpg', (1.0, 1.1)))
s(44, 45.5, full('x_judge1', 0, 1.6, (1.0, 1.1), dark=1.25)); s(45.5, 47, phone('c_sign', 'x_judge1', 1.0, 1.35, A1, A2)); s(47, 48, close('c_sign', .0, .6, (195, 350, 1.0), (195, 330, 1.06))); w(44, 1.2, 'DJS\nBATTLE'); h(47, .8, 14, blur=50)
s(48, 49, black('chamber', .22)); w(48, .95, 'YOU VOTE'); s(49, 49.5, phone('v_vote', 'x_neon', .75, 1, B1, B2)); s(49.5, 51, close('v_vote', 1.0, 1.15, (195, 350, 1.0), (195, 350, 1.08)))
s(51, 52, black('chamber', .2)); w(51, .95, 'JUDGES')
s(52, 53.5, phone('j_score', 'x_judge1', .55, 1.1, A1, A2)); s(53.5, 54.6, full('x_judge2', .15, 2.6, (1.0, 1.06), dark=1.1)); s(54.6, 56, close('v_score', .5, 3.4, (195, 470, 1.0), (195, 440, 1.08))); h(53.5, .8, 14, blur=50); h(54.6, .7, 12, blur=50)
s(56, 57, black('cyber')); w(56, .95, 'WHO\nWINS'); s(57, 57.5, close('v_win', .62, .6, (68, 476, 2.6), (68, 476, 2.9))); s(57.5, 58, close('v_win', 1.55, .6, (195, 476, 2.6), (195, 476, 2.9))); s(58, 59, close('v_win', 2.25, .6, (322, 476, 2.6), (322, 476, 2.9))); s(59, 60, close('v_win', 2.7, .8, (195, 420, 1.0), (195, 440, 1.08)))
s(60, 62, phone('s_feed', 'x_stage', .1, 1.1, B1, B2)); s(62, 64, close('s_feed', 1.35, 1.1)); w(60, 1.05, 'MAKE\nFRIENDS')
s(64, 65, black('skyline')); w(64, .95, 'SHARE IT'); s(65, 65.5, close('s_story', .7, 1, (195, 290, 1.25), (195, 288, 1.3))); s(65.5, 66, phone('s_expl', 'x_neon', .2, 1.4, A1, A2)); s(66, 67, close('s_story', 1.0, 1, (195, 240, 1.7), (195, 235, 1.9))); s(67, 68, close('s_expl', .5, 1.4))
s(68, 70, phone('n_dial', 'x_crystal', .15, 1.35, A1, A2)); s(70, 72, close('n_dial', 1.55, 1.3, (195, 390, 1.0), (195, 380, 1.07))); w(68, 1.05, 'YOUR\nCHANNEL')
s(72, 73, black('crystal')); w(72, .95, 'YOUR\nNUMBERS')
for (a, z), (x, y) in zip(((73, 73.5), (73.5, 74), (74, 75), (75, 76)), ((97, 630), (292, 630), (97, 700), (292, 700))): s(a, z, close('n_num', .5, 1, (x, y, 2.0), (x, y, 2.25)))
s(76, 78, phone('l_stems', 'x_crystal', .4, 1.0, B1, B2)); s(78, 80, close('l_stems', 1.2, 1.1, (195, 470, 1.0), (195, 500, 1.07))); w(76, 1.05, 'LEARN\nTHE TRACK')
s(80, 82, phone('k_book', 'x_stage2', .1, 1.1, A1, A2)); s(82, 83.4, close('k_book', .95, .3, (195, 430, 1.0), (195, 430, 1.05))); s(83.4, 84, black()); w(80, 1.05, 'BOOK\nA NIGHT')
s(84, 86, phone('o_night', 'x_cyber', .3, 1.2, B1, B2)); s(86, 88, close('o_night', 1.3, 1.2, (195, 370, 1.0), (195, 350, 1.05))); w(84, 1.05, 'RUN IT')
for i, (c, m, t) in enumerate((('x_crystal', 'kal', 'ALL'), ('x_stage2', 'kal', 'IN'), ('x_neon', 'kal', 'ONE'), ('x_drone', None, 'PLACE'))): s(88 + i, 89 + i, full(c, (.3, .8, .9, 0)[i], 1.2, (1.32, 1.46) if m else (1.0, 1.1), m)); w(88 + i, .92, t); h(88 + i, 1, 18, .2 if i in (0, 3) else 0, blur=40)
def card(t, u):
    f = backdrop('x_stage2', t * .4, u, .42); f = rings(f, t + .6, sp=170, op=.4); k = out3(t / .5); f = logo(f, 690, 800 * (1.12 - .12 * k), min(1, t * 6), int(24 * math.exp(-t / .09))); return f
s(92, END, card); w(92.6, 9.4, 'TRY IT FREE', cy=960, maxh=120, width=.74, hold=True); h(92, 1.4, 30, .5, 40)
for c in range(28, 84, 8): h(c, 1.1, 24, .3, 30, 60)
for c in range(20, 84, 8):
    h(c + 4, 1, 26, 0, 40)
    if c < 76: h(c + 5, 1, 20, .22, 26); h(c + 5.5, .8, 18, 0, 20); h(c + 6, .9, 18, 0, 20); (c != 44) and h(c + 7, 1, 20, .18, 26)
for c in range(20, 84, 8):
    for q in (1, 2, 3): h(c + q, .35, 7)
h(51, .9, 22, 0, 30); h(84, 1.2, 24, .3, 30, 50); [h(q, .4, 8) for q in (85, 86, 87)]
S.sort(key=lambda x: x[0])
from PIL import Image, ImageDraw, ImageFont
def line(f, y, txt, sz, col=(236, 226, 205), op=1.):
    F = ImageFont.truetype(f'{D}/f/manifest-sans.ttf', sz); wd = int(F.getlength(txt)) + 8; a = Image.new('L', (wd, sz * 2), 0); ImageDraw.Draw(a).text((4, sz // 3), txt, 255, font=F); a = np.asarray(a).astype(np.float32)[..., None] / 255 * op; x = (W - wd) // 2; r = f[y:y + sz * 2, x:x + wd]; r[:] = np.clip(r * (1 - a) + np.float32(col[::-1]) * a, 0, 255); return f
MUSIC = 'Music: Feeling, by Lushreds'
def frame(n, music=None):
    t = n / FPS; B = t / b + 1e-4; f = None
    for a, z, g in S:
        if a <= B < z: f = g((B - a) * b, (B - a) / (z - a)); break
    assert f is not None, B
    p = sp = fl = te = bl = 0
    for a, p0, s0, f0, t0, b0 in HT:
        d = (B - a) * b
        if 0 <= d < .6: p += p0 * math.exp(-d / .085); sp += s0 * math.exp(-d / .075); fl += f0 * math.exp(-d / .06); te = max(te, t0 if d < .07 else 0); bl = max(bl, b0 * (1 - d / .075) if d < .075 else 0)
    f = hit(f, min(p, 2), min(sp, 44), min(fl, .85), te, n, bl); f = cv2.multiply(f, VIG, scale=1 / 255.)
    for a, m, txt, k in WD:
        d = (B - a) * b; L = m * b
        if 0 <= d < L:
            e = max(0, (d - (L - .07)) / .07) if not k.get('hold') else 0; stamp(f, word(txt, FONT, k.get('width', .9), k.get('maxh', 300)), k.get('cy', H / 2), 5 + 34 * math.exp(-d / .06) + 20 * e, 1 - e * .8, 1 + .30 * math.exp(-d / .045) + .05 * d * (0 if k.get('hold') else 1), (46 if d < .068 else 0) + 60 * e, n, .55 if not k.get('hold') else .2)
    if B >= 93: o = min(1, (B - 93) * .9); line(f, 1085, 'manifesttexaslive.com', 58, op=o); line(f, 1540, 'The shows and people in this film are samples', 30, (190, 180, 160), o); music and line(f, 1590, music, 30, (190, 180, 160), o)
    if B > END - 1.6: f = cv2.convertScaleAbs(f, alpha=max(0, (END - B) / 1.6))
    return f
if __name__ == '__main__':
    c = sys.argv[1]
    if c == 'stills':
        o = [cv2.resize(frame(round(float(x) * b * FPS), MUSIC), (270, 480), interpolation=cv2.INTER_AREA) for x in sys.argv[2:]]; k = 8; o += [np.zeros_like(o[0])] * (-len(o) % k); cv2.imwrite(f'{D}/tmp/z.jpg', np.vstack([np.hstack(o[i:i + k]) for i in range(0, len(o), k)]), [1, 88])
    if c == 'range':
        a, z, tag, i = float(sys.argv[2]), float(sys.argv[3]), sys.argv[4], sys.argv[5]; a, z = [min(N, math.ceil(q * b * FPS - 1e-3)) for q in (a, z)]; o = f'{D}/tmp/recap_{tag}_{i}.mp4'; ff = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', '30', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '13', '-pix_fmt', 'yuv420p', '-threads', '1', o.replace('.mp4', '.t.mp4')], stdin=subprocess.PIPE); import time; t0 = time.time()
        for n in range(a, z): ff.stdin.write(frame(n, MUSIC if tag == 'song' else None).tobytes())
        ff.stdin.close(); assert ff.wait() == 0; os.replace(o.replace('.mp4', '.t.mp4'), o); print(o, z - a, 'frames', round(time.time() - t0), 's')
