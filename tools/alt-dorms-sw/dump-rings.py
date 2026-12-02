# Dump OSM rings (world frame) for given ids from data/raw/alt-dorms-sw/osm-features.json, rounded to 0.1 m,
# simplified (drop collinear nodes < eps), as compact JSON lines. Usage: python dump-rings.py way/1 way/2 ...
import json, sys, math

F = json.load(open('data/raw/alt-dorms-sw/osm-features.json'))
idx = {}
for k in ('buildings', 'parts', 'ways', 'nodes'):
    for it in F.get(k, []):
        idx[it['id']] = it


def simplify(r, eps=0.3):
    r = [p for i, p in enumerate(r) if math.dist(p, r[(i + 1) % len(r)]) > 0.05]
    ch = True
    while ch and len(r) > 3:
        ch = False
        for i in range(len(r)):
            a, b, c = r[i - 1], r[i], r[(i + 1) % len(r)]
            L = math.dist(a, c) or 1
            d = abs((c[0] - a[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (c[1] - a[1])) / L
            if d < eps:
                r.pop(i); ch = True; break
    return r


eps = 0.3
for a in sys.argv[1:]:
    if a.startswith('--eps='):
        eps = float(a[6:]); continue
    it = idx.get(a)
    if not it:
        print(a, 'MISSING'); continue
    r = it.get('outer') or []
    if r and r[0] == r[-1]:
        r = r[:-1]
    r = simplify([list(p) for p in r], eps)
    t = {k: v for k, v in it['tags'].items() if k in ('name', 'building', 'building:part', 'building:levels', 'roof:shape', 'roof:colour', 'height', 'min_height', 'amenity', 'entrance', 'roof:levels')}
    print(a, json.dumps(t), json.dumps([[round(x, 1), round(z, 1)] for x, z in r], separators=(',', ':')))
