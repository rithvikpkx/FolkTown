# Bakes the Memorial Union wall textures (FolkTown high-fidelity-maps, team G2 south-east). Own work, procedural (numpy), no third-party pixels.
# Usage: /usr/local/bin/python3 tools/g2-union-bake.py
# Outputs packages/saltline/public/campus/hotspots/union/
#   brick-pmu.jpg      1024^2 = 3.6 x 3.6 m running bond: 0.2 x 0.0667 m courses, dark brown-red bricks with purple-brown and red-orange
#                      variation (colours read off tour-PMU.jpg / DD02), recessed grey mortar
#   limestone-buff.jpg 512^2 = 2 x 2 m smooth buff Indiana limestone: low-contrast blotches, faint ashlar joints (0.5 m courses, 1 m blocks)
import os
import numpy as np
from PIL import Image, ImageFilter

out = os.path.join(os.path.dirname(__file__), '..', 'packages/saltline/public/campus/hotspots/union')
rng = np.random.default_rng(42)


def noise(n, cells, seed, blur=0):  # tileable value noise via wrap-padded bicubic upsample
    g = np.random.default_rng(seed).random((cells, cells)).astype(np.float32)
    g = np.pad(g, 2, mode='wrap')
    big = Image.fromarray((g * 255).astype(np.uint8)).resize((n * (cells + 4) // cells,) * 2, Image.BICUBIC)
    a = np.asarray(big, dtype=np.float32) / 255.0
    o = n * 2 // cells
    a = a[o:o + n, o:o + n]
    if blur:
        a = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(blur)), dtype=np.float32) / 255.0
    return a


# ---------- brick ----------
N = 1024
PX = N / 3.6                       # px per metre
CH, BL = 3.6 / 54, 3.6 / 18        # course height 0.0667 m (54 courses), brick length 0.2 m (18 per row)
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
y_m, x_m = yy / PX, xx / PX
course = np.floor(y_m / CH).astype(int)
fy = (y_m / CH) % 1.0
xs = x_m / BL + 0.5 * (course % 2)
bidx = np.floor(xs).astype(int) % 18
fx = xs % 1.0
key = course * 31 + bidx
h = (np.sin(key * 12.9898) * 43758.5453) % 1.0
h2 = (np.sin(key * 78.233 + 1.7) * 24634.6345) % 1.0
base = np.array([0.53, 0.27, 0.215])                      # dark brown-red
purple = np.array([0.36, 0.22, 0.2])                      # purple-brown clinkers
redor = np.array([0.62, 0.31, 0.21])                      # red-orange
brick = base * (0.86 + 0.26 * h2)[..., None]
brick = np.where((h < 0.18)[..., None], purple * (0.9 + 0.2 * h2)[..., None], brick)
brick = np.where((h > 0.86)[..., None], redor * (0.9 + 0.15 * h2)[..., None], brick)
grain = 0.88 + 0.24 * noise(N, 96, 3)
fine = 0.94 + 0.12 * rng.random((N, N)).astype(np.float32)
brick = brick * (grain * fine)[..., None]
# soft darkening towards brick edges, mortar recess shadow under each course
edge = np.minimum(np.minimum(fx, 1 - fx) * BL, np.minimum(fy, 1 - fy) * CH)
brick = brick * (0.9 + 0.1 * np.clip(edge / 0.012, 0, 1))[..., None]
mortar = (fy < 0.15) | (fx < 0.05)
mcol = np.array([0.6, 0.585, 0.56]) * (0.92 + 0.12 * noise(N, 64, 5))[..., None]
img = np.where(mortar[..., None], mcol * np.where((fy < 0.15) & (fy > 0.07), 0.82, 1.0)[..., None], brick)
img *= (0.95 + 0.1 * noise(N, 8, 9))[..., None]          # large-scale weathering
Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(f'{out}/brick-pmu.jpg', quality=84)

# ---------- limestone ----------
M = 512
PXs = M / 2.0
yy, xx = np.mgrid[0:M, 0:M].astype(np.float32)
y_m, x_m = yy / PXs, xx / PXs
row = np.floor(y_m / 0.5).astype(int)
bx = x_m + 0.5 * (row % 2)
blk = (row * 7 + np.floor(bx).astype(int) % 2) % 4
ston = np.array([0.84, 0.79, 0.67]) * (0.97 + 0.04 * ((blk * 0.37) % 1.0))[..., None]
ston = ston * (0.95 + 0.07 * noise(M, 12, 21, 2) + 0.03 * noise(M, 48, 22))[..., None]
jy = np.abs(((y_m / 0.5) + 0.5) % 1.0 - 0.5) * 0.5
jx = np.abs((bx + 0.5) % 1.0 - 0.5)
joint = (jy < 0.006) | (jx < 0.006)
ston = np.where(joint[..., None], ston * 0.86, ston)
Image.fromarray((np.clip(ston, 0, 1) * 255).astype(np.uint8)).save(f'{out}/limestone-buff.jpg', quality=88)
print('ok', out)
