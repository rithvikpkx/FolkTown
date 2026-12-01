#!/usr/bin/env python3.12
# Measure Memorial Mall from the Google 3D-tiles top-down rasters: walk widths per OSM way, tree tops (canopy local maxima).
import sys, json, math
import numpy as np
from scipy import ndimage as ndi
sys.path.insert(0, 'data/debug')
import topdown as T
X0, Z0, X1, Z1 = -110, 120, 70, 365
MPP = T.MPP
C = T.crop('c', X0, Z0, X1, Z1)
H = T.crop('h', X0, Z0, X1, Z1)
def px(x, z): return int((z - Z0) / MPP), int((x - X0) / MPP)
# ground: grey opening (min over 12 m) then smoothed
g = ndi.minimum_filter(H[::4, ::4], size=int(12 / MPP / 4))
g = ndi.uniform_filter(g, size=int(8 / MPP / 4))
G = np.kron(g, np.ones((4, 4)))[:H.shape[0], :H.shape[1]]
R = H - G
d = json.load(open('packages/saltline/src/campus/hotspots/data/mall.json'))
park = d['park']
def inpoly(x, z, poly):
    r = False; j = len(poly) - 1
    for i in range(len(poly)):
        a, b = poly[j]; c, e = poly[i]
        if (b > z) != (e > z) and x < (c - a) * (z - b) / (e - b) + a: r = not r
        j = i
    return r
out = {'source': 'data/google/topdown via data/debug/topdown.py, measured by memorial-mall measure.py', 'mpp': MPP}
# ---- walk widths ----
cc = C.astype(np.float32)
bright = (cc.min(-1) > 150) & ((cc.max(-1) - cc.min(-1)) < 45) & (R < 0.6)
widths = {}
for p in d['paths']:
    if p['kind'] == 'road' and p['hw'] not in ('pedestrian',): continue
    pts = p['points']; ws = []
    for i in range(len(pts) - 1):
        (xa, za), (xb, zb) = pts[i], pts[i + 1]; L = math.hypot(xb - xa, zb - za)
        if L < 2: continue
        ux, uz = (xb - xa) / L, (zb - za) / L; nx, nz = -uz, ux
        for t in np.arange(1.5, L - 1.5, 2.0):
            cx, cz = xa + ux * t, za + uz * t
            if not (X0 + 8 < cx < X1 - 8 and Z0 + 8 < cz < Z1 - 8): continue
            prof = []
            for s in np.arange(-5, 5.01, 0.1):
                r_, c_ = px(cx + nx * s, cz + nz * s); prof.append(bright[r_, c_])
            prof = np.array(prof); mid = 50
            # walk run containing the centre (allow +-1 m offset of OSM line)
            best = None
            for off in range(0, 11):
                for m in (mid - off, mid + off):
                    if prof[m]: best = m; break
                if best is not None: break
            if best is None: continue
            a = best; b = best
            while a > 0 and prof[a - 1]: a -= 1
            while b < len(prof) - 1 and prof[b + 1]: b += 1
            w = (b - a + 1) * 0.1
            if 1.2 < w < 9.5: ws.append((w, ((a + b) / 2 - mid) * 0.1))
    if len(ws) >= 3:
        arr = np.array(ws)
        widths[p['id']] = {'w': round(float(np.median(arr[:, 0])), 2), 'off': round(float(np.median(arr[:, 1])), 2), 'n': len(ws), 'name': p.get('name'), 'hw': p['hw']}
out['walkWidths'] = widths
# ---- trees: local maxima of residual height ----
Rs = ndi.gaussian_filter(R, 6)
mx = ndi.maximum_filter(Rs, size=int(5.5 / MPP))
peaks = np.argwhere((Rs == mx) & (Rs > 4.0))
trees = []
canopy = Rs > 2.5
for r_, c_ in peaks:
    x = X0 + c_ * MPP; z = Z0 + r_ * MPP
    if not (-68 < x < 30 and 148 < z < 350): continue
    # canopy radius: mean distance to canopy edge along 16 rays
    rads = []
    for k in range(16):
        a = k / 16 * 2 * math.pi; rr = 0
        while rr < 14:
            rr += 0.25; ri, ci = int(r_ + math.sin(a) * rr / MPP), int(c_ + math.cos(a) * rr / MPP)
            if ri < 0 or ci < 0 or ri >= R.shape[0] or ci >= R.shape[1] or Rs[ri, ci] < max(2.5, Rs[r_, c_] * 0.35): break
        rads.append(rr)
    trees.append({'x': round(float(x), 1), 'z': round(float(z), 1), 'h': round(float(R[max(0, r_ - 20):r_ + 20, max(0, c_ - 20):c_ + 20].max()), 1), 'r': round(float(np.median(rads)), 1)})
out['canopyPeaks'] = trees
json.dump(out, open(sys.argv[1], 'w'), indent=1)
print(len(widths), 'ways', len(trees), 'peaks')
for k, v in widths.items(): print(k, v)
for t in trees: print(t)
