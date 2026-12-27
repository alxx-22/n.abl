"""python -I sheet.py <out.png> <columns> <width> <frames...>"""
import sys
from PIL import Image, ImageDraw
o, n, w, F = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]; h = w * 16 // 9
S = Image.new('RGB', (n * (w + 6), -(-len(F) // n) * (h + 6)))
for i, f in enumerate(F):
    S.paste(Image.open(f).convert('RGB').resize((w, h)), ((i % n) * (w + 6), i // n * (h + 6))); ImageDraw.Draw(S).text(((i % n) * (w + 6) + 6, i // n * (h + 6) + 4), f.split('/')[-1][:-4], fill='white')
S.save(o)
