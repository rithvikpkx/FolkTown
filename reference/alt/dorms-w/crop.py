"""Crop an ortho (from ortho.py) to a world box, upscale, draw a 5 m grid with labels.
usage: uv run -q --with pillow python crop.py ORTHO x0 z0 x1 z1 [scale] [out]"""
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[3]
name, x0, z0, x1, z1 = sys.argv[1], *map(float, sys.argv[2:6])
sc = float(sys.argv[6]) if len(sys.argv) > 6 else 3
out = sys.argv[7] if len(sys.argv) > 7 else f"/tmp/crop-{name}.jpg"
raw = ROOT / "data/raw/alt-dorms-w"
m = json.load(open(raw / f"ortho-{name}.json")); img = Image.open(raw / f"ortho-{name}.jpg")
P = lambda x, z: ((x - m["x0"]) / m["mpp"], (z - m["z0"]) / m["mpp"])
a, b = P(x0, z0), P(x1, z1)
c = img.crop((int(a[0]), int(a[1]), int(b[0]), int(b[1])))
c = c.resize((int(c.width * sc), int(c.height * sc)), Image.LANCZOS)
d = ImageDraw.Draw(c)
Q = lambda x, z: ((x - x0) / m["mpp"] * sc, (z - z0) / m["mpp"] * sc)
for g in range(int(x0 // 5 * 5), int(x1) + 1, 5):
    d.line([Q(g, z0), Q(g, z1)], fill=(255, 255, 255) if g % 10 == 0 else (150, 150, 150), width=1)
for g in range(int(z0 // 5 * 5), int(z1) + 1, 5):
    d.line([Q(x0, g), Q(x1, g)], fill=(255, 255, 255) if g % 10 == 0 else (150, 150, 150), width=1)
for gx in range(int(x0 // 10 * 10), int(x1) + 1, 10):
    for gz in range(int(z0 // 10 * 10), int(z1) + 1, 10):
        d.text(Q(gx + 0.3, gz + 0.3), f"{gx},{gz}", fill=(255, 255, 0))
c.save(out, quality=88)
print(out, c.size)
