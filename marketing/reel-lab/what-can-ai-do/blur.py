"""python blur.py <pictures> <frames>: averages the several pictures of a moving frame into one, in linear light, which is what a real shutter does."""
import sys, os, shutil, re, numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
A, B = sys.argv[1:3]
LIN = ((np.arange(256) / 255) ** 2.2).astype(np.float32)
def one(k_fs):
    k, fs = k_fs; o = f'{B}/{k}.jpg'
    if len(fs) == 1: shutil.copyfile(f'{A}/{fs[0]}', o); return 0
    s = sum(LIN[np.asarray(Image.open(f'{A}/{f}').convert('RGB'))] for f in fs) / len(fs)
    Image.fromarray((s ** (1 / 2.2) * 255 + .5).astype(np.uint8)).save(o, quality=95, subsampling=0); return 1
if __name__ == '__main__':
    os.makedirs(B, exist_ok=True); g = {}
    for f in sorted(os.listdir(A)):
        if re.fullmatch(r'\d{5}(_\d+)?\.jpg', f): g.setdefault(f[:5], []).append(f)
    with ProcessPoolExecutor(4) as x: print('frames', len(g), 'blurred', sum(x.map(one, g.items(), chunksize=16)))
