#!/usr/bin/env python3
"""Prepare Hovde (and shared academic-core) textures from Poly Haven CC0 sets in data/raw/alt-academic-core/polyhaven.
Writes packages/saltline/public/campus/hifi/academic-core/*.jpg (1024^2 unless noted).
  brick-col/nrm/rgh  : red_brick (Rob Tuytel, CC0), 1.4 m tile, tinted toward Hovde's red brick
  tile-col/nrm/rgh   : clay_roof_tiles_02 (CC0), 2.5 m tile, tinted redder (Hovde's red barrel tile)
  lime-col/nrm       : beige_wall_001 (CC0), 3 m tile, cooled to Indiana limestone + ashlar joints (0.6 m courses, 1.5 m blocks)
  limep-col          : same stone without joints (trim, columns, cornices)
"""
import os
import random
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = os.path.join(os.path.dirname(__file__), '..')
RAW = os.path.join(ROOT, 'data/raw/alt-academic-core/polyhaven')
OUT = os.path.join(ROOT, 'packages/saltline/public/campus/hifi/academic-core')
os.makedirs(OUT, exist_ok=True)
N = 1024


def load(id_, k):
    return Image.open(os.path.join(RAW, id_, f'{id_}_{k}_2k.jpg')).convert('RGB').resize((N, N), Image.LANCZOS)


def tint(im, m, add=(0, 0, 0)):
    r, g, b = im.split()
    r = r.point(lambda v: max(0, min(255, int(v * m[0] + add[0]))))
    g = g.point(lambda v: max(0, min(255, int(v * m[1] + add[1]))))
    b = b.point(lambda v: max(0, min(255, int(v * m[2] + add[2]))))
    return Image.merge('RGB', (r, g, b))


def save(im, name, q=86):
    p = os.path.join(OUT, name)
    im.save(p, quality=q, optimize=True)
    print(name, os.path.getsize(p) // 1024, 'KB')


# brick
b = load('red_brick', 'diff')
save(tint(b, (1.04, 0.86, 0.86), (0, -2, 0)), 'brick-col.jpg')
save(load('red_brick', 'nor_gl'), 'brick-nrm.jpg', 82)
save(load('red_brick', 'rough'), 'brick-rgh.jpg', 80)

# roof tile
t = load('clay_roof_tiles_02', 'diff')
save(tint(ImageEnhance.Color(t).enhance(0.72), (1.02, 0.74, 0.84), (4, 4, 6)), 'tile-col.jpg')
save(load('clay_roof_tiles_02', 'nor_gl'), 'tile-nrm.jpg', 82)
save(load('clay_roof_tiles_02', 'rough'), 'tile-rgh.jpg', 80)

# limestone (3 m tile)
l = load('beige_wall_001', 'diff')

def renorm(im, mean, target, k):  # deviation from the source mean scaled by k, recentred on the target colour
    ch = im.split()
    return Image.merge('RGB', [c.point(lambda v, m=m, t=t: max(0, min(255, int(t + (v - m) * k)))) for c, m, t in zip(ch, mean, target)])


l = renorm(l, (158, 140, 120), (196, 189, 174), 5.0)  # the source is very flat (std 1): bring out the grain, Indiana-limestone buff
# gentle large-scale mottling so repeats are less obvious
rnd = random.Random(7)
mott = Image.new('L', (64, 64))
mott.putdata([int(128 + rnd.uniform(-1, 1) * 14) for _ in range(64 * 64)])
mott = mott.resize((N, N), Image.BICUBIC).filter(ImageFilter.GaussianBlur(24))
lr, lg, lb = l.split()
lr = Image.composite(lr.point(lambda v: min(255, v + 8)), lr.point(lambda v: max(0, v - 8)), mott)
lg = Image.composite(lg.point(lambda v: min(255, v + 8)), lg.point(lambda v: max(0, v - 8)), mott)
lb = Image.composite(lb.point(lambda v: min(255, v + 7)), lb.point(lambda v: max(0, v - 7)), mott)
plain = Image.merge('RGB', (lr, lg, lb))
save(plain, 'limep-col.jpg')
ash = plain.copy()
d = ImageDraw.Draw(ash)
px = N / 3.0
for c in range(5):
    y = int(c * 0.6 * px)
    d.line([(0, y), (N, y)], fill=(150, 142, 128), width=2)
    off = (c % 2) * 0.75
    for k in range(-1, 3):
        x = int((k * 1.5 + off) * px)
        d.line([(x, y), (x, int((c + 1) * 0.6 * px))], fill=(150, 142, 128), width=2)
save(ash, 'lime-col.jpg')
ln = load('beige_wall_001', 'nor_gl')
save(ln, 'lime-nrm.jpg', 82)
