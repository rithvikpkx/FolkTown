# Bell Tower time-capsule plaque, drawn clean at 2048 px so it reads in a downward shot (round 6, coordinator critique:
# the old 512 px crop of the 800 x 600 snowy Commons photo was unreadable). Layout, wording and line breaks are transcribed
# from commons-timecapsule-pd.jpg (Commons "Purdue BellTowerTimeCapsule.jpg", public domain): polished bronze rim, a
# band of raised rectangular blocks, a fine inner ring, the crest (Heavilon tower between two trees), PURDUE BELL TOWER,
# twelve lines of text set to the circle, a rule, DEDICATED OCTOBER 14, 1995 and the gift / time-capsule lines.
# Writes plaque.jpg (colour) and plaque-n.jpg (normal map of the raised gold relief).
# run: uv run --with pillow --with numpy python reference/hifi/belltower/make-plaque.py
import os, math, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(H, '..', '..', '..')
OUT = os.path.join(ROOT, 'packages/saltline/public/campus/hifi/belltower')
S = 2048; C = S / 2; RP = 0.98 * C  # plaque edge in the texture (the module maps the disc out to 0.926 C; rim geometry beyond)
SUP = '/System/Library/Fonts/Supplemental/'
F = lambda n, px: ImageFont.truetype(SUP + n, int(px))

mask = Image.new('L', (S, S), 0)  # raised gold relief
d = ImageDraw.Draw(mask)
R = lambda f: f * RP
def ring(r0, r1):
    d.ellipse([C - R(r1), C - R(r1), C + R(r1), C + R(r1)], fill=255)
    d.ellipse([C - R(r0), C - R(r0), C + R(r0), C + R(r0)], fill=0)
ring(0.93, 1.02)
ring(0.785, 0.80)
# block band: 56 raised blocks, radial 0.825-0.905
NB = 56
for i in range(NB):
    a = (i + 0.5) / NB * 2 * math.pi; hw = 0.36 * math.pi / NB
    pts = []
    for (rr, aa) in [(0.822, a - hw * 0.93), (0.822, a + hw * 0.93), (0.908, a + hw), (0.908, a - hw)]:
        pts.append((C + R(rr) * math.sin(aa), C - R(rr) * math.cos(aa)))
    d.polygon(pts, fill=255)

# crest: tower between two trees, on a ground line (relief)
cy = C - R(0.56)
rng = np.random.default_rng(3)
for sx in (-1, 1):
    tx = C + sx * R(0.165); ty = cy - R(0.005)
    for _ in range(420):  # leafy crown: clustered small dots
        ang = rng.random() * 2 * math.pi; rr = math.sqrt(rng.random())
        x = tx + math.cos(ang) * rr * R(0.135); y = ty + math.sin(ang) * rr * R(0.085) - R(0.01)
        s = R(0.006 + rng.random() * 0.006)
        d.ellipse([x - s, y - s, x + s, y + s], fill=255)
    d.rectangle([tx - R(0.008), ty + R(0.05), tx + R(0.008), cy + R(0.105)], fill=255)  # trunk
# tower: shaft, bands, belfry with arch, pyramid roof, finial
tw = R(0.026); top = cy - R(0.15); base = cy + R(0.105)
d.rectangle([C - tw, top + R(0.06), C + tw, base], fill=255)
d.rectangle([C - tw * 1.35, top + R(0.035), C + tw * 1.35, top + R(0.075)], fill=255)
d.polygon([(C - tw * 1.45, top + R(0.037)), (C + tw * 1.45, top + R(0.037)), (C, top - R(0.03))], fill=255)
d.line([(C, top - R(0.03)), (C, top - R(0.06))], fill=255, width=4)
d.rectangle([C - tw * 0.45, top + R(0.045), C + tw * 0.45, top + R(0.07)], fill=0)
for k in range(4): d.line([(C - tw * 1.1, top + R(0.1 + k * 0.03)), (C + tw * 1.1, top + R(0.1 + k * 0.03))], fill=255, width=3)
d.rectangle([C - R(0.33), base, C + R(0.33), base + R(0.008)], fill=255)  # ground line

# text set to the circle: every line centred, condensed only where it would overrun the chord
FIELD = 0.765
def line(text, y, font, track=0.0, maxfill=0.94):
    yy = y * RP; half = math.sqrt(max(0.0, (FIELD * RP) ** 2 - yy ** 2)) * maxfill
    DIA = '\u25c6'; dw = font.size * 0.42  # Times has no diamond glyph: draw it as a polygon
    cw = lambda ch: dw if ch == DIA else d.textlength(ch, font=font)
    w = sum(cw(ch) for ch in text) + track * (len(text) - 1) if (track or DIA in text) else d.textlength(text, font=font)
    img = Image.new('L', (int(w) + 20, int(font.size * 1.6)), 0); dd = ImageDraw.Draw(img)
    if track or DIA in text:
        x = 10
        for ch in text:
            if ch == DIA:
                my = 4 + font.size * 0.62; mx = x + dw / 2; s = font.size * 0.17
                dd.polygon([(mx, my - s * 1.25), (mx + s, my), (mx, my + s * 1.25), (mx - s, my)], fill=255)
            else:
                dd.text((x, 4), ch, font=font, fill=255)
            x += cw(ch) + track
    else:
        dd.text((10, 4), text, font=font, fill=255)
    sx = min(1.0, 2 * half / w)
    if sx < 1: img = img.resize((max(1, int(img.width * sx)), img.height), Image.LANCZOS)
    mask.paste(Image.new('L', img.size, 255), (int(C - img.width / 2), int(C + yy - img.height / 2)), img)

