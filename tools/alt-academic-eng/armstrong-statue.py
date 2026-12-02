# Neil Armstrong statue (Chas Fagan, 2007) outside Neil Armstrong Hall of Engineering, for team academic-eng (`arms` hotspot).
# 125%-scale bronze of Armstrong as a 1950s Purdue undergraduate in a windbreaker, open-collar shirt, slacks and penny loafers,
# sitting on the edge of a two-block Indiana limestone plinth, right hand on his books + slide rule, left hand on his knee,
# head turned to his left. The plinth is built in JS (hotspots/lib/alt-academic-eng-arms-statue.js); this script makes the figure.
#
# No Blender (owner rule): a numpy port of tools/g7-statue-build.py - MakeHuman CC0 base mesh + default skeleton/weights + CC0
# clothes fitted through .mhclo, FK with Rodrigues rotations, two-bone IK, hand/foot aiming, linear blend skinning, trimesh GLB.
#   uv run --with numpy --with trimesh --with pillow python tools/alt-academic-eng/armstrong-statue.py [--preview]
# Inputs (CC0, MakeHuman community) in data/raw/alt-academic-eng/arms-statue/mh/:
#   base.obj, default.mhskel, default_weights.mhw, caucasian-male-young.target      <- github.com/makehumancommunity/makehuman (makehuman/data)
#   clothes/, hair/ from makehuman_system_assets_cc0.zip                             <- files.makehumancommunity.org/asset_packs/makehuman_system_assets/
# Output: data/raw/alt-academic-eng/arms-statue/out/statue-near.glb, statue-far-src.glb (+ preview PNGs, info.json).
#   node tools/alt-academic-eng/armstrong-statue-pack.mjs then simplifies + meshopt-packs them into public/campus/hifi/arms/.
# Model frame: metres, y up, figure faces +z, his left = +x, origin = ground centre of the lower plinth block.
import json, math, os, sys
import numpy as np
import trimesh

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
MH = os.path.join(ROOT, 'data/raw/alt-academic-eng/arms-statue/mh')
OUT = os.path.join(ROOT, 'data/raw/alt-academic-eng/arms-statue/out')
os.makedirs(OUT, exist_ok=True)
ARGS = sys.argv[1:]
PJ = os.path.join(os.path.dirname(__file__), 'armstrong-statue-pose.json')
P = json.load(open(PJ)) if os.path.exists(PJ) else {}
g = lambda k, d: P.get(k, d)

STATURE = g('stature', 2.25)        # 125% of Armstrong's 5 ft 11 in (1.80 m)
# plinth (must match the JS helper): seat = top of the upper block; its front edge at z = SEAT_Z; figure centre x = SEAT_X
SEAT_Y, SEAT_Z, SEAT_X = g('seatY', 1.12), g('seatZ', 0.45), g('seatX', 0.3)

# ----------------------------------------------------------------------------- MakeHuman loading
def read_obj(path):
    V, F, G, gr = [], [], [], None
    for l in open(path):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('g '): gr = l.split()[1]
        elif l.startswith('f '): F.append([int(t.split('/')[0]) - 1 for t in l.split()[1:]]); G.append(gr)
    return np.array(V), F, G

def read_target(path):
    idx, d = [], []
    for l in open(path):
        if l[0] in '#\n\r ': continue
        p = l.split()
        if len(p) == 4: idx.append(int(p[0])); d.append([float(x) for x in p[1:]])
    return np.array(idx, int), np.array(d).reshape(-1, 3)

def read_mhclo(path):
    refs, dels, sc, mode = [], [], {}, None
    for l in open(path):
        s = l.strip()
        if not s or s.startswith('#'): continue
        p = s.split()
        if p[0] in ('x_scale', 'y_scale', 'z_scale'): sc[p[0][0]] = (int(p[1]), int(p[2]), float(p[3])); continue
        if p[0] == 'verts': mode = 'v'; continue
        if p[0] == 'delete_verts': mode = 'd'; continue
        if mode == 'v' and p[0].lstrip('-').isdigit():
            if len(p) == 1: refs.append(([int(p[0])] * 3, [1, 0, 0], [0, 0, 0]))
            else: refs.append(([int(x) for x in p[:3]], [float(x) for x in p[3:6]], [float(x) for x in p[6:9]]))
        elif mode == 'd':
            i = 0
            while i < len(p):
                if i + 2 < len(p) and p[i + 1] == '-': dels.extend(range(int(p[i]), int(p[i + 2]) + 1)); i += 3
                else: dels.append(int(p[i])); i += 1
        elif mode == 'v': mode = None
    return refs, dels, sc

