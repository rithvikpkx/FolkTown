#!/usr/bin/env python3.12
# Builds the Memorial Mall textures in packages/saltline/public/campus/hifi/memorial-mall/ from ambientCG CC0 1K sets
# (downloaded to /tmp/mmtex/<id>/ by: curl -L "https://ambientcg.com/get?file=<id>_1K-JPG.zip") plus PIL-drawn plaques and flags.
# Usage (repo root): python3.12 reference/hifi/memorial-mall/tools/make_textures.py
import math, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance, ImageOps, ImageChops

SRC = '/tmp/mmtex/'
OUT = 'packages/saltline/public/campus/hifi/memorial-mall/'
import os
os.makedirs(OUT, exist_ok=True)
rnd = random.Random(7)

def load(i, kind='Color', size=1024):
    return Image.open(f'{SRC}{i}/{i}_1K-JPG_{kind}.jpg').convert('RGB').resize((size, size), Image.LANCZOS)

def tint(im, rgb, amt=1.0, bright=1.0):
    g = ImageOps.grayscale(im)
    g = ImageEnhance.Brightness(g).enhance(bright)
    col = Image.merge('RGB', [g.point(lambda v, c=c: min(255, int(v * c / 128))) for c in rgb])
    return Image.blend(im, col, amt)

