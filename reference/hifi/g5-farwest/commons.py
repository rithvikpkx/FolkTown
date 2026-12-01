# usage: python3 commons.py outdir "File:..." ... ; downloads 1600px thumbs, appends metadata to outdir/sources.json
import json, sys, os, urllib.request, urllib.parse, re, time
UA = {'User-Agent': 'FolkTownResearch/1.0 (https://example.org; research)'}
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
meta_p = os.path.join(out, 'sources.json'); meta = json.load(open(meta_p)) if os.path.exists(meta_p) else []
for t in sys.argv[2:]:
    u = 'https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode({'action': 'query', 'titles': t, 'prop': 'imageinfo', 'iiprop': 'url|user|extmetadata', 'iiurlwidth': 1600, 'format': 'json'})
    d = json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40))
    for p in d['query']['pages'].values():
        if 'imageinfo' not in p: print('missing', t); continue
        ii = p['imageinfo'][0]; em = ii.get('extmetadata', {})
        name = re.sub(r'[^A-Za-z0-9]+', '-', p['title'][5:].rsplit('.', 1)[0]).strip('-')[:60] + '.jpg'
        dst = os.path.join(out, name)
        urllib.request.urlretrieve if False else None
        data = urllib.request.urlopen(urllib.request.Request(ii['thumburl'], headers=UA), timeout=60).read(); open(dst, 'wb').write(data)
        lic = em.get('LicenseShortName', {}).get('value', '?'); art = re.sub('<[^>]+>', '', em.get('Artist', {}).get('value', ii.get('user', '?')))
        meta = [m for m in meta if m['file'] != name] + [{'file': name, 'source': ii['descriptionurl'], 'author': art.strip(), 'licence': lic, 'gps': [em.get('GPSLatitude', {}).get('value'), em.get('GPSLongitude', {}).get('value')], 'desc': re.sub('<[^>]+>', '', em.get('ImageDescription', {}).get('value', ''))[:200]}]
        print(name, lic, art.strip()[:40], len(data))
    time.sleep(1)
json.dump(meta, open(meta_p, 'w'), indent=1)
