"""The robot footballer. The camera is another player, and it only took a few pictures a second, so it is shown that way: python -I prep_striker.py <assets dir> <out dir>"""
import sys, os
from PIL import Image, ImageEnhance
A, O = sys.argv[1:3]; os.makedirs(f'{O}/live/7', exist_ok=True); T0 = 42.395
P = [(42.3, '0223'), (42.7, '0224'), (43.0, '0230'), (43.4, '0234'), (43.9, '0297'), (44.6, '0324'), (45.2, '0348'), (45.8, '0354'), (46.2, '0356'), (46.5, '0358'), (46.8, '0359'), (47.1, '0361'), (47.5, '0377'), (48.2, '0415'), (48.7, '0423'), (49.2, '0456'), (49.7, '0460'), (50.3, '0468'), (50.7, '0469'), (51.0, '0470'), (51.5, '0472'), (52.0, '0489'), (52.4, '0491'), (52.8, '0493'), (53.2, '0494'), (53.6, '0512'), (54.0, '0513'), (54.3, '0516'), (54.6, '0517'), (54.9, '0518'), (55.2, '0520'), (55.6, '0528')]
im = {n: ImageEnhance.Color(ImageEnhance.Contrast(Image.open(f'{A}/src/rb/{n}.png').convert('RGB').crop((80, 0, 560, 480)).resize((600, 600), Image.LANCZOS)).enhance(1.1)).enhance(1.12) for _, n in P}
for i in range(435): im[[n for t, n in P if t <= T0 + i / 30 + .001][-1]].save(f'{O}/live/7/{i + 1:04d}.jpg', quality=92)
