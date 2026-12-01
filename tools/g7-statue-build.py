# "The Boilermaker" statue (Jon Hair, 2005) for FolkTown props-statue: posed bronze figure from the CC0 MakeHuman base mesh.
# Blender headless:  /opt/homebrew/bin/blender -b -P tools/g7-statue-build.py -- [--render] [--export]
# Inputs (CC0, MakeHuman community): /tmp/g7s/mh/ base.obj, default.mhskel, default_weights.mhw, macro targets, clothes/ (system asset pack)
#   https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data
#   https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip
# Output: /tmp/g7s/out/statue-near.glb, statue-far.glb (+ preview PNGs). tools/g7-statue-pack.mjs compresses them into public/.
# Frame of the exported model: metres, y up, the figure faces +Z, origin = centre of the pedestal top (feet stand on y = 0).
import bpy, bmesh, json, math, os, sys
import numpy as np
from mathutils import Matrix, Vector

MH = '/tmp/g7s/mh'
OUT = '/tmp/g7s/out'
os.makedirs(OUT, exist_ok=True)
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
FIG_H = 7.1          # bronze figure height (feet to top of hammer), m: "an 18-foot, 5,400-pound bronze statue" (Purdue News 2005)
# ----------------------------------------------------------------------------- MakeHuman loading
def read_obj(path):
    V, F, G, g = [], [], [], None
    for l in open(path):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('g '): g = l.split()[1]
        elif l.startswith('f '): F.append([int(t.split('/')[0]) - 1 for t in l.split()[1:]]); G.append(g)
    return np.array(V), F, G

def read_target(path):
    idx, d = [], []
    for l in open(path):
        if l[0] in '#\n\r ': continue
        p = l.split()
        if len(p) == 4: idx.append(int(p[0])); d.append([float(x) for x in p[1:]])
    return np.array(idx), np.array(d)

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
for t, w in [('caucasian-male-young', 1.0), ('universal-male-young-maxmuscle-averageweight', 1.0)]:
    i, d = read_target(f'{MH}/{t}.target'); V[i] += d * w
SK = json.load(open(f'{MH}/default.mhskel'))
WJ = json.load(open(f'{MH}/default_weights.mhw'))['weights']
BONES = list(SK['bones'].keys())
BI = {b: k for k, b in enumerate(BONES)}
W = np.zeros((NV, len(BONES)), np.float32)
for b, lst in WJ.items():
    for vi, w in lst: W[vi, BI[b]] = w

# heroic bulk (coordinator: chest/shoulders/arms ~1.4x): per-bone displacement fields blended by the skin weights, applied to the
# rest mesh before the joints are computed (joints are vertex groups, so the skeleton and the fitted clothes follow).
_P0 = json.load(open(os.path.join(os.path.dirname(__file__), 'g7-statue-pose.json'))) if os.path.exists(os.path.join(os.path.dirname(__file__), 'g7-statue-pose.json')) else {}
BULK = _P0.get('bulk', 1.0)
if BULK != 1.0:
    _J = lambda n: V[SK['joints'][n]].mean(0)
    H0 = {b: _J(SK['bones'][b]['head']) for b in BONES}; T0 = {b: _J(SK['bones'][b]['tail']) for b in BONES}
    D = np.zeros_like(V); g = BULK - 1.0
    tors = {'spine01': 1.0, 'spine02': 0.95, 'spine03': 0.8, 'spine04': 0.45, 'spine05': 0.2, 'breast.L': 1.0, 'breast.R': 1.0,
            'clavicle.L': 1.0, 'clavicle.R': 1.0, 'shoulder01.L': 1.0, 'shoulder01.R': 1.0, 'neck01': 0.35}
    for b, f in tors.items():
        if b not in BI: continue
        w = W[:, BI[b]][:, None]; c = H0[b]
        d = np.zeros_like(V); d[:, 0] = V[:, 0] * g * f; d[:, 2] = (V[:, 2] - c[2]) * g * f * 0.45
        D += w * d
    for side in 'LR':
        sx = H0[f'upperarm01.{side}'][0]
        for b in BONES:
            if not b.endswith('.' + side): continue
            arm = b.startswith(('upperarm', 'lowerarm')); hand = b.startswith(('wrist', 'finger', 'metacarpal'))
            if not (arm or hand): continue
            w = W[:, BI[b]][:, None]
            d = np.zeros_like(V); d[:, 0] = sx * g
            if arm:
                a, e = H0[b], T0[b]; u = (e - a) / np.linalg.norm(e - a)
                r = (V - a) - np.outer((V - a) @ u, u); d += r * (g * 0.9)
            else:
                d += (V - H0[f'wrist.{side}']) * (g * 0.45)
            D += w * d
    for b in BONES:   # legs a little heavier too
        if b.startswith(('upperleg', 'lowerleg')):
            a, e = H0[b], T0[b]; u = (e - a) / np.linalg.norm(e - a); w = W[:, BI[b]][:, None]
            D += w * ((V - a) - np.outer((V - a) @ u, u)) * (g * 0.4)
    V = V + D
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

