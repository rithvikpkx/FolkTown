#!/usr/bin/env python3
"""Query the cached OSM extract (data/raw/alt-fields-corec/osm-north.json) in FolkTown world coords.

Projection (geo.ts): x = (lon + 86.91406754) * 84666.5 ; z = -(lat - 40.42728706) * 111195.1

Usage:
  python3 reference/alt/tools/osm_xz.py near X Z R          # list tagged elements whose centre is within R m
  python3 reference/alt/tools/osm_xz.py get way/123 [...]    # print tags + polygon [[x,z],...] (rounded 0.1 m)
  python3 reference/alt/tools/osm_xz.py grep TEXT            # search tag values
"""
import json, sys, os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
SRC = os.path.join(ROOT, 'data/raw/alt-fields-corec/osm-north.json')
LAT0, LON0 = 40.42728706, -86.91406754


def xz(lat, lon):
    return ((lon - LON0) * 84666.5, -(lat - LAT0) * 111195.1)


def load():
    return json.load(open(SRC))['elements']


def geom(e):
    if e.get('geometry'):
        return [[xz(p['lat'], p['lon']) for p in e['geometry']]]
    if e.get('members'):
        return [[xz(p['lat'], p['lon']) for p in m['geometry']] for m in e['members'] if m.get('geometry')]
    if 'lat' in e:
        return [[xz(e['lat'], e['lon'])]]
    return []


def centre(rings):
    pts = [p for r in rings for p in r]
    if not pts:
        return None
    return (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))


def bbox(rings):
    pts = [p for r in rings for p in r]
    return (max(p[0] for p in pts) - min(p[0] for p in pts), max(p[1] for p in pts) - min(p[1] for p in pts))


def main():
    cmd = sys.argv[1]
    els = load()
    if cmd == 'near':
        X, Z, R = map(float, sys.argv[2:5])
        for e in els:
            t = e.get('tags')
            if not t:
                continue
            g = geom(e)
            c = centre(g)
            if not c or (c[0] - X) ** 2 + (c[1] - Z) ** 2 > R * R:
                continue
            w, h = bbox(g)
            keep = {k: v for k, v in t.items() if not k.startswith(('tiger', 'addr', 'source', 'wiki'))}
            print(f"{e['type']}/{e['id']} c=({c[0]:.0f},{c[1]:.0f}) {w:.0f}x{h:.0f} {keep}")
    elif cmd == 'get':
        want = set(sys.argv[2:])
        for e in els:
            if f"{e['type']}/{e['id']}" in want:
                print(f"{e['type']}/{e['id']}", json.dumps(e.get('tags', {})))
                for r in geom(e):
                    print(json.dumps([[round(a, 1), round(b, 1)] for a, b in r]))
    elif cmd == 'grep':
        s = sys.argv[2].lower()
        for e in els:
            t = e.get('tags', {})
            if any(s in str(v).lower() for v in t.values()):
                g = geom(e)
                c = centre(g)
                if c:
                    w, h = bbox(g)
                    print(f"{e['type']}/{e['id']} c=({c[0]:.0f},{c[1]:.0f}) {w:.0f}x{h:.0f} {t}")


if __name__ == '__main__':
    main()
