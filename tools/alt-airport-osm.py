# OSM (api/0.6/map XML dump of the Purdue Airport bbox) -> world-frame JSON (geo.ts projection, Bell Tower origin, x east, z south).
# Usage: python3 tools/alt-airport-osm.py  -> data/raw/alt-airport/osm-world.json
import json, xml.etree.ElementTree as ET
LAT0, LON0, KX, KZ = 40.42728706, -86.91406754, 84666.5, 111195.1
W = lambda lat, lon: [round((lon - LON0) * KX, 2), round(-(lat - LAT0) * KZ, 2)]
r = ET.parse('data/raw/alt-airport/osm-api.xml').getroot()
nodes, out = {}, {'nodes': [], 'ways': []}
for n in r.iter('node'):
    p = W(float(n.get('lat')), float(n.get('lon'))); nodes[n.get('id')] = p
    tags = {t.get('k'): t.get('v') for t in n.iter('tag')}
    if tags: out['nodes'].append({'id': n.get('id'), 'p': p, 'tags': tags})
for w in r.iter('way'):
    tags = {t.get('k'): t.get('v') for t in w.iter('tag')}
    pts = [nodes[nd.get('ref')] for nd in w.iter('nd') if nd.get('ref') in nodes]
    out['ways'].append({'id': w.get('id'), 'tags': tags, 'pts': pts})
rels = []
for rl in r.iter('relation'):
    tags = {t.get('k'): t.get('v') for t in rl.iter('tag')}
    rels.append({'id': rl.get('id'), 'tags': tags, 'members': [(m.get('type'), m.get('ref'), m.get('role')) for m in rl.iter('member')]})
out['relations'] = rels
json.dump(out, open('data/raw/alt-airport/osm-world.json', 'w'))
print(len(out['nodes']), len(out['ways']), len(rels))
