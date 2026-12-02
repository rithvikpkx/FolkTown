#!/usr/bin/env python3
"""Montage of images: montage.py out.jpg cols width img1 img2 ... (labels = file stem)."""
import sys, os
from PIL import Image, ImageDraw

out, cols, W = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
ims = []
for p in sys.argv[4:]:
    im = Image.open(p).convert('RGB')
    h = int(im.height * W / im.width)
    ims.append((os.path.basename(p)[:24], im.resize((W, h))))
rows = [ims[i:i + cols] for i in range(0, len(ims), cols)]
H = sum(max(i.height for _, i in r) + 16 for r in rows)
sheet = Image.new('RGB', (cols * W, H), 'white')
d = ImageDraw.Draw(sheet)
y = 0
for r in rows:
    rh = max(i.height for _, i in r)
    for k, (n, i) in enumerate(r):
        sheet.paste(i, (k * W, y)); d.text((k * W + 3, y + rh + 2), n, fill='black')
    y += rh + 16
sheet.save(out, quality=82)
print(sheet.size)
