"""Shared helpers: rasterise an AC3D object's faces into its texture's UV space, giving per-texel world position,
normal and face id, so liveries can be painted as functions of world position (see paint-*.py)."""
import sys, os
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from ac2glb import parse_ac, xform, norm


def uv_raster(acpath, size, objfilter):
    """returns pos (H,W,3), nrm (H,W,3), cnt (H,W) number of faces covering texel, spread (H,W) max world distance
    between different faces claiming a texel (to detect shared/overlapping UVs)."""
    mats, objs = parse_ac(acpath)
    W = H = size
    pos = np.zeros((H, W, 3), np.float32); nrm = np.zeros((H, W, 3), np.float32)
    cnt = np.zeros((H, W), np.int32); spread = np.zeros((H, W), np.float32)
    ys, xs = np.mgrid[0:H, 0:W]
    for o in objs:
        if not o["surfs"] or not objfilter(o):
            continue
        Wv = [xform(o["xf"], v) for v in o["verts"]]
        sx, sy = o["texrep"]; ox, oy = o["texoff"]
        for flags, mat, refs in o["surfs"]:
            if flags & 0x0F or len(refs) < 3:
                continue
            p = [Wv[r[0]] for r in refs]
            n = (0.0, 0.0, 0.0)
            for a in range(len(p)):
                b = p[(a + 1) % len(p)]
                n = (n[0] + (p[a][1] - b[1]) * (p[a][2] + b[2]), n[1] + (p[a][2] - b[2]) * (p[a][0] + b[0]), n[2] + (p[a][0] - b[0]) * (p[a][1] + b[1]))
            n = np.array(norm(n), np.float32)
            uv = [((u * sx + ox) * W - 0.5, (1 - (v * sy + oy)) * H - 0.5) for _, u, v in refs]
            for t in range(1, len(refs) - 1):
                A, B, C = uv[0], uv[t], uv[t + 1]
                PA, PB, PC = np.array(p[0]), np.array(p[t]), np.array(p[t + 1])
                x0 = max(0, int(np.floor(min(A[0], B[0], C[0]))) - 1); x1 = min(W - 1, int(np.ceil(max(A[0], B[0], C[0]))) + 1)
                y0 = max(0, int(np.floor(min(A[1], B[1], C[1]))) - 1); y1 = min(H - 1, int(np.ceil(max(A[1], B[1], C[1]))) + 1)
                if x1 < x0 or y1 < y0:
                    continue
                area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])
                if abs(area) < 1e-6:
                    continue
                X = xs[y0:y1 + 1, x0:x1 + 1].astype(np.float32); Y = ys[y0:y1 + 1, x0:x1 + 1].astype(np.float32)
                w0 = ((B[0] - X) * (C[1] - Y) - (B[1] - Y) * (C[0] - X)) / area
                w1 = ((C[0] - X) * (A[1] - Y) - (C[1] - Y) * (A[0] - X)) / area
                w2 = 1 - w0 - w1
                e = -1.0 / max(1.0, abs(area)) ** 0.5  # ~1 px dilation
                m = (w0 >= e) & (w1 >= e) & (w2 >= e)
                if not m.any():
                    continue
                wp = w0[..., None] * PA + w1[..., None] * PB + w2[..., None] * PC
                sl = (slice(y0, y1 + 1), slice(x0, x1 + 1))
                old = cnt[sl] > 0
                d = np.linalg.norm(pos[sl] - wp, axis=-1)
                spread[sl] = np.where(m & old, np.maximum(spread[sl], d), spread[sl])
                pos[sl] = np.where(m[..., None], wp, pos[sl]); nrm[sl] = np.where(m[..., None], n, nrm[sl])
                cnt[sl] += m
    return pos, nrm, cnt, spread
