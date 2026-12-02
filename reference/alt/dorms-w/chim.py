# chimney/tower candidates: non-ground points higher than the local fitted roof surface by > 0.9 m inside each hall ring, clustered
import sys, os, json, numpy as np
D = os.path.join(os.path.dirname(__file__), '../../../data/raw/alt-dorms-w')
P = np.load(f'{D}/lidar-windsor.npz')['pts']; g = P[P[:, 3] == 2]
gis = json.load(open(f'{D}/../../../packages/saltline/src/campus/hotspots/data/alt-dorms-w.json'))['gis']
fit = json.load(open(f'{D}/halls-fit.json'))
RID = {'vawt': 18.1, 'warn': 17.6, 'wood': 17.3, 'shly': 17.0, 'duhm': 16.9}
def inpoly(x, z, r):
    c = False; j = len(r) - 1
    for i in range(len(r)):
        if (r[i][1] > z) != (r[j][1] > z) and x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]: c = not c
        j = i
    return c
def segd(x, z, pts):
    best = 1e9
    for a, b in zip(pts[:-1], pts[1:]):
        a, b = np.array(a), np.array(b); d = b - a; t = np.clip(((np.array([x, z]) - a) @ d) / (d @ d), 0, 1); best = min(best, np.linalg.norm(np.array([x, z]) - a - d * t))
    return best
for k, R in RID.items():
    ring = gis[k]['ring']; xs = [p[0] for p in ring]; zs = [p[1] for p in ring]
    m = (P[:, 0] > min(xs)) & (P[:, 0] < max(xs)) & (P[:, 1] > min(zs)) & (P[:, 1] < max(zs)) & (P[:, 3] != 2)
    Q = P[m]; G = np.median(g[(np.abs(g[:, 0] - np.mean(xs)) < 40) & (np.abs(g[:, 1] - np.mean(zs)) < 40), 2])
    hits = []
    for x, z, y, c in Q:
        if not inpoly(x, z, ring): continue
        d = segd(x, z, fit[k]['pts']); roof = R - d  # 45 deg roof
        if y - G > roof + 0.9 and y - G > 11.5: hits.append((x, z, y - G, y - G - roof))
    hits = sorted(hits, key=lambda h: -h[2]); cl = []
    for h in hits:
        for c in cl:
            if np.hypot(c[0] - h[0], c[1] - h[1]) < 2.2: c[4].append(h); break
        else: cl.append([h[0], h[1], h[2], h[3], [h]])
    print(k, 'ground', round(float(G), 2))
    for c in cl:
        a = np.array([q[:3] for q in c[4]]); print(f'   ({a[:,0].mean():.1f},{a[:,1].mean():.1f}) top {a[:,2].max():.1f} n={len(a)} d={segd(a[:,0].mean(), a[:,1].mean(), fit[k]["pts"]):.1f}')
