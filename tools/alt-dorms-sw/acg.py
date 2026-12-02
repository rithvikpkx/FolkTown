"""ambientCG helper: contact sheet of thumbnails for a query, or download + unpack a material at a resolution.

Usage: uv run --with pillow tools/alt-dorms-sw/acg.py sheet <query> [prefix]
       uv run --with pillow tools/alt-dorms-sw/acg.py get <AssetId> [1K|2K] <outdir> <outname>
get writes <outname>-c.jpg (colour), -n.jpg (normal GL), -r.jpg (roughness) when present.
"""
import io, json, subprocess, sys, zipfile
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
D = ROOT / "data/raw/alt-dorms-sw/acg"


def curl(url):
    return subprocess.run(["curl", "-sL", "--max-time", "120", url], capture_output=True, check=True).stdout


def sheet(q, prefix=""):
    D.mkdir(parents=True, exist_ok=True)
    d = json.loads(curl(f"https://ambientcg.com/api/v2/full_json?type=Material&q={q}&limit=100"))
    ids = [a["assetId"] for a in d["foundAssets"] if a["assetId"].startswith(prefix)]
    W = Image.new("RGB", (10 * 160, ((len(ids) + 9) // 10) * 170), "white"); dr = ImageDraw.Draw(W)
    for k, i in enumerate(ids):
        try:
            im = Image.open(io.BytesIO(curl(f"https://acg-media.struffelproductions.com/file/ambientCG-Web/media/thumbnail/256-PNG/{i}.png"))).convert("RGB").resize((156, 156))
        except Exception as e:
            print(i, e); continue
        W.paste(im, ((k % 10) * 160, (k // 10) * 170)); dr.text(((k % 10) * 160 + 2, (k // 10) * 170 + 156), i, fill="black")
    out = D / f"sheet-{q}.jpg"; W.save(out, quality=85); print(out)


def get(aid, res, outdir, name):
    z = zipfile.ZipFile(io.BytesIO(curl(f"https://ambientcg.com/get?file={aid}_{res}-JPG.zip")))
    out = Path(outdir); out.mkdir(parents=True, exist_ok=True)
    for n in z.namelist():
        for key, suf in (("_Color", "c"), ("_NormalGL", "n"), ("_Roughness", "r")):
            if key in n and n.endswith(".jpg"):
                im = Image.open(io.BytesIO(z.read(n))).convert("RGB" if suf != "r" else "L")
                im.save(out / f"{name}-{suf}.jpg", quality=86); print(out / f"{name}-{suf}.jpg", im.size)


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[0] == "sheet":
        sheet(a[1], a[2] if len(a) > 2 else "")
    else:
        get(a[1], a[2], a[3], a[4])
