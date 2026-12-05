# Night sky jpg for campus/env/sky.js (?tod=night): Poly Haven qwantani_night_puresky 2k .hdr (CC0) -> 2048x1024 sRGB jpg.
# The sky shader multiplies the decoded (linear) texel by the preset gain, so the jpg is the HDR scaled by K (exposure) and
# sRGB-encoded; stars and the Milky Way survive because the dark sky sits well above the 8-bit floor.
# usage: uv run --with opencv-python-headless --with numpy python tools/alt-world/night-sky.py <in.hdr> <out.jpg> [K]
import sys
import cv2
import numpy as np

src, out = sys.argv[1], sys.argv[2]
im = cv2.imread(src, cv2.IMREAD_ANYDEPTH | cv2.IMREAD_COLOR)[:, :, ::-1].astype(np.float32)  # BGR -> RGB, linear
im = cv2.resize(im, (2048, 1024), interpolation=cv2.INTER_AREA)
h = im.shape[0]
sky = im[: h // 2]
lum = sky @ np.array([0.2126, 0.7152, 0.0722], np.float32)
med = float(np.median(lum))
K = float(sys.argv[3]) if len(sys.argv) > 3 else 0.03 / max(med, 1e-9)  # median sky -> 0.03 linear (~0.19 sRGB)
x = im * K * np.array([0.8, 0.92, 1.18], np.float32)  # moonlight-blue cast (the source is white-balanced warm-neutral)
base = cv2.GaussianBlur(x, (0, 0), 6)
# roll off the smooth town glow on the horizon so it does not read as a sunrise; stars (the detail layer) stay pinpoints
x = base / (1 + base / 0.12) + np.maximum(x - base, 0) * 1.6
x = np.clip(x, 0, 1)
s = np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(x, 1 / 2.4) - 0.055)
cv2.imwrite(out, (s[:, :, ::-1] * 255 + 0.5).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 88])
print('median sky lum', med, 'K', K, 'max', float(lum.max()), 'p99.9', float(np.percentile(lum, 99.9)))
