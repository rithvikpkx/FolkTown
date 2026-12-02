"""Indiana 2023 6-inch orthophoto (IndianaMap ImageServer, CC0) -> local-metre ortho + overlay for a box.
usage: uv run --with pillow --with numpy python ortho.py NAME x0 z0 x1 z1 [mpp]
writes data/raw/alt-dorms-w/ortho-NAME.jpg (+ .json) and ortho-NAME-ov.jpg (OSM yellow, GIS magenta, 10 m grid).
Local frame: x = (lon - LON0) * 111320 * cos(LAT0), z = -(lat - LAT0) * 111195.1 (Bell Tower origin)."""
import io, json, math, sys, urllib.parse, urllib.request
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[3]
SVC = "https://di-ingov.img.arcgis.com/arcgis/rest/services/DynamicWebMercator/Indiana_Current_Imagery/ImageServer"
LAT0, LON0 = 40.42728706, -86.91406754
K = 84666.5
name, x0, z0, x1, z1 = sys.argv[1], *map(float, sys.argv[2:6])
mpp = float(sys.argv[6]) if len(sys.argv) > 6 else 0.15
lon0, lon1 = LON0 + x0 / K, LON0 + x1 / K
lat1, lat0 = LAT0 - z0 / 111195.1, LAT0 - z1 / 111195.1
W, H = round((x1 - x0) / mpp), round((z1 - z0) / mpp)
out = ROOT / "data/raw/alt-dorms-w"; out.mkdir(parents=True, exist_ok=True)
q = dict(bbox=f"{lon0},{lat0},{lon1},{lat1}", bboxSR=4326, imageSR=3857, size=f"{min(W, 4000)},{min(H, 4000)}", format="jpg",
         interpolation="RSP_BilinearInterpolation", f="json", bandIds="0,1,2",
         mosaicRule=json.dumps({"mosaicMethod": "esriMosaicLockRaster", "lockRasterIds": [4]}))
meta = json.load(urllib.request.urlopen(f"{SVC}/exportImage?" + urllib.parse.urlencode(q), timeout=300))
raw = urllib.request.urlopen(meta["href"], timeout=300).read()
src = Image.open(io.BytesIO(raw)).convert("RGB"); A = np.asarray(src)
e = meta["extent"]; sw, sh = src.size
# remap: local metre grid -> web mercator -> source pixels
xs = x0 + (np.arange(W) + 0.5) * mpp; zs = z0 + (np.arange(H) + 0.5) * mpp
gx, gz = np.meshgrid(xs, zs)
lon = LON0 + gx / K; lat = LAT0 - gz / 111195.1
R = 6378137.0
mx = np.radians(lon) * R; my = R * np.log(np.tan(np.pi / 4 + np.radians(lat) / 2))
px = ((mx - e["xmin"]) / (e["xmax"] - e["xmin"]) * sw).astype(int).clip(0, sw - 1)
py = ((e["ymax"] - my) / (e["ymax"] - e["ymin"]) * sh).astype(int).clip(0, sh - 1)
img = Image.fromarray(A[py, px])
img.save(out / f"ortho-{name}.jpg", quality=90)
json.dump({"x0": x0, "z0": z0, "mpp": mpp, "w": W, "h": H, "source": "Indiana_2023_SPW_06in IndianaMap CC0"}, open(out / f"ortho-{name}.json", "w"))
P = lambda x, z: ((x - x0) / mpp, (z - z0) / mpp)
ov = img.copy(); d = ImageDraw.Draw(ov)
for gxl in range(int(x0 // 10 * 10), int(x1) + 1, 10):
    d.line([P(gxl, z0), P(gxl, z1)], fill=(255, 255, 255) if gxl % 50 == 0 else (110, 110, 110), width=1)
for gzl in range(int(z0 // 10 * 10), int(z1) + 1, 10):
    d.line([P(x0, gzl), P(x1, gzl)], fill=(255, 255, 255) if gzl % 50 == 0 else (110, 110, 110), width=1)
for gxl in range(int(x0 // 50 * 50), int(x1) + 1, 50):
    for gzl in range(int(z0 // 50 * 50), int(z1) + 1, 50):
        d.text(P(gxl + 0.5, gzl + 0.5), f"{gxl},{gzl}", fill=(255, 255, 255))
camp = json.load(open(ROOT / "data/campus.json"))
for b in camp["buildings"]:
    pts = [P(*p) for p in b["outer"]]
    if any(0 <= p[0] < W and 0 <= p[1] < H for p in pts): d.line(pts + [pts[0]], fill=(255, 230, 0), width=2)
gis = json.load(open(out / "gis.json")) if (out / "gis.json").exists() else {}
for k, v in gis.items():
    pts = [P(*p) for p in v["ring"]]; d.line(pts + [pts[0]], fill=(255, 0, 255), width=1)
ov.save(out / f"ortho-{name}-ov.jpg", quality=85)
print("wrote", W, H, src.size)
