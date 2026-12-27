"""The eleven films of See how it works, slow: a gold title that stays, one short sentence at a time, the real site on one phone, the Your Stream Here screen and the address at the end.
   python3 guide.py NAME stills 1 5 9 ...     python3 guide.py NAME [NAME ...]   -> clear/how/NAME.mp4"""
import sys, os, subprocess, wave, functools, glob
from clear import *
import clear as K
VC = files(f'{D}/shot/vr_out'); BAR = 56
@functools.lru_cache(24)
def shot(p):
    s = cv2.imread(p if '/' in p else f'{D}/shot/{p}.jpg'); assert s is not None, p; return s if s.shape[1] == 1170 else cv2.resize(s, (1170, round(s.shape[0] * 1170 / s.shape[1])), interpolation=cv2.INTER_AREA)
def frames(c): return files(f'{C}/shot/{c}') if os.path.isdir(f'{C}/shot/{c}') else files(f'{D}/shot/vr_{c}')
class St:   # one step: how long, what it says, what happens in it (times from the step's start)
    def __init__(s, sec, say): s.sec, s.say, s.ev, s.taps, s.sees, s.rooms, s.scr, s.pics = sec, say, [], [], [], [], [], []
    def img(s, t, name, vid=None, foot=None, d=.3): s.ev.append((t, 'img', name, vid, foot, d)); return s
    def clip(s, t, name, vid=None, d=.3, at=0, hold=None): s.ev.append((t, 'clip', name, vid, None, d, at, hold)); return s
    def seq(s, t, names, vid=None, d=.3, sp=1.): s.ev.append((t, 'seq', names, vid, None, d, sp)); return s
    def tap(s, t, x, y): s.taps.append((t, x, y)); return s
    def see(s, t, y0, y1, d=1.0): s.sees.append((t, y0, y1, d)); return s
    def scroll(s, t, y, d=1.4): s.scr.append((t, y, d)); return s
    def room(s, t, clip, at=0, grad='TOP2', sp=1.): s.rooms.append((t, clip, at, grad, sp)); return s
    def pic(s, t, name): s.pics.append((t, name)); return s
