"""Alt world zone bake: the whole `high-fidelity-alternate` map -> data/zones/hifi-campus.json (replaces the old 1.8 x 1.3 km zone).

Extent (world metres, Bell Tower origin, geo.ts projection R = 6371008.8, x east, z south):
  bounds (playable, detailed)  x -3350..800,  z -1460..2450
  ring   (visual, low detail)  x -4350..1800, z -2460..3450
Sources: data/raw/alt-world/osm-extent.json (Overpass, alt-fetch-osm.py, ODbL), data/campus.json (OSM + LiDAR heightLidar),
packages/map-tools/data/footprint-fixes.json (layout audit corrections), data/pilot/roofs.json (pitched roofs), pilot ortho (roof colours).

Schema (superset of the old hifi-campus zone; old consumers keep working):
  colliders[]  {id, poly, baseY:0, topY, style, name?, code?, holes?, hip?, tags?, hsrc, tier, levels?}
               topY: LiDAR heightLidar > OSM height > building:levels*3.6 (+roof) > default by building type. For `hip`
               buildings topY is the eave (as before). hsrc: lidar|osm|levels|default. tier: medium|low.
  paths[]      {kind, hw, points, id?, name?, lanes?, width (m, curb to curb / tread width), oneway?, surface?, bridge?, layer?,
                tunnel?, junction?, service?, footway?, crossing?, turn?, maxspeed?, ref?, sidewalk?, lit?}
  areas[]      {kind, id, poly, holes?}  kinds: parking plaza road water pool grass park garden woods scrub meadow farmland
               golf_course golf_fairway golf_green golf_tee golf_rough bunker sand pitch track dirt cemetery residential
               commercial construction apron runway taxiway helipad
  aeroways[]   {kind: runway|taxiway|taxilane, width, points, ref?}
  waterways[]  {kind, width, points}
  rails[]      {kind, points}
  street[]     {k, x, z, dir?, ...}  furniture/traffic nodes
  fields[]     {id, sport, poly}
  props[]      trees {x, z, radius, baseY, topY, species?, genus?, leaf_type?}
Run: python3 packages/map-tools/src/alt-bake-zone.py
"""
import json, math, hashlib, sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
OSM = ROOT / 'data/raw/alt-world/osm-extent.json'
OUT = ROOT / 'data/zones/hifi-campus.json'
B = dict(minX=-3350, maxX=800, minZ=-1460, maxZ=2450)
RING = dict(minX=-4350, maxX=1800, minZ=-2460, maxZ=3450)
R_EARTH, RAD = 6371008.8, math.pi / 180

campus = json.load(open(ROOT / 'data/campus.json'))
LAT0, LON0 = campus['origin']['lat'], campus['origin']['lon']
KX, KZ = R_EARTH * RAD * math.cos(LAT0 * RAD), R_EARTH * RAD
r1 = lambda v: round(v, 1)
loc = lambda la, lo: [r1((lo - LON0) * KX), r1(-(la - LAT0) * KZ)]
h8 = lambda s, n: int(hashlib.md5(s.encode()).hexdigest()[:8], 16) % n


def inbox(x, z, b, m=0):
    return b['minX'] - m <= x <= b['maxX'] + m and b['minZ'] - m <= z <= b['maxZ'] + m


def bb(poly):
    xs, zs = [p[0] for p in poly], [p[1] for p in poly]
    return min(xs), min(zs), max(xs), max(zs)


def touches(poly, b, m=0):
    x0, z0, x1, z1 = bb(poly)
    return x1 >= b['minX'] - m and x0 <= b['maxX'] + m and z1 >= b['minZ'] - m and z0 <= b['maxZ'] + m


def area(p):
    return abs(sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p)))) / 2


def centroid(p):
    return sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p)


def num(v):
    try:
        return float(str(v).replace(',', '.').split(';')[0].split()[0].rstrip('m').replace("'", ''))
    except Exception:
        return None