def fit(name):
    refs, dels, sc = read_mhclo(f'{MH}/clothes/{name}/{name}.mhclo')
    s = np.array([abs(V[sc[a][0]][k] - V[sc[a][1]][k]) / sc[a][2] for k, a in enumerate('xyz')])
    CV, CF, _ = read_obj(f'{MH}/clothes/{name}/{name}.obj')
    P = np.array([sum(w * V[i] for i, w in zip(r, ww)) + np.array(o) * s for r, ww, o in refs])
    CW = np.array([sum(w * W[i] for i, w in zip(r, ww)) for r, ww, o in refs])
    return P, CF, CW, set(dels)

# ----------------------------------------------------------------------------- pose (FK + linear blend skinning)
def rot(axis, deg):
    return np.array(Matrix.Rotation(math.radians(deg), 3, Vector(axis)))
def rot_to(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); c = np.cross(a, b); s = np.linalg.norm(c); d = float(np.dot(a, b))
    if s < 1e-8: return np.eye(3)
    return rot(c / s, math.degrees(math.atan2(s, d)))
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)

# Character frame: +Z forward, +X = his left, +Y up. Pose read from tour-Greek-1 + Mapillary 320337316269232 / 2812524272357093:
# wide stride (left foot forward beside the anvil block, right leg trailing straight back), torso bent ~30 deg over the anvil and turned
# a little to his left, right arm raised straight up with the elbow slightly bent and the fist over the hard hat, left arm reaching
# forward/down to the plate on the anvil, head bowed toward the work.
P = json.load(open(os.path.join(os.path.dirname(__file__), 'g7-statue-pose.json'))) if os.path.exists(os.path.join(os.path.dirname(__file__), 'g7-statue-pose.json')) else {}
LOCAL = {   # bone: list of (axis, deg) in the rest frame, applied after the parent (local rotations)
    'spine05': [(X, P.get('lean0', 8))],
    'spine04': [(X, P.get('lean1', 8)), (Y, P.get('twist', 6))],
    'spine03': [(X, P.get('lean2', 8)), (Y, P.get('twist', 6))],
    'spine02': [(X, P.get('lean3', 6))],
    'spine01': [(X, P.get('lean4', 2))],
    'neck01': [(X, P.get('neck', 12))],
    'head': [(X, P.get('nod', 18)), (Y, P.get('look', 10))],
}
# Two-bone IK chains (dm, rest-mesh units; ground = -8.45, rest pelvis 0.56): (upper bone, upper end bone, lower bone, lower end bone, target, pole)
IK = {
    'L_leg': ('upperleg01.L', 'upperleg02.L', 'lowerleg01.L', 'lowerleg02.L', P.get('ankleL', [2.5, -7.45, 2.7]), [0.4, 0, 1]),
    'R_leg': ('upperleg01.R', 'upperleg02.R', 'lowerleg01.R', 'lowerleg02.R', P.get('ankleR', [-2.3, -7.45, -3.5]), [-0.2, 0, 1]),
    'L_arm': ('upperarm01.L', 'upperarm02.L', 'lowerarm01.L', 'lowerarm02.L', P.get('wristL', [2.6, -0.4, 4.4]), P.get('poleL', [1, 0.2, -0.6])),
    'R_arm': ('upperarm01.R', 'upperarm02.R', 'lowerarm01.R', 'lowerarm02.R', P.get('wristR', 'auto'), P.get('poleR', [-1, 0, -0.3])),
}
ROOT_DROP = P.get('drop', 1.0)
AIM = {}
FOOT_FLAT = ['foot.L', 'foot.R']   # rotate feet so the sole is level in world space
WANT = {}

