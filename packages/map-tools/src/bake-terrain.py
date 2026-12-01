"""Bare-earth campus terrain: USGS 3DEP Indiana Statewide 2017 (QL2) ground points -> 16-bit heightmap.

Writes packages/saltline/public/campus/hifi/terrain-rg16.png (R = hi byte, G = lo byte, linear over
[minY, maxY]) and terrain.json ({x0, z0, dx, dz, nx, nz, minY, maxY}). Grid node (i, j) sits at world
(x0 + i*dx, z0 + j*dz); image column = i, row = j. Heights are metres relative to the Bell Tower plaza
(world (0, 1) == 0.0 m). Same local projection as heights.py / geo.ts (origin Bell Tower, x east, z south).

Run:
  nice -n 15 uv run --with rasterio --with numpy --with 'laspy[lazrs]' --with pyproj --with scipy \
      --with pillow python packages/map-tools/src/bake-terrain.py [--max-depth N] [--count]
"""
import argparse, io, json, math, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import laspy, numpy as np
from affine import Affine
from PIL import Image
from pyproj import Transformer
from rasterio import features
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[3]
# Shared LiDAR cache (main FolkTown checkout) so every worktree reuses the same .laz downloads.
RAW = Path("/Users/rithvikpraveenkumar/Codebox/Repos/FolkTown/data/raw/lidar")
if not RAW.parent.parent.exists():
    RAW = ROOT / "data/raw/lidar"
EPT = "https://usgs-lidar-public.s3.amazonaws.com/IN_Statewide_Opt2_B2_2017/"  # 3DEP 2017 QL2, EPSG:3857
R, RAD = 6371008.8, math.pi / 180  # same flat projection as geo.ts / heights.py
OUT = ROOT / "packages/saltline/public/campus/hifi"

# hifi-campus bounds (-1400..370, -860..390) + 120 m margin
X0, X1, Z0, Z1, D = -1520.0, 490.0, -980.0, 510.0, 3.0
SIGMA = 1.4  # cells
BLEND = 4.0  # m, footprint flatten blend outside the wall line
SAMPLES = {
    "Bell Tower plaza": (0, 1),
    "WALC": (70, -2),
    "PMU (Union)": (230, 270),
    "Memorial Mall": (-20, 240),
    "Slayter Hill ridge": (-794, -605),
    "Slayter stage": (-721, -510),
    "Mackey Arena": (-174, -671),
    "Boilermaker Statue": (-257, -818),
    "Bechtel / west": (-430, 10),
}


def get(url, retries=6):
    for i in range(retries):
        try:
            return urllib.request.urlopen(url, timeout=90).read()
        except Exception:
            if i == retries - 1:
                raise
            time.sleep(2 * (i + 1))


def cached(name):
    f = RAW / name
    if not f.exists():
        f.parent.mkdir(parents=True, exist_ok=True)
        tmp = f.with_suffix(f.suffix + ".part")
        tmp.write_bytes(get(EPT + name))
        tmp.replace(f)
    return f.read_bytes()


def nodes(bbox, max_depth):
    """EPT node keys (depth <= max_depth) whose x/y extent touches bbox=(xmin,ymin,xmax,ymax) in EPSG:3857."""
    b = json.loads(cached("ept.json"))["bounds"]
    hier, out = json.loads(cached("ept-hierarchy/0-0-0-0.json")), []
    seen = ["0-0-0-0"]
    while seen:
        k = seen.pop()
        d, x, y, z = map(int, k.split("-"))
        if d > max_depth:
            continue
        size = (b[3] - b[0]) / 2**d
        x0, y0 = b[0] + x * size, b[1] + y * size
        if x0 > bbox[2] or x0 + size < bbox[0] or y0 > bbox[3] or y0 + size < bbox[1]:
            continue
        n = hier.get(k)
        if n is None:
            continue
        if n == -1:  # subtree lives in its own hierarchy file
            hier.update(json.loads(cached(f"ept-hierarchy/{k}.json")))
            n = hier.get(k)
        if n and n > 0:
            out.append((k, n))
        seen += [f"{d+1}-{2*x+i}-{2*y+j}-{2*z+m}" for i in (0, 1) for j in (0, 1) for m in (0, 1)]
    return out


