# crop.py in out x0 y0 x1 y1 [scale]  (fractions 0..1 of the image)
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB')
x0, y0, x1, y1 = map(float, sys.argv[3:7]); s = float(sys.argv[7]) if len(sys.argv) > 7 else 1
c = im.crop((int(x0 * im.width), int(y0 * im.height), int(x1 * im.width), int(y1 * im.height)))
if s != 1: c = c.resize((int(c.width * s), int(c.height * s)))
c.save(sys.argv[2], quality=88); print(sys.argv[2], c.size, 'from', im.size)
