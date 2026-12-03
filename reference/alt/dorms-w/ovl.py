"""Overlay check: ortho crop + GIS/OSM rings + candidate bar outlines (centre-line +- w/2).
usage: uv run -q --with pillow python ovl.py ORTHO x0 z0 x1 z1 scale out.jpg '<json list of [pts, w]>' [gisKeys,comma]"""
import json, math, sys
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[3]
name, x0, z0, x1, z1, sc, out = sys.argv[1], *map(float, sys.argv[2:7]), sys.argv[7]
bars = json.loads(sys.argv[8]) if len(sys.argv) > 8 else []
keys = sys.argv[9].split(",") if len(sys.argv) > 9 else None
raw = ROOT / "data/raw/alt-dorms-w"
m = json.load(open(raw / f"ortho-{name}.json")); img = Image.open(raw / f"ortho-{name}.jpg")
P0 = lambda x, z: ((x - m["x0"]) / m["mpp"], (z - m["z0"]) / m["mpp"])
a, b = P0(x0, z0), P0(x1, z1)
c = img.crop((int(a[0]), int(a[1]), int(b[0]), int(b[1]))).resize((int((b[0] - a[0]) * sc), int((b[1] - a[1]) * sc)), Image.LANCZOS)
d = ImageDraw.Draw(c)
Q = lambda x, z: ((x - x0) / m["mpp"] * sc, (z - z0) / m["mpp"] * sc)
for g in range(int(x0 // 5 * 5), int(x1) + 1, 5): d.line([Q(g, z0), Q(g, z1)], fill=(255, 255, 255) if g % 10 == 0 else (120, 120, 120), width=1)
for g in range(int(z0 // 5 * 5), int(z1) + 1, 5): d.line([Q(x0, g), Q(x1, g)], fill=(255, 255, 255) if g % 10 == 0 else (120, 120, 120), width=1)
for gx in range(int(x0 // 10 * 10), int(x1) + 1, 10):
    for gz in range(int(z0 // 10 * 10), int(z1) + 1, 10): d.text(Q(gx + 0.3, gz + 0.3), f"{gx},{gz}", fill=(255, 255, 0))
gis = json.load(open(ROOT / "packages/saltline/src/campus/hotspots/data/alt-dorms-w.json"))
for k, v in gis["gis"].items():
    if keys and k not in keys: continue
    pts = [Q(*p) for p in v["ring"]]; d.line(pts + [pts[0]], fill=(255, 0, 255), width=2)
for k, v in gis["osm"].items():
    pts = [Q(*p) for p in v["ring"]]; d.line(pts + [pts[0]], fill=(255, 220, 0), width=1)
def off(pts, sd, dd):
    n = len(pts); res = []
    def dirn(i):
        dx, dz = pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]; l = math.hypot(dx, dz); return dx / l, dz / l
    for i in range(n):
        if i == 0 or i == n - 1:
            t = dirn(0 if i == 0 else n - 2); res.append((pts[i][0] - t[1] * sd * dd, pts[i][1] + t[0] * sd * dd)); continue
        t0, t1 = dirn(i - 1), dirn(i); n0 = (-t0[1] * sd, t0[0] * sd); n1 = (-t1[1] * sd, t1[0] * sd)
        mx, mz = n0[0] + n1[0], n0[1] + n1[1]; l = math.hypot(mx, mz); mx, mz = mx / l, mz / l; k = 1 / max(0.3, mx * n0[0] + mz * n0[1])
        res.append((pts[i][0] + mx * dd * k, pts[i][1] + mz * dd * k))
    return res
for pts, w in bars:
    for sd in (1, -1): d.line([Q(*p) for p in off(pts, sd, w / 2)], fill=(0, 255, 255), width=2)
    d.line([Q(*p) for p in pts], fill=(0, 160, 255), width=1)
c.save(out, quality=88); print(out, c.size)
