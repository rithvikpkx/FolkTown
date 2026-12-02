#!/usr/bin/env python3
"""Download the images referenced by public web pages (no logins/bypassing; skips pages that refuse) and make a contact sheet.
usage: uv run --with pillow --with certifi python3 reference/alt/tools/webimgs.py <outdir> <page-url> [...]
writes <outdir>/NNN.<ext>, <outdir>/index.tsv (file, image URL, page URL) and <outdir>/contact.jpg (numbered thumbnails)."""
import sys, os, re, urllib.request, urllib.parse, hashlib, io
from PIL import Image, ImageDraw

UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36'
out = sys.argv[1]
os.makedirs(out, exist_ok=True)
idx_path = os.path.join(out, 'index.tsv')
seen = set()
rows = []
if os.path.exists(idx_path):
    for line in open(idx_path):
        f, u, p = line.rstrip('\n').split('\t')
        seen.add(u); rows.append((f, u, p))


try:
    import certifi, ssl
    CTX = ssl.create_default_context(cafile=certifi.where())
except ImportError:
    CTX = None


def get(u):
    return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': UA}), timeout=30, context=CTX).read()


for page in sys.argv[2:]:
    try:
        html = get(page).decode('utf8', 'replace')
    except Exception as e:
        print('skip page', page, e); continue
    cands = set()
    for m in re.finditer(r'''(?:src|href|data-src|srcset|content)=["']([^"']+)["']''', html):
        for part in m.group(1).split(','):
            u = part.strip().split(' ')[0]
            if re.search(r'\.(jpe?g|png|webp)(\?|$)', u, re.I):
                cands.add(urllib.parse.urljoin(page, u.replace('&amp;', '&')))
    for u in sorted(cands):
        if u in seen or re.search(r'logo|icon|sprite|favicon|social|avatar', u, re.I):
            continue
        seen.add(u)
        try:
            b = get(u)
            im = Image.open(io.BytesIO(b))
            if min(im.size) < 250:
                continue
        except Exception:
            continue
        ext = im.format.lower().replace('jpeg', 'jpg')
        f = f'{len(rows):03d}.{ext}'
        open(os.path.join(out, f), 'wb').write(b)
        rows.append((f, u, page))
        print(f, im.size, u)

with open(idx_path, 'w') as fh:
    for r in rows:
        fh.write('\t'.join(r) + '\n')
# contact sheet
th = []
for f, u, p in rows:
    try:
        im = Image.open(os.path.join(out, f)).convert('RGB'); im.thumbnail((300, 220)); th.append((f, im))
    except Exception:
        pass
if th:
    cols = 5; rws = (len(th) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * 304, rws * 240), 'white'); d = ImageDraw.Draw(sheet)
    for i, (f, im) in enumerate(th):
        x, y = (i % cols) * 304, (i // cols) * 240
        sheet.paste(im, (x + 2, y + 2)); d.text((x + 4, y + 224), f, fill='black')
    sheet.save(os.path.join(out, 'contact.jpg'), quality=80)
    print('contact', len(th))
