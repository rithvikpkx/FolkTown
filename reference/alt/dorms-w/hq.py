# height query: percentiles of non-ground LiDAR points (above local ground) in boxes. usage: hq.py NAME "x0 z0 x1 z1" ...
import sys, os, numpy as np
D = os.path.join(os.path.dirname(__file__), '../../../data/raw/alt-dorms-w')
P = np.load(f'{D}/lidar-{sys.argv[1]}.npz')['pts']; g = P[P[:, 3] == 2]
for b in sys.argv[2:]:
    x0, z0, x1, z1 = map(float, b.split()); cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    gm = (np.abs(g[:, 0] - cx) < 30) & (np.abs(g[:, 1] - cz) < 30); G = np.median(g[gm, 2])
    m = (P[:, 0] > x0) & (P[:, 0] < x1) & (P[:, 1] > z0) & (P[:, 1] < z1)
    h = P[m, 2] - G; c = P[m, 3]
    print(f'[{b}] ground {G:.2f} n={m.sum()} ground-pts={int((c == 2).sum())}  p10 {np.percentile(h, 10):.2f} p50 {np.percentile(h, 50):.2f} p90 {np.percentile(h, 90):.2f} max {h.max():.2f}')
