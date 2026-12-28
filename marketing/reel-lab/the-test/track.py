"""Follows the phone's screen in the bed clip: python -I track.py <clip.mp4> <first s> <last s> <reference s> <out.json>
Four corners a frame, on the clip turned upright (90 degrees clockwise), in the order top left, top right, bottom right, bottom left."""
import sys, json, cv2, numpy as np
clip, a, b, ref, out = sys.argv[1], *map(float, sys.argv[2:5]), sys.argv[5]; v = cv2.VideoCapture(clip); fps = v.get(5); A, B, K = int(a * fps), int(b * fps), int(ref * fps); F = []
v.set(1, A)
for i in range(A, B + 1): ok, f = v.read(); F.append(cv2.rotate(f, cv2.ROTATE_90_CLOCKWISE))
Q0 = np.array([[354, 1346], [477, 1353], [462, 1613], [336, 1606]], np.float32); G = [cv2.cvtColor(f, cv2.COLOR_BGR2GRAY) for f in F]; Q = {K: Q0}; S = cv2.SIFT_create(3000, contrastThreshold=.01)
for step in (1, -1):
    k = K
    while A <= k + step <= B:
        q = Q[k]; m = np.zeros_like(G[0]); cv2.fillConvexPoly(m, q.astype(int), 255); p = cv2.goodFeaturesToTrack(G[k - A], 160, .01, 4, mask=cv2.erode(m, np.ones((5, 5)))); n, st, e = cv2.calcOpticalFlowPyrLK(G[k - A], G[k + step - A], p, None, winSize=(25, 25), maxLevel=3)
        r, st2, _ = cv2.calcOpticalFlowPyrLK(G[k + step - A], G[k - A], n, None, winSize=(25, 25), maxLevel=3); good = (st.ravel() == 1) & (np.abs(p - r).reshape(-1, 2).max(1) < 1.0); H, inl = cv2.findHomography(p[good], n[good], cv2.RANSAC, 1.5)
        if H is None or good.sum() < 12: print('lost at', (k + step) / fps, good.sum()); break
        Q[k + step] = cv2.perspectiveTransform(q[None], H)[0]; k += step
json.dump({'fps': fps, 'first': min(Q), 'q': [[[round(float(z), 2) for z in c] for c in Q[i]] for i in sorted(Q)]}, open(out, 'w')); print(len(Q), min(Q) / fps, max(Q) / fps)
T = []
for i in sorted(Q)[::max(1, len(Q) // 11)]: g = F[i - A].copy(); cv2.polylines(g, [Q[i].astype(int)], True, (0, 255, 255), 2); T.append(cv2.resize(g[1230:1720, 200:620], None, fx=.7, fy=.7))
cv2.imwrite(out.replace('.json', '.png'), np.hstack(T[:12]))
