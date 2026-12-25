# The black-and-gold grade: python3 duo.py OUT in...   lays them side by side
import cv2, sys, numpy as np
P = [(0, (0, 0, 0)), (.22, (34, 23, 9)), (.5, (140, 100, 46)), (.78, (232, 196, 128)), (1, (255, 249, 232))]
def duo(im, lo=.03, hi=.92, g=1.0):
    y = (im[..., 2] * .36 + im[..., 1] * .52 + im[..., 0] * .12).astype(np.float32) / 255; y = np.clip((y - lo) / (hi - lo), 0, 1) ** g; xs = [p[0] for p in P]
    return np.dstack([np.interp(y, xs, [p[1][c] for p in P]) for c in (2, 1, 0)]).astype(np.uint8)
if __name__ == '__main__': cv2.imwrite(sys.argv[1], np.hstack([duo(cv2.imread(f)) for f in sys.argv[2:]]), [1, 88])
