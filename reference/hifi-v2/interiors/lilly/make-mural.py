# Lilly lobby mural decal: the white aluminium relief (Adolph Wolter) traced out of the OfficeWorks photo ow-lobby-0.jpg.
# White, low-saturation pixels on the walnut become the relief; it is shaded (top-left light, bottom-right drop shadow) and
# written as an RGBA PNG decal (1024 x 192) laid over the walnut panelling in code.
import sys
import numpy as np
from PIL import Image, ImageFilter

src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB')
x0, y0, x1, y1 = 178, 98, 998, 248  # mural band in the 1200x630 photo (wall y 85..255 = 2.25 m)
c = np.asarray(im.crop((x0, y0, x1, y1))).astype(np.float32) / 255.0
mx, mn = c.max(axis=2), c.min(axis=2)
lum = c @ np.array([0.299, 0.587, 0.114], np.float32)
sat = (mx - mn) / np.maximum(mx, 1e-3)
m = np.clip((lum - 0.42) / 0.16, 0, 1) * np.clip((0.42 - sat) / 0.16, 0, 1)
W, H = 1024, 192
mi = Image.fromarray((m * 255).astype(np.uint8)).resize((W, round(W * (y1 - y0) / (x1 - x0))), Image.LANCZOS)
can = Image.new('L', (W, H), 0)
can.paste(mi, (0, (H - mi.size[1]) // 2))
can = can.filter(ImageFilter.GaussianBlur(0.6))
a = np.asarray(can).astype(np.float32) / 255.0
a = np.clip((a - 0.25) / 0.5, 0, 1)
# relief shading from the mask's gradient
hgt = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6))).astype(np.float32) / 255.0
gy, gx = np.gradient(hgt)
shade = np.clip(0.86 - (gx + gy) * 2.2, 0.55, 1.0)
rgb = np.stack([shade * 0.95, shade * 0.95, shade * 0.93], axis=2)
# drop shadow (down-right) where the relief is not
sh = np.zeros_like(a)
sh[3:, 3:] = a[:-3, :-3]
sh = np.asarray(Image.fromarray((sh * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.0))).astype(np.float32) / 255.0
sa = np.clip(sh * 0.45 * (1 - a), 0, 1)
alpha = a + sa * (1 - a)
col = (rgb * a[..., None] + np.array([0.08, 0.04, 0.02]) * (sa * (1 - a))[..., None]) / np.maximum(alpha, 1e-4)[..., None]
outa = np.dstack([np.clip(col, 0, 1) * 255, alpha * 255]).astype(np.uint8)
Image.fromarray(outa, 'RGBA').save(out, optimize=True)
print('ok', out, outa.shape, 'cover', float((a > 0.5).mean()))