V0, BF, BG = read_obj(f'{MH}/base.obj')
NV = len(V0)
V = V0.copy()
for t, w in [('caucasian-male-young', 1.0)] + [(k, v) for k, v in g('targets', {}).items()]:
    fp = f'{MH}/{t}.target'
    if os.path.exists(fp):
        i, d = read_target(fp)
        if len(i): V[i] += d * w
SK = json.load(open(f'{MH}/default.mhskel'))
WJ = json.load(open(f'{MH}/default_weights.mhw'))['weights']
BONES = list(SK['bones'].keys())
BI = {b: k for k, b in enumerate(BONES)}
W = np.zeros((NV, len(BONES)), np.float32)
for b, lst in WJ.items():
    for vi, w in lst: W[vi, BI[b]] = w

J = lambda n: V[SK['joints'][n]].mean(0)
HEAD = {b: J(SK['bones'][b]['head']) for b in BONES}
TAIL = {b: J(SK['bones'][b]['tail']) for b in BONES}
PAR = {b: SK['bones'][b]['parent'] for b in BONES}
ORDER, seen = [], set()
def visit(b):
    if b in seen: return
    if PAR[b]: visit(PAR[b])
    seen.add(b); ORDER.append(b)
for b in BONES: visit(b)

def fit(kind, name):
    refs, dels, sc = read_mhclo(f'{MH}/{kind}/{name}/{name}.mhclo')
    s = np.array([abs(V[sc[a][0]][k] - V[sc[a][1]][k]) / sc[a][2] for k, a in enumerate('xyz')])
    CV, CF, _ = read_obj(f'{MH}/{kind}/{name}/{name}.obj')
    R = np.array([r for r, _, _ in refs]); WW = np.array([w for _, w, _ in refs]); O = np.array([o for _, _, o in refs])
    Pc = (V[R] * WW[:, :, None]).sum(1) + O * s
    CW = (W[R] * WW[:, :, None]).sum(1)
    return Pc, CF, CW, set(dels)

# ----------------------------------------------------------------------------- rotations (mathutils replacement)
def rot(axis, deg):
    a = np.asarray(axis, float); a = a / np.linalg.norm(a); t = math.radians(deg)
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + math.sin(t) * K + (1 - math.cos(t)) * K @ K
def rot_to(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); c = np.cross(a, b); s = np.linalg.norm(c); d = float(np.dot(a, b))
    if s < 1e-8: return np.eye(3)
    return rot(c / s, math.degrees(math.atan2(s, d)))
def frame(d, side):   # orthonormal basis: x = d, y = side made orthogonal, z = x cross y
    x = d / np.linalg.norm(d); y = side - x * np.dot(side, x); y /= np.linalg.norm(y)
    return np.stack([x, y, np.cross(x, y)], 1)
def align(d0, s0, d1, s1):   # rotation taking (d0, s0) onto (d1, s1)
    return frame(np.asarray(d1, float), np.asarray(s1, float)) @ frame(np.asarray(d0, float), np.asarray(s0, float)).T
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
nrm = lambda v: np.asarray(v, float) / np.linalg.norm(v)

# ----------------------------------------------------------------------------- pose
# Character frame (MakeHuman rest, decimetres): +Z forward, +X his left, +Y up. Read from the Flickr close-ups (David441491 13188964845,
# 13188976695): upright seated on the block edge, thighs level and slightly apart, shins hanging a little forward, loafers pointing
# forward-down; torso leaning a touch onto the straight-ish right arm (hand flat on the books beside his right hip); left hand resting
# on the left thigh near the knee; head turned ~60 deg to his left (over the left shoulder), chin level.
LOCAL = {
    'spine05': [(X, g('lean0', 0))],
    'spine04': [(Z, g('roll', 3)), (Y, g('twist', 4))],
    'spine03': [(Z, g('roll', 3)), (Y, g('twist', 4)), (X, g('lean2', 2))],
    'spine02': [(X, g('lean3', 0))],
    'neck01': [(Y, g('neckYaw', 15)), (X, g('neck', 0))],
    'neck02': [(Y, g('neckYaw', 15))],
    'head': [(Y, g('look', 30)), (X, g('nod', 0)), (Z, g('tilt', -3))],
}
hipL, hipR = HEAD['upperleg01.L'], HEAD['upperleg01.R']
lenT = np.linalg.norm(TAIL['upperleg02.L'] - HEAD['upperleg01.L']); lenS = np.linalg.norm(TAIL['lowerleg02.L'] - HEAD['lowerleg01.L'])
def ankle(hip, side, spread, shin_deg, th_deg=0):
    th, sh = math.radians(th_deg), math.radians(shin_deg)
    knee = hip + np.array([side * spread, lenT * math.sin(th), lenT * math.cos(th)])
    return knee + np.array([-side * g('feetIn', 0.15), -lenS * math.cos(sh), lenS * math.sin(sh)])
