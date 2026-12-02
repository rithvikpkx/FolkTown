# Side-by-side reference | render JPG (<=300 KB) for docs/alt/shots/academic-eng.
# usage: uv run -q --with pillow python tools/alt-academic-eng/sbs.py out.jpg ref.jpg[@x0,y0,x1,y1] render.png [--h 460] [--label "text"]
import sys, io
from PIL import Image, ImageDraw
a = sys.argv[1:]; H = 460; label = None
if '--h' in a: i = a.index('--h'); H = int(a[i + 1]); del a[i:i + 2]
if '--label' in a: i = a.index('--label'); label = a[i + 1]; del a[i:i + 2]
out, ref, ren = a
def load(spec):
    p, _, box = spec.partition('@'); im = Image.open(p).convert('RGB')
    if box: im = im.crop(tuple(int(v) for v in box.split(',')))
    return im.resize((round(im.width * H / im.height), H), Image.LANCZOS)
L, R = load(ref), load(ren)
im = Image.new('RGB', (L.width + R.width + 6, H), (20, 20, 20)); im.paste(L, (0, 0)); im.paste(R, (L.width + 6, 0))
if label: d = ImageDraw.Draw(im); d.rectangle((0, H - 18, len(label) * 7 + 8, H), fill=(0, 0, 0)); d.text((4, H - 15), label, fill=(255, 255, 255))
for q in (85, 78, 70, 62, 55, 48):
    b = io.BytesIO(); im.save(b, 'JPEG', quality=q, optimize=True)
    if b.tell() <= 300_000: break
open(out, 'wb').write(b.getvalue()); print(out, im.size, b.tell())