def ring_of(geom):
    poly = [loc(g['lat'], g['lon']) for g in geom]
    if len(poly) > 1 and poly[0] == poly[-1]: poly.pop()
    return poly


def join_rings(segs):
    """join open member ways (lists of [x,z]) end to end into closed rings"""
    rest = [s[:] for s in segs if len(s) > 1]
    rings = []
    while rest:
        cur = rest.pop(0)
        guard = 0
        while cur[0] != cur[-1] and guard < 500:
            guard += 1
            for i, s in enumerate(rest):
                if s[0] == cur[-1]: cur += s[1:]; rest.pop(i); break
                if s[-1] == cur[-1]: cur += s[::-1][1:]; rest.pop(i); break
                if s[-1] == cur[0]: cur = s + cur[1:]; rest.pop(i); break
                if s[0] == cur[0]: cur = s[::-1] + cur[1:]; rest.pop(i); break
            else:
                break
        if cur[0] == cur[-1] and len(cur) > 3: rings.append(cur[:-1])
    return rings


def rel_polys(e):
    outer = [[loc(g['lat'], g['lon']) for g in m['geometry']] for m in e.get('members', []) if m.get('type') == 'way' and m.get('role') in ('outer', '') and m.get('geometry')]
    inner = [[loc(g['lat'], g['lon']) for g in m['geometry']] for m in e.get('members', []) if m.get('type') == 'way' and m.get('role') == 'inner' and m.get('geometry')]
    return join_rings(outer), join_rings(inner)


osm = json.load(open(OSM))['elements']
print('osm elements', len(osm))

# ---------------------------------------------------------------- buildings
roofs = {b['id']: b for b in json.load(open(ROOT / 'data/pilot/roofs.json'))['buildings']}
FX = json.load(open(ROOT / 'packages/map-tools/data/footprint-fixes.json'))
HALLS = {'way/75498146', 'way/117146492', 'way/158307860', 'way/117147171', 'way/117147168', 'relation/3759822'}
RED = ['#8a3a30', '#a8532f']
WALLS = [('brick', '#f3d2c4'), ('brick', '#e9c2b0'), ('brick', '#f7dccd'), ('concrete', '#d9d3c4'), ('concrete', '#c9c4b8')]
HOUSE_WALLS = [('siding', '#e8e4da'), ('siding', '#d8d2c2'), ('siding', '#c9cfd2'), ('siding', '#e2d6bc'), ('brick', '#b4735a'), ('siding', '#9aa6a8'), ('siding', '#f1eee6')]
TAGKEEP = ('building', 'building:levels', 'roof:shape', 'roof:levels', 'roof:colour', 'roof:material', 'building:colour', 'building:material', 'amenity', 'shop',
           'height', 'min_height', 'religion', 'building:min_level', 'roof:height', 'name', 'operator', 'aeroway', 'leisure', 'man_made')
DEFAULT_H = {'house': 7.5, 'detached': 7.5, 'semidetached_house': 7.5, 'residential': 8, 'apartments': 12, 'dormitory': 15, 'garage': 3, 'garages': 3,
             'shed': 2.6, 'carport': 3, 'roof': 4, 'hut': 3, 'cabin': 3.5, 'greenhouse': 4, 'barn': 8, 'farm_auxiliary': 6, 'storage_tank': 8,
             'commercial': 6, 'retail': 6, 'industrial': 8, 'warehouse': 8, 'hangar': 9, 'church': 12, 'school': 9, 'university': 14, 'college': 14,
             'office': 10, 'hospital': 14, 'public': 9, 'civic': 9, 'service': 4, 'transportation': 6, 'stadium': 25, 'grandstand': 10, 'parking': 10,
             'construction': 6, 'kiosk': 3, 'toilets': 3}
HOUSEY = {'house', 'detached', 'semidetached_house', 'garage', 'garages', 'shed', 'carport', 'hut', 'cabin', 'residential', 'terrace', 'bungalow'}


