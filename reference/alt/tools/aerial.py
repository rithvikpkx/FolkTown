#!/usr/bin/env python3
"""ESRI World Imagery (reference only, not a game texture) for a world-coord box, rectified to square metres, with a grid.
usage: uv run --with pillow python3 reference/alt/tools/aerial.py x0 z0 x1 z1 pxPerM out.jpg [gridStep]"""
import sys, urllib.request, io, math
from PIL import Image, ImageDraw

x0, z0, x1, z1, ppm = map(float, sys.argv[1:6])
out = sys.argv[6]
step = int(sys.argv[7]) if len(sys.argv) > 7 else 50
lon = lambda x: x / 84666.5 - 86.91406754
lat = lambda z: -z / 111195.1 + 40.42728706
L0, L1, A0, A1 = lon(x0), lon(x1), lat(z1), lat(z0)
W = int((x1 - x0) * ppm)
H = int(W * (A1 - A0) / (L1 - L0))  # keep the degree aspect so ESRI does not pad the box
url = (f"https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/export?bbox={L0:.7f},{A0:.7f},{L1:.7f},{A1:.7f}"
       f"&bboxSR=4326&imageSR=4326&size={W},{H}&format=jpg&f=image")
req = urllib.request.Request(url, headers={'User-Agent': 'FolkTown-research/1.0'})
im = Image.open(io.BytesIO(urllib.request.urlopen(req).read())).convert('RGB')
im = im.resize((W, int((z1 - z0) * ppm)))
d = ImageDraw.Draw(im)
if step:
    for x in range(math.ceil(x0 / step) * step, int(x1) + 1, step):
        X = (x - x0) * ppm
        d.line([(X, 0), (X, im.height)], fill=(255, 255, 0))
        d.text((X + 3, 3), str(x), fill=(255, 255, 0))
    for z in range(math.ceil(z0 / step) * step, int(z1) + 1, step):
        Z = (z - z0) * ppm
        d.line([(0, Z), (im.width, Z)], fill=(255, 255, 0))
        d.text((3, Z + 3), str(z), fill=(255, 255, 0))
im.save(out, quality=88)
print(out, im.size)
