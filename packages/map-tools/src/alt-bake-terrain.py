"""Alt world terrain bake: USGS 3DEP bare-earth DEM (alt-fetch-dem.py cache) -> multi-level 16-bit heightmaps.

Levels (world metres, Bell Tower origin, geo.ts projection):
  0 fine:  detailed area + margin at D_FINE m  -> packages/saltline/public/campus/hifi/terrain-rg16.png
  1 ring:  ring + margin at D_RING m           -> terrain-ring-rg16.png (values inside level 0 come from level 0)
terrain.json keeps level 0 at the top level (old readers keep working) and lists both in `levels`.
Heights are metres relative to the Bell Tower plaza (world (0, 1) == 0).

Level 0 is conditioned for the game:
  * building pads (zone colliders) flattened to their perimeter median, blended over 4 m (as the old bake-terrain.py);
  * road corridors (zone paths, kind road, not bridges/tunnels) replaced by a longitudinally smoothed road profile, flat
    across the carriageway + 1 m, blended over 5 m; overlapping corridors average, so junctions agree.
Run: nice uv run --with numpy --with scipy --with pillow --with rasterio python packages/map-tools/src/alt-bake-terrain.py
"""
import json, math, sys, time
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage
from affine import Affine
from rasterio import features

ROOT = Path(__file__).resolve().parents[3]
RAW = ROOT / 'data/raw/alt-world/dem'
OUT = ROOT / 'packages/saltline/public/campus/hifi'
D_FINE = float(sys.argv[1]) if len(sys.argv) > 1 else 2.0
D_RING = 12.0
FINE = (-3410.0, 860.0, -1520.0, 2510.0)  # x0 x1 z0 z1: detailed area + 60 m
RINGB = (-4410.0, 1860.0, -2520.0, 3510.0)
R_EARTH, RAD = 6371008.8, math.pi / 180
campus = json.loads((ROOT / 'data/campus.json').read_text())
LAT0, LON0 = campus['origin']['lat'], campus['origin']['lon']
KX, KZ = R_EARTH * RAD * math.cos(LAT0 * RAD), R_EARTH * RAD
# the DEM fetch used the brief's constants around (40.42729, -86.91407)
LATB, LONB = 40.42729, -86.91407
KXB, KZB = 111320 * math.cos(math.radians(LATB)), 110574
SAMPLES = {'Bell Tower plaza': (0, 1), 'PMU (Union)': (230, 270), 'Memorial Mall': (-20, 240), 'Slayter Hill ridge': (-794, -605), 'Mackey Arena': (-174, -671),
           'Ross-Ade field': (-370, -800), 'Boilermaker Statue': (-257, -818), 'Airport apron': (-1900, 1650), 'Harrison roundabout': (-560, 1050),
           'US-231/IN-26': (-2700, 620), 'State St at Grant': (330, 590), 'Wabash (east edge)': (780, 900)}


def sample_dem(name, xs, zs):
    a = np.load(RAW / f'{name}.npy')
    m = json.loads((RAW / f'{name}.json').read_text())
    X, Z = np.meshgrid(xs, zs)
    lon = LON0 + X / KX
    lat = LAT0 - Z / KZ
    fi = ((lon - LONB) * KXB - m['x0']) / m['dx']
    fj = ((LATB - lat) * KZB - m['z0']) / m['dz']
    return ndimage.map_coordinates(a, [fj, fi], order=1, mode='nearest').astype(np.float64)


def axis(lo, hi, d):
    n = int(round((hi - lo) / d)) + 1
    return lo + np.arange(n) * d


class Grid:
    def __init__(self, H, x0, z0, d):
        self.H, self.x0, self.z0, self.d = H, x0, z0, d
        self.nz, self.nx = H.shape

    def at(self, x, z):
        fx, fz = (np.asarray(x) - self.x0) / self.d, (np.asarray(z) - self.z0) / self.d
        return ndimage.map_coordinates(self.H, [np.atleast_1d(fz), np.atleast_1d(fx)], order=1, mode='nearest')


def polyarea(p):
    return 0.5 * sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1]))


def flatten_buildings(g, zone):
    tr = Affine(g.d, 0, g.x0 - g.d / 2, 0, g.d, g.z0 - g.d / 2)
    BLEND = 4.0
    pad = int(math.ceil(BLEND / g.d)) + 2
    n = 0
    cols = sorted(zone['colliders'], key=lambda c: -abs(polyarea(c['poly'])))
    for c in cols:
        p = c['poly']
        if len(p) < 3: continue
        xs, zs = [q[0] for q in p], [q[1] for q in p]
        c0, c1 = max(int((min(xs) - g.x0) / g.d) - pad, 0), min(int((max(xs) - g.x0) / g.d) + pad + 1, g.nx)
        r0, r1 = max(int((min(zs) - g.z0) / g.d) - pad, 0), min(int((max(zs) - g.z0) / g.d) + pad + 1, g.nz)
        if c1 <= c0 + 1 or r1 <= r0 + 1: continue
        m = features.rasterize([({'type': 'Polygon', 'coordinates': [p + [p[0]]]}, 1)], (r1 - r0, c1 - c0), transform=tr * Affine.translation(c0, r0), all_touched=True).astype(bool)
        if not m.any(): continue
        dout = ndimage.distance_transform_edt(~m) * g.d
        per = []
        for a, b in zip(p, p[1:] + p[:1]):
            L = math.hypot(b[0] - a[0], b[1] - a[1])
            ts = np.linspace(0, 1, max(2, int(L / 2)) + 1)[:-1]
            per.append(g.at(a[0] + (b[0] - a[0]) * ts, a[1] + (b[1] - a[1]) * ts))
        base = float(np.median(np.concatenate(per)))
        t = np.clip(1 - (dout - g.d * 0.5) / BLEND, 0, 1)
        w = np.where(m, 1.0, t * t * (3 - 2 * t))
        sub = g.H[r0:r1, c0:c1]
        g.H[r0:r1, c0:c1] = sub * (1 - w) + base * w
        n += 1
    return n


