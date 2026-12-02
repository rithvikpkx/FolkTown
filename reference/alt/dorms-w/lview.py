# LiDAR DSM view: crop, hillshade + height colour (hmin..hmax), GIS rings (magenta), 5 m grid, labels every 25 m.
# usage: uv run -q --with numpy --with pillow python lview.py NAME x0 z0 x1 z1 scale out.png [hmin hmax] [gisKeys,comma]
import sys, os, json, math, numpy as np
from PIL import Image, ImageDraw
D = os.path.join(os.path.dirname(__file__), '../../../data/raw/alt-dorms-w')
name = sys.argv[1]; x0, z0, x1, z1 = map(float, sys.argv[2:6]); sc = float(sys.argv[6]); out = sys.argv[7]
hmin, hmax = (float(sys.argv[8]), float(sys.argv[9])) if len(sys.argv) > 9 else (0, 22)
keys = sys.argv[10].split(',') if len(sys.argv) > 10 else None
Z = np.load(f'{D}/lidar-{name}.npz'); P = Z['pts']
g = P[P[:, 3] == 2]; G = np.median(g[(g[:, 0] > x0) & (g[:, 0] < x1) & (g[:, 1] > z0) & (g[:, 1] < z1), 2]) if len(g) else np.median(g[:, 2])
cell = 0.5; nx, nz = int((x1 - x0) / cell) + 1, int((z1 - z0) / cell) + 1
m = (P[:, 0] >= x0) & (P[:, 0] < x1) & (P[:, 1] >= z0) & (P[:, 1] < z1) & (P[:, 3] != 7)
Q = P[m]; ix = ((Q[:, 0] - x0) / cell).astype(int); iz = ((Q[:, 1] - z0) / cell).astype(int)
dsm = np.full((nz, nx), np.nan); np.fmax.at(dsm, (iz, ix), Q[:, 2] - G)
# fill holes by nearest-ish dilation (max of 3x3), repeated
for _ in range(3):
    pad = np.pad(dsm, 1, constant_values=np.nan); st = np.stack([pad[a:a + nz, b:b + nx] for a in range(3) for b in range(3)])
    with np.errstate(all='ignore'): fill = np.nanmax(st, 0)
    dsm = np.where(np.isnan(dsm), fill, dsm)
h = np.nan_to_num(dsm, nan=0)
gy, gx = np.gradient(h, cell); sh = np.clip(0.6 + (-gx * 0.5 - gy * 0.5) / np.sqrt(1 + gx ** 2 + gy ** 2) * 0.6, 0.2, 1.2)
v = np.clip((h - hmin) / (hmax - hmin), 0, 1)
import colorsys
cmap = np.array([colorsys.hsv_to_rgb(0.7 - 0.7 * t, 0.85, 1) for t in np.linspace(0, 1, 256)])
rgb = cmap[(v * 255).astype(int)] * sh[..., None]; rgb[h < hmin] = 0.15 * sh[h < hmin, None]
im = Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8)).resize((int((x1 - x0) * sc), int((z1 - z0) * sc)), Image.BILINEAR)
dr = ImageDraw.Draw(im)
for gxv in range(int(math.ceil(x0 / 5)) * 5, int(x1) + 1, 5):
    X = (gxv - x0) * sc; dr.line([(X, 0), (X, im.height)], fill=(255, 255, 255) if gxv % 25 == 0 else (90, 90, 90), width=1)
    if gxv % 25 == 0: dr.text((X + 2, 2), str(gxv), fill=(255, 255, 255))
for gzv in range(int(math.ceil(z0 / 5)) * 5, int(z1) + 1, 5):
    Y = (gzv - z0) * sc; dr.line([(0, Y), (im.width, Y)], fill=(255, 255, 255) if gzv % 25 == 0 else (90, 90, 90), width=1)
    if gzv % 25 == 0: dr.text((2, Y + 2), str(gzv), fill=(255, 255, 255))
gis = json.load(open(f'{D}/../../../packages/saltline/src/campus/hotspots/data/alt-dorms-w.json'))['gis']
for k, r in gis.items():
    if keys and k not in keys: continue
    pts = [((x - x0) * sc, (z - z0) * sc) for x, z in r['ring']]; dr.line(pts + [pts[0]], fill=(255, 0, 255), width=1)
im.save(out); print(im.size, 'ground', round(float(G), 2))
