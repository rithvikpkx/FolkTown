"""Pack the context-tier PBR layers into two vertical strips (one 1024x1024 layer each) for a WebGL2 texture array.

albedo strip: sRGB colour * (0.55 + 0.45 * AO)
normal strip: R,G = OpenGL tangent-space normal xy, B = roughness
Writes packages/saltline/public/campus/ctx/facade-albedo.jpg, facade-nrm.jpg and prints per-layer mean colours (linear)
for campus/env/ctx-tex.js.

Run: uv run --with pillow --with numpy python tools/alt-context/pack-facade-tex.py
Sources (ambientCG, CC0) are downloaded to data/raw/alt-context/tex/<Asset>/.
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "data/raw/alt-context/tex"
OUT = ROOT / "packages/saltline/public/campus/ctx"
S = 1024
# (asset, label) in layer order; must match LAYERS in campus/env/ctx-tex.js
LAYERS = [
    ("Bricks086", "brick-a"),
    ("Bricks101", "brick-b"),
    ("Bricks008", "limestone"),
    ("Concrete034", "precast"),
    ("WoodSiding009", "siding"),
    ("CorrugatedSteel007A", "metal"),
    ("RoofingTiles003", "shingle"),
    ("Concrete031", "membrane"),
]


def load(asset, kind, mode):
    p = SRC / asset / f"{asset}_2K-JPG_{kind}.jpg"
    if not p.exists():
        return None
    return Image.open(p).convert(mode).resize((S, S), Image.LANCZOS)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    alb = Image.new("RGB", (S, S * len(LAYERS)))
    nrm = Image.new("RGB", (S, S * len(LAYERS)))
    means = {}
    for i, (asset, label) in enumerate(LAYERS):
        c = np.asarray(load(asset, "Color", "RGB"), np.float32) / 255
        ao = load(asset, "AmbientOcclusion", "L")
        if ao is not None:
            c = c * (0.55 + 0.45 * (np.asarray(ao, np.float32) / 255))[..., None]
        lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
        means[label] = [round(float(v), 4) for v in lin.reshape(-1, 3).mean(0)]
        alb.paste(Image.fromarray(np.clip(c * 255 + 0.5, 0, 255).astype(np.uint8)), (0, i * S))
        n = np.asarray(load(asset, "NormalGL", "RGB"), np.uint8)
        r = load(asset, "Roughness", "L")
        r = np.asarray(r, np.uint8) if r is not None else np.full((S, S), 200, np.uint8)
        nrm.paste(Image.fromarray(np.dstack([n[..., 0], n[..., 1], r])), (0, i * S))
    alb.save(OUT / "facade-albedo.jpg", quality=86, optimize=True, progressive=True)
    nrm.save(OUT / "facade-nrm.jpg", quality=90, optimize=True)
    print(json.dumps(means))
    for f in ("facade-albedo.jpg", "facade-nrm.jpg"):
        print(f, (OUT / f).stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
