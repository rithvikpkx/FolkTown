# Bake the KLAF airfield pavement map from the IGIO ortho (CC0) + OSM vectors (ODbL).
# Output public/campus/hifi/airport-field/field.png (RGB, 1 m/px, origin FX0,FZ0 world metres):
#   R = paved coverage (anti-aliased, 0..255), G = concrete (255) vs asphalt (0), B = pavement tone (wear, patches,
#   rubber; 128 = class mean), sampled from the ortho with aircraft/markings median-filtered out.
# Usage: uv run --with numpy --with scipy --with pillow python tools/alt-airport-bake.py
import json, math, os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

ROOT = os.path.join(os.path.dirname(__file__), '..')
FX0, FZ0, FW, FH = -3240, 1130, 2240, 1024           # field raster (1 m/px)
SS = 2                                               # work at 0.5 m/px
A = json.load(open(os.path.join(ROOT, 'packages/saltline/src/campus/hotspots/data/airport.json')))
M = json.load(open(os.path.join(ROOT, 'data/raw/alt-airport/ortho/meta_air03.json')))
ortho = Image.open(os.path.join(ROOT, 'data/raw/alt-airport/ortho/mosaic_air03.jpg')).convert('RGB')

# ortho -> field work grid (0.5 m/px)
W, H = FW * SS, FH * SS
sx = M['w'] / (M['x1'] - M['x0']); sz = M['h'] / (M['z1'] - M['z0'])
box = ((FX0 - M['x0']) * sx, (FZ0 - M['z0']) * sz, (FX0 + FW - M['x0']) * sx, (FZ0 + FH - M['z0']) * sz)
img = np.asarray(ortho.transform((W, H), Image.EXTENT, box, Image.BILINEAR), dtype=np.float32)
outside = np.zeros((H, W), bool); ox = int(math.ceil((M['x0'] - FX0) * SS)); outside[:, :max(0, ox)] = True
r, g, b = img[..., 0], img[..., 1], img[..., 2]
mx = img.max(-1); mn = img.min(-1); sat = (mx - mn) / np.maximum(mx, 1)
lum = 0.3 * r + 0.59 * g + 0.11 * b

# vector features (work grid)
P = lambda q: ((q[0] - FX0) * SS, (q[1] - FZ0) * SS)
vec = Image.new('L', (W, H), 0); dv = ImageDraw.Draw(vec)
def thick(pts, w):
    pp = [P(q) for q in pts]; dv.line(pp, fill=255, width=int(round(w * SS)), joint='curve')
    for q in pp: rr = w * SS / 2; dv.ellipse([q[0] - rr, q[1] - rr, q[0] + rr, q[1] + rr], fill=255)
def rwpoly(r, half, s0=None, s1=None):
    a = np.array(r['a']); b = np.array(r['b']); L = np.linalg.norm(b - a); u = (b - a) / L; v = np.array([-u[1], u[0]])
    p0 = a + u * (r['endA'] if s0 is None else s0); p1 = b - u * (r['endB'] if s1 is None else s1)
    return [tuple(q) for q in (p0 + v * half, p1 + v * half, p1 - v * half, p0 - v * half)]
for rr_ in A['design']['rw']: dv.polygon([P(q) for q in rwpoly(rr_, rr_['paved'] / 2)], fill=255)
for t in A['taxiways']: thick(t['pts'], 15.24 if t['ref'] else 10.7)
for ap in A['aprons']: dv.polygon([P(q) for q in ap['pts']], fill=255)
vec = np.asarray(vec) > 0
near = nd.binary_dilation(vec, iterations=int(22 * SS))      # ortho pavement accepted within 22 m of a vector feature

# buildings (never pavement)
bm = Image.new('L', (W, H), 0); db = ImageDraw.Draw(bm)
for bl in A['buildings']: db.polygon([P(q) for q in bl['pts']], fill=255)
bld = nd.binary_dilation(np.asarray(bm) > 0, iterations=int(1.5 * SS))

