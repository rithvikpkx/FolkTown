# Bakes the World's Largest Drum head + shell textures for props-drum.js.
# Run: /usr/local/bin/python3 -I reference/hifi/props-drum/bake-head.py <pab49_full.jpg> <outdir>
# pab49_full.jpg = Flickr "PAB_MichiganAtPurdue2017_49" (Maize & Blue Nation, CC-BY-2.0), 2000x1379 near-frontal photo of the head.
# The gold/black "Purdue" logo is colour-keyed out of the photo (3 classes), occlusions (a drummer + mallet) are patched by
# cloning the first "u" onto the second and filling the remaining holes from the label map; then the logo is re-rendered
# clean (flat gold + black) on an off-white head with the arched "WORLD'S LARGEST DRUM" lettering (Optima Bold).
import sys, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage

src, out = sys.argv[1], sys.argv[2]
DEBUG = len(sys.argv) > 3
im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
H, W, _ = im.shape
CX, CY, R = 1050.0, 632.0, 955.0  # head centre / radius in the photo (fitted to the claw lugs)
N = 2048  # output size

# sample the photo in head-normalised coords: u,v in [-1,1], v down
ys, xs = np.mgrid[0:N, 0:N].astype(np.float32)
u = (xs + 0.5) / N * 2 - 1; v = (ys + 0.5) / N * 2 - 1
px = CX + u * R; py = CY + v * R
valid = (px >= 0) & (px < W - 1) & (py >= 0) & (py < H - 1)
pxc = np.clip(px, 0, W - 1.001); pyc = np.clip(py, 0, H - 1.001)
samp = np.stack([ndimage.map_coordinates(im[..., c], [pyc, pxc], order=1) for c in range(3)], -1)
r, g, b = samp[..., 0], samp[..., 1], samp[..., 2]
lum = 0.3 * r + 0.59 * g + 0.11 * b
mx = samp.max(-1); mn = samp.min(-1); sat = (mx - mn) / (mx + 1)
gold = (r > 150) & (g > 115) & (b < 150) & (r - b > 55) & (sat > 0.25)
black = (lum < 85)
lab = np.zeros((N, N), np.uint8)  # 0 white, 1 gold, 2 black
lab[black] = 2; lab[gold] = 1
rad = np.hypot(u, v)
lab[(rad > 0.95) | ~valid] = 0

# occluder mask (drummer, mallet) in photo pixels -> head coords
occ = np.zeros((N, N), bool)
def occ_poly(pts):
    m = Image.new('L', (N, N), 0)
    ImageDraw.Draw(m).polygon([((x - CX) / R * N / 2 + N / 2, (y - CY) / R * N / 2 + N / 2) for x, y in pts], fill=255)
    return np.asarray(m) > 0
# drummer: helmet + torso + arm (photo px, 2000-wide frame)
occ |= occ_poly([(1275, 600), (1300, 535), (1400, 525), (1515, 560), (1525, 690), (1640, 730), (1700, 780), (1760, 1000), (1780, 1379), (1450, 1379), (1380, 1250), (1300, 1150), (1200, 1080), (1130, 1010), (1125, 900), (1200, 880), (1300, 900), (1330, 780), (1290, 690)])
# mallet shaft
occ |= occ_poly([(1250, 1100), (1290, 1080), (1450, 1290), (1400, 1310)])
# right edge: banner/arm
occ |= occ_poly([(1880, 560), (2000, 560), (2000, 1379), (1740, 1379), (1740, 900), (1800, 700)])

lab_occ = lab.copy(); lab_occ[occ] = 0
if DEBUG:
    pal = np.array([[240, 238, 230], [220, 180, 90], [20, 20, 20]], np.uint8)
    dbg = pal[lab]; dbg[occ] = (dbg[occ] * 0.5 + np.array([255, 0, 0]) * 0.5).astype(np.uint8)
    Image.fromarray(dbg).resize((1024, 1024)).save(out + '/_dbg_lab.png')
    print('saved debug')
np.save(out + '/_lab.npy', lab)
np.save(out + '/_occ.npy', occ)

