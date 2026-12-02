"""Fetch every OSM feature the alt world bake needs for the whole alt extent (detailed area + 1 km ring) in one
polite Overpass query, cached at data/raw/alt-world/osm-extent.json (ODbL, (c) OpenStreetMap contributors).

Extent (world metres, Bell Tower origin, x east, z south): detailed x -3350..800, z -1460..2450; ring +1000 m.
Run: python3 packages/map-tools/src/alt-fetch-osm.py [--force]
"""
import json, math, sys, time, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'data/raw/alt-world/osm-extent.json'
LAT0, LON0 = 40.42729, -86.91407
KX, KZ = 111320 * math.cos(math.radians(LAT0)), 110574
X0, X1, Z0, Z1 = -3350 - 1000, 800 + 1000, -1460 - 1000, 2450 + 1000
S, N = LAT0 - Z1 / KZ, LAT0 - Z0 / KZ
W, E = LON0 + X0 / KX, LON0 + X1 / KX
BB = f'{S:.5f},{W:.5f},{N:.5f},{E:.5f}'

Q = f"""[out:json][timeout:300][maxsize:1073741824][bbox:{BB}];
(
  way[highway];
  way[building]; relation[building];
  way["building:part"];
  way[landuse]; relation[landuse];
  way[leisure]; relation[leisure];
  way[natural]; relation[natural];
  way[amenity];
  way[aeroway]; node[aeroway];
  way[waterway]; relation[waterway];
  way[barrier];
  way[railway];
  way[man_made];
  way["area:highway"];
  way[golf];
  way[surface][!highway];
  node[highway];
  node[natural=tree];
  node[amenity];
  node[emergency];
  node[man_made];
  node[leisure];
  node[barrier];
  node[power];
  way[power];
);
out geom qt;
"""

if __name__ == '__main__':
    if OUT.exists() and '--force' not in sys.argv:
        print('cached', OUT, OUT.stat().st_size); sys.exit(0)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    print('bbox', BB)
    for url in ('https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'):
        try:
            req = urllib.request.Request(url, data=urllib.parse.urlencode({'data': Q}).encode(), headers={'User-Agent': 'FolkTown-map-bake/1.0 (game map research; contact via github rithvikpkx/FolkTown)', 'Accept': 'application/json'})
            t = time.time()
            raw = urllib.request.urlopen(req, timeout=600).read()
            d = json.loads(raw)
            OUT.write_bytes(raw)
            print('ok', url, len(raw), 'bytes', len(d['elements']), 'elements', round(time.time() - t), 's')
            break
        except Exception as e:
            print('fail', url, e)
            time.sleep(5)
