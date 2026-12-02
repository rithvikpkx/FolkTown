#!/usr/bin/env python3
"""Render the UV islands of an AC3D model over its texture, coloured by world-space face direction.
usage: uv run --with pillow python tools/alt-airport/acuvmap.py in.ac texture.png out.png [object-substr ...]
red = faces looking +Z (right side, FG), blue = -Z, green = up (+Y), yellow = down, grey = fore/aft (±X).
Also prints per-object UV bbox (in pixel coords, top-left origin) and world bbox.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from ac2glb import parse_ac, xform, norm
from PIL import Image, ImageDraw

src, texp, dst = sys.argv[1:4]
only = [s.lower() for s in sys.argv[4:]]
mats, objs = parse_ac(src)
im = Image.open(texp).convert("RGBA")
W, H = im.size
ov = Image.new("RGBA", im.size, (0, 0, 0, 0))
d = ImageDraw.Draw(ov)
for o in objs:
    if not o["surfs"] or (only and not any(s in o["path"].lower() for s in only)):
        continue
    Wv = [xform(o["xf"], v) for v in o["verts"]]
    sx, sy = o["texrep"]; ox, oy = o["texoff"]
    ub = [1e9, 1e9, -1e9, -1e9]; wb = [[1e9] * 3, [-1e9] * 3]
    for flags, mat, refs in o["surfs"]:
        if flags & 0x0F or len(refs) < 3:
            continue
        p = [Wv[r[0]] for r in refs]
        n = (0.0, 0.0, 0.0)
        for a in range(len(p)):
            b = p[(a + 1) % len(p)]
            n = (n[0] + (p[a][1] - b[1]) * (p[a][2] + b[2]), n[1] + (p[a][2] - b[2]) * (p[a][0] + b[0]), n[2] + (p[a][0] - b[0]) * (p[a][1] + b[1]))
        n = norm(n)
        k = max(range(3), key=lambda i: abs(n[i]))
        col = {(2, 1): (255, 0, 0), (2, -1): (0, 80, 255), (1, 1): (0, 200, 0), (1, -1): (230, 200, 0)}.get((k, 1 if n[k] > 0 else -1), (120, 120, 120))
        pts = [((u * sx + ox) * W, (1 - (v * sy + oy)) * H) for _, u, v in refs]
        for x, y in pts:
            ub = [min(ub[0], x), min(ub[1], y), max(ub[2], x), max(ub[3], y)]
        for q in p:
            for i in range(3):
                wb[0][i] = min(wb[0][i], q[i]); wb[1][i] = max(wb[1][i], q[i])
        d.polygon(pts, fill=col + (60,), outline=col + (200,))
    if ub[0] < 1e9:
        d.text((ub[0], ub[1]), o["name"][:18], fill=(0, 0, 0, 255))
        print(f'{o["path"]:50s} uv px {[round(x) for x in ub]} world min {[round(x, 2) for x in wb[0]]} max {[round(x, 2) for x in wb[1]]}')
Image.alpha_composite(im, ov).save(dst)
