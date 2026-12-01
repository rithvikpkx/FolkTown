#!/usr/bin/env python3
"""Public Flickr search (no login) -> download the largest listed size (<=1024 px) + sources.txt + contact sheet.
usage: uv run --with pillow --with certifi python3 reference/alt/tools/flickr.py <outdir> "<query>" [page]
Licence codes: 0 = all rights reserved (needs-clearance), 1-6 CC variants, 7 no known restrictions, 9 CC0, 10 PDM."""
import sys, os, re, json, io, urllib.request, urllib.parse
from PIL import Image, ImageDraw
try:
    import certifi, ssl
    CTX = ssl.create_default_context(cafile=certifi.where())
except ImportError:
    CTX = None
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36'
LIC = {0: 'all rights reserved (needs-clearance)', 1: 'CC BY-NC-SA 2.0', 2: 'CC BY-NC 2.0', 3: 'CC BY-NC-ND 2.0', 4: 'CC BY 2.0',
       5: 'CC BY-SA 2.0', 6: 'CC BY-ND 2.0', 7: 'no known copyright restrictions', 8: 'US Government work', 9: 'CC0', 10: 'Public Domain Mark'}


def get(u):
    return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': UA}), timeout=40, context=CTX).read()


out, q = sys.argv[1], sys.argv[2]
page = sys.argv[3] if len(sys.argv) > 3 else '1'
os.makedirs(out, exist_ok=True)
html = get(f'https://www.flickr.com/search/?text={urllib.parse.quote(q)}&page={page}').decode('utf8', 'replace')
src = os.path.join(out, 'sources.txt')
have = open(src).read() if os.path.exists(src) else ''
n = len([f for f in os.listdir(out) if f.startswith('fl-')])
for m in re.finditer(r'\{"_flickrModelRegistry":"photo-lite-models",(.*?)"exportMetaType":"pojo"\}\s*,\s*"exportMetaType"', html):
    pass
items = []
for m in re.finditer(r'"_flickrModelRegistry":"photo-lite-models"', html):
    chunk = html[m.start(): m.start() + 6000]
    def f(k):
        r = re.search(r'"' + k + r'":("?)([^,"]*)\1', chunk)
        return r.group(2) if r else ''
    sizes = re.findall(r'"(\w+)":\{"data":\{"displayUrl":"([^"]+)","width":(\d+),"height":(\d+)', chunk)
    best = None
    for k, u, w, h in sizes:
        if max(int(w), int(h)) <= 1024 and (best is None or int(w) > best[1]):
            best = (u.replace('\\/', '/'), int(w))
    pid = re.search(r'/(\d+)_[0-9a-f]+_', best[0]) if best else None
    if best and pid:
        items.append(dict(id=pid.group(1), url='https:' + best[0], title=f('title'), user=f('username'), nsid=f('ownerNsid'), lic=int(f('license') or 0)))
seen = set()
with open(src, 'a') as fh:
    for it in items:
        if it['id'] in seen or it['id'] in have:
            continue
        seen.add(it['id'])
        try:
            b = get(it['url'])
        except Exception as e:
            print('fail', it['url'], e); continue
        fn = f"fl-{n:03d}-{it['id']}.jpg"; n += 1
        open(os.path.join(out, fn), 'wb').write(b)
        page_url = f"https://www.flickr.com/photos/{it['nsid']}/{it['id']}/"
        fh.write(f"{fn}\t{page_url}\t{it['user']}\t{LIC.get(it['lic'], it['lic'])}\t{it['title']}\n")
        print(fn, it['title'], it['user'], LIC.get(it['lic']))
files = sorted(f for f in os.listdir(out) if f.startswith('fl-') and f.endswith('.jpg'))
cols = 6; rws = (len(files) + cols - 1) // cols
sheet = Image.new('RGB', (cols * 254, max(1, rws) * 200), 'white'); d = ImageDraw.Draw(sheet)
for i, fn in enumerate(files):
    im = Image.open(os.path.join(out, fn)).convert('RGB'); im.thumbnail((250, 182))
    x, y = (i % cols) * 254, (i // cols) * 200
    sheet.paste(im, (x + 2, y + 2)); d.text((x + 4, y + 186), fn[:20], fill='black')
sheet.save(os.path.join(out, 'contact-flickr.jpg'), quality=80)
print('total', len(files))
