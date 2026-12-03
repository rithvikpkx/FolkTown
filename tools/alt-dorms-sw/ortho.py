"""IndianaMap current orthoimagery (public ArcGIS ImageServer) -> world-frame orthophoto of a bbox.

Usage: uv run --with numpy --with pillow --with pyproj tools/alt-dorms-sw/ortho.py x0 z0 x1 z1 name [mpp=0.15] [--rings]
Writes data/raw/alt-dorms-sw/ortho-<name>.jpg (+ .json {x0,z0,mpp}), north up, 1 px = mpp m. --rings overlays footprints.
"""
import io, json, sys, urllib.parse, urllib.request
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data/raw/alt-dorms-sw"
LAT0, LON0, KX, KZ = 40.42728706, -86.91406754, 84666.5, 111195.1
SRV = "https://di-ingov.img.arcgis.com/arcgis/rest/services/DynamicWebMercator/Indiana_Current_Imagery/ImageServer/exportImage"


def main():
    a = [x for x in sys.argv[1:] if not x.startswith("--")]
    x0, z0, x1, z1 = map(float, a[:4]); name = a[4]; mpp = float(a[5]) if len(a) > 5 else 0.15
    from pyproj import Transformer
    to = Transformer.from_crs(4326, 3857, always_xy=True)
    fr = Transformer.from_crs(3857, 4326, always_xy=True)
    lo0, la1 = LON0 + (x0 - 5) / KX, LAT0 - (z0 - 5) / KZ
    lo1, la0 = LON0 + (x1 + 5) / KX, LAT0 - (z1 + 5) / KZ
    (bx0, by0), (bx1, by1) = to.transform(lo0, la0), to.transform(lo1, la1)
    # mercator metres at this latitude are ~1.315 ground m; request ~mpp ground resolution, tile if big
    gw, gh = (x1 - x0 + 10) / mpp, (z1 - z0 + 10) / mpp
    tiles = int(np.ceil(max(gw, gh) / 3800))
    W, H = int(gw / tiles) + 1, int(gh / tiles) + 1
    mos = Image.new("RGB", (W * tiles, H * tiles))
    for i in range(tiles):
        for j in range(tiles):
            tb = (bx0 + (bx1 - bx0) * i / tiles, by1 - (by1 - by0) * (j + 1) / tiles, bx0 + (bx1 - bx0) * (i + 1) / tiles, by1 - (by1 - by0) * j / tiles)
            q = urllib.parse.urlencode({"bbox": ",".join(map(str, tb)), "bboxSR": 3857, "imageSR": 3857, "size": f"{W},{H}", "format": "jpg", "f": "image"})
            mos.paste(Image.open(io.BytesIO(urllib.request.urlopen(SRV + "?" + q, timeout=120).read())).convert("RGB"), (i * W, j * H))
    src = np.asarray(mos); SH, SW = src.shape[:2]
    OW, OH = int((x1 - x0) / mpp), int((z1 - z0) / mpp)
    gx, gz = np.meshgrid(x0 + (np.arange(OW) + 0.5) * mpp, z0 + (np.arange(OH) + 0.5) * mpp)
    mx, my = to.transform(LON0 + gx / KX, LAT0 - gz / KZ)
    px = ((mx - bx0) / (bx1 - bx0) * SW).astype(int).clip(0, SW - 1)
    py = ((by1 - my) / (by1 - by0) * SH).astype(int).clip(0, SH - 1)
    img = Image.fromarray(src[py, px])
    if "--rings" in sys.argv:
        dr = ImageDraw.Draw(img); P = lambda x, z: ((x - x0) / mpp, (z - z0) / mpp)
        for b in json.loads((ROOT / "data/campus.json").read_text())["buildings"]:
            r = b["outer"]
            if any(x0 < x < x1 and z0 < z < z1 for x, z in r):
                dr.line([P(*p) for p in r + r[:1]], fill=(0, 255, 255), width=1)
        for x in range(int(x0 // 10 * 10), int(x1), 10):
            dr.text(P(x + 0.5, z0 + 1), str(x), fill=(255, 255, 0)) if x % 50 == 0 else None
        for z in range(int(z0 // 10 * 10), int(z1), 10):
            dr.text(P(x0 + 1, z + 0.5), str(z), fill=(255, 255, 0)) if z % 50 == 0 else None
    out = RAW / f"ortho-{name}.jpg"
    img.save(out, quality=90)
    (RAW / f"ortho-{name}.json").write_text(json.dumps({"x0": x0, "z0": z0, "mpp": mpp, "w": OW, "h": OH}))
    print(out, img.size)


if __name__ == "__main__":
    main()