class Guide:
    def __init__(g, name, title, bed, at, url='manifesttexaslive.com', cta='Try it yourself', endsay=None): g.name, g.title, g.bed, g.at, g.url, g.cta, g.endsay, g.S = name, title, bed, at, url, cta, endsay, []
    def step(g, sec, say): s = St(sec, say); g.S.append(s); return s
    def build(g):
        t = 0; g.T = []
        for s in g.S: g.T.append(t); t += s.sec
        g.end = t; g.dur = t + 5.0; g.EV, g.TP, g.SEE, g.RM, g.PC = [], [], [(-1, 0, 760, .01)], [], []
        for t, s in zip(g.T, g.S):
            g.EV += [(t + e[0], *e[1:]) for e in s.ev]; g.TP += [(t + a, x, y) for a, x, y in s.taps]; g.SEE += [(t + a, *r) for a, *r in s.sees]; g.RM += [(t + a, *r) for a, *r in s.rooms]; g.PC += [(t + a, r) for a, r in s.pics]
        g.SC = [(t + a, y, d) for t, s in zip(g.T, g.S) for a, y, d in s.scr]
        g.kinds = sorted([(e[0], 'phone') for e in g.EV] + [(r[0], 'room', r) for r in g.RM] + [(p[0], 'pic', p) for p in g.PC] + [(g.end, 'end')], key=lambda x: x[0]); return g
    def page(g, e, t):   # one picture of the page at a moment
        q = t - e[0]; vid = e[3]
        if e[1] == 'img':
            im = shot(e[2]); y = 0.
            if im.shape[0] > 2400:
                nx = [x[0] for x in g.EV if x[0] > e[0]] + [1e9]
                for a, to, d in g.SC:
                    if e[0] <= a < nx[0] and a <= t: y += (to - y) * ease((t - a) / d)
            y = int(min(y * 3, max(0, im.shape[0] - 2370))); s = im[y:y + 2370].copy()
            if s.shape[0] < 2370: s = cv2.copyMakeBorder(s, 0, 2370 - s.shape[0], 0, 0, cv2.BORDER_CONSTANT)
            if y: u = min(BAR * 3, y); s[:BAR * 3] = im[:BAR * 3]
            if e[4]: f = shot(e[4]); s[-58 * 3:] = f[-58 * 3:] if f.shape[0] <= 2400 else f[2370 - 174:2370]
        elif e[1] == 'clip':
            F = files(f'{D}/live/{e[2]}'); q = q + e[6]
            if e[7]: h, w = e[7]; q = q if q < h else max(h, q - w)
            s = pic(F[min(len(F) - 1, max(0, int(round(q * 30))))]).copy(); y = 0
        else: L = e[2]; s = shot(L[min(len(L) - 1, int(q * 30 * e[6]))]).copy(); y = 0
        if vid: x, vy, w, h = vid; vy = vy - y // 3; a0 = max(BAR, vy); c = cv2.resize(cv2.imread(VC[int(t * 30) % len(VC)]), (w * 3, h * 3), interpolation=cv2.INTER_AREA); s[a0 * 3:(vy + h) * 3, x * 3:(x + w) * 3] = c[(a0 - vy) * 3:][: max(0, 2370 - a0 * 3)]
        return s
    def phone(g, t):
        A = [e for e in g.EV if e[0] <= t] or g.EV[:1]; e = A[-1]; s = g.page(e, t); u = (t - e[0]) / e[5]
        if u < 1 and len(A) > 1 and not any(e[0] - .01 <= 0 for _ in (0,)): s = cv2.addWeighted(s, ease(u), g.page(A[-2], t), 1 - ease(u), 0)
        for at, x, y in g.TP:
            d = t - at; o = c01((d + .85) / .3) * (1 - c01((d - .25) / .3))
            if o <= 0: continue
            k = 1 - ease((d + .85) / .65); X, Y = int((x + 46 * k) * 3), int((y + 80 * k) * 3); R = int(3 * (23 - 5 * math.exp(-(d / .09) ** 2))); q = s.copy(); cv2.circle(q, (X, Y), R, (255, 255, 255), -1, cv2.LINE_AA); cv2.addWeighted(q, .5 * o, s, 1 - .5 * o, 0, s); cv2.circle(s, (X, Y), R, (255, 255, 255), 5, cv2.LINE_AA)
            if 0 <= d < .5: q = s.copy(); cv2.circle(q, (int(x * 3), int(y * 3)), int(70 + 150 * d), (150, 205, 240), 7, cv2.LINE_AA); cv2.addWeighted(q, 1 - d / .5, s, d / .5, 0, s)
        def fit(y0, y1): sc = min(2.42, 1360 / (y1 - y0)); return sc * 412.67, 552 - 34 / 3 * sc - y0 * sc if y0 else 540
        w, top = fit(*g.SEE[0][1:3])
        for a, y0, y1, d in g.SEE[1:]:
            if a <= t: q = ease((t - a) / d); w2, t2 = fit(y0, y1); w, top = w + (w2 - w) * q, top + (t2 - top) * q
        return phone(back(), s, w, top)
    def one(g, k, t):
        z = g.kinds[k]
        if z[1] == 'phone': return g.phone(t)
        if z[1] == 'pic': im = shot(z[2][1]); r = max(W / im.shape[1], H / im.shape[0]); f = cv2.resize(im, None, fx=r, fy=r, interpolation=cv2.INTER_AREA)[:H, :W]; return cv2.multiply(f, TOP2, scale=1 / 255.)
        if z[1] == 'room':
            _, clip, at, grad, sp = z[2]; F = frames(clip); v = (t - z[0] + at) * 30 * sp; k0 = min(len(F) - 1, int(v if sp < 1 else round(v))); f = pic(F[k0]); f = cv2.addWeighted(f, 1 - v % 1, pic(F[min(len(F) - 1, k0 + 1)]), v % 1, 0) if sp < 1 else f; r = max(W / f.shape[1], H / f.shape[0]); f = cv2.resize(f, None, fx=r, fy=r, interpolation=cv2.INTER_CUBIC); x, y = (f.shape[1] - W) // 2, (f.shape[0] - H) // 2; f = cv2.multiply(f[y:y + H, x:x + W], getattr(K, grad), scale=1 / 255.); return scores(f, t - z[0] + at) if clip == 'jscore' else f
        q = t - g.end; f = room('open', q); return cv2.addWeighted(f, 1 - ease((q - .5) / .7), cv2.multiply(f, BOT, scale=1 / 255.), ease((q - .5) / .7), 0)
    def frame(g, n):
        t = n / FPS; k = max(i for i, z in enumerate(g.kinds) if z[0] <= t + 1e-6 or i == 0); j = k
        while j and g.kinds[j][1] == 'phone' and g.kinds[j - 1][1] == 'phone': j -= 1   # a run of phone pictures is one scene
        f = g.one(k, t); d = t - g.kinds[j][0]
        if j and d < .35: f = cv2.addWeighted(f, ease(d / .35), g.one(j - 1, t), 1 - ease(d / .35), 0)
        f = f.copy(); lay(f, block(g.title, 84, 0), 196, GOLD, (1 if g.endsay is None else 1) * (1 - ease((t - g.end + .22) / .22)))
        for a, s in zip(g.T, g.S):
            if a <= t < a + s.sec: o = (ease((t - a) / .4) if a else 1) * (1 - ease((t - a - s.sec + .22) / .22)); lay(f, block(s.say, 60, 0), 318 + 16 * (1 - ease((t - a) / .5)) * (a > 0), CREAM, o)
        q = t - g.end
        if q > 0: lay(f, block(g.endsay or 'Put your stream here.\nIt’s free to start.', 82, 0), 222 + 16 * (1 - ease(q / .5)), CREAM, ease(q / .4)); lay(f, block(g.url, 78 if len(g.url) < 24 else 62, 0), 1290 + 14 * (1 - ease((q - .8) / .5)), CREAM, ease((q - .8) / .45)); lay(f, block(g.cta, 54, 0), 1408, GOLD, ease((q - 1.2) / .45)); lay(f, block('The shows and people in this video are samples.', 28, 0, False, 1.45), 1545, SOFT, ease((q - 1.6) / .45))
        if t > g.dur - .35: f = cv2.convertScaleAbs(f, alpha=max(0., (g.dur - t) / .35))
        return f
    def sound(g, out):
        w = wave.open(f'/home/claude/evo/beats/{g.bed}.wav'); sr = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(-1, w.getnchannels()).astype(np.float32) / 32768; n = int(g.dur * sr); i = int(g.at * sr); L = len(x)
        if x.shape[1] == 1: x = np.repeat(x, 2, 1)
        y = np.zeros((n, 2), np.float32); p = 0; first = True; X = int(1.2 * sr); src = x[i:]
        while p < n: m = min(len(src), n - p); z = src[:m].copy(); (z.__setitem__(slice(0, X), z[:X] * np.linspace(0, 1, min(X, m))[:, None])) if not first else None; y[p:p + m] += z; tail = len(src) == m or p + m >= n; p += max(1, len(src) - X) if len(src) > X * 2 else len(src); first = False
        t = np.arange(int(.09 * sr)) / sr; c = np.sin(2 * np.pi * 620 * t) * (1 - np.exp(-t / .004)) * np.exp(-t / .016) * .10
        for a, *_ in g.TP: j = int(a * sr); y[j:j + len(c)] += c[:max(0, n - j), None]
        e = np.minimum(1, np.minimum(np.arange(n) / (.4 * sr), (n - np.arange(n)) / (2.2 * sr)))[:, None]; (y * e).astype(np.float32).tofile(out + '.f32'); return sr
    def go(g, args):
        g.build(); os.makedirs(f'{C}/how', exist_ok=True)
        if args and args[0] == 'stills':
            Q = [g.frame(round(float(x) * FPS)) for x in args[1:]]; cv2.imwrite(f'/tmp/g_{g.name}.jpg', np.hstack([cv2.resize(q, (324, 576), interpolation=cv2.INTER_AREA) for q in Q]), [1, 88]); return
        o = f'{C}/how/{g.name}'; sr = g.sound(o); n = round(g.dur * FPS)
        r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-f', 'f32le', '-ar', str(sr), '-ac', '2', '-i', o + '.f32', '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], capture_output=True, text=True).stderr; I = float([l for l in r.split('\n') if 'I:' in l][-1].split()[1]); db = -16 - I
        p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', '30', '-i', '-', '-f', 'f32le', '-ar', str(sr), '-ac', '2', '-i', o + '.f32', '-map', '0:v', '-map', '1:a', '-vf', 'scale=720:1280:flags=lanczos', '-af', f'volume={db:.2f}dB,alimiter=limit=0.6:attack=3:release=60:level=false,aresample=44100', '-c:v', 'libx264', '-preset', 'medium', '-crf', '22', '-maxrate', '2300k', '-bufsize', '4600k', '-pix_fmt', 'yuv420p', '-threads', '1', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', o + '.tmp.mp4'], stdin=subprocess.PIPE)
        for i in range(n): p.stdin.write(g.frame(i).tobytes())
        p.stdin.close(); assert p.wait() == 0; os.rename(o + '.tmp.mp4', o + '.mp4'); print(g.name, f'{g.dur:.1f}s', f'gain {db:.1f}', flush=True)
