# contact sheet: python contact.py out.jpg cols cellw img... (labels = file index)
import sys
from PIL import Image, ImageDraw
out, cols, cw = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); fs = sys.argv[4:]
ims = [Image.open(f).convert('RGB') for f in fs]
ch = int(cw * 0.75); rows = (len(ims) + cols - 1) // cols
S = Image.new('RGB', (cols * cw, rows * ch), 'white'); d = ImageDraw.Draw(S)
for i, im in enumerate(ims):
    im.thumbnail((cw, ch)); x, y = (i % cols) * cw, (i // cols) * ch
    S.paste(im, (x, y)); d.rectangle([x, y, x + 26, y + 16], fill='black'); d.text((x + 3, y + 2), str(i), fill='yellow')
S.save(out, quality=85)
