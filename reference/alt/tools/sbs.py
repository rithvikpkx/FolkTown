import sys
from PIL import Image
# usage: sbs.py photo render out  (both scaled to height 600, side by side)
a, b, out = sys.argv[1:4]
H = 600
ims = []
for p in (a, b):
    im = Image.open(p).convert('RGB')
    w, h = im.size
    if p.endswith('.png') and h > w * 0.95:  # shot tool frame: crop the black strip at the bottom
        im = im.crop((0, 0, w, int(h * 0.9)))
        w, h = im.size
    ims.append(im.resize((int(w * H / h), H)))
W = sum(i.size[0] for i in ims) + 8
c = Image.new('RGB', (W, H), (20, 20, 20))
x = 0
for i in ims:
    c.paste(i, (x, 0)); x += i.size[0] + 8
c.save(out, quality=72)
print(out, c.size)
