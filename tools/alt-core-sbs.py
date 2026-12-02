# alt academic-core: reference photo vs render side by side.
# Usage: python3 tools/alt-core-sbs.py <out.jpg> <ref1> <shot1> [<ref2> <shot2> ...]   (each pair becomes one row, height 540)
import os
import sys
from PIL import Image

out, items = sys.argv[1], sys.argv[2:]
H = 540
rows = []
for i in range(0, len(items) - 1, 2):
    a = Image.open(items[i]).convert('RGB'); b = Image.open(items[i + 1]).convert('RGB')
    a = a.resize((max(1, round(a.width * H / a.height)), H)); b = b.resize((max(1, round(b.width * H / b.height)), H))
    r = Image.new('RGB', (a.width + b.width + 8, H), (255, 255, 255)); r.paste(a, (0, 0)); r.paste(b, (a.width + 8, 0)); rows.append(r)
W = max(r.width for r in rows)
img = Image.new('RGB', (W, H * len(rows) + 8 * (len(rows) - 1)), (255, 255, 255))
for k, r in enumerate(rows): img.paste(r, (0, k * (H + 8)))
if img.width > 1600:
    img = img.resize((1600, round(img.height * 1600 / img.width)))
q = 85
while True:
    img.save(out, quality=q)
    if os.path.getsize(out) < 300_000 or q < 45: break
    q -= 8
print(out, img.size, os.path.getsize(out))
