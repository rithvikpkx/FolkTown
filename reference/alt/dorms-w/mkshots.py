# Build the committed comparison shots: photo | render side by sides and single renders, JPEG <= 300 KB.
# uv run -q --with pillow python reference/alt/dorms-w/mkshots.py spec.txt
# spec lines: out-name | photo path or - | render path   (paths relative to the worktree root)
import sys, io, os
from PIL import Image
OUT = 'docs/alt/shots/dorms-w'
os.makedirs(OUT, exist_ok=True)

def save(im, path):
    for H in (720, 640, 560, 480):
        im2 = im if im.height <= H else im.resize((round(im.width * H / im.height), H))
        for q in (84, 76, 68, 60):
            b = io.BytesIO(); im2.save(b, 'JPEG', quality=q, optimize=True)
            if b.tell() <= 300_000:
                open(path, 'wb').write(b.getvalue()); return b.tell()
    raise SystemExit('too big: ' + path)

def crop_hud(im):  # drop the 90 px dark strip under the hotspot renders
    return im.crop((0, 0, im.width, int(im.height * 0.905))) if im.height == 900 else im

for line in open(sys.argv[1]):
    line = line.strip()
    if not line or line.startswith('#'): continue
    name, photo, render = [s.strip() for s in line.split('|')]
    r = crop_hud(Image.open(render).convert('RGB'))
    if photo == '-':
        im = r
    else:
        H = 720
        ims = [Image.open(photo).convert('RGB'), r]
        ims = [i.resize((round(i.width * H / i.height), H)) for i in ims]
        im = Image.new('RGB', (sum(i.width for i in ims) + 8, H), (255, 255, 255))
        x = 0
        for i in ims: im.paste(i, (x, 0)); x += i.width + 8
    n = save(im, f'{OUT}/{name}.jpg')
    print(name, n)
