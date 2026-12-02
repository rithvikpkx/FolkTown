# Roof profiles of the Windsor-type crescent halls from LiDAR points: for each segment, bins along t (2 m) with
#  - ridge: max z (above ground) of points within |d| < 1.2
#  - fitted gable: robust linear fit h = r - k|d| over 1 < |d| < 6 -> ridge r, slope k, eave at the wall line (w/2)
#  - wall-top estimate per side: median of top points at |d| in [w/2-1.2, w/2-0.3]
# usage: uv run -q --with numpy python profile.py NAME   (reads lidar-NAME.npz, halls-fit.json)
import sys, json, os, numpy as np
D = os.path.join(os.path.dirname(__file__), '../../../data/raw/alt-dorms-w')
name = sys.argv[1]
Z = np.load(f'{D}/lidar-{name}.npz'); P = Z['pts']
gnd = P[P[:, 3] == 2]
fit = json.load(open(f'{D}/halls-fit.json'))
halls = {k: v for k, v in fit.items()} if isinstance(fit, dict) else {h['key']: h for h in fit}
def g0(x, z):  # local ground: median of ground points within 25 m
    m = (np.abs(gnd[:, 0] - x) < 25) & (np.abs(gnd[:, 1] - z) < 25)
    return float(np.median(gnd[m, 2])) if m.sum() > 5 else float(np.median(gnd[:, 2]))
for key, h in halls.items():
    pts = h['pts'] if 'pts' in h else h
    ws = h.get('w', [13, 13.35, 13])
    print(f'== {key}')
    for si in range(len(pts) - 1):
        a, b = np.array(pts[si]), np.array(pts[si + 1]); L = np.linalg.norm(b - a); t = (b - a) / L; n = np.array([-t[1], t[0]])
        mid = (a + b) / 2; G = g0(*mid); w = ws[si] if si < len(ws) else 13
        rel = P[:, :2] - a; tt = rel @ t; dd = rel @ n; hz = P[:, 2] - G
        m = (tt > -3) & (tt < L + 3) & (np.abs(dd) < w / 2 + 3) & (P[:, 3] != 2)
        tt, dd, hz = tt[m], dd[m], hz[m]
        core = (np.abs(dd) > 1) & (np.abs(dd) < w / 2 - 0.6) & (tt > 1.5) & (tt < L - 1.5)
        A = np.stack([np.ones(core.sum()), np.abs(dd[core])], 1); y = hz[core]
        for _ in range(4):
            c, *_ = np.linalg.lstsq(A, y, rcond=None); r = y - A @ c; s = np.median(np.abs(r)) * 1.5 + 0.1; k = np.abs(r) < 2 * s; A, y = A[k], y[k]
        print(f' seg{si} L={L:.1f} ground={G:.2f}  fit ridge={c[0]:.2f} slope={-c[1]:.3f} ({np.degrees(np.arctan(-c[1])):.1f} deg) eave@w/2={c[0] + c[1] * w / 2:.2f}')
        line = []
        for t0 in np.arange(-2, L + 2, 2.0):
            sel = (tt >= t0) & (tt < t0 + 2)
            rid = hz[sel & (np.abs(dd) < 1.2)]; lft = hz[sel & (dd > 1.2)]; rgt = hz[sel & (dd < -1.2)]
            mx = lambda q: f'{q.max():5.1f}' if len(q) else '   - '
            line.append(f'  t={t0:5.1f} ridge {mx(rid)}  L(+n) {mx(lft)}  R(-n) {mx(rgt)}')
        print('\n'.join(line))