def bilinear(H, x, z):
    fx, fz = (x - X0) / D, (z - Z0) / D
    i, j = int(math.floor(fx)), int(math.floor(fz))
    i, j = min(max(i, 0), H.shape[1] - 2), min(max(j, 0), H.shape[0] - 2)
    tx, tz = min(max(fx - i, 0), 1), min(max(fz - j, 0), 1)
    a = H[j, i] * (1 - tx) + H[j, i + 1] * tx
    c = H[j + 1, i] * (1 - tx) + H[j + 1, i + 1] * tx
    return float(a * (1 - tz) + c * tz)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--max-depth", type=int, default=10)
    ap.add_argument("--count", action="store_true", help="only count EPT tiles")
    args = ap.parse_args()

    campus = json.loads((ROOT / "data/campus.json").read_text())
    zone = json.loads((ROOT / "data/zones/hifi-campus.json").read_text())
    o = campus["origin"]
    k = math.cos(o["lat"] * RAD)
    to_ept = Transformer.from_crs(4326, 3857, always_xy=True)
    to_ll = Transformer.from_crs(3857, 4326, always_xy=True)
    utm = Transformer.from_crs(4326, 26916, always_xy=True)  # NAD83 / UTM 16N (reported for reference)

    def ll(x, z):
        return o["lon"] + x / (R * RAD * k), o["lat"] - z / (R * RAD)

    lo0, la1 = ll(X0, Z0)
    lo1, la0 = ll(X1, Z1)
    (bx0, by0), (bx1, by1) = to_ept.transform(lo0, la0), to_ept.transform(lo1, la1)
    keys = nodes((bx0, by0, bx1, by1), args.max_depth)
    byd = {}
    for kk, n in keys:
        d = int(kk.split("-")[0])
        byd[d] = byd.get(d, 0) + n
    print(f"{len(keys)} EPT tiles <= depth {args.max_depth}, {sum(n for _, n in keys):,} pts; per depth {dict(sorted(byd.items()))}",
          file=sys.stderr)
    ux, uy = utm.transform(o["lon"], o["lat"])
    print(f"origin {o['lat']:.5f},{o['lon']:.5f} -> UTM16N {ux:.1f},{uy:.1f}", file=sys.stderr)
    if args.count:
        return

    nx, nz = int(round((X1 - X0) / D)) + 1, int(round((Z1 - Z0) / D)) + 1
    gsum, gn = np.zeros((nz, nx), np.float64), np.zeros((nz, nx), np.int32)

    def load(kk):
        las = laspy.read(io.BytesIO(cached(f"ept-data/{kk}.laz")))
        c = np.asarray(las.classification)
        g = c == 2
        return np.asarray(las.x)[g], np.asarray(las.y)[g], np.asarray(las.z)[g]

    t0, done = time.time(), 0
    with ThreadPoolExecutor(12) as ex:
        for ex_, ey, ez in ex.map(load, [kk for kk, _ in keys]):
            done += 1
            if done % 50 == 0:
                print(f"  {done}/{len(keys)} tiles  {time.time() - t0:.0f}s", file=sys.stderr)
            if len(ex_) == 0:
                continue
            lon, lat = to_ll.transform(ex_, ey)
            x = (lon - o["lon"]) * R * RAD * k
            z = (o["lat"] - lat) * R * RAD
            i, j = np.rint((x - X0) / D).astype(int), np.rint((z - Z0) / D).astype(int)
            ok = (i >= 0) & (i < nx) & (j >= 0) & (j < nz)
            np.add.at(gsum, (j[ok], i[ok]), ez[ok])
            np.add.at(gn, (j[ok], i[ok]), 1)
    have = gn > 0
    print(f"ground coverage {have.mean() * 100:.1f}% of {nx}x{nz} cells ({gn.sum():,} ground pts)", file=sys.stderr)
    H = np.where(have, gsum / np.maximum(gn, 1), 0.0)

    # Despike: drop cells far from their neighbourhood median (bridges/vehicles misclassified as ground).
    _, (ri, ci) = ndimage.distance_transform_edt(~have, return_indices=True)
    Hn = H[ri, ci]
    med = ndimage.median_filter(Hn, size=5, mode="nearest")
    spike = have & (np.abs(Hn - med) > 1.5)
    have &= ~spike
    _, (ri, ci) = ndimage.distance_transform_edt(~have, return_indices=True)
    H = H[ri, ci]  # nearest fill for holes (buildings, water, no returns)
    # smooth the filled holes so they become gentle interpolations instead of nearest-neighbour terraces
    soft = ndimage.gaussian_filter(H, 4.0, mode="nearest")
    dist = ndimage.distance_transform_edt(~have)
    wfill = np.clip(dist / 3.0, 0, 1)
    H = H * (1 - wfill) + soft * wfill
    H = ndimage.gaussian_filter(H, SIGMA, mode="nearest")
    print(f"despiked {spike.sum()} cells", file=sys.stderr)

    # Flatten building footprints to their perimeter median, blended over BLEND m outside the wall line.
    tr = Affine(D, 0, X0 - D / 2, 0, D, Z0 - D / 2)  # col -> x, row -> z (cell centred on grid node)
    pad = int(math.ceil(BLEND / D)) + 2
    flat_n = 0
    cols = sorted(zone["colliders"], key=lambda c: -abs(polyarea(c["poly"])))  # small footprints win on overlap
    for c in cols:
        p = c["poly"]
        if len(p) < 3:
            continue
        xs, zs = [q[0] for q in p], [q[1] for q in p]
        c0, c1 = max(int((min(xs) - X0) / D) - pad, 0), min(int((max(xs) - X0) / D) + pad + 1, nx)
        r0, r1 = max(int((min(zs) - Z0) / D) - pad, 0), min(int((max(zs) - Z0) / D) + pad + 1, nz)
        if c1 <= c0 + 1 or r1 <= r0 + 1:
            continue
        sub_tr = tr * Affine.translation(c0, r0)
        m = features.rasterize([({"type": "Polygon", "coordinates": [p + [p[0]]]}, 1)], (r1 - r0, c1 - c0),
                               transform=sub_tr, all_touched=True).astype(bool)
        if not m.any():
            continue
        dout = ndimage.distance_transform_edt(~m) * D  # m outside the footprint
        ring = (~m) & (dout <= 2 * D)
        sub = H[r0:r1, c0:c1]
        if not ring.any():
            continue
        # perimeter median from the terrain sampled along the polygon edges (matches terrain.js footprintBaseY)
        per = []
        for a, b in zip(p, p[1:] + p[:1]):
            L = math.hypot(b[0] - a[0], b[1] - a[1])
            for s in np.linspace(0, 1, max(2, int(L / 2)) + 1)[:-1]:
                per.append(bilinear(H, a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s))
        base = float(np.median(per))
        t = np.clip(1 - (dout - D * 0.5) / BLEND, 0, 1)
        w = np.where(m, 1.0, t * t * (3 - 2 * t))
        H[r0:r1, c0:c1] = sub * (1 - w) + base * w
        flat_n += 1
    print(f"flattened {flat_n} footprints", file=sys.stderr)

    H -= bilinear(H, 0, 1)
    minY, maxY = math.floor(H.min() - 1), math.ceil(H.max() + 1)
    q = np.rint((H - minY) / (maxY - minY) * 65535).clip(0, 65535).astype(np.uint16)
    rgb = np.zeros((nz, nx, 3), np.uint8)
    rgb[..., 0], rgb[..., 1] = q >> 8, q & 255
    OUT.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgb, "RGB").save(OUT / "terrain-rg16.png", optimize=True)
    meta = {"x0": X0, "z0": Z0, "dx": D, "dz": D, "nx": nx, "nz": nz, "minY": minY, "maxY": maxY,
            "source": "USGS 3DEP IN_Statewide_Opt2_B2_2017 class 2, EPT depth<=%d" % args.max_depth,
            "datum": "metres relative to Bell Tower plaza (0,1)"}
    (OUT / "terrain.json").write_text(json.dumps(meta, indent=1))
    Hq = q.astype(np.float64) / 65535 * (maxY - minY) + minY
    print(f"wrote terrain {nx}x{nz} range [{minY}, {maxY}] m (actual {H.min():.2f}..{H.max():.2f})")
    for name, (x, z) in SAMPLES.items():
        print(f"  {name:22s} ({x:5d},{z:5d})  {bilinear(Hq, x, z):7.2f} m")
    tr_ = [round(bilinear(Hq, -721 - 0.61 * s, -510 - 0.79 * s), 1) for s in range(0, 160, 10)]
    print("  Slayter transect stage->NW every 10 m:", tr_)


def polyarea(p):
    return 0.5 * sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1]))


if __name__ == "__main__":
    main()
