#!/usr/bin/env python3
"""Paint Purdue liveries onto FlightGear AI-aircraft textures, as functions of WORLD position (no hand UV work).
Each texel of the texture is rasterised back to the 3D point it covers (uvraster.py), then cheatlines, fin logos and
registration lettering are drawn in side-view (x, y) coordinates; lettering reads correctly on both sides.

usage: uv run --with numpy --with pillow python tools/alt-airport/paint-livery.py archer N662PU 62 out.png
       uv run --with numpy --with pillow python tools/alt-airport/paint-livery.py seminole N571PU 71 out.png
       uv run --with numpy --with pillow python tools/alt-airport/paint-livery.py sr20 N584PU 4 out.png
"""
import sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
sys.path.insert(0, os.path.dirname(__file__))
from uvraster import uv_raster

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
RAW = os.path.join(ROOT, 'data', 'raw', 'alt-airport')
FONTS = '/System/Library/Fonts/Supplemental/'
GOLD = np.array([207, 185, 145]); BLACK = np.array([22, 22, 22]); WHITE = np.array([246, 246, 246])
BRIGHT_GOLD = np.array([206, 170, 82])  # painted fin gold on the SR20 (more saturated than #CFB991 in photos)


def text_img(text, font, size, fill, outline=None, ow=0, italic=0.0):
    f = ImageFont.truetype(FONTS + font, size)
    l, t, r, b = f.getbbox(text)
    pad = ow + 4 + int(size * italic)
    im = Image.new('RGBA', (r - l + 2 * pad, b - t + 2 * pad), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.text((pad - l, pad - t), text, font=f, fill=tuple(fill) + (255,), stroke_width=ow, stroke_fill=tuple(outline) + (255,) if outline is not None else None)
    if italic:
        im = im.transform(im.size, Image.AFFINE, (1, italic, -italic * im.size[1], 0, 1, 0), Image.BICUBIC)
    return im.crop(im.getbbox())


def logo_p(h_px=256):
    im = Image.open(os.path.join(RAW, 'livery', 'purdue-motion-p.png')).convert('RGBA')
    a = np.asarray(im).astype(np.float32)
    # the Commons SVG has a grey keyline between the gold and the black outline; make it black like the aircraft decals
    grey = (np.abs(a[..., 0] - a[..., 2]) < 18) & (a[..., 0] > 90) & (a[..., 0] < 200)
    a[grey, :3] = BLACK
    return Image.fromarray(a.astype(np.uint8))


def purdue_signature(p, ink=BLACK):
    """'P  PURDUE / UNIVERSITY' lock-up as one RGBA image (so it is not re-ordered on the right-hand side)."""
    t1 = text_img('PURDUE', 'Arial Black.ttf', 150, ink)
    t2 = text_img('UNIVERSITY', 'Arial Bold.ttf', 150, ink)
    t2 = t2.resize((t1.size[0], max(1, int(t2.size[1] * t1.size[0] / t2.size[0]))), Image.LANCZOS)
    H = t1.size[1] + t2.size[1] + 14
    pl = p.resize((int(p.size[0] * H / p.size[1]), H), Image.LANCZOS)
    im = Image.new('RGBA', (pl.size[0] + 24 + t1.size[0], H), (0, 0, 0, 0))
    im.alpha_composite(pl, (0, 0)); im.alpha_composite(t1, (pl.size[0] + 24, 0)); im.alpha_composite(t2, (pl.size[0] + 24, t1.size[1] + 14))
    return im


def sample(img, s, t):
    a = np.asarray(img).astype(np.float32) / 255.0
    H, W = a.shape[:2]
    x = np.clip(s * (W - 1), 0, W - 1); y = np.clip(t * (H - 1), 0, H - 1)
    x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int); x1 = np.minimum(x0 + 1, W - 1); y1 = np.minimum(y0 + 1, H - 1)
    fx = (x - x0)[..., None]; fy = (y - y0)[..., None]
    return (a[y0, x0] * (1 - fx) * (1 - fy) + a[y0, x1] * fx * (1 - fy) + a[y1, x0] * (1 - fx) * fy + a[y1, x1] * fx * fy)