def ik_dirs(S, T, a, b, pole):
    d = T - S; L = np.clip(np.linalg.norm(d), abs(a - b) + 1e-3, (a + b) * 0.999); u = d / np.linalg.norm(d)
    c = (a * a + L * L - b * b) / (2 * a * L); sn = math.sqrt(max(0, 1 - c * c))
    pv = np.array(pole, float); pv = pv - u * np.dot(pv, u); pv /= np.linalg.norm(pv)
    E = S + u * a * c + pv * a * sn; T2 = S + u * L
    return E - S, T2 - E

def fk():
    M = {}
    for b in ORDER:
        Mp = M[PAR[b]] if PAR[b] else np.eye(4)
        H = HEAD[b]
        R = np.eye(3)
        for ax, dg in LOCAL.get(b, []): R = R @ rot(ax, dg)
        for nm, (ub, ue, lb, le, T, pole) in IK.items():
            if b == ub:
                S = (Mp @ np.r_[H, 1])[:3]
                if isinstance(T, str):  # right fist above the hat: from the posed head top
                    ht = (M['head'] @ np.r_[TAIL['head'], 1])[:3]; T = ht + np.array(P.get('fistOff', [-0.9, 1.6, 0.2]))
                a_ = np.linalg.norm(TAIL[ue] - HEAD[ub]); b_ = np.linalg.norm(TAIL[le] - HEAD[lb])
                d1, d2 = ik_dirs(S, np.array(T, float), a_, b_, pole); WANT[ub] = (ue, d1); WANT[lb] = (le, d2)
        if b in WANT:
            end, d = WANT[b]
            rest = TAIL[end] - H
            R = rot_to(rest, np.linalg.inv(Mp[:3, :3]) @ d)
        if b in FOOT_FLAT:
            # sole direction (heel->toe) in rest is ~horizontal; undo the accumulated pitch/roll of the parent
            Rp = Mp[:3, :3]; fwd = Rp @ (TAIL[b] - H); fwd[1] = 0; fwd /= np.linalg.norm(fwd)
            rf = (TAIL[b] - H).copy(); rf[1] = 0; rf /= np.linalg.norm(rf)
            R = np.linalg.inv(Rp) @ rot_to(rf, fwd)
        L = np.eye(4); L[:3, :3] = R; L[:3, 3] = H - R @ H
        if b == 'root': L[1, 3] -= ROOT_DROP
        M[b] = Mp @ L
    return M

def curl(M):  # fingers: right fist around the hammer handle, left hand gripping the plate edge
    pass

FING = {'R': P.get('curlR', 75), 'L': P.get('curlL', 40)}
for side in 'RL':
    lat = HEAD[f'finger2-1.{side}'] - HEAD[f'finger5-1.{side}']
    for f in range(1, 6):
        for k in range(1, 4):
            b = f'finger{f}-{k}.{side}'
            dirn = TAIL[b] - HEAD[b]
            ax = np.cross(dirn, lat); ax /= np.linalg.norm(ax)
            sgn = P.get('curlSign', 1) * (1 if side == 'R' else -1)
            amt = FING[side] * (0.6 if f == 1 else 1.0)
            LOCAL[b] = [(tuple(ax), sgn * amt)]

