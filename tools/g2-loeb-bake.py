# Bakes the Loeb Fountain textures (FolkTown high-fidelity-maps, team G2 south-east) from ambientCG CC0 granite scans.
# Usage: /usr/local/bin/python3 tools/g2-loeb-bake.py <dir with GraniteNNNX/GraniteNNNX_1K-JPG_Color.jpg folders>
# Outputs packages/saltline/public/campus/hifi/loeb-fountain/{basin-floor,bollard,ring-granite,cap}.jpg
#   basin-floor.jpg  1024^2 polar design for the r = 0..5.6 m basin disc (tour-Loeb.jpg + Google top-down: warm red brick in radial courses, tan dividers, tan border band)
#   bollard.jpg      1024x320 wrap-around for the 0.42 m granite bollards (light grey-pink banded granite with thin dark seams, as in the tour photo)
#   ring-granite.jpg 512^2 tile: the pink-grey granite pavers round the bollards
#   cap.jpg          256^2 tile: the buff limestone caps
import sys, os, math
import numpy as np
from PIL import Image, ImageFilter

src = sys.argv[1] if len(sys.argv) > 1 else '/tmp/g2acg'
out = os.path.join(os.path.dirname(__file__), '..', 'packages/saltline/public/campus/hifi/loeb-fountain')
os.makedirs(out, exist_ok=True)
L = lambda n: np.asarray(Image.open(f'{src}/{n}/{n}_1K-JPG_Color.jpg').convert('RGB'), dtype=np.float32) / 255.0
red, tan, pink, brown, grey = L('Granite006A'), L('Granite007A'), L('Granite001A'), L('Granite004A'), L('Granite002A')
rng = np.random.default_rng(7)

def save(a, name, q=86):
    Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(f'{out}/{name}', quality=q)

# ---- basin floor: polar sunburst ----
N = 1024
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
R = 5.6  # metres at the texture edge (disc radius drawn 5.4 + margin)
x = (xx + 0.5) / N * 2 * R - R; z = (yy + 0.5) / N * 2 * R - R
r = np.hypot(x, z); th = np.arctan2(z, x)
# warm red brick in concentric stretcher courses (0.105 m) with staggered radial joints (bricks 0.215 m), per-brick tint, granite grain
course = np.floor((r - 1.0) / 0.105); fr = ((r - 1.0) / 0.105) % 1.0
arc = (th + math.pi) * r / 0.215 + 0.5 * (course % 2); bi = np.floor(arc); ft = arc % 1.0
hsh = np.modf(np.sin(course * 12.9898 + bi * 78.233) * 43758.5453)[0]; hsh = np.abs(hsh)
grain = pink.mean(2, keepdims=True); grain = 0.82 + 0.36 * (grain - grain.min()) / (np.ptp(grain) + 1e-6)
brick = np.array([0.66, 0.31, 0.22]) * (0.82 + 0.32 * hsh)[..., None] * grain
brick = brick * (1 - 0.25 * (hsh > 0.86))[..., None] + np.array([0.12, 0.03, 0.0]) * (hsh < 0.12)[..., None]
mortar = (fr < 0.1) | (ft < 0.05)
floor = np.where(mortar[..., None], np.array([0.62, 0.57, 0.5]), brick)
# tan radial dividers every 1/8 turn from r 1.0 to 5.0 and tan rings
ang = (th + math.pi) / (2 * math.pi) * 8; d_line = np.abs(ang - np.round(ang)) * (2 * math.pi / 8) * r
line = (d_line < 0.07) & (r > 1.0) & (r < 5.0)
floor = np.where(line[..., None], tan * 1.05, floor)
for rr in (1.0, 5.0):
    floor = np.where((np.abs(r - rr) < 0.07)[..., None], tan * 1.05, floor)
floor = np.where((r >= 5.0)[..., None], tan * np.array([1.0, 0.92, 0.85]), floor)  # border band
floor = np.where((r < 1.0)[..., None], grey * 0.55, floor)  # nozzle plate
# jet holes ring on the nozzle plate
for k in range(12):
    a = k / 12 * 2 * math.pi; hx, hz = 0.6 * math.cos(a), 0.6 * math.sin(a)
    floor = np.where((np.hypot(x - hx, z - hz) < 0.05)[..., None], 0.08, floor)
# wet darkening, slightly stronger towards the centre
floor *= (0.86 + 0.08 * np.clip(r / 5.0, 0, 1))[..., None]
save(floor, 'basin-floor.jpg')

# ---- bollard: banded granite as in the tour photo: light grey ground with pink folded bands and thin dark seams (u around, v up; seamless in u) ----
W, H = 1024, 320
def pnoise(gh, gw, seed):  # value noise, periodic in u (wrap-padded before the bicubic upsample)
    g = np.random.default_rng(seed).random((gh, gw)).astype(np.float32)
    g = np.concatenate([g[:, -2:], g, g[:, :2]], 1)
    big = np.asarray(Image.fromarray((g * 255).astype(np.uint8)).resize((W * (gw + 4) // gw, H), Image.BICUBIC), dtype=np.float32) / 255.0
    o = W * 2 // gw
    return big[:, o:o + W]
v = np.mgrid[0:H, 0:W][0].astype(np.float32) / H; u = np.mgrid[0:H, 0:W][1].astype(np.float32) / W
w1, w2, w3 = pnoise(4, 6, 11), pnoise(10, 16, 12), pnoise(40, 64, 13)
t = v * 3.4 + 0.45 * np.sin(u * 2 * math.pi * 2 + 1.3) + 1.3 * (w1 - 0.5) + 0.35 * (w2 - 0.5)
band = 0.5 + 0.5 * np.sin(t * 2 * math.pi)
fine = 0.5 + 0.5 * np.sin((t * 4.0 + 0.6 * (w2 - 0.5)) * 2 * math.pi)
rs = lambda a: np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize((W, H)), dtype=np.float32) / 255.0
charcoal = rs(grey) * np.array([0.78, 0.74, 0.74]); rust = rs(pink) * np.array([0.98, 0.8, 0.78]); rose = rs(grey) * np.array([0.42, 0.4, 0.42])
m1 = 0.7 * np.clip((band - 0.4) * 1.6, 0, 1)[..., None]
m2 = np.clip((fine - 0.7) * 3.0, 0, 1)[..., None] * m1 * np.clip((w3 - 0.35) * 2, 0, 1)[..., None]
bol = charcoal * (1 - m1) + rust * m1
bol = bol * (1 - m2) + rose * m2
bol = bol * (0.9 + 0.2 * w3[..., None])
save(bol, 'bollard.jpg')

# ---- ring pavers (pink-grey granite, slightly darkened, as round the bollards in the photo) ----
ring = np.asarray(Image.fromarray((pink * 255).astype(np.uint8)).resize((512, 512)), dtype=np.float32) / 255.0
save(ring * np.array([0.94, 0.86, 0.84]), 'ring-granite.jpg')
# ---- caps (buff limestone: tan granite blurred and lightened) ----
cap = Image.fromarray((tan * 255).astype(np.uint8)).resize((256, 256)).filter(ImageFilter.GaussianBlur(1.2))
cap = np.asarray(cap, dtype=np.float32) / 255.0
save(0.5 * cap + 0.5 * np.array([0.92, 0.88, 0.78]), 'cap.jpg')
print('ok', out)
