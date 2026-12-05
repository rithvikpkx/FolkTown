#!/usr/bin/env python3
"""alt/dorms-north: hardscape cells around the cover-kit buildings of a module (downtown State Street, the west-bank riverfront).

Paves from the curb to the building face and across the lots behind, so the village reads as hardscape rather than lawn.
Output: packages/saltline/src/campus/hotspots/data/alt-dorms-north-pave.json, { moduleId: { r: [[x0, z0, x1, z1, m]], lamps, trees } }
where m is 0 = concrete (sidewalk band, building aprons) and 1 = asphalt (lots, alleys).

Rules (per cell of CELL m):
  - the cell's nearest cover building (over every dorms-north cover module) must belong to this module, and be closer than
    that building's paveD (RET / MID specs: the whole block; HOUSE specs: 0, so house lawns stay);
  - keep off every road carriageway (OSM width / 2 + CURB from the centreline), so the roads module still draws the streets;
  - skip cells inside any collider footprint (hidden anyway);
  - concrete within SIDE m of a road edge or APRON m of a building face; asphalt elsewhere.
Lamps every LAMP m and street trees every TREE m along the primary / residential road edges inside the paving, because the
roads module drops its own furniture inside a module's clear polygons.

usage: python3 tools/alt-dorms-north-pave.py   (reads data/zones/hifi-campus.json and the module's spec table below)
"""
import json, math, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HS = os.path.join(ROOT, 'packages/saltline/src/campus/hotspots')
CELL, CURB, SIDE, APRON, LAMP, TREE = 1.5, 0.35, 3.6, 3.0, 26.0, 13.0

# module -> { way id: paveD }. Ids not listed in any module but in the cover data still compete for "nearest building".
MODULES = {
    'dn-cover-downtown': {
        **{w: 40 for w in ['116427224', '116427226', '116427249', '71497514', '116427239', '302408404', '860916350', '955677965',
                           '116427236', '301838021', 'dn/muinzer']},
        **{w: 0 for w in ['301838016', '71497505', '71497489', '955889856', '955889857', '764679346', '860910546']},
    },
    # west-bank riverfront: parking lots and aprons around the shopping centre, hotels and the River Rd sheds; the skating
    # lodge sits in the park (0)
    'dn-cover-riverfront': {
        'relation/13928949#1': 30, 'relation/13928949': 12, '283273587': 15, '555857540': 22, '283273616': 15, '283273618': 18,
        '283273619': 16, '283273600': 22, '230052559': 18, '547374963': 0,
    },
}

# per-module options. svc: service drives are part of the lot (no concrete side strips, and the lot asphalt runs right under
# the drive: roads.js lifts its surface 0.06 m with a polygon offset, the drape sits at 0.03, so the drive draws on top with
# no grass seam along its stair-stepped cell edge); apron: concrete apron width at building faces
OPTS = {'dn-cover-riverfront': {'svc': True, 'apron': 2.0}}

Z = json.load(open(os.path.join(ROOT, 'data/zones/hifi-campus.json')))
COVER = json.load(open(os.path.join(HS, 'data/alt-dorms-north-cover.json')))
# buildings OSM lacks (same rings as the module specs): the Muinzer Building, 300 W State St (dn-cover-downtown MUINZER_RING)
COVER['dn/muinzer'] = {'p': [[484.8, 314], [502.5, 314], [502.5, 352.5], [501.2, 355.8], [498.5, 358.3], [495, 359.2], [484.8, 359.2]], 't': 15.3}
LAND = json.load(open(os.path.join(ROOT, 'packages/saltline/public/campus/ctx/land.json')))


def seg_dist(px, pz, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]
    L = dx * dx + dz * dz
    t = 0 if L == 0 else max(0, min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / L))
    return math.hypot(a[0] + dx * t - px, a[1] + dz * t - pz)


def in_poly(x, z, p):
    c = False
    for i in range(len(p)):
        a, b = p[i], p[i - 1]
        if (a[1] > z) != (b[1] > z) and x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]:
            c = not c
    return c


def poly_dist(x, z, p):
    if in_poly(x, z, p):
        return 0.0
    return min(seg_dist(x, z, p[i - 1], p[i]) for i in range(len(p)))


def bbox(p):
    xs, zs = [q[0] for q in p], [q[1] for q in p]
    return min(xs), min(zs), max(xs), max(zs)


