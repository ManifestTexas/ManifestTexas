import sys, subprocess, numpy as np
from numpy.lib.stride_tricks import sliding_window_view as sw
SR = 44100
def load(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-vn', '-ac', '2', '-ar', str(SR), '-f', 's16le', '-'], capture_output=True).stdout, np.int16).astype(float).reshape(-1, 2) / 32768
def pops(x, k=8, e0=.02):
    y = np.abs(np.diff(x.mean(1), 2)); n = int(SR * .004); e = np.array([y[i:i + n].max() for i in range(0, len(y) - n, n)]); med = np.median(sw(np.pad(e, (15, 15), 'edge'), 31), axis=1); i = np.flatnonzero((e / (med + 2e-3) > k) & (e > e0)); return len(i), float(e.max())
if __name__ == '__main__':
    for f in sys.argv[1:]: x = load(f); c, m = pops(x); print(f"{f.split('/')[-1]:26} {len(x) / SR:5.1f} s  pops {c:4d}  sharpest {m:.2f}")