class Painter:
    def __init__(self, ac, tex, objfilter, size=1024):
        self.base = Image.open(tex).convert('RGB').resize((size, size), Image.LANCZOS)
        self.out = np.asarray(self.base).astype(np.float32)
        self.pos, self.nrm, self.cnt, self.spread = uv_raster(ac, size, objfilter)
        self.ok = (self.cnt > 0) & (self.spread < 0.3)
        self.X, self.Y, self.Z = self.pos[..., 0], self.pos[..., 1], self.pos[..., 2]

    def fill(self, mask, col, alpha=1.0):
        a = (alpha if np.isscalar(alpha) else alpha[mask][:, None])
        self.out[mask] = self.out[mask] * (1 - a) + np.asarray(col, np.float32) * a

    def decal(self, mask, img, x0, x1, y0, y1, mirror_ok=False):
        """img spans x0..x1 (aircraft-forward edge first when read on the left side), y0..y1 (bottom..top)."""
        m = mask & (self.X >= x0) & (self.X <= x1) & (self.Y >= y0) & (self.Y <= y1)
        s = (self.X[m] - x0) / (x1 - x0)
        s = np.where(self.Z[m] > 0, s, 1 - s)  # left side (+Z) reads nose->tail, right side reads tail->nose
        t = (y1 - self.Y[m]) / (y1 - y0)
        c = sample(img, s, t)
        a = c[:, 3:4]
        self.out[m] = self.out[m] * (1 - a) + c[:, :3] * 255 * a

    def band(self, mask, pts, lo, hi, col):
        """paint where lo <= y - centre(x) <= hi, centre = piecewise-linear through pts [(x, y), ...]"""
        xs, ys = zip(*pts)
        yc = np.interp(self.X, xs, ys)
        d = self.Y - yc
        m = mask & (d >= lo) & (d <= hi) & (self.X >= xs[0]) & (self.X <= xs[-1])
        self.fill(m, col)

    def save(self, path):
        Image.fromarray(np.clip(self.out, 0, 255).astype(np.uint8)).save(path)


def paint_pa28(reg, fleet, out, seminole=False):
    M = os.path.join(RAW, 'models', 'fg-pa28')
    P = Painter(os.path.join(M, 'pa-28.ac'), os.path.join(M, 'Textures', 'Default', '28-fus.png'), lambda o: o['name'] == 'Fuselage.001')
    tex = P.out.copy()
    window = (tex[..., 2] - tex[..., 0] > 30)
    # whiten the grey base, keep panel lines (darker pixels) and windows
    P.out = np.where(window[..., None], P.out, np.clip(P.out * 1.065, 0, 250))
    nz = np.abs(P.nrm[..., 2])
    side = P.ok & (nz > 0.2) & (np.abs(P.Z) < 0.66) & ~window
    fin = P.ok & (np.abs(P.Z) < 0.14) & (P.Y > 1.86) & (P.X > 2.9)
    # cheatline: thin black / white gap / old gold / black. Archer: low on the cowl, under the windows, sweeping up
    # to the fin. Seminole (photo of N571PU): straight along the fuselage under the windows to the tail cone.
    if not seminole:
        pts = [(-2.5, 0.86), (-1.35, 0.99), (0.9, 1.06), (2.0, 1.25), (3.0, 1.55), (3.62, 1.86)]
    else:
        pts = [(-2.5, 0.95), (-1.35, 1.04), (0.9, 1.08), (4.2, 1.12)]
    P.band(side, pts, 0.062, 0.080, BLACK)
    P.band(side, pts, -0.028, 0.044, GOLD)
    P.band(side, pts, -0.072, -0.028, BLACK)
    if not seminole:  # registration: gold with black keyline on the aft fuselage below the stripe
        rimg = text_img(reg, 'Arial Narrow Bold Italic.ttf', 160, GOLD, BLACK, 9)
        h = 0.25; w = h * rimg.size[0] / rimg.size[1]
        P.decal(side, rimg, 1.30, 1.30 + w, 0.92, 0.92 + h)
    else:  # Seminole: big plain black registration behind the wing
        rimg = text_img(reg, 'Arial Narrow Bold Italic.ttf', 160, BLACK)
        h = 0.23; w = h * rimg.size[0] / rimg.size[1]
        P.decal(side, rimg, 1.02, 1.02 + w, 0.80, 0.80 + h)
    # "P PURDUE / UNIVERSITY" behind the door, between stripe and windows
    p = logo_p()
    sig = purdue_signature(p)
    sh = 0.09; sw = sh * sig.size[0] / sig.size[1]
    sx0, sy0 = (0.10, 1.13) if not seminole else (1.15, 1.21)
    P.decal(side, sig, sx0, sx0 + sw, sy0, sy0 + sh)
    if not seminole:
        t3 = text_img('ARCHER TX', 'Arial.ttf', 120, BLACK)
        h3 = 0.045; w3 = h3 * t3.size[0] / t3.size[1]
        P.decal(side, t3, -1.95, -1.95 + w3, 1.08, 1.08 + h3)
    else:
        t3 = text_img('SEMINOLE', 'Arial.ttf', 120, BLACK)
        h3 = 0.045; w3 = h3 * t3.size[0] / t3.size[1]
        P.decal(side, t3, -1.45, -1.45 + w3, 1.15, 1.15 + h3)
    # fin: Motion P (gold, black outline) and black fleet number above it
    ph = 0.30; pw = ph * p.size[0] / p.size[1]
    P.decal(fin, p, 3.36, 3.36 + pw, 2.04, 2.04 + ph)
    f = text_img(fleet, 'Arial Bold.ttf', 160, BLACK)
    fh = 0.17; fw = fh * f.size[0] / f.size[1]
    P.decal(fin, f, 3.72, 3.72 + fw, 2.45, 2.45 + fh)
    P.save(out)


