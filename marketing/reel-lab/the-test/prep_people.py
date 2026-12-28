"""Nine real people at work, 24 frames a second, packed nine to a picture: live/work/0001.jpg and so on.
   python -I prep_people.py <foot>        (needs numpy, cv2 and ffmpeg. The clips are Coverr's: free for business use)
   Colour and brightness only. Nobody in them is changed: a square is swapped for an empty desk, the way those tests swap a picture."""
import sys, os, subprocess, numpy as np, cv2
foot = sys.argv[1]; N, FR = 640, 100; os.makedirs(f'{foot}/live/work', exist_ok=True)
# clip, second it starts, left edge of the square, brightness to aim for. Squares 0, 4 and 6 are the three that go
P = [('coverr-a-freelancer-checks-his-to-do-list-9529', .6, 40, 104), ('coverr-a-designer-interacts-with-a-chatbot-making-writing-code-8556', 2, 420, 92), ('coverr-young-man-typing-on-a-laptop-1550', 5, 420, 112),
     ('coverr-urban-call-woman-on-the-phone', 2, 560, 116), ('coverr-a-man-happily-talks-on-a-virtual-meeting-9706', 3, 270, 126), ('coverr-a-guy-is-typing-something-on-the-whiteboard-426', 7, 840, 120),
     ('coverr-woman-answering-the-phone-at-her-desk-3573', 8.2, 470, 96), ('coverr-a-broker-working-with-a-candlestick-chart-7524', 9, 330, 66), ('coverr-a-girl-writes-a-reminder-on-a-sticky-note-7378', 2, 480, 122)]
def pipe(slug, a, x): return subprocess.Popen(['ffmpeg', '-v', 'error', '-ss', str(a), '-i', f'https://cdn.coverr.co/videos/{slug}/1080p.mp4', '-t', '4.6', '-vf', f"scale=-2:1080,crop=1080:1080:'min({x},iw-1080)':0,scale={N}:{N}:flags=lanczos,fps=24", '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-'], stdout=subprocess.PIPE)
pp = [pipe(s, a, x) for s, a, x, _ in P]; G = [None] * 9; last = [None] * 9
for f in range(1, FR + 1):
    S = np.zeros((3 * N, 3 * N, 3), np.uint8)
    for i, p in enumerate(pp):
        b = p.stdout.read(N * N * 3); im = np.frombuffer(b, np.uint8).reshape(N, N, 3) if len(b) == N * N * 3 else last[i]; last[i] = im
        if G[i] is None:                                                   # one curve for each clip, set on its first frame
            y = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(float); lo, hi = np.percentile(y, [.8, 99.6]); u = np.clip((np.arange(256) - lo) / max(60, hi - lo), 0, 1); g = min(np.linspace(.45, 1.5, 60), key=lambda g: abs((u[y.astype(int)] ** g).mean() * 255 - P[i][3])); G[i] = np.clip(6 + 246 * u ** g, 0, 255).astype(np.uint8)
        x = cv2.LUT(im, G[i]).astype(np.float32); m = x.mean(2, keepdims=True); x = (m + (x - m) * (.55 if i == 1 else 1.12)) * np.array([.95, 1.0, 1.04], np.float32); S[i // 3 * N:i // 3 * N + N, i % 3 * N:i % 3 * N + N] = np.clip(x, 0, 255)
    cv2.imwrite(f'{foot}/live/work/{f:04d}.jpg', S, [1, 90])
[p.kill() for p in pp]; print(FR, 'frames of nine people')
