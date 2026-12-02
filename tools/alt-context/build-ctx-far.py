# Far layer east of the ring (team context): low-detail West Lafayette east bank and downtown/east Lafayette.
# Source: data/raw/alt-context/osm-far-east.json (Overpass `out geom tags`, ODbL; query q-far-east.overpass).
# Region = the horizon-apron cells (ground.js: 640 m cells, origin ring grid - 41*640) from x 768..6528, z -3840..4480,
# except the cells over the ring terrain grid. Outputs in packages/saltline/public/campus/ctx/:
#   far-ground.jpg  5 m/px colour map (landuse, parks, water, roads, rail, parking, footprint shade) over x 768..6528, z -3840..4480
#   far-bld.bin     building records outside the ring (and not under a zone collider):
#                   uint32 count, then per building uint8 n, uint8 roof (0 flat, 1 gable, 2 hip), uint8 wall, uint8 roofCol,
#                   uint16 eave*10, uint16 rise*10, n * (int16 x*4, int16 z*4)
#   far-veg.bin     8-byte tree records like veg.bin (int16 x*4, int16 z*4, uint8 species 255, uint8 scale*100, uint8 cls, uint8 seed):
#                   OSM trees, woods, street trees along residential streets, yard trees, park trees
# Usage: uv run --with pillow --with numpy tools/alt-context/build-ctx-far.py
import json, math, random, struct
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OX, OZ = -86.91406754, 40.42728706
def P(g): return [((p['lon'] - OX) * 84666.5, -(p['lat'] - OZ) * 111195.1) for p in g]
X0, X1, Z0, Z1 = 768, 6528, -3840, 4480
RING = (-4350, 1800, -2460, 3450)
OUT = 'packages/saltline/public/campus/ctx/'
random.seed(7)

src = json.load(open('data/raw/alt-context/osm-far-east.json'))['elements']
zone = json.load(open('data/zones/hifi-campus.json'))
col_bb = []
for c in zone.get('colliders', []):
    p = c.get('poly')
    if p and len(p) > 2 and max(q[0] for q in p) > 1500:
        col_bb.append((min(q[0] for q in p), min(q[1] for q in p), max(q[0] for q in p), max(q[1] for q in p)))

def in_ring(x, z): return RING[0] < x < RING[1] and RING[2] < z < RING[3]
def area(r):
    a = 0
    for i in range(len(r)):
        x1, z1 = r[i]; x2, z2 = r[(i + 1) % len(r)]
        a += x1 * z2 - x2 * z1
    return a / 2
def centroid(r):
    return (sum(p[0] for p in r) / len(r), sum(p[1] for p in r) / len(r))

# ---------------------------------------------------------------- collect features
ways = []   # (tags, pts)
polys = []  # (tags, ring)
trees_osm = []
for e in src:
    t = e.get('tags', {})
    if e['type'] == 'node':
        if t.get('natural') == 'tree': trees_osm.append(P([e])[0])
        continue
    if e['type'] == 'way' and 'geometry' in e:
        pts = P(e['geometry'])
        closed = len(pts) > 3 and abs(pts[0][0] - pts[-1][0]) < 0.01 and abs(pts[0][1] - pts[-1][1]) < 0.01
        if closed and ('highway' not in t or t.get('area') == 'yes'): polys.append((t, pts[:-1]))
        else: ways.append((t, pts))
    elif e['type'] == 'relation':
        for m in e.get('members', []):
            if m.get('role') == 'outer' and 'geometry' in m:
                pts = P(m['geometry'])
                if len(pts) > 3: polys.append((t, pts))

# ---------------------------------------------------------------- ground texture (5 m/px)
MPP = 5
W, H = (X1 - X0) // MPP, (Z1 - Z0) // MPP
def px(p): return ((p[0] - X0) / MPP, (p[1] - Z0) / MPP)
img = Image.new('RGB', (W, H), (112, 132, 72))
d = ImageDraw.Draw(img)
# base: farm fields east and south of town (unmapped land), a patchwork of 400 m fields in greens and tans
rs = random.Random(3)
for fx in range(X0, X1, 400):
    for fz in range(Z0, Z1, 300):
        c = rs.choice([(118, 138, 70), (132, 146, 78), (150, 140, 92), (104, 128, 64), (140, 150, 84), (160, 148, 100)])
        d.rectangle([px((fx + 4, fz + 4)), px((fx + 396, fz + 296))], fill=c)
