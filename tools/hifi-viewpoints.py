"""Generate packages/saltline/src/campus/hifi/viewpoints.json: one fast-travel viewpoint per expected hotspot id.

For each id (centre from docs/hifi-map.md with the HANDOFF corrections) it searches 32 directions x a few distances
(buildings ~40-70 m, props ~10-22 m) for an eye-level spot on walkable ground in data/zones/hifi-campus.json:
  - >= 3 m from every building footprint, inside the bounds, not in water;
  - clear line of sight to the centre (only the target's own footprints, i.e. those containing or within 12 m of
    the centre, may be crossed by the last stretch);
  - bonus for standing on a footway/plaza, for distance close to the preferred one.
The result is {id: {label, c:[x,z], x, z, yaw, d}} with yaw in the game's convention (forward = (-sin yaw, 0, -cos yaw)).
Entries with "fixed" in the table below are kept as given. The runtime (hifi/viewpoints.js) re-checks them against the
loaded hotspot solids and nav grid, so this only needs to be sensible; refine by hand after merges.
Run: python3 tools/hifi-viewpoints.py
"""
import json, math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
zone = json.load(open(ROOT / 'data/zones/hifi-campus.json'))
B = zone['bounds']

# id: (label, centre, kind[, fixed (x, z)])   kind: b building, p prop/small, a area (park/plaza: stand inside)
T = {
    'belltower': ('Bell Tower', (0, 1), 'b'),
    'walc': ('WALC', (70, -2), 'b'),
    'engineering-fountain': ('Engineering Fountain', (24, -151), 'p2'),
    'memorial-mall': ('Memorial Mall', (-22, 250), 'a', (-20, 172)),
    'union': ('Purdue Memorial Union', (243, 268), 'b'),
    'stewart': ('Stewart Center', (117, 245), 'b'),
    'hicks': ('Hicks Undergraduate Library', (119, 307), 'b'),
    'loeb-fountain': ('Loeb Fountain (Founders Park)', (-150.3, 252.7), 'p2'),
    'math': ('Mathematical Sciences', (-146, 119), 'b'),
    'cl50': ('CL50 (Class of 1950)', (-87, 103), 'b'),
    'recitation': ('Recitation (Schleman Hall)', (-97, 165), 'b'),
    'lawson': ('Lawson Computer Science', (-243, -41), 'b'),
    'armory': ('Armory', (-177, -80), 'b'),
    'honors': ('Honors College and Residences', (-465, 110), 'a'),
    'hagle': ('Hagle Hall', (-411, 19), 'b'),
    'bechtel': ('Bechtel Innovation Design Center', (-404, -23), 'b'),
    'bcc': ('Black Cultural Center', (-459, -25), 'b'),
    'krach': ('Krach Leadership Center', (-617, -34), 'b'),
    'windsor': ('Windsor Halls', (-581, 74), 'b'),
    'wiley': ('Wiley Hall', (-579, -138), 'b'),
    'tss': ('Third Street Suites (Winifred Parker Hall)', (-524, -52), 'b'),
    'cordova': ('Cordova Recreational Sports Center', (-712, -131), 'b'),
    'cary-quad': ('Cary Quadrangle', (-330, -570), 'b'),
    'mackey': ('Mackey Arena', (-174, -671), 'b'),
    'stadium-mall': ('Stadium Mall', (-125, -334), 'a'),
    'slayter': ('Slayter Center', (-718, -507), 'p2'),
    'third-west': ('3rd and West', (-1322, 47), 'b'),
    'props-drum': ("World's Largest Drum", (-402, 5), 'p'),
    'props-diversity-tree': ('Diversity tree', (-59.8, 104.2), 'p'),
    'props-statue': ('The Boilermaker statue', (-257, -818), 'p', (-257, -838)),  # from the north, so campus is behind it
    'props-police': ('Purdue police car', (-71.8, 255), 'p'),
    'props-citybus': ('CityBus (Beering stop)', (-217.85, 179.05), 'p'),
    'elliott': ('Elliott Hall of Music', (-78, -64), 'b'),
}
DIST = {'b': (55, [45, 55, 65, 40, 72, 35, 85]), 'p': (14, [12, 15, 18, 10, 22, 26]), 'p2': (30, [26, 32, 38, 22, 45]), 'a': (45, [35, 45, 55, 25, 65])}


