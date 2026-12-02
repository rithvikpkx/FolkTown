"""Crop of the dorms-sw DSM with a 5 m grid (labels every 10 m) and footprints, for measuring. Usage:
uv run --with numpy --with pillow tools/alt-dorms-sw/lidar-crop.py name x0 z0 x1 z1 [px_per_m=8] [hmax=32]"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data/raw/alt-dorms-sw/lidar"
name, x0, z0, x1, z1 = sys.argv[1], *map(float, sys.argv[2:6])
S = float(sys.argv[6]) if len(sys.argv) > 6 else 8
HM = float(sys.argv[7]) if len(sys.argv) > 7 else 32
dsm, dtm = np.load(RAW / f"{name}-dsm.npy"), np.load(RAW / f"{name}-dtm.npy")
m = json.loads((RAW / f"{name}-meta.json").read_text())
r = m["res"]
c0, c1, r0, r1 = int((x0 - m["x0"]) / r), int((x1 - m["x0"]) / r), int((z0 - m["z0"]) / r), int((z1 - m["z0"]) / r)
h = np.nan_to_num(dsm[r0:r1, c0:c1] - dtm[r0:r1, c0:c1], nan=0)
t = np.clip(h / HM, 0, 1)
import colorsys
rgb = np.zeros(h.shape + (3,))
hue = (1 - t) * 0.7
for i in range(h.shape[0]):
    for j in range(h.shape[1]):
        rgb[i, j] = colorsys.hsv_to_rgb(hue[i, j], 0.85, 0.35 + 0.65 * (h[i, j] > 1.0))
img = Image.fromarray((rgb * 255).astype(np.uint8)).resize((int((x1 - x0) * S), int((z1 - z0) * S)), Image.NEAREST)
dr = ImageDraw.Draw(img)
P = lambda x, z: ((x - x0) * S, (z - z0) * S)
for x in range(int(x0 // 5 * 5), int(x1) + 1, 5):
    dr.line([P(x, z0), P(x, z1)], fill=(255, 255, 255) if x % 10 == 0 else (110, 110, 110), width=1)
    if x % 10 == 0: dr.text(P(x + 0.3, z0 + 0.3), str(x), fill=(255, 255, 255))
for z in range(int(z0 // 5 * 5), int(z1) + 1, 5):
    dr.line([P(x0, z), P(x1, z)], fill=(255, 255, 255) if z % 10 == 0 else (110, 110, 110), width=1)
    if z % 10 == 0: dr.text(P(x0 + 0.3, z + 0.3), str(z), fill=(255, 255, 255))
campus = json.loads((ROOT / "data/campus.json").read_text())
for bd in campus["buildings"]:
    ring = bd["outer"]
    if any(x0 < x < x1 and z0 < z < z1 for x, z in ring):
        dr.line([P(*p) for p in ring + ring[:1]], fill=(0, 0, 0), width=2)
extra = ROOT / "data/raw/alt-dorms-sw/extra-rings.json"
if extra.exists():
    for ring in json.loads(extra.read_text()).values():
        if any(x0 < x < x1 and z0 < z < z1 for x, z in ring):
            dr.line([P(*p) for p in ring + ring[:1]], fill=(255, 0, 255), width=2)
# legend
for k in range(0, int(HM) + 1, 3):
    hh = colorsys.hsv_to_rgb((1 - k / HM) * 0.7, 0.85, 1)
    dr.rectangle([5 + k * 12, img.height - 20, 17 + k * 12, img.height - 5], fill=tuple(int(v * 255) for v in hh)); dr.text((5 + k * 12, img.height - 32), str(k), fill=(255, 255, 255))
out = ROOT / f"data/raw/alt-dorms-sw/crop-{int(x0)}_{int(z0)}.png"
img.save(out); print(out, img.size)
