#!/usr/bin/env python3
"""Write packages/saltline/src/campus/hotspots/data/corec-west.json: OSM rings (osm-north cache) for the Aquatic Center, TREC,
Hull band complex, Hull Field and the courts around them, plus campus.json paths + trees in the box x -985..-740, z -240..-20.
usage: python3 reference/alt/tools/extract_west.py"""
import json, os, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
sys.path.insert(0, os.path.join(ROOT, 'reference/alt/tools'))
X0, Z0, X1, Z1 = -985, -240, -740, -20
IDS = ['way/128488697', 'way/283275002', 'way/1167600633', 'way/301911804', 'way/1034030159', 'way/1034030160', 'way/1034030171',
       'way/1034030172', 'way/1087117428', 'way/158620152', 'way/926213759', 'way/936947585', 'way/936947588', 'way/936947561',
       'way/1034030161', 'way/1034030162', 'way/1034030163', 'way/551306779', 'way/301911805', 'way/551306777', 'way/1034030164']
out = {'osm': {}}
txt = subprocess.run([sys.executable, os.path.join(ROOT, 'reference/alt/tools/osm_xz.py'), 'get', *IDS], capture_output=True, text=True).stdout.splitlines()
for i in range(0, len(txt) - 1, 2):
    k, tags = txt[i].split(' ', 1)
    out['osm'][k] = {'tags': json.loads(tags), 'ring': json.loads(txt[i + 1])}
c = json.load(open(os.path.join(ROOT, 'data/campus.json')))
inb = lambda x, z: X0 <= x <= X1 and Z0 <= z <= Z1
out['paths'] = [{'id': p['id'], 'kind': p['kind'], 'hw': (p.get('tags') or {}).get('highway'), 'name': p.get('name'),
                  'points': [[round(x, 2), round(z, 2)] for x, z in p['points']]} for p in c['paths'] if any(inb(x, z) for x, z in p['points'])]
out['trees'] = [[round(t['x'], 1), round(t['z'], 1)] for t in c['trees'] if inb(t['x'], t['z'])]
dst = os.path.join(ROOT, 'packages/saltline/src/campus/hotspots/data/corec-west.json')
json.dump(out, open(dst, 'w'), separators=(',', ':'))
print(dst, len(out['osm']), len(out['paths']), len(out['trees']), os.path.getsize(dst))