IK = {   # (upper bone, upper end bone, lower bone, lower end bone, target, pole)
    'L_leg': ('upperleg01.L', 'upperleg02.L', 'lowerleg01.L', 'lowerleg02.L', ankle(hipL, 1, g('spreadL', 0.45), g('shinL', 14), g('thighL', -2)), [0, 1, 1]),
    'R_leg': ('upperleg01.R', 'upperleg02.R', 'lowerleg01.R', 'lowerleg02.R', ankle(hipR, -1, g('spreadR', 0.35), g('shinR', 6), g('thighR', -4)), [0, 1, 1]),
    'L_arm': ('upperarm01.L', 'upperarm02.L', 'lowerarm01.L', 'lowerarm02.L', 'kneeL', g('poleL', [1, -0.2, -1])),
    'R_arm': ('upperarm01.R', 'upperarm02.R', 'lowerarm01.R', 'lowerarm02.R', 'hipR', g('poleR', [-0.3, 0, -1])),
}
FOOT = {'foot.L': g('footPitchL', 18), 'foot.R': g('footPitchR', 14)}   # loafers: level heel->toe, then pitched down (deg)
HAND = {  # wrist: world direction wrist->middle knuckle, world direction pinky->index knuckle
    'wrist.R': (g('handDirR', [-0.35, -0.12, 0.93]), [1, 0, 0]),
    'wrist.L': (g('handDirL', [0.15, -0.75, 0.65]), [-1, 0, 0]),
}

def ik_dirs(S, T, a, b, pole):
    d = T - S; L = np.clip(np.linalg.norm(d), abs(a - b) + 1e-3, (a + b) * 0.999); u = d / np.linalg.norm(d)
    c = (a * a + L * L - b * b) / (2 * a * L); sn = math.sqrt(max(0, 1 - c * c))
    pv = np.array(pole, float); pv = pv - u * np.dot(pv, u); pv /= np.linalg.norm(pv)
    E = S + u * a * c + pv * a * sn; T2 = S + u * L
    return E - S, T2 - E

WANT = {}
def fk(prev=None):
    M = {}
    for b in ORDER:
        Mp = M[PAR[b]] if PAR[b] else np.eye(4)
        H = HEAD[b]
        R = np.eye(3)
        for ax, dg in LOCAL.get(b, []): R = R @ rot(ax, dg)
        for nm, (ub, ue, lb, le, T, pole) in IK.items():
            if b == ub:
                S = (Mp @ np.r_[H, 1])[:3]
                if isinstance(T, str):
                    if T == 'kneeL':   # left wrist just above/behind the left knee, resting on the thigh
                        src = prev if prev is not None else M
                        kn = (src['lowerleg01.L'] @ np.r_[HEAD['lowerleg01.L'], 1])[:3] if 'lowerleg01.L' in src else HEAD['lowerleg01.L']
                        T = kn + np.array(g('wristLoff', [0.35, 1.25, -1.3]))
                    else:              # right wrist beside the right hip, over the books on the stone
                        src = prev if prev is not None else M
                        hp = (src['upperleg01.R'] @ np.r_[HEAD['upperleg01.R'], 1])[:3] if 'upperleg01.R' in src else HEAD['upperleg01.R']
                        T = hp + np.array(g('wristRoff', [-1.75, 0.05, 0.25]))
                a_ = np.linalg.norm(TAIL[ue] - HEAD[ub]); b_ = np.linalg.norm(TAIL[le] - HEAD[lb])
                d1, d2 = ik_dirs(S, np.array(T, float), a_, b_, pole); WANT[ub] = (ue, d1); WANT[lb] = (le, d2)
        if b in WANT:
            end, d = WANT[b]
            R = rot_to(TAIL[end] - H, np.linalg.inv(Mp[:3, :3]) @ d)
            if b.startswith('upperarm01') or b.startswith('upperleg01'):   # twist about the limb so the pole side matches
                pass
        if b in FOOT:
            Rp = Mp[:3, :3]; fwd = Rp @ (TAIL[b] - H); fwd[1] = 0; fwd /= np.linalg.norm(fwd)
            pt = math.radians(FOOT[b]); fwd = fwd * math.cos(pt) + np.array([0, -math.sin(pt), 0])
            rf = (TAIL[b] - H).copy(); rf[1] = 0; rf /= np.linalg.norm(rf)
            R = np.linalg.inv(Rp) @ rot_to(rf, fwd)
        if b in HAND:
            side = b[-1]
            d0 = HEAD[f'finger3-1.{side}'] - H; s0 = HEAD[f'finger2-1.{side}'] - HEAD[f'finger5-1.{side}']
            dw, sw = HAND[b]
            R = np.linalg.inv(Mp[:3, :3]) @ align(d0, s0, nrm(dw), nrm(sw))
        L = np.eye(4); L[:3, :3] = R; L[:3, 3] = H - R @ H
        M[b] = Mp @ L
    return M

