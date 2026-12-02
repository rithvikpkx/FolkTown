# usage: python3 flickr.py "query" [...]  -> prints id | owner | title | license | best size url  (Flickr public search page scrape)
import json, sys, urllib.request, urllib.parse, re
UA = {'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'}
dec = json.JSONDecoder()
def search(q, extra=''):
    u = 'https://www.flickr.com/search/?' + urllib.parse.urlencode({'text': q}) + extra
    s = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read().decode()
    key = '{"data":{"_flickrModelRegistry":"photo-lite-models"'
    out = []; i = 0
    while True:
        i = s.find(key, i)
        if i < 0: break
        try:
            o, end = dec.raw_decode(s, i)
        except Exception:
            i += 10; continue
        d = o['data']; i = end
        sizes = d.get('sizes', {}).get('data', d.get('sizes', {}))
        best = None; bw = 0
        for k, v in sizes.items():
            v = v.get('data', v)
            if v.get('width', 0) > bw and v.get('width', 0) <= 2100: bw = v['width']; best = v.get('displayUrl') or v.get('url')
        out.append((d.get('id'), d.get('ownerNsid'), d.get('username'), d.get('title'), d.get('license'), bw, best, (d.get('description') or '')[:100].replace('\n', ' ')))
    return out
if __name__ == '__main__':
    for q in sys.argv[1:]:
        print('==', q)
        for r in search(q): print(' | '.join(map(str, r)))