def osm_height(t, kind):
    for k in ('height', 'building:height'):
        if k in t and num(t[k]): return num(t[k]), 'osm'
    lv = num(t.get('building:levels'))
    if lv:
        rl = num(t.get('roof:levels')) or 0
        return lv * 3.6 + (rl * 2.5) + (0.8 if kind not in HOUSEY else 0), 'levels'
    return DEFAULT_H.get(kind, 6.5), 'default'


def tier_of(x, z):
    if not inbox(x, z, B): return 'low'
    if x > -100 and z < -650: return 'low'  # NE off-campus houses (north of Stadium Ave / east of Northwestern)
    return 'medium'


def compact_tags(t):
    return {k: t[k] for k in TAGKEEP if k in t}


cols, seen_ids = [], set()
cb = {b['id']: b for b in campus['buildings']}
osm_tags = {}
for e in osm:
    if e['type'] in ('way', 'relation') and 'building' in e.get('tags', {}):
        osm_tags['%s/%d' % (e['type'], e['id'])] = e['tags']

# 1) campus.json buildings (LiDAR heights, layout fixes, ortho roof colours)
for b in campus['buildings']:
    if b['id'] in FX['remove']: continue
    o = FX['poly'].get(b['id'], {}).get('poly') or b['outer']
    if len(o) < 3 or not touches(o, RING) or area(o) < 8: continue
    poly = [[r1(x), r1(z)] for x, z in o]
    if poly[0] == poly[-1]: poly.pop()
    t = osm_tags.get(b['id'], b.get('tags', {}))
    kind = t.get('building', 'yes')
    if b.get('heightLidar'): top, src = b['heightLidar'], 'lidar'
    else: top, src = osm_height(t, kind)
    if FX['height'].get(b['id'], {}).get('topY'): top, src = FX['height'][b['id']]['topY'], 'fix'
    top = round(max(top, 2.5), 1)
    mat, wall = WALLS[h8(b['id'], len(WALLS))]
    sty = {'wall': {'mat': mat, 'color': wall}}
    rf = roofs.get(b['id'])
    hip = None
    if b['id'] in HALLS or (rf and rf['roofType'].startswith('pitched') and rf['ridgeH'] > rf['eaveH'] + 1):
        rise = rf['ridgeH'] - rf['eaveH'] if rf and rf['ridgeH'] > rf['eaveH'] else top * 0.18
        top = round(rf['eaveH'] if rf else top - rise, 1)
        sty['wall'] = {'mat': 'brick', 'color': WALLS[0][1]}
        hip = {'rise': round(rise, 1), 'color': RED[h8(b['id'], 2)]}
    cx, cz = centroid(poly)
    d = {'id': b['id'], 'poly': poly, 'baseY': 0, 'topY': top, 'style': sty, 'hsrc': src, 'tier': tier_of(cx, cz)}
    if b.get('name'): d['name'] = b['name']
    if b['id'] in FX['rename']: d.update(FX['rename'][b['id']])
    if b['id'] in FX['holes']: d['holes'] = FX['holes'][b['id']]
    elif b.get('holes'): d['holes'] = [[[r1(x), r1(z)] for x, z in hh] for hh in b['holes'] if len(hh) > 2]
    if hip: d['hip'] = hip
    ct = compact_tags(t)
    if ct: d['tags'] = ct
    cols.append(d); seen_ids.add(b['id'])
for a in FX['add']:
    mat, wall = WALLS[h8(a['id'], len(WALLS))]
    d = {'id': a['id'], 'name': a['name'], 'code': a['code'], 'poly': a['poly'], 'baseY': 0, 'topY': a['topY'], 'style': {'wall': {'mat': mat, 'color': wall}}, 'hsrc': 'fix', 'tier': 'medium'}
    if a.get('holes'): d['holes'] = a['holes']
    cols.append(d); seen_ids.add(a['id'])