V, VL, VJ = (0, 55, 390, 219), (0, 141, 390, 219), (0, 546, 390, 219); G = {}
def guide(*a, **k): g = Guide(*a, **k); G[g.name] = g; return g
g = guide('ticket', 'A live show', 'velvet', 0, cta='See what’s coming up', endsay='Get your spot\nin the crowd.')
g.step(4.8, 'Pick a show\nand get your ticket.').img(0, 't_page').tap(3.4, 303, 755)
g.step(5.4, 'Add your name and email.\nIt takes about a minute.').img(0, 't_form').see(.2, 90, 640).tap(4.3, 195, 589)
g.step(5.4, 'The show plays right here,\nwherever you are.').img(0, 't_room', V).see(0, 0, 560)
g.step(5.2, 'Talk, tip and wave\nwith everyone watching.').see(.1, 290, 790)
g.step(5.6, 'Or walk into\nthe VR room.').see(0, 0, 700).tap(1.7, 358, 28).room(2.05, 'r_canyon')
g = guide('rooms', 'The VR rooms', 'house', 1.905, 'manifesttexaslive.com/vr', 'Free, on your phone', 'Walk into a room\nright now.')
g.step(4.3, 'Every show plays on the\nbig screen of a room.').room(0, 'flip', 1.2)
g.step(3.9, 'You walk in\nas your own avatar.').room(0, 'you')
g.step(4.3, 'There’s a crowd around you.\nDance and meet people.').room(0, 'r_crowd')
g.step(9.6, 'Pick the room you like.\nEach one is different.').room(0, 'r_canyon').room(3.2, 'r_cyber').room(6.4, 'open', 1.5)
g.step(5.0, 'It runs on your phone.\nNo headset, no app.').img(0, 'r_canyon').see(0, 0, 790, .01)
g = guide('avatar', 'Your avatar', 'trap', 0, 'manifesttexaslive.com/vr', 'Free, on your phone', 'Make yours now.')
g.step(5.2, 'Start with a face\nyou like.').img(0, 'a_open').img(2.4, 'a_who1').see(0, 0, 790, .01)
g.step(5.0, 'Change the hair, the clothes,\nor anything else.').tap(1.2, 204, 407).img(1.35, 'a_hair').tap(3.1, 303, 407).img(3.25, 'a_fit')
g.step(6.6, 'Pick a whole look\nfrom any era.').tap(.95, 83, 407).img(1.1, 'a_st_techno').img(2.9, 'a_st_texas').img(4.7, 'a_st_y2k')
g.step(6.4, 'Take pictures\nin the photo booth.').img(0, 'a_b_snow').tap(1.7, 200, 549).img(1.85, 'a_b_open').tap(3.9, 288, 756).img(4.1, 'a_b_done')
g.step(4.0, 'Then walk into\nthe VR rooms as you.').room(0, 'you')
g = guide('date', 'Date night', 'house', 1.905, 'manifesttexaslive.com/vr/date', 'Free to play', 'Take someone out.')
g.step(4.8, 'Pick who you’re\ntaking out.').img(0, 'g_a').see(0, 0, 790, .01).tap(2.6, 347, 562).img(2.75, 'g_b')
g.step(6.4, 'Dress them up\nfor the night.').img(0, 'g_c').tap(1.6, 61, 553).img(1.75, 'g_d').tap(3.5, 189, 635).img(3.65, 'g_e').tap(5.6, 290, 752)
g.step(3.8, 'Walk in together.').room(0, 'd_out'); g.step(3.6, 'Get them a drink.').room(0, 'd_bar', sp=.8); g.step(3.8, 'Watch the show.').room(0, 'd_floor')
g.step(3.6, 'Hang out, and keep\nthem happy.').room(0, 'd_patio', sp=.64); g.step(4.7, 'Or join the crew\nand work the night.').room(0, 'd_prod')
g = guide('social', 'Manifest Social', 'house', 11.43, 'manifesttexaslive.com/friends', 'Look around first', 'Your friends are\nalready in there.')
g.step(5.2, 'See what your friends\nare up to.').clip(0, 'k_feed', at=-.5).see(0, 0, 660, .01).tap(3.2, 31, 465)
g.step(5.0, 'Marcus is at a show.\nOne tap to join him.').clip(0, 'k_story', at=0).see(0, 0, 790).tap(3.6, 195, 693)
g.step(3.8, 'Now you’re there\nwith him.').room(0, 'in')
g.step(4.8, 'See who’s in a room\nright now.').img(0, 's_tonight').see(0, 0, 490, .01)
g.step(5.2, 'Share your own photos\nand stories.').img(0, 's_make').see(.1, 180, 790).tap(3.4, 195, 505)
g = guide('channels', 'Channels', 'house', 0, 'manifesttexaslive.com', 'Start your channel today')
g.step(5.0, 'Turn the dial to find\nDJs, bands and venues.').clip(0, 'k_dial', at=-.5).see(0, 0, 720, .01)
g.step(5.2, 'Each one has its own page.\nFans follow it here.').clip(0, 'k_page', at=-1.4).tap(2.1, 255, 666)
g.step(5.0, 'Yours shows who came\nand what you earned.').clip(0, 'k_num').see(0, 0, 650)
g.step(6.4, 'You can go live from it\nwhenever you want.').clip(0, 'k_live', at=-.4, hold=(2.3, .55)).see(0, 0, 720).tap(1.7, 76, 257).see(2.1, 400, 790).tap(4.05, 195, 682).see(4.6, 0, 560, .9)
g.step(4.8, 'The next channel\ncould be yours.').img(0, 'n_dial1').see(0, 0, 720).tap(3.3, 195, 678)
g = guide('compete', 'DJ competitions', 'jungle', 5.58, cta='Apply for a spot', endsay='Show them\nwhat you’ve got.')
g.step(4.6, 'Apply for a spot.\nIt’s free.').img(0, 'c_page').see(0, 0, 760, .01).tap(3.3, 195, 645)
g.step(5.2, 'Fill in\none short form.').img(0, 'c_form').scroll(-1, 2290, .01).see(0, 0, 720).scroll(1.7, 2600, 1.4).tap(4.2, 195, 680)
g.step(4.6, 'Manifest picks the DJs\nand emails you.').img(0, 'c_sent').see(0, 0, 620)
g.step(5.2, 'Send a mix, or play live\nfrom your phone.').img(0, 'c_up2').see(0, 0, 720).tap(2.9, 195, 648).img(3.05, 'c_up3')
g.step(4.8, 'Fans vote\nwhile it plays.').clip(0, 'k_vote', V, at=-.6).see(0, 0, 620).tap(2.1, 324, 429)
g.step(5.1, 'Judges score it, and it all\ngoes up on the big screen.').room(0, 'jscore'); g.step(3.4, 'Judges count for half.\nFans count for half.'); g.step(3.5, 'The highest score wins.')
g = guide('judges', 'The Judges’ Chamber', 'velvet', 8.6, 'manifesttexaslive.com/demo', 'Try judging a sample night', 'Sit in for\ntwo minutes.')
g.step(4.2, 'DJs compete here,\nand judges score them.').room(0, 'jwide')
g.step(5.0, 'Judges use their own phone.\nThey get a private link.').img(0, 'j_open', VJ).see(0, 0, 640, .01)
g.step(5.4, 'They hear the mix,\nbut not who made it.').see(.1, 150, 480)
g.step(5.0, 'Then they tap a score\nfrom 1 to 10.').clip(0, 'k_judge', VJ, d=.4).see(0, 230, 560).tap(2.4, 267, 406)
g.step(5.1, 'The scores turn over\non the big screen.').room(0, 'jscore'); g.step(3.4, 'Judges count for half.\nFans count for half.'); g.step(3.5, 'The highest score wins.')
g = guide('lessons', 'Lessons', 'velvet', 17.1, cta='Start your channel today', endsay='Teach yours live.\nIt’s free to start.')
g.step(5.2, 'Watch a producer show\nhow a track was made.').img(0, 'l_on', VL).see(0, 0, 600, .01)
g.step(4.8, 'The track is split\ninto its parts.').see(.1, 390, 790)
g.step(6.4, 'Turn parts on and off\nto make your own mix.').tap(1.1, 282, 622).img(1.25, 'l_mine0_tall', VL).tap(2.8, 56, 708).tap(3.6, 129, 708).tap(4.4, 204, 708).img(4.55, 'l_mine_tall', VL)
g.step(5.2, 'Raise your hand\nand ask a question.').img(0, 'l_hand').see(.1, 400, 790).tap(3.6, 195, 742)
g = guide('booking', 'For venues', 'house', 0, 'manifesttexaslive.com/book', 'Get your price', 'Fill your room twice.')
g.step(4.8, 'Sell your show to people\nwho can’t be there.').img(0, 'k_page').see(0, 0, 560, .01)
g.step(5.0, 'Pick a package.').see(.1, 390, 790).tap(2.8, 31, 706).img(2.95, 'k_club')
g.step(5.4, 'Tell us about\nyour night.').img(0, 'k_form', None, 'k_page').scroll(-1, 1610, .01).see(0, 0, 720).scroll(1.9, 2640, 1.4).tap(4.3, 195, 551)
g.step(4.8, 'You see the price,\nand we write back.').img(0, 'k_sent').see(0, 0, 600)
g.step(4.6, 'The crowd at home goes up\non your screen.').pic(0, 'k_wall')
g = guide('control', 'The control room', 'jungle', 0, cta='Start your channel today', endsay='Run your night\nfrom one phone.')
g.step(4.8, 'One phone runs\nthe whole night.').img(0, 'o_show').see(0, 0, 760, .01)
g.step(5.4, 'One button plays\nwhat’s next.').img(0, 'o_night').see(.1, 330, 790).tap(3.3, 134, 694).img(3.45, 'o_on')
g.step(5.4, 'Votes and scores\ncome in as you watch.').see(0, 40, 470).img(2.2, 'o_on2')
g.step(5.0, 'Then you crown\nthe winner.').img(0, 'o_stand').see(0, 40, 560).tap(3.4, 121, 493)
g.step(4.8, 'It checks itself, and emails\nyou if something breaks.').img(0, 'o_health').see(0, 0, 640)
if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[2] == 'stills': G[sys.argv[1]].go(sys.argv[2:])
    else: [G[n].go([]) for n in sys.argv[1:]]
