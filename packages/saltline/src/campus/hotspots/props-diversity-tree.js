// The "Diversity Tree": an American sycamore / planetree (Platanus occidentalis) outside the Class of 1950 Lecture Hall (CL50),
// painted with the letters of National Pan-Hellenic Council / Multicultural Greek Council organisations (Purdue Arboretum
// "Diversity Tree" feature; photo tour-diversity-tree.jpg: black band with white letters, a white stripe, red with a vertical
// "Δ Σ Θ" and "1913" for Delta Sigma Theta), ringed by black perforated-steel benches on a mulch plot.
// Location: Purdue Arboretum GIS (CampusLandscapeFeatures_Public, "Diversity Tree", LOCATION CL50) puts it at
// 40.426047 N, -86.914909 E = local (-71.3, 137.1), 1.4 m from OSM tree node (-70.9, 138.4) in the plaza south of CL50, which we use
// (Google top-down: a ~17 m crown there). build(G, zone) -> { id, group, solids, update, stats }. World coords, sits on y = 0.
import { BufferGeometry, CircleGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, RingGeometry, Vector3, BoxGeometry, PlaneGeometry, Color, Vector2 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tex, rng } from './lib/common.js';
import { canvasTex, lodPump } from './lib/g7-extras-kit.js';

const T = [-70.9, 138.4]; // trunk centre
const FAR = 200;
const PAINT_H = 4.0; // trunk-paint.jpg covers 0..4.0 m (red paint to ~3.5 m, sycamore bark above)

// tapered tube along a polyline (parallel-transport frames); uv: u around (x ku), v along length in metres / 1.2
function taper(pts, radii, seg, ku = 1, vScale = 1 / 1.2, v0 = 0) {
  const pos = [], uv = [], idx = [];
  let n = new Vector3(), prevT = null, acc = v0;
  for (let i = 0; i < pts.length; i++) {
    const t = new Vector3().subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]).normalize();
    if (!prevT) { n = Math.abs(t.y) < 0.9 ? new Vector3(0, 1, 0).cross(t).normalize() : new Vector3(1, 0, 0).cross(t).normalize(); }
    else { n.sub(t.clone().multiplyScalar(n.dot(t))).normalize(); }
    prevT = t; const b = new Vector3().crossVectors(t, n);
    if (i > 0) acc += pts[i].distanceTo(pts[i - 1]) * vScale;
    for (let j = 0; j <= seg; j++) {
      const q = (j / seg) * Math.PI * 2, c = Math.cos(q) * radii[i], s = Math.sin(q) * radii[i];
      pos.push(pts[i].x + n.x * c + b.x * s, pts[i].y + n.y * c + b.y * s, pts[i].z + n.z * c + b.z * s); uv.push((j / seg) * ku, acc);
    }
  }
  for (let i = 0; i + 1 < pts.length; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const uvs = (g, w, h) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * w / 0.26, a.getY(i) * h / 0.26); return g; }; // perforation pitch ~3 cm
const ni = (g) => (g.index ? g.toNonIndexed() : g);
const merge = (list) => { const g = mergeGeometries(list.map(ni), false); list.forEach((x) => x.dispose()); return g; };

