"""Used by render.mjs. Reads frames from it, each one several pictures; averages them in linear light, which is what a real shutter does; and writes a piece of video."""
import sys, struct, subprocess, numpy as np, cv2
OUT, FPS = sys.argv[1:3]; I = sys.stdin.buffer; LIN = ((np.arange(256) / 255) ** 2.2 * 65535).astype(np.float32); BACK = (np.arange(65536) / 65535) ** (1 / 2.2) * 255; ff = None; cv2.setNumThreads(1); rng = np.random.default_rng(1)
def rd(n):
    d = I.read(n)
    if len(d) < n: raise EOFError
    return d
while True:
    try: n = struct.unpack('<I', rd(4))[0]
    except EOFError: break
    s = None
    for _ in range(n): x = cv2.imdecode(np.frombuffer(rd(struct.unpack('<I', rd(4))[0]), np.uint8), 1); s = x if n == 1 else cv2.LUT(x, LIN) if s is None else s + cv2.LUT(x, LIN)
    if n > 1: s = np.clip(BACK[(s / n + .5).astype(np.uint16)] + rng.random(s.shape[:2], dtype=np.float32)[..., None], 0, 255).astype(np.uint8)
    if ff is None: h, w = s.shape[:2]; ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{w}x{h}', '-r', FPS, '-i', '-', '-vf', 'scale=out_range=tv:out_color_matrix=bt709', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '9', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-threads', '1', OUT], stdin=subprocess.PIPE)
    ff.stdin.write(s.tobytes())
ff.stdin.close(); sys.exit(ff.wait())