FING = {'R': g('curlR', 12), 'L': g('curlL', 38)}
for side in 'RL':
    lat = HEAD[f'finger2-1.{side}'] - HEAD[f'finger5-1.{side}']
    for f in range(1, 6):
        for k in range(1, 4):
            b = f'finger{f}-{k}.{side}'
            dirn = TAIL[b] - HEAD[b]
            ax = np.cross(dirn, lat); ax /= np.linalg.norm(ax)
            sgn = g('curlSign', 1) * (1 if side == 'R' else -1)
            amt = FING[side] * (0.4 if f == 1 else 1.0)
            LOCAL[b] = [(tuple(ax), sgn * amt)]

M = fk(fk())
MS = np.stack([M[b] for b in BONES])
def skin(P3, Wt):
    Wn = Wt / np.maximum(Wt.sum(1, keepdims=True), 1e-6)
    T = np.einsum('vb,bij->vij', Wn, MS)
    return np.einsum('vij,vj->vi', T, np.c_[P3, np.ones(len(P3))])[:, :3]
def wpt(b, p): return (M[b] @ np.r_[p, 1])[:3]

# ----------------------------------------------------------------------------- assemble (MakeHuman units)
SUIT = g('suit', 'male_casualsuit05'); SHOES = g('shoes', 'shoes04'); HAIR = g('hair', 'short02')
suit_P, suit_F, suit_W, suit_del = fit('clothes', SUIT)
shoe_P, shoe_F, shoe_W, shoe_del = fit('clothes', SHOES)
parts = []   # (name, verts(posed), faces)
keep = np.ones(NV, bool)
for i in suit_del | shoe_del: keep[i] = False
bodyF = [f for f, gg in zip(BF, BG) if gg in ('body', 'helper-l-eye', 'helper-r-eye') and all(keep[i] for i in f)]
parts.append(('body', skin(V, W), bodyF))
parts.append(('suit', skin(suit_P, suit_W), suit_F))
parts.append(('shoes', skin(shoe_P, shoe_W), shoe_F))
if HAIR:
    hP, hF, hW, _ = fit('hair', HAIR)
    parts.append(('hair', skin(hP, hW), hF))

def tri(F):
    out = []
    for f in F:
        for k in range(1, len(f) - 1): out.append([f[0], f[k], f[k + 1]])
    return np.array(out, int)

# rest stature (dm) of the body without shoes -> metres
bodyIdx = np.unique(np.concatenate([np.array(f) for f, gg in zip(BF, BG) if gg == 'body']))
H_rest = V[bodyIdx, 1].max() - V[bodyIdx, 1].min()
k = STATURE / H_rest
Pb = parts[0][1]
# seat: lowest point of the trousers under the pelvis; knee joints just past the block's front edge
suitPosed = parts[1][1]
pelv = (suit_W[:, [BI['pelvis.L'], BI['pelvis.R'], BI['root']]].sum(1) / np.maximum(suit_W.sum(1), 1e-6)) > 0.3
seat_y = suitPosed[pelv, 1].min()
kneeL, kneeR = wpt('lowerleg01.L', HEAD['lowerleg01.L']), wpt('lowerleg01.R', HEAD['lowerleg01.R'])
knee_z = max(kneeL[2], kneeR[2])
cx = (wpt('root', HEAD['root'])[0])
off = np.array([-cx, -seat_y, -knee_z])
def to_m(p): return (p + off) * k + np.array([SEAT_X, SEAT_Y - g('sink', 0.02), SEAT_Z + g('kneeOver', 0.09)])

