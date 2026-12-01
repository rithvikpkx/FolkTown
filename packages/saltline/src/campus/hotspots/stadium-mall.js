// Stadium Mall (OSM park way/301604963): the long diagonal mall from Northwestern Ave (SE) to the "Gateway to the Future" arch at its NW roundel.
// build(G, zone) -> { id, group, solids, update, stats }. World metres (x east, z south), y = 0 ground.
// Real data (hotspots/data/stadium-mall.json via scratch extract of data/campus.json): the paved park strip, lawns and planted beds inside it
// (OSM gardens: the 4 curved beds of the roundel and the L-shaped corner beds), footways, and OSM tree nodes along the corridor.
// The arch is not in OSM: placed at the crossing of the roundel's cross arm (Esri ortho shadow: piers about 12.6 m apart across the main walk).
// Arch from the Commons photos (Gateway_to_the_Future_Arch 2016_01..04, Julian Herzog) and the campus-tour photo: two stepped limestone piers with
// black lanterns, a black steel segmental arch with cut-out letters PURDUE UNIVERSITY, a band of red-brick pavers along the cross arm, CLASS OF 1959 cut into both piers.
// Guessed: lamp and bench spacing, shrub density, the exact pier profile.
import { CanvasTexture, Color, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, SphereGeometry, SRGBColorSpace, Vector3 } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import { Buf, distPath, fillPoly, inPoly, ribbon, rng, std, tex } from './lib/common.js';
import { beam, box8, cnv, ct, cylY, drawCount, lodSwitch, obox, prism } from './lib/g6-north-kit.js';
import data from './data/stadium-mall.json';

const A0 = [-199.6, -424.8]; // arch centre (crossing of the roundel's cross arm and the main walk)
const U = [0.631, 0.775], V = [0.775, -0.631]; // U along the mall (towards SE), V across (towards NE)
const L = (s, t) => [A0[0] + U[0] * s + V[0] * t, A0[1] + U[1] * s + V[1] * t]; // arch-local (s along the mall, t across) -> world
const LC = [-125, -334]; // park centroid: LOD centre
const park = data.park;
const edgeDist = (x, z) => distPath(x, z, [...park, park[0]]);
const inCorr = (x, z, pad) => inPoly(x, z, park) || edgeDist(x, z) < pad;
const cen = (r) => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];

function lettersTex() { // PURDUE UNIVERSITY cut from the steel band: black letters on transparent, one row
  const [c, g] = cnv(2048, 128); g.clearRect(0, 0, 2048, 128);
  g.fillStyle = '#111'; g.font = 'bold 104px Georgia, "Times New Roman", serif'; g.textBaseline = 'middle';
  const txt = 'PURDUE UNIVERSITY'.split(''), step = 2048 / (txt.length + 0.4);
  txt.forEach((ch, i) => { const w = g.measureText(ch).width; g.fillText(ch, step * (i + 0.7) - w / 2, 68); });
  return ct(c);
}
function plaqueTex(lines, bg = '#2a2622', fg = '#c9b98a') {
  const [c, g] = cnv(128, 160); g.fillStyle = bg; g.fillRect(0, 0, 128, 160); g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(6, 6, 116, 148);
  g.fillStyle = fg; g.font = 'bold 26px Georgia, serif'; g.textAlign = 'center'; lines.forEach((l, i) => g.fillText(l, 64, 50 + i * 34));
  return ct(c);
}

