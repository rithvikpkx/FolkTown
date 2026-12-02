# contact sheet / side-by-side: sheet.py out.jpg cellW cols file1 file2 ... (labels = file basenames)
import sys, os
from PIL import Image, ImageDraw
out, cw, cols, files = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]
ims = []
for f in files:
    try:
        im = Image.open(f).convert('RGB')
    except Exception as e:
        print('skip', f, e); continue
    h = int(im.height * cw / im.width)
    ims.append((os.path.basename(f), im.resize((cw, h))))
rows = [ims[i:i + cols] for i in range(0, len(ims), cols)]
H = sum(max(im.height for _, im in r) + 16 for r in rows)
sheet = Image.new('RGB', (cw * cols, H), (30, 30, 30))
d = ImageDraw.Draw(sheet); y = 0
for r in rows:
    rh = max(im.height for _, im in r)
    for i, (n, im) in enumerate(r):
        sheet.paste(im, (i * cw, y + 16)); d.text((i * cw + 3, y + 2), n[:60], fill=(255, 255, 0))
    y += rh + 16
sheet.save(out, quality=85)
print(out, sheet.size)