def inpoly(x, z, p):
    c = False
    j = len(p) - 1
    for i in range(len(p)):
        if (p[i][1] > z) != (p[j][1] > z) and x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]: c = not c
        j = i
    return c


def dseg(x, z, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]
    t = max(0, min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz or 1)))
    return math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)


def dpoly(x, z, p):
    return min(dseg(x, z, p[i - 1], p[i]) for i in range(len(p)))


def segx(a, b, c, d):
    def o(p, q, r): return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
    return (o(a, b, c) > 0) != (o(a, b, d) > 0) and (o(c, d, a) > 0) != (o(c, d, b) > 0)


cols = [(c['poly'], (min(p[0] for p in c['poly']), min(p[1] for p in c['poly']), max(p[0] for p in c['poly']), max(p[1] for p in c['poly']))) for c in zone['colliders']]
water = [a['poly'] for a in zone.get('areas', []) if a['kind'] == 'water']
plazas = [a['poly'] for a in zone.get('areas', []) if a['kind'] == 'plaza']
walks = [p['points'] for p in zone['paths'] if p['hw'] in ('footway', 'pedestrian', 'path', 'cycleway')]
roads = [p['points'] for p in zone['paths'] if p['hw'] not in ('footway', 'pedestrian', 'path', 'cycleway')]


def near(bb, x, z, m):
    return bb[0] - m <= x <= bb[2] + m and bb[1] - m <= z <= bb[3] + m


def free(x, z):
    if not (B['minX'] + 5 < x < B['maxX'] - 5 and B['minZ'] + 5 < z < B['maxZ'] - 5): return False
    for p, bb in cols:
        if near(bb, x, z, 3) and (inpoly(x, z, p) or dpoly(x, z, p) < 3): return False
    return not any(inpoly(x, z, w) for w in water)


def los(x, z, cx, cz, own):
    for p, bb in cols:
        if id(p) in own: continue
        if max(x, cx) < bb[0] or min(x, cx) > bb[2] or max(z, cz) < bb[1] or min(z, cz) > bb[3]: continue
        for i in range(len(p)):
            if segx((x, z), (cx, cz), p[i - 1], p[i]): return False
    return True


def pathd(x, z, lines):
    m = 1e9
    for pts in lines:
        for i in range(len(pts) - 1):
            a, b = pts[i], pts[i + 1]
            if abs(a[0] - x) > 60 and abs(b[0] - x) > 60: continue
            m = min(m, dseg(x, z, a, b))
    return m


out = {}
for k, row in T.items():
    label, (cx, cz), kind = row[:3]
    own = {id(p) for p, bb in cols if near(bb, cx, cz, 12) and (inpoly(cx, cz, p) or dpoly(cx, cz, p) < 12)}
    if len(row) > 3:
        x, z = row[3]
        best = (0, x, z, math.hypot(cx - x, cz - z))
    else:
        pref, ds = DIST[kind]
        best = None
        for d in ds:
            for i in range(32):
                a = i / 32 * 2 * math.pi
                x, z = cx + math.cos(a) * d, cz + math.sin(a) * d
                if not free(x, z) or not los(x, z, cx, cz, own): continue
                pw, pr = pathd(x, z, walks), pathd(x, z, roads)
                s = -abs(d - pref) * 0.6 + (8 if pw < 2.5 else 4 if pw < 6 else 0) + (6 if any(inpoly(x, z, p) for p in plazas) else 0) - (10 if pr < 4 else 0)
                s += 2 * math.sin(a)  # slight preference for standing south of it (z is south)
                if best is None or s > best[0]: best = (s, x, z, d)
            if best and best[0] > 4: break
        if best is None:
            print('NO VIEWPOINT for', k); best = (0, cx + 30, cz + 30, 42)
    _, x, z, d = best
    yaw = math.atan2(-(cx - x), -(cz - z))
    out[k] = {'label': label, 'c': [cx, cz], 'x': round(x, 1), 'z': round(z, 1), 'yaw': round(yaw, 3), 'd': round(d)}
    print(f'{k:22s} centre ({cx},{cz}) -> ({x:.1f},{z:.1f}) d={d:.0f} yaw={yaw:.2f}')

dst = ROOT / 'packages/saltline/src/campus/hifi/viewpoints.json'
dst.write_text(json.dumps(out, indent=1) + '\n')
print(dst, len(out), 'viewpoints')
