# fields-corec side-by-side: photo | render pairs, one row each, saved as JPG <= 300 KB.
# usage: uv run --with pillow python3 tools/hifi/afc-sbs.py out.jpg ref1.jpg shot1.png [ref2 shot2 ...]
import sys, io
from PIL import Image
out, pairs = sys.argv[1], sys.argv[2:]
H = 420
rows = []
for ref, shot in zip(pairs[0::2], pairs[1::2]):
    ims = []
    for p in (ref, shot):
        im = Image.open(p).convert('RGB')
        if p.endswith('.png'):  # renderer frames: drop the stats line and the dark strip at the bottom
            w, h = im.size
            im = im.crop((0, int(h * 0.03), w, int(h * 0.9) if h > w * 0.95 and h == w else h))
        im = im.resize((int(im.width * H / im.height), H))
        ims.append(im)
    row = Image.new('RGB', (sum(i.width for i in ims) + 6, H), (20, 20, 20))
    x = 0
    for i in ims: row.paste(i, (x, 0)); x += i.width + 6
    rows.append(row)
W = max(r.width for r in rows)
sheet = Image.new('RGB', (W, sum(r.height for r in rows) + 6 * (len(rows) - 1)), (20, 20, 20))
y = 0
for r in rows: sheet.paste(r, (0, y)); y += r.height + 6
if W > 1600: sheet = sheet.resize((1600, int(sheet.height * 1600 / W)))
for q in (85, 78, 70, 62, 55, 48, 40):
    b = io.BytesIO(); sheet.save(b, 'JPEG', quality=q, optimize=True)
    if b.tell() <= 300_000: break
open(out, 'wb').write(b.getvalue())
print(out, sheet.size, b.tell())
