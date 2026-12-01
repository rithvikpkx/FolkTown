# Polite Wikimedia Commons helper (search + download thumbnails) with backoff on 429.
# usage: python3 commons.py search "<query>" [...]   |   python3 commons.py get <outdir> "File:..." [...] (writes <outdir>/sources.txt lines)
import json, os, sys, time, urllib.parse, urllib.request
UA = 'FolkTownCampusModel/1.0 (https://github.com/rithvikpkx/FolkTown; ojas research) python-urllib'
API = 'https://commons.wikimedia.org/w/api.php'

def get(url, tries=8):
    wait = 20
    for _ in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 429:
                ra = int(e.headers.get('retry-after') or wait)
                time.sleep(max(ra, wait)); wait = min(wait * 2, 180); continue
            raise
    raise RuntimeError('rate limited: ' + url)

def api(**p):
    p.update(format='json')
    return json.loads(get(API + '?' + urllib.parse.urlencode(p)))

if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'search':
        for q in sys.argv[2:]:
            r = api(action='query', list='search', srnamespace=6, srlimit=40, srsearch=q)
            print('==', q)
            for s in r['query']['search']: print('  ', s['title'])
            time.sleep(3)
    elif cmd == 'geo':
        # geo X Z R : Commons files geotagged within R m (<=10000) of world point (X, Z)
        X, Z, R = map(float, sys.argv[2:5])
        lat = -Z / 111195.1 + 40.42728706; lon = X / 84666.5 - 86.91406754
        r = api(action='query', list='geosearch', gsnamespace=6, gslimit=500, gsradius=int(R), gscoord=f'{lat}|{lon}')
        for s in r['query']['geosearch']: print(f"{s['dist']:7.0f} m  {s['title']}")
    elif cmd == 'cat':
        for c in sys.argv[2:]:
            r = api(action='query', list='categorymembers', cmtitle=c, cmlimit=200)
            print('==', c)
            for s in r['query']['categorymembers']: print('  ', s['title'])
            time.sleep(3)
    elif cmd == 'get':
        out = sys.argv[2]; os.makedirs(out, exist_ok=True)
        for t in sys.argv[3:]:
            r = api(action='query', titles=t, prop='imageinfo', iiprop='url|user|extmetadata', iiurlwidth=1600)
            pg = next(iter(r['query']['pages'].values())); ii = pg['imageinfo'][0]
            md = ii.get('extmetadata', {}); lic = md.get('LicenseShortName', {}).get('value', 'unknown'); art = md.get('Artist', {}).get('value', ii.get('user', ''))
            import re; art = re.sub('<[^>]+>', '', art).strip()
            name = re.sub(r'[^A-Za-z0-9._-]+', '-', t[5:])[:80]
            if not name.lower().endswith(('.jpg', '.jpeg', '.png')): name += '.jpg'
            data = get(ii.get('thumburl') or ii['url'])
            open(os.path.join(out, name), 'wb').write(data)
            with open(os.path.join(out, 'sources.txt'), 'a') as f:
                f.write(f"{name}\t{ii['descriptionurl']}\t{art}\t{lic}\n")
            print('saved', name, lic, art); time.sleep(2)
