# relevel a texture to a target mean colour, keeping contrast scaled: relevel.py in out r g b [contrast]
import sys
from PIL import Image, ImageStat
src, out, r, g, b = sys.argv[1], sys.argv[2], *map(float, sys.argv[3:6])
k = float(sys.argv[6]) if len(sys.argv) > 6 else 1.0
im = Image.open(src).convert('RGB'); m = ImageStat.Stat(im).mean
bands = []
for ch, tgt, mu in zip(im.split(), (r, g, b), m):
    bands.append(ch.point(lambda v, tgt=tgt, mu=mu: max(0, min(255, round(tgt + (v - mu) * k)))))
Image.merge('RGB', bands).save(out, quality=88)
print(out, [round(x) for x in ImageStat.Stat(Image.open(out)).mean])
