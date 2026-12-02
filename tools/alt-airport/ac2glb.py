#!/usr/bin/env python3
"""Minimal AC3D (.ac) -> glTF binary (.glb) converter, pure python (no deps).

Usage: ac2glb.py in.ac out.glb [--tex-dir DIR] [--tex NAME=PATH ...] [--skip SUBSTR ...]

- AC3D is Y-up, metres (FlightGear convention); written as-is (glTF is Y-up too).
  FlightGear aircraft face -X (nose toward -X), +Y up.
- Polygons are fan-triangulated; line surfaces are dropped.
- Smooth normals honour each object's `crease` angle (default 61 deg).
- Textures referenced by objects are looked up in --tex-dir (or remapped with
  --tex) and embedded. V is flipped (AC3D origin is bottom-left).
- Objects whose name contains any --skip substring (case-insensitive) are dropped.
"""
import json, math, os, re, struct, sys, shlex


def parse_ac(path):
    lines = open(path, encoding="latin-1").read().splitlines()
    i = 0
    mats = []

    def nxt():
        nonlocal i
        while i < len(lines) and not lines[i].strip():
            i += 1
        l = lines[i]
        i += 1
        return l

    assert nxt().startswith("AC3D")
    objs = []

    def read_obj(parent_xf, parent_name):
        nonlocal i
        l = nxt()
        assert l.startswith("OBJECT"), l
        o = dict(type=l.split()[1], name="", tex=None, texrep=(1, 1), texoff=(0, 0),
                 loc=(0, 0, 0), rot=None, verts=[], surfs=[], crease=61.0)
        nkids = 0
        while True:
            l = nxt()
            t = shlex.split(l) if '"' in l else l.split()
            k = t[0]
            if k == "name":
                o["name"] = t[1]
            elif k == "texture":
                o["tex"] = t[1]
            elif k == "texrep":
                o["texrep"] = (float(t[1]), float(t[2]))
            elif k == "texoff":
                o["texoff"] = (float(t[1]), float(t[2]))
            elif k == "loc":
                o["loc"] = tuple(map(float, t[1:4]))
            elif k == "rot":
                o["rot"] = list(map(float, t[1:10]))
            elif k == "crease":
                o["crease"] = float(t[1])
            elif k == "data":
                n = int(t[1])
                # data may span lines; skip n chars
                got = 0
                while got < n and i < len(lines):
                    got += len(lines[i]) + 1
                    i += 1
            elif k == "url":
                pass
            elif k == "numvert":
                for _ in range(int(t[1])):
                    o["verts"].append(tuple(map(float, nxt().split()[:3])))
            elif k == "numsurf":
                for _ in range(int(t[1])):
                    flags = int(nxt().split()[1], 0)
                    mat = 0
                    l2 = nxt().split()
                    if l2[0] == "mat":
                        mat = int(l2[1])
                        l2 = nxt().split()
                    assert l2[0] == "refs"
                    refs = []
                    for _ in range(int(l2[1])):
                        a = nxt().split()
                        refs.append((int(a[0]), float(a[1]) if len(a) > 1 else 0.0,
                                     float(a[2]) if len(a) > 2 else 0.0))
                    o["surfs"].append((flags, mat, refs))
            elif k == "kids":
                nkids = int(t[1])
                break
            elif k in ("subdiv", "hidden", "locked", "folded"):
                pass
        # world transform: parent * T(loc) * R(rot)
        R = o["rot"] or [1, 0, 0, 0, 1, 0, 0, 0, 1]
        lx, ly, lz = o["loc"]
        local = [R[0], R[1], R[2], lx, R[3], R[4], R[5], ly, R[6], R[7], R[8], lz]
        xf = compose(parent_xf, local)
        o["xf"] = xf
        o["path"] = (parent_name + "/" + o["name"]).strip("/")
        objs.append(o)
        for _ in range(nkids):
            while i < len(lines) and not lines[i].strip():
                i += 1
            if i >= len(lines):  # some files declare more kids than they contain
                break
            read_obj(xf, o["path"])

    while i < len(lines):
        l = lines[i].strip()
        if l.startswith("MATERIAL"):
            t = shlex.split(l)
            d = {t[j]: t[j + 1:j + 4] for j in range(len(t)) if t[j] in ("rgb", "amb", "emis", "spec")}
            trans = float(t[t.index("trans") + 1]) if "trans" in t else 0.0
            mats.append(dict(name=t[1], rgb=list(map(float, d["rgb"])),
                             emis=list(map(float, d.get("emis", [0, 0, 0]))), trans=trans))
            i += 1
        elif l.startswith("OBJECT"):
            read_obj([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], "")
        else:
            i += 1
    return mats, objs