# 2) every other OSM building in the ring extent
n_osm = 0
for e in osm:
    t = e.get('tags', {})
    if 'building' not in t or e['type'] not in ('way', 'relation'): continue
    bid = '%s/%d' % (e['type'], e['id'])
    if bid in seen_ids or bid in FX['remove']: continue
    if e['type'] == 'way':
        if not e.get('geometry'): continue
        outers, inners = [ring_of(e['geometry'])], []
    else:
        outers, inners = rel_polys(e)
    for k, poly in enumerate(outers):
        if len(poly) < 3 or not touches(poly, RING) or area(poly) < 8: continue
        kind = t.get('building', 'yes')
        if kind in ('no', 'demolished', 'proposed', 'construction') and 'height' not in t: continue
        top, src = osm_height(t, kind)
        if k == 0 and FX['height'].get(bid, {}).get('topY'): top, src = FX['height'][bid]['topY'], 'fix'  # e.g. 3DEP LiDAR (tools/alt-world/bldg-lidar.py)
        cx, cz = centroid(poly)
        housey = kind in HOUSEY or (kind == 'yes' and area(poly) < 260 and not inbox(cx, cz, dict(minX=-1450, maxX=420, minZ=-900, maxZ=700)))
        mat, wall = (HOUSE_WALLS if housey else WALLS)[h8(bid, len(HOUSE_WALLS if housey else WALLS))]
        d = {'id': bid if k == 0 else '%s#%d' % (bid, k), 'poly': poly, 'baseY': 0, 'topY': round(max(top, 2.5), 1), 'style': {'wall': {'mat': mat, 'color': wall}},
             'hsrc': src, 'tier': tier_of(cx, cz)}
        if housey: d['house'] = True
        if t.get('name'): d['name'] = t['name']
        if inners: d['holes'] = [hh for hh in inners if len(hh) > 2]
        ct = compact_tags(t)
        if ct: d['tags'] = ct
        cols.append(d); n_osm += 1
print('buildings', len(cols), 'campus.json', len(seen_ids), 'osm-only', n_osm, Counter(c['hsrc'] for c in cols), Counter(c['tier'] for c in cols))

# ---------------------------------------------------------------- paths
ROADS = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'service', 'living_street', 'road',
         'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link'}
FOOT = {'footway', 'pedestrian', 'steps', 'corridor', 'platform'}
PATHY = {'path', 'track', 'bridleway'}
LANE_W = {'motorway': 3.65, 'trunk': 3.6, 'primary': 3.4, 'secondary': 3.3, 'tertiary': 3.2, 'unclassified': 3.0, 'residential': 3.0, 'living_street': 2.8, 'service': 2.8, 'road': 3.0}
DEF_LANES = {'motorway': 4, 'trunk': 4, 'primary': 4, 'secondary': 2, 'tertiary': 2, 'unclassified': 2, 'residential': 2, 'living_street': 2, 'service': 2, 'road': 2}
FOOT_W = {'footway': 2.0, 'pedestrian': 6.0, 'steps': 2.4, 'corridor': 2.0, 'platform': 3.0, 'cycleway': 2.6, 'path': 1.6, 'track': 3.0, 'bridleway': 2.0}


def road_width(hw, t):
    w = num(t.get('width')) or num(t.get('est_width'))
    if w and 2 < w < 40: return round(w, 1)
    base = hw.replace('_link', '')
    lanes = num(t.get('lanes'))
    if hw.endswith('_link'): lanes = lanes or (1 if t.get('oneway') in ('yes', '-1') else 2)
    if not lanes:
        if hw == 'service':
            sv = t.get('service')
            return {'driveway': 3.4, 'parking_aisle': 6.4, 'alley': 4.0, 'drive-through': 3.2, 'emergency_access': 4}.get(sv, 5.0)
        lanes = DEF_LANES.get(base, 2)
        if t.get('oneway') == 'yes' and base in ('residential', 'unclassified', 'tertiary', 'service'): lanes = 1
    lw = LANE_W.get(base, 3.2)
    w = lanes * lw
    if base in ('motorway', 'trunk'): w += 3.0 + 1.2  # outside + inside shoulders
    elif base in ('primary', 'secondary', 'tertiary') and lanes <= 2: w += 2.4  # parking / bike lane / shoulder
    elif base == 'residential': w += 2.6  # one parking lane in town
    if t.get('turn:lanes') and lanes < 3: w += 1.0
    return round(w, 1)


