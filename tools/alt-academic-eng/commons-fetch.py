#!/usr/bin/env python3
# Fetch Wikimedia Commons photos for a building (team academic-eng).
# Usage: python3 tools/alt-academic-eng/commons-fetch.py <id> [--cat "Category:..."]... [--search "query"]... [--file "File:..."]... [--width 1600] [--depth 1]
# Writes full-size working copies (width px) to data/raw/alt-academic-eng/<id>/ (gitignored) and small (<=900 px, q80) copies to
# reference/alt/<id>/, appending "file | url | author | licence" lines to reference/alt/<id>/sources.txt.
import json, os, re, sys, time, urllib.parse, urllib.request, urllib.error, io

UA = 'FolkTownResearchBot/0.2 (https://github.com/rithvikpkx/FolkTown; campus model reference photos) python-urllib'
API = 'https://commons.wikimedia.org/w/api.php'
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))


def api(**p):
    p.update(format='json')
    url = API + '?' + urllib.parse.urlencode(p)
    return json.loads(get(url))


def get(url, tries=8):
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            wait = int(e.headers.get('Retry-After') or 0) or min(90, 5 * 2 ** k)
            print('  http', e.code, 'retry in', wait, 's', file=sys.stderr); time.sleep(wait)
        except Exception as e:
            time.sleep(5 + 5 * k)
    raise RuntimeError('fetch failed ' + url)


def cat_files(cat, depth):
    out, cont = [], {}
    while True:
        d = api(action='query', list='categorymembers', cmtitle=cat, cmlimit=500, **cont)
        for m in d['query']['categorymembers']:
            if m['ns'] == 6: out.append(m['title'])
            elif m['ns'] == 14 and depth > 0: out += cat_files(m['title'], depth - 1)
        if 'continue' in d: cont = {'cmcontinue': d['continue']['cmcontinue']}
        else: break
    return out


def search_files(q, n=60):
    d = api(action='query', list='search', srsearch=q, srnamespace=6, srlimit=n)
    return [m['title'] for m in d['query']['search']]


def main():
    a = sys.argv[1:]
    bid = a.pop(0)
    cats, searches, files, width, depth = [], [], [], 1600, 1
    while a:
        k = a.pop(0)
        if k == '--cat': cats.append(a.pop(0))
        elif k == '--search': searches.append(a.pop(0))
        elif k == '--file': files.append(a.pop(0))
        elif k == '--width': width = int(a.pop(0))
        elif k == '--depth': depth = int(a.pop(0))
    titles = list(files)
    for c in cats: titles += cat_files(c if c.startswith('Category:') else 'Category:' + c, depth)
    for s in searches: titles += search_files(s)
    seen = set()
    titles = [t for t in titles if not (t in seen or seen.add(t))]
    titles = [t for t in titles if re.search(r'\.(jpe?g|png|tiff?|webp)$', t, re.I)]
    raw = os.path.join(ROOT, 'data/raw/alt-academic-eng', bid); ref = os.path.join(ROOT, 'reference/alt', bid)
    os.makedirs(raw, exist_ok=True); os.makedirs(ref, exist_ok=True)
    src = os.path.join(ref, 'sources.txt')
    have = open(src).read() if os.path.exists(src) else ''
    from PIL import Image
    for i in range(0, len(titles), 40):
        chunk = titles[i:i + 40]
        d = api(action='query', titles='|'.join(chunk), prop='imageinfo', iiprop='url|extmetadata|size', iiurlwidth=width)
        for p in d['query']['pages'].values():
            if 'imageinfo' not in p: continue
            ii = p['imageinfo'][0]; md = ii.get('extmetadata', {})
            name = re.sub(r'[^A-Za-z0-9._-]+', '-', p['title'][5:]).strip('-')
            stem = re.sub(r'\.(png|tiff?|webp|jpe?g)$', '', name, flags=re.I)
            name = 'commons-' + stem[:84] + '.jpg'
            if name in have: continue
            url = ii.get('thumburl') or ii['url']
            try:
                data = get(url)
                im = Image.open(io.BytesIO(data)).convert('RGB')
            except Exception as e:
                print('skip', p['title'], e); continue
            im.save(os.path.join(raw, name), 'JPEG', quality=90)
            sm = im.copy(); sm.thumbnail((900, 900)); sm.save(os.path.join(ref, name), 'JPEG', quality=80)
            strip = lambda s: re.sub('<[^>]+>', '', s or '').strip().replace('\n', ' ')
            author = strip(md.get('Artist', {}).get('value'))[:80]; lic = strip(md.get('LicenseShortName', {}).get('value'))
            date = strip(md.get('DateTimeOriginal', {}).get('value'))[:20]
            line = f"{name} | {ii['descriptionurl']} | {author} | {lic} | {date} | {ii.get('width')}x{ii.get('height')}\n"
            open(src, 'a').write(line); have += line
            print(line.strip())
            time.sleep(1.5)


main()
