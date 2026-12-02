# List OSM nodes (and optionally ways) inside a world bbox. Usage: python osm-near.py x0 z0 x1 z1 [ways]
import json, sys
x0, z0, x1, z1 = map(float, sys.argv[1:5])
F = json.load(open('data/raw/alt-dorms-sw/osm-features.json'))
trees = []
for n in F['nodes']:
    if x0 <= n['x'] <= x1 and z0 <= n['z'] <= z1:
        if n['tags'].get('natural') == 'tree':
            trees.append([round(n['x'], 1), round(n['z'], 1), n['tags'].get('genus') or n['tags'].get('species') or n['tags'].get('leaf_type', '')])
        else:
            print('node', n['id'], round(n['x'], 1), round(n['z'], 1), json.dumps(n['tags']))
print('trees', len(trees), json.dumps(trees, separators=(',', ':')))
if len(sys.argv) > 5:
    for w in F['ways']:
        r = w.get('outer') or w.get('pts') or []
        if r and any(x0 <= p[0] <= x1 and z0 <= p[1] <= z1 for p in r):
            t = w['tags']
            print('way', w['id'], json.dumps({k: v for k, v in t.items() if k in ('highway', 'footway', 'service', 'leisure', 'amenity', 'barrier', 'sport', 'name', 'area', 'surface', 'landuse', 'parking')}), json.dumps([[round(x, 1), round(z, 1)] for x, z in r], separators=(',', ':')))