def clip(pts, b):
    out, cur = [], []
    for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
        dx, dz, t0, t1, ok = x1 - x0, z1 - z0, 0.0, 1.0, True
        for p, q in ((-dx, x0 - b['minX']), (dx, b['maxX'] - x0), (-dz, z0 - b['minZ']), (dz, b['maxZ'] - z0)):
            if p == 0:
                if q < 0: ok = False
            else:
                r = q / p
                if p < 0: t0 = max(t0, r)
                else: t1 = min(t1, r)
        if not ok or t0 > t1:
            if len(cur) > 1: out.append(cur)
            cur = []
            continue
        a, e = [r1(x0 + t0 * dx), r1(z0 + t0 * dz)], [r1(x0 + t1 * dx), r1(z0 + t1 * dz)]
        if not cur or t0 > 0:
            if len(cur) > 1: out.append(cur)
            cur = [a]
        cur.append(e)
        if t1 < 1: out.append(cur); cur = []
    if len(cur) > 1: out.append(cur)
    return out


paths, aeroways, waterways, rails = [], [], [], []
for e in osm:
    if e['type'] != 'way' or not e.get('geometry'): continue
    t = e['tags'] if 'tags' in e else {}
    pts = [loc(g['lat'], g['lon']) for g in e['geometry']]
    hw = t.get('highway')
    if hw and t.get('area') != 'yes' and hw not in ('proposed', 'construction', 'raceway', 'elevator', 'bus_stop', 'platform', 'services', 'rest_area'):
        if hw in ROADS: kind, w = 'road', road_width(hw, t)
        elif hw == 'cycleway': kind, w = 'cycleway', num(t.get('width')) or FOOT_W['cycleway']
        elif hw in FOOT: kind, w = 'footway', num(t.get('width')) or (1.6 if t.get('footway') == 'sidewalk' else FOOT_W.get(hw, 2.0))
        elif hw in PATHY: kind, w = 'path', num(t.get('width')) or FOOT_W.get(hw, 1.6)
        else: continue
        if w and w > 30: w = 30
        for seg in clip(pts, RING):
            d = {'kind': kind, 'hw': hw, 'points': seg, 'id': e['id'], 'width': round(w, 1)}
            for k, kk in (('name', 'name'), ('lanes', 'lanes'), ('oneway', 'oneway'), ('surface', 'surface'), ('bridge', 'bridge'), ('layer', 'layer'), ('tunnel', 'tunnel'),
                          ('junction', 'junction'), ('service', 'service'), ('footway', 'footway'), ('crossing', 'crossing'), ('turn:lanes', 'turn'), ('maxspeed', 'maxspeed'),
                          ('ref', 'ref'), ('lit', 'lit'), ('crossing:markings', 'markings'), ('sidewalk', 'sidewalk'), ('cycleway', 'cycle'), ('lanes:forward', 'lanesF'), ('lanes:backward', 'lanesB'),
                          ('covered', 'covered'), ('incline', 'incline'), ('expressway', 'expressway')):
                if k in t: d[kk] = t[k]
            if 'sidewalk:both' in t and 'sidewalk' not in d: d['sidewalk'] = 'both' if t['sidewalk:both'] != 'no' else 'no'
            elif 'sidewalk' not in d and ('sidewalk:left' in t or 'sidewalk:right' in t):
                l, r = t.get('sidewalk:left') not in (None, 'no', 'separate'), t.get('sidewalk:right') not in (None, 'no', 'separate')
                sep = 'separate' in (t.get('sidewalk:left'), t.get('sidewalk:right'))
                d['sidewalk'] = 'separate' if sep and not (l or r) else ('both' if l and r else 'left' if l else 'right' if r else 'no')
            paths.append(d)
    aw = t.get('aeroway')
    if aw in ('runway', 'taxiway', 'taxilane') and pts[0] != pts[-1]:
        w = num(t.get('width')) or {'runway': 30, 'taxiway': 15, 'taxilane': 10}[aw]
        for seg in clip(pts, RING): aeroways.append({'kind': aw, 'width': w, 'points': seg, **({'ref': t['ref']} if 'ref' in t else {})})
    ww = t.get('waterway')
    if ww in ('river', 'stream', 'canal', 'ditch', 'drain'):
        w = num(t.get('width')) or {'river': 60, 'canal': 8, 'stream': 3, 'ditch': 1.5, 'drain': 1.5}[ww]
        for seg in clip(pts, RING): waterways.append({'kind': ww, 'width': w, 'points': seg, **({'name': t['name']} if 'name' in t else {})})
    rw = t.get('railway')
    if rw in ('rail', 'abandoned', 'disused', 'siding') and t.get('service') != 'yard' or rw == 'rail':
        for seg in clip(pts, RING): rails.append({'kind': rw, 'points': seg, **({'bridge': t['bridge']} if 'bridge' in t else {})})
