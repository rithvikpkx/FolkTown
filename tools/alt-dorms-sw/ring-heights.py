"""Height above ground (DSM - DTM) percentiles inside OSM rings, plus ground elevation.
Usage: uv run -q --with numpy tools/alt-dorms-sw/ring-heights.py way/1 relation/2 ...  (rings from osm-features.json)"""
import json, sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data/raw/alt-dorms-sw/lidar"
dsm, dtm = np.load(RAW / "sw-dsm.npy"), np.load(RAW / "sw-dtm.npy")
m = json.loads((RAW / "sw-meta.json").read_text())
r = m["res"]
F = json.load(open(ROOT / "data/raw/alt-dorms-sw/osm-features.json"))
idx = {}
for k in ("buildings", "parts", "ways"):
    for it in F.get(k, []):
        idx[it["id"]] = it.get("outer") or it.get("pts")


def inside(x, z, ring):
    c = False
    for i in range(len(ring)):
        x0, z0 = ring[i]; x1, z1 = ring[i - 1]
        if (z0 > z) != (z1 > z) and x < (x1 - x0) * (z - z0) / (z1 - z0) + x0:
            c = not c
    return c


for a in sys.argv[1:]:
    ring = idx[a]
    xs, zs = [p[0] for p in ring], [p[1] for p in ring]
    hs, gs = [], []
    x = min(xs) + 0.75
    while x < max(xs):
        z = min(zs) + 0.75
        while z < max(zs):
            if inside(x, z, ring):
                i, j = int((z - m["z0"]) / r), int((x - m["x0"]) / r)
                if 0 <= i < dsm.shape[0] and 0 <= j < dsm.shape[1]:
                    hs.append(dsm[i, j] - dtm[i, j]); gs.append(dtm[i, j])
            z += 1.0
        x += 1.0
    h = np.array(hs); h = h[~np.isnan(h)]
    if len(h):
        print(a, "n", len(h), "p10/50/90/99", *[round(float(np.percentile(h, q)), 1) for q in (10, 50, 90, 99)], "ground", round(float(np.nanmedian(gs)), 1))
    else:
        print(a, "no data")