# town: wherever there are buildings within ~50 m the unmapped land is yards (residential green), not fields
tm = Image.new('L', (W, H), 0); tdr = ImageDraw.Draw(tm)
for t, r in polys:
    if 'building' in t and len(r) > 2: tdr.polygon([px(p) for p in r], fill=255)
tm = tm.filter(ImageFilter.MaxFilter(21)).filter(ImageFilter.GaussianBlur(3)).point(lambda v: 255 if v > 90 else 0)
img.paste((96, 122, 66), mask=tm)

def fill(r, c):
    if len(r) > 2: d.polygon([px(p) for p in r], fill=c)
LAND = [  # drawn in this order
    (lambda t: t.get('landuse') in ('farmland', 'farmyard', 'meadow'), None),
    (lambda t: t.get('landuse') in ('residential',), (96, 122, 66)),
    (lambda t: t.get('landuse') in ('grass', 'recreation_ground', 'village_green') or t.get('leisure') in ('park', 'recreation_ground', 'dog_park'), (98, 136, 66)),
    (lambda t: t.get('landuse') in ('cemetery',) or t.get('amenity') == 'grave_yard', (92, 124, 66)),
    (lambda t: t.get('leisure') == 'golf_course', (100, 142, 70)),
    (lambda t: t.get('landuse') in ('commercial', 'retail'), (150, 146, 136)),
    (lambda t: t.get('landuse') in ('industrial', 'railway', 'construction'), (140, 134, 122)),
    (lambda t: t.get('amenity') == 'school' or t.get('landuse') == 'education', (118, 136, 84)),
    (lambda t: t.get('natural') in ('wood', 'scrub') or t.get('landuse') == 'forest', (58, 82, 42)),
    (lambda t: t.get('natural') == 'wetland', (88, 104, 70)),
    (lambda t: t.get('leisure') in ('pitch', 'track', 'stadium'), (110, 148, 76)),
    (lambda t: t.get('natural') == 'water' or t.get('landuse') in ('reservoir', 'basin'), (70, 98, 112)),
    (lambda t: t.get('amenity') in ('parking',), (112, 112, 112)),
]
for test, c in LAND:
    for t, r in polys:
        if 'building' in t or not test(t): continue
        if c is None:
            g = random.Random(int(abs(r[0][0] * 7 + r[0][1]))).choice([(150, 138, 90), (124, 140, 72), (162, 150, 104)])
            fill(r, g)
        else: fill(r, c)
