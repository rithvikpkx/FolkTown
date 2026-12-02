"""dorms-sw LiDAR DSM: USGS 3DEP Indiana 2017 QL2 EPT -> world-frame (x east, z south, Bell Tower origin) rasters.

Writes data/raw/alt-dorms-sw/lidar/{dsm,dtm}.npy (+ meta.json) at RES m over the bbox, and a colour height-above-ground
PNG with footprints drawn (reference/alt/lidar-<name>.png) for measuring wing heights.
Usage: uv run --with 'laspy[lazrs]' --with numpy --with pyproj --with pillow tools/alt-dorms-sw/lidar-dsm.py x0 z0 x1 z1 name
Query:  ... lidar-dsm.py --q name x z [x z ...]   (prints dsm-dtm at points)
"""
import io, json, math, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data/raw/alt-dorms-sw/lidar"
EPT = "https://usgs-lidar-public.s3.amazonaws.com/IN_Statewide_Opt2_B2_2017/"
# geo.ts projection (same as data/campus.json, terrain and all modules)
LAT0, LON0 = 40.42728706, -86.91406754
KX = 84666.5
KZ = 111195.1
RES = 0.5


def get(url, retries=5):
    for i in range(retries):
        try:
            return urllib.request.urlopen(url, timeout=60).read()
        except Exception:
            if i == retries - 1:
                raise
            time.sleep(2 * (i + 1))


def cached(name):
    f = RAW / "ept" / name
    if not f.exists():
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_bytes(get(EPT + name))
    return f.read_bytes()


def nodes(bbox):
    b = json.loads(cached("ept.json"))["bounds"]
    hier, out, seen = json.loads(cached("ept-hierarchy/0-0-0-0.json")), [], ["0-0-0-0"]
    while seen:
        k = seen.pop()
        d, x, y, z = map(int, k.split("-"))
        size = (b[3] - b[0]) / 2**d
        x0, y0 = b[0] + x * size, b[1] + y * size
        if x0 > bbox[2] or x0 + size < bbox[0] or y0 > bbox[3] or y0 + size < bbox[1]:
            continue
        n = hier.get(k)
        if n is None:
            continue
        if n == -1:
            hier.update(json.loads(cached(f"ept-hierarchy/{k}.json")))
            n = hier.get(k)
        if n and n > 0:
            out.append(k)
        seen += [f"{d+1}-{2*x+i}-{2*y+j}-{2*z+m}" for i in (0, 1) for j in (0, 1) for m in (0, 1)]
    return out


def world_to_ll(x, z):
    return LAT0 - z / KZ, LON0 + x / KX


def build(x0, z0, x1, z1, name):
    import laspy
    from pyproj import Transformer
    to3857 = Transformer.from_crs(4326, 3857, always_xy=True)
    from3857 = Transformer.from_crs(3857, 4326, always_xy=True)
    la0, lo0 = world_to_ll(x0, z1)
    la1, lo1 = world_to_ll(x1, z0)
    (bx0, by0), (bx1, by1) = to3857.transform(lo0, la0), to3857.transform(lo1, la1)
    keys = nodes((bx0 - 20, by0 - 20, bx1 + 20, by1 + 20))
    print(len(keys), "EPT nodes", file=sys.stderr)
    W, H = int((x1 - x0) / RES), int((z1 - z0) / RES)
    dsm = np.full((H, W), -np.inf, np.float32)
    gsum, gn = np.zeros((H, W)), np.zeros((H, W), np.int32)
    with ThreadPoolExecutor(8) as ex:
        for las in ex.map(lambda k: laspy.read(io.BytesIO(cached(f"ept-data/{k}.laz"))), keys):
            lon, lat = from3857.transform(np.asarray(las.x), np.asarray(las.y))
            wx, wz = (lon - LON0) * KX, -(lat - LAT0) * KZ
            c = np.asarray(las.classification)
            col, row = ((wx - x0) / RES).astype(int), ((wz - z0) / RES).astype(int)
            z = np.asarray(las.z, np.float32)
            ok = (col >= 0) & (col < W) & (row >= 0) & (row < H)
            g = ok & (c == 2)
            np.add.at(gsum, (row[g], col[g]), z[g]); np.add.at(gn, (row[g], col[g]), 1)
            s = ok & ~np.isin(c, [7, 9, 18])
            np.maximum.at(dsm, (row[s], col[s]), z[s])
    dtm = np.where(gn > 0, gsum / np.maximum(gn, 1), np.nan)
    # fill DTM holes (under buildings) by iterative neighbour averaging
    m = np.isnan(dtm)
    for _ in range(400):
        if not m.any():
            break
        p = np.pad(dtm, 1, constant_values=np.nan)
        nb = np.stack([p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]])
        with np.errstate(all="ignore"):
            mean = np.nanmean(nb, 0)
        fill = m & ~np.isnan(mean)
        dtm[fill] = mean[fill]
        m = np.isnan(dtm)
    dsm[~np.isfinite(dsm)] = np.nan
    RAW.mkdir(parents=True, exist_ok=True)
    np.save(RAW / f"{name}-dsm.npy", dsm); np.save(RAW / f"{name}-dtm.npy", dtm)
    (RAW / f"{name}-meta.json").write_text(json.dumps({"x0": x0, "z0": z0, "x1": x1, "z1": z1, "res": RES}))
    render(name)


