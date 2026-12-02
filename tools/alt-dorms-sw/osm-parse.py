"""Parse the OSM API 0.6 bbox dump (data/raw/alt-dorms-sw/osm-map.json) into world-frame site features.

World frame = geo.ts projection (x east, z south, metres). Output: data/raw/alt-dorms-sw/osm-features.json
  {buildings:[{id,tags,outer,inners}], parts:[...], ways:[{id,kind,tags,pts,closed}], nodes:[{id,kind,tags,x,z}]}
Also writes extra-rings.json (Harrison/McCutcheon/South Hall rings) for lidar-crop.py.
Usage: python3 tools/alt-dorms-sw/osm-parse.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data/raw/alt-dorms-sw"
LAT0, LON0, KX, KZ = 40.42728706, -86.91406754, 84666.5, 111195.1


def W(n):
    return [round((n["lon"] - LON0) * KX, 2), round(-(n["lat"] - LAT0) * KZ, 2)]


def main():
    el = json.loads((RAW / "osm-map.json").read_text())["elements"]
    N = {e["id"]: e for e in el if e["type"] == "node"}
    Wy = {e["id"]: e for e in el if e["type"] == "way"}
    pts = lambda w: [W(N[i]) for i in w["nodes"] if i in N]
    out = {"buildings": [], "parts": [], "ways": [], "nodes": []}
    for e in el:
        t = e.get("tags", {})
        if e["type"] == "node" and t:
            kind = next((f"{k}={t[k]}" for k in ("entrance", "amenity", "highway", "natural", "leisure", "man_made", "barrier") if k in t), None)
            if kind:
                out["nodes"].append({"id": e["id"], "kind": kind, "tags": t, "x": W(e)[0], "z": W(e)[1]})
        elif e["type"] == "way":
            p = pts(e)
            closed = e["nodes"][0] == e["nodes"][-1]
            if "building" in t:
                out["buildings"].append({"id": f"way/{e['id']}", "tags": t, "outer": p[:-1] if closed else p, "inners": []})
            elif "building:part" in t:
                out["parts"].append({"id": f"way/{e['id']}", "tags": t, "outer": p[:-1] if closed else p})
            else:
                kind = next((f"{k}={t[k]}" for k in ("highway", "amenity", "leisure", "landuse", "natural", "barrier", "man_made", "area:highway") if k in t), "other")
                out["ways"].append({"id": f"way/{e['id']}", "kind": kind, "tags": t, "pts": p, "closed": closed})
        elif e["type"] == "relation" and t.get("type") == "multipolygon":
            rings = {"outer": [], "inner": []}
            for m in e["members"]:
                if m["type"] == "way" and m["ref"] in Wy:
                    rings.setdefault(m["role"] or "outer", []).append(Wy[m["ref"]]["nodes"])
            def join(segs):
                segs, res = [list(s) for s in segs], []
                while segs:
                    cur = segs.pop(0)
                    while cur[0] != cur[-1]:
                        for i, s in enumerate(segs):
                            if s[0] == cur[-1]:
                                cur += s[1:]; segs.pop(i); break
                            if s[-1] == cur[-1]:
                                cur += s[::-1][1:]; segs.pop(i); break
                        else:
                            break
                    res.append([W(N[i]) for i in cur[:-1] if i in N])
                return res
            outs, ins = join(rings["outer"]), join(rings.get("inner", []))
            rec = {"id": f"relation/{e['id']}", "tags": t, "outer": outs[0] if outs else [], "outers": outs, "inners": ins}
            if "building" in t:
                out["buildings"].append(rec)
            elif "building:part" in t:
                out["parts"].append(rec)
            else:
                out["ways"].append({"id": rec["id"], "kind": next((f"{k}={t[k]}" for k in ("amenity", "leisure", "landuse", "natural") if k in t), "mp"), "tags": t, "pts": rec["outer"], "closed": True, "inners": ins})
    (RAW / "osm-features.json").write_text(json.dumps(out))
    rings = {}
    for b in out["buildings"]:
        nm = b["tags"].get("name", "")
        if any(k in nm for k in ("Harrison", "McCutcheon", "South Hall")) or b["id"] == "way/1558636642":
            nm = nm or "South Hall"
            rings[nm] = b["outer"]
            for i, r in enumerate(b["inners"]):
                rings[f"{nm} inner{i}"] = r
    for p in out["parts"]:
        rings[p["id"]] = p["outer"]
    (RAW / "extra-rings.json").write_text(json.dumps(rings))
    for b in out["buildings"]:
        xs = [p[0] for p in b["outer"]]; zs = [p[1] for p in b["outer"]]
        if xs:
            print(b["id"], b["tags"].get("name"), b["tags"].get("building"), f"x {min(xs):.0f}..{max(xs):.0f} z {min(zs):.0f}..{max(zs):.0f}", "levels", b["tags"].get("building:levels"), "h", b["tags"].get("height"), "inners", len(b["inners"]))


if __name__ == "__main__":
    main()