# canopy mottling over residential land / parks (the yards read as tree-covered from far away)
noise = np.array(Image.effect_noise((W // 4, H // 4), 64).resize((W, H), Image.BILINEAR).filter(ImageFilter.GaussianBlur(2)), dtype=np.float32) / 255
arr = np.asarray(img).astype(np.float32)
resi = np.all(np.abs(arr - np.array([96, 122, 66])) < 2, axis=2) | np.all(np.abs(arr - np.array([98, 136, 66])) < 2, axis=2)
dark = (noise > 0.5) & resi
arr[dark] = arr[dark] * 0.7 + np.array([44, 62, 32]) * 0.3
img = Image.fromarray(arr.clip(0, 255).astype(np.uint8))
d = ImageDraw.Draw(img)
RW = {'motorway': 24, 'trunk': 18, 'primary': 15, 'secondary': 13, 'tertiary': 11, 'unclassified': 8, 'residential': 8, 'service': 4,
      'motorway_link': 9, 'trunk_link': 9, 'primary_link': 9, 'secondary_link': 8}
for t, pts in ways:
    if t.get('waterway') in ('river', 'stream'):
        d.line([px(p) for p in pts], fill=(72, 100, 114), width=max(1, round((80 if t['waterway'] == 'river' else 4) / MPP)))
for t, pts in ways:
    if t.get('railway') == 'rail': d.line([px(p) for p in pts], fill=(92, 84, 76), width=2)
for order in (('service',), ('residential', 'unclassified'), ('tertiary', 'secondary', 'secondary_link'), ('primary', 'primary_link', 'trunk', 'trunk_link', 'motorway', 'motorway_link')):
    for t, pts in ways:
        if t.get('highway') in order:
            wpx = RW[t['highway']] / MPP
            d.line([px(p) for p in pts], fill=(88, 89, 92) if t['highway'] != 'service' else (104, 104, 104), width=max(1, round(wpx)))
# footprints: dark contact shade under the blocks
for t, r in polys:
    if 'building' in t: fill(r, (70, 68, 64))
img.save(OUT + 'far-ground.jpg', quality=80)
print('ground', W, H)

# ---------------------------------------------------------------- blocked raster (2 m) for tree placement
BM = 2
bw, bh = (X1 - X0) // BM, (Z1 - Z0) // BM
blk = Image.new('L', (bw, bh), 0)
bd = ImageDraw.Draw(blk)
def bpx(p): return ((p[0] - X0) / BM, (p[1] - Z0) / BM)
for t, r in polys:
    if 'building' in t or t.get('amenity') == 'parking' or t.get('natural') == 'water' or t.get('leisure') in ('pitch', 'track') or t.get('landuse') in ('commercial', 'retail', 'industrial', 'railway'):
        if len(r) > 2: bd.polygon([bpx(p) for p in r], fill=255)
for t, pts in ways:
    hw = t.get('highway')
    if hw in RW: bd.line([bpx(p) for p in pts], fill=255, width=max(1, round((RW[hw] + 3) / BM)))
    if t.get('railway') == 'rail': bd.line([bpx(p) for p in pts], fill=255, width=6)
    if t.get('waterway') == 'river': bd.line([bpx(p) for p in pts], fill=255, width=25)
B = np.asarray(blk)
def blocked(x, z):
    i, j = int((x - X0) / BM), int((z - Z0) / BM)
    return not (0 <= i < bw and 0 <= j < bh) or B[j, i] > 0

# ---------------------------------------------------------------- buildings
WALL = ['#d9d6cc', '#d6c9a4', '#b9bab4', '#8d9aa3', '#b59f7f', '#8a4a3a', '#6e3d32', '#9aa58a', '#d8c58a', '#a7a39a', '#c9c3b6', '#7d5446']
ROOF = ['#3f4144', '#2f3033', '#5a4636', '#6b6760', '#8e8e8a', '#4c4c4c', '#6a3b2e']
def dp(pts, eps):
    if len(pts) < 3: return pts
    a, b = pts[0], pts[-1]
    dx, dz = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, dz) or 1e-9
    dm, im = 0, 0
    for i in range(1, len(pts) - 1):
        dd = abs((pts[i][0] - a[0]) * dz - (pts[i][1] - a[1]) * dx) / L
        if dd > dm: dm, im = dd, i
    if dm > eps: return dp(pts[:im + 1], eps)[:-1] + dp(pts[im:], eps)
    return [a, b]
def simplify(r, eps):
    s = dp(r + [r[0]], eps)[:-1]
    return s if len(s) >= 3 else r
def hull(pts):
    pts = sorted(set(pts))
    if len(pts) < 3: return pts
    def cr(o, a, b): return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, up = [], []
    for p in pts:
        while len(lo) >= 2 and cr(lo[-2], lo[-1], p) <= 0: lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) >= 2 and cr(up[-2], up[-1], p) <= 0: up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]
def min_rect(r):
    h = hull(r); best = None
    for i in range(len(h)):
        a, b = h[i], h[(i + 1) % len(h)]
        ang = math.atan2(b[1] - a[1], b[0] - a[0]); c, s = math.cos(ang), math.sin(ang)
        us = [p[0] * c + p[1] * s for p in h]; vs = [-p[0] * s + p[1] * c for p in h]
        A = (max(us) - min(us)) * (max(vs) - min(vs))
        if best is None or A < best[0]: best = (A, ang, min(us), max(us), min(vs), max(vs))
    A, ang, u0, u1, v0, v1 = best; c, s = math.cos(ang), math.sin(ang)
    pt = lambda u, v: (u * c - v * s, u * s + v * c)
    rect = [pt(u0, v0), pt(u1, v0), pt(u1, v1), pt(u0, v1)]
    if (u1 - u0) < (v1 - v0): rect = rect[1:] + rect[:1]  # edge 0-1 is the long side (ridge direction)
    return A, rect
