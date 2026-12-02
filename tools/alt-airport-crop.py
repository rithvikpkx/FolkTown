# Crop the IGIO ortho tiles (tools/alt-airport-ortho.py output) to a world-metre box.
# Usage: uv run --with pillow python tools/alt-airport-crop.py TAG x0 z0 x1 z1 out.jpg [maxpx] [grid]
#   grid > 0 draws a world-coordinate grid every `grid` metres with labels (for measuring).
import json, math, os, sys
from PIL import Image, ImageDraw
LAT0, LON0 = 40.42728706, -86.91406754
KX = 84666.5; KZ = 111195.1
tag = sys.argv[1]; x0, z0, x1, z1 = map(float, sys.argv[2:6]); out = sys.argv[6]
maxpx = int(sys.argv[7]) if len(sys.argv) > 7 else 1600; grid = float(sys.argv[8]) if len(sys.argv) > 8 else 0
D = os.path.join(os.path.dirname(__file__), '..', 'data/raw/alt-airport/ortho')
ARGS = {'air03': (0.3, '-86.952,-86.918,40.403,40.418')}
mpp, bb = ARGS[tag]
lon0, lon1, lat0, lat1 = map(float, bb.split(',')); T = 2000
W = math.ceil((lon1 - lon0) * KX / mpp / T) * T; H = math.ceil((lat1 - lat0) * KZ / mpp / T) * T
lon1 = lon0 + W * mpp / KX; lat0 = lat1 - H * mpp / KZ
wx0 = (lon0 - LON0) * KX; wz0 = -(lat1 - LAT0) * KZ; sx = W / ((lon1 - lon0) * KX); sz = H / ((lat1 - lat0) * KZ)
px0, py0, px1, py1 = int((x0 - wx0) * sx), int((z0 - wz0) * sz), int((x1 - wx0) * sx), int((z1 - wz0) * sz)
im = Image.new('RGB', (px1 - px0, py1 - py0), (40, 0, 40))
for ty in range(0, H, T):
    for tx in range(0, W, T):
        if tx + T < px0 or tx > px1 or ty + T < py0 or ty > py1: continue
        fn = os.path.join(D, f't_{tag}_{tx}_{ty}.jpg')
        if os.path.exists(fn): im.paste(Image.open(fn).convert('RGB').resize((T, T)), (tx - px0, ty - py0))
k = min(1, maxpx / max(im.size)); im = im.resize((max(1, int(im.size[0] * k)), max(1, int(im.size[1] * k))), Image.LANCZOS)
if grid > 0:
    dr = ImageDraw.Draw(im); f = im.size[0] / (x1 - x0)
    g = math.ceil(x0 / grid) * grid
    while g < x1: X = (g - x0) * f; dr.line([(X, 0), (X, im.size[1])], fill=(255, 0, 255), width=1); dr.text((X + 2, 2), str(int(g)), fill=(255, 255, 0)); g += grid
    g = math.ceil(z0 / grid) * grid
    while g < z1: Y = (g - z0) * f; dr.line([(0, Y), (im.size[0], Y)], fill=(0, 255, 255), width=1); dr.text((2, Y + 2), str(int(g)), fill=(255, 255, 0)); g += grid
if os.environ.get('OVL'):
    A = json.load(open(os.path.join(os.path.dirname(__file__), '..', 'packages/saltline/src/campus/hotspots/data/airport.json')))
    dr = ImageDraw.Draw(im); f = im.size[0] / (x1 - x0); P = lambda q: ((q[0] - x0) * f, (q[1] - z0) * f)
    for k, c in (('runways', (255, 0, 0)), ('taxiways', (255, 128, 0)), ('aprons', (0, 0, 255)), ('buildings', (255, 0, 255)), ('fences', (0, 255, 0)), ('roads', (255, 255, 255))):
        for w in A[k]: dr.line([P(q) for q in w['pts']], fill=c, width=2)
    for q in A['holds']: X, Y = P(q); dr.ellipse([X - 4, Y - 4, X + 4, Y + 4], outline=(255, 0, 0), width=2)
im.save(out, quality=88); print(out, im.size, 'px/m', im.size[0] / (x1 - x0))