M = fk()
MS = np.stack([M[b] for b in BONES])                      # (B,4,4)
def skin(P3, Wt):
    Wn = Wt / np.maximum(Wt.sum(1, keepdims=True), 1e-6)
    ph = np.c_[P3, np.ones(len(P3))]
    T = np.einsum('vb,bij->vij', Wn, MS)
    return np.einsum('vij,vj->vi', T, ph)[:, :3]

# ----------------------------------------------------------------------------- assemble meshes
side_arm = [BI[b] for b in BONES if b.startswith(('lowerarm', 'wrist', 'finger', 'metacarpal'))]
cut_arm = side_arm + [BI['upperarm02.L'], BI['upperarm02.R']]
shirt_P, shirt_F, shirt_W, shirt_del = fit('male_casualsuit03')
boot_P, boot_F, boot_W, boot_del = fit('shoes03')
forearm = W[:, side_arm].sum(1) > 0.05
upper2 = W[:, [BI['upperarm02.L'], BI['upperarm02.R'], BI['upperarm01.L'], BI['upperarm01.R'], BI['shoulder01.L'], BI['shoulder01.R']]].sum(1) > 0.02
keep_body = np.ones(NV, bool)
for i in shirt_del | boot_del:
    if not (forearm[i] or upper2[i]): keep_body[i] = False

def faces_keep(F, ok):
    return [f for f in F if all(ok[i] for i in f)]
body_ok = keep_body.copy()
bodyF = [f for f, g in zip(BF, BG) if g in ('body', 'helper-l-eye', 'helper-r-eye') and all(body_ok[i] for i in f)]
# short sleeves: drop shirt faces on the lower half of the upper arm and below
sl = shirt_W[:, cut_arm].sum(1) / np.maximum(shirt_W.sum(1), 1e-6)
shirtF = faces_keep(shirt_F, sl < P.get('sleeve', 0.45))

def new_obj(name, P3, F, smooth=True):
    me = bpy.data.meshes.new(name)
    used = sorted({i for f in F for i in f}); remap = {o: n for n, o in enumerate(used)}
    me.from_pydata([tuple(P3[i]) for i in used], [], [[remap[i] for i in f] for f in F])
    me.update()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    for p in me.polygons: p.use_smooth = smooth
    return ob

for o in list(bpy.data.objects): bpy.data.objects.remove(o)
Pb = skin(V, W); Ps = skin(shirt_P, shirt_W); Pt = skin(boot_P, boot_W)
ob_body = new_obj('body', Pb, bodyF)
ob_shirt = new_obj('clothes', Ps, shirtF)
ob_boot = new_obj('boots', Pt, boot_F)
for ob, lv, th in [(ob_shirt, 1, 0.06), (ob_boot, 1, 0)]:
    if th:
        m = ob.modifiers.new('sol', 'SOLIDIFY'); m.thickness = th; m.offset = 1
    m = ob.modifiers.new('sub', 'SUBSURF'); m.levels = lv; m.render_levels = lv

