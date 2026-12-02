# Esri World Imagery ortho crop in the FolkTown world frame (scratch reference only, never commit the imagery).
# usage: uv run -q --with pillow python tools/alt-academic-eng/ortho.py x0 x1 z0 z1 out.jpg [--z 19] [--ppm 4] [--overlay]
#   x/z are world metres (geo.ts projection). Output is north-up, 1 px = 1/ppm m, x right, z down.
#   --overlay draws campus.json footprints (red), paths (yellow) and a 10 m grid with labels every 50 m.
# Tiles are cached in data/raw/alt-academic-eng/tiles/ (gitignored).
import math, os, sys, json, time, urllib.request, io
from PIL import Image, ImageDraw

LAT0, LON0, KX, KZ = 40.42728706, -86.91406754, 84666.5, 111195.1
args = [a for a in sys.argv[1:]]
def opt(name, d):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return type(d)(v)
    return d
Z = opt('--z', 19); PPM = opt('--ppm', 4.0)
OV = '--overlay' in args
if OV: args.remove('--overlay')
x0, x1, z0, z1 = [float(a) for a in args[:4]]; out = args[4]
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CACHE = os.path.join(ROOT, 'data/raw/alt-academic-eng/tiles'); os.makedirs(CACHE, exist_ok=True)

def ll(x, z): return LAT0 - z / KZ, LON0 + x / KX
def tilef(lat, lon):
    n = 2 ** Z
    tx = (lon + 180) / 360 * n
    ty = (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * n
    return tx, ty
def tile(tx, ty):
    p = os.path.join(CACHE, f'{Z}_{tx}_{ty}.jpg')
    if not os.path.exists(p):
        url = f'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{Z}/{ty}/{tx}'
        req = urllib.request.Request(url, headers={'User-Agent': 'FolkTownResearch/0.2 (campus model reference)'})
        for k in range(5):
            try:
                open(p, 'wb').write(urllib.request.urlopen(req, timeout=30).read()); break
            except Exception as e:
                time.sleep(2 ** k)
        time.sleep(0.15)
    return Image.open(p).convert('RGB')

W, H = int((x1 - x0) * PPM), int((z1 - z0) * PPM)
la0, lo0 = ll(x0, z0); la1, lo1 = ll(x1, z1)
tx0, ty0 = tilef(la0, lo0); tx1, ty1 = tilef(la1, lo1)
mos = {}
for tx in range(int(tx0), int(tx1) + 1):
    for ty in range(int(ty0), int(ty1) + 1):
        mos[(tx, ty)] = tile(tx, ty)
bx, by = int(tx0), int(ty0)
big = Image.new('RGB', ((int(tx1) - bx + 1) * 256, (int(ty1) - by + 1) * 256))
for (tx, ty), im in mos.items(): big.paste(im, ((tx - bx) * 256, (ty - by) * 256))
# resample: for each output px compute tile-space px (mercator is locally linear; use affine from corners)
sx = (tx1 - tx0) * 256 / W; sy = (ty1 - ty0) * 256 / H
img = big.transform((W, H), Image.AFFINE, (sx, 0, (tx0 - bx) * 256, 0, sy, (ty0 - by) * 256), resample=Image.BICUBIC)
if OV:
    d = ImageDraw.Draw(img)
    P = lambda x, z: ((x - x0) * PPM, (z - z0) * PPM)
    for gx in range(int(x0 // 10 * 10), int(x1) + 1, 10):
        d.line([P(gx, z0), P(gx, z1)], fill=(255, 255, 255) if gx % 50 == 0 else (120, 120, 120), width=1)
        if gx % 50 == 0: d.text((P(gx, z0)[0] + 2, 2), str(gx), fill=(255, 255, 0))
    for gz in range(int(z0 // 10 * 10), int(z1) + 1, 10):
        d.line([P(x0, gz), P(x1, gz)], fill=(255, 255, 255) if gz % 50 == 0 else (120, 120, 120), width=1)
        if gz % 50 == 0: d.text((2, P(x0, gz)[1] + 2), str(gz), fill=(255, 255, 0))
    cj = json.load(open(os.path.join(ROOT, 'data/campus.json')))
    for p in cj['paths']:
        d.line([P(*q) for q in p['points']], fill=(255, 220, 0), width=1)
    for b in cj['buildings']:
        o = b['outer']; d.line([P(*q) for q in o + o[:1]], fill=(255, 40, 40), width=2)
img.save(out, quality=88)
print(out, W, H)
