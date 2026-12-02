# usage: python3 earch.py "query" [...]  -> search Purdue e-archives (CONTENTdm) all collections
# python3 earch.py --get coll:ptr outdir/name.jpg  -> download IIIF 1600px
import json, sys, urllib.request, urllib.parse
UA = {'User-Agent': 'Mozilla/5.0'}
B = 'https://earchives.lib.purdue.edu'
def get(u): return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read()
if sys.argv[1] == '--get':
    c, p = sys.argv[2].split(':')
    d = get(f'{B}/iiif/2/{c}:{p}/full/1600,/0/default.jpg'); open(sys.argv[3], 'wb').write(d); print(sys.argv[3], len(d)); sys.exit()
for q in sys.argv[1:]:
    print('==', q)
    try:
        u = f'{B}/digital/bl/dmwebservices/index.php?q=dmQuery/all/CISOSEARCHALL^{urllib.parse.quote(q)}^all^and/title!date/title/200/1/0/0/0/0/json'
        d = json.loads(get(u))
        print(d.get('pager'))
        for r in d.get('records', []): print(r['collection'], r['pointer'], r['title'][:110], r.get('date'))
    except Exception as e: print(e)
