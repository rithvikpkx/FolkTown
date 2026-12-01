#!/usr/bin/env python3.12
# g1-core / walc: generated textures for the WALC west plaza (no freely downloadable match for these specific pavers was found).
# Colours sampled from the Apple Maps west frames (data/raw/apple-maps-walc/west-mid.png) and the 2018 Purdue photo
# (reference/purdue-photos/walc-news-plant-wilmeth-now2LO.jpg): rose / tan / brown concrete pavers in running bond,
# light grey broom-finished concrete bands, dark shredded-hardwood mulch.
# Output: packages/saltline/public/campus/hifi/walc/{pavers,pavers-n,concrete,mulch}.jpg
import os, numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '../../../packages/saltline/public/campus/hifi/walc')
os.makedirs(OUT, exist_ok=True)
R = np.random.default_rng(11)

def noise(n, octaves=5, seed=1):
    r = np.random.default_rng(seed); out = np.zeros((n, n), np.float32); amp = 1.0; tot = 0
    for o in range(octaves):
        k = 2 ** (o + 2); g = r.random((k + 1, k + 1)).astype(np.float32)
        g[-1, :] = g[0, :]; g[:, -1] = g[:, 0]
        im = Image.fromarray((g * 255).astype(np.uint8)).resize((n + n // k, n + n // k), Image.BICUBIC)
        out += amp * (np.asarray(im, np.float32)[:n, :n] / 255.0); tot += amp; amp *= 0.55
    return out / tot

def normal_from(hgt, name, k):
    gy, gx = np.gradient(hgt * k)
    n = np.dstack([-gx, -gy, np.ones_like(hgt)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    Image.fromarray(((n * 0.5 + 0.5) * 255).astype(np.uint8)).save(os.path.join(OUT, name), quality=90)

def pavers():
    # 2.4 m tile, 1024 px; pavers 0.30 x 0.15 m, running bond along x (texture u = world x)
    N = 1024; px = N / 2.4; W, H = 0.30, 0.15
    img = np.zeros((N, N, 3), np.float32) + np.array([96, 82, 76], np.float32); hgt = np.zeros((N, N), np.float32)
    # round 2: Apple Maps aerials read the plaza as a light, faintly rosy beige; the 2018 photo's rose cast is low sun
    cols = np.array([[194, 170, 158], [182, 158, 146], [204, 184, 170], [174, 152, 142], [212, 194, 180], [188, 168, 156], [166, 142, 132]], np.float32)
    n1 = noise(N, 6, 5)
    rows = int(round(2.4 / H)); cols_n = int(round(2.4 / W))
    for r in range(rows):
        y0 = int(r * H * px); y1 = int((r + 1) * H * px)
        off = (W / 2 if r % 2 else 0) * px
        for c in range(-1, cols_n + 1):
            x0 = int(c * W * px + off); x1 = int((c + 1) * W * px + off)
            col = cols[R.integers(0, len(cols))] * (0.94 + 0.12 * R.random())
            for xa, xb in ((max(0, x0), min(N, x1)), (max(0, x0 - N), min(N, x1 - N)), (max(0, x0 + N), min(N, x1 + N))):
                if xb - xa <= 0: continue
                g = 3
                ya, yb = y0 + g, y1 - g; xa2, xb2 = xa + (g if xa == x0 or xa == x0 - N or xa == x0 + N else 0), xb - (g if xb in (x1, x1 - N, x1 + N) else 0)
                if yb <= ya or xb2 <= xa2: continue
                img[ya:yb, xa2:xb2] = col * (0.85 + 0.25 * n1[ya:yb, xa2:xb2])[..., None]
                hgt[ya:yb, xa2:xb2] = 1.0
    img *= (0.93 + 0.12 * noise(N, 8, 7))[..., None]
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(os.path.join(OUT, 'pavers.jpg'), quality=84)
    normal_from(np.asarray(Image.fromarray((hgt * 255).astype(np.uint8)).resize((N, N)), np.float32) / 255, 'pavers-n.jpg', 2.5)

def concrete():
    N = 512
    base = np.array([196, 192, 184], np.float32)
    n = noise(N, 7, 9); stripes = np.asarray(Image.fromarray((R.random((N, 8)) * 255).astype(np.uint8)).resize((N, N), Image.BILINEAR), np.float32) / 255
    img = base * (0.88 + 0.12 * n)[..., None] * (0.97 + 0.05 * stripes)[..., None]
    for _ in range(900):
        x, y = R.integers(0, N, 2); img[y, x] *= 0.75
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(os.path.join(OUT, 'concrete.jpg'), quality=84)

def mulch():
    N = 512; img = np.zeros((N, N, 3), np.float32) + np.array([58, 42, 32], np.float32)
    n = noise(N, 7, 13)
    for _ in range(9000):
        x, y = R.integers(0, N, 2); L = R.integers(3, 12); a = R.random() * np.pi
        c = np.array([96, 70, 50], np.float32) * (0.6 + 0.8 * R.random())
        for t in range(L):
            xx = int(x + np.cos(a) * t) % N; yy = int(y + np.sin(a) * t) % N; img[yy, xx] = c
    img *= (0.8 + 0.4 * n)[..., None]
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(os.path.join(OUT, 'mulch.jpg'), quality=82)

pavers(); concrete(); mulch()
print(sorted(os.listdir(OUT)))