rd = Image.new('L', (W, H), 0); dr_ = ImageDraw.Draw(rd)      # landside roads and car parks belong to other modules
for w in A['roads']:
    if w['kind'] != 'service' or w['name']: dr_.line([P(q) for q in w['pts']], fill=255, width=int(9 * SS))
for w in A['parking']: dr_.polygon([P(q) for q in w['pts']], fill=255)
land = np.asarray(rd) > 0
paved = (sat < 0.115) & (lum > 95) & near & ~bld & ~outside
yellow = (r > 150) & (g > 120) & (b < 110) & (sat > 0.3)   # taxiway paint
paved |= yellow & near
paved &= ~land
paved = nd.binary_opening(paved, iterations=int(1.0 * SS))              # cracks in the grass, cars
paved = nd.binary_closing(paved, iterations=int(2.0 * SS))              # paint, tar lines, aircraft shadows
lab, n = nd.label(paved); sizes = nd.sum(paved, lab, range(1, n + 1))
keep = np.zeros(n + 1, bool); keep[1:] = sizes > 400 * SS * SS; paved = keep[lab]
holes = nd.binary_fill_holes(paved) & ~paved; hl, hn = nd.label(holes)
hs = nd.sum(holes, hl, range(1, hn + 1)); fill = np.zeros(hn + 1, bool); fill[1:] = hs < 900 * SS * SS; paved |= fill[hl]
paved |= vec & ~bld & ~outside                                              # vector pavement always (west of the ortho too)
sm = nd.gaussian_filter(paved.astype(np.float32), 0.9 * SS)
cov = sm.reshape(FH, SS, FW, SS).mean((1, 3))
R = np.clip((cov - 0.5) * 2.2 + 0.5, 0, 1)                                  # sharpen the AA edge

# surface class: asphalt (runway 10/28 and roads) is darker; median over 6 m
lm = nd.median_filter(lum, size=int(6 * SS))
am = Image.new('L', (W, H), 0); da = ImageDraw.Draw(am)
r0 = A['design']['rw'][0]; da.polygon([P(q) for q in rwpoly(r0, r0['paved'] / 2 + 1)], fill=255)
dark = nd.median_filter(lm < 172, size=int(14 * SS))
asph = (np.asarray(am) > 0) & dark                              # 10/28: asphalt west of ~x -2200, concrete east (rebuilt)
th = np.zeros((H, W), bool); th[int((1160 - FZ0) * SS):int((1335 - FZ0) * SS), int((-1910 - FX0) * SS):int((-1712 - FX0) * SS)] = True
asph |= th & dark      # T-hangar lanes are asphalt
conc = (~asph).astype(np.float32)
G = nd.gaussian_filter(conc, 1.5 * SS).reshape(FH, SS, FW, SS).mean((1, 3))
# tone: luminance relative to the class mean, aircraft/markings removed by a 4 m median, clipped
tone = nd.median_filter(lum, size=int(4 * SS))
for cval in (0, 1):
    m = paved & (conc == cval)
    if m.sum() > 100:
        mu = np.median(tone[m]); tone = np.where(conc == cval, tone / mu, tone)
tone = np.where(tone < 0.8, 1.0, tone)                                    # building shadows -> neutral
tone = np.clip(tone, 0.85, 1.12)
B = ((tone - 1) / 0.36 + 0.5).reshape(FH, SS, FW, SS).mean((1, 3))
out = np.stack([R, G, np.clip(B, 0, 1)], -1)
dst = os.path.join(ROOT, 'packages/saltline/public/campus/hifi/airport-field'); os.makedirs(dst, exist_ok=True)
Image.fromarray((out * 255 + 0.5).astype(np.uint8)).save(os.path.join(dst, 'field.png'), optimize=True)
# debug preview (not committed)
dbg = (img[::SS, ::SS] * 0.5 + np.stack([R * 255, G * 200, B * 255], -1).astype(np.float32) * 0.5).astype(np.uint8)
Image.fromarray(dbg).save(os.path.join(ROOT, 'data/raw/alt-airport/field-debug.jpg'), quality=85)
print('field.png', os.path.getsize(os.path.join(dst, 'field.png')), 'paved m2', int(paved.sum() / SS / SS))