meshes = {}
for name, Pp, F in parts:
    T = tri(F)
    used = np.unique(T); remap = -np.ones(len(Pp), int); remap[used] = np.arange(len(used))
    meshes[name] = trimesh.Trimesh(to_m(Pp[used]), remap[T], process=False)

# ----------------------------------------------------------------------------- books + slide rule under the right hand (metres)
palm = to_m((wpt('wrist.R', HEAD['wrist.R']) + wpt('finger3-1.R', HEAD['finger3-1.R'])) / 2)
info = {'k_m_per_dm': k, 'stature': STATURE, 'palm': palm.tolist(), 'seat_y': SEAT_Y, 'seat_z': SEAT_Z}
def box(c, s, yaw=0.0, pitch=0.0):
    b = trimesh.creation.box(extents=s)
    Rm = np.eye(4); Rm[:3, :3] = rot(Y, yaw) @ rot(X, pitch); b.apply_transform(Rm); b.apply_translation(c); return b
props = []
bx, bz = palm[0] + g('bookDx', 0.02), palm[2] + g('bookDz', -0.02)
top = SEAT_Y
for (w, h, d, yaw, dx, dz) in g('books', [(0.30, 0.04, 0.24, -12, 0.0, 0.0), (0.28, 0.035, 0.22, 8, 0.01, -0.01)]):
    props.append(box([bx + dx, top + h / 2, bz + dz], [w, h, d], yaw)); top += h
# open notebook / loose sheets fanned out in front of the books, and the slide rule laid across the top book
props.append(box([bx + 0.06, SEAT_Y + 0.004, bz + 0.2], [0.34, 0.008, 0.26], 20))
props.append(box([bx - 0.02, top + 0.009, bz - 0.06], [0.42, 0.018, 0.055], -25))
meshes['props'] = trimesh.util.concatenate(props)
meshes['props'].unmerge_vertices()   # flat-shaded boxes: per-face vertices so the exported normals are the face normals
info['books_top'] = top

# ----------------------------------------------------------------------------- merge, weld, patina vertex colours
fig = trimesh.util.concatenate([meshes[n] for n in ['body', 'suit', 'shoes'] + (['hair'] if HAIR else [])])
fig.merge_vertices(merge_tex=True, merge_norm=True)
fig.remove_unreferenced_vertices()
allm = trimesh.util.concatenate([fig, meshes['props']])
print('tris figure', len(fig.faces), 'props', len(meshes['props'].faces), 'total', len(allm.faces))

def patina(m):
    v = m.vertices; n = m.vertex_normals
    nb = m.vertex_neighbors
    lap = np.zeros_like(v)
    for i, ns in enumerate(nb):
        if ns: lap[i] = v[ns].mean(0) - v[i]
    el = np.array([np.linalg.norm(v[ns] - v[i], axis=1).mean() if ns else 1 for i, ns in enumerate(nb)])
    cv = -(lap * n).sum(1) / np.maximum(el, 1e-4)          # >0 convex (raised), <0 concave (crevice)
    for _ in range(3):   # smooth the signal over neighbours
        cv = np.array([0.5 * cv[i] + 0.5 * (cv[ns].mean() if ns else cv[i]) for i, ns in enumerate(nb)])
    c = np.clip(cv * g('cvGain', 2.2), -1, 1)
    up = np.clip(n[:, 1], 0, 1)
    # factors relative to the material colour (the JS sets the highlight bronze as base colour); linear
    base = np.array(g('patBase', [0.42, 0.36, 0.30]))
    crev = np.array(g('patCrev', [0.16, 0.19, 0.14]))     # dark, slightly green in the folds
    high = np.array(g('patHigh', [1.0, 0.86, 0.66]))      # rubbed / sun-faded raised areas
    t_hi = np.clip(c, 0, 1)[:, None]; t_lo = np.clip(-c, 0, 1)[:, None]
    col = base * (1 - t_hi - t_lo) + high * t_hi + crev * t_lo
    col = col * (0.85 + 0.25 * up[:, None])
    # visitors rub the knees and the loafer toes: lighter, warmer there
    return np.clip(col, 0, 1)