def render(name):
    from PIL import Image, ImageDraw
    dsm, dtm = np.load(RAW / f"{name}-dsm.npy"), np.load(RAW / f"{name}-dtm.npy")
    meta = json.loads((RAW / f"{name}-meta.json").read_text())
    h = np.nan_to_num(dsm - dtm, nan=0)
    # colour ramp 0..32 m in 2 m bands so storeys can be read
    t = np.clip(h / 32, 0, 1)
    band = (np.floor(h / 1) % 2) * 0.08
    r = np.clip(t * 2, 0, 1) - band
    g = np.clip(2 - t * 2, 0, 1) * np.clip(t * 3, 0, 1) - band
    b = np.clip(1 - t * 3, 0, 1) * (h > 1.5)
    img = Image.fromarray((np.dstack([r, g, b]) * 255).clip(0, 255).astype(np.uint8))
    img = img.resize((img.width * 2, img.height * 2), Image.NEAREST)
    dr = ImageDraw.Draw(img)
    S = 2 / meta["res"]
    P = lambda x, z: ((x - meta["x0"]) * S, (z - meta["z0"]) * S)
    campus = json.loads((ROOT / "data/campus.json").read_text())
    for bd in campus["buildings"]:
        ring = bd["outer"]
        if not any(meta["x0"] < x < meta["x1"] and meta["z0"] < z < meta["z1"] for x, z in ring):
            continue
        dr.line([P(*p) for p in ring + ring[:1]], fill=(255, 255, 255), width=1)
    for x in range(int(meta["x0"] // 10 * 10), int(meta["x1"]), 10):
        if x % 50 == 0:
            dr.line([P(x, meta["z0"]), P(x, meta["z0"] + 6)], fill=(255, 255, 0), width=2); dr.text(P(x + 1, meta["z0"] + 2), str(x), fill=(255, 255, 0))
    for z in range(int(meta["z0"] // 10 * 10), int(meta["z1"]), 10):
        if z % 50 == 0:
            dr.line([P(meta["x0"], z), P(meta["x0"] + 6, z)], fill=(255, 255, 0), width=2); dr.text(P(meta["x0"] + 2, z + 1), str(z), fill=(255, 255, 0))
    out = ROOT / f"data/raw/alt-dorms-sw/lidar-{name}.png"
    img.save(out); print(out)


def query(name, pts):
    dsm, dtm = np.load(RAW / f"{name}-dsm.npy"), np.load(RAW / f"{name}-dtm.npy")
    meta = json.loads((RAW / f"{name}-meta.json").read_text())
    for x, z in pts:
        c, r = int((x - meta["x0"]) / meta["res"]), int((z - meta["z0"]) / meta["res"])
        win = dsm[max(r - 2, 0):r + 3, max(c - 2, 0):c + 3]
        print(f"{x:8.1f} {z:7.1f}  top {np.nanmax(win) - dtm[r, c]:6.2f}  med {np.nanmedian(win) - dtm[r, c]:6.2f}  ground {dtm[r, c]:7.2f}")


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[0] == "--q":
        v = list(map(float, a[2:]))
        query(a[1], list(zip(v[::2], v[1::2])))
    elif a[0] == "--render":
        render(a[1])
    else:
        build(*map(float, a[:4]), a[4])
