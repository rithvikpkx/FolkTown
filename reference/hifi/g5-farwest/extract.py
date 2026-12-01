import json, math
R = '/Users/rithvikpraveenkumar/.gemini/antigravity/worktrees/9e1b1782-afb1-490b-bdf3-f08c47cf8cc0/subagent-G5-Far-west-Buildings-Modeller-self-2527769e/'
LAT0, LON0 = 40.42728706, -86.91406754
def loc(lat, lon): return ((lon - LON0) * 84740.07, -(lat - LAT0) * 110574)
d = json.load(open(R + 'data/campus.json'))
g = json.load(open(R + 'data/raw/purdue-historic-buildings.geojson'))
B = {b['id']: b for b in d['buildings']}
G = {}
for f in g['features']:
    geo = f['geometry']
    if not geo: continue
    cs = geo['coordinates'][0] if geo['type'] == 'Polygon' else geo['coordinates'][0][0]
    G[f['properties']['OBJECTID']] = [loc(la, lo) for lo, la in cs]
r1 = lambda pts: [[round(x, 2), round(z, 2)] for x, z in pts]
def ring(pts):
    pts = list(pts)
    if pts[0] == pts[-1]: pts = pts[:-1]
    return r1(pts)
def area(r): return sum(r[i][0] * r[(i + 1) % len(r)][1] - r[(i + 1) % len(r)][0] * r[i][1] for i in range(len(r))) / 2

SPEC = {
    'krach': dict(osm=['way/327303064'], gis=[321], c=(-617, -34), R=150),
    'tss': dict(osm=['way/327303065'], gis=[320], c=(-524, -52), R=150),
    'cordova': dict(osm=['way/128488703', 'way/128488697', 'way/936947563'], gis=[315, 222], c=(-712, -131), R=190),
    'windsor': dict(osm=['way/128488698', 'way/128488695', 'way/936763597'], gis=[22, 23, 24, 25, 651, 228, 229], c=(-581, 100), R=180),
    'wiley': dict(osm=['way/184280688'], gis=[290, 282], c=(-570, -200), R=170),
}
for hid, s in SPEC.items():
    cx, cz = s['c']; Rr = s['R']
    near = lambda pts: any(math.hypot(x - cx, z - cz) < Rr for x, z in pts)
    out = {'osm': {}, 'gis': {}}
    for i in s['osm']:
        b = B[i]; rr = ring(b['outer'])
        out['osm'][i] = {'name': b.get('name'), 'h': b.get('heightLidar'), 'ring': rr, 'area': round(abs(area(rr)))}
    for i in s['gis']:
        rr = ring(G[i]); out['gis'][str(i)] = {'ring': rr, 'area': round(abs(area(rr)))}
    out['paths'] = [{'id': p['id'], 'kind': p['kind'], 'hw': p['tags'].get('highway'), 'name': p.get('name'), 'points': r1(p['points'])} for p in d['paths'] if near(p['points'])]
    out['trees'] = [[round(t['x'], 1), round(t['z'], 1)] for t in d['trees'] if math.hypot(t['x'] - cx, t['z'] - cz) < Rr]
    out['grass'] = [r1(gr['outer']) for gr in d['grass'] if near(gr['outer'])]
    json.dump(out, open(R + f'packages/saltline/src/campus/hotspots/data/{hid}.json', 'w'), separators=(',', ':'))
    print(hid, {k: v['area'] for k, v in out['osm'].items()}, {k: v['area'] for k, v in out['gis'].items()}, len(out['paths']), len(out['trees']), len(out['grass']))