export async function build(G = {}, zone = {}) {
  const R = rng(1950);
  const barkT = tex('hifi/props-diversity-tree/bark.jpg');
  const paintT = tex('hifi/props-diversity-tree/trunk-paint.jpg'); paintT.wrapT = 1001;
  const leafT = tex('hifi/props-diversity-tree/leaves.png');
  const nrmT = tex('hifi/props-diversity-tree/bark-normal.jpg', { srgb: false }); nrmT.repeat.set(1, PAINT_H / 2.4); // same tiling as the relief baked under the paint
  const nrmB = tex('hifi/props-diversity-tree/bark-normal.jpg', { srgb: false });
  const mulchT = tex('walk/dirt-albedo.jpg'); mulchT.repeat.set(2.5, 2.5);
  const M = {
    paint: new MeshStandardMaterial({ map: paintT, normalMap: nrmT, normalScale: new Vector2(1.4, 1.4), roughness: 0.85 }),
    bark: new MeshStandardMaterial({ map: barkT, normalMap: nrmB, normalScale: new Vector2(1.2, 1.2), color: 0x948e84, roughness: 0.9 }),
    leaf: new MeshStandardMaterial({ map: leafT, alphaTest: 0.45, side: DoubleSide, roughness: 0.75, color: 0xffffff }),
    mulch: new MeshStandardMaterial({ map: mulchT, color: 0x7a5236, roughness: 1 }),
    curb: new MeshStandardMaterial({ color: 0xb9b4aa, roughness: 0.9 }),
    steel: new MeshStandardMaterial({ color: 0x161616, roughness: 0.5, metalness: 0.35 }),
  };
  // perforated steel sheet (Victor Stanley-style bench mesh): black with round holes, alpha-tested
  const meshT = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#1a1a1a'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'destination-out';
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.beginPath(); c.arc((x + 0.5 + (y % 2) * 0.5) * 32, (y + 0.5) * 32, 11, 0, Math.PI * 2); c.fill(); }
  });
  M.mesh = new MeshStandardMaterial({ map: meshT, alphaTest: 0.5, side: DoubleSide, roughness: 0.5, metalness: 0.35, transparent: false });
  const P = { paint: [], bark: [], leaf: [], mulch: [], curb: [], steel: [], mesh: [] };

  // ---- trunk: root flare + painted lower 4.0 m (trunk-paint.jpg: u = 0.5 faces east, toward the walk), plane-tree bark above ----
  const TS = 28, rings = [0, 0.08, 0.2, 0.4, 0.7, 1.0, 1.4, 1.9, 2.4, 2.9, 3.3, 3.7, 4.0];
  const rAt = (h, q) => (0.45 - 0.014 * h + 0.3 * Math.exp(-h / 0.35)) * (1 + 0.2 * Math.max(0, Math.cos(5 * q + 0.7)) * Math.exp(-h / 0.35)) * (1 + 0.025 * Math.sin(3 * q + h * 2));
  {
    const pos = [], uv = [], idx = [];
    for (const h of rings) for (let j = 0; j <= TS; j++) {
      const u = j / TS, q = 2 * Math.PI * u + Math.PI, r = rAt(h, q), lean = h * 0.015; // u=0.5 -> +x (east); z flipped so the letters read left-to-right from the east
      pos.push(T[0] + Math.cos(q) * r + lean, h, T[1] - Math.sin(q) * r); uv.push(u, h / PAINT_H);
    }
    for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < TS; j++) { const a = i * (TS + 1) + j, b = a + TS + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    P.paint.push(g);
  }
  const top = new Vector3(T[0] + 0.06, 4.0, T[1]);
  // upper trunk to the fork at ~4.8 m
  P.bark.push(taper([top, new Vector3(T[0] + 0.07, 4.4, T[1] + 0.02), new Vector3(T[0] + 0.08, 4.9, T[1] + 0.03)], [rAt(4.0, 0), 0.37, 0.34], 20, 2));

  // ---- limbs: 3 big leaders + 2 low spreading limbs (sycamore: massive, wide-spreading, pale upper limbs), secondaries off each ----
  const tips = []; const branchPts = [];
  const limb = (o, az, el, L, r0, r1, seg, bend = 0.15) => {
    const d = new Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)), pts = [], rs = [];
    const side = new Vector3(-Math.sin(az), 0, Math.cos(az)), wig = (R() - 0.5) * 0.6;
    const K = 7;
    for (let i = 0; i <= K; i++) {
      const t = i / K, p = o.clone().addScaledVector(d, L * t);
      p.y += Math.sin(t * Math.PI) * L * bend * (el < 0.5 ? -0.25 : 0.4) + (el < 0.5 ? t * t * L * 0.18 : 0); // low limbs sag then turn up at the tip
      p.addScaledVector(side, Math.sin(t * 3 + wig * 5) * 0.25 * t * L * 0.1);
      pts.push(p); rs.push(r0 + (r1 - r0) * Math.pow(t, 0.8));
    }
    P.bark.push(taper(pts, rs, seg, Math.max(1, Math.round(r0 * 8))));
    return pts;
  };
  const fork = new Vector3(T[0] + 0.08, 4.8, T[1] + 0.03);
  // crown ~17 m across, 4.5..16 m high (Google top-down + photo: leaves hang down to ~3.5 m over the benches)
  const leaders = [
    [0.4, 0.95, 7.5, 0.3], [2.5, 0.9, 7.2, 0.29], [4.3, 1.0, 8, 0.28], [3.4, 1.35, 9, 0.25], // up and out + a central leader
    [1.5, 0.38, 6, 0.21], [5.4, 0.42, 5.6, 0.2], // low spreading limbs
  ];
  const leafPts = []; // [point, weight] foliage anchors: outer half of each limb + twig tips
  for (const [az0, el, L, r0] of leaders) {
    const az = az0 + (R() - 0.5) * 0.3, o = fork.clone().add(new Vector3(Math.cos(az) * 0.15, el < 0.5 ? -0.6 : 0, Math.sin(az) * 0.15));
    const pts = limb(o, az, el, L, r0, 0.05, 12);
    pts.slice(4).forEach((p) => leafPts.push(p)); tips.push(pts[pts.length - 1]);
    for (const t of [0.35, 0.55, 0.72, 0.88]) {
      const i = Math.round(t * (pts.length - 1)), p = pts[i];
      for (const sd of [-1, 1]) {
        if (R() < 0.2) continue;
        const az2 = az + sd * (0.5 + R() * 0.7), el2 = 0.1 + R() * 0.6, L2 = 2 + R() * 1.8;
        const q = limb(p, az2, el2, L2, r0 * 0.36 * (1 - t * 0.5), 0.02, 5, 0.1);
        q.slice(3).forEach((p) => leafPts.push(p)); tips.push(q[q.length - 1]);
      }
    }
  }

  // ---- foliage: crossed leaf-cluster cards clumped on the twigs (gaps between clumps let the sky through), normals bent outward ----
  const CC = new Vector3(T[0], 9.5, T[1]);
  const lp = [], ln = [], luv = [];
  const card = (c, s) => {
    const yaw = R() * Math.PI, tilt = (R() - 0.5) * 0.9;
    for (const k of [0, 1]) {
      const a = yaw + k * Math.PI / 2, ax = new Vector3(Math.cos(a), 0, Math.sin(a)), ay = new Vector3(-Math.sin(a) * Math.sin(tilt), Math.cos(tilt), Math.cos(a) * Math.sin(tilt));
      const nrm = c.clone().sub(CC).multiply(new Vector3(1, 1.4, 1)).normalize().add(new Vector3(0, 0.6, 0)).normalize();
      const v = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => c.clone().addScaledVector(ax, x * s / 2).addScaledVector(ay, y * s / 2));
      for (const [i, uvv] of [[0, [0, 0]], [1, [1, 0]], [2, [1, 1]], [0, [0, 0]], [2, [1, 1]], [3, [0, 1]]]) { lp.push(v[i].x, v[i].y, v[i].z); ln.push(nrm.x, nrm.y, nrm.z); luv.push(...uvv); }
    }
  };
  let clusters = 0;
  for (const p of leafPts) for (let k = 0; k < 3; k++) {
    const c = p.clone().add(new Vector3((R() - 0.5) * 1.8, (R() - 0.45) * 1.3, (R() - 0.5) * 1.8));
    if (c.y < 4.5 || (Math.hypot(c.x - T[0], c.z - T[1]) < 1.5 && c.y < 7)) continue;
    card(c, 1.1 + R() * 0.9); clusters++;
  }
  for (const p of tips) for (let k = 0; k < 5; k++) { card(p.clone().add(new Vector3((R() - 0.5) * 1.6, (R() - 0.55) * 1.4, (R() - 0.5) * 1.6)), 1.2 + R() * 0.9); clusters++; }
  { const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(lp, 3)); g.setAttribute('normal', new Float32BufferAttribute(ln, 3)); g.setAttribute('uv', new Float32BufferAttribute(luv, 2)); P.leaf.push(g); }

  // ---- the plot: mulch disc + low concrete edge, octagon of 8 outward-facing perforated-steel benches ----
  const MR = 3.55;
  P.mulch.push(new CircleGeometry(MR, 48).rotateX(-Math.PI / 2).translate(T[0], 0.035, T[1]));
  P.curb.push(new RingGeometry(MR, MR + 0.15, 48, 1).rotateX(-Math.PI / 2).translate(T[0], 0.08, T[1]));
  P.curb.push(new CylinderGeometry(MR + 0.15, MR + 0.15, 0.08, 48, 1, true).translate(T[0], 0.04, T[1]));
  P.curb.push(new CylinderGeometry(MR, MR, 0.06, 48, 1, true).translate(T[0], 0.05, T[1]));
  const solids = [];
  { const ring = []; for (let i = 0; i < 12; i++) { const q = (i / 12) * Math.PI * 2; ring.push([T[0] + Math.cos(q) * 0.62, T[1] + Math.sin(q) * 0.62]); } solids.push(ring); }
  const BL = 1.75, AP = 3.05; // bench length, apothem (bench centre-line distance from the trunk)
  for (let k = 0; k < 8; k++) {
    const q = (k / 8) * Math.PI * 2 + Math.PI / 8, cx = T[0] + Math.cos(q) * AP, cz = T[1] + Math.sin(q) * AP;
    // local frame: ex along the bench, ez toward the tree (front)
    const ez = [Math.cos(q), Math.sin(q)], ex = [ez[1], -ez[0]]; // ez = bench front = outward (photo: people sit with their backs to the tree)
    const W = (x, y, z) => [cx + ex[0] * x + ez[0] * z, y, cz + ex[1] * x + ez[1] * z];
    const place = (g, x, y, z, rx = 0) => { g.rotateX(rx); g.rotateY(Math.atan2(-ex[1], ex[0])); const p = W(x, y, z); g.translate(p[0], p[1], p[2]); return g; };
    // seat: perforated sheet 0.46 m deep at 0.45 m, front edge rolled
    P.mesh.push(place(uvs(new PlaneGeometry(BL, 0.44), BL, 0.44), 0, 0.45, 0.02, -Math.PI / 2));
    // back: perforated sheet leaning back ~12 deg, 0.42..0.88 m
    P.mesh.push(place(uvs(new PlaneGeometry(BL, 0.42), BL, 0.42), 0, 0.68, -0.25, -0.2));
    for (const x of [-BL / 2, 0, BL / 2]) {
      P.steel.push(place(new BoxGeometry(0.04, 0.45, 0.04), x, 0.225, 0.2)); // front leg
      P.steel.push(place(new BoxGeometry(0.04, 0.9, 0.04), x, 0.45, -0.24, -0.08)); // back leg / back upright
      P.steel.push(place(new BoxGeometry(0.035, 0.035, 0.48), x, 0.43, -0.01)); // seat rail
      if (x !== 0) { P.steel.push(place(new BoxGeometry(0.05, 0.03, 0.5), x, 0.66, -0.02)); P.steel.push(place(new BoxGeometry(0.03, 0.22, 0.03), x, 0.55, 0.2)); } // armrest + post
    }
    for (const [y, z, rx] of [[0.45, 0.24, 0], [0.45, -0.2, 0], [0.89, -0.29, 0], [0.47, -0.21, 0]]) P.steel.push(place(new BoxGeometry(BL, 0.03, 0.03), 0, y, z, rx)); // edge tubes
    const hw = BL / 2 + 0.03, d0 = -0.32, d1 = 0.27;
    solids.push([W(-hw, 0, d0), W(hw, 0, d0), W(hw, 0, d1), W(-hw, 0, d1)].map((p) => [p[0], p[2]]));
  }

  const near = new Group(); near.name = 'tree-near'; let tris = 0;
  for (const [k, list] of Object.entries(P)) {
    if (!list.length) continue;
    const g = merge(list); g.computeBoundingSphere(); tris += g.attributes.position.count / 3;
    const m = new Mesh(g, M[k]); m.castShadow = k !== 'mulch' && k !== 'curb'; m.receiveShadow = true; near.add(m);
  }
  // ---- far LOD: tapered trunk (paint), 3 limb stubs, 9 foliage blobs (flat-shaded leaf green) ----
  const FR = rng(7), fp = [], fn = [], fu = [];
  for (let k = 0; k < 60; k++) {
    const q = FR() * Math.PI * 2, ph = Math.acos(1 - 2 * FR() * 0.9), rr = 0.55 + FR() * 0.45;
    const c = new Vector3(T[0] + Math.sin(ph) * Math.cos(q) * 7 * rr, 10 + Math.cos(ph) * 4.8 * rr, T[1] + Math.sin(ph) * Math.sin(q) * 7 * rr), s2 = 3.2 + FR() * 1.5, a = FR() * Math.PI;
    const nrm = c.clone().sub(CC).normalize().add(new Vector3(0, 0.6, 0)).normalize();
    for (const k2 of [0, 1]) { // crossed pair: no edge-on streaks from any side
      const ax = new Vector3(Math.cos(a + k2 * Math.PI / 2), 0, Math.sin(a + k2 * Math.PI / 2));
      const v = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => c.clone().addScaledVector(ax, x * s2 / 2).add(new Vector3(0, y * s2 / 2, 0)));
      for (const [i, uvv] of [[0, [0, 0]], [1, [1, 0]], [2, [1, 1]], [0, [0, 0]], [2, [1, 1]], [3, [0, 1]]]) { fp.push(v[i].x, v[i].y, v[i].z); fn.push(nrm.x, nrm.y, nrm.z); fu.push(...uvv); }
    }
  }
  const fLeaf = new BufferGeometry(); fLeaf.setAttribute('position', new Float32BufferAttribute(fp, 3)); fLeaf.setAttribute('normal', new Float32BufferAttribute(fn, 3)); fLeaf.setAttribute('uv', new Float32BufferAttribute(fu, 2));
  const fTrunk = new CylinderGeometry(0.38, 0.6, 4.9, 8, 1, true).translate(T[0], 2.45, T[1]);
  const fBark = merge([new CylinderGeometry(0.08, 0.2, 6, 5, 1, true).rotateZ(0.6).translate(T[0] - 1.6, 6.8, T[1]), new CylinderGeometry(0.08, 0.2, 6, 5, 1, true).rotateZ(-0.6).translate(T[0] + 1.6, 6.8, T[1]), new CylinderGeometry(0.08, 0.2, 6, 5, 1, true).rotateX(0.6).translate(T[0], 6.8, T[1] + 1.6)]);
  const far = new Group(); far.name = 'tree-far'; far.visible = false;
  far.add(new Mesh(fTrunk, M.paint), new Mesh(fBark, M.bark), new Mesh(fLeaf, M.leaf));
  far.children.forEach((m) => { m.castShadow = true; });
  const trisFar = fp.length / 9 + fTrunk.index.count / 3 + fBark.attributes.position.count / 3;

  const group = new Group(); group.name = 'props-diversity-tree';
  group.add(near, far, lodPump(near, far, T, FAR));
  return { id: 'props-diversity-tree', group, solids, stats: { tris, trisFar, draws: near.children.length, drawsFar: far.children.length, clusters }, update() {} };
}