def resample_line(pts, step):
    out = [pts[0]]
    for a, b in zip(pts, pts[1:]):
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        k = max(1, int(math.ceil(L / step)))
        for i in range(1, k + 1): out.append([a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k])
    return np.array(out)


def flatten_roads(g, zone):
    """road corridors -> smoothed longitudinal profile; weighted average where corridors overlap"""
    SW, SH = np.zeros_like(g.H), np.zeros_like(g.H)
    BL = 5.0
    n = 0
    for p in zone['paths']:
        if p['kind'] != 'road' or p.get('bridge') not in (None, 'no') or p.get('tunnel') not in (None, 'no'): continue
        if p.get('layer') not in (None, '0') and p.get('layer', '0').lstrip('-').isdigit() and int(p['layer']) != 0: continue
        pts = p['points']
        xs, zs = [q[0] for q in pts], [q[1] for q in pts]
        if max(xs) < g.x0 or min(xs) > g.x0 + g.d * g.nx or max(zs) < g.z0 or min(zs) > g.z0 + g.d * g.nz: continue
        L = resample_line(pts, 2.0)
        if len(L) < 2: continue
        h = g.at(L[:, 0], L[:, 1])
        # longitudinal smoothing (~8 m sigma), keeping the end heights (junctions) close to the terrain
        hs = ndimage.gaussian_filter1d(h, 4.0, mode='nearest') if len(h) > 4 else h
        hw = p.get('width', 6) / 2 + 1.0
        R = hw + BL
        # per resampled segment: nodes within R of the segment get the interpolated profile height
        segA, segB = L[:-1], L[1:]
        ha, hb = hs[:-1], hs[1:]
        x0s = np.minimum(segA[:, 0], segB[:, 0]) - R; x1s = np.maximum(segA[:, 0], segB[:, 0]) + R
        z0s = np.minimum(segA[:, 1], segB[:, 1]) - R; z1s = np.maximum(segA[:, 1], segB[:, 1]) + R
        c0 = np.clip(((x0s - g.x0) / g.d).astype(int), 0, g.nx - 1); c1 = np.clip(((x1s - g.x0) / g.d).astype(int) + 2, 0, g.nx)
        r0 = np.clip(((z0s - g.z0) / g.d).astype(int), 0, g.nz - 1); r1 = np.clip(((z1s - g.z0) / g.d).astype(int) + 2, 0, g.nz)
        # one bbox for the whole way, distance to the polyline via the per-segment minimum
        C0, C1, R0, R1 = c0.min(), c1.max(), r0.min(), r1.max()
        if C1 <= C0 or R1 <= R0: continue
        gx = g.x0 + np.arange(C0, C1) * g.d
        gz = g.z0 + np.arange(R0, R1) * g.d
        GX, GZ = np.meshgrid(gx, gz)
        best = np.full(GX.shape, np.inf); bh = np.zeros(GX.shape)
        # chunk segments to bound memory
        for s0 in range(0, len(segA), 64):
            A, Bq = segA[s0:s0 + 64], segB[s0:s0 + 64]
            dx, dz = (Bq - A)[:, 0], (Bq - A)[:, 1]
            l2 = np.maximum(dx * dx + dz * dz, 1e-9)
            t = ((GX[None] - A[:, 0, None, None]) * dx[:, None, None] + (GZ[None] - A[:, 1, None, None]) * dz[:, None, None]) / l2[:, None, None]
            t = np.clip(t, 0, 1)
            px = A[:, 0, None, None] + dx[:, None, None] * t - GX[None]
            pz = A[:, 1, None, None] + dz[:, None, None] * t - GZ[None]
            d2 = px * px + pz * pz
            k = np.argmin(d2, axis=0)
            dmin = np.take_along_axis(d2, k[None], 0)[0]
            tk = np.take_along_axis(t, k[None], 0)[0]
            hk = ha[s0:s0 + 64][k] * (1 - tk) + hb[s0:s0 + 64][k] * tk
            upd = dmin < best
            best[upd] = dmin[upd]; bh[upd] = hk[upd]
        d = np.sqrt(best)
        tt = np.clip(1 - (d - hw) / BL, 0, 1)
        w = np.where(d <= hw, 1.0, tt * tt * (3 - 2 * tt))
        w[d > R] = 0
        # weight favours the core of each corridor so overlapping junction corridors average sensibly
        SW[R0:R1, C0:C1] += w
        SH[R0:R1, C0:C1] += w * bh
        n += 1
    m = SW > 0
    hav = np.where(m, SH / np.maximum(SW, 1e-9), 0)
    wt = np.clip(SW, 0, 1)
    g.H = g.H * (1 - wt) + hav * wt
    return n


