# Parse the cached Overpass dump for the athletics area into world coordinates.
# usage: uv run python tools/alt-athletics/osm.py [filter-substring]
import json, math, sys
LAT0, LON0 = 40.42728706, -86.91406754
K = 84666.5
def w(lat, lon): return [round((lon - LON0) * K, 2), round(-(lat - LAT0) * 111195.1, 2)]
d = json.load(open('data/raw/alt-athletics/osm-athletics.json'))
nodes = {e['id']: e for e in d['elements'] if e['type'] == 'node'}
ways = {e['id']: e for e in d['elements'] if e['type'] == 'way'}
out = []
for e in ways.values():
    t = e.get('tags', {})
    if not t: continue
    pts = [w(nodes[n]['lat'], nodes[n]['lon']) for n in e['nodes'] if n in nodes]
    if not pts: continue
    cx = sum(p[0] for p in pts) / len(pts); cz = sum(p[1] for p in pts) / len(pts)
    out.append({'id': 'way/%d' % e['id'], 'tags': t, 'c': [round(cx, 1), round(cz, 1)], 'pts': pts})
for e in d['elements']:
    if e['type'] == 'relation' and e.get('tags'):
        out.append({'id': 'relation/%d' % e['id'], 'tags': e['tags'], 'c': None, 'members': [(m['type'], m['ref'], m.get('role')) for m in e['members']]})
for e in nodes.values():
    t = e.get('tags')
    if t: out.append({'id': 'node/%d' % e['id'], 'tags': t, 'c': w(e['lat'], e['lon']), 'pts': None})
json.dump(out, open('data/raw/alt-athletics/osm-world.json', 'w'))
f = sys.argv[1] if len(sys.argv) > 1 else None
for o in out:
    s = json.dumps(o['tags'])
    if f and f.lower() not in s.lower(): continue
    if not f and not any(k in o['tags'] for k in ('building', 'leisure', 'name', 'amenity', 'man_made', 'historic', 'tourism')): continue
    print(o['id'], o['c'], len(o['pts'] or []) if o.get('pts') else '', {k: v for k, v in o['tags'].items() if k in ('name', 'building', 'leisure', 'amenity', 'highway', 'sport', 'height', 'building:levels', 'man_made', 'historic', 'tourism', 'area', 'surface')})