# ---- repair: clone the first "u" onto the hidden second "u", nearest-fill small gaps, white below the rising baseline ----
DX, DY = int(sys.argv[4]) if len(sys.argv) > 4 else 725, int(sys.argv[5]) if len(sys.argv) > 5 else -300
sx0, sx1, sy0, sy1 = 600, 925, 1085, 1555  # first "u" (+ its shadow) in 2048 head px
fix = lab_occ.copy()
tgt = np.zeros((N, N), bool); tgt[sy0 + DY:sy1 + DY, sx0 + DX:sx1 + DX] = True
src_l = np.zeros_like(lab); src_l[sy0 + DY:sy1 + DY, sx0 + DX:sx1 + DX] = lab[sy0:sy1, sx0:sx1]
m = occ & tgt; fix[m] = src_l[m]
rest = occ & ~tgt
dist, idx = ndimage.distance_transform_edt(occ, return_distances=True, return_indices=True)
near = lab_occ[idx[0], idx[1]]
fix[rest] = np.where(dist[rest] < 14, near[rest], 0)
# below the baseline (through the 1st-u bottom and the e bottom) -> head white
base = 1540 - 0.4375 * (xs - 760)
fix[occ & (ys > base + 30)] = 0
# drop the photo's arched lettering (re-set in Optima below) and anything at the rim
fix[(rad > 0.80) & (v < -0.35)] = 0
# tidy speckle: remove tiny components of each class
for c in (1, 2):
    mk = fix == c; l, n = ndimage.label(mk); sz = ndimage.sum(mk, l, range(1, n + 1))
    for i, s_ in enumerate(sz):
        if s_ < 400: fix[l == i + 1] = 0
fix = ndimage.median_filter(fix, size=5)

# ---- render: anti-aliased class masks over an off-white head ----
WHITE = np.array([236, 233, 222], np.float32); GOLD = np.array([238, 194, 98], np.float32); BLK = np.array([24, 22, 20], np.float32)
rs = np.random.default_rng(3)
noise = ndimage.gaussian_filter(rs.normal(0, 1, (N, N)), 6) * 18 + ndimage.gaussian_filter(rs.normal(0, 1, (N, N)), 1.2) * 4
img = np.ones((N, N, 3), np.float32) * WHITE
img += noise[..., None] * 0.35
# beater-wear spot right of the P bowl (scuffed membrane)
wu, wv = 0.08, -0.36
wear = np.exp(-(((u - wu) / 0.13) ** 2 + ((v - wv) / 0.15) ** 2)) * (0.6 + 0.4 * (ndimage.gaussian_filter(rs.normal(0, 1, (N, N)), 2) > 0.15))
img -= wear[..., None] * np.array([14, 15, 17], np.float32)
for c, col in ((1, GOLD), (2, BLK)):
    a = ndimage.gaussian_filter((fix == c).astype(np.float32), 1.6)[..., None]
    shade = col + (noise[..., None] * (0.5 if c == 1 else 0.15))
    img = img * (1 - a) + shade * a
# ---- current repaint (tour photo, 2020s): the "P" bowl becomes a full spade (gold band, thick black outline, white inside,
# a gold P stroke inside), drawn as a vector over the erased 2017 bowl; "urdue" is re-laid on top of the spade's right lobe ----
K = N / 800.0  # design coords below are on an 800 px head
letters = img.copy()
base_w = np.ones((N, N, 3), np.float32) * WHITE + noise[..., None] * 0.35
bowl = ((xs < 345 * K) & (ys < 405 * K) & (ys > 100 * K)) | ((xs < 165 * K) & (ys < 475 * K) & (ys > 100 * K))  # 2017 bowl + its left crossbar serif
img[bowl] = base_w[bowl]
SC, SX, SY, ROT = 10.2 * K, 222 * K, 300 * K, math.radians(-12)
def spade(f):
    pts = []
    for i in range(240):
        t = i / 240 * 2 * math.pi
        hx = 16 * math.sin(t) ** 3; hy = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        x, y = hx * f * 1.12, (hy + 2.5) * f  # point up (image y = +hy), centred on the lobe/point midline
        pts.append((SX + (x * math.cos(ROT) - y * math.sin(ROT)) * SC, SY + (x * math.sin(ROT) + y * math.cos(ROT)) * SC))
    return pts