# long leather apron (tour-Greek-1: bib from the chest, skirt to below the knees): a grid laid over the rest-pose front envelope of the
# body + shirt, skinned with weights averaged from nearby body vertices so it bends with the torso and drapes over the striding thighs.
AP = P.get('apron', {})
if AP.get('on', 1):
    armS = shirt_W[:, cut_arm + [BI['upperarm01.L'], BI['upperarm01.R']]].sum(1) / np.maximum(shirt_W.sum(1), 1e-6)
    ENV = np.r_[V[keep_body & ~forearm & ~upper2], shirt_P[armS < 0.2]]
    ys = np.linspace(AP.get('top', 4.6), AP.get('bot', -5.2), 26); nx = 15
    def half_w(y):  # bib narrow, widening below the waist
        t = np.clip((AP.get('top', 4.6) - y) / 3.2, 0, 1); return AP.get('bibW', 1.15) + (AP.get('skirtW', 1.85) - AP.get('bibW', 1.15)) * t ** 0.7
    G = []
    for y in ys:
        hw = half_w(y); row = []
        for x in np.linspace(-hw, hw, nx):
            sel = ENV[(np.abs(ENV[:, 1] - y) < 0.3) & (np.abs(ENV[:, 0] - x) < 0.9) & (ENV[:, 2] > -0.5)]
            z = sel[:, 2].max() if len(sel) else 0.0
            row.append([x, y, z])
        G.append(row)
    G = np.array(G)
    for k_ in range(len(ys)):   # skirt: monotone non-decreasing z going down from the belly (hangs, doesn't tuck between legs)
        if ys[k_] < AP.get('waist', 1.4) and k_ > 0: G[k_, :, 2] = np.maximum(G[k_, :, 2], G[k_ - 1, :, 2] - 0.05)
    for _ in range(4):          # smooth across the row so the apron spans the gap between the thighs
        G[:, 1:-1, 2] = np.maximum(G[:, 1:-1, 2], (G[:, :-2, 2] + G[:, 2:, 2]) / 2)
    G[:, :, 2] += AP.get('off', 0.3) * np.clip(np.arange(len(ys)) / 4.0, 0.35, 1.0)[:, None]   # bib top hugs the chest
    AV = G.reshape(-1, 3)
    AF = [[r * nx + c, r * nx + c + 1, (r + 1) * nx + c + 1, (r + 1) * nx + c] for r in range(len(ys) - 1) for c in range(nx - 1)]
    AW = np.zeros((len(AV), len(BONES)), np.float32)
    Vb = V[keep_body]; Wb = W[keep_body]
    for i, p in enumerate(AV):
        d2 = ((Vb - p) ** 2).sum(1); nn = np.argpartition(d2, 60)[:60]
        ww = 1 / (np.sqrt(d2[nn]) + 0.3); AW[i] = (Wb[nn] * ww[:, None]).sum(0) / ww.sum()
        # the trailing right leg must not drag the skirt back: hand its weight to the hips; keep only part of the forward left thigh
        for b in BONES:
            if b.startswith(('upperleg', 'lowerleg', 'foot')):
                keep = AP.get('legL', 0.5) if b.endswith('.L') else 0.0
                AW[i, BI['root']] += AW[i, BI[b]] * (1 - keep); AW[i, BI[b]] *= keep
    ob_ap = new_obj('apron', skin(AV, AW), AF)
    m = ob_ap.modifiers.new('sol', 'SOLIDIFY'); m.thickness = AP.get('th', 0.12); m.offset = 0
    m = ob_ap.modifiers.new('sub', 'SUBSURF'); m.levels = 1; m.render_levels = 1

# rigid props carried by bones: build in the rest frame (dm units) and transform with the bone matrix
def upd(): bpy.context.view_layer.update()
def xf(ob, bone):
    upd(); ob.matrix_world = Matrix([list(r) for r in M[bone]]) @ ob.matrix_world

def add_prim(kind, **kw):
    getattr(bpy.ops.mesh, 'primitive_' + kind + '_add')(**kw); return bpy.context.active_object

# hard hat: dome + brim + crown ridge over the rest-pose head
hc = np.array([0.0, 7.85, 0.05])
hat = add_prim('uv_sphere', segments=32, ring_count=12, radius=1.0, location=tuple(hc))
bm = bmesh.new(); bm.from_mesh(hat.data)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.02], context='VERTS')
bm.to_mesh(hat.data); bm.free()
hat.scale = (1.06, 1.16, 1.05); hat.rotation_euler = (math.radians(-90 + P.get('hatTilt', -8)), 0, 0)
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
hat.location = tuple(hc + [0, 0.15, 0])
brim = add_prim('cylinder', vertices=40, radius=1.0, depth=0.12, location=tuple(hc + [0, 0.18, 0.12]))
brim.scale = (P.get('brimX', 1.32), P.get('brimZ', 1.5), 1); brim.rotation_euler = (math.radians(-90 + P.get('hatTilt', -8)), 0, 0)
for o in (hat, brim):
    m = o.modifiers.new('bev', 'BEVEL') if o is not hat else None
    if m: m.width = 0.04; m.segments = 2
    xf(o, 'head')