def paint_sr20(reg, fleet, out):
    """Cirrus SR20 in the current Purdue scheme (photos N584PU/N583PU): white, gold upper fin with the Motion P and
    fleet number, black + gold swoosh from the spinner sweeping up into the fin, black registration aft."""
    M = os.path.join(RAW, 'models', 'fg-sr22')
    P = Painter(os.path.join(M, 'sr22.ac'), os.path.join(M, 'texture.png'), lambda o: o['name'] == 'sr22', size=1024)
    tex = P.out.copy()
    r, g, b = tex[..., 0], tex[..., 1], tex[..., 2]
    lum = 0.3 * r + 0.59 * g + 0.11 * b
    # stock livery: tan upper fuselage (and tan wheel pants / fin cap). Repaint tan -> white, keep shading.
    tan = (r - b > 10) & (r > 60) & (r < 215) & (np.abs(r - g) < 40)
    shade = np.clip(lum / 120.0, 0.55, 1.0)[..., None]
    P.out = np.where(tan[..., None], WHITE * shade, P.out)
    P.out = np.where((~tan & P.ok & (lum > 150))[..., None], np.clip(P.out * 1.04, 0, 250), P.out)
    nz = np.abs(P.nrm[..., 2])
    side = P.ok & (nz > 0.2) & (np.abs(P.Z) < 0.78)
    fin = P.ok & (np.abs(P.Z) < 0.13) & (P.X > 2.4) & (P.Y > 0.0)
    # gold upper fin, boundary sloping down toward the rudder
    yb = 0.34 - 0.30 * (P.X - 2.9)
    P.fill(fin & (P.Y > yb), BRIGHT_GOLD)
    # swoosh: black under gold, rising from the lower cowl into the gold fin
    pts = [(-3.72, -0.30), (-2.6, -0.17), (-1.0, -0.06), (0.4, 0.02), (1.5, 0.10), (2.3, 0.20), (2.9, 0.36), (3.3, 0.55)]
    P.band(side | fin, pts, -0.045, -0.004, BLACK)
    P.band(side | fin, pts, -0.004, 0.026, BRIGHT_GOLD)
    p = logo_p()
    ph = 0.26; pw = ph * p.size[0] / p.size[1]
    P.decal(fin, p, 3.22, 3.22 + pw, 0.56, 0.56 + ph)
    f = text_img(fleet, 'Arial Bold.ttf', 160, BLACK)
    fh = 0.16; fw = fh * f.size[0] / f.size[1]
    P.decal(fin, f, 3.50, 3.50 + fw, 0.93, 0.93 + fh)
    rimg = text_img(reg, 'Arial Narrow Bold.ttf', 160, BLACK)
    h = 0.21; w = h * rimg.size[0] / rimg.size[1]
    P.decal(side, rimg, 0.80, 0.80 + w, -0.31, -0.31 + h)
    sig = purdue_signature(p)
    sh = 0.075; sw = sh * sig.size[0] / sig.size[1]
    P.decal(side, sig, -0.15, -0.15 + sw, 0.10, 0.10 + sh)
    # Purdue SR20s have plain white wing leading edges: lift the SR22's black (TKS-style) strips
    n = P.out.shape[0]
    reg_ = P.out[int(0.43 * n):int(0.66 * n), :int(0.92 * n)]
    dark = reg_.mean(axis=2) < 90
    reg_[dark] = (232, 232, 232)
    P.save(out)


if __name__ == '__main__':
    kind, reg, fleet, out = sys.argv[1:5]
    if kind == 'archer':
        paint_pa28(reg, fleet, out)
    elif kind == 'seminole':
        paint_pa28(reg, fleet, out, seminole=True)
    elif kind == 'sr20':
        paint_sr20(reg, fleet, out)