BLKt, GOLDt, WHt = tuple(int(c) for c in BLK), tuple(int(c) for c in GOLD), tuple(int(c) for c in WHITE)
sp = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)); dsp = ImageDraw.Draw(sp)
dsp.polygon(spade(1.0), fill=BLKt)
dsp.polygon(spade(0.86), fill=GOLDt)
dsp.polygon(spade(0.58), fill=BLKt)
dsp.polygon(spade(0.5), fill=WHt)
# P stroke inside the spade: from under the inner point down to the notch, joining the kept 2017 stem below
def rot(x, y): x -= SX; y -= SY; return (SX + x * math.cos(ROT) - y * math.sin(ROT), SY + x * math.sin(ROT) + y * math.cos(ROT))
dsp.line([rot(268 * K, 212 * K), rot(196 * K, 425 * K)], fill=BLKt, width=int(62 * K))
dsp.ellipse([rot(268 * K, 212 * K)[0] - 31 * K, rot(268 * K, 212 * K)[1] - 31 * K, rot(268 * K, 212 * K)[0] + 31 * K, rot(268 * K, 212 * K)[1] + 31 * K], fill=BLKt)
dsp.line([rot(266 * K, 222 * K), rot(196 * K, 425 * K)], fill=GOLDt, width=int(36 * K))
dsp.ellipse([rot(266 * K, 222 * K)[0] - 18 * K, rot(266 * K, 222 * K)[1] - 18 * K, rot(266 * K, 222 * K)[0] + 18 * K, rot(266 * K, 222 * K)[1] + 18 * K], fill=GOLDt)
img = np.asarray(sp.filter(ImageFilter.GaussianBlur(1.1))).astype(np.float32) + noise[..., None] * 0.25
over = ndimage.gaussian_filter(((fix > 0) & (xs > 335 * K) & (ys > 300 * K)).astype(np.float32), 1.6)[..., None]
img = img * (1 - over) + letters * over
im_o = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
d = ImageDraw.Draw(im_o)
# arched "WORLD'S LARGEST DRUM": letters stand on an arc (baseline r = 0.82), centred on the top, ~112 deg span
font = ImageFont.truetype('/System/Library/Fonts/Optima.ttc', int(N * 0.058), index=1)
text = "WORLD'S LARGEST DRUM"; rb = 0.815 * N / 2; track = 1.06
widths = [font.getlength(ch) * track for ch in text]; total = sum(widths)
ang_span = total / rb; a0 = -math.pi / 2 - ang_span / 2; acc = 0
for ch, w in zip(text, widths):
    a = a0 + (acc + w / 2) / rb; acc += w
    if ch == ' ': continue
    g = Image.new('L', (int(N * 0.12), int(N * 0.12)), 0); gd = ImageDraw.Draw(g)
    gd.text((g.width / 2, g.height / 2), ch, font=font, fill=255, anchor='ms')  # baseline at the tile centre
    g = g.rotate(-math.degrees(a + math.pi / 2), resample=Image.BICUBIC)
    cxp = N / 2 + math.cos(a) * rb; cyp = N / 2 + math.sin(a) * rb
    im_o.paste(Image.new('RGB', g.size, tuple(int(x) for x in BLK)), (int(cxp - g.width / 2), int(cyp - g.height / 2)), g)
# small REMO crown badge at the bottom centre
f2 = ImageFont.truetype('/System/Library/Fonts/Optima.ttc', int(N * 0.034), index=1)
d.text((N / 2, N * 0.945), "REMO", font=f2, fill=(30, 30, 30), anchor='mm')
# outside the membrane (r > 0.985) -> dark so the hoop edge has no white fringe
arr = np.asarray(im_o).copy(); arr[rad > 0.985] = (30, 28, 26)
Image.fromarray(arr).save(out + '/head.jpg', quality=88)
Image.fromarray(arr).resize((256, 256), Image.LANCZOS).save(out + '/head-far.jpg', quality=85)

# ---- shell panel: one panel between two tension rods (u around, v across the 1.14 m width); repeated 16x around ----
PW, PH = 256, 768
sh = np.ones((PH, PW, 3), np.float32) * np.array([196, 158, 66], np.float32)
yy, xx = np.mgrid[0:PH, 0:PW].astype(np.float32)
sh += (ndimage.gaussian_filter(rs.normal(0, 1, (PH, PW)), 3) * 10)[..., None]
sh *= (0.92 + 0.08 * np.cos((yy / PH - 0.5) * math.pi))[..., None]
shell = Image.fromarray(np.clip(sh, 0, 255).astype(np.uint8))
def diamonds(fill):
    s2 = shell.copy(); dd = ImageDraw.Draw(s2)
    cx = PW / 2
    for cy, hw, hh in ((PH * 0.17, 0.2 * PW, 0.12 * PH), (PH * 0.5, 0.36 * PW, 0.075 * PH), (PH * 0.83, 0.2 * PW, 0.12 * PH)):
        # outer two diamonds are long around the drum (u), the middle one long across the width (v) -> in this (u=x, v=y) panel
        if cy == PH * 0.5: pts = [(cx, cy - hh), (cx + hw, cy), (cx, cy + hh), (cx - hw, cy)]
        else: pts = [(cx, cy - hw * 0.62), (cx + hh * 0.9, cy), (cx, cy + hw * 0.62), (cx - hh * 0.9, cy)]
        dd.polygon(pts, fill=fill, outline=(20, 18, 14), width=5)
    return s2
a_ = diamonds((232, 232, 226)); b_ = diamonds((26, 24, 20))
both = Image.new('RGB', (PW * 2, PH)); both.paste(a_, (0, 0)); both.paste(b_, (PW, 0))
both.save(out + '/shell.jpg', quality=88)
print('baked', out)
