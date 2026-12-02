#!/usr/bin/env python3
"""University Hall textures from Poly Haven CC0 sets in data/raw/alt-academic-core/polyhaven (tools/alt-core-polyhaven.sh).
Writes packages/saltline/public/campus/hifi/academic-core/univ-*.jpg (1024^2).
  univ-slate-col/nrm : roof_slates_03 (CC0), 3 m tile, cooled to blue-grey Vermont slate
  univ-slatep-col    : same + the lighter hexagon-flower slate pattern of the mansards and spire (photos univ 06-08)
  univ-rock-col/nrm  : rough_block_wall (CC0), 3 m tile, desaturated to grey rock-faced limestone (basement)
usage: uv run -q --with pillow python tools/alt-core-tex-univ.py
"""
import math
import os
from PIL import Image, ImageDraw, ImageEnhance

ROOT = os.path.join(os.path.dirname(__file__), '..')
RAW = os.path.join(ROOT, 'data/raw/alt-academic-core/polyhaven')
OUT = os.path.join(ROOT, 'packages/saltline/public/campus/hifi/academic-core')
N = 1024


def load(id_, k):
    return Image.open(os.path.join(RAW, id_, f'{id_}_{k}_2k.jpg')).convert('RGB').resize((N, N), Image.LANCZOS)


def save(im, name, q=86):
    p = os.path.join(OUT, name)
    im.save(p, quality=q, optimize=True)
    print(name, os.path.getsize(p) // 1024, 'KB')


def renorm(im, target, k):
    ch = im.split()
    out = []
    for c, t in zip(ch, target):
        h = c.histogram(); n = sum(h); m = sum(i * v for i, v in enumerate(h)) / n
        out.append(c.point(lambda v, m=m, t=t: max(0, min(255, int(t + (v - m) * k)))))
    return Image.merge('RGB', out)


# slate
s = load('roof_slates_03', 'diff').crop((0, 48, N, N)).resize((N, N), Image.LANCZOS)  # drop the ridge row so it tiles
s = renorm(ImageEnhance.Color(s).enhance(0.3), (78, 84, 92), 1.15)
save(s, 'univ-slate-col.jpg')
save(load('roof_slates_03', 'nor_gl').crop((0, 48, N, N)).resize((N, N), Image.LANCZOS), 'univ-slate-nrm.jpg', 82)
# patterned slate: flowers of 7 lighter hexagonal slates on a staggered 1.5 m grid (3 m tile -> 2 x 2 flowers + offsets)
p = s.copy()
ov = Image.new('L', (N, N), 0)
d = ImageDraw.Draw(ov)
px = N / 3.0
r = 0.095 * px


def hexagon(cx, cy, rr):
    return [(cx + rr * math.cos(math.pi / 6 + k * math.pi / 3), cy + rr * math.sin(math.pi / 6 + k * math.pi / 3)) for k in range(6)]


for gy in range(2):
    for gx in range(2):
        cx = (gx + 0.5 + (0.5 if gy % 2 else 0)) * 1.5 * px % N
        cy = (gy + 0.5) * 1.5 * px
        for dx, dy in [(0, 0)] + [(math.cos(a) * 2 * r * 0.87, math.sin(a) * 2 * r * 0.87) for a in [k * math.pi / 3 for k in range(6)]]:
            for wx in (-N, 0, N):
                d.polygon(hexagon(cx + dx + wx, cy + dy, r * 0.92), fill=120)
light = renorm(s, (122, 128, 134), 1.0)
p = Image.composite(light, p, ov)
save(p, 'univ-slatep-col.jpg')

# rock-faced limestone
k = load('rough_block_wall', 'diff')
k = renorm(ImageEnhance.Color(k).enhance(0.25), (150, 147, 140), 0.85)
save(k, 'univ-rock-col.jpg')
save(load('rough_block_wall', 'nor_gl'), 'univ-rock-nrm.jpg', 82)