title = F('Times New Roman.ttf', 74)
line('PURDUE BELL TOWER', -0.405, title, track=6)
body = F('Times New Roman Bold.ttf', 45)
L = [
    'On January 19, 1894, Purdue University dedicated',
    'Heavilon Hall, an engineering laboratory with a tower that soared above',
    'the modest skyline of the fledgling campus. Four days later, the structure lay in ruins,',
    'destroyed by explosion and fire. \u25c6 Amid the shock and tears of the disaster, Purdue',
    'President James Smart issued a rallying cry that crystallized the spirit of the University:',
    '\u201cThat tower shall go up one brick higher!\u201d',
    'It did go up again \u2014 nine bricks higher, according to legend \u2014 and the rebuilt',
    'Heavilon Hall and tower remained a campus landmark until they were razed in 1956.',
    'The four bells from the rebuilt tower, which tolled the hours and class times for',
    'generations of Purdue students, fell silent for almost 40 years. \u25c6 The Heavilon Hall',
    'bells now ring again in the belfry above, reminding all who hear their joyous',
    'peals that our University will ever strive to build \u201cone brick higher.\u201d',
]
for i, t in enumerate(L):
    line(t, -0.325 + i * 0.0565 + (0.012 if i >= 5 else 0) + (0.012 if i >= 6 else 0), body)
y_rule = -0.325 + 11 * 0.0565 + 0.024 + 0.06
d.rectangle([C - R(0.17), C + R(y_rule) - 2, C + R(0.17), C + R(y_rule) + 2], fill=255)
line('DEDICATED OCTOBER 14, 1995', y_rule + 0.065, F('Times New Roman Bold.ttf', 52), track=4)
line('Made possible with a leadership gift from the Class of 1948.', y_rule + 0.135, body)
line('Time capsule below to be opened in 2095 A.D.', y_rule + 0.215, body)

# colour: oxidised red-brown field with mottled patina, polished gold relief with a soft bevel highlight
m = np.asarray(mask, np.float32) / 255
yy, xx = np.mgrid[0:S, 0:S]; rr = np.hypot(xx - C, yy - C) / RP
def noise(n, oct=6, seed=1):
    r = np.random.default_rng(seed); acc = np.zeros((n, n), np.float32); amp = 1; tot = 0
    for o in range(oct):
        s = max(2, 4 << o); a = (r.random((s, s)) * 255).astype(np.uint8)
        acc += np.asarray(Image.fromarray(a).resize((n, n), Image.BICUBIC), np.float32) / 255 * amp; tot += amp; amp *= 0.55
    return acc / tot
nz = noise(S, 7, 5)
field = np.stack([88 + 40 * nz, 44 + 18 * nz, 28 + 10 * nz], -1)  # #58301e .. #80422a
dark = noise(S, 5, 9); field *= (0.82 + 0.3 * dark)[..., None]
gold = np.stack([218 + 22 * nz, 172 + 22 * nz, 98 + 16 * nz], -1)
# bevel shading from the blurred mask (lit from the upper left)
mb = np.asarray(mask.filter(ImageFilter.GaussianBlur(2.2)), np.float32) / 255
gy, gx = np.gradient(mb)
shade = np.clip(1 + (-gx - gy) * 5.0, 0.7, 1.25)[..., None]
img = field * (1 - m[..., None]) + gold * m[..., None] * shade
# a darker recess line round the relief (casting shadow) for legibility
halo = np.asarray(mask.filter(ImageFilter.MaxFilter(5)), np.float32) / 255 - m
img *= (1 - 0.35 * np.clip(halo, 0, 1))[..., None]
img[rr > 1.0] = [150, 112, 60]
Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(os.path.join(OUT, 'plaque.jpg'), quality=88)

# normal map (1024): raised relief
hm = np.asarray(mask.filter(ImageFilter.GaussianBlur(1.5)).resize((1024, 1024), Image.LANCZOS), np.float32) / 255
gy, gx = np.gradient(hm); k = 3.0
n = np.stack([-gx * k, gy * k, np.ones_like(hm)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
Image.fromarray(((n * 0.5 + 0.5) * 255).astype(np.uint8)).save(os.path.join(OUT, 'plaque-n.jpg'), quality=90)
print('ok')
