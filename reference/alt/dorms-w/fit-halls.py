"""Fit crescent-bar centre-lines to the Windsor GIS rings and list facade projections.
usage: python3 reference/alt/dorms-w/fit-halls.py"""
import json, math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
D = json.load(open(ROOT / "packages/saltline/src/campus/hotspots/data/alt-dorms-w.json"))["gis"]
# rough centre-lines (wing, middle, wing) just to classify edges
ROUGH = {
    "vawt": [[-596, 38], [-574, 20], [-557, 20], [-535, 43]],
    "warn": [[-593, 67], [-571, 90.5], [-558, 90.5], [-534, 66]],
    "wood": [[-612, 76], [-634.8, 99.5], [-634.8, 116.5], [-614, 138]],
    "shly": [[-592, 151], [-571, 128.5], [-559, 128.5], [-535, 151]],
    "duhm": [[-593, 175], [-570, 198.5], [-558, 198.5], [-534, 175]],
}
def unit(a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dz); return (dx / l, dz / l), l
def isect(p, d, q, e):
    den = d[0] * e[1] - d[1] * e[0]; t = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / den; return [p[0] + d[0] * t, p[1] + d[1] * t]
out = {}
for k, rough in ROUGH.items():
    ring = D[k]["ring"]; n = len(ring)
    segs = []
    for i in range(3):
        d, _ = unit(rough[i], rough[i + 1])
        sx = sz = 0
        for j in range(n):
            p, q = ring[j], ring[(j + 1) % n]
            if p == q: continue
            e, L = unit(p, q); c = e[0] * d[0] + e[1] * d[1]
            if L > 3 and abs(c) > 0.95: sx += e[0] * L * (1 if c > 0 else -1); sz += e[1] * L * (1 if c > 0 else -1)
        l = math.hypot(sx, sz); d = (sx / l, sz / l)
        nrm = (-d[1], d[0]); segs.append((d, nrm, rough[i], rough[i + 1]))
    lines = []
    for si, (d, nrm, a, b) in enumerate(segs):
        offs = []
        for i in range(n):
            p, q = ring[i], ring[(i + 1) % n]; e, L = unit(p, q) if p != q else ((1, 0), 0)
            if L < 1.0 or abs(e[0] * d[0] + e[1] * d[1]) < 0.995: continue
            m = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
            t = ((m[0] - a[0]) * d[0] + (m[1] - a[1]) * d[1]); Ls = math.hypot(b[0] - a[0], b[1] - a[1])
            if t < -10 or t > Ls + 10: continue
            o = (m[0] - a[0]) * nrm[0] + (m[1] - a[1]) * nrm[1]
            if abs(o) > 12: continue
            offs.append((o, L, i, t))
        pos = [x for x in offs if x[0] > 0]; neg = [x for x in offs if x[0] < 0]
        # main face = the offset carrying the most length (bin 0.15 m)
        def main(lst, sgn):
            bins = {}
            for o, L, i, t in lst: bins.setdefault(round(o / 0.15), []).append((o, L))
            best = max(bins.values(), key=lambda v: sum(L for _, L in v))
            return sum(o * L for o, L in best) / sum(L for _, L in best)
        print(k, si, len(pos), len(neg)) if not pos or not neg else None
        op, on = main(pos, 1), main(neg, -1)
        mid = (op + on) / 2; w = op - on
        base = (a[0] + nrm[0] * mid, a[1] + nrm[1] * mid)
        proj = [(round(o - (op if o > 0 else on), 2), round(L, 2), round(t, 2), i) for o, L, i, t in offs if abs(o - (op if o > 0 else on)) > 0.12]
        lines.append((base, d, round(w, 2), round(op, 2), round(on, 2), proj))
    v1 = isect(lines[0][0], lines[0][1], lines[1][0], lines[1][1]); v2 = isect(lines[1][0], lines[1][1], lines[2][0], lines[2][1])
    # ends: extreme extent along the wing direction of ring points near the wing centre-line (|offset| < w/2+0.5)
    ends = []
    for si, vi in ((0, v1), (2, v2)):
        base, d, w = lines[si][0], lines[si][1], lines[si][2]
        sgn = -1 if si == 0 else 1; best = None
        for p in ring:
            t = (p[0] - vi[0]) * d[0] + (p[1] - vi[1]) * d[1]; o = (p[0] - vi[0]) * -d[1] + (p[1] - vi[1]) * d[0]
            if abs(o) < w / 2 + 0.2 and t * sgn > 0:
                best = t if best is None or t * sgn > best * sgn else best
        ends.append([round(vi[0] + d[0] * best, 2), round(vi[1] + d[1] * best, 2)])
    pts = [ends[0], [round(v1[0], 2), round(v1[1], 2)], [round(v2[0], 2), round(v2[1], 2)], ends[1]]
    out[k] = {"pts": pts, "w": [l[2] for l in lines]}
    print(k, "pts", pts, "widths", [l[2] for l in lines], "seglen", [round(math.dist(pts[i], pts[i + 1]), 2) for i in range(3)])
    for si, l in enumerate(lines):
        print("  seg", si, "op/on", l[3], l[4], "proj(dOff,L,t,i):", sorted(l[5], key=lambda x: (x[0] > 0, x[2])))
json.dump(out, open(ROOT / "data/raw/alt-dorms-w/halls-fit.json", "w"))
