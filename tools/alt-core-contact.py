# Contact sheet: uv run -q --with pillow python tools/alt-core-contact.py <dir> out.jpg [cols=4] [cell=400]
# labels each cell with its file name (reference/alt/<id>/NN.jpg)
import os, sys
from PIL import Image, ImageDraw
d, out = sys.argv[1], sys.argv[2]
cols = int(sys.argv[3]) if len(sys.argv) > 3 else 4; cell = int(sys.argv[4]) if len(sys.argv) > 4 else 400
fs = sorted(f for f in os.listdir(d) if f.lower().endswith(('.jpg', '.png')))
rows = (len(fs) + cols - 1) // cols; ch = int(cell * 0.75)
sheet = Image.new('RGB', (cols * cell, rows * ch), 'white'); dr = ImageDraw.Draw(sheet)
for i, f in enumerate(fs):
    im = Image.open(os.path.join(d, f)).convert('RGB'); im.thumbnail((cell, ch))
    x, y = (i % cols) * cell, (i // cols) * ch
    sheet.paste(im, (x, y)); dr.rectangle([x, y, x + 34, y + 14], fill='black'); dr.text((x + 2, y + 1), f[:-4], fill='yellow')
sheet.save(out, quality=85); print(out, len(fs))
