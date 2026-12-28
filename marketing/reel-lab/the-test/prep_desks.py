"""Eight empty desks after hours, and the person in bed: python -I prep_desks.py <assets> <out> <bed clip> <track.json>
Desks: StockSnap photos (CC0). The daylight is taken down so the screens light the room, and product logos are painted out. What is on the screens is ours, drawn live in desks.js.
Bed: Coverr, "Girl waking up and using phone", turned upright because it is filmed from straight above. Only the phone's screen is replaced."""
import sys, os, json, subprocess, numpy as np, cv2
A, O, clip, track = sys.argv[1:5]; os.makedirs(O + '/desk', exist_ok=True); os.makedirs(O + '/live/bed', exist_ok=True); D = 900
# id: photo, crop x, y, side, screen corners (top left, top right, bottom right, bottom left), logos to paint out (x, y, radius), exposure, how blue
DESK = {'acc': (92, 262, 0, 640, [[545, 66], [872, -30], [848, 277], [534, 272]], [(655, 282, 9)], .62, .5), 'ads': (106, 262, 0, 640, [[501, 237], [880, 246], [857, 502], [478, 463]], [(680, 228, 9), (730, 604, 26)], .40, .8),
        'site': (139, 172, 0, 565, [[228, 46], [682, 43], [672, 288], [244, 290]], [(458, 326, 13)], .55, .5), 'inbox': (109, 275, 0, 640, [[594, 80], [880, 98], [845, 343], [562, 290]], [], .50, .5), 'sales': (48, 92, 0, 640, [[270, -160], [860, -176], [861, 146], [270, 168]], [(580, 195, 20)], .52, .4),
        'diary': (148, 290, 60, 560, [[517, 200], [697, 217], [650, 408], [474, 364]], [(833, 297, 19)], .52, .5), 'rec': (128, 285, 175, 430, [[447, 262], [515, 262], [540, 492], [472, 507]], [(530, 220, 18)], .50, .7), 'night': (105, 295, 232, 400, [[429, 321], [560, 321], [560, 407], [429, 407]], [], .80, .2)}
Q = {}
for k, (n, x, y, s, q, logos, ex, blue) in DESK.items():
    im = cv2.imread(f'{A}/a{n}.jpg'); m = np.zeros(im.shape[:2], np.uint8); [cv2.circle(m, (a, b), r, 255, -1) for a, b, r in logos]; im = cv2.inpaint(im, m, 5, cv2.INPAINT_TELEA) if logos else im
    c = cv2.resize(im[y:y + s, x:x + s], (D, D), interpolation=cv2.INTER_LANCZOS4).astype(np.float32) / 255; z = D / s; q = np.array([[(a - x) * z, (b - y) * z] for a, b in q], np.float32); Q[k] = (q / D).round(4).tolist()
    c = c ** 1.45 * ex; g = c.mean(2, keepdims=True); c = c * .80 + g * .20; c *= np.array([1 + .16 * blue, 1.0, 1 - .20 * blue], np.float32)
    f = np.zeros((D, D), np.float32); cv2.fillConvexPoly(f, q.astype(np.int32), 1.0); glow = sum(cv2.GaussianBlur(f, (0, 0), r) * w for r, w in ((40, .30), (130, .55), (300, .5))); lit = im[y:y + s, x:x + s]; lit = cv2.resize(lit, (D, D)).astype(np.float32) / 255
    c = c + lit * glow[..., None] * np.array([.62, .52, .44], np.float32); yy, xx = np.mgrid[0:D, 0:D] / D - .5; c *= (1 - .55 * np.clip((xx ** 2 + yy ** 2) * 2, 0, 1) ** 1.2)[..., None]
    cv2.imwrite(f'{O}/desk/{k}.jpg', (np.clip(c, 0, 1) * 255).astype(np.uint8), [1, 93])
T = json.load(open(track)); open(O + '/desk/quads.json', 'w').write(json.dumps({'desk': Q, 'phone': T}))
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', '4', '-t', '22', '-i', clip, '-vf', 'transpose=1,hqdn3d=1.5:1.5:4:4,unsharp=5:5:.5,eq=brightness=.03:contrast=1.06:gamma=1.12', '-q:v', '3', O + '/live/bed/%04d.jpg'], check=True); print(len(os.listdir(O + '/live/bed')), 'bed frames from 4 s, 24 a second')
