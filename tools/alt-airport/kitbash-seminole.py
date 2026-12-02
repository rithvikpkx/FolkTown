#!/usr/bin/env python3
"""Kitbash a Piper PA-44 Seminole from the FlightGear AI PA-28 (ac2glb output, built with --skip prop --skip spinner
--skip beacon so the nose engine is gone).
- tapers the PA-28 cowl into the Seminole's pointed nose cone (and stretches it 0.35 m forward)
- lifts the stabilator from the tail cone to the top of the fin (T-tail)
- adds two lofted engine nacelles (white), black spinners and 2-blade props at z = +-1.9 m on the wing
usage: uv run --with numpy python tools/alt-airport/kitbash-seminole.py in.glb out.glb
Input/outputs follow ac2glb conventions: metres, Y up, nose -X, non-indexed float triangles.
"""
import sys, json, struct, math
import numpy as np


def read_glb(path):
    b = open(path, 'rb').read()
    jl = struct.unpack('<I', b[12:16])[0]
    g = json.loads(b[20:20 + jl]); binb = b[20 + jl + 8:]

    def acc(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; n = {'VEC2': 2, 'VEC3': 3}[a['type']]
        return np.frombuffer(binb, np.float32, a['count'] * n, v['byteOffset']).reshape(-1, n).copy()
    prims = []
    for p in g['meshes'][0]['primitives']:
        at = p['attributes']
        prims.append(dict(pos=acc(at['POSITION']), nrm=acc(at['NORMAL']), uv=acc(at['TEXCOORD_0']) if 'TEXCOORD_0' in at else None,
                          mat=g['materials'][p['material']]))
    images = []
    for im in g.get('images', []):
        v = g['bufferViews'][im['bufferView']]
        images.append(dict(data=binb[v['byteOffset']:v['byteOffset'] + v['byteLength']], mime=im['mimeType'], name=im.get('name', '')))
    return prims, images, g.get('textures', [])


def write_glb(path, prims, images, textures):
    bin_ = bytearray(); views = []; accs = []; mats = []; mprims = []

    def view(data, target=None):
        while len(bin_) % 4: bin_.append(0)
        views.append(dict(buffer=0, byteOffset=len(bin_), byteLength=len(data), **({'target': target} if target else {})))
        bin_.extend(data); return len(views) - 1
    imgs = [dict(bufferView=view(im['data']), mimeType=im['mime'], name=im['name']) for im in images]
    for p in prims:
        P = p['pos'].astype(np.float32)
        accs.append(dict(bufferView=view(P.tobytes(), 34962), componentType=5126, count=len(P), type='VEC3', min=P.min(0).tolist(), max=P.max(0).tolist()))
        at = dict(POSITION=len(accs) - 1)
        accs.append(dict(bufferView=view(p['nrm'].astype(np.float32).tobytes(), 34962), componentType=5126, count=len(P), type='VEC3')); at['NORMAL'] = len(accs) - 1
        if p['uv'] is not None:
            accs.append(dict(bufferView=view(p['uv'].astype(np.float32).tobytes(), 34962), componentType=5126, count=len(P), type='VEC2')); at['TEXCOORD_0'] = len(accs) - 1
        mats.append(p['mat']); mprims.append(dict(attributes=at, material=len(mats) - 1, mode=4))
    g = dict(asset=dict(version='2.0', generator='FolkTown kitbash-seminole.py'), scene=0, scenes=[dict(nodes=[0])],
             nodes=[dict(mesh=0, name='seminole')], meshes=[dict(primitives=mprims)], accessors=accs, bufferViews=views,
             materials=mats, buffers=[dict(byteLength=len(bin_))])
    if imgs:
        g.update(images=imgs, textures=textures, samplers=[dict(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=10497)])
    js = json.dumps(g, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    while len(bin_) % 4: bin_.append(0)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(bin_)))
        f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
        f.write(struct.pack('<II', len(bin_), 0x004E4942)); f.write(bin_)


def recompute_normals(pos):
    """flat-ish normals per triangle, then averaged per identical position within crease (60 deg)."""
    T = pos.reshape(-1, 3, 3)
    fn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12
    key = {}
    for i, p in enumerate(np.round(pos, 4)):
        key.setdefault(tuple(p), []).append(i)
    out = np.repeat(fn, 3, axis=0)
    res = out.copy()
    for idx in key.values():
        if len(idx) < 2: continue
        ns = out[idx]
        for a, i in enumerate(idx):
            m = ns @ ns[a] > 0.5
            v = ns[m].sum(0); res[i] = v / (np.linalg.norm(v) + 1e-12)
    return res


def loft(stations, nseg=14):
    """stations: list of (x, yc, ry, rz). Elliptical rings along X, caps at both ends. returns (pos (N,3) tri soup)"""
    rings = []
    for x, yc, ry, rz in stations:
        rings.append([(x, yc + ry * math.cos(2 * math.pi * k / nseg), rz * math.sin(2 * math.pi * k / nseg)) for k in range(nseg)])
    tris = []
    for a, b in zip(rings[:-1], rings[1:]):
        for k in range(nseg):
            k2 = (k + 1) % nseg
            tris += [a[k], b[k], b[k2], a[k], b[k2], a[k2]]
    for ring, rev in ((rings[0], True), (rings[-1], False)):
        c = tuple(np.mean(ring, axis=0))
        for k in range(nseg):
            q = [c, ring[k], ring[(k + 1) % nseg]]
            tris += q[::-1] if rev else q
    return np.array(tris, np.float32)