def save(im, name, q=84):
    im.save(OUT + name, quality=q, optimize=True, progressive=True)
    print(name, os.path.getsize(OUT + name) // 1024, 'KB')

# ---- concrete walk slabs: one texture repeat = 2 x 2 slabs, saw-cut joints at 0 and 0.5 (both axes) ----
c = load('Concrete034')
c = tint(c, (200, 194, 180), 0.75, 1.0)
c = ImageEnhance.Contrast(c).enhance(1.25)
S = 1024
d = ImageDraw.Draw(c, 'RGBA')
for (x0, y0) in [(0, 0), (512, 0), (0, 512), (512, 512)]:  # per-slab tone and faint broom-finish streaks
    k = rnd.uniform(-14, 10)
    d.rectangle([x0, y0, x0 + 511, y0 + 511], fill=(int(128 + k), int(126 + k), int(118 + k), 22))
    for _ in range(140):
        y = y0 + rnd.randint(0, 511)
        d.line([(x0, y), (x0 + 511, y + rnd.randint(-3, 3))], fill=(70, 66, 60, rnd.randint(4, 10)), width=1)
    for _ in range(3):  # stains
        cx, cy, r = x0 + rnd.randint(40, 470), y0 + rnd.randint(40, 470), rnd.randint(20, 70)
        d.ellipse([cx - r, cy - r * 0.7, cx + r, cy + r * 0.7], fill=(90, 85, 75, rnd.randint(8, 18)))
for p in (0, 512):  # joints (u along the walk = image x, v across = image y); 3 px dark cut + 1 px light lip
    d.rectangle([p, 0, p + 2, S], fill=(78, 74, 68, 235)); d.line([(p + 3, 0), (p + 3, S)], fill=(225, 220, 208, 90))
    d.rectangle([0, p, S, p + 2], fill=(78, 74, 68, 235)); d.line([(0, p + 3), (S, p + 3)], fill=(225, 220, 208, 90))
save(c, 'slab.jpg')
n = load('Concrete034', 'NormalGL', 512)
save(n, 'slab-n.jpg', 80)

# ---- grey tumbled pavers (plaza fields) ----
g = load('PavingStones099')
g = tint(g, (170, 166, 160), 0.6, 1.0)
save(g, 'pavers-grey.jpg')
save(load('PavingStones099', 'NormalGL', 512), 'pavers-grey-n.jpg', 80)
# ---- tan / buff herringbone pavers (plaza discs) ----
t = load('PavingStones114')
t = tint(t, (196, 150, 118), 0.55, 1.1)
save(t, 'pavers-tan.jpg')
save(load('PavingStones114', 'NormalGL', 512), 'pavers-tan-n.jpg', 80)
# ---- weathered Indiana limestone (gateway pillars, walls, fountain rim) ----
l = load('Concrete040')
l = tint(l, (206, 200, 184), 0.7, 1.05)
save(l, 'limestone.jpg')
# ---- shredded-bark mulch ----
m = load('WoodChips002', 'Color', 512)
m = tint(m, (110, 74, 50), 0.8, 0.55)
save(m, 'mulch.jpg')

# ---- bronze diamond plaques: atlas 2048 x 1024, left = Restoration (Class of 1951), right = Hello Walk ----
FB = '/System/Library/Fonts/Supplemental/Times New Roman Bold.ttf'
def plaque(lines):
    P = 1024
    im = Image.new('RGB', (P, P), (120, 112, 100))  # concrete frame colour outside the diamond
    d = ImageDraw.Draw(im)
    cx = cy = P / 2
    R = P / 2 - 4
    dia = lambda r: [(cx, cy - r), (cx + r, cy), (cx, cy + r), (cx - r, cy)]
    d.polygon(dia(R), fill=(104, 88, 70))           # bevel shadow
    d.polygon(dia(R - 10), fill=(150, 124, 92))      # raised rim highlight
    d.polygon(dia(R - 22), fill=(96, 78, 60))        # field (dark bronze)
    # mottled patina
    noise = Image.effect_noise((P, P), 40).convert('L').filter(ImageFilter.GaussianBlur(3))
    mask = Image.new('L', (P, P), 0); ImageDraw.Draw(mask).polygon(dia(R - 22), fill=255)
    pat = Image.merge('RGB', [noise.point(lambda v, k=k: int(v * k)) for k in (0.55, 0.5, 0.42)])
    im.paste(Image.blend(im, pat, 0.25), (0, 0), mask)
    d = ImageDraw.Draw(im)
    # screw bosses at the four corners: ring + cross
    for (bx, by) in [(cx, cy - R + 105), (cx + R - 105, cy), (cx, cy + R - 105), (cx - R + 105, cy)]:
        d.ellipse([bx - 30, by - 30, bx + 30, by + 30], outline=(176, 148, 108), width=6)
        d.line([(bx - 24, by), (bx + 24, by)], fill=(176, 148, 108), width=6); d.line([(bx, by - 24), (bx, by + 24)], fill=(176, 148, 108), width=6)
        d.ellipse([bx - 8, by - 8, bx + 8, by + 8], fill=(60, 48, 36))
    y = lines[0]
    for txt, size, gap in lines[1]:
        if txt == '---':
            d.rectangle([cx - 230, y, cx + 230, y + 10], fill=(70, 56, 42)); d.rectangle([cx - 230, y, cx + 230, y + 4], fill=(170, 142, 104))
            y += gap; continue
        f = ImageFont.truetype(FB, size)
        w = d.textlength(txt, font=f)
        d.text((cx - w / 2 + 3, y + 3), txt, font=f, fill=(52, 40, 30))  # cast edge
        d.text((cx - w / 2, y), txt, font=f, fill=(196, 168, 124))       # polished raised letters
        y += gap
    return im
A = plaque((200, [('Memorial', 70, 66), ('Mall', 70, 66), ('and', 60, 62), ('Hello Walk', 70, 66), ('Restoration', 70, 84), ('---', 0, 30),
                  ('With Fond Memories', 44, 50), ('The Class of 1951', 60, 62), ('On Their', 44, 44), ('50th Anniversary', 46, 50)]))
B = plaque((300, [('Hello', 96, 96), ('Walk', 96, 120), ('---', 0, 36), ('Smile And Say Hello', 50, 60), ('To Everyone', 50, 60), ('You Meet', 50, 60)]))
atlas = Image.new('RGB', (2048, 1024)); atlas.paste(A, (0, 0)); atlas.paste(B, (1024, 0))
save(atlas.resize((1024, 512), Image.LANCZOS), 'plaques.jpg', 88)

# ---- flags: atlas 512 x 256 (top: US, bottom: Indiana) ----
F = Image.new('RGB', (512, 512), (255, 255, 255)); d = ImageDraw.Draw(F)
for i in range(13):
    d.rectangle([0, i * 256 / 13, 512, (i + 1) * 256 / 13], fill=(178, 34, 52) if i % 2 == 0 else (255, 255, 255))
d.rectangle([0, 0, 205, 7 * 256 / 13], fill=(60, 59, 110))
for r in range(9):
    for k in range(6 if r % 2 == 0 else 5):
        x = 17 + k * 34 + (17 if r % 2 else 0); y = 8 + r * 15
        d.ellipse([x - 4, y - 4, x + 4, y + 4], fill=(255, 255, 255))
d.rectangle([0, 256, 512, 512], fill=(0, 32, 116))  # Indiana: gold torch in a ring of stars on blue
cx, cy = 256, 380
for i in range(19):
    a = -math.pi / 2 + (i / 19) * 2 * math.pi
    rr = 86 if i < 13 else 58
    if i >= 13: a = -math.pi / 2 + ((i - 13) / 6) * 2 * math.pi
    x, y = cx + math.cos(a) * rr, cy + math.sin(a) * rr * 0.9
    d.ellipse([x - 5, y - 5, x + 5, y + 5], fill=(232, 184, 40))
d.ellipse([cx - 9, cy - 112, cx + 9, cy - 94], fill=(232, 184, 40))
d.polygon([(cx - 14, cy - 40), (cx + 14, cy - 40), (cx + 6, cy + 46), (cx - 6, cy + 46)], fill=(232, 184, 40))
d.polygon([(cx - 20, cy - 44), (cx, cy - 88), (cx + 20, cy - 44)], fill=(232, 184, 40))
f = ImageFont.truetype(FB, 40); w = d.textlength('INDIANA', font=f); d.text((cx - w / 2, cy - 160), 'INDIANA', font=f, fill=(232, 184, 40))
save(F.resize((512, 512)), 'flags.jpg', 85)
