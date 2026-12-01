#!/usr/bin/env python3
"""Sample the baked campus terrain (public/campus/hifi/terrain.json + terrain-rg16.png).

  uv run -q --with pillow python3 reference/alt/tools/terrain_probe.py x0 z0 x1 z1 [step]
prints a grid of heights (m, relative to Bell Tower plaza) over the box.
"""
import json, sys, os
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', '..', 'packages', 'saltline', 'public', 'campus', 'hifi')
meta = json.load(open(os.path.join(ROOT, 'terrain.json')))
img = Image.open(os.path.join(ROOT, 'terrain-rg16.png')).convert('RGBA')
px = img.load()
span = (meta['maxY'] - meta['minY']) / 65535


def node(i, j):
    i = max(0, min(meta['nx'] - 1, i)); j = max(0, min(meta['nz'] - 1, j))
    r, g, b, a = px[i, j]
    return meta['minY'] + ((r << 8) | g) * span


def height(x, z):
    fx = (x - meta['x0']) / meta['dx']; fz = (z - meta['z0']) / meta['dz']
    fx = max(0, min(meta['nx'] - 1.001, fx)); fz = max(0, min(meta['nz'] - 1.001, fz))
    i, j = int(fx), int(fz); tx, tz = fx - i, fz - j
    a = node(i, j) + (node(i + 1, j) - node(i, j)) * tx
    b = node(i, j + 1) + (node(i + 1, j + 1) - node(i, j + 1)) * tx
    return a + (b - a) * tz


if __name__ == '__main__':
    x0, z0, x1, z1 = map(float, sys.argv[1:5])
    st = float(sys.argv[5]) if len(sys.argv) > 5 else 20
    print('meta', {k: meta[k] for k in ('x0', 'z0', 'dx', 'dz', 'nx', 'nz')})
    xs = []
    x = x0
    while x <= x1 + 1e-6:
        xs.append(x); x += st
    print('z\\x ' + ' '.join(f'{v:7.0f}' for v in xs))
    z = z0
    while z <= z1 + 1e-6:
        print(f'{z:6.0f} ' + ' '.join(f'{height(v, z):7.2f}' for v in xs))
        z += st
