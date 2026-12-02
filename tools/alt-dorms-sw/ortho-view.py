# Annotated ortho view: crop an ortho-*.jpg to a world bbox, overlay OSM building outlines (red), paths (yellow),
# trees (green dots) and a labelled grid. Usage:
#   uv run -q --with pillow tools/alt-dorms-sw/ortho-view.py hill x0 z0 x1 z1 out.png [grid=10] [scale=1]
import json, sys
from PIL import Image, ImageDraw

key, x0, z0, x1, z1, out = sys.argv[1], *map(float, sys.argv[2:6]), sys.argv[6]
grid = float(sys.argv[7]) if len(sys.argv) > 7 else 10
scale = float(sys.argv[8]) if len(sys.argv) > 8 else 1
D = 'data/raw/alt-dorms-sw/'
meta = json.load(open(D + f'ortho-{key}.json'))
im = Image.open(D + f'ortho-{key}.jpg').convert('RGB')
m = meta['mpp']
px = lambda x, z: ((x - meta['x0']) / m, (z - meta['z0']) / m)
a, b = px(x0, z0), px(x1, z1)
im = im.crop((int(a[0]), int(a[1]), int(b[0]), int(b[1])))
W, H = im.size
im = im.resize((int(W * scale), int(H * scale)))
d = ImageDraw.Draw(im)
P = lambda x, z: ((x - x0) / m * scale, (z - z0) / m * scale)
F = json.load(open(D + 'osm-features.json'))
for k, col in (('buildings', (255, 40, 40)), ('parts', (255, 140, 0)), ('ways', (255, 255, 0))):
    for it in F.get(k, []):
        r = it.get('outer') or []
        if len(r) < 2:
            continue
        t = it['tags']
        if k == 'ways' and not any(q in t for q in ('highway', 'footway', 'leisure', 'amenity', 'barrier', 'sport')):
            continue
        d.line([P(*p) for p in r], fill=col, width=1)
for it in F.get('nodes', []):
    t = it['tags']
    if not (x0 <= it['x'] <= x1 and z0 <= it['z'] <= z1):
        continue
    q = P(it['x'], it['z'])
    if t.get('natural') == 'tree':
        d.ellipse((q[0] - 2, q[1] - 2, q[0] + 2, q[1] + 2), outline=(0, 255, 0))
    elif t.get('entrance') or t.get('amenity'):
        d.rectangle((q[0] - 2, q[1] - 2, q[0] + 2, q[1] + 2), outline=(0, 200, 255))
import math
gx = math.ceil(x0 / grid) * grid
while gx < x1:
    q = P(gx, z0); d.line([q, P(gx, z1)], fill=(255, 255, 255), width=1); d.text((q[0] + 2, 2), f'{gx:.0f}', fill=(255, 255, 255)); gx += grid
gz = math.ceil(z0 / grid) * grid
while gz < z1:
    q = P(x0, gz); d.line([q, P(x1, gz)], fill=(255, 255, 255), width=1); d.text((2, q[1] + 2), f'{gz:.0f}', fill=(255, 255, 255)); gz += grid
im.save(out)
print(out, im.size)
