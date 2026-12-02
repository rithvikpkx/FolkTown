"""Extract footprints, paths and trees for the dorms-w modules -> packages/saltline/src/campus/hotspots/data/alt-dorms-w.json
usage: python3 reference/alt/dorms-w/extract.py"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
c = json.load(open(ROOT / "data/campus.json"))
gis = json.load(open(ROOT / "data/raw/alt-dorms-w/gis.json"))
X0, Z0, X1, Z1 = -1010, -5, -500, 345
r2 = lambda r: [[round(x, 2), round(z, 2)] for x, z in r]
inb = lambda x, z, m=0: X0 - m <= x <= X1 + m and Z0 - m <= z <= Z1 + m
OSM = {
    "way/128488698": "windsor", "way/128488695": "shealy", "way/936763597": "duhme", "way/128488696": "meredith",
    "way/859157050": "meredith-south", "way/283274997": "fstw", "way/283274998": "fstc", "way/283274999": "fste",
    "way/283275000": "hanley", "way/283275001": "fowler", "way/1072474689": "hanley-x", "way/1095783106": "fowler-x",
    "way/988509816": "s1", "way/988509817": "s2", "way/988509818": "s3",
}
out = {"osm": {}, "gis": {}, "paths": [], "trees": []}
for b in c["buildings"]:
    if b["id"] in OSM:
        out["osm"][OSM[b["id"]]] = {"id": b["id"], "name": b.get("name"), "h": b.get("heightLidar"), "ring": r2(b["outer"])}
for k, v in gis.items():
    out["gis"][(v.get("abbr") or k.split("_")[0]).lower()] = {"name": v["name"], "built": v.get("built"), "ring": r2(v["ring"]), "holes": [r2(h) for h in v.get("holes") or []]}
for p in c["paths"]:
    pts = p["points"]
    keep = [i for i, q in enumerate(pts) if inb(*q, 30)]
    if not keep: continue
    lo, hi = max(0, keep[0] - 1), min(len(pts), keep[-1] + 2)
    out["paths"].append({"id": p["id"], "kind": p.get("kind"), "hw": (p.get("tags") or {}).get("highway") or p.get("hw"), "name": p.get("name"), "points": r2(pts[lo:hi])})
w = json.load(open(ROOT / "packages/saltline/src/campus/hotspots/data/windsor.json"))["gis"]
a, b = w["25"]["ring"], out["gis"]["wdc"]["ring"]
dx = sum(p[0] for p in b) / len(b) - sum(p[0] for p in a) / len(a); dz = sum(p[1] for p in b) / len(b) - sum(p[1] for p in a) / len(a)
out["gis"]["wdc-hall"] = {"name": "Windsor Dining Court high hall (GIS 651)", "built": 2005, "ring": r2([[x + dx, z + dz] for x, z in w["651"]["ring"]]), "holes": []}
for t in c["trees"]:
    x, z = (t["x"], t["z"]) if isinstance(t, dict) else (t[0], t[1])
    if inb(x, z): out["trees"].append([round(x, 1), round(z, 1)])
dst = ROOT / "packages/saltline/src/campus/hotspots/data/alt-dorms-w.json"
json.dump(out, open(dst, "w"), separators=(",", ":"))
print(dst, dst.stat().st_size, len(out["paths"]), len(out["trees"]), sorted(out["osm"]), sorted(out["gis"]))
