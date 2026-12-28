"""Cuts the two snails out of their photos, and grows the road the first one is on: python -I prep_snail.py <photo dir> <foot dir>
Both photos are CC0, from iNaturalist (111402005 and 75352211). The animals are unchanged; the film only moves them."""
import sys, cv2, numpy as np
src, out = sys.argv[1].rstrip('/') + '/', sys.argv[2].rstrip('/') + '/'
def cut(name, body, feelers, band, soft=1.4):
    """body: a traced outline. feelers: [points, width]. grabCut settles the last `band` pixels of the body; the feelers are kept as traced."""
    im = cv2.imread(src + name); h, w = im.shape[:2]; P = np.zeros((h, w), np.uint8); cv2.fillPoly(P, [np.array(body, np.int32)], 1); k = np.ones((3, 3), np.uint8)
    m = np.full((h, w), cv2.GC_BGD, np.uint8); m[cv2.dilate(P, k, iterations=band) > 0] = cv2.GC_PR_BGD; m[P > 0] = cv2.GC_PR_FGD; m[cv2.erode(P, k, iterations=band) > 0] = cv2.GC_FGD
    cv2.grabCut(im, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 5, cv2.GC_INIT_WITH_MASK); f = ((m == 1) | (m == 3)).astype(np.uint8)
    f = cv2.morphologyEx(cv2.morphologyEx(f, cv2.MORPH_OPEN, np.ones((7, 7), np.uint8)), cv2.MORPH_CLOSE, np.ones((11, 11), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(f); f = (lab == 1 + st[1:, 4].argmax()).astype(np.uint8)
    for pts, th in feelers:
        for a, b in zip(pts, pts[1:]): cv2.line(f, a, b, 1, th, cv2.LINE_AA)
        cv2.circle(f, pts[-1], int(th * .75), 1, -1)
    al = np.clip((cv2.GaussianBlur(f.astype(np.float32), (0, 0), soft) - .38) / .4, 0, 1); ys, xs = np.where(f); x, X, y, Y = xs.min() - 10, xs.max() + 10, ys.min() - 10, ys.max() + 10
    return im, al, (x, y, X, Y)
def quilt(tiles, H, W, p=300, o=90, seed=3):
    """grows a texture: patches chosen to agree with their neighbours, joined along the path where they differ least"""
    rng = np.random.default_rng(seed); used = [np.zeros(t.shape[:2], np.float32) for t in tiles]; O = np.zeros((H + p, W + p, 3), np.float32); s = p - o
    def seam(e): D = e.copy(); [D.__setitem__(i, D[i] + np.minimum(np.minimum(np.r_[9e9, D[i - 1][:-1]], D[i - 1]), np.r_[D[i - 1][1:], 9e9])) for i in range(1, len(D))]; j = int(D[-1].argmin()); J = [j]; [J.append(max(0, J[-1] - 1) + int(D[i][max(0, J[-1] - 1):J[-1] + 2].argmin())) for i in range(len(D) - 2, -1, -1)]; return J[::-1]
    for y in range(0, H, s):
        for x in range(0, W, s):
            best, be, spot = None, 9e18, None
            for _ in range(160):
                n = rng.integers(len(tiles)); T = tiles[n]; a, b = rng.integers(T.shape[0] - p + 1), rng.integers(T.shape[1] - p + 1); q = T[a:a + p, b:b + p]; e = 2600 * used[n][a:a + p, b:b + p].mean()      # a stone that has been used is worth avoiding
                if x: e += ((q[:, :o] - O[y:y + p, x:x + o]) ** 2).mean()
                if y: e += ((q[:o] - O[y:y + o, x:x + p]) ** 2).mean()
                if e < be: best, be, spot = q, e, (n, a, b)
            n, a, b = spot; used[n][a:a + p, b:b + p] += 1; M = np.ones((p, p), np.float32)
            if x: J = seam(((best[:, :o] - O[y:y + p, x:x + o]) ** 2).sum(2)); [M.__setitem__((i, slice(0, j)), 0) for i, j in enumerate(J)]
            if y: J = seam(((best[:o] - O[y:y + o, x:x + p]) ** 2).sum(2).T); [M.__setitem__((slice(0, j), i), 0) for i, j in enumerate(J)]
            M = cv2.GaussianBlur(M, (0, 0), 1.5)[..., None] if x or y else M[..., None]; O[y:y + p, x:x + p] = O[y:y + p, x:x + p] * (1 - M) + best * M
    return O[:H, :W]
if __name__ == '__main__':
    im, al, (x, y, X, Y) = cut('111402005.jpeg', [(378, 930), (450, 880), (560, 820), (622, 800), (612, 700), (640, 610), (720, 530), (830, 497), (930, 505), (1020, 560), (1090, 640), (1130, 700), (1150, 735), (1260, 742), (1380, 765), (1450, 765), (1488, 800), (1490, 880), (1450, 915), (1360, 938), (1230, 925), (1100, 918), (950, 925), (800, 925), (600, 925), (480, 932)],
        [([(1455, 780), (1510, 730), (1590, 668), (1672, 610)], 13), ([(1450, 822), (1530, 830), (1600, 836), (1652, 840)], 13), ([(1465, 885), (1500, 912), (1524, 940)], 13), ([(1470, 845), (1520, 850)], 11)], 14)
    a = np.dstack([im, (al * 255).astype(np.uint8)])[y:Y, x:X]; cv2.imwrite(out + 'archie.png', a); print('archie', a.shape)
    im, al, (x, y, X, Y) = cut('75352211.jpg', [(232, 690), (330, 672), (450, 655), (448, 590), (490, 480), (570, 380), (680, 310), (800, 292), (900, 330), (1000, 400), (1070, 500), (1110, 610), (1160, 700), (1175, 716), (1300, 730), (1440, 750), (1545, 770), (1620, 820), (1625, 900), (1590, 950), (1500, 1010), (1400, 1042), (1250, 1045), (1100, 1030), (950, 1025), (800, 990), (650, 940), (500, 870), (380, 800), (290, 740)],
        [([(1555, 780), (1640, 700), (1740, 600), (1850, 522)], 19), ([(1530, 855), (1600, 868), (1700, 878)], 26), ([(1600, 835), (1660, 815), (1718, 802)], 15), ([(1610, 905), (1650, 950), (1682, 1000)], 20)], 12)
    a = np.dstack([im, (al * 255).astype(np.uint8)])[y:Y, x:X]; a = cv2.resize(a, None, fx=.85, fy=.85, interpolation=cv2.INTER_AREA); cv2.imwrite(out + 'racer.png', a); print('racer', a.shape)
    k = .8; T = [cv2.resize(t, None, fx=k, fy=k, interpolation=cv2.INTER_AREA).astype(np.float32) for t in (im[:285], im[1075:])]; T += [t[::-1, ::-1] for t in T]      # clear road above and below the snail, and the same turned round. Never mirrored: mirrors make faces
    r = quilt(T, 2160, 1500, 226, 70); cv2.imwrite(out + 'road.jpg', r, [cv2.IMWRITE_JPEG_QUALITY, 92]); print('road', r.shape)
