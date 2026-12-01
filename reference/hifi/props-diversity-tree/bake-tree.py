# Bakes the Diversity Tree textures for props-diversity-tree.js.
# Run: /usr/local/bin/python3 -I reference/hifi/props-diversity-tree/bake-tree.py <ambientcg_dir> <outdir>
#  ambientcg_dir holds the CC0 ambientCG downloads LeafSet010_1K-PNG/, Bark009/ (plane-tree bark), Bark004/ (rough bark).
# Outputs: trunk-paint.jpg (painted lower trunk, u around / v up 0..3.2 m), bark.jpg (sycamore bark), leaves.png (RGBA leaf-cluster card).
import sys, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

src, out = sys.argv[1], sys.argv[2]
rnd = random.Random(7)

# ---- sycamore bark (Bark009 is a London-plane/sycamore mottled bark) -> 1024 jpg ----
bark = Image.open(f'{src}/Bark009/Bark009_1K-JPG_Color.jpg').convert('RGB').resize((1024, 1024), Image.LANCZOS)
bark.save(f'{out}/bark.jpg', quality=85)

# ---- painted lower trunk: 1024 (around) x 1707 (0..4.0 m up) ----
TW, TH, HM = 1024, 1707, 4.0
ppm = TH / HM
rough = np.asarray(Image.open(f'{src}/Bark004/Bark004_1K-JPG_Color.jpg').convert('L').resize((TW, TW), Image.LANCZOS)).astype(np.float32)
rough = np.vstack([rough, rough[: TH - TW]])  # tile up to TH
rough = (rough - rough.mean()) / (rough.std() + 1e-3)
Y = lambda m: int(TH - m * ppm)  # image row for height m (row 0 = top)
paint = Image.new('RGB', (TW, TH), (178, 30, 32))
d = ImageDraw.Draw(paint)
# ragged top edge of the red paint ~3.5 m, black band 0..0.95 m, white band 0.95..1.03 m
top = [(x, Y(3.5 + 0.07 * math.sin(x * 0.03) + rnd.uniform(-0.04, 0.04))) for x in range(0, TW + 16, 16)]
d.polygon([(0, 0)] + top + [(TW, 0)], fill=(0, 0, 0))  # placeholder, replaced by bark below
d.rectangle([0, Y(0.95), TW, TH], fill=(16, 15, 14))
d.rectangle([0, Y(1.03), TW, Y(0.95)], fill=(236, 234, 228))
W_ = (240, 238, 232)
def L(pts, w=20):
    j = [(x + rnd.uniform(-2, 2), y + rnd.uniform(-2, 2)) for x, y in pts]
    d.line(j, fill=W_, width=w, joint='curve')
    for x, y in (j[0], j[-1]): d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=W_)
