"""Cuts a plant out of blue-screen time-lapse, whole, and stands it upright on its root.
python -I cutout.py <clip> <out dir> <root x> <root y> <turn, degrees> <half width> <height> <junk box x0,y0,x1,y1 or -> <frame:step,frame:step,...,last>"""
import sys, cv2, numpy as np, concurrent.futures as cf
clip, out, rx, ry, turn, hw, ht, junk, plan = sys.argv[1:10]; rx, ry, turn, hw, ht = float(rx), float(ry), float(turn), int(hw), int(ht)
P = plan.split(','); pick = []
for a, b in zip(P[:-1], P[1:]): f, st = map(int, a.split(':')); pick += range(f, int(b.split(':')[0]), st)
M = cv2.getRotationMatrix2D((rx, ry), turn, 1); M[0, 2] += hw - rx; M[1, 2] += ht - ry
ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def one(job):
    n, im = job; f = im.astype(np.float32); b, g, r = f[..., 0], f[..., 1], f[..., 2]; m = np.maximum(r, .88 * g); k = (b - m) / (b + 14)
    a = 1 - ss(k, .02, .20)
    if junk != '-': x0, y0, x1, y1 = map(int, junk.split(',')); a[y0:y1, x0:x1] = 0
    c, lab, st, _ = cv2.connectedComponentsWithStats((a > .4).astype(np.uint8)); keep = np.isin(lab, [i for i in range(1, c) if st[i, 4] > 2600]); a *= cv2.dilate(keep.astype(np.uint8), np.ones((5, 5))) ; a = cv2.GaussianBlur(a, (0, 0), .8); a = ss(a, .18, .9)
    f[..., 0] = np.minimum(b, np.maximum(r, g * .8))                              # no blue left on the edges
    o = np.dstack([f * a[..., None], a * 255]); o = cv2.warpAffine(o, M, (hw * 2, ht), flags=cv2.INTER_AREA if 0 else cv2.INTER_LINEAR); al = o[..., 3:] / 255; o[..., :3] /= np.maximum(al, 1e-3); cv2.imwrite(f'{out}/{n:04d}.webp', np.clip(o, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90])
v = cv2.VideoCapture(clip); want = {f: i + 1 for i, f in enumerate(pick)}; i = 0; jobs = []
with cf.ThreadPoolExecutor(4) as x:
    while i <= max(pick):
        ok, im = v.read()
        if not ok: break
        if i in want: jobs.append(x.submit(one, (want[i], im)))
        i += 1
    [j.result() for j in jobs]
print(len(jobs), 'frames', hw * 2, ht)
