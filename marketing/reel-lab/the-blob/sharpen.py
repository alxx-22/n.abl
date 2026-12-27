"""Cuts an upright 1080 x 1920 shot out of a wide clip.
python -I sharpen.py <weights or plain> <out dir> <clip> <start s> <seconds> <speed> <middle of the crop, 0-1> [<crop height, 0-1> <middle, 0-1>] [--one]
A 1080p clip only needs "plain": a clean resize and a little edge. A 720p clip goes soft, so give the path of
realesr-general-x4v3.pth (github.com/xinntao/Real-ESRGAN, BSD-3-Clause) and it is redrawn at full size, 4 to 5 seconds a frame.
Redrawing sharpens what is there. It is not for faces or for small print: it would make them up."""
import sys, os, subprocess
one = '--one' in sys.argv; a = [x for x in sys.argv[1:] if x != '--one']; W8, out, clip, t0, dur, sp, cx = a[0], a[1], a[2], *map(float, a[3:7]); ch, cy = (float(a[7]), float(a[8])) if len(a) > 8 else (1.0, .5)
p = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', clip], capture_output=True, text=True).stdout.split(','); w, h = int(p[0]), int(p[1])
H = int(h * ch) // 2 * 2; Wc = int(H * 9 / 16) // 2 * 2; X = int(min(max(cx * w - Wc / 2, 0), w - Wc)); Y = int(min(max(cy * h - H / 2, 0), h - H)); os.makedirs(out, exist_ok=True); num = '1' if one else str(round(dur * 30))
if W8 == 'plain':                                                       # a sped-up shot is blurred the way a slow shutter would
    blur = f'tmix=frames={min(8, round(sp))},' if sp >= 2 else ''
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(t0), '-t', str(dur * sp + .3), '-i', clip, '-vf', f'{blur}crop={Wc}:{H}:{X}:{Y},setpts=PTS/{sp},fps=30,scale=1080:1920:flags=lanczos,unsharp=7:7:.7', '-frames:v', num, '-q:v', '2', '-pix_fmt', 'yuvj444p', out + '/%04d.jpg'], check=True)
    print(out, len(os.listdir(out)), 'frames, plain, from', f'{Wc}x{H}'); sys.exit()
import numpy as np, torch, torch.nn as nn, torch.nn.functional as F, cv2
class Net(nn.Module):                                                  # SRVGGNetCompact, as published
    def __init__(s, nf=64, nc=32):
        super().__init__(); L = [nn.Conv2d(3, nf, 3, 1, 1), nn.PReLU(nf)]
        for _ in range(nc): L += [nn.Conv2d(nf, nf, 3, 1, 1), nn.PReLU(nf)]
        s.body = nn.ModuleList(L + [nn.Conv2d(nf, 48, 3, 1, 1)]); s.up = nn.PixelShuffle(4)
    def forward(s, x):
        y = x
        for l in s.body: y = l(y)
        return s.up(y) + F.interpolate(x, scale_factor=4, mode='nearest')
torch.set_num_threads(int(os.environ.get('THREADS', 4))); d = torch.load(W8, map_location='cpu', weights_only=True); net = Net(); net.load_state_dict(d.get('params', d)); net.eval()
ih = min(H, 760) // 2 * 2; iw = int(ih * 9 / 16) // 2 * 2              # soft sources hold no more than this; the net puts the edges back
raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(t0), '-t', str(dur * sp + .2), '-i', clip, '-vf', f'crop={Wc}:{H}:{X}:{Y},setpts=PTS/{sp},fps=30,scale={iw}:{ih}:flags=area', '-frames:v', num, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
V = np.frombuffer(raw, np.uint8).reshape(-1, ih, iw, 3)
with torch.inference_mode():
    for i, f in enumerate(V):
        y = net(torch.from_numpy(f.copy()).permute(2, 0, 1)[None].float() / 255)[0].clamp(0, 1).permute(1, 2, 0).numpy(); y = cv2.resize(y, (1080, 1920), interpolation=cv2.INTER_AREA)
        b = cv2.resize(f.astype(np.float32) / 255, (1080, 1920), interpolation=cv2.INTER_CUBIC); y = np.clip(.82 * y + .18 * b, 0, 1)   # a little of the original keeps it from looking painted
        cv2.imwrite(f'{out}/{i + 1:04d}.jpg', (y[..., ::-1] * 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 95])
print(out, len(V), 'frames from', f'{Wc}x{H}')
