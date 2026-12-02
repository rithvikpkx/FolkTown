# USGS 3DEP LiDAR (IN_Statewide_Opt2_B2_2017, public AWS EPT, no key) -> per-cell max height grid for a world box.
# usage: uv run -q --with numpy --with pillow --with 'laspy[lazrs]' python lidar.py NAME x0 z0 x1 z1 [cell=0.5]
# writes data/raw/alt-dorms-w/lidar-NAME.npz (dsm max z, ground, cls) + lidar-NAME.png (height-coded, 5 m grid)
import sys, json, math, os, io, urllib.request
import numpy as np, laspy
from PIL import Image, ImageDraw
BASE = 'https://usgs-lidar-public.s3.amazonaws.com/IN_Statewide_Opt2_B2_2017/'
OUT = os.path.join(os.path.dirname(__file__), '../../../data/raw/alt-dorms-w')
LAT0, LON0, KX, KZ = 40.42728706, -86.91406754, 84666.5, 111195.1
R = 6378137.0
def w2m(x, z):
    lon = x / KX + LON0; lat = LAT0 - z / KZ
    return R * math.radians(lon), R * math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))
def m2w(X, Y):
    lon = np.degrees(X / R); lat = np.degrees(2 * np.arctan(np.exp(Y / R)) - np.pi / 2)
    return (lon - LON0) * KX, -(lat - LAT0) * KZ
def get(url, tries=4):
    for t in range(tries):
        try: return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read()
        except Exception as e: err = e
    raise err
name, x0, z0, x1, z1 = sys.argv[1], *map(float, sys.argv[2:6]); cell = float(sys.argv[6]) if len(sys.argv) > 6 else 0.5
ept = json.loads(get(BASE + 'ept.json')); b = ept['bounds']
mx0, my1 = w2m(x0, z0); mx1, my0 = w2m(x1, z1)
hier = {}
def load_h(key):
    h = json.loads(get(BASE + 'ept-hierarchy/' + key + '.json')); hier.update(h)
    for k, v in h.items():
        if v == -1 and k != key: pass
    return h
load_h('0-0-0-0')
def nb(key):
    d, X, Y, Z = map(int, key.split('-')); s = (b[3] - b[0]) / 2 ** d
    return b[0] + X * s, b[1] + Y * s, b[0] + (X + 1) * s, b[1] + (Y + 1) * s, d
# walk down, collect all overlapping nodes (all depths: EPT spreads points over the levels)
todo, nodes = ['0-0-0-0'], []
while todo:
    k = todo.pop()
    if k not in hier: continue
    if hier[k] == -1: load_h(k)
    a0, c0, a1, c1, d = nb(k)
    if a1 < mx0 or a0 > mx1 or c1 < my0 or c0 > my1: continue
    nodes.append(k)
    _, X, Y, Z = map(int, k.split('-'))
    for i in (0, 1):
        for j in (0, 1):
            for l in (0, 1):
                todo.append(f'{d+1}-{2*X+i}-{2*Y+j}-{2*Z+l}')
print('nodes', len(nodes), file=sys.stderr)
pts = []
for k in nodes:
    if hier.get(k, 0) <= 0: continue
    las = laspy.read(io.BytesIO(get(BASE + 'ept-data/' + k + '.laz')))
    X, Y, Zz, C = np.asarray(las.x), np.asarray(las.y), np.asarray(las.z), np.asarray(las.classification)
    m = (X >= mx0) & (X <= mx1) & (Y >= my0) & (Y <= my1)
    if m.any(): pts.append(np.stack([X[m], Y[m], Zz[m], C[m]], 1))
P = np.concatenate(pts); wx, wz = m2w(P[:, 0], P[:, 1])
print('points', len(P), file=sys.stderr)
nx, nz = int((x1 - x0) / cell) + 1, int((z1 - z0) / cell) + 1
ix = np.clip(((wx - x0) / cell).astype(int), 0, nx - 1); iz = np.clip(((wz - z0) / cell).astype(int), 0, nz - 1)
cls = P[:, 3]; keep = (cls != 7) & (cls != 18)
dsm = np.full((nz, nx), np.nan); np.fmax.at(dsm, (iz[keep], ix[keep]), P[keep, 2])
gnd = np.full((nz, nx), np.nan); g = cls == 2; gm = np.full((nz, nx), np.inf); np.minimum.at(gm, (iz[g], ix[g]), P[g, 2]); gnd = np.where(np.isinf(gm), np.nan, gm)
bld = np.zeros((nz, nx), np.int16); np.add.at(bld, (iz[cls == 6], ix[cls == 6]), 1)
os.makedirs(OUT, exist_ok=True)
np.savez_compressed(f'{OUT}/lidar-{name}.npz', dsm=dsm, gnd=gnd, bld=bld, box=[x0, z0, x1, z1, cell], pts=np.stack([wx, wz, P[:, 2], cls], 1))
g0 = np.nanmedian(gnd); h = dsm - g0
print('ground median', round(float(g0), 2), 'max h', round(float(np.nanmax(h)), 2), file=sys.stderr)
v = np.clip(np.nan_to_num(h, nan=0) / 25, 0, 1)
rgb = np.stack([np.clip(v * 3, 0, 1), np.clip(v * 3 - 1, 0, 1), np.clip(v * 3 - 2, 0, 1)], -1)
im = Image.fromarray((rgb * 255).astype(np.uint8)); sc = max(1, int(round(1 / cell * 2)))
im = im.resize((nx * 2, nz * 2), Image.NEAREST); dr = ImageDraw.Draw(im); k = 2 / cell
for gx in range(int(math.ceil(x0 / 5)) * 5, int(x1) + 1, 5):
    X = (gx - x0) * k; dr.line([(X, 0), (X, im.height)], fill=(0, 90, 160) if gx % 25 else (0, 160, 255), width=1)
for gz in range(int(math.ceil(z0 / 5)) * 5, int(z1) + 1, 5):
    Z = (gz - z0) * k; dr.line([(0, Z), (im.width, Z)], fill=(0, 90, 160) if gz % 25 else (0, 160, 255), width=1)
im.save(f'{OUT}/lidar-{name}.png')