def theta(cx, cy, rx, ry, w=20):
    d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], outline=W_, width=w)
    d.ellipse([cx - rx * 0.55, cy - ry * 0.62, cx + rx * 0.55, cy + ry * 0.62], outline=W_, width=max(8, w // 2))
    L([(cx - rx * 0.32, cy), (cx + rx * 0.32, cy)], max(8, w // 2))  # the H-like bar in the painted theta
# front (u = 0.5, faces east, toward the walk): stacked "Δ Σ Θ" in the red, top to bottom; "1913" running down to the right
cx = TW * 0.5; cw = 0.36 * ppm  # glyph width ~0.36 m (around the ~2.83 m circumference -> 1024 px)
s = TW / 2.83  # px per metre around (trunk Ø ~0.9 m -> circumference ~2.83 m)
def gx(m): return cx + m * s
a = Y(3.22); b = Y(2.62)
L([(gx(-0.19), b), (gx(0), a), (gx(0.19), b), (gx(-0.19), b)], 26)  # Δ
a = Y(2.5); b = Y(1.9)
L([(gx(0.18), a), (gx(-0.17), a), (gx(0.05), (a + b) / 2), (gx(-0.17), b), (gx(0.18), b)], 26)  # Σ
theta(gx(0), Y(1.42), 0.18 * s, 0.3 * ppm, 26)  # Θ in an oval
f = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf', int(0.19 * ppm))
for i, ch in enumerate('1913'):
    d.text((gx(0.38), Y(3.15 - i * 0.5)), ch, font=f, fill=W_, anchor='mm')
# black band letters at ~0.55-0.85 m: "Z" + painted theta in front (as photographed), more NPHC letters around the back
yb0, yb1 = Y(0.88), Y(0.52)
def Zg(x0, w=0.2):
    L([(gx(x0), yb0), (gx(x0 + w), yb0), (gx(x0), yb1), (gx(x0 + w), yb1)], 18)
Zg(-0.3); theta(gx(0.1), (yb0 + yb1) / 2, 0.13 * s, 0.17 * ppm, 18)
# around the back (u ~ 0.0 / 1.0 and the sides): ΦΒΣ / ΑΦΑ-style letter strokes, so the band is lettered all round
def Phi(x):
    cxp = gx(x); L([(cxp, yb0), (cxp, yb1)], 18); d.ellipse([cxp - 0.1 * s, yb0 + 0.05 * ppm, cxp + 0.1 * s, yb1 - 0.05 * ppm], outline=W_, width=16)
def Beta(x):
    bx = gx(x - 0.06); L([(bx, yb0), (bx, yb1)], 18); d.arc([bx - 0.1 * s, yb0, bx + 0.1 * s, (yb0 + yb1) / 2], -90, 90, fill=W_, width=16); d.arc([bx - 0.12 * s, (yb0 + yb1) / 2, bx + 0.12 * s, yb1], -90, 90, fill=W_, width=16)
def Sig(x):
    L([(gx(x + 0.1), yb0), (gx(x - 0.1), yb0), (gx(x + 0.03), (yb0 + yb1) / 2), (gx(x - 0.1), yb1), (gx(x + 0.1), yb1)], 18)
def Gam(x):
    L([(gx(x - 0.05), yb1), (gx(x - 0.05), yb0), (gx(x + 0.1), yb0)], 18)
def Rho(x):
    L([(gx(x - 0.06), yb1), (gx(x - 0.06), yb0)], 18); d.arc([gx(x - 0.16), yb0, gx(x + 0.08), (yb0 + yb1) / 2 + 0.03 * ppm], -90, 90, fill=W_, width=16)
# around the back: Zeta Phi Beta on the north side, Sigma Gamma Rho on the south side (other NPHC member letters)
Zg(0.40); Phi(0.78); Beta(1.04)
Sig(-1.12); Gam(-0.9); Rho(-0.66)
for x0 in (-0.75, 0.95):  # red zone, back: a second Δ Σ Θ stack (it is a sorority's tree this year; others paint over)
    a = Y(3.2); b = Y(2.7); L([(gx(x0 - 0.15), b), (gx(x0), a), (gx(x0 + 0.15), b), (gx(x0 - 0.15), b)], 20)
pa = np.asarray(paint).astype(np.float32)
# paint on rough bark: modulate by the bark relief, a few chips where bark shows through
mod = 1 + rough[..., None] * 0.28
pa = pa * mod
chips = np.asarray(Image.fromarray((rough > 1.8).astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(3))).astype(bool)
bk = np.asarray(Image.open(f'{src}/Bark004/Bark004_1K-JPG_Color.jpg').convert('RGB').resize((TW, TW))).astype(np.float32)
bk = np.vstack([bk, bk[: TH - TW]]) * 0.7
pa[chips] = pa[chips] * 0.55 + bk[chips] * 0.15
# above the ragged edge: plane-tree bark (matches bark.jpg used further up the trunk)
syc = np.asarray(bark.resize((TW, TW))).astype(np.float32); syc = np.vstack([syc, syc[: TH - TW]])
mask = Image.new('L', (TW, TH), 0); ImageDraw.Draw(mask).polygon([(0, 0)] + top + [(TW, 0)], fill=255)
m = np.asarray(mask.filter(ImageFilter.GaussianBlur(2))).astype(np.float32)[..., None] / 255
pa = pa * (1 - m) + syc * 0.66 * m
# base: soil splash / darker at the root flare
yy = np.arange(TH)[:, None, None]
pa *= np.clip(0.75 + (TH - yy) / (0.25 * ppm) * 0.25, 0.75, 1.0)
Image.fromarray(np.clip(pa, 0, 255).astype(np.uint8)).save(f'{out}/trunk-paint.jpg', quality=86)

# ---- leaf cluster card (RGBA 512) from LeafSet010 (palmate maple/plane-type leaves) ----
col = Image.open(f'{src}/LeafSet010_1K-PNG/LeafSet010_1K-PNG_Color.png').convert('RGB')
op = Image.open(f'{src}/LeafSet010_1K-PNG/LeafSet010_1K-PNG_Opacity.png').convert('L')
Wc = col.width; leaves = []
for (x0, y0) in ((0, 0), (Wc // 2, 0), (0, Wc // 2), (Wc // 2, Wc // 2)):
    box = (x0, y0, x0 + Wc // 2, y0 + Wc // 2)
    c, o = col.crop(box), op.crop(box); bb = o.getbbox(); leaves.append((c.crop(bb), o.crop(bb)))
N = 512
card = Image.new('RGBA', (N, N), (0, 0, 0, 0))
# summer sycamore green: darken + desaturate the yellow-green scans
for i in range(150):
    c, o = leaves[rnd.randrange(4)]
    sz = rnd.uniform(70, 125); k = sz / max(c.size)
    c2 = c.resize((max(1, int(c.width * k)), max(1, int(c.height * k))), Image.LANCZOS); o2 = o.resize(c2.size, Image.LANCZOS)
    ang = rnd.uniform(0, 360); c2 = c2.rotate(ang, expand=True, resample=Image.BICUBIC); o2 = o2.rotate(ang, expand=True, resample=Image.BICUBIC)
    r_ = rnd.random() ** 0.6 * (N * 0.42); q = rnd.uniform(0, 2 * math.pi)
    px, py = N / 2 + math.cos(q) * r_ - c2.width / 2, N / 2 + math.sin(q) * r_ * 0.9 - c2.height / 2
    shade = 0.58 + 0.34 * rnd.random() + 0.12 * (1 - (py + c2.height / 2) / N)
    arr = np.asarray(c2).astype(np.float32)
    g = arr.mean(-1, keepdims=True)
    arr = (arr * 0.6 + g * 0.4) * np.array([0.74, 0.92, 0.5]) * shade
    tint = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    card.paste(tint, (int(px), int(py)), o2)
card.save(f'{out}/leaves.png', optimize=True)
print('baked', out)

# ---- bark relief normal map (Bark004 NormalGL, CC0): same tiling as the relief modulating the paint (1 x TH/TW tiles over the trunk) ----
Image.open(f'{src}/Bark004/Bark004_1K-JPG_NormalGL.jpg').convert('RGB').resize((512, 512), Image.LANCZOS).save(f'{out}/bark-normal.jpg', quality=88)
print('bark-normal ok')