def write_level(H, x0, z0, d, name, minY, maxY):
    q = np.rint((H - minY) / (maxY - minY) * 65535).clip(0, 65535).astype(np.uint16)
    rgb = np.zeros(H.shape + (3,), np.uint8)
    rgb[..., 0], rgb[..., 1] = q >> 8, q & 255
    Image.fromarray(rgb, 'RGB').save(OUT / name, optimize=True)
    return {'x0': x0, 'z0': z0, 'dx': d, 'dz': d, 'nx': int(H.shape[1]), 'nz': int(H.shape[0]), 'minY': minY, 'maxY': maxY, 'file': name}


def main():
    t0 = time.time()
    zone = json.loads((ROOT / 'data/zones/hifi-campus.json').read_text())
    # ---- level 0
    xs, zs = axis(FINE[0], FINE[1], D_FINE), axis(FINE[2], FINE[3], D_FINE)
    # sample the 1 m DEM on a 1 m lattice, low-pass to the level spacing, then subsample (no aliasing of curbs/ditches)
    xs1, zs1 = axis(FINE[0], FINE[1], 1.0), axis(FINE[2], FINE[3], 1.0)
    H1 = sample_dem('fine1m', xs1, zs1)
    H1 = ndimage.gaussian_filter(H1, 0.5 * D_FINE, mode='nearest')
    step = int(round(D_FINE))
    H = H1[::step, ::step][:len(zs), :len(xs)].copy()
    print('fine sampled', H.shape, round(time.time() - t0), 's', file=sys.stderr)
    g = Grid(H, FINE[0], FINE[2], D_FINE)
    nb = flatten_buildings(g, zone)
    print('flattened buildings', nb, round(time.time() - t0), 's', file=sys.stderr)
    nr = flatten_roads(g, zone)
    print('road corridors', nr, round(time.time() - t0), 's', file=sys.stderr)
    datum = float(g.at(0, 1)[0])
    g.H -= datum
    # ---- level 1 (ring): DEM 6 m, smoothed, with level 0 pasted in (minus the outer 60 m) so the two agree
    rx, rz = axis(RINGB[0], RINGB[1], D_RING), axis(RINGB[2], RINGB[3], D_RING)
    HR = ndimage.gaussian_filter(sample_dem('ring6m', rx, rz), 1.0, mode='nearest') - datum
    RX, RZ = np.meshgrid(rx, rz)
    inside = (RX >= FINE[0]) & (RX <= FINE[1]) & (RZ >= FINE[2]) & (RZ <= FINE[3])
    fine_vals = ndimage.map_coordinates(ndimage.gaussian_filter(g.H, D_RING / D_FINE / 2), [((RZ - FINE[2]) / D_FINE)[inside], ((RX - FINE[0]) / D_FINE)[inside]], order=1, mode='nearest')
    HR[inside] = fine_vals
    minY = math.floor(min(g.H.min(), HR.min()) - 1)
    maxY = math.ceil(max(g.H.max(), HR.max()) + 1)
    OUT.mkdir(parents=True, exist_ok=True)
    L0 = write_level(g.H, FINE[0], FINE[2], D_FINE, 'terrain-rg16.png', minY, maxY)
    L1 = write_level(HR, RINGB[0], RINGB[2], D_RING, 'terrain-ring-rg16.png', minY, maxY)
    meta = {k: L0[k] for k in ('x0', 'z0', 'dx', 'dz', 'nx', 'nz', 'minY', 'maxY')}
    meta.update(levels=[L0, L1], blend=60, datum='metres relative to Bell Tower plaza (0,1)', datumNAVD88=round(datum, 2),
                source='USGS 3DEP bare-earth DEM (3DEPElevation ImageServer, 1 m) 2026-12-01; roads + building pads conditioned (alt-bake-terrain.py)')
    (OUT / 'terrain.json').write_text(json.dumps(meta, indent=1))
    for f in ('terrain-rg16.png', 'terrain-ring-rg16.png'): print(f, (OUT / f).stat().st_size, 'bytes')
    print(f'level0 {g.H.shape} level1 {HR.shape} range [{minY}, {maxY}] datum NAVD88 {datum:.2f} m, {round(time.time() - t0)} s')
    for name, (x, z) in SAMPLES.items():
        print(f'  {name:22s} ({x:6d},{z:6d})  {float(g.at(x, z)[0]):7.2f} m')
    tr = [round(float(g.at(-300, z)[0]), 1) for z in range(-200, -900, -50)]
    print('  Northwestern Ave-ish transect x=-300 z -200..-850 every 50 m:', tr)


if __name__ == '__main__':
    main()
