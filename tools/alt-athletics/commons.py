# Download Wikimedia Commons category images (thumbnails ~1280px) with metadata.
# usage: uv run python tools/alt-athletics/commons.py "Category:Ross-Ade Stadium" outdir [maxfiles] [depth]
import json, os, subprocess, sys, time, urllib.parse, urllib.request
UA = 'FolkTown-alt-athletics/1.0 (research; contact owner)'
API = 'https://commons.wikimedia.org/w/api.php'
def get(params):
    url = API + '?' + urllib.parse.urlencode({**params, 'format': 'json'})
    for k in range(5):
        try:
            return json.loads(subprocess.run(['curl', '-s', '-m', '60', '-A', UA, url], capture_output=True).stdout)
        except Exception as e:
            time.sleep(3 + k * 5)
    return {}
def members(cat, depth, seen):
    out = []
    cont = {}
    while True:
        r = get({'action': 'query', 'list': 'categorymembers', 'cmtitle': cat, 'cmlimit': 500, 'cmtype': 'file|subcat', **cont})
        for m in r.get('query', {}).get('categorymembers', []):
            if m['ns'] == 6: out.append(m['title'])
            elif m['ns'] == 14 and depth > 0 and m['title'] not in seen:
                seen.add(m['title']); out += members(m['title'], depth - 1, seen)
        if 'continue' in r: cont = r['continue']
        else: break
    return out
cat, outdir = sys.argv[1], sys.argv[2]
mx = int(sys.argv[3]) if len(sys.argv) > 3 else 200
depth = int(sys.argv[4]) if len(sys.argv) > 4 else 1
os.makedirs(outdir, exist_ok=True)
files = list(dict.fromkeys(members(cat, depth, {cat})))[:mx]
print(len(files), 'files')
meta = []
for i in range(0, len(files), 40):
    chunk = files[i:i + 40]
    r = get({'action': 'query', 'titles': '|'.join(chunk), 'prop': 'imageinfo', 'iiprop': 'url|extmetadata|size', 'iiurlwidth': 1280})
    for p in r.get('query', {}).get('pages', {}).values():
        ii = (p.get('imageinfo') or [{}])[0]
        em = ii.get('extmetadata', {})
        meta.append({'title': p['title'], 'thumb': ii.get('thumburl'), 'page': ii.get('descriptionurl'), 'w': ii.get('width'), 'h': ii.get('height'),
                     'artist': (em.get('Artist', {}).get('value') or '')[:200], 'license': em.get('LicenseShortName', {}).get('value'),
                     'date': em.get('DateTimeOriginal', {}).get('value'), 'desc': (em.get('ImageDescription', {}).get('value') or '')[:300]})
json.dump(meta, open(os.path.join(outdir, 'commons-meta.json'), 'w'), indent=1)
for k, m in enumerate(meta):
    if not m['thumb'] or not m['title'].lower().endswith(('.jpg', '.jpeg', '.png', '.tif', '.tiff', '.webp')): continue
    fn = os.path.join(outdir, 'c%03d.jpg' % k)
    m['file'] = fn
    if os.path.exists(fn): continue
    try:
        subprocess.run(['curl', '-s', '-m', '60', '-A', UA, '-o', fn, m['thumb']])
        if os.path.getsize(fn) < 5000 or open(fn, 'rb').read(2) != b'\xff\xd8': print('bad', m['title']); os.remove(fn); time.sleep(5)
        time.sleep(1.0)
    except Exception as e:
        print('fail', m['title'], e)
json.dump(meta, open(os.path.join(outdir, 'commons-meta.json'), 'w'), indent=1)
for k, m in enumerate(meta): print(k, m['title'], m.get('date'), m.get('license'))
