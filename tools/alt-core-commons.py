# alt academic-core: fetch Wikimedia Commons photos for a building.
# Usage: python3 tools/alt-core-commons.py <id> "<search or Category:Name>" [max=40] [width=1600]
#   -> data/raw/alt-academic-core/<id>/<n>.jpg (working size) + reference/alt/<id>/<n>.jpg (640 px small copy via sips)
#      + reference/alt/<id>/sources.txt (file page URL, author, licence)
import json
import os
import re
import subprocess
import sys
import urllib.parse
import urllib.request

UA = {'User-Agent': 'FolkTownResearch/1.0 (https://github.com/rithvikpkx/FolkTown; ojas)'}
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
bid, query = sys.argv[1], sys.argv[2]
mx = int(sys.argv[3]) if len(sys.argv) > 3 else 40
width = int(sys.argv[4]) if len(sys.argv) > 4 else 1600
raw = os.path.join(root, 'data/raw/alt-academic-core', bid); ref = os.path.join(root, 'reference/alt', bid)
os.makedirs(raw, exist_ok=True); os.makedirs(ref, exist_ok=True)


def get(url, timeout=60):
    # polite: honour 429 Retry-After (the machine's IP is shared by several agents), pause between requests
    import time
    import urllib.error
    for k in range(8):
        try:
            data = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout).read()
            time.sleep(1.0)
            return data
        except urllib.error.HTTPError as e:
            if e.code != 429 or k == 7: raise
            wait = int(e.headers.get('retry-after') or 30) + 5 * k
            print('429, waiting', wait, 's', file=sys.stderr); time.sleep(wait)


def api(params):
    params = {**params, 'format': 'json'}
    url = 'https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(params)
    return json.loads(get(url, 30))


if query.startswith('Category:'):
    gen = {'generator': 'categorymembers', 'gcmtitle': query, 'gcmtype': 'file', 'gcmlimit': mx}
else:
    gen = {'generator': 'search', 'gsrsearch': query, 'gsrnamespace': 6, 'gsrlimit': mx}
d = api({'action': 'query', **gen, 'prop': 'imageinfo', 'iiprop': 'url|extmetadata|size', 'iiurlwidth': width})
pages = sorted((d.get('query') or {}).get('pages', {}).values(), key=lambda p: p['title'])
src = os.path.join(ref, 'sources.txt')
have = open(src).read() if os.path.exists(src) else ''
n = max([int(f[:-4]) for f in os.listdir(raw) if re.match(r'^\d+\.jpg$', f)] + [0])
with open(src, 'a') as fo:
    for p in pages:
        t = p['title']
        if not re.search(r'\.(jpe?g|png|tif)$', t, re.I) or t.replace(' ', '_') in have or t in have: continue
        ii = p['imageinfo'][0]; md = ii.get('extmetadata', {})
        author = re.sub('<[^>]+>', '', md.get('Artist', {}).get('value', 'unknown')).strip()
        lic = md.get('LicenseShortName', {}).get('value', 'unknown')
        url = ii.get('thumburl') or ii['url']
        n += 1; name = '%02d' % n
        try:
            data = get(url)
        except Exception as e:
            print('fail', t, e); n -= 1; continue
        fp = os.path.join(raw, name + '.jpg'); open(fp, 'wb').write(data)
        subprocess.run(['sips', '-s', 'format', 'jpeg', '-Z', '640', fp, '--out', os.path.join(ref, name + '.jpg')], capture_output=True)
        fo.write('%s.jpg\t%s\t%s\t%s\t%dx%d\n' % (name, ii.get('descriptionurl', t), author, lic, ii.get('width', 0), ii.get('height', 0)))
        print(name, t, '|', author, '|', lic)
