# Builds the Bell Tower textures in packages/saltline/public/campus/hifi/belltower/ from the reference photos.
# run: python3.12 reference/hifi/belltower/make-textures.py
#   brick.jpg / brick-n.jpg : 1.6 m x 1.6 m running-bond tile (8 bricks x 24 courses, 0.2 x 0.0667 m), per-brick colours
#                             sampled from the shaft photo (walk/tex/bell-shaft.jpg, Julian Herzog CC BY 4.0) — the tower's
#                             mix of orange-red and dark grey/blue-black bricks, light buff mortar.
#   ashlar.jpg               : Indiana limestone, 2.4 m x 2.4 m tile, 0.6 m courses / 1.2 m blocks, faint grooves.
#   stone.jpg                : same limestone without joints (bands, cornices, trim).
#   pavers.jpg               : 2.4 m tile of square-ish tumbled concrete pavers (grey / umber / brick red), as in the
#                             time-capsule photo and Street View under the tower.
#   plaque.jpg               : the bronze time-capsule plaque, rectified from Commons "Purdue Bell Tower time capsule" (PD).
import os, numpy as np
from PIL import Image, ImageFilter, ImageDraw
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(H, '..', '..', '..')
OUT = os.path.join(ROOT, 'packages/saltline/public/campus/hifi/belltower'); os.makedirs(OUT, exist_ok=True)
R = np.random.default_rng(7)

def noise(n, octaves=5, seed=1):
    r = np.random.default_rng(seed); acc = np.zeros((n, n), np.float32); amp = 1; tot = 0
    for o in range(octaves):
        s = max(2, n >> (octaves - o + 1)); a = r.random((s, s)).astype(np.float32)
        a = np.array(Image.fromarray((a * 255).astype(np.uint8)).resize((n, n), Image.BICUBIC), np.float32) / 255
        acc += a * amp; tot += amp; amp *= 0.55
    return acc / tot

# ---------------- brick palette from the shaft photo ----------------
ph = np.asarray(Image.open(os.path.join(ROOT, 'packages/saltline/public/campus/walk/tex/bell-shaft.jpg')).convert('RGB'), np.float32)
crop = ph[20:900, 560:800].reshape(-1, 3)
lum = crop.mean(1); crop = crop[(lum > 40) & (lum < 200)]
# drop mortar (light, low saturation) pixels
sat = crop.max(1) - crop.min(1); crop = crop[~((crop.mean(1) > 150) & (sat < 60))]
# the photo is lit by a low warm sun: pull the white balance back toward neutral daylight
wb = np.array([0.86, 0.95, 1.12], np.float32)
samp = np.clip(crop * wb, 0, 255)
# split the photo's brick pixels into the two families (orange-red vs dark grey-blue) by redness, take each family's
# median and spread, and build the palette as 58 % red family / 34 % dark family / 8 % brown in-betweens
red = samp[(samp[:, 0] - samp[:, 2]) > 55]; dark = samp[(samp[:, 0] - samp[:, 2]) < 25]
def fam(a, n):
    m = np.median(a, 0); lum = a.mean(1); k = np.clip(lum / lum.mean(), 0.7, 1.35)
    return np.clip(m[None] * k[R.integers(0, len(k), n), None] + R.standard_normal((n, 3)) * 5, 0, 255)
rm, dm = np.median(red, 0), np.median(dark, 0)
# round 2: the photos read as a fairly uniform red-brown wall; the dark bricks are a minority (~10 %)
pal = np.concatenate([fam(red, 800), fam(dark, 100), np.clip((rm * 0.7 + dm * 0.3) + R.standard_normal((100, 3)) * 8, 0, 255)])
print('brick families red', rm.astype(int), 'dark', dm.astype(int))

def brick():
    N = 1024; px = N / 1.6; img = np.zeros((N, N, 3), np.float32); hgt = np.zeros((N, N), np.float32)
    mort = np.array([196, 186, 168], np.float32); img[:] = mort
    n1 = noise(N, 6, 3)
    ch, bw, mj = 1.6 / 24, 0.2, 0.0095
    for row in range(24):
        y0 = row * ch; off = (row % 2) * bw / 2
        for k in range(-1, 9):
            x0 = k * bw + off
            # per brick: pick a photo-sampled colour; ~38% of the tower's bricks are the dark grey-blue ones
            c = pal[R.integers(0, len(pal))].copy()
            c *= 0.92 + 0.16 * R.random()
            ys, ye = int((y0 + mj / 2) * px), int((y0 + ch - mj / 2) * px)
            for xx0, xx1 in [(x0 + mj / 2, x0 + bw - mj / 2)]:
                xs, xe = int(xx0 * px), int(xx1 * px)
                for wrap in (0, N, -N):
                    a, b = max(0, xs + wrap), min(N, xe + wrap)
                    if a >= b: continue
                    sub = n1[ys:ye, a:b, None]
                    img[ys:ye, a:b] = c * (0.86 + 0.28 * sub)
                    hgt[ys:ye, a:b] = 1
    # speckle
    img *= (0.94 + 0.12 * noise(N, 7, 9))[..., None]
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(os.path.join(OUT, 'brick.jpg'), quality=86)
    normal_from(hgt, 'brick-n.jpg', 2.5)

