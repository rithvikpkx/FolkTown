# Grass albedo with its low-frequency tone divided out (team context, gap: blotchy/repeating lawns).
# The source tile carries light and dark blotches about a third of a tile across; at 2.6 m a tile they repeat as a grid
# over every open lawn. Divide each pixel by a wrap-around Gaussian blur (sigma 40 px) and rescale to the tile mean, so
# only the blade detail remains; the ground shader adds non-repeating macro tone procedurally.
# uv run --with numpy --with pillow --with scipy python tools/alt-context/grass-highpass.py
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

SRC = 'packages/saltline/public/campus/walk/grass-albedo-1k.jpg'
DST = 'packages/saltline/public/campus/walk/grassflat-albedo-1k.jpg'
im = np.asarray(Image.open(SRC).convert('RGB')).astype(np.float64) / 255.0
lin = np.where(im <= 0.04045, im / 12.92, ((im + 0.055) / 1.055) ** 2.4)
lum = lin @ np.array([0.2126, 0.7152, 0.0722])
blur = gaussian_filter(lum, sigma=40, mode='wrap')
gain = lum.mean() / np.maximum(blur, 1e-4)
out = lin * gain[..., None]
# also flatten slow hue drift: per-channel blur ratio, half strength
for c in range(3):
    b = gaussian_filter(out[..., c], sigma=60, mode='wrap')
    out[..., c] *= (out[..., c].mean() / np.maximum(b, 1e-4)) ** 0.5
out = np.clip(out, 0, 1)
srgb = np.where(out <= 0.0031308, out * 12.92, 1.055 * out ** (1 / 2.4) - 0.055)
Image.fromarray((srgb * 255 + 0.5).astype(np.uint8)).save(DST, quality=88)
print('blur range', blur.min() / lum.mean(), blur.max() / lum.mean(), '->', DST)
