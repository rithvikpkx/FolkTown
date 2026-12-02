# usage: python3 csearch.py "query" [...]  -> prints Commons file titles (ns6 search), or "cat:Name" lists category members
import json, sys, urllib.request, urllib.parse
UA = {'User-Agent': 'FolkTownResearch/1.0 (https://example.org; research)'}
def q(params):
    params.update(format='json')
    return json.load(urllib.request.urlopen(urllib.request.Request('https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(params), headers=UA), timeout=40))
for s in sys.argv[1:]:
    print('==', s)
    if s.startswith('cat:'):
        d = q(dict(action='query', list='categorymembers', cmtitle='Category:' + s[4:], cmlimit=500))
        for r in d.get('query', {}).get('categorymembers', []): print(r['title'])
    elif s.startswith('geo:'):
        d = q(dict(action='query', list='geosearch', gsnamespace=6, gslimit=500, gsradius=s.split(':')[2] if s.count(':') > 1 else 300, gscoord=s.split(':')[1]))
        for r in d['query']['geosearch']: print(r['dist'], r['title'])
    else:
        d = q(dict(action='query', list='search', srnamespace=sys.argv[0] and 6, srlimit=50, srsearch=s))
        for r in d['query']['search']: print(r['title'])
