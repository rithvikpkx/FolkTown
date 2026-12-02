# Shrink committed reference photos (reference/alt/*/*.jpg) to <= 1280 px, q80; originals copied to data/raw/alt-dorms-sw/refs-full/.
# uv run -q --with pillow tools/alt-dorms-sw/shrink-refs.py
import os, shutil, glob
from PIL import Image
root = 'reference/alt'
for p in sorted(glob.glob(f'{root}/*/*.jpg')):
    if os.path.getsize(p) < 260_000:
        continue
    full = os.path.join('data/raw/alt-dorms-sw/refs-full', os.path.relpath(p, root))
    os.makedirs(os.path.dirname(full), exist_ok=True)
    if not os.path.exists(full):
        shutil.copy2(p, full)
    im = Image.open(full).convert('RGB')
    im.thumbnail((1280, 1280), Image.LANCZOS)
    im.save(p, quality=80, optimize=True)
    print(p, os.path.getsize(full) // 1024, '->', os.path.getsize(p) // 1024, 'KB')