print('paths', len(paths), Counter(p['kind'] for p in paths), 'aeroways', len(aeroways), 'waterways', len(waterways), 'rails', len(rails))

# ---------------------------------------------------------------- areas


def area_kind(t):
    if t.get('amenity') == 'parking': return None if t.get('parking') in ('multi-storey', 'underground', 'rooftop') else 'parking'
    if t.get('amenity') == 'bicycle_parking': return 'plaza'
    if t.get('highway') in ('pedestrian', 'footway') and t.get('area') == 'yes': return 'plaza'
    if t.get('place') == 'square' or t.get('area:highway') in ('footway', 'pedestrian', 'cycleway', 'path'): return 'plaza'
    if t.get('area:highway'): return 'road'
    if t.get('highway') in ('service', 'residential', 'unclassified', 'turning_circle') and t.get('area') == 'yes': return 'road'
    if t.get('amenity') in ('fuel', 'loading_dock'): return 'parking'
    a = t.get('aeroway')
    if a in ('apron', 'runway', 'taxiway', 'helipad', 'taxilane'): return 'apron' if a == 'taxilane' else a
    g = t.get('golf')
    if g in ('fairway', 'green', 'tee', 'rough', 'bunker', 'driving_range'): return {'bunker': 'bunker', 'driving_range': 'golf_rough'}.get(g, 'golf_' + g)
    if g == 'water_hazard' or g == 'lateral_water_hazard': return 'water'
    if t.get('natural') == 'water' or t.get('waterway') == 'riverbank' or t.get('landuse') in ('reservoir', 'basin') or t.get('water'): return 'water'
    if t.get('leisure') == 'swimming_pool': return 'pool'
    if t.get('leisure') == 'pitch': return 'pitch'
    if t.get('leisure') == 'track': return 'track'
    if t.get('leisure') == 'golf_course': return 'golf_course'
    if t.get('leisure') in ('park', 'recreation_ground', 'dog_park', 'common'): return 'park'
    if t.get('leisure') == 'garden': return 'garden'
    if t.get('leisure') in ('playground', 'outdoor_seating', 'fitness_station'): return 'plaza' if t.get('leisure') == 'outdoor_seating' else 'dirt' if t.get('leisure') == 'playground' else None
    n, l = t.get('natural'), t.get('landuse')
    if n == 'wood' or l == 'forest': return 'woods'
    if n in ('scrub', 'heath') : return 'scrub'
    if n in ('sand', 'beach'): return 'sand'
    if n == 'grassland' or l in ('meadow', 'greenfield'): return 'meadow'
    if n in ('bare_rock', 'scree', 'mud'): return 'dirt'
    if l in ('grass', 'village_green', 'recreation_ground', 'flowerbed'): return 'grass'
    if l in ('farmland', 'farmyard', 'allotments', 'orchard', 'plant_nursery'): return 'farmland'
    if l in ('brownfield', 'construction', 'landfill', 'quarry'): return 'construction'
    if l == 'cemetery' or t.get('amenity') == 'grave_yard': return 'cemetery'
    if l == 'residential': return 'residential'
    if l in ('commercial', 'retail', 'industrial', 'railway', 'institutional', 'education', 'religious'): return 'commercial'
    if t.get('amenity') in ('school', 'university', 'college'): return None
    return None