def orient_outward(pos, centre_fn):
    T = pos.reshape(-1, 3, 3).copy()
    fn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); c = T.mean(1)
    flip = (fn * (c - centre_fn(c))).sum(1) < 0
    T[flip] = T[flip][:, ::-1]
    return T.reshape(-1, 3)


def box(c, ax_len, ax_w, ax_t):
    """oriented box: centre c, half-axes as vectors."""
    c = np.array(c); L, W_, T = map(np.array, (ax_len, ax_w, ax_t))
    corners = [c + sl * L + sw * W_ + st * T for sl in (-1, 1) for sw in (-1, 1) for st in (-1, 1)]
    F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    tris = []
    for a, b, cc, d in F:
        tris += [corners[a], corners[b], corners[cc], corners[a], corners[cc], corners[d]]
    return orient_outward(np.array(tris, np.float32), lambda q: c)


def mat(name, rgb, rough=0.6):
    return dict(name=name, pbrMetallicRoughness=dict(baseColorFactor=list(rgb) + [1.0], metallicFactor=0.0, roughnessFactor=rough), doubleSided=False)


def main():
    src, dst = sys.argv[1:3]
    prims, images, textures = read_glb(src)
    for p in prims:
        P = p['pos']
        T = P.reshape(-1, 3, 3); c = T.mean(1); zx = np.ptp(T[:, :, 2], 1)
        # --- T-tail: the stabilator is the thin slab at x > 3.2, y < 1.35 spanning |z| up to 1.9
        stab = (c[:, 0] > 3.2) & (c[:, 1] < 1.35) & ((np.abs(c[:, 2]) > 0.18) | (zx > 0.3))
        if stab.any():
            S = T[stab]
            dy = 2.70 - S[:, :, 1].min(); dx = 0.12
            S[:, :, 1] += dy; S[:, :, 0] += dx
            # Seminole stabilator is a little narrower (span ~ 3.9 m vs 3.8 here): keep span, add slight sweep-back
            S[:, :, 0] += 0.06 * np.abs(S[:, :, 2])
            T[stab] = S
            print('moved stab tris', stab.sum(), 'dy', round(float(dy), 3))
        # --- nose cone: taper the cowl (x < -1.5, above the nose-gear top at y 0.6) to a point
        V = T.reshape(-1, 3)
        x1, x0, yc = -1.5, -2.4, 0.78
        m = (V[:, 0] < x1) & (V[:, 1] > 0.6) & (np.abs(V[:, 2]) < 0.62)
        t = np.clip((x1 - V[m, 0]) / (x1 - x0), 0, 1)
        f = 1 - 0.78 * t ** 1.5
        V[m, 1] = yc + (V[m, 1] - yc) * f
        V[m, 2] = V[m, 2] * f
        V[m, 0] = V[m, 0] - 0.38 * t ** 1.3
        p['pos'] = V.reshape(-1, 3)
        p['nrm'] = recompute_normals(p['pos']) if m.any() or stab.any() else p['nrm']
    # --- nacelles, spinners, props
    white, black, prop = mat('nacelle-white', (0.93, 0.93, 0.93), 0.45), mat('spinner-black', (0.05, 0.05, 0.05), 0.4), mat('prop-black', (0.07, 0.07, 0.07), 0.5)
    nac, spn, prp = [], [], []
    for side, blade_ang in ((1, 1.15), (-1, -1.3)):
        z0 = 1.9 * side
        st = [(-2.02, 0.80, 0.15, 0.14), (-1.97, 0.80, 0.24, 0.21), (-1.80, 0.81, 0.30, 0.25), (-1.45, 0.82, 0.32, 0.265),
              (-0.95, 0.83, 0.32, 0.265), (-0.45, 0.84, 0.29, 0.24), (0.05, 0.85, 0.24, 0.20), (0.55, 0.86, 0.15, 0.13), (0.95, 0.87, 0.04, 0.04)]
        n = loft(st)
        n[:, 2] += z0
        n = orient_outward(n, lambda q: np.stack([q[:, 0], np.interp(q[:, 0], [s[0] for s in st], [s[1] for s in st]), np.full(len(q), z0)], 1))
        nac.append(n)
        sp = loft([(-2.34, 0.80, 0.0, 0.0), (-2.25, 0.80, 0.09, 0.09), (-2.13, 0.80, 0.14, 0.14), (-2.03, 0.80, 0.145, 0.145)], 10)
        sp[:, 2] += z0
        sp = orient_outward(sp, lambda q: np.stack([np.full(len(q), -2.1), np.full(len(q), 0.80), np.full(len(q), z0)], 1))
        spn.append(sp)
        for k in (0, 1):  # two blades, 0.94 m radius, root 0.12 m
            a = blade_ang + k * math.pi
            d = np.array([0, math.cos(a), math.sin(a)]); w = np.array([0, -math.sin(a), math.cos(a)])
            ctr = np.array([-2.16, 0.80, z0]) + d * 0.53
            prp.append(box(ctr, d * 0.41, w * 0.048 + np.array([0.008, 0, 0]), np.array([0.012, 0, 0])))
    for P_, M_ in ((np.concatenate(nac), white), (np.concatenate(spn), black), (np.concatenate(prp), prop)):
        prims.append(dict(pos=P_, nrm=recompute_normals(P_), uv=None, mat=M_))
    write_glb(dst, prims, images, textures)
    allp = np.concatenate([p['pos'] for p in prims])
    print(json.dumps(dict(out=dst, tris=int(sum(len(p['pos']) for p in prims) // 3), bbox_min=allp.min(0).round(3).tolist(), bbox_max=allp.max(0).round(3).tolist())))


if __name__ == '__main__':
    main()
