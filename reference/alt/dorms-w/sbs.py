# Side-by-side: photo | render, same height. uv run -q --with pillow python sbs.py photo.jpg render.png out.jpg [H]
import sys
from PIL import Image
a, b, out = sys.argv[1:4]
H = int(sys.argv[4]) if len(sys.argv) > 4 else 600
ims = [Image.open(p).convert('RGB') for p in (a, b)]
ims = [im.resize((round(im.width * H / im.height), H)) for im in ims]
o = Image.new('RGB', (sum(i.width for i in ims) + 8, H), (255, 255, 255))
x = 0
for im in ims:
    o.paste(im, (x, 0)); x += im.width + 8
o.save(out, quality=85)
