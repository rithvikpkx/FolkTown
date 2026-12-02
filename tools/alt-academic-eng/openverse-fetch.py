# Openverse (Flickr etc. CC images) search + download into the team reference folders.
# usage: uv run -q --with pillow python tools/alt-academic-eng/openverse-fetch.py <id> "query" ["query2" ...] [--n 20] [--list]
#   --list only prints results. Downloads go to data/raw/alt-academic-eng/<id>/ (raw) and reference/alt/<id>/ (<=1600 px JPG),
#   appending "file | landing url | creator | licence | title | WxH" lines to reference/alt/<id>/sources.txt.
# Anonymous rate limit: 20 per page, 100/min, 1000/day. Be polite.
import json, os, re, sys, time, urllib.parse, urllib.request, io
from PIL import Image

args = sys.argv[1:]
N = 20; LIST = False
if '--n' in args: i = args.index('--n'); N = int(args[i + 1]); del args[i:i + 2]
if '--list' in args: args.remove('--list'); LIST = True
bid, queries = args[0], args[1:]
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RAW = os.path.join(ROOT, 'data/raw/alt-academic-eng', bid); REF = os.path.join(ROOT, 'reference/alt', bid)
os.makedirs(RAW, exist_ok=True); os.makedirs(REF, exist_ok=True)
UA = {'User-Agent': 'FolkTownResearch/0.2 (Purdue campus model; reference photos)'}
def get(url, tries=6):
    for k in range(tries):
        try: return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40).read()
        except Exception as e:
            print('  retry', k, e); time.sleep(2 * 2 ** k)
    return None
src = os.path.join(REF, 'sources.txt')
have = open(src).read() if os.path.exists(src) else ''
for q in queries:
    raw = get('https://api.openverse.org/v1/images/?' + urllib.parse.urlencode({'q': q, 'page_size': min(N, 20)}))
    if not raw: continue
    for r in json.loads(raw).get('results', []):
        line = f"{r['license']} {r.get('license_version','')} | {r['width']}x{r['height']} | {r['title'][:70]} | {r['creator']} | {r['foreign_landing_url']}"
        print(line)
        if LIST or r['foreign_landing_url'] in have: continue
        stem = 'ov-' + re.sub(r'[^A-Za-z0-9]+', '-', (r['title'] or 'img'))[:50].strip('-') + '-' + r['id'][:6]
        data = get(r['url'])
        if not data: continue
        open(os.path.join(RAW, stem + '.jpg'), 'wb').write(data)
        try:
            im = Image.open(io.BytesIO(data)).convert('RGB'); im.thumbnail((1600, 1600)); im.save(os.path.join(REF, stem + '.jpg'), 'JPEG', quality=84)
        except Exception as e:
            print('  bad image', e); continue
        with open(src, 'a') as f:
            f.write(f"{stem}.jpg | {r['foreign_landing_url']} | {r['creator']} | {r['license']} {r.get('license_version','')} | {r['title'][:80]} | {r['width']}x{r['height']}\n")
        have += r['foreign_landing_url']
        time.sleep(0.7)
