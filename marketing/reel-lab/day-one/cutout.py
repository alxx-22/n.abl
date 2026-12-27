"""Cuts flowers filmed on black out of their background, so they can overlap like a real bed.
python -I cutout.py <frames dir> <out dir> <x0> <x1> [step]"""
import sys, glob, os, numpy as np, cv2
from multiprocessing import Pool
src, out, x0, x1 = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); step = int(sys.argv[5]) if len(sys.argv) > 5 else 2
os.makedirs(out, exist_ok=True); F = sorted(glob.glob(src + '/*.jpg'))[::step]
def one(a):
    k, f = a; im = cv2.imread(f)[:, x0:x1]; m = im.max(2).astype(np.float32)
    s = (m > 26).astype(np.uint8); s = cv2.morphologyEx(s, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))
    n, lab, st, _ = cv2.connectedComponentsWithStats(s); keep = np.zeros_like(s)
    for i in range(1, n):
        if st[i, 4] > 1500: keep[lab == i] = 1
    al = cv2.GaussianBlur(cv2.erode(keep, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 1.3)
    h, w = al.shape; y = np.arange(h)[:, None] / h; x = np.arange(w)[None] / w
    sm = lambda a, b, v: (lambda q: q * q * (3 - 2 * q))(np.clip((v - a) / (b - a), 0, 1))
    al = al * sm(0, .05, x) * sm(1, .95, x)
    # a bud the camera cropped at the top gets a rounded tip instead of a flat one
    row = (al[3] > .5).astype(np.int8); e = np.flatnonzero(np.diff(np.r_[0, row, 0]))
    X = np.arange(w)[None].astype(np.float32); Y = np.arange(h)[:, None].astype(np.float32)
    for a, b in zip(e[::2], e[1::2]):
        hw = max(6, (b - a) / 2); u = (X - (a + b) / 2) / hw; depth = min(hw * 1.25, h * .16)
        cut = 6 + depth * u * u; near = np.abs(u) < 1.55
        al = np.where(near, al * np.clip((Y - cut) / 2.5 + .5, 0, 1), al)
    cv2.imwrite(f'{out}/{k + 1:04d}.webp', np.dstack([im, (np.clip(al, 0, 1) * 255).astype(np.uint8)]), [cv2.IMWRITE_WEBP_QUALITY, 88])
if __name__ == '__main__':
    with Pool(4) as p: p.map(one, list(enumerate(F)))
    print(out, len(F))