# blacksmith's hammer in the right fist: handle along the fist's lateral axis, head just above the fist
fist = (HEAD['finger3-1.R'] + HEAD['finger2-1.R'] + HEAD['metacarpal2.R']) / 3
latR = HEAD['finger2-1.R'] - HEAD['finger5-1.R']; latR /= np.linalg.norm(latR)
hl = P.get('handle', 3.4)
hammer_parts = []
handle = add_prim('cylinder', vertices=12, radius=0.17, depth=hl, location=(0, 0, 0))
hammer_parts.append((handle, 0.0))
hhead = add_prim('cube', size=1, location=(0, 0, 0)); hhead.scale = (0.55, 0.55, 1.9)
hammer_parts.append((hhead, None))
bv = hhead.modifiers.new('bev', 'BEVEL'); bv.width = 0.06; bv.segments = 2
# orient: local z of the handle = lat axis; handle centre a bit toward the index side; head at the index-side end
q = Vector((0, 0, 1)).rotation_difference(Vector(latR))
handle.rotation_euler = q.to_euler(); handle.location = tuple(fist + latR * (hl * 0.5 - 0.9))
# head: long axis perpendicular to the handle and to the forearm (points fore/aft in the swing plane)
farm = TAIL['lowerarm02.R'] - HEAD['lowerarm01.R']; farm /= np.linalg.norm(farm)
hax = np.cross(latR, farm); hax /= np.linalg.norm(hax)
basis = Matrix([list(np.cross(latR, hax)), list(latR), list(hax)]).transposed()
hhead.rotation_euler = basis.to_euler(); hhead.location = tuple(fist + latR * (hl - 0.9 + 0.2))
for o, _ in hammer_parts: xf(o, 'wrist.R')

# ----------------------------------------------------------------------------- scale to metres and place feet on y = 0
bpy.ops.object.select_all(action='DESELECT')
fig = [o for o in bpy.data.objects]
upd(); dg = bpy.context.evaluated_depsgraph_get()
def bbox(objs):
    pts = []
    for o in objs:
        e = o.evaluated_get(dg); me = e.to_mesh()
        pts += [tuple(o.matrix_world @ v.co) for v in me.vertices]
        e.to_mesh_clear()
    return np.array(pts)
pts = bbox(fig)
lo, hi = pts.min(0), pts.max(0)
k = FIG_H / (hi[1] - lo[1])
# feet: centre between the two ankles
anc = (np.array(M['foot.L'] @ np.r_[HEAD['foot.L'], 1])[:3] + np.array(M['foot.R'] @ np.r_[HEAD['foot.R'], 1])[:3]) / 2
S = Matrix.Diagonal((k, k, k, 1)) @ Matrix.Translation((-anc[0], -lo[1], -anc[2] - P.get('back', 0.0)))
for o in fig: o.matrix_world = S @ o.matrix_world
info = {'k_m_per_dm': k, 'fig_h': FIG_H, 'feetL': None}
def wpt(b, p): return list(np.array(S) @ np.r_[np.array(M[b] @ np.r_[p, 1])[:3], 1])[:3]
info['fist'] = wpt('wrist.R', fist); info['handL'] = wpt('wrist.L', HEAD['finger3-1.L']); info['ankleL'] = wpt('foot.L', HEAD['foot.L']); info['ankleR'] = wpt('foot.R', HEAD['foot.R'])
info['toeL'] = wpt('toe1-1.L', TAIL['toe1-1.L']); info['toeR'] = wpt('toe1-1.R', TAIL['toe1-1.R'])
info['crotch'] = wpt('root', HEAD['root'])
print('INFO', json.dumps(info))

# ----------------------------------------------------------------------------- work props (metres, statue frame)
def box(name, c, s, rz=0, ry=0, bev=0.02):
    o = add_prim('cube', size=1, location=c); o.scale = s; o.rotation_euler = (0, math.radians(ry), math.radians(rz)); o.name = name
    if bev: m = o.modifiers.new('bev', 'BEVEL'); m.width = bev; m.segments = 2
    return o
