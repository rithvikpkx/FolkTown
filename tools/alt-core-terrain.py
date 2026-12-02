# alt academic-core: terrain relief under a footprint (USGS 3DEP heightfield used by the game).
# Usage: uv run --with pillow python tools/alt-core-terrain.py <osm way id or x0,z0,x1,z1> [...]
# Prints min / max / centre terrain height (m, relative to the Bell Tower plaza) over the footprint, so a module can size
# its plinth / exposed basement (the loader lifts compact modules to terrain.footprintBaseY and flattens 5 m around).
import json
import os
import sys
from PIL import Image

R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
H = os.path.join(R, 'packages/saltline/public/campus/hifi/')
meta = json.load(open(H + 'terrain.json'))
im = Image.open(H + 'terrain-rg16.png').convert('RGBA'); px = im.load()
span = (meta['maxY'] - meta['minY']) / 65535


def h(x, z):
    i = min(meta['nx'] - 2, max(0, (x - meta['x0']) / meta['dx'])); j = min(meta['nz'] - 2, max(0, (z - meta['z0']) / meta['dz']))
    i0, j0 = int(i), int(j); fx, fz = i - i0, j - j0
    g = lambda a, b: meta['minY'] + (px[a, b][0] * 256 + px[a, b][1]) * span
    return (g(i0, j0) * (1 - fx) + g(i0 + 1, j0) * fx) * (1 - fz) + (g(i0, j0 + 1) * (1 - fx) + g(i0 + 1, j0 + 1) * fx) * fz


def inpoly(x, z, p):
    c = False; j = len(p) - 1
    for i in range(len(p)):
        if (p[i][1] > z) != (p[j][1] > z) and x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]: c = not c
        j = i
    return c


camp = json.load(open(os.path.join(R, 'data/campus.json')))
for a in sys.argv[1:]:
    if ',' in a:
        x0, z0, x1, z1 = map(float, a.split(',')); poly = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
    else:
        b = next(b for b in camp['buildings'] if b['id'] in (a, 'way/' + a)); poly = b['outer']
    xs = [p[0] for p in poly]; zs = [p[1] for p in poly]
    v = []
    x = min(xs)
    while x <= max(xs):
        z = min(zs)
        while z <= max(zs):
            if inpoly(x, z, poly): v.append((h(x, z), x, z))
            z += 2
        x += 2
    lo, hi = min(v), max(v)
    print(a, 'terrain min %.2f at (%.0f,%.0f)  max %.2f at (%.0f,%.0f)  relief %.2f m' % (lo[0], lo[1], lo[2], hi[0], hi[1], hi[2], hi[0] - lo[0]))
