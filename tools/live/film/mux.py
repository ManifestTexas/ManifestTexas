"""python3 mux.py song|ours : the whole recap and the short one for stories, from the drawn parts and the music"""
import sys, subprocess, math, wave, numpy as np, os
b = 60 / 140; tag = sys.argv[1]; D = '/home/claude/manifesttexas/tools/live/films'; run = lambda c: subprocess.run(c, shell=True, check=True)
open(f'{D}/tmp/l.txt', 'w').write(''.join(f"file '{D}/tmp/recap_{t}_{i}.mp4'\n" for t, i in (('song', 0), ('song', 1), (tag, 2)))); run(f"ffmpeg -y -v error -f concat -safe 0 -i {D}/tmp/l.txt -c copy {D}/tmp/pic_{tag}.mp4")
A = f"{D}/song/{'cut' if tag == 'song' else 'ours'}.wav"; O = {'song': 'recap', 'ours': 'recap_ours'}[tag]
run(f"ffmpeg -y -v error -i {D}/tmp/pic_{tag}.mp4 -i {A} -map 0:v -map 1:a -c:v libx264 -preset slow -crf 21 -maxrate 9M -bufsize 16M -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart {D}/out/{O}.mp4")
# the short one: the breath, the drop, four ideas, the card. The song's cells are eight beats long, so it can be cut on any of them
V = [(17.5, 44), (52, 60), (92, 101.5)]; U = [(17.5, 52), (92, 101.5)]   # beats of picture, beats of sound
f0 = lambda q: math.ceil(q * b * 30 - 1e-3); sel = '+'.join(f'between(n,{f0(a)},{f0(z) - 1})' for a, z in V); n = sum(f0(z) - f0(a) for a, z in V)
w = wave.open(A); x = np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(-1, 2).astype(np.float32); sr = 44100; o = np.zeros((int(n / 30 * sr) + sr, 2), np.float32); p = 0; k = int(.006 * sr); r = np.linspace(0, 1, k)[:, None]
for a, z in U: y = x[int(a * b * sr):int(z * b * sr) + k].copy(); y[:k] *= r; y[-k:] *= r[::-1]; o[p:p + len(y)] += y; p += int(z * b * sr) - int(a * b * sr)
o = o[:int(n / 30 * sr)]; e = int(1.6 * sr); o[-e:] *= np.linspace(1, 0, e)[:, None] ** 1.5; q = wave.open(f'{D}/tmp/short_{tag}.wav', 'wb'); q.setnchannels(2); q.setsampwidth(2); q.setframerate(sr); q.writeframes(np.clip(o, -32767, 32767).astype('<i2').tobytes()); q.close()
run(f"ffmpeg -y -v error -i {D}/tmp/pic_{tag}.mp4 -i {D}/tmp/short_{tag}.wav -map 0:v -map 1:a -vf \"select='{sel}',setpts=N/30/TB,fade=t=out:st={n / 30 - .6:.2f}:d=0.6\" -r 30 -c:v libx264 -preset slow -crf 21 -maxrate 9M -bufsize 16M -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart {D}/out/{O}_short.mp4")
run(f"cd {D}/out; for f in {O} {O}_short; do ffprobe -v error -show_entries format=duration,size -of csv=p=0 $f.mp4; ffmpeg -hide_banner -nostats -i $f.mp4 -af ebur128=framelog=quiet:peak=true -f null - 2>&1 | grep -E 'I:|Peak:'; done")