A = P.get('anvil', {})
s_anv = A.get('scale', 1.0)
hL = info['handL']                                        # the left hand rests on the plate on the anvil face
ax_, az_ = hL[0] + A.get('dx', -0.45), hL[2] + A.get('dz', -0.1)
bh = hL[1] - A.get('below', 0.14) - 0.64 * s_anv           # block height (anvil face just under the hand)
ayaw = A.get('yaw', 10)
blk = box('block', (ax_, bh / 2, az_), (A.get('bw', 0.85), bh, A.get('bd', 0.75)), ry=ayaw, bev=0.03)
tp = blk.modifiers.new('taper', 'SIMPLE_DEFORM'); tp.deform_method = 'TAPER'; tp.factor = -0.12; tp.deform_axis = 'Y'
# anvil (London pattern) from a side profile extruded across, horn as a cone; long axis across his front (x)
prof = [(-0.75, 0.0), (0.45, 0.0), (0.42, 0.12), (0.30, 0.2), (0.32, 0.36), (0.55, 0.42), (0.55, 0.62), (-0.45, 0.62), (-0.58, 0.58), (-0.62, 0.48), (-0.45, 0.42),
        (-0.3, 0.36), (-0.32, 0.2), (-0.45, 0.12), (-0.48, 0.0)]
prof = [(-0.48, 0.0), (0.45, 0.0), (0.42, 0.12), (0.28, 0.22), (0.26, 0.38), (0.55, 0.46), (0.58, 0.64), (-0.52, 0.64), (-0.56, 0.48), (-0.28, 0.38), (-0.3, 0.22), (-0.44, 0.12)]
bm = bmesh.new()
vs = [bm.verts.new((x, y, -0.2)) for x, y in prof]; f = bm.faces.new(vs)
r = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, 0, 0.4), verts=[e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)])
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
me = bpy.data.meshes.new('anvil'); bm.to_mesh(me); bm.free()
anv = bpy.data.objects.new('anvil', me); bpy.context.scene.collection.objects.link(anv)
m = anv.modifiers.new('bev', 'BEVEL'); m.width = 0.025; m.segments = 2
horn = add_prim('cone', vertices=20, radius1=0.17, radius2=0.01, depth=0.75, location=(0.88, 0.5, 0)); horn.rotation_euler = (0, math.radians(90), 0)
horn.scale = (1.0, 1.2, 1)
upd()
for o in (anv, horn):
    o.matrix_world = Matrix.Translation((ax_, bh, az_)) @ Matrix.Rotation(math.radians(ayaw + A.get('hornYaw', 0)), 4, 'Y') @ Matrix.Diagonal((s_anv, s_anv, s_anv, 1)) @ o.matrix_world
# curved plate held by the left hand on the anvil face
pl_ = add_prim('grid', x_subdivisions=8, y_subdivisions=2, size=1)
pl_.scale = (A.get('plw', 1.2), A.get('pld', 0.55), 1)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
for v in pl_.data.vertices: v.co.z = 0.18 * (v.co.x / 0.6) ** 2
sol = pl_.modifiers.new('sol', 'SOLIDIFY'); sol.thickness = 0.04
pl_.matrix_world = Matrix.Translation((ax_ + A.get('plx', 0.35), bh + 0.66 * s_anv, az_ + A.get('plz', 0.0))) @ Matrix.Rotation(math.radians(ayaw), 4, 'Y') @ Matrix.Rotation(math.radians(-90), 4, 'X') @ Matrix.Rotation(math.radians(A.get('plroll', 8)), 4, 'Y')
pl_.name = 'plate'
# pry bar leaning against the block (right side, toward the trailing leg)
bar = add_prim('cylinder', vertices=8, radius=0.045, depth=1.6, location=(0, 0, 0))
bar.matrix_world = Matrix.Translation((ax_ - 0.62, 0.72, az_ + 0.1)) @ Matrix.Rotation(math.radians(-24), 4, 'Z') @ Matrix.Rotation(math.radians(8), 4, 'X')
bar.name = 'prybar'