areas, fields = [], []
for e in osm:
    t = e.get('tags', {})
    if e['type'] not in ('way', 'relation') or 'building' in t: continue
    kind = area_kind(t)
    if not kind: continue
    if e['type'] == 'way':
        if not e.get('geometry'): continue
        g = e['geometry']
        if (g[0]['lat'], g[0]['lon']) != (g[-1]['lat'], g[-1]['lon']) : continue  # open way: not an area
        outers, inners = [ring_of(g)], []
    else:
        outers, inners = rel_polys(e)
    for k, poly in enumerate(outers):
        if len(poly) < 3 or not touches(poly, RING, 20): continue
        hs = [hh for hh in inners if len(hh) > 2 and touches(hh, dict(minX=bb(poly)[0], minZ=bb(poly)[1], maxX=bb(poly)[2], maxZ=bb(poly)[3]))]
        x0, z0, x1, z1 = bb(poly)
        pieces = [(poly, hs)]
        if x0 < RING['minX'] - 20 or z0 < RING['minZ'] - 20 or x1 > RING['maxX'] + 20 or z1 > RING['maxZ'] + 20:
            # huge relations (the Wabash River runs 30 km): clip to the ring so consumers get bounded, valid polygons
            from shapely.geometry import Polygon, box
            from shapely.validation import make_valid
            g = make_valid(Polygon(poly, hs)).intersection(box(RING['minX'] - 20, RING['minZ'] - 20, RING['maxX'] + 20, RING['maxZ'] + 20))
            geoms = [q for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon' and q.area > 8]
            pieces = [([[round(x, 1), round(z, 1)] for x, z in list(q.exterior.coords)[:-1]], [[[round(x, 1), round(z, 1)] for x, z in list(r.coords)[:-1]] for r in q.interiors]) for q in geoms]
        for m, (pp, hh) in enumerate(pieces):
            d = {'kind': kind, 'id': '%s/%d%s%s' % (e['type'], e['id'], '' if k == 0 else '#%d' % k, '' if m == 0 else '.%d' % m), 'poly': pp}
            if hh: d['holes'] = hh
            if t.get('surface'): d['surface'] = t['surface']
            if t.get('name'): d['name'] = t['name']
            areas.append(d)
            if kind == 'pitch': fields.append({'id': d['id'], 'sport': t.get('sport', ''), 'poly': pp, **({'surface': t['surface']} if 'surface' in t else {})})
# big areas first so small ones paint over them
areas.sort(key=lambda a: -area(a['poly']))
print('areas', len(areas), Counter(a['kind'] for a in areas))

# ---------------------------------------------------------------- street nodes + trees
street, seen, trees = [], set(), []
for e in osm:
    if e['type'] != 'node': continue
    t = e.get('tags', {})
    x, z = loc(e['lat'], e['lon'])
    if not inbox(x, z, RING): continue
    if t.get('natural') == 'tree':
        d = {'x': x, 'z': z, 'radius': 0.35, 'baseY': 0, 'topY': round(min(30, num(t.get('height')) or 6), 1)}
        for k in ('species', 'genus', 'leaf_type', 'leaf_cycle', 'taxon'):
            if k in t: d[k.replace('leaf_', 'leaf_')] = t[k]
        trees.append(d); continue
    a, hw, em, br = t.get('amenity'), t.get('highway'), t.get('emergency'), t.get('barrier')
    k = {'bench': 'bench', 'waste_basket': 'bin', 'recycling': 'bin', 'bicycle_parking': 'bikes', 'drinking_water': 'fountain', 'post_box': 'postbox',
         'vending_machine': 'vending', 'emergency_phone': 'phone', 'shelter': 'shelter', 'parking_entrance': None, 'bicycle_rental': 'bikes', 'atm': None}.get(a) \
        or {'street_lamp': 'lamp', 'bus_stop': 'busstop', 'traffic_signals': 'signal', 'crossing': 'crossing', 'stop': 'stop', 'give_way': 'yield',
            'turning_circle': 'turning', 'mini_roundabout': 'roundabout', 'speed_camera': None}.get(hw) \
        or {'fire_hydrant': 'hydrant', 'phone': 'phone'}.get(em) \
        or {'bollard': 'bollard', 'gate': 'gate', 'lift_gate': 'liftgate', 'block': 'bollard'}.get(br) \
        or ('flagpole' if t.get('man_made') == 'flagpole' else None) or ('picnic' if t.get('leisure') == 'picnic_table' else None) \
        or ('manhole' if t.get('man_made') == 'manhole' else None) or ('pole' if t.get('power') in ('pole',) else None) \
        or ('windsock' if t.get('aeroway') == 'windsock' else None)
    if not k or (k, x, z) in seen: continue
    seen.add((k, x, z))
    d = {'k': k, 'x': x, 'z': z}
    if t.get('direction', '').lstrip('-').replace('.', '').isdigit(): d['dir'] = float(t['direction'])
    elif t.get('direction') in ('forward', 'backward'): d['dir'] = t['direction']
    if k == 'crossing':
        for kk in ('crossing', 'crossing:markings', 'crossing_ref'):
            if kk in t: d[kk.replace('crossing:', '')] = t[kk]
    if k == 'busstop':
        if t.get('shelter') == 'yes': d['shelter'] = 1
        if t.get('name'): d['name'] = t['name']
    if k == 'stop' and t.get('stop') == 'all': d['all'] = 1
    if k == 'lamp' and t.get('lamp_mount'): d['mount'] = t['lamp_mount']
    street.append(d)
print('street', len(street), Counter(s['k'] for s in street), 'trees', len(trees))

zone = {
    'name': 'Purdue (alt high-fidelity map, extended)',
    'bounds': B, 'ring': RING,
    'ground': {'x0': B['minX'], 'z0': B['minZ'], 'cell': 715, 'cols': 2, 'rows': 2, 'heights': [0, 0, 0, 0]},
    'colliders': cols, 'props': trees, 'paths': paths, 'spawns': [{'x': 8, 'z': 0, 'yaw': -math.pi / 2, 'team': 0}],
    'nav': {'nodes': [], 'edges': []},
    'landmarks': {'bellTower': {'x': 0, 'z': 0, 'id': 'way/301837711'}, 'fountain': {'x': 23.73, 'z': -151.06}, 'walc': {'id': 'way/508846031', 'x': 70.08, 'z': -2.21}},
    'areas': areas, 'street': street, 'fields': fields, 'aeroways': aeroways, 'waterways': waterways, 'rails': rails,
    'source': 'OpenStreetMap contributors (ODbL) via Overpass 2026-12-01; LiDAR heights data/campus.json; alt-bake-zone.py',
}
OUT.write_text(json.dumps(zone, separators=(',', ':')))
print(OUT, OUT.stat().st_size, 'bytes')