def compose(a, b):  # 3x4 affine matrices, row-major
    r = []
    for row in range(3):
        for col in range(4):
            v = sum(a[row * 4 + k] * b[k * 4 + col] for k in range(3))
            if col == 3:
                v += a[row * 4 + 3]
            r.append(v)
    return r


def xform(m, v):
    return (m[0] * v[0] + m[1] * v[1] + m[2] * v[2] + m[3],
            m[4] * v[0] + m[5] * v[1] + m[6] * v[2] + m[7],
            m[8] * v[0] + m[9] * v[1] + m[10] * v[2] + m[11])


def sub(a, b): return (a[0] - b[0], a[1] - b[1], a[2] - b[2])
def cross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def norm(a):
    l = math.sqrt(a[0] ** 2 + a[1] ** 2 + a[2] ** 2) or 1.0
    return (a[0] / l, a[1] / l, a[2] / l)


def main():
    args = sys.argv[1:]
    src, dst = args[0], args[1]
    texdir = os.path.dirname(src)
    texmap, skips = {}, []
    j = 2
    while j < len(args):
        if args[j] == "--tex-dir":
            texdir = args[j + 1]; j += 2
        elif args[j] == "--tex":
            k, v = args[j + 1].split("=", 1); texmap[k] = v; j += 2
        elif args[j] == "--skip":
            skips.append(args[j + 1].lower()); j += 2
        else:
            raise SystemExit("bad arg " + args[j])
    mats, objs = parse_ac(src)
    groups = {}  # (mat, tex, twosided) -> dict(pos, nrm, uv)
    tri_total = 0
    skipped = []
    for o in objs:
        if not o["surfs"]:
            continue
        if any(s in o["path"].lower() for s in skips):
            skipped.append(o["path"]); continue
        W = [xform(o["xf"], v) for v in o["verts"]]
        faces = []
        for flags, mat, refs in o["surfs"]:
            if flags & 0x0F != 0 or len(refs) < 3:
                continue
            p = [W[r[0]] for r in refs]
            n = (0.0, 0.0, 0.0)
            for a in range(len(p)):  # Newell normal
                b = p[(a + 1) % len(p)]
                n = (n[0] + (p[a][1] - b[1]) * (p[a][2] + b[2]),
                     n[1] + (p[a][2] - b[2]) * (p[a][0] + b[0]),
                     n[2] + (p[a][0] - b[0]) * (p[a][1] + b[1]))
            faces.append((flags, mat, refs, norm(n)))
        adj = {}
        for fi, f in enumerate(faces):
            for r in f[2]:
                adj.setdefault(r[0], []).append(fi)
        cc = math.cos(math.radians(o["crease"]))
        tex = o["tex"]
        if tex:
            tex = texmap.get(tex, tex)
        sx, sy = o["texrep"]; ox, oy = o["texoff"]
        for flags, mat, refs, fn in faces:
            key = (mat, tex if tex else None, bool(flags & 0x20))
            g = groups.setdefault(key, dict(pos=[], nrm=[], uv=[]))
            corner = []
            for vi, u, v in refs:
                acc = (0.0, 0.0, 0.0)
                for fj in adj[vi]:
                    n2 = faces[fj][3]
                    if n2[0] * fn[0] + n2[1] * fn[1] + n2[2] * fn[2] >= cc:
                        acc = (acc[0] + n2[0], acc[1] + n2[1], acc[2] + n2[2])
                corner.append((W[vi], norm(acc) if acc != (0, 0, 0) else fn,
                               (u * sx + ox, 1.0 - (v * sy + oy))))
            for t in range(1, len(corner) - 1):
                for c in (corner[0], corner[t], corner[t + 1]):
                    g["pos"].append(c[0]); g["nrm"].append(c[1]); g["uv"].append(c[2])
                tri_total += 1
    # build glb
    bin_ = bytearray()
    views, accs, meshes_prims, gl_mats, images, textures = [], [], [], [], [], []
    tex_index = {}

    def add_view(data, target=None):
        while len(bin_) % 4:
            bin_.append(0)
        off = len(bin_)
        bin_.extend(data)
        v = dict(buffer=0, byteOffset=off, byteLength=len(data))
        if target: v["target"] = target
        views.append(v)
        return len(views) - 1

    missing = set()
    lo_all, hi_all = [1e9] * 3, [-1e9] * 3
    for (mat, tex, two), g in groups.items():
        n = len(g["pos"])
        if n == 0:
            continue
        lo = [min(p[k] for p in g["pos"]) for k in range(3)]
        hi = [max(p[k] for p in g["pos"]) for k in range(3)]
        lo_all = [min(a, b) for a, b in zip(lo_all, lo)]; hi_all = [max(a, b) for a, b in zip(hi_all, hi)]
        pv = add_view(struct.pack("<%df" % (3 * n), *[c for p in g["pos"] for c in p]), 34962)
        accs.append(dict(bufferView=pv, componentType=5126, count=n, type="VEC3", min=lo, max=hi)); pa = len(accs) - 1
        nv = add_view(struct.pack("<%df" % (3 * n), *[c for p in g["nrm"] for c in p]), 34962)
        accs.append(dict(bufferView=nv, componentType=5126, count=n, type="VEC3")); na = len(accs) - 1
        attrs = dict(POSITION=pa, NORMAL=na)
        m = mats[mat] if mat < len(mats) else dict(name="default", rgb=[0.8, 0.8, 0.8], emis=[0, 0, 0], trans=0)
        pbr = dict(metallicFactor=0.0, roughnessFactor=0.6)
        tex_ok = False
        if tex:
            tp = tex if os.path.isabs(tex) else os.path.join(texdir, tex)
            if os.path.exists(tp):
                if tp not in tex_index:
                    iv = add_view(open(tp, "rb").read())
                    mime = "image/png" if tp.lower().endswith(".png") else "image/jpeg"
                    images.append(dict(bufferView=iv, mimeType=mime, name=os.path.basename(tp)))
                    textures.append(dict(source=len(images) - 1, sampler=0))
                    tex_index[tp] = len(textures) - 1
                pbr["baseColorTexture"] = dict(index=tex_index[tp])
                tex_ok = True
                uvv = add_view(struct.pack("<%df" % (2 * n), *[c for p in g["uv"] for c in p]), 34962)
                accs.append(dict(bufferView=uvv, componentType=5126, count=n, type="VEC2")); attrs["TEXCOORD_0"] = len(accs) - 1
            else:
                missing.add(tex)
        alpha = 1.0 - m["trans"]
        pbr["baseColorFactor"] = ([1, 1, 1] if tex_ok and min(m["rgb"]) > 0.7 else m["rgb"]) + [alpha]
        gm = dict(name=m["name"] + ("|" + os.path.basename(tex) if tex else ""), pbrMetallicRoughness=pbr,
                  doubleSided=two)
        if alpha < 0.999:
            gm["alphaMode"] = "BLEND"
        if any(e > 0.01 for e in m["emis"]):
            gm["emissiveFactor"] = m["emis"]
        gl_mats.append(gm)
        meshes_prims.append(dict(attributes=attrs, material=len(gl_mats) - 1, mode=4))
    gltf = dict(asset=dict(version="2.0", generator="FolkTown ac2glb.py"), scene=0,
                scenes=[dict(nodes=[0])], nodes=[dict(mesh=0, name=os.path.splitext(os.path.basename(src))[0])],
                meshes=[dict(primitives=meshes_prims)], accessors=accs, bufferViews=views,
                materials=gl_mats, buffers=[dict(byteLength=len(bin_))])
    if images:
        gltf.update(images=images, textures=textures, samplers=[dict(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=10497)])
    js = json.dumps(gltf, separators=(",", ":")).encode()
    while len(js) % 4: js += b" "
    while len(bin_) % 4: bin_.append(0)
    total = 12 + 8 + len(js) + 8 + len(bin_)
    with open(dst, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total))
        f.write(struct.pack("<II", len(js), 0x4E4F534A)); f.write(js)
        f.write(struct.pack("<II", len(bin_), 0x004E4942)); f.write(bin_)
    size = [round(h - l, 2) for l, h in zip(lo_all, hi_all)]
    print(json.dumps(dict(out=dst, tris=tri_total, prims=len(meshes_prims), bbox_min=[round(x, 2) for x in lo_all],
                          bbox_max=[round(x, 2) for x in hi_all], size_xyz=size, missing_textures=sorted(missing),
                          skipped=skipped, bytes=total)))


if __name__ == "__main__":
    main()