out = {}
for mod, table in MODULES.items():
    mine = {(w if '/' in w else 'way/' + w): d for w, d in table.items()}
    opt = OPTS.get(mod, {})
    apron = opt.get('apron', APRON)
    bb = [1e9, 1e9, -1e9, -1e9]
    for w, d in mine.items():
        b = bbox(COVER[w]['p'])
        bb = [min(bb[0], b[0] - d), min(bb[1], b[1] - d), max(bb[2], b[2] + d), max(bb[3], b[3] + d)]
    near = lambda p: any(bb[0] - 30 <= x <= bb[2] + 30 and bb[1] - 30 <= z <= bb[3] + 30 for x, z in p)
    roads = []
    for p in Z['paths']:
        if p['kind'] != 'road' or not near(p['points']):
            continue
        w = p.get('width') or (5.0 if p.get('hw') == 'service' else 8.6)
        pts = p['points']
        for i in range(len(pts) - 1):
            roads.append((pts[i], pts[i + 1], w / 2, p.get('hw')))
    cols = [c['poly'] if isinstance(c['poly'], list) else json.loads(c['poly']) for c in Z['colliders']]
    cols = [c for c in cols if near(c)]
    others = [(k, v['p']) for k, v in COVER.items() if near(v['p'])]
    nx, nz = int((bb[2] - bb[0]) / CELL) + 1, int((bb[3] - bb[1]) / CELL) + 1
    grid = [[-1] * nx for _ in range(nz)]
    for j in range(nz):
        z = bb[1] + (j + 0.5) * CELL
        for i in range(nx):
            x = bb[0] + (i + 0.5) * CELL
            best, bd = None, 1e9
            for k, p in others:
                d = poly_dist(x, z, p)
                if d < bd:
                    best, bd = k, d
            if best not in mine or bd > mine[best] or bd == 0:
                continue
            if opt.get('svc'):
                re_ = min((seg_dist(x, z, a, b) - hw for a, b, hw, k in roads if k != 'service'), default=1e9)
            else:
                re_ = min((seg_dist(x, z, a, b) - hw for a, b, hw, _ in roads), default=1e9)
            if re_ < CURB:
                continue
            if any(in_poly(x, z, c) for c in cols):
                continue
            grid[j][i] = 0 if (re_ < SIDE or bd < apron) else 1
    # merge: runs along x, then stack identical runs down z
    runs = {}
    rects = []
    for j in range(nz):
        i, row = 0, []
        while i < nx:
            m = grid[j][i]
            if m < 0:
                i += 1
                continue
            k = i
            while k + 1 < nx and grid[j][k + 1] == m:
                k += 1
            row.append((i, k, m))
            i = k + 1
        nxt = {}
        for r in row:
            if r in runs:
                nxt[r] = runs.pop(r)
            else:
                nxt[r] = j
        for (i0, i1, m), j0 in runs.items():
            rects.append([i0, j0, i1, j - 1, m])
        runs = nxt
    for (i0, i1, m), j0 in runs.items():
        rects.append([i0, j0, i1, nz - 1, m])
    R = [[round(bb[0] + i0 * CELL, 2), round(bb[1] + j0 * CELL, 2), round(bb[0] + (i1 + 1) * CELL, 2), round(bb[1] + (j1 + 1) * CELL, 2), m]
         for i0, j0, i1, j1, m in rects]
    paved = lambda x, z: 0 <= int((z - bb[1]) / CELL) < nz and 0 <= int((x - bb[0]) / CELL) < nx and grid[int((z - bb[1]) / CELL)][int((x - bb[0]) / CELL)] >= 0
    lamps, trees = [], []
    for a, b, hw, kind in roads:
        if kind == 'service':
            continue
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        if L < 1:
            continue
        ux, uz = (b[0] - a[0]) / L, (b[1] - a[1]) / L
        for side in (-1, 1):
            nxs, nzs = -uz * side, ux * side
            for spacing, off, lst, ph in ((LAMP, hw + 0.9, lamps, 0.5), (TREE, hw + 2.2, trees, 0.25)):
                s = spacing * ph
                while s < L:
                    x, z = a[0] + ux * s + nxs * off, a[1] + uz * s + nzs * off
                    ok = paved(x, z)
                    if ok and all(math.hypot(x - q[0], z - q[1]) > spacing * 0.6 for q in lst) and all(math.hypot(x - q[0], z - q[1]) > 4 for q in lamps + trees):
                        if lst is trees and min(poly_dist(x, z, p) for _, p in others) < 3.5:
                            s += spacing
                            continue
                        lst.append([round(x, 2), round(z, 2)])
                    s += spacing
    # OSM fences / rails at the curb or inside the paving (State St has none today): thin clear-only strips around them, so
    # the landscape layer skips them even where they sit on the road edge, outside the paved cells
    fx = []
    for f in LAND.get('fence', []):
        p = f['p']
        for i in range(len(p) - 1):
            a, b = p[i], p[i + 1]
            mx, mz = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
            if not (bb[0] <= mx <= bb[2] and bb[1] <= mz <= bb[3]):
                continue
            re_ = min((seg_dist(mx, mz, c, d) - hw for c, d, hw, _ in roads), default=1e9)
            if paved(mx, mz) or re_ < 3.0:
                L = math.hypot(b[0] - a[0], b[1] - a[1]) or 1
                nx_, nz_ = -(b[1] - a[1]) / L * 0.5, (b[0] - a[0]) / L * 0.5
                ex, ez = (b[0] - a[0]) / L * 0.5, (b[1] - a[1]) / L * 0.5
                fx.append([[round(a[0] + nx_ - ex, 2), round(a[1] + nz_ - ez, 2)], [round(b[0] + nx_ + ex, 2), round(b[1] + nz_ + ez, 2)],
                           [round(b[0] - nx_ + ex, 2), round(b[1] - nz_ + ez, 2)], [round(a[0] - nx_ - ex, 2), round(a[1] - nz_ - ez, 2)]])
    out[mod] = {'bb': [round(v, 1) for v in bb], 'r': R, 'lamps': lamps, 'trees': trees, 'fx': fx}
    print(mod, 'cells', sum(c >= 0 for row in grid for c in row), 'rects', len(R), 'lamps', len(lamps), 'trees', len(trees), 'fence strips', len(fx))

path = os.path.join(HS, 'data/alt-dorms-north-pave.json')
txt = json.dumps(out, separators=(',', ':'))
txt = re.sub(r'\],\[', '],\n[', txt)
open(path, 'w').write(txt + '\n')
print(path, os.path.getsize(path))