col = patina(fig)
fig.visual = trimesh.visual.ColorVisuals(fig, vertex_colors=np.c_[(col * 255).round(), np.full(len(col), 255)].astype(np.uint8))
pr = meshes['props']; pr.visual = trimesh.visual.ColorVisuals(pr, vertex_colors=np.tile([110, 95, 78, 255], (len(pr.vertices), 1)).astype(np.uint8))

bb = allm.bounds
info.update({'bounds': bb.tolist(), 'tris': int(len(allm.faces)), 'kneeL': to_m(kneeL).tolist(), 'kneeR': to_m(kneeR).tolist(),
             'ankleL': to_m(wpt('foot.L', HEAD['foot.L'])).tolist(), 'ankleR': to_m(wpt('foot.R', HEAD['foot.R'])).tolist(),
             'headTop': float(meshes['body'].vertices[:, 1].max())})
json.dump(info, open(f'{OUT}/info.json', 'w'), indent=1)
print('INFO', json.dumps(info))

if '--export' in ARGS or '--preview' not in ARGS:
    sc = trimesh.Scene(); sc.add_geometry(fig, node_name='figure', geom_name='figure'); sc.add_geometry(pr, node_name='books', geom_name='books')
    open(f'{OUT}/statue-near.glb', 'wb').write(trimesh.exchange.gltf.export_glb(sc, include_normals=True))
    print('wrote', f'{OUT}/statue-near.glb')

# ----------------------------------------------------------------------------- quick previews (numpy/PIL painter's renderer)
if '--preview' in ARGS:
    from PIL import Image, ImageDraw
    PL = np.array(g('plinth', {}).get('lower', [-1.15, 1.05, 0.06, 0.76, -0.5, 0.5]) if isinstance(g('plinth', {}), dict) else [-1.15, 1.05, 0.06, 0.76, -0.5, 0.5])
    blocks = [box([(-1.15 + 1.05) / 2, 0.41, 0.0], [2.2, 0.70, 1.0]), box([(-0.85 + 1.35) / 2, 0.94, 0.0], [2.2, 0.36, 0.84])]
    stone = trimesh.util.concatenate(blocks)
    def render(name, az, el=8, dist=6.0, tgt=(0.3, 1.0, 0.0), res=700, fov=32):
        a, e = math.radians(az), math.radians(el)
        eye = np.array(tgt) + dist * np.array([math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)])
        f = nrm(np.array(tgt) - eye); r = nrm(np.cross(f, [0, 1, 0])); u = np.cross(r, f)
        img = Image.new('RGB', (res, res), (200, 205, 212)); dr = ImageDraw.Draw(img)
        L = nrm([0.4, 0.8, 0.5])
        polys = []
        for m, colr in [(stone, None), (allm, 'b')]:
            vv = m.vertices - eye; cam = np.stack([vv @ r, vv @ u, vv @ f], 1)
            s = res / 2 / math.tan(math.radians(fov / 2))
            xy = np.stack([res / 2 + s * cam[:, 0] / cam[:, 2], res / 2 - s * cam[:, 1] / cam[:, 2]], 1)
            fn = m.face_normals; tri_ = m.faces
            vis = (fn @ -f) > -0.2
            sh = np.clip(fn @ L, 0, 1) * 0.75 + 0.25
            if colr is None: cc = np.array([0.86, 0.82, 0.74])[None] * sh[:, None]
            else:
                vc = np.ones((len(m.vertices), 3)) * 0.6
                try: vc = m.visual.vertex_colors[:, :3] / 255.0
                except Exception: pass
                cc = vc[tri_].mean(1) * np.array([0.55, 0.40, 0.28]) * 1.6 * sh[:, None]
            depth = cam[tri_, 2].mean(1)
            for i in np.where(vis)[0]: polys.append((depth[i], [tuple(p) for p in xy[tri_[i]]], tuple((np.clip(cc[i], 0, 1) * 255).astype(int))))
        polys.sort(key=lambda t: -t[0])
        for _, pts, c in polys: dr.polygon(pts, fill=c)
        img.save(f'{OUT}/prev-{name}.png')
    for nm, az, el in [('front', 0, 6), ('ref1', -28, 4), ('left', 90, 6), ('right', -90, 6), ('back', 180, 10), ('top', 0, 70)]:
        render(nm, az, el)
    print('previews in', OUT)
