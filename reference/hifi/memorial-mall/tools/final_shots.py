#!/usr/bin/env python3.12
# Final Memorial Mall shots: tools/shots/hs-mm-*.png -> docs/hifi/shots/g1-core/mm-*.jpg (<= 300 KB), plus render|photo side-by-side.
from PIL import Image
import os
R = '/Users/rithvikpraveenkumar/Codebox/Repos/FolkTown-wt/g1-core/'
OUT = R + 'docs/hifi/shots/g1-core/'
os.makedirs(OUT, exist_ok=True)
PHOTO = '/Users/rithvikpraveenkumar/Codebox/Repos/FolkTown/reference/desktop-campus-map/Research/exterior-references/tour-Hello_Walk.jpg'

def save(im, name):
    for q in (86, 80, 74, 68, 60):
        im.save(OUT + name, quality=q, optimize=True)
        if os.path.getsize(OUT + name) <= 300_000: break
    print(name, im.size, os.path.getsize(OUT + name) // 1024, 'KB')

for n in ('hello', 'gate', 'fountain', 'aerial'):
    im = Image.open(R + f'tools/shots/hs-mm-{n}.png').convert('RGB')
    w, h = im.size
    save(im.crop((0, 24, w, h)), f'mm-{n}.jpg')  # drop the stats overlay line

ph = Image.open(PHOTO).convert('RGB')
pw, phh = ph.size
im = Image.open(R + 'tools/shots/hs-mm-hello.png').convert('RGB')
w, h = im.size
ch = round(w * phh / pw)
top = max(24, round(h / 2 - 0.61 * ch))
rc = im.crop((0, top, w, top + ch)).resize((pw, phh), Image.LANCZOS)
sbs = Image.new('RGB', (pw * 2 + 8, phh), (255, 255, 255))
sbs.paste(rc, (0, 0)); sbs.paste(ph, (pw + 8, 0))
save(sbs, 'mm-hello-vs-photo.jpg')
