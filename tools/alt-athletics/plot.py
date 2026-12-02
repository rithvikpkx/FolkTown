# Plot the athletics area: terrain shading + OSM features (world coords). Output PNG.
# usage: uv run --with pillow --with numpy python tools/alt-athletics/plot.py x0 z0 x1 z1 scale out.png
import json, sys, math
import numpy as np
from PIL import Image, ImageDraw
x0, z0, x1, z1, S = map(float, sys.argv[1:6]); out = sys.argv[6]
m = json.load(open('packages/saltline/public/campus/hifi/terrain.json'))
a = np.array(Image.open('packages/saltline/public/campus/hifi/terrain-rg16.png').convert('RGBA')).astype(np.int32)
H = m['minY'] + ((a[:, :, 0] << 8) | a[:, :, 1]) * (m['maxY'] - m['minY']) / 65535
W, Hh = int((x1 - x0) * S), int((z1 - z0) * S)
img = Image.new('RGB', (W, Hh))
px = img.load()
lo, hi = 0, 26
for j in range(Hh):
    for i in range(W):
        x = x0 + i / S; z = z0 + j / S
        fi = (x - m['x0']) / m['dx']; fj = (z - m['z0']) / m['dz']
        ii = min(max(int(fi), 0), m['nx'] - 2); jj = min(max(int(fj), 0), m['nz'] - 2)
        h = H[jj, ii]
        t = (h - lo) / (hi - lo); c = int(40 + 180 * t)
        band = (int(h) % 2 == 0)
        px[i, j] = (c, c if band else c - 20, c - 30)
d = ImageDraw.Draw(img)
P = lambda p: ((p[0] - x0) * S, (p[1] - z0) * S)
o = json.load(open('data/raw/alt-athletics/osm-world.json'))
for e in o:
    t = e['tags']; pts = e.get('pts')
    if not pts or len(pts) < 2: continue
    q = [P(p) for p in pts]
    if t.get('building'):
        d.polygon(q, outline=(255, 60, 60))
    elif t.get('leisure') in ('stadium',):
        d.line(q, fill=(255, 0, 255), width=2)
    elif t.get('leisure') in ('pitch', 'track'):
        d.polygon(q, outline=(0, 255, 0))
    elif t.get('amenity') == 'parking':
        d.polygon(q, outline=(80, 160, 255))
    elif t.get('highway') == 'steps':
        d.line(q, fill=(255, 255, 0), width=2)
    elif t.get('highway') in ('footway', 'path', 'pedestrian', 'cycleway'):
        d.line(q, fill=(255, 255, 255), width=1)
    elif t.get('highway'):
        d.line(q, fill=(30, 30, 30), width=3)
    elif t.get('barrier'):
        d.line(q, fill=(255, 150, 0), width=1)
for gx in range(int(x0 // 50 * 50), int(x1), 50):
    d.line([P((gx, z0)), P((gx, z1))], fill=(0, 0, 90)); d.text(P((gx + 1, z0 + 2)), str(gx), fill=(255, 255, 255))
for gz in range(int(z0 // 50 * 50), int(z1), 50):
    d.line([P((x0, gz)), P((x1, gz))], fill=(0, 0, 90)); d.text(P((x0 + 1, gz + 1)), str(gz), fill=(255, 255, 255))
img.save(out)