export async function build(G = {}, zone = {}) {
  void G; void zone;
  const PO = (f) => ({ polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f });
  const stoneMap = tex('hifi/cary-quad/stone.jpg');
  const M = {
    conc: std({ map: tex('walk/concrete-albedo.jpg'), color: 0xe2ded6, roughness: 0.95, ...PO(-1) }),
    walk: std({ map: tex('walk/concrete-albedo.jpg'), color: 0xeeebe4, roughness: 0.95, ...PO(-2) }),
    grass: std({ map: tex('walk/grass-albedo.jpg'), color: 0xe4f0b0, roughness: 1, ...PO(-3) }),
    mulch: std({ color: 0x4a3626, roughness: 1, ...PO(-4) }),
    pavers: std({ map: tex('hifi/stadium-mall/pavers.jpg'), normalMap: tex('hifi/stadium-mall/pavers_n.jpg', { srgb: false }), color: 0xffc4ac, roughness: 0.9, ...PO(-5) }),
    joint: std({ color: 0x8f8b80, roughness: 1, ...PO(-6) }),
    stone: std({ map: stoneMap, color: 0xfff3dc, emissive: 0x5c564a, roughness: 0.85 }), // light grey-buff Indiana limestone: lifted so it reads pale even on its shaded face
    groove: std({ map: stoneMap, color: 0x9c9384, emissive: 0x1c1a16, roughness: 0.9 }),
    niche: std({ color: 0x5a554e, roughness: 0.9 }),
    iron: std({ color: 0x141517, roughness: 0.45, metalness: 0.6 }),
    glass: std({ color: 0xfff2d0, emissive: 0xffe6b0, emissiveIntensity: 0.55, roughness: 0.3 }),
    letters: std({ map: lettersTex(), color: 0x1a1a1c, transparent: false, alphaTest: 0.5, roughness: 0.5, metalness: 0.5 }),
    plaqueA: std({ map: plaqueTex(['CLASS', 'OF', '1959'], '#d9d0bf', '#77705f'), roughness: 0.85 }),
    plaqueB: std({ map: plaqueTex(['~~~~', '~~~~', '~~~~'], '#1c1c1c', '#6a6455'), roughness: 0.5, metalness: 0.4 }),
    wood: std({ color: 0x6e5236, roughness: 0.8 }),
  };
  const B = Object.fromEntries(Object.entries(M).map(([k, m]) => [k, new Buf(m)]));
  const base = new Group(), near = new Group(), far = new Group(); base.name = 'stadium-mall-ground'; near.name = 'stadium-mall-near'; far.name = 'stadium-mall-far';
  const BG = { conc: new Buf(M.conc), walk: new Buf(M.walk), grass: new Buf(M.grass), mulch: new Buf(M.mulch), pavers: new Buf(M.pavers) }; // ground: always on

  // ---------- ground: paved strip, lawns, beds, side walks ----------
  fillPoly(BG.conc, park, 0.05, 0.25);
  const grass = data.grass.filter((g) => { const c = cen(g.outer); return inCorr(c[0], c[1], 14); });
  for (const g of grass) {
    if (g.tags.leisure === 'garden') fillPoly(BG.mulch, g.outer, 0.062, 0.3);
    else fillPoly(BG.grass, g.outer, inPoly(...cen(g.outer), park) ? 0.058 : 0.04, 0.22);
  }
  const walks = data.paths.filter((p) => p.kind !== 'road' && p.hw !== 'service' && p.points.some(([x, z]) => inCorr(x, z, 9)));
  for (const p of walks) ribbon(BG.conc, p.points.filter(([x, z]) => inCorr(x, z, 30)), p.hw === 'steps' ? 2.4 : p.name === 'Stadium Mall' ? 4.8 : 2.6, 0.05, 0.25);
  const main = data.paths.find((p) => p.name === 'Stadium Mall' && p.hw === 'cycleway');
  // the main walk continues SE along the strip centre to Northwestern Ave: OSM splits it; use the park's long axis from the arch
  const spine = [L(-14, 0), L(205, 0)];
  ribbon(BG.walk, spine, 4.8, 0.056, 0.25);
  // red-brick paver band along the roundel's cross arm, under the arch (photos 2016_03, tour)
  { const q = [L(-2.3, -14.5), L(2.3, -14.5), L(2.3, 14.5), L(-2.3, 14.5)]; fillPoly(BG.pavers, q, 0.064, 0.5); }
  // saw-cut joints across the main walk every 3 m (photos: square slabs) and down its centre
  for (let s = -12; s < 205; s += 3) { const a = L(s, -2.4), b = L(s, 2.4), c = L(s + 0.03, 2.4), d = L(s + 0.03, -2.4); if (Math.abs(s) < 2.5) continue; B.joint.q([a[0], 0.066, a[1]], [b[0], 0.066, b[1]], [c[0], 0.066, c[1]], [d[0], 0.066, d[1]], 1, 1); }
  ribbon(B.joint, [L(-12, 0), L(-2.5, 0)], 0.03, 0.066, 1); ribbon(B.joint, [L(2.5, 0), L(205, 0)], 0.03, 0.066, 1);

  // ---------- the arch ----------
  const solids = [];
  const PT = 6.3, PH = 5.0; // pier centre offset across the walk, shaft top
  for (const sd of [-1, 1]) {
    const pc = L(0, PT * sd), q = (h) => [[-h, -h], [h, -h], [h, h], [-h, h]].map(([s, t]) => L(s, PT * sd + t)), oct = (h, c) => [[-h + c, -h], [h - c, -h], [h, -h + c], [h, h - c], [h - c, h], [-h + c, h], [-h, h - c], [-h, -h + c]].map(([s, t]) => L(s, PT * sd + t));
    prism(B.stone, q(1.0), 0, 0.42, 0.6); // plinth
    box8(B.stone, q(1.0).map(([x, z]) => [x, 0.42, z]), q(0.86).map(([x, z]) => [x, 0.62, z]), 0.6); // chamfered top of the plinth
    prism(B.stone, oct(0.86, 0.14), 0.62, 1.35, 0.6); // base block
    box8(B.stone, q(0.86).map(([x, z]) => [x, 1.35, z]), q(0.74).map(([x, z]) => [x, 1.5, z]), 0.6); // setback
    // tapered fluted shaft: an octagon 1.28 -> 1.04 wide with deep chamfers (photos: stepped Art Deco corners)
    const s0 = oct(0.74, 0.22), s1 = oct(0.62, 0.18);
    for (let i = 0; i < 8; i++) { const a = s0[i], b = s0[(i + 1) % 8], c = s1[(i + 1) % 8], d = s1[i]; B.stone.q([a[0], 1.5, a[1]], [b[0], 1.5, b[1]], [c[0], PH, c[1]], [d[0], PH, d[1]], 0.6, 0.6); }
    // recessed vertical panel on the two faces along the mall (front/back) and a band near the top
    // carved panels on all four shaft faces: a sunk border (dark groove), an inner frame and three carved fillets under the niche (photos: framed panels)
    for (const [fs, ax] of [[1, 0], [-1, 0], [1, 1], [-1, 1]]) {
      const f = (u, y) => { const o = fs * (0.74 - (y - 1.5) / (PH - 1.5) * 0.12 + 0.016); const w = ax ? L(u, PT * sd + o) : L(o, PT * sd + u); return [w[0], y, w[1]]; };
      const flip = (fs > 0) !== !!ax, g = (u) => (flip ? -u : u), rq = (u0, u1, y0, y1) => B.groove.q(f(g(u0), y0), f(g(u1), y0), f(g(u1), y1), f(g(u0), y1), 0.6, 0.6);
      const frame = (u0, u1, y0, y1, w) => { rq(u0, u1, y0, y0 + w); rq(u0, u1, y1 - w, y1); rq(u0, u0 + w, y0, y1); rq(u1 - w, u1, y0, y1); };
      frame(-0.42, 0.42, 1.72, 3.9, 0.055); frame(-0.33, 0.33, 1.82, 3.8, 0.025);
      for (const y of [3.42, 3.54, 3.66]) rq(-0.22, 0.22, y, y + 0.03);
    }
    for (const [fs, ax] of [[1, 0], [-1, 0], [1, 1], [-1, 1]]) { // pointed (gothic) niche high on each shaft face (photos: dark lancet recess)
      const f = (u, y) => { const o = fs * (0.74 - (y - 1.5) / (PH - 1.5) * 0.12 + 0.015); const w = ax ? L(u, PT * sd + o) : L(o, PT * sd + u); return [w[0], y, w[1]]; };
      const y0 = PH - 1.0, y1 = PH - 0.45, y2 = PH - 0.2, hw = 0.16, flip = (fs > 0) !== !!ax;
      const a = f(flip ? hw : -hw, y0), b = f(flip ? -hw : hw, y0), c = f(flip ? -hw : hw, y1), d = f(flip ? hw : -hw, y1); B.niche.q(a, b, c, d, 1, 1); B.niche.tri(d, c, f(0, y2), [0, 0], [1, 0], [0.5, 1]);
    }
    prism(B.stone, q(0.7), PH, PH + 0.28, 0.6); prism(B.stone, q(0.58), PH + 0.28, PH + 0.62, 0.6); // capital steps
    // lantern: black frame, glowing glass, pyramid cap
    prism(B.iron, q(0.34), PH + 0.62, PH + 0.75, 1);
    prism(B.glass, q(0.28), PH + 0.75, PH + 1.5, 1);
    for (const [s, t] of [[-0.29, -0.29], [0.29, -0.29], [0.29, 0.29], [-0.29, 0.29]]) { const w = L(s, PT * sd + t); beam(B.iron, [w[0], PH + 0.75, w[1]], [w[0], PH + 1.5, w[1]], 0.05); }
    box8(B.iron, q(0.38).map(([x, z]) => [x, PH + 1.5, z]), q(0.08).map(([x, z]) => [x, PH + 1.82, z]), 1); cylY(B.iron, pc[0], pc[1], 0.03, PH + 1.82, PH + 2.02, 6);
    // plaques on the NW faces (towards the street): CLASS OF 1959 cut into both piers, plus a dark bronze tablet beside it on the NE pier (photos 2016_01, 2016_03, Armstrong)
    const ps = (t, y) => { const w = L(-(0.74 - (y - 1.5) / (PH - 1.5) * 0.12 + 0.022), PT * sd + t); return [w[0], y, w[1]]; };
    const pl = (m, t0, t1, y0, y1) => m.q(ps(t1, y0), ps(t0, y0), ps(t0, y1), ps(t1, y1), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    if (sd > 0) { pl(B.plaqueA, -0.42, -0.06, 2.2, 2.75); pl(B.plaqueB, 0.04, 0.4, 2.15, 2.65); } else pl(B.plaqueA, -0.18, 0.18, 2.2, 2.75);
    solids.push(q(1.02));
  }
  // steel arch: two flat bars on a segmental arc (springing 4.0 m at the pier faces, crown 5.05 m), letters between them, end brackets
  const T0 = PT - 0.62, CR = 6.0, SPR = 4.55, RAD = (T0 * T0 + (CR - SPR) ** 2) / (2 * (CR - SPR)), CY = CR - RAD;
  const arcP = (t, dr) => { const ang = Math.asin(Math.max(-1, Math.min(1, t / RAD))); return [Math.sin(ang) * (RAD + dr), CY + Math.cos(ang) * (RAD + dr)]; };
  const NS = 28;
  for (const [dr, hh] of [[0.06, 0.12], [-0.74, 0.12]]) for (let i = 0; i < NS; i++) {
    const a = arcP(-T0 + (2 * T0 * i) / NS, dr), b = arcP(-T0 + (2 * T0 * (i + 1)) / NS, dr), wa = L(0, a[0]), wb = L(0, b[0]);
    beam(B.iron, [wa[0], a[1], wa[1]], [wb[0], b[1], wb[1]], 0.07, hh);
  }
  for (let i = 0; i < NS; i++) { // letter strip: one quad per segment between the bars, uv u along the arc
    const t0 = -T0 + (2 * T0 * i) / NS, t1 = -T0 + (2 * T0 * (i + 1)) / NS, o0 = arcP(t0, 0), o1 = arcP(t1, 0), i0 = arcP(t0, -0.68), i1 = arcP(t1, -0.68);
    const P3 = (p) => { const w = L(0, p[0]); return [w[0], p[1], w[1]]; };
    B.letters.q(P3(i0), P3(i1), P3(o1), P3(o0), 1, 1, [[1 - i / NS, 0], [1 - (i + 1) / NS, 0], [1 - (i + 1) / NS, 1], [1 - i / NS, 1]]);
  }
  for (const sd of [-1, 1]) { const w0 = L(0, sd * (T0 + 0.02)), a = arcP(sd * T0, -0.8), b = arcP(sd * T0, 0.2); obox(B.iron, w0, V, 0.05, 0.16, a[1] - 0.15, b[1] + 0.1, 1, true); }

  // ---------- planting: clipped shrubs in every bed, orange flower borders on the four roundel beds ----------
  const shrubs = [], flowers = [], rr = rng(7);
  for (const g of grass) {
    if (g.tags.leisure !== 'garden') continue;
    const xs = g.outer.map((p) => p[0]), zs = g.outer.map((p) => p[1]), ring = [...g.outer, g.outer[0]];
    const roundel = Math.hypot(cen(g.outer)[0] - A0[0], cen(g.outer)[1] - A0[1]) < 16;
    for (let x = Math.min(...xs) + 0.5; x < Math.max(...xs); x += 1.0) for (let z = Math.min(...zs) + 0.5; z < Math.max(...zs); z += 1.0) {
      const jx = x + (rr() - 0.5) * 0.3, jz = z + (rr() - 0.5) * 0.3;
      if (inPoly(jx, jz, g.outer) && distPath(jx, jz, ring) > (roundel ? 0.9 : 0.45)) shrubs.push([jx, jz, roundel ? 0.85 : 1]);
    }
    if (roundel) for (let i = 0; i + 1 < ring.length; i++) {
      const [x0, z0] = ring[i], [x1, z1] = ring[i + 1], l = Math.hypot(x1 - x0, z1 - z0);
      for (let s = 0.12; s < l; s += 0.2) { const x = x0 + ((x1 - x0) * s) / l, z = z0 + ((z1 - z0) * s) / l, nx = -(z1 - z0) / l, nz = (x1 - x0) / l; for (const o of [0.2, -0.2]) if (inPoly(x + nx * o, z + nz * o, g.outer)) { flowers.push([x + nx * o, z + nz * o], [x + nx * o * 2.6, z + nz * o * 2.6]); break; } }
    }
  }
  const m4 = new Matrix4(), q4 = new Quaternion(), cc = new Color();
  const shG = new IcosahedronGeometry(0.5, 1), shM = new InstancedMesh(shG, new MeshStandardMaterial({ roughness: 0.95, flatShading: false }), Math.max(1, shrubs.length));
  shrubs.forEach(([x, z, k], i) => { const s = k * (0.85 + rr() * 0.3); m4.compose(new Vector3(x, 0.06 + s * 0.38, z), q4, new Vector3(s, s * 0.8, s)); shM.setMatrixAt(i, m4); shM.setColorAt(i, cc.set(rr() < 0.5 ? 0x2c4f27 : 0x395f2c)); });
  shM.castShadow = shM.receiveShadow = true;
  const flG = new IcosahedronGeometry(0.13, 0), flM = new InstancedMesh(flG, new MeshStandardMaterial({ roughness: 0.9 }), Math.max(1, flowers.length));
  flowers.forEach(([x, z], i) => { const s = 0.8 + rr() * 0.5; m4.compose(new Vector3(x, 0.12, z), q4, new Vector3(s, s * 0.7, s)); flM.setMatrixAt(i, m4); flM.setColorAt(i, cc.set(rr() < 0.8 ? 0xe2701c : 0x9c2a3c)); });
  near.add(shM, flM);

  // ---------- lamps along the main walk, benches ----------
  const lampAt = [], benchAt = [];
  for (let s = 16, k = 0; s < 200; s += 22, k++) { const sd = k % 2 ? 1 : -1, w = L(s, sd * 3.3); if (inPoly(w[0], w[1], park)) lampAt.push(w); }
  for (let s = 30; s < 200; s += 44) for (const sd of [-1, 1]) { const w = L(s + 6, sd * 3.6); if (inPoly(w[0], w[1], park)) benchAt.push([w, sd]); }
  for (const [x, z] of lampAt) { // black post lamp with a lantern head (photo 2016_01: background lamps)
    cylY(B.iron, x, z, 0.16, 0.05, 0.6, 8, 0.1); cylY(B.iron, x, z, 0.06, 0.6, 3.6, 6, 0.05);
    obox(B.iron, [x, z], U, 0.24, 0.24, 3.6, 3.7, 1, true); prism(B.glass, [[x - 0.18, z - 0.18], [x + 0.18, z - 0.18], [x + 0.18, z + 0.18], [x - 0.18, z + 0.18]], 3.7, 4.2, 1);
    box8(B.iron, [[x - 0.27, 4.2, z - 0.27], [x + 0.27, 4.2, z - 0.27], [x + 0.27, 4.2, z + 0.27], [x - 0.27, 4.2, z + 0.27]], [[x - 0.03, 4.45, z - 0.03], [x + 0.03, 4.45, z - 0.03], [x + 0.03, 4.45, z + 0.03], [x - 0.03, 4.45, z + 0.03]]);
    solids.push([[x - 0.2, z - 0.2], [x + 0.2, z - 0.2], [x + 0.2, z + 0.2], [x - 0.2, z + 0.2]]);
  }
  for (const [[x, z], sd] of benchAt) { // slatted bench facing the walk
    const P = (s, t) => [x + U[0] * s + V[0] * t * sd, z + U[1] * s + V[1] * t * sd];
    obox(B.wood, P(0, 0), U, 0.9, 0.24, 0.42, 0.47, 1, true); obox(B.wood, P(0, 0.27), U, 0.9, 0.03, 0.5, 0.85);
    for (const s of [-0.8, 0.8]) obox(B.iron, P(s, 0.02), U, 0.03, 0.27, 0.05, 0.42);
    solids.push([P(-0.9, -0.3), P(0.9, -0.3), P(0.9, 0.32), P(-0.9, 0.32)]);
  }

  // ---------- trees: OSM nodes in the corridor (env/trees.js species mix) ----------
  const treePts = data.trees.filter(([x, z]) => inCorr(x, z, 10) && Math.hypot(x - A0[0], z - A0[1]) > 7 && distPath(x, z, spine) > 3);
  const trees = buildWalkTrees({ trees: treePts.map(([x, z]) => ({ x, z })) });
  const pump = new Mesh(new SphereGeometry(0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); pump.frustumCulled = false; pump.onBeforeRender = (r, s, camera) => trees.update(camera);
  for (const [x, z] of treePts) { const r = 0.45; solids.push([[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]]); }

  let tris = 0; for (const b of Object.values(B)) if (b.tris) { near.add(b.mesh()); tris += b.tris; }
  let gtris = 0; for (const b of Object.values(BG)) if (b.tris) { const m = b.mesh(); m.castShadow = false; base.add(m); gtris += b.tris; }
  tris += shrubs.length * (shG.attributes.position.count / 3) + flowers.length * (flG.attributes.position.count / 3);

  // ---------- far LOD: piers as boxes, the arch as a flat band ----------
  const FS = new Buf(std({ color: 0xe8e0d0, roughness: 0.9 })), FI = new Buf(std({ color: 0x141517, roughness: 0.6 }));
  for (const sd of [-1, 1]) prism(FS, [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]].map(([s, t]) => L(s, PT * sd + t)), 0, PH + 1.8, 1);
  for (let i = 0; i < 8; i++) { const a = arcP(-T0 + (2 * T0 * i) / 8, 0.1), b = arcP(-T0 + (2 * T0 * (i + 1)) / 8, 0.1), c = arcP(-T0 + (2 * T0 * (i + 1)) / 8, -0.8), d = arcP(-T0 + (2 * T0 * i) / 8, -0.8), P3 = (p) => { const w = L(0, p[0]); return [w[0], p[1], w[1]]; }; FI.q(P3(d), P3(c), P3(b), P3(a), 1, 1); }
  far.add(FS.mesh(), FI.mesh()); const farTris = FS.tris + FI.tris + gtris; far.visible = false;

  const group = new Group(); group.name = 'stadium-mall'; group.add(base, near, far, trees, pump);
  lodSwitch(group, near, far, LC, 280);
  void main; void CanvasTexture; void SRGBColorSpace;
  return { id: 'stadium-mall', group, solids, update() {}, stats: { tris: tris + gtris, groundTris: gtris, farTris, drawsNear: drawCount(near) + drawCount(base), drawsFar: drawCount(far) + drawCount(base), trees: treePts.length, shrubs: shrubs.length, flowers: flowers.length, lamps: lampAt.length, benches: benchAt.length, arch: A0 } };
}
