# Download Indiana Current Orthophotography (IGIO, CC0, 6-inch) for the Purdue Airport bbox and mosaic it.
# Output: data/raw/alt-airport/ortho/mosaic.jpg (equirectangular in lon/lat, so world x/z are linear in pixels)
#         data/raw/alt-airport/ortho/meta.json  { lon0, lat0, lon1, lat1, w, h, x0, z0, x1, z1 } (world metres, Bell Tower origin)
# Usage: uv run --with pillow --with requests python tools/alt-airport-ortho.py [mpp]
import json, math, os, sys, io, time
import requests
from PIL import Image

LAT0, LON0 = 40.42728706, -86.91406754  # geo.ts projection
KX = 84666.5; KZ = 111195.1
mpp = float(sys.argv[1]) if len(sys.argv) > 1 else 0.3
lon0, lon1, lat0, lat1 = [float(v) for v in (sys.argv[2] if len(sys.argv) > 2 else '-86.957,-86.915,40.400,40.422').split(',')]
T = 2000
# The server forces square pixels in degrees (it grows the lat extent otherwise), so each tile is requested at
# w x (w * dlat/dlon) px and stretched to w x h when mosaicked.
# whole tiles only (the server keeps the aspect of a short tile wrong): grow the bbox east/south to a multiple of T
W = math.ceil((lon1 - lon0) * KX / mpp / T) * T; H = math.ceil((lat1 - lat0) * KZ / mpp / T) * T
lon1 = lon0 + W * mpp / KX; lat0 = lat1 - H * mpp / KZ
tag = sys.argv[3] if len(sys.argv) > 3 else str(mpp)
out = os.path.join(os.path.dirname(__file__), '..', 'data/raw/alt-airport/ortho'); os.makedirs(out, exist_ok=True)
URL = 'https://di-ingov.img.arcgis.com/arcgis/rest/services/DynamicWebMercator/Indiana_Current_Imagery/ImageServer/exportImage'
mos = Image.new('RGB', (W, H))
for ty in range(0, H, T):
    for tx in range(0, W, T):
        w, h = min(T, W - tx), min(T, H - ty)
        a0 = lon0 + (lon1 - lon0) * tx / W; a1 = lon0 + (lon1 - lon0) * (tx + w) / W
        b1 = lat1 - (lat1 - lat0) * ty / H; b0 = lat1 - (lat1 - lat0) * (ty + h) / H
        fn = os.path.join(out, f't_{tag}_{tx}_{ty}.jpg')
        if not os.path.exists(fn):
            p = dict(bbox=f'{a0},{b0},{a1},{b1}', bboxSR=4326, imageSR=4326, size=f'{w},{round(h * (b1 - b0) / (a1 - a0) / (h / w))}', format='jpg', compressionQuality=88, f='image', interpolation='RSP_BilinearInterpolation')
            for k in range(6):
                try: r = requests.get(URL, params=p, timeout=300)
                except Exception as e: print('retry', e, flush=True); time.sleep(5 * (k + 1)); continue
                if r.ok and r.headers.get('content-type', '').startswith('image'): open(fn, 'wb').write(r.content); break
                time.sleep(3 * (k + 1))
        mos.paste(Image.open(fn).convert('RGB').resize((w, h)), (tx, ty))
        print('tile', tx, ty, flush=True)
mos.save(os.path.join(out, f'mosaic_{tag}.jpg'), quality=90)
wx = lambda lon: (lon - LON0) * KX; wz = lambda lat: -(lat - LAT0) * KZ
json.dump(dict(lon0=lon0, lat0=lat0, lon1=lon1, lat1=lat1, w=W, h=H, x0=wx(lon0), x1=wx(lon1), z0=wz(lat1), z1=wz(lat0), mpp=mpp), open(os.path.join(out, f'meta_{tag}.json'), 'w'), indent=1)
print('done', W, H)
