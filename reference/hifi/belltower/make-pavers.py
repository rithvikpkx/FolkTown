# Bell Tower plaza pavers (alt/dorms-sw round 7): tumbled concrete pavers, 0.2 x 0.1 m, 90-degree herringbone, mixed
# red-brown / brown / charcoal like the time-capsule photo (commons-timecapsule-pd.jpg, Public Domain) and the plaza
# photos. One texture tile = 2.4 x 2.4 m (the module maps uv = metres / 2.4), seamless.
# Run: uv run --with pillow --with numpy python reference/hifi/belltower/make-pavers.py
import numpy as np
from PIL import Image, ImageFilter
from pathlib import Path

N = 1024            # px per 2.4 m tile
U = 24              # paver width units (0.1 m) per tile
px = N / U          # px per unit
rng = np.random.default_rng(1994)
OUT = Path(__file__).resolve().parents[3] / 'packages/saltline/public/campus/hifi/belltower'

# herringbone: H brick (2x1 units) at (k-2m, k+2m), V brick (1x2) at (k-2m, k+1+2m); lattice periods (1,1), (-2,2)
ids = -np.ones((N, N), np.int32)
edge = np.zeros((N, N), np.float32)  # distance to the paver edge in px
bricks = []
for m in range(-20, 21):
    for k in range(-60, 61):
        for kind, (x, y, w, h) in (('H', (k - 2 * m, k + 2 * m, 2, 1)), ('V', (k - 2 * m, k + 1 + 2 * m, 1, 2))):
            if x + w <= 0 or y + h <= 0 or x >= U or y >= U:
                continue
            bricks.append((x, y, w, h))
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32) + 0.5
pal = np.array([[108, 60, 50], [96, 64, 56], [74, 68, 66], [122, 70, 58], [86, 54, 48], [84, 76, 72]], np.float32)
wts = np.array([0.26, 0.2, 0.2, 0.12, 0.14, 0.08])
col = np.zeros((N, N, 3), np.float32)
seen = set()
for i, (x, y, w, h) in enumerate(bricks):
    # wrap into the tile so the texture repeats
    for ox in (-U, 0, U):
        for oy in (-U, 0, U):
            x0, y0 = (x + ox) * px, (y + oy) * px
            x1, y1 = x0 + w * px, y0 + h * px
            if x1 <= 0 or y1 <= 0 or x0 >= N or y0 >= N:
                continue
            key = ((x % U), (y % U), w)
            if key not in seen:
                seen.add(key)
            a, b = int(max(0, np.floor(x0))), int(min(N, np.ceil(x1)))
            c, d = int(max(0, np.floor(y0))), int(min(N, np.ceil(y1)))
            sx, sy = xx[c:d, a:b], yy[c:d, a:b]
            dist = np.minimum.reduce([sx - x0, x1 - sx, sy - y0, y1 - sy])
            hue = hash(key) % 100003
            r2 = np.random.default_rng(hue)
            base = pal[r2.choice(len(pal), p=wts)] * (0.88 + 0.24 * r2.random())
            msk = dist > edge[c:d, a:b]
            edge[c:d, a:b][msk] = dist[msk]
            col[c:d, a:b][msk] = base
# tumbled bevel: darken + lower the outer ~2.2 px (0.5 cm), dark sandy joint
bev = np.clip(edge / 7.0, 0, 1)
joint = edge < 1.6
noise = rng.normal(0, 1, (N, N)).astype(np.float32)
blur = np.array(Image.fromarray(((noise * 40) + 128).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3)), np.float32) / 128 - 1
rgb = col * (0.72 + 0.28 * bev[..., None]) * (1 + 0.07 * noise[..., None] + 0.16 * blur[..., None])
rgb[joint] = np.array([66, 60, 54], np.float32) * (1 + 0.1 * noise[joint][:, None])
Image.fromarray(rgb.clip(0, 255).astype(np.uint8)).save(OUT / 'pavers-brick.jpg', quality=88)
# normal map from a height field (bevelled tops, joints low, slight pitting)
hgt = np.sqrt(bev) * 1.0 + 0.04 * blur - 0.25 * joint
gy, gx = np.gradient(np.array(Image.fromarray((hgt * 255 / max(hgt.max(), 1e-3)).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8)), np.float32) / 255)
s = 6.0
nx, ny, nz = -gx * s, gy * s, np.ones_like(gx)
ln = np.sqrt(nx * nx + ny * ny + nz * nz)
nm = np.stack([nx / ln, ny / ln, nz / ln], -1) * 0.5 + 0.5
Image.fromarray((nm * 255).astype(np.uint8)).save(OUT / 'pavers-brick-n.jpg', quality=90)
print('bricks', len(bricks), 'uncovered px', int((edge == 0).sum()))
