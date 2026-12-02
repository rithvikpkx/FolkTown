# Bell Tower shaft brick, v3 (dorms-sw hero pass). Builds packages/saltline/public/campus/hifi/belltower/brick-diaper.jpg
# (+ -n.jpg normal map) from the full-resolution Julian Herzog photos (Commons, CC BY 4.0):
#   reference/hifi/belltower/commons-herzog-2016-01-2400.jpg (actually the 3740 x 5603 original)
# What the full-res photo shows: running bond in a ~60/40 mix of orange-red and blue-black/grey bricks with buff mortar,
# the dark bricks gathering into a large diamond (diaper) lattice; diamonds ~1.45 m wide x ~1.15 m tall. Tile here:
# 3.2 m x 3.2 m = 16 bricks x 48 courses (0.2 x 0.0667 m), lattice period 1.6 m x 1.0667 m (2 x 3 diamonds per tile),
# so a diagonal steps half a brick per course, exactly as a raked running-bond diagonal does.
# run: /tmp/dsw-venv/bin/python reference/hifi/belltower/make-brick-diaper.py   (needs numpy + Pillow)
import os, numpy as np
from PIL import Image, ImageFilter
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(H, '..', '..', '..')
OUT = os.path.join(ROOT, 'packages/saltline/public/campus/hifi/belltower')
R = np.random.default_rng(21)

ph = Image.open(os.path.join(H, 'commons-herzog-2016-01-2400.jpg')).convert('RGB')
s = ph.size[0] / 667
# lit (west-facing) shaft face between the two lower visible bands, left of the slot
crop = np.asarray(ph.crop((int(256 * s), int(700 * s), int(292 * s), int(830 * s))), np.float32).reshape(-1, 3)
lum = crop.mean(1); sat = crop.max(1) - crop.min(1)
crop = crop[(lum > 30) & ~((lum > 150) & (sat < 70))]
wb = np.array([0.84, 0.95, 1.16], np.float32)  # golden-hour sun -> neutral daylight
samp = np.clip(crop * wb, 0, 255)
redness = samp[:, 0] - samp[:, 2]
red, dark = samp[redness > 55], samp[redness < 30]
rm, dm = np.median(red, 0), np.median(dark, 0)
print('red', rm.astype(int), len(red), 'dark', dm.astype(int), len(dark))

def pick(fam, m):
    c = fam[R.integers(0, len(fam))]
    return np.clip(m * 0.55 + c * 0.45, 0, 255)

N = 2048; T = 3.2; px = N / T
ch, bw, mj = T / 48, 0.2, 0.0105
mort = np.array([188, 178, 160], np.float32)
img = np.zeros((N, N, 3), np.float32) + mort; hgt = np.zeros((N, N), np.float32)
yy, xx = np.mgrid[0:N, 0:N]
n1 = np.asarray(Image.fromarray((R.random((N // 8, N // 8)) * 255).astype(np.uint8)).resize((N, N), Image.BICUBIC), np.float32) / 255
grain = R.random((N, N)).astype(np.float32)
PX, PY = 1.6, 1.6 / 1.5  # lattice period (m)
for row in range(48):
    y0 = row * ch; off = (row % 2) * bw / 2
    for k in range(-1, 17):
        x0 = k * bw + off
        cx, cy = (x0 + bw / 2) % T, y0 + ch / 2
        # distance (in lattice cells) of the brick centre to the nearest diamond edge
        u, v = cx / PX, cy / PY
        d = min(abs(((u + v) % 1) - 0.5), abs(((u - v) % 1) - 0.5))
        onLine = d > 0.5 - 0.13
        dk = onLine or R.random() < 0.16
        c = pick(dark, dm) if dk else pick(red, rm)
        if onLine: c = c * 0.55
        c = c * (0.9 + 0.2 * R.random())
        ys, ye = int((y0 + mj / 2) * px), int((y0 + ch - mj / 2) * px)
        xs, xe = int((x0 + mj / 2) * px), int((x0 + bw - mj / 2) * px)
        for wrap in (0, N, -N):
            a, b = max(0, xs + wrap), min(N, xe + wrap)
            if a >= b: continue
            sub = n1[ys:ye, a:b, None] * 0.6 + grain[ys:ye, a:b, None] * 0.4
            img[ys:ye, a:b] = c * (0.84 + 0.3 * sub)
            hgt[ys:ye, a:b] = 1
img *= (0.95 + 0.1 * grain[..., None])
Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(os.path.join(OUT, 'brick-diaper.jpg'), quality=80)
h = np.array(Image.fromarray((hgt * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6)), np.float32) / 255
gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 2.5; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 2.5
n = np.stack([-gx, gy, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
Image.fromarray(((n * 0.5 + 0.5) * 255).astype(np.uint8)).resize((1024, 1024), Image.BILINEAR).save(os.path.join(OUT, 'brick-diaper-n.jpg'), quality=88)
print('ok')
