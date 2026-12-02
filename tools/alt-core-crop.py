#!/usr/bin/env python3
"""Crop a region of an image (fractions 0..1) and save it, max side N px.
usage: alt-core-crop.py in.jpg out.jpg x0,y0,x1,y1 [maxside=1400]
"""
import sys
from PIL import Image

src, out, box = sys.argv[1], sys.argv[2], [float(v) for v in sys.argv[3].split(',')]
mx = int(sys.argv[4]) if len(sys.argv) > 4 else 1400
im = Image.open(src).convert('RGB')
W, H = im.size
c = im.crop((int(box[0] * W), int(box[1] * H), int(box[2] * W), int(box[3] * H)))
s = min(1.0, mx / max(c.size))
if s < 1:
    c = c.resize((int(c.size[0] * s), int(c.size[1] * s)), Image.LANCZOS)
c.save(out, quality=88)
print(out, c.size)