def num(v):
    try: return float(str(v).split(';')[0].replace('m', '').strip())
    except Exception: return None
HOUSE = {'house', 'detached', 'semidetached_house', 'residential', 'bungalow', 'terrace', 'duplex'}
recs = []; stats = {'kept': 0, 'ring': 0, 'col': 0, 'small': 0}
houses = []
for t, r in polys:
    if 'building' not in t: continue
    a = abs(area(r))
    if a < 22: stats['small'] += 1; continue
    cx, cz = centroid(r)
    if in_ring(cx, cz): stats['ring'] += 1; continue
    if not (X0 < cx < X1 and Z0 < cz < Z1): continue
    if any(b[0] < cx < b[2] and b[1] < cz < b[3] for b in col_bb): stats['col'] += 1; continue
    bt = t.get('building', 'yes')
    lv = num(t.get('building:levels')); ht = num(t.get('height'))
    hs = random.Random(int(abs(cx * 13 + cz * 7)))
    downtown = cx < 2500 and 500 < cz < 1400
    house = bt in HOUSE or (bt == 'yes' and a < 260 and not downtown)
    shed = bt in ('garage', 'garages', 'shed', 'carport') or (bt == 'yes' and a < 50)
    church = bt in ('church', 'chapel') or t.get('amenity') == 'place_of_worship'
    if ht: eave = ht * (0.8 if house else 1.0)
    elif lv: eave = lv * 3.2 + 0.4
    elif shed: eave = 2.6
    elif house: eave = hs.choice([3.4, 5.6, 5.8, 6.2, 4.2])
    elif church: eave = 9
    elif bt in ('apartments', 'dormitory'): eave = 10
    elif bt in ('industrial', 'warehouse'): eave = 7
    elif downtown and a > 120: eave = hs.choice([7.5, 10.5, 10.5, 13.5])
    elif bt in ('school', 'commercial', 'retail', 'office', 'hospital', 'civic', 'public'): eave = 7
    else: eave = 5 if a < 600 else 6.5
    ra, rect = min_rect(r)
    roof, rise, poly = 0, 0.0, None
    if (house or shed or church) and a < 700 and a / max(ra, 1) > 0.72:
        poly = rect; roof = 1 if (shed or church or hs.random() < 0.7) else 2
        sw = math.dist(rect[1], rect[2])
        rise = sw * (0.75 if church else 0.4 if not shed else 0.25)
    else:
        poly = simplify(r, 1.2 if a < 2000 else 2.0)
        if len(poly) > 40: poly = simplify(r, 4.0)
        if len(poly) > 60: poly = min_rect(r)[1]
    if area(poly) < 0: poly = poly[::-1]  # counter-clockwise in x/z (signed area > 0)
    if downtown and not house: wall = hs.choice([5, 5, 6, 11, 9, 4])
    elif house: wall = hs.choice([0, 0, 1, 2, 3, 4, 7, 8, 10, 5, 0, 2])
    elif church: wall = hs.choice([5, 6, 9])
    else: wall = hs.choice([9, 10, 2, 5, 9])
    rc = hs.choice([0, 1, 2, 3, 0, 1, 6]) if roof else hs.choice([4, 5, 4, 3])
    recs.append((poly, roof, wall, rc, eave, rise)); stats['kept'] += 1
    if house and not shed: houses.append((cx, cz, math.sqrt(a)))
buf = bytearray(struct.pack('<I', len(recs)))
for poly, roof, wall, rc, eave, rise in recs:
    buf += struct.pack('<BBBBHH', len(poly), roof, wall, rc, int(eave * 10), int(rise * 10))
    for x, z in poly: buf += struct.pack('<hh', int(round(x * 4)), int(round(z * 4)))
open(OUT + 'far-bld.bin', 'wb').write(buf)
print('buildings', stats, len(buf), 'bytes', 'palette', WALL, ROOF)

# ---------------------------------------------------------------- trees
trees = []
def add(x, z, s, cls):
    if in_ring(x, z) or not (X0 < x < X1 and Z0 < z < Z1): return
    trees.append((x, z, s, cls))
