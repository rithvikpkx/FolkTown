#!/usr/bin/env python3
"""Mean RGB of image regions (fractions). usage: alt-core-sample.py img x0,y0,x1,y1 [...]"""
import sys
from PIL import Image, ImageStat

im = Image.open(sys.argv[1]).convert('RGB')
W, H = im.size
for b in sys.argv[2:]:
    x0, y0, x1, y1 = [float(v) for v in b.split(',')]
    c = im.crop((int(x0 * W), int(y0 * H), int(x1 * W), int(y1 * H)))
    s = ImageStat.Stat(c)
    print(b, [round(v) for v in s.mean], 'std', [round(v) for v in s.stddev])