# bronze material (placeholder colour; the module overrides it)
mat = bpy.data.materials.new('bronze'); mat.use_nodes = True
bsdf = mat.node_tree.nodes['Principled BSDF']; bsdf.inputs['Base Color'].default_value = (0.09, 0.055, 0.035, 1); bsdf.inputs['Metallic'].default_value = 0.8; bsdf.inputs['Roughness'].default_value = 0.45
for o in bpy.data.objects:
    if o.type == 'MESH':
        o.data.materials.clear(); o.data.materials.append(mat)

# ----------------------------------------------------------------------------- previews
def render(name, cam_loc, tgt, lens=35, res=700):
    sc = bpy.context.scene
    cd = bpy.data.cameras.new('c'); cd.lens = lens; co = bpy.data.objects.new('c', cd); sc.collection.objects.link(co)
    co.location = cam_loc; d = Vector(tgt) - Vector(cam_loc); co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); sc.camera = co
    sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'SINGLE'
    sc.display.shading.single_color = (0.45, 0.33, 0.25); sc.display.shading.show_cavity = True
    sc.render.resolution_x = sc.render.resolution_y = res; sc.render.filepath = f'{OUT}/{name}.png'
    bpy.ops.render.render(write_still=True); bpy.data.objects.remove(co)
if '--render' in ARGS:
    # glTF/three: x right, y up, z toward the viewer; Blender: z up. Blender objects are in y-up numbers -> rotate for Blender views.
    for o in bpy.data.objects: o.matrix_world = Matrix.Rotation(math.radians(90), 4, 'X') @ o.matrix_world
    B = lambda x, y, z: (x, -z, y)   # three (x,y,z) -> blender
    KC = FIG_H / 5.45; cy = 2.8 * KC; cd_ = 9 * KC
    render('front', B(0, cy, cd_), B(0, cy, 0), 40); render('side', B(-cd_, cy, 0), B(0, cy, 0), 40); render('left', B(cd_, cy, 0), B(0, cy, 0), 40)
    render('back', B(0, cy, -cd_), B(0, cy, 0), 40)
    import math as _m
    # the tour-Greek-1 viewpoint, in the figure frame: he faces ~ESE (bearing 115); the photographer stood ~S of the pedestal looking N
    a = math.radians(P.get('refAz', 65)); render('ref', B(math.sin(a) * cd_, -0.2, math.cos(a) * cd_), B(0, 3.0 * KC, 0), lens=24)
    for o in bpy.data.objects: o.matrix_world = Matrix.Rotation(math.radians(-90), 4, 'X') @ o.matrix_world

# ----------------------------------------------------------------------------- export
if '--export' in ARGS:
    def export(path, objs):
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs: o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=False,
                                  export_texcoords=False, export_normals=True, export_materials='EXPORT', export_animations=False, export_skins=False)
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    # objects hold y-up numbers already -> export_yup=False keeps them as is
    export(f'{OUT}/statue-near.glb', meshes)
    # far LOD: join a copy, decimate to < 3k tris
    bpy.ops.object.select_all(action='DESELECT')
    cp = []
    for o in meshes:
        c = o.copy(); c.data = o.data.copy(); bpy.context.scene.collection.objects.link(c); cp.append(c)
    for c in cp:
        bpy.context.view_layer.objects.active = c
        for m in list(c.modifiers):
            if m.type == 'SUBSURF': c.modifiers.remove(m)
        for m in list(c.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.select_all(action='DESELECT')
    for c in cp: c.select_set(True)
    bpy.context.view_layer.objects.active = cp[0]; bpy.ops.object.join()
    far = bpy.context.active_object; far.name = 'statue-far'
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=0.004); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.object.mode_set(mode='OBJECT')
    n0 = len(far.data.polygons); dm = far.modifiers.new('dec', 'DECIMATE'); dm.ratio = min(1, P.get('farTris', 2600) / n0)
    bpy.ops.object.modifier_apply(modifier='dec')
    print('FAR tris', len(far.data.polygons), 'from', n0)
    export(f'{OUT}/statue-far.glb', [far])