for x, z in trees_osm:
    if not blocked(x, z): add(x, z, 0.9 + random.random() * 0.4, 0)
for t, r in polys:  # woods: jittered 9 m grid
    if not (t.get('natural') in ('wood',) or t.get('landuse') == 'forest'): continue
    msk = Image.new('L', (bw, bh), 0); ImageDraw.Draw(msk).polygon([bpx(p) for p in r], fill=255)
    M = np.asarray(msk)
    xs = [p[0] for p in r]; zs = [p[1] for p in r]
    for gx in np.arange(min(xs), max(xs), 9):
        for gz in np.arange(min(zs), max(zs), 9):
            x, z = gx + random.uniform(-3.5, 3.5), gz + random.uniform(-3.5, 3.5)
            i, j = int((x - X0) / BM), int((z - Z0) / BM)
            if 0 <= i < bw and 0 <= j < bh and M[j, i] and not B[j, i]: add(x, z, 0.85 + random.random() * 0.5, 1)
# street trees: residential / tertiary streets, both sides, where there are houses close by
hidx = {}
for hx, hz, hs_ in houses: hidx.setdefault((int(hx // 50), int(hz // 50)), []).append((hx, hz))
def near_house(x, z, r=45):
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            for hx, hz in hidx.get((int(x // 50) + i, int(z // 50) + j), []):
                if (hx - x) ** 2 + (hz - z) ** 2 < r * r: return True
    return False
for t, pts in ways:
    hw = t.get('highway')
    if hw not in ('residential', 'tertiary', 'unclassified', 'secondary'): continue
    off = RW[hw] / 2 + 4.5
    for k in range(len(pts) - 1):
        a, b = pts[k], pts[k + 1]; L = math.dist(a, b)
        if L < 1: continue
        ux, uz = (b[0] - a[0]) / L, (b[1] - a[1]) / L
        s = random.uniform(0, 14)
        while s < L:
            for side in (-1, 1):
                if random.random() < 0.62:
                    x = a[0] + ux * s - uz * off * side + random.uniform(-1, 1); z = a[1] + uz * s + ux * off * side + random.uniform(-1, 1)
                    if not blocked(x, z) and near_house(x, z): add(x, z, 0.8 + random.random() * 0.5, 3)
            s += random.uniform(13, 20)
# yard trees: 0-2 per house
for hx, hz, sz in houses:
    for _ in range(random.choice([0, 1, 1, 2])):
        ang = random.uniform(0, 6.283); rr = sz * 0.6 + random.uniform(4, 11)
        x, z = hx + math.cos(ang) * rr, hz + math.sin(ang) * rr
        if not blocked(x, z): add(x, z, 0.85 + random.random() * 0.5, 4)
# parks / cemeteries / schools: scattered
for t, r in polys:
    if not (t.get('leisure') == 'park' or t.get('landuse') in ('cemetery', 'grass', 'recreation_ground') or t.get('amenity') == 'grave_yard'): continue
    a = abs(area(r)); n = int(a / 700)
    if n < 1: continue
    xs = [p[0] for p in r]; zs = [p[1] for p in r]
    msk = Image.new('L', (bw, bh), 0); ImageDraw.Draw(msk).polygon([bpx(p) for p in r], fill=255); M = np.asarray(msk)
    for _ in range(n * 3):
        if n <= 0: break
        x, z = random.uniform(min(xs), max(xs)), random.uniform(min(zs), max(zs))
        i, j = int((x - X0) / BM), int((z - Z0) / BM)
        if 0 <= i < bw and 0 <= j < bh and M[j, i] and not B[j, i]: add(x, z, 0.9 + random.random() * 0.5, 5); n -= 1
# thin out any pair closer than 3 m
seen = {}; out = []
for x, z, s, c in trees:
    k = (int(x // 3), int(z // 3))
    if k in seen: continue
    seen[k] = 1; out.append((x, z, s, c))
vb = bytearray()
for x, z, s, c in out:
    vb += struct.pack('<hhBBBB', int(round(x * 4)), int(round(z * 4)), 255, min(255, int(s * 100)), c, random.randrange(256))
open(OUT + 'far-veg.bin', 'wb').write(vb)
from collections import Counter
print('trees', len(out), Counter(c for *_, c in out))
