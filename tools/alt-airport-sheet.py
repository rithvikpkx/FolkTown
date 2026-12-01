# Contact sheet of several ortho crops: uv run --with pillow python tools/alt-airport-sheet.py out.jpg cellpx grid "x0,z0,x1,z1,label" ...
import os, subprocess, sys
from PIL import Image, ImageDraw
out, cell, grid = sys.argv[1], int(sys.argv[2]), sys.argv[3]
ims = []
for k, spec in enumerate(sys.argv[4:]):
    x0, z0, x1, z1, lab = spec.split(',')
    fn = f'/tmp/_sheet_{k}.jpg'
    subprocess.run([sys.executable, os.path.join(os.path.dirname(__file__), 'alt-airport-crop.py'), 'air03', x0, z0, x1, z1, fn, str(cell), grid], check=True, capture_output=True, env=os.environ)
    im = Image.open(fn); ImageDraw.Draw(im).text((4, im.size[1] - 14), lab, fill=(255, 255, 255)); ims.append(im)
cols = 2 if len(ims) > 1 else 1; rows = (len(ims) + cols - 1) // cols
cw = max(i.size[0] for i in ims); ch = max(i.size[1] for i in ims)
sh = Image.new('RGB', (cw * cols, ch * rows), (0, 0, 0))
for k, im in enumerate(ims): sh.paste(im, ((k % cols) * cw, (k // cols) * ch))
sh.save(out, quality=85); print(out, sh.size)
