"""Building heights from USGS 3DEP Indiana 2017 QL2 LiDAR (public EPT), per footprint, for zone colliders that have no
LiDAR height (hsrc default/levels/osm). Reuses tools/alt-dorms-sw/lidar-dsm.py (EPT fetch + cache, projection).

For each footprint: non-ground, non-noise returns inside the polygon (shrunk 0.75 m) minus the median ground return
within a 4..20 m ring outside it. Reports p50/p90/p98 and `cover` (fraction of 1 m cells inside with a return > 2 m
above ground; low cover means the building is newer than the 2017 flight). Controls: buildings that already have a
LiDAR height, to calibrate which percentile matches campus.json heightLidar.
Usage: uv run --with 'laspy[lazrs]' --with numpy --with pyproj tools/alt-world/bldg-lidar.py out.json x0 z0 x1 z1 [controls=12]
"""
import importlib.util, io, json, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('ld', ROOT / 'tools/alt-dorms-sw/lidar-dsm.py')
ld = importlib.util.module_from_spec(spec)
sys.argv, argv = sys.argv[:1], sys.argv
spec.loader.exec_module(ld)
sys.argv = argv
out, X0, Z0, X1, Z1 = sys.argv[1], *map(float, sys.argv[2:6])
NCTL = int(sys.argv[6]) if len(sys.argv) > 6 else 12

zone = json.load(open(ROOT / 'data/zones/hifi-campus.json'))


def cen(p):
    return sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p)


def inpoly(x, z, poly):
    c = np.zeros(x.shape, bool)
    n = len(poly)
    for i in range(n):
        ax, az = poly[i]; bx, bz = poly[(i + 1) % n]
        m = (az > z) != (bz > z)
        with np.errstate(all='ignore'):
            xi = (bx - ax) * (z - az) / (bz - az) + ax
        c ^= m & (x < xi)
    return c


def edist(x, z, poly):
    d = np.full(x.shape, np.inf)
    n = len(poly)
    for i in range(n):
        ax, az = poly[i]; bx, bz = poly[(i + 1) % n]
        dx, dz = bx - ax, bz - az; L = dx * dx + dz * dz or 1
        t = np.clip(((x - ax) * dx + (z - az) * dz) / L, 0, 1)
        d = np.minimum(d, np.hypot(x - ax - dx * t, z - az - dz * t))
    return d


sel = [c for c in zone['colliders'] if X0 < cen(c['poly'])[0] < X1 and Z0 < cen(c['poly'])[1] < Z1]
todo = [c for c in sel if c.get('hsrc') in ('default', 'levels', 'osm')]
ctl = sorted([c for c in sel if c.get('hsrc') == 'lidar'], key=lambda c: c['id'])[::max(1, len(sel) // max(1, NCTL))][:NCTL]
items = todo + ctl
print(len(todo), 'to measure,', len(ctl), 'controls', file=sys.stderr)

from pyproj import Transformer
to3857 = Transformer.from_crs(4326, 3857, always_xy=True)
from3857 = Transformer.from_crs(3857, 4326, always_xy=True)
keys, boxes = set(), []
for c in items:
    xs, zs = [p[0] for p in c['poly']], [p[1] for p in c['poly']]
    bx = (min(xs) - 22, min(zs) - 22, max(xs) + 22, max(zs) + 22); boxes.append(bx)
    la0, lo0 = ld.world_to_ll(bx[0], bx[3]); la1, lo1 = ld.world_to_ll(bx[2], bx[1])
    (a0, b0), (a1, b1) = to3857.transform(lo0, la0), to3857.transform(lo1, la1)
    keys.update(ld.nodes((a0, b0, a1, b1)))
print(len(keys), 'EPT nodes', file=sys.stderr)
acc = [[] for _ in items]


def load(k):
    import laspy
    las = laspy.read(io.BytesIO(ld.cached(f'ept-data/{k}.laz')))
    lon, lat = from3857.transform(np.asarray(las.x), np.asarray(las.y))
    wx, wz = (lon - ld.LON0) * ld.KX, -(lat - ld.LAT0) * ld.KZ
    return wx.astype(np.float32), wz.astype(np.float32), np.asarray(las.z, np.float32), np.asarray(las.classification, np.uint8)


with ThreadPoolExecutor(4) as ex:
    for wx, wz, z, cl in ex.map(load, sorted(keys)):
        for i, bx in enumerate(boxes):
            m = (wx > bx[0]) & (wx < bx[2]) & (wz > bx[1]) & (wz < bx[3]) & ~np.isin(cl, [7, 9, 18])
            if m.any(): acc[i].append((wx[m], wz[m], z[m], cl[m]))

res = {}
for c, a in zip(items, acc):
    if not a: res[c['id']] = None; continue
    x, z, y, cl = (np.concatenate([q[k] for q in a]) for k in range(4))
    P = c['poly']
    ins = inpoly(x, z, P); d = edist(x, z, P)
    g = (cl == 2) & ~ins & (d > 4) & (d < 20)
    if g.sum() < 10: res[c['id']] = None; continue
    g0 = float(np.median(y[g]))
    core = ins & (d > 0.75) & (cl != 2)
    h = y[core] - g0
    xs, zs = [p[0] for p in P], [p[1] for p in P]
    gx = np.arange(min(xs), max(xs), 1.0) + 0.5; gz = np.arange(min(zs), max(zs), 1.0) + 0.5
    GX, GZ = np.meshgrid(gx, gz); cin = inpoly(GX.ravel(), GZ.ravel(), P)
    hit = set(zip(np.floor(x[core][h > 2]).astype(int), np.floor(z[core][h > 2]).astype(int)))
    cells = list(zip(np.floor(GX.ravel()[cin]).astype(int), np.floor(GZ.ravel()[cin]).astype(int)))
    cover = sum(1 for q in cells if q in hit) / max(1, len(cells))
    r = {'name': c.get('name', ''), 'kind': (c.get('tags') or {}).get('building', ''), 'hsrc': c['hsrc'], 'topY': c['topY'], 'n': int(core.sum()), 'cover': round(cover, 2)}
    if len(h) > 20: r.update(p50=round(float(np.percentile(h, 50)), 1), p90=round(float(np.percentile(h, 90)), 1), p98=round(float(np.percentile(h, 98)), 1))
    if c.get('hip'): r['hip'] = c['hip']['rise']
    res[c['id']] = r
json.dump(res, open(out, 'w'), indent=1)
for k, r in res.items():
    print(k, json.dumps(r))
