import sys, os, json, numpy as np
D = os.path.join(os.path.dirname(__file__), '../../../data/raw/alt-dorms-w')
P = np.load(f'{D}/lidar-windsor.npz')['pts']; g = P[P[:, 3] == 2]
fit = json.load(open(f'{D}/halls-fit.json'))
for k in sys.argv[1].split(','):
  for si, (t0, t1) in [(0, (14, 30)), (2, (4, 20))]:
    a, b = np.array(fit[k]['pts'][si]), np.array(fit[k]['pts'][si + 1]); L = np.linalg.norm(b - a); t = (b - a) / L; n = np.array([-t[1], t[0]])
    G = np.median(g[(np.abs(g[:, 0] - (a[0] + b[0]) / 2) < 30) & (np.abs(g[:, 1] - (a[1] + b[1]) / 2) < 30), 2])
    rel = P[:, :2] - a; tt = rel @ t; dd = rel @ n; m = (tt > t0) & (tt < t1) & (np.abs(dd) < 9) & (P[:, 3] != 2)
    out = []
    for d0 in np.arange(-8.5, 8.5, 0.5):
        s = m & (dd >= d0) & (dd < d0 + 0.5); h = P[s, 2] - G
        out.append(f'{d0:+.1f}:{np.median(h):.1f}' if s.sum() > 2 else f'{d0:+.1f}: - ')
    print(k, si, ' '.join(out))