def normal_from(hgt, name, k):
    h = np.array(Image.fromarray((hgt * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.5)), np.float32) / 255
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    n = np.stack([-gx, gy, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    Image.fromarray(((n * 0.5 + 0.5) * 255).astype(np.uint8)).save(os.path.join(OUT, name), quality=90)

def limestone(joints):
    N = 1024; px = N / 2.4
    base = np.array([226, 220, 204], np.float32)
    n1, n2 = noise(N, 6, 11), noise(N, 8, 12)
    img = base * (0.9 + 0.14 * n1[..., None]) * (0.96 + 0.06 * n2[..., None])
    # fossil-hash fleck typical of Indiana limestone
    fl = R.random((N, N)) > 0.996; img[fl] *= 0.86
    if joints:
        d = ImageDraw.Draw(m := Image.new('L', (N, N), 0))
        for r in range(4):
            y = int(r * 0.6 * px); d.line([(0, y), (N, y)], fill=255, width=3)
            off = (r % 2) * 0.6
            for k in range(3):
                x = int(((k * 1.2 + off) % 2.4) * px); d.line([(x, y), (x, int(y + 0.6 * px))], fill=255, width=3)
        m = np.asarray(m.filter(ImageFilter.GaussianBlur(1.2)), np.float32)[..., None] / 255
        img = img * (1 - 0.35 * m)
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(os.path.join(OUT, 'ashlar.jpg' if joints else 'stone.jpg'), quality=85)

def rusticated():
    # base piers: horizontal V-channel rustication every 0.6 m (deep shadow under each course, light lip above), faint
    # vertical joints every 1.2 m staggered; 2.4 m tile.  + normal map from the channel profile.
    N = 1024; px = N / 2.4
    base = np.array([222, 216, 200], np.float32)
    n1, n2 = noise(N, 6, 31), noise(N, 8, 32)
    img = base * (0.9 + 0.14 * n1[..., None]) * (0.96 + 0.06 * n2[..., None])
    fl = R.random((N, N)) > 0.996; img[fl] *= 0.86
    yy = (np.arange(N) / px) % 0.6  # metres into the course (0 = top joint)
    cw = 0.045  # half-width of the channel (m)
    dist = np.minimum(yy, 0.6 - yy)  # distance to the nearest joint
    prof = np.clip(1 - dist / cw, 0, 1)  # 1 at the joint, 0 outside the channel
    hgt = np.tile((1 - prof)[:, None], (1, N)).astype(np.float32)
    shade = np.ones(N, np.float32)
    shade[(yy < cw)] = 0.62  # upper face of the channel (looks down, in shadow)
    shade[(yy > 0.6 - cw)] = 1.08  # lower lip (catches light)
    shade[(dist < 0.008)] = 0.45
    img *= shade[:, None, None]
    d = ImageDraw.Draw(m := Image.new('L', (N, N), 0))
    for r in range(4):
        y = int(r * 0.6 * px); off = (r % 2) * 0.6
        for k in range(3):
            x = int(((k * 1.2 + off) % 2.4) * px); d.line([(x, y), (x, int(y + 0.6 * px))], fill=255, width=3)
    m = np.asarray(m.filter(ImageFilter.GaussianBlur(1.2)), np.float32)[..., None] / 255
    img = img * (1 - 0.3 * m)
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(os.path.join(OUT, 'ashlar-rust.jpg'), quality=85)
    normal_from(hgt, 'ashlar-rust-n.jpg', 4)

def pavers():
    N = 1024; px = N / 2.4; s = 0.2
    img = np.zeros((N, N, 3), np.float32) + np.array([70, 66, 60], np.float32); hgt = np.zeros((N, N), np.float32)
    # round 2: grey / tan tumbled concrete cobbles (Street View under the tower), no red
    cols = np.array([[138, 134, 126], [122, 118, 112], [150, 140, 124], [112, 110, 106], [160, 152, 138], [128, 120, 108]], np.float32)
    n1 = noise(N, 6, 21)
    yy, xx = np.mgrid[0:int(s * px), 0:int(s * px)].astype(np.float32); c0 = s * px / 2
    # rounded-square stone mask
    d = np.maximum(np.abs(xx - c0), np.abs(yy - c0)) ** 4 + 0 * xx
    rr = ((np.abs(xx - c0) / (c0 - 3)) ** 6 + (np.abs(yy - c0) / (c0 - 3)) ** 6) ** (1 / 6)
    mask = np.clip((1 - rr) * 12, 0, 1)
    k = int(s * px)
    for r in range(12):
        for c in range(12):
            col = cols[R.integers(0, len(cols))] * (0.85 + 0.3 * R.random())
            y, x = r * k, c * k
            sub = img[y:y + k, x:x + k]
            sh = (0.8 + 0.25 * n1[y:y + k, x:x + k])[..., None]
            sub[:] = sub * (1 - mask[..., None]) + col * sh * mask[..., None]
            hgt[y:y + k, x:x + k] = mask
    img *= (0.92 + 0.14 * noise(N, 8, 23))[..., None]
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(os.path.join(OUT, 'pavers.jpg'), quality=85)
    normal_from(hgt, 'pavers-n.jpg', 3)

def plaque():
    im = Image.open(os.path.join(H, 'commons-timecapsule-pd.jpg')).convert('RGB')
    # the plaque's ellipse in the (oblique) photo: centre (384, 334), semi-axes ~ (300, 256); scale y to make it circular
    cx, cy, ax, ay = 384, 336, 302, 258
    box = im.crop((cx - ax, cy - ay, cx + ax, cy + ay)).resize((512, 512), Image.LANCZOS)
    # warm it slightly and mask outside the disc to bronze edge colour
    a = np.asarray(box, np.float32); yy, xx = np.mgrid[0:512, 0:512]; r = np.hypot(xx - 256, yy - 256) / 256
    edge = np.array([150, 112, 60], np.float32); a[r > 0.985] = edge
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(os.path.join(OUT, 'plaque.jpg'), quality=85)

brick(); limestone(True); limestone(False); rusticated(); pavers(); plaque()
print(sorted(os.listdir(OUT)))
