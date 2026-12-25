# frames -> the black-and-gold loop: grade, blend the last second into the first, encode. cut.py v|w  (reads /tmp/loop_club_v, writes livesite/img/room + assets/media)
import cv2, numpy as np, subprocess, sys, os
sys.path.insert(0, '/home/claude/manifesttexas/tools/live/film'); from duo import P
F = sys.argv[1]; SRC = f'/tmp/loop_club_{F}'; WT = '/home/claude/manifesttexas'; N, FD = 144, 24
QUAD = {'v': (.113, .344, .885, .592), 'w': (.2935, .251, .703, .655)}[F]   # the screen, as parts of the picture
OW, OH = {'v': (720, 1280), 'w': (1600, 900)}[F]
im0 = cv2.imread(f'{SRC}/f0000.jpg'); h, w = im0.shape[:2]
X, Y = np.meshgrid(np.linspace(0, 1, w, dtype=np.float32), np.linspace(0, 1, h, dtype=np.float32)); x0, y0, x1, y1 = QUAD
sm = lambda v: v * v * (3 - 2 * v)
d = np.maximum(np.abs(X - (x0 + x1) / 2) / ((x1 - x0) / 2), np.abs(Y - (y0 + y1) / 2) / ((y1 - y0) / 2) * 1.16); inner = 1 - .62 * sm(np.clip((1 - d) / .34, 0, 1))
a, b, k = {'v': (.60, .92, .30), 'w': (.66, 1.0, .38)}[F]; floor = 1 - (1 - k) * sm(np.clip((Y - a) / (b - a), 0, 1))
MASK = (inner * floor * 256).astype(np.uint16)
xs = [p[0] for p in P]; g = np.clip((np.arange(256) / 255 - .035) / .865, 0, 1) ** 1.04
LUT = np.dstack([np.interp(g, xs, [p[1][c] for p in P]) for c in (2, 1, 0)]).astype(np.uint8).reshape(256, 1, 3)
def grade(im):
    y = cv2.transform(im, np.float32([[.12, .52, .36]])).astype(np.uint16); y = ((y * MASK) >> 8).astype(np.uint8); return cv2.LUT(cv2.merge([y, y, y]), LUT)
def calm(im):   # light-up boots in the crowd read as floating jars once the picture is black and gold: take them out
    if F != 'v': return im
    t = int(im.shape[0] * .69); r = im[t:]; b, g, d = [c.astype(np.int16) for c in cv2.split(r)]
    m = ((g > 95) & (d * 20 < g * 11) & (b * 20 < g * 13)).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    if m.any(): im = im.copy(); im[t:] = cv2.inpaint(r, cv2.dilate(m, np.ones((9, 9), np.uint8)), 5, cv2.INPAINT_TELEA)
    return im
def frame(i):
    a = calm(cv2.imread(f'{SRC}/f{i:04d}.jpg'))
    if i < FD: b = calm(cv2.imread(f'{SRC}/f{i + N:04d}.jpg')); t = sm((i + .5) / FD); a = cv2.addWeighted(a, t, b, 1 - t, 0)   # the end of the take melts into its start
    return grade(a)
if __name__ == '__main__':
    os.makedirs(f'{WT}/assets/media', exist_ok=True); out = f'{WT}/assets/media/room-club-{F}1.mp4'
    vw, vh = {'v': (576, 1024), 'w': (1280, 720)}[F]; dn = 'hqdn3d=3:2:8:8'   # two files: HEVC (small, iPhones and Macs) and H.264 (everyone else)
    p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{w}x{h}', '-r', '24', '-i', '-',
        '-filter_complex', f'[0:v]{dn},split[a][b];[a]scale={vw}:{vh}:flags=lanczos,format=yuv420p[x];[b]scale={int(vw * .9375 / 2) * 2}:{int(vh * .9375 / 2) * 2}:flags=lanczos,format=yuv420p[y]',
        '-map', '[x]', '-c:v', 'libx265', '-tag:v', 'hvc1', '-preset', 'medium', '-crf', {'v': '32', 'w': '32'}[F], '-x265-params', 'log-level=error', '-movflags', '+faststart', out.replace('.mp4', '-h.mp4') + '.tmp.mp4',
        '-map', '[y]', '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', {'v': '33', 'w': '33'}[F], '-g', '96', '-movflags', '+faststart', out + '.tmp.mp4'], stdin=subprocess.PIPE)
    for i in range(N):
        im = frame(i); p.stdin.write(im.tobytes())
        if i == 0: cv2.imwrite(f'{WT}/livesite/img/room/club-{F}1.webp', cv2.resize(im, (OW, OH), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 70])
    p.stdin.close(); assert p.wait() == 0; os.replace(out + '.tmp.mp4', out); h2 = out.replace('.mp4', '-h.mp4'); os.replace(h2 + '.tmp.mp4', h2); print(h2, os.path.getsize(h2) // 1024, 'KB'); print(out, os.path.getsize(out) // 1024, 'KB', os.path.getsize(f'{WT}/livesite/img/room/club-{F}1.webp') // 1024, 'KB still')
