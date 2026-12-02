# contact sheet: python sheet.py out.jpg img1 img2 ... (labels = filenames)
import sys
from PIL import Image, ImageDraw
out = sys.argv[1]; files = sys.argv[2:]
W, H, cols = 520, 360, 3
rows = (len(files) + cols - 1) // cols
sheet = Image.new("RGB", (W * cols, (H + 18) * rows), "white")
d = ImageDraw.Draw(sheet)
for i, f in enumerate(files):
    im = Image.open(f).convert("RGB"); im.thumbnail((W, H))
    x, y = (i % cols) * W, (i // cols) * (H + 18)
    sheet.paste(im, (x, y + 18)); d.text((x + 4, y + 3), f"{i}: {f.split('/')[-1][:70]}", fill="black")
sheet.save(out, quality=80)
