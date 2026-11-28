"""Pixel-diff the screenshots from tools/compare.cjs: <name>-v0.png vs <name>-v1.png.
usage: python3 tools/diff.py <outDir>   (needs Pillow)"""
import sys, glob, os, warnings
warnings.filterwarnings('ignore')
from PIL import Image, ImageChops
d = sys.argv[1]
worst = 0
for a in sorted(glob.glob(os.path.join(d, '*-v0.png'))):
    b = a.replace('-v0.png', '-v1.png')
    if not os.path.exists(b):
        print('missing', b); continue
    ia, ib = Image.open(a).convert('RGB'), Image.open(b).convert('RGB')
    diff = ImageChops.difference(ia, ib)
    px = sum(1 for p in diff.getdata() if max(p) > 8)
    mx = max(max(p) for p in diff.getdata())
    worst = max(worst, px)
    print(f'{os.path.basename(a)[:-7]:24s} differing px: {px:7d}  max channel diff: {mx}')
    if px:
        diff.point(lambda v: 255 if v > 8 else 0).save(a.replace('-v0.png', '-DIFF.png'))
print('WORST', worst)
