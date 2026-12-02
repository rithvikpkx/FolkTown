# Extract the Purdue Airport (KLAF) vector data from data/raw/alt-airport/osm-world.json (OSM, ODbL) into
# packages/saltline/src/campus/hotspots/data/airport.json (world metres, x east, z south, Bell Tower origin, geo.ts projection).
# Usage: python3 tools/alt-airport-extract.py
import json, os
ROOT = os.path.join(os.path.dirname(__file__), '..')
d = json.load(open(os.path.join(ROOT, 'data/raw/alt-airport/osm-world.json')))
X0, X1, Z0, Z1 = -3700, -760, 1040, 2300  # aerodrome + landside
r2 = lambda p: [round(p[0], 2), round(p[1], 2)]
def inside(pts):
    xs = [p[0] for p in pts]; zs = [p[1] for p in pts]
    return max(xs) > X0 and min(xs) < X1 and max(zs) > Z0 and min(zs) < Z1
out = dict(src='OpenStreetMap contributors (ODbL), api.openstreetmap.org bbox -86.962,40.398,-86.912,40.424, fetched 2026-12-01',
           runways=[], taxiways=[], aprons=[], aerodrome=None, buildings=[], fences=[], parking=[], roads=[], holds=[], gates=[], rcag=None)
for w in d['ways']:
    t = w.get('tags', {}); p = w['pts']
    if not inside(p): continue
    a = t.get('aeroway'); pts = [r2(q) for q in p]
    rec = dict(id=int(w['id']), pts=pts)
    if a == 'runway': rec.update(ref=t.get('ref'), width=float(t.get('width', 30)), length=float(t.get('length', 0))); out['runways'].append(rec)
    elif a == 'taxiway': rec.update(ref=t.get('ref', '')); out['taxiways'].append(rec)
    elif a == 'apron': out['aprons'].append(rec)
    elif a == 'aerodrome': out['aerodrome'] = pts
    elif 'building' in t:
        if not (-1960 < pts[0][0] < -1150 and 1140 < pts[0][1] < 1500): continue
        rec.update(name=t.get('name', ''), kind=t.get('building'), levels=t.get('building:levels')); out['buildings'].append(rec)
    elif t.get('barrier') == 'fence': out['fences'].append(rec)
    elif t.get('amenity') == 'parking': rec.update(kind=t.get('parking', '')); out['parking'].append(rec)
    elif t.get('highway') in ('service', 'tertiary', 'residential', 'primary', 'unclassified', 'secondary'):
        rec.update(kind=t['highway'], name=t.get('name', ''), surface=t.get('surface', '')); out['roads'].append(rec)
for n in d['nodes']:
    t = n.get('tags', {}); p = n['p']
    if not (X0 < p[0] < X1 and Z0 < p[1] < Z1): continue
    if t.get('aeroway') == 'holding_position': out['holds'].append(r2(p))
    elif t.get('barrier') in ('gate', 'lift_gate'): out['gates'].append(r2(p))
    elif t.get('aeroway') == 'communication': out['rcag'] = r2(p)
# Runway design, fitted to the IGIO ortho (tools: centreline fit to the pavement mask, threshold bars from paint profiles).
# a/b: OSM threshold nodes (refit, <0.6 m); s is measured from a node into the runway (negative = beyond it).
# thr*: landing threshold, end*: pavement end (blast pad beyond the threshold on 10/28), paved: width incl. shoulders.
out['design'] = dict(rw=[
    dict(ref='10/28', ends=['10', '28'], a=[-3114.29, 1482.24], b=[-1146.44, 1798.58], w=45.72, paved=53.5, thrA=-4, thrB=-4, endA=-69, endB=-52, mat='asphalt', precision=True),
    dict(ref='05/23', ends=['5', '23'], a=[-2105.27, 2117.28], b=[-1143.25, 1292.61], w=30.48, paved=32.0, thrA=-10, thrB=92, endA=-11, endB=-9, mat='concrete', precision=False)],
    taxiW=15.24, laneW=10.7)
dst = os.path.join(ROOT, 'packages/saltline/src/campus/hotspots/data/airport.json')
json.dump(out, open(dst, 'w'), separators=(',', ':'))
print({k: len(v) if isinstance(v, list) else v for k, v in out.items() if k != 'src'}, os.path.getsize(dst))
