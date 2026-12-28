"""Cuts every still square in the film: python -I prep_stills.py <assets dir> <out dir>. Street photos: UK-Road-DashCam (MIT). Street clips: Coverr."""
import sys, os, json, random, subprocess
from PIL import Image, ImageFilter, ImageEnhance, ImageDraw, ImageFont
A, O = sys.argv[1:3]
def dash(f): return Image.open(f'{A}/dash/{f}.jpg').convert('RGB')
def clip(k, t):
    p = f'{O}/_t.png'; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(t), '-i', f'{A}/src/{k}.mp4', '-frames:v', '1', p], check=True); return Image.open(p).convert('RGB')
def look(im, b=1.06, c=1.08, s=1.18): return ImageEnhance.Color(ImageEnhance.Contrast(ImageEnhance.Brightness(im).enhance(b)).enhance(c)).enhance(s)
def smudge(im, *boxes):                                                 # number plates
    for x0, y0, x1, y1 in boxes: r = im.crop((x0, y0, x1, y1)); im.paste(r.resize((max(1, r.width // 26), max(1, r.height // 26))).resize(r.size, Image.BILINEAR).filter(ImageFilter.GaussianBlur(6)), (x0, y0))
    return im
def sq(im, x, y, w, size=600, **k): return look(im.crop((x, y, x + w, y + w)).resize((size, size), Image.LANCZOS), **k)
def save(im, p): os.makedirs(os.path.dirname(f'{O}/{p}'), exist_ok=True); im.save(f'{O}/{p}', quality=93)
def soft(im, x0, y0, x1, y1, r=16): m = Image.new('L', im.size, 0); ImageDraw.Draw(m).rectangle((x0, y0, x1, y1), fill=255); im.paste(im.filter(ImageFilter.GaussianBlur(r)), (0, 0), m.filter(ImageFilter.GaussianBlur(6))); return im
RED = soft(clip('cross2', 5.6), 650, 200, 1080, 350, 24)               # an advert on the side of the bus
h = dash('h42_44'); hero = look(h.crop((2442, 180, 3702, 1440)), 1.04, 1.10, 1.25); m = Image.new('L', hero.size, 0); ImageDraw.Draw(m).rectangle((62, 878, 148, 930), fill=255); hero.paste(hero.filter(ImageFilter.GaussianBlur(26)), (0, 0), m.filter(ImageFilter.GaussianBlur(9))); save(hero, 'hero.jpg')
b = h.crop((1900, 0, 3115, 2160)).resize((540, 960)); b.paste(b.crop((0, 380, 540, 520)).resize((540, 420)), (0, 540)); b = look(b, 1.14, .96, .62).filter(ImageFilter.GaussianBlur(26)); b = Image.composite(Image.new('RGB', b.size, (150, 140, 124)), b, Image.linear_gradient('L').resize(b.size).point(lambda v: int(v * .80))); r, g, bl = b.split(); save(Image.merge('RGB', (r.point(lambda v: min(255, int(v * 1.02))), g, bl.point(lambda v: int(v * .95)))), 'back.jpg')       # warm, and none of the wet road's mauve
D = json.load(open(f'{A}/det.json')); box = lambda f, cls, n=0: [d for d in sorted(D[f + '.jpg'], key=lambda d: -d[1]) if d[0] == cls][n][2:6]
def around(f, cls, n=0, k=1.15, im=None, dy=0):
    x, y, w, hh = box(f, cls, n); c = max(w, hh) * k; return sq(im or dash(f), int(min(x + w / 2 - c / 2, 2560 - c)), int(y + hh / 2 - c / 2 + dy * c), int(c))
bus = [around('f_000_055', 'bus'), sq(RED, 170, 0, 820), sq(dash('f_040_035'), 300, 210, 620), around('f_018_035', 'bus', 0, 1.02), around('f_092_055', 'light', 0, 1.5), sq(dash('f_074_008'), 1500, 330, 560), sq(dash('f_020_035'), 700, 260, 700), smudge(around('f_002_055', 'bus'), (165, 415, 370, 480)), around('f_052_008', 'bus', 0, 1.1)]
bike = [sq(clip('ny', 6), 840, 0, 1080), sq(dash('f_024_035'), 60, 330, 640), sq(clip('bike3', 2), 760, 60, 900), sq(dash('f_028_055'), 200, 300, 620), sq(clip('moto', 11), 560, 200, 760), sq(dash('f_074_035'), 0, 250, 700), sq(clip('bike4', 8), 1000, 330, 640), sq(dash('f_118_035'), 500, 200, 760), sq(clip('ny', 1), 180, 480, 560)]
hyd = [smudge(sq(dash(f), x, y, w), *((300, 385, 440, 445),) if f == 'f_060_008' else ()) for f, x, y, w in (('f_022_008', 1640, 220, 900), ('f_020_035', 60, 220, 760), ('f_040_035', 0, 230, 800), ('f_034_055', 1050, 150, 800), ('f_060_008', 700, 330, 700), ('f_006_055', 1500, 200, 760), ('f_114_035', 200, 200, 800), ('f_028_055', 150, 250, 800), ('f_092_035', 300, 260, 760))]
soft(bus[6], 50, 195, 600, 285, 14); soft(hyd[1], 60, 215, 600, 300, 12)      # real shops' names
for n, L in (('bus', bus), ('bike', bike), ('hyd', hyd)): [save(im, f'{n}/{i}.jpg') for i, im in enumerate(L)]
random.seed(4); SETS = dict(trees=['f_080_035', 'f_082_035', 'f_094_035', 'f_096_008', 'f_106_008', 'f_108_035', 'f_114_008', 'f_116_008', 'f_132_008'], houses=['f_000_008', 'f_000_035', 'f_000_055', 'f_020_055', 'f_022_035', 'f_024_035', 'f_028_008', 'f_040_035', 'f_040_008'], roads=['f_012_035', 'f_044_035', 'f_054_055', 'f_064_055', 'f_068_055', 'f_110_035', 'f_120_008', 'f_128_035', 'f_134_008'])
for n, L in SETS.items(): [save(sq(dash(f), random.randint(200, 1500), random.randint(180, 330), random.randint(600, 760), 300), f'{n}/{i}.jpg') for i, f in enumerate(L)]
# the wall: 24 x 24 squares
N, Z = 24, 160; W = Image.new('RGB', (N * Z, N * Z)); T = []; F = [f[:-4] for f in D if f.startswith('f_') and not any(f.startswith(p) for p in ('f_036', 'f_038', 'f_078', 'f_068_008', 'f_068_035', 'f_050', 'f_076'))]
for f in F:
    im = dash(f)
    for d in D[f + '.jpg']:
        if d[0] in ('light', 'bus') and d[1] > .5 and max(d[4:6]) > 26: c = max(d[4:6]) * 1.5; T.append(sq(im, int(d[2] + d[4] / 2 - c / 2), int(d[3] + d[5] / 2 - c / 2), int(c), Z))
    for _ in range(3): w = random.randint(420, 760); T.append(sq(im, random.randint(120, 2560 - w), random.randint(150, 900 - w // 2), w, Z))
T += [im.resize((Z, Z)) for im in bus + bike + hyd]; random.shuffle(T); print('wall squares', len(T))
for i in range(N * N): W.paste(T[i % len(T)], (i % N * Z, i // N * Z))
save(W, 'wall.jpg')
# front doors. the numbers are ours, set on real brickwork
def door(f, x, y, w, n, at, px, plaque, ink):
    im = sq(dash(f), x, y, w, 900); L = Image.new('RGBA', (900, 900), (0, 0, 0, 0)); d = ImageDraw.Draw(L); ft = ImageFont.truetype(f'{A}/num.ttf', px); bb = d.textbbox(at, n, font=ft, anchor='mm'); p = int(px * .22)
    if plaque: d.rounded_rectangle((bb[0] - p, bb[1] - p, bb[2] + p, bb[3] + p), px * .12, fill=plaque, outline=ink, width=max(3, px // 26))
    d.text(at, n, font=ft, fill=ink, anchor='mm'); sh = Image.new('RGBA', L.size, (0, 0, 0, 0)); sh.paste((0, 0, 0, 150), (8, 12), L.split()[3]); out = im.convert('RGBA'); out.alpha_composite(sh.filter(ImageFilter.GaussianBlur(9))); out.alpha_composite(L.filter(ImageFilter.GaussianBlur(1.6))); return out.convert('RGB').filter(ImageFilter.GaussianBlur(1.2))
for i, a in enumerate([('f_022_008', 1960, 330, 330, '42', (450, 440), 300, None, (244, 238, 224, 255)), ('f_022_035', 1700, 350, 300, '17', (450, 450), 270, (240, 236, 226, 255), (24, 26, 30, 255)), ('f_022_008', 2100, 560, 300, '8', (450, 440), 330, (22, 40, 70, 255), (244, 240, 228, 255))]): save(door(*a), f'door/{i}.jpg')
# one big photo each, for "every bus, every bike, every crossing"
for n, im in (('bus0', sq(dash('f_018_035'), *[int(v) for v in (lambda b: (b[0] + b[2] / 2 - 330, b[1] + b[3] / 2 - 330))(box('f_018_035', 'bus'))], 660, 900)), ('bus1', sq(RED, 0, 0, 1080, 900)), ('bus2', sq(dash('f_052_008'), *[int(v) for v in (lambda b: (b[0] + b[2] / 2 - 260, b[1] + b[3] / 2 - 260))(box('f_052_008', 'bus'))], 520, 900)), ('bike0', sq(clip('ny', 6), 840, 0, 1080, 900)), ('bike1', sq(clip('bike4', 8), 1000, 330, 640, 900)), ('cross0', sq(clip('cross', 7), 700, 0, 1080, 900)), ('cross1', sq(clip('cross', 2.2), 500, 0, 1080, 900))): save(im, f'big/{n}.jpg')
