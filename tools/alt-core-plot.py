# Plot campus.json features in a world box -> PNG (orientation aid). x east, z south (image down = south).
# uv run -q --with pillow python tools/alt-core-plot.py x0,z0,x1,z1 out.png [px_per_m=4]
import json, sys
from PIL import Image, ImageDraw
x0, z0, x1, z1 = map(float, sys.argv[1].split(','))
out = sys.argv[2]; s = float(sys.argv[3]) if len(sys.argv) > 3 else 4
d = json.load(open('data/campus.json'))
W, H = int((x1 - x0) * s), int((z1 - z0) * s)
im = Image.new('RGB', (W, H), (235, 235, 228)); dr = ImageDraw.Draw(im)
P = lambda p: ((p[0] - x0) * s, (p[1] - z0) * s)
near = lambda pts: any(x0 - 20 < p[0] < x1 + 20 and z0 - 20 < p[1] < z1 + 20 for p in pts)
for g in d['grass']:
    pts = g.get('outer') or g.get('points')
    if pts and near(pts): dr.polygon([P(p) for p in pts], fill=(170, 210, 150))
for w in d['water']:
    pts = w.get('outer') or w.get('points')
    if pts and near(pts): dr.polygon([P(p) for p in pts], fill=(150, 190, 230))
for p in d['paths']:
    pts = p.get('points') or p.get('outer') or p.get('pts')
    if not pts or not near(pts): continue
    hw = (p.get('tags') or {}).get('highway', '')
    col = (120, 120, 120) if hw in ('service', 'residential', 'tertiary', 'secondary', 'primary') else (200, 120, 60) if hw == 'steps' else (160, 150, 140)
    dr.line([P(q) for q in pts], fill=col, width=3 if col[0] == 120 else 1)
for b in d['buildings']:
    pts = b['outer']
    if not near(pts): continue
    dr.polygon([P(p) for p in pts], fill=(200, 150, 130), outline=(80, 40, 30))
    cx = sum(p[0] for p in pts) / len(pts); cz = sum(p[1] for p in pts) / len(pts)
    t = (b.get('tags') or {}).get('ref') or (b.get('name') or b['id'])[:14]
    dr.text(P((cx, cz)), f"{t} {b.get('heightLidar', '')}", fill=(0, 0, 0))
step = 20
for gx in range(int(x0 // step * step), int(x1) + 1, step):
    dr.line([P((gx, z0)), P((gx, z1))], fill=(210, 210, 210) if gx % 100 else (150, 150, 255))
    dr.text(P((gx + 1, z0 + 1)), str(gx), fill=(90, 90, 200))
for gz in range(int(z0 // step * step), int(z1) + 1, step):
    dr.line([P((x0, gz)), P((x1, gz))], fill=(210, 210, 210) if gz % 100 else (150, 150, 255))
    dr.text(P((x0 + 1, gz + 1)), str(gz), fill=(90, 90, 200))
im.save(out)
print(out, W, H)
