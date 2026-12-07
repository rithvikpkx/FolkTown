// Mathematical Sciences Building (MATH, OSM way/117147177), Purdue, 1967. Centre (-144, 122); the world frame is axis aligned with it
// (long faces east to the plaza and west to University St). Rebuilt by H8 (alt/academic-core) from the 14 photos in reference/alt/math/
// (notes.md, sources.txt) and the Esri z20 ortho (reference/alt/math/aerial-esri.jpg, 0.1135 m/px, north up).
//
// What the photos show, and what this module builds:
//  - Tower 23.4 x 39.1 m (x -155.5..-132.1, z 102.3..141.4), brick, 8 office floors of 3.3 m (5.3..31.7) over a pilotis ground floor.
//    Each long face has five brick V-notches at z 121.85 + 6.1k (2.4 m wide at the face, 0.8 m deep); each angled side of a notch carries a
//    narrow aluminium window strip, so a notch reads as a pair of strips (02, 03, 04, 07). There are NO projecting fins (old header wrong).
//    One punched-window column near each end of each long face (z 106.3 / 137.4) and in each corner bay of the end faces (01, 07, 09).
//  - End faces: a brick core 17.2 m wide projects 1.4-1.5 m (to z 100.8 / 142.8) and carries one notch with a strip pair (01, 07).
//  - Top: light concrete ledge 32.6-32.9, a band of grey metal attic panels with light ribs over the strips (07 from 2009, 09 from 2013;
//    the ~2005 photo 02 still shows the older brick attic with a vent row), corner brick bookends up to the light coping at 35.0, a brick
//    penthouse about 3.5 m high with louvres and a strip of rooftop units, antennas (07, ortho).
//  - Ground floor: light concrete canopy (soffit 3.75, fascia to 4.75, metal flashing, one reveal line) with saw-tooth V steps at the pier
//    centres (04, OSM canopy ring); an open undercroft between stone-clad north and south lobbies, square concrete columns, dark red brick
//    pavers, round downlights in jointed soffit panels (04, 05, 13). Photo 01 is a NE view (old header said SW): the stone NE lobby wall,
//    and the glass entrance under a light canopy, face EAST onto the plaza.
//  - North: one-storey stone connector (entrance), and the curved brick lecture-hall wing with a stone band and a FLAT roof (01, 12; the old
//    header's clay-tile hip is wrong). South: two flat-roofed brick annexes; west: two low brick wings (ortho; their facades are unverified).
//  - Plaza: jointed concrete, at-grade lawn beds with low curbs (OSM beds, 01; 02's raised brick planters are older), lamps, benches.
import { packPlain } from './lib/alt-academic-core-pack.js';
import { Color, Group, ShapeUtils, Vector2 } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import { walkTreeSolids } from './lib/alt-academic-core-conifer.js';
import { liftMaterial } from './lib/alt-academic-core-leaflift.js';
import { fillPoly, rng, std, tex } from './lib/common.js';
import { Kit, T, pbr, flat, glassMat, clearGlass, parallaxGlass, offsetRing, lodRoot, cv, ctex, hasDOM, shrubCluster } from './lib/g3-southwest-kit.js';
import { soffitTexture, louvreTexture, paveTexture, paverTexture } from './lib/alt-academic-core-math-tex.js';
import { MI, MATH_ROOMS, mathPlan, mathInteriorMats, mathSeats, mathWarm } from './lib/alt-academic-core-math-interior.js';
import { createInterior, runPlan } from './lib/interior-kit.js';

const ID = 'math', OSM = 'way/117147177', C = [-144, 122], FAR = 250;
// full OSM outer ring (footprint for the city layer)
const FP = [
  [-152.7, 101.7], [-155.3, 101.7], [-155.3, 102.7], [-160.7, 102.7], [-160.7, 106.0], [-155.5, 106.0],
  [-155.5, 107.5], [-156.7, 108.4], [-156.7, 112.3], [-155.6, 113.1], [-155.6, 113.8], [-156.7, 114.4],
  [-156.7, 118.5], [-155.6, 119.1], [-155.6, 119.9], [-156.7, 120.5], [-156.7, 121.7], [-156.8, 124.6],
  [-155.6, 125.2], [-155.6, 126.0], [-156.8, 126.6], [-156.8, 130.6], [-155.7, 131.2], [-155.7, 132.1],
  [-156.8, 132.8], [-156.8, 136.4], [-167.8, 136.3], [-167.8, 139.6], [-164.9, 139.6], [-165.0, 143.1],
  [-157.2, 143.4], [-157.2, 142.2], [-155.6, 142.2], [-155.6, 143.0], [-152.0, 143.0], [-152.0, 148.9],
  [-136.8, 149.0], [-136.8, 144.5], [-135.3, 144.5], [-135.3, 143.0], [-132.1, 143.1], [-132.1, 137.6],
  [-130.7, 136.8], [-130.7, 132.9], [-132.1, 132.1], [-132.1, 131.4], [-130.7, 130.8], [-130.7, 126.8],
  [-132.0, 126.0], [-132.0, 125.4], [-130.7, 124.5], [-130.6, 122.0], [-130.6, 120.7], [-132.0, 120.0],
  [-132.0, 119.2], [-130.6, 118.3], [-130.6, 114.6], [-131.9, 113.9], [-131.9, 113.2], [-130.6, 112.4],
  [-130.5, 108.4], [-131.9, 107.7], [-131.9, 102.1], [-134.8, 102.1], [-134.7, 98.7], [-134.7, 96.5],
  [-135.8, 96.5], [-135.0, 94.4], [-138.3, 83.2], [-138.7, 82.0], [-139.0, 80.8], [-147.9, 80.8],
  [-151.9, 94.3], [-151.3, 96.5], [-152.6, 96.5], [-152.7, 98.8],
];

// ---- plan and heights (world metres, y = 0 at grade) ----
const XW = -155.5, XE = -132.1, ZN = 102.3, ZS = 141.4, CX0 = -152.4, CX1 = -135.2, ZNC = 100.8, ZSC = 142.8;
const ZM = 121.85, NZ = [-2, -1, 0, 1, 2].map((k) => ZM + 6.1 * k), PIER = [112.7, 118.8, 124.9, 131.0];
const NO = 1.2, NI = 0.33, ND = 0.8; // notch half-width at the face, half-width at the back, depth
const PZ = [106.3, 137.4], EX = [-153.95, -133.65], CXM = -143.8, BOOK = 1.3;
const SOF = 3.75, FAS = 4.75, F0 = 5.3, FH = 3.3, NF = 8, F1 = F0 + NF * FH; // 31.7
const LED0 = 32.6, LED1 = 32.9, ATT = 34.6, COP = 35.0, ROOF = 33.9, PT = 37.1;
const PZ0 = 109.6, PZ1 = 134.1, LX0 = -155.2, LX1 = -132.4; // undercroft z range, lobby x range
const COLX = [-154.9, -148.2, -139.4, -132.7];
const PH = [-152.0, 108.4, -135.6, 138.2]; // penthouse x0,z0,x1,z1
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const R0 = [[XW, ZN], [XW, ZS], [CX0, ZS], [CX0, ZSC], [CX1, ZSC], [CX1, ZS], [XE, ZS], [XE, ZN], [CX1, ZN], [CX1, ZNC], [CX0, ZNC], [CX0, ZN]];
const CONN = rect(-152.4, 96.5, -134.8, 102.6);
const NW0 = [[-147.9, 80.8], [-139.0, 80.8], [-138.3, 83.2], [-135.0, 94.4], [-135.8, 96.5], [-151.3, 96.5], [-151.9, 94.3]];
const WEST_A = rect(-160.4, 101.5, -155.2, 106.0);
const WEST_B = [[-167.8, 132.5], [-162, 132.5], [-162, 130.8], [-158.8, 130.8], [-158.8, 132.5], [-155.2, 132.5], [-155.2, 143.2], [-165, 143.2], [-165, 140.2], [-167.8, 140.2]];
const WEST_BH = rect(-163, 135.6, -159.6, 140);
const ANNEX_A = rect(-155.5, 141.1, -136.7, 148.6);
const ANNEX_B = (() => { const r = [[-151.8, 148.6], [-136.6, 148.6]]; for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; r.push([-139.6 + 3 * Math.cos(a), 151.4 + 3 * Math.sin(a)]); } r.push([-151.8, 154.4]); return r; })();
// at-grade lawn beds on the east plaza (OSM way/932253985, 932253986, 943949858)
const BED1 = [[-127.9, 115.7], [-126.8, 117.4], [-125.3, 118.7], [-123.3, 119.5], [-121.0, 119.5], [-121.1, 109.7], [-122.9, 108.6], [-124.4, 108.5], [-126.3, 109.1], [-128.2, 110.8], [-128.2, 113.9]];
const BED2 = [[-124.1, 126.9], [-126.7, 127.7], [-127.6, 129.8], [-127.7, 134.8], [-127.4, 136.3], [-126.0, 136.9], [-122.3, 136.8], [-120.8, 135.3], [-121.1, 127.5]];
const BED3 = [[-128.0, 106.1], [-127.9, 106.4], [-127.6, 106.5], [-125.6, 105.8], [-125.4, 105.5], [-125.6, 105.2], [-127.3, 104.1], [-127.7, 104.2], [-128.0, 104.4]];
const LAMPS = [[-123.3, 104.0], [-123.3, 121.85], [-125.0, 131.8], [-163.0, 108.0], [-163.0, 128.0]];
const BENCH = [[-130.75, 102.9, -130.15, 105.5], [-130.75, 106.0, -130.15, 107.6]];
const CALL = [-128.6, 125.0];

const area = (r) => { let A = 0; for (let i = 0; i < r.length; i++) { const [x0, z0] = r[i], [x1, z1] = r[(i + 1) % r.length]; A += x0 * z1 - x1 * z0; } return A / 2; };
const rep = (m, sx, sy = sx) => { for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) m[k].repeat.set(sx, sy); return m; };
const nOf = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); return [-dz / L, dx / L]; };

// wall a-b with outward normal n; ops may give absolute coordinates c0..c1 along the wall's dominant axis instead of u0..u1
function wallA(K, a, b, n, o) {
  const dx = b[0] - a[0], dz = b[1] - a[1]; if (-dz * n[0] + dx * n[1] < 0) [a, b] = [b, a];
  const ax = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]) ? 0 : 1, sg = Math.sign(b[ax] - a[ax]) || 1;
  const ops = (o.ops || []).map((p) => { if (p.c0 === undefined) return p; const u0 = (p.c0 - a[ax]) * sg, u1 = (p.c1 - a[ax]) * sg; return { ...p, u0: Math.min(u0, u1), u1: Math.max(u0, u1) }; });
  return K.wall(a, b, { ...o, ops, normal: n, uoff: o.align ? a[ax] * sg : 0 });
}
function ringWallsA(K, ring, y0, y1, mat, opsFor = () => []) {
  const sg = area(ring) < 0 ? 1 : -1;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-3) return;
    wallA(K, a, b, [(sg * -(b[1] - a[1])) / L, (sg * (b[0] - a[0])) / L], { y0, y1, mat, ops: opsFor(i, a, b), align: true });
  });
}
// points strictly between a and b bulging outward (parabolic arc, sagitta sag) for a ring of area sign sgA
function arc(a, b, sag, n, ring) {
  const sg = area(ring) < 0 ? 1 : -1, L = Math.hypot(b[0] - a[0], b[1] - a[1]), ox = (sg * -(b[1] - a[1])) / L, oz = (sg * (b[0] - a[0])) / L, out = [];
  for (let i = 1; i < n; i++) { const t = i / n, h = sag * 4 * t * (1 - t); out.push([a[0] + (b[0] - a[0]) * t + ox * h, a[1] + (b[1] - a[1]) * t + oz * h]); }
  return out;
}
const NWING = [NW0[0], NW0[1], NW0[2], ...arc(NW0[2], NW0[3], 0.5, 6, NW0), NW0[3], NW0[4], NW0[5], NW0[6], ...arc(NW0[6], NW0[0], 0.5, 6, NW0)];

// ---- walk-in interior (lib/alt-academic-core-math-interior.js): east entrance, corridor 1H03, passage, lobby 1H02, MATH 175 ----
// The interior frame is the world frame (origin [0, 0], yaw 0, baseY 0). Collider changes for the bake: the lobby rect, CONN and
// NWING solids are gone; the zones round the rooms are cut on a grid (interiorSolids), the rooms' floors, walls, rake and
// furniture come from the dry pass, and the shell faces at the east door, the hall doors and the passage have holes.
const HALL_HOLES = MI.HD.map((c) => ({ c0: c - 0.9, c1: c + 0.9, v0: 0, v1: 2.4, depth: 0, glass: null }));
// openings through the linings (x0, z0, x1, z1): a floor and a proxy over each, no solid (the linings' colliders frame them)
const HOLES = [
  [-135.1, MI.ED[0], -134.8, MI.ED[1]],
  ...MI.HD.map((c) => [c - 0.9, 96.5, c + 0.9, MI.C[1]]),
  ...MI.PD.map(([a, b]) => [a, MI.C[3], b, MI.P[1]]),
  [MI.P[0], MI.P[3], MI.P[2], MI.L[1]],
];
// zone Z (x0, z0, x1, z1) cut on a grid of the rooms' and openings' edges: solid where no room is, a projectile proxy
// (proxyFrom 0, noNav) over each room's ceiling up to the shell's top (the tower's coping north of ZNC, else the connector's)
function cutZone(Z) {
  const [X0, Z0, X1, Z1] = Z, hit = (r) => r[0] < X1 - 1e-6 && r[2] > X0 + 1e-6 && r[1] < Z1 - 1e-6 && r[3] > Z0 + 1e-6;
  const rooms = MATH_ROOMS.filter(hit), holes = HOLES.filter(hit), all = [...rooms, ...holes];
  const uniq = (v, a, b) => [...new Set(v.map((x) => Math.round(Math.min(b, Math.max(a, x)) * 1000) / 1000))].sort((p, q) => p - q);
  const xs = uniq([X0, X1, ...all.flatMap((r) => [r[0], r[2]])], X0, X1), zs = uniq([Z0, Z1, ZNC, ...all.flatMap((r) => [r[1], r[3]])], Z0, Z1);
  const inR = (r, x, z) => x > r[0] && x < r[2] && z > r[1] && z < r[3];
  const key = (x, z) => {
    if (holes.some((r) => inR(r, x, z))) return 'D';
    const i = rooms.findIndex((r) => inR(r, x, z));
    return i < 0 ? 'S' : `O${rooms[i][4]}`;
  };
  // runs along x per row, merged down the rows while the run and its key repeat (and the top does not change at ZNC)
  let open = new Map();
  const runs = [];
  for (let j = 0; j + 1 < zs.length; j++) {
    const zc = (zs[j] + zs[j + 1]) / 2, row = [], band = zc > ZNC ? 'T' : 'C';
    for (let i = 0; i + 1 < xs.length; i++) {
      const k = key((xs[i] + xs[i + 1]) / 2, zc), last = row[row.length - 1];
      if (last && last.k === k && last.x1 === xs[i]) last.x1 = xs[i + 1];
      else row.push({ k, x0: xs[i], x1: xs[i + 1] });
    }
    const next = new Map();
    for (const r of row) {
      const id = `${band}|${r.k}|${r.x0}|${r.x1}`, prev = open.get(id);
      if (prev) { prev.z1 = zs[j + 1]; next.set(id, prev); } else { const n = { ...r, z0: zs[j], z1: zs[j + 1], top: band === 'T' ? COP : FAS }; runs.push(n); next.set(id, n); }
    }
    open = next;
  }
  const P = { proxyFrom: 0, noNav: true }, out = [];
  for (const { k, x0, x1, z0, z1, top } of runs) {
    const poly = rect(x0, z0, x1, z1);
    if (k === 'S') out.push({ poly });
    else if (k === 'D') out.push({ poly, baseY: 0, topY: MI.FY }, { poly, baseY: 3.3, topY: top, ...P });
    else out.push({ poly, baseY: Number(k.slice(1)) + 0.1, topY: top, ...P });
  }
  return out;
}
function interiorSolids() {
  return [
    ...cutZone([CONN[0][0], CONN[0][1], CONN[2][0], CONN[2][1]]),
    ...cutZone([LX0, 102.6, LX1, PZ0]),
    { poly: NWING, baseY: MI.HY + 0.1, topY: 6.0, proxyFrom: 0, noNav: true }, // over the hall's ceiling
  ];
}
// colliders, lights and nav from a dry pass of the plan at load; the geometry (and the instanced seats) is built lazily
function interiorParts() {
  const frame = { origin: [0, 0], yaw: 0, baseY: 0, name: 'math-interior' };
  const DK = createInterior({ ...frame, dry: true });
  runPlan(mathPlan(DK, true, NWING));
  const dk = DK.finish();
  const IM = mathInteriorMats();
  let building = null, built = null;
  const build = () =>
    (building ??= (async () => {
      const IK = createInterior({ ...frame, meshOnly: true, materials: IM });
      const res = await runPlan(mathPlan(IK, false, NWING), 4);
      IK.finish();
      // openings whose glass / frames / reveals the shell draws use the invisible 'none' material: drop those meshes
      for (const o of [...IK.group.children]) if (o.isMesh && o.material?.visible === false) { IK.group.remove(o); o.geometry.dispose(); }
      for (const s of mathSeats(res.seats, IM.chairV)) IK.group.add(s);
      let tris = 0;
      IK.group.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = false; // no sun shadow inside (the shells cast none)
        o.receiveShadow = false;
        const g = o.geometry;
        tris += ((g.index ? g.index.count : g.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1);
      });
      IK.group.userData.tris = Math.round(tris);
      built = IK.group;
      return { group: IK.group };
    })());
  // the loader shows the built interior when an entrance is in view within `see`: the door hole would show the void behind
  // it otherwise, so see = radius (beyond 120 m the 1.75 m hole may read see-through; documented in layout-spec.md)
  const interior = {
    anchor: [-143.5, 95],
    radius: 120,
    show: 25,
    see: 120,
    entrances: [[-134.8, 98.5, 1.25], [-147.75, PZ0, 1.5], [-143.8, PZ0, 1.5], [-139.85, PZ0, 1.5]],
    warm: [...mathWarm(), IM],
    build,
  };
  const hazeBoxes = dk.interiorBoxes.map(({ min, max }) => ({
    c: [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2],
    h: [(max[0] - min[0]) / 2, (max[1] - min[1]) / 2, (max[2] - min[2]) / 2],
    yaw: 0,
  }));
  return {
    solids: dk.solids,
    boxes: dk.boxes,
    lights: dk.lights,
    interiorBoxes: dk.interiorBoxes,
    hazeBoxes,
    navOpen: [...dk.navOpen, [-132.0, 98.5, -139.5, 98.5, 1.6]],
    interior,
    shown: () => !!built?.visible,
  };
}

// canopy outline: flush at the ends, saw-tooth V steps at the pier centres on both long sides; flush on the west next to the low wings
const CAN = (() => {
  const r = [[XW, ZN - 0.3], [XE + 0.25, ZN - 0.3], [XE + 0.25, 106.95], [XE + 1.4, 107.65]];
  for (const zc of PIER) r.push([XE + 1.4, zc - 1.05], [XE + 0.15, zc - 0.35], [XE + 0.15, zc + 0.35], [XE + 1.4, zc + 1.05]);
  r.push([XE + 1.4, 136.05], [XE + 0.25, 136.75], [XE + 0.25, ZS + 0.3], [XW, ZS + 0.3], [XW, 130.65], [XW - 1.2, 129.95]);
  for (const zc of [124.9, 118.8, 112.7]) r.push([XW - 1.2, zc + 1.05], [XW - 0.15, zc + 0.35], [XW - 0.15, zc - 0.35], [XW - 1.2, zc - 1.05]);
  r.push([XW - 1.2, 107.65], [XW, 106.95]);
  return r;
})();

// tower outline: runs of flat wall with V-notches; segments wound so (-tz, tx) is the outward normal
function towerSegs() {
  const S = [];
  const run = (axis, P, s, a0, a1, notches, kind) => {
    const d = Math.sign(a1 - a0), pt = (c, off) => (axis === 'x' ? [P - s * off, c] : [c, P - s * off]);
    let cur = a0;
    for (const c of [...notches].sort((p, q) => d * (p - q))) {
      S.push({ kind, axis, P, d, c0: cur, c1: c - d * NO, a: pt(cur, 0), b: pt(c - d * NO, 0) });
      S.push({ kind: 'nA', a: pt(c - d * NO, 0), b: pt(c - d * NI, ND) });
      S.push({ kind: 'nB', a: pt(c - d * NI, ND), b: pt(c + d * NI, ND) });
      S.push({ kind: 'nA', a: pt(c + d * NI, ND), b: pt(c + d * NO, 0) });
      S.push({ kind: 'fill', core: kind === 'core', poly: [pt(c - d * NO, 0), pt(c - d * NI, ND), pt(c + d * NI, ND), pt(c + d * NO, 0)] });
      cur = c + d * NO;
    }
    S.push({ kind, axis, P, d, c0: cur, c1: a1, a: pt(cur, 0), b: pt(a1, 0) });
  };
  run('x', XW, -1, ZN, ZS, NZ, 'long');
  run('z', ZS, 1, XW, CX0, [], 'bay');
  run('x', CX0, -1, ZS, ZSC, [], 'ret');
  run('z', ZSC, 1, CX0, CX1, [CXM], 'core');
  run('x', CX1, 1, ZSC, ZS, [], 'ret');
  run('z', ZS, 1, CX1, XE, [], 'bay');
  run('x', XE, 1, ZS, ZN, NZ, 'long');
  run('z', ZN, -1, XE, CX1, [], 'bay');
  run('x', CX1, 1, ZN, ZNC, [], 'ret');
  run('z', ZNC, -1, CX1, CX0, [CXM], 'core');
  run('x', CX0, -1, ZNC, ZN, [], 'ret');
  run('z', ZN, -1, CX0, XW, [], 'bay');
  return S;
}

// ---------------- far LOD atlas (2048 x 1024) ----------------
// LONG x 0..1024: long elevation, z ZN..ZS by y -0.8..COP | END x 1024..1664: end elevation x XW..XE, same y scale
// x 1664..2048: PENT y 0..96, WING 160..352, STONE 352..448, ROOF 448..640, CONC 640..704, AC 704..768, GLASS 768..832
const LZ = (z) => ((z - ZN) / (ZS - ZN)) * 1024, LY = (y) => ((COP - y) / (COP + 0.8)) * 1024, EXP = (x) => 1024 + ((x - XW) / (XE - XW)) * 640;
const REG = { pent: [1664, 0, 2048, 96], wing: [1664, 160, 2048, 352], stone: [1664, 352, 2048, 448], roof: [1664, 448, 2048, 640], conc: [1664, 640, 2048, 704], ac: [1664, 704, 2048, 768], glass: [1664, 768, 2048, 832] };
const COL = { brick: '#9e5843', brickD: '#7a4434', stone: '#d3cdbf', conc: '#d6d2c8', concD: '#bdb8ae', glass: '#3a4752', frame: '#d9dbd7', panel: '#b7b4ab', attic: '#a4acb2', rib: '#d2d5d6', dark: '#2a2725', roof: '#4b4b4a' };
function farAtlas() {
  if (!hasDOM) return null;
  const c = cv(2048, 1024), g = c.getContext('2d'), r = rng(5);
  const R = (x0, y0, x1, y1, col) => { g.fillStyle = col; g.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)); };
  const noise = (x0, y0, x1, y1, n, cols) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), 2, 1); } };
  const strips = (P, zc, top) => { // strip pair of one notch on an elevation mapped by P(): fills, shaded back, glass with floor frames
    R(P(zc - NO), LY(F0), P(zc + NO), LY(FAS), COL.conc); R(P(zc - NO), LY(top), P(zc + NO), LY(F1), COL.conc);
    R(P(zc - NO), LY(F1), P(zc + NO), LY(F0), COL.brickD);
    for (const sd of [-1, 1]) {
      const g0 = zc + sd * 0.42, g1 = zc + sd * 1.1; R(P(g0), LY(F1), P(g1), LY(F0), COL.glass);
      for (let k = 0; k <= NF; k++) R(P(g0), LY(F0 + k * FH) - 1.5, P(g1), LY(F0 + k * FH) + 1.5, COL.frame);
      for (let k = 0; k < NF; k++) if (r() < 0.55) R(P(g0), LY(F0 + k * FH + 0.66), P(g1), LY(F0 + k * FH), COL.panel);
      R(P(g0) - 1, LY(F1), P(g0) + 1, LY(F0), COL.frame); R(P(g1) - 1, LY(F1), P(g1) + 1, LY(F0), COL.frame);
    }
  };
  const punched = (P, cc) => { for (let k = 0; k < NF; k++) { const v0 = F0 + k * FH + 0.95; R(P(cc - 0.5), LY(v0 + 1.42), P(cc + 0.5), LY(v0 - 0.1), COL.frame); R(P(cc - 0.38), LY(v0 + 1.3), P(cc + 0.38), LY(v0), COL.glass); } };
  // LONG
  R(0, 0, 1024, 1024, COL.brick); noise(0, LY(ATT), 1024, LY(FAS), 9000, ['#a0573f', '#b2674e', '#94503c']);
  R(0, LY(SOF), 1024, 1024, COL.stone); R(LZ(PZ0), LY(SOF), LZ(PZ1), 1024, COL.dark);
  R(LZ(104.6), LY(3.0), LZ(105.4), LY(0.5), COL.glass);
  for (const z of PIER) R(LZ(z - 0.35), LY(SOF), LZ(z + 0.35), 1024, COL.concD);
  R(0, LY(FAS), 1024, LY(SOF), COL.conc); R(0, LY(SOF + 0.6), 1024, LY(SOF + 0.55), COL.concD);
  for (const zc of NZ) strips(LZ, zc, LED0);
  for (const pz of PZ) punched(LZ, pz);
  R(LZ(ZN + BOOK), LY(LED1), LZ(ZS - BOOK), LY(LED0), COL.conc);
  R(LZ(ZN + BOOK), LY(ATT), LZ(ZS - BOOK), LY(LED1), COL.attic);
  for (const zc of NZ) for (const o of [-0.55, 0.55]) R(LZ(zc + o - 0.22), LY(ATT), LZ(zc + o + 0.22), LY(LED1), COL.rib);
  for (const z of PIER) R(LZ(z - 0.06), LY(ATT), LZ(z + 0.06), LY(LED1), COL.rib);
  R(0, LY(COP), 1024, LY(ATT), COL.conc);
  // END
  R(1024, 0, 1664, 1024, COL.brick); noise(1024, LY(ATT), 1664, LY(FAS), 5000, ['#a0573f', '#b2674e', '#94503c']);
  R(1024, LY(FAS), 1664, 1024, COL.stone);
  strips(EXP, CXM, LED1);
  for (const ex of EX) punched(EXP, ex);
  R(EXP(CX0) - 2, LY(ATT), EXP(CX0) + 2, LY(FAS), COL.brickD); R(EXP(CX1) - 2, LY(ATT), EXP(CX1) + 2, LY(FAS), COL.brickD);
  R(1024, LY(COP), 1664, LY(ATT), COL.conc);
  // small regions
  const [p0, p1, p2, p3] = REG.pent; R(p0, p1, p2, p3, COL.brick); noise(p0, p1, p2, p3, 800, ['#a0573f', '#b2674e']);
  for (const f of [[0.18, 0.36], [0.64, 0.82]]) R(p0 + (p2 - p0) * f[0], p1 + 22, p0 + (p2 - p0) * f[1], p3 - 10, '#868a8c');
  R(p0, p1, p2, p1 + 9, COL.conc);
  const [w0, w1, w2, w3] = REG.wing, wy = (y) => w3 - (y / 6) * (w3 - w1);
  R(w0, w1, w2, w3, COL.brick); noise(w0, w1, w2, w3, 2500, ['#a0573f', '#b2674e', '#94503c']);
  R(w0, wy(5.25), w2, wy(4.9), COL.stone); R(w0, w1, w2, wy(5.7), COL.conc);
  R(...REG.stone, COL.stone); noise(...REG.stone, 600, ['#c8c2b4', '#ddd8cb']);
  R(...REG.roof, COL.roof); for (let i = 0; i < 6; i++) R(REG.roof[0], REG.roof[1] + 16 + i * 32, REG.roof[2], REG.roof[1] + 18 + i * 32, '#7c7b77');
  R(...REG.conc, COL.conc); R(...REG.ac, '#dcdcd6'); R(...REG.glass, COL.glass);
  return ctex(c);
}

export async function build(G = {}, zone) {
  void G;
  const r = rng(17);
  const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const limePT = T('hifi/academic-core/limep-col.jpg'); limePT.repeat.set(1 / 2.5, 1 / 2.5);
  const soffitT = soffitTexture(); if (soffitT) soffitT.offset.set(0, (((-112.7 / 6.1) % 0.5) + 0.5) % 0.5);
  const M = {
    // R2: the photos (02, 03, 12) show a bright orange-red brick; the shaded faces read near-maroon without the lift
    brick: liftMaterial(rep(pbr('hifi/academic-core/brick', { ns: 0.9, color: 0xe2b8a2 }), 1 / 1.4), { gain: 2.0, through: 0 }),
    // R3: photo 01 shows near-white canopy / base concrete and light stone lobbies; lifted so the undercroft does not read grey
    conc: liftMaterial(rep(pbr('hifi/math/concrete', { ns: 0.45, color: 0xfaf0e2 }), 1 / 3), { gain: 1.7, through: 0 }),
    stone: liftMaterial(std({ map: limePT, roughness: 0.85, color: 0xfaf6ee }), { gain: 1.7, through: 0 }),
    // R9 (coordinator: undercroft columns read as white marble, photo 05 is warm grey-brown concrete; side walls too white)
    col: liftMaterial(rep(pbr('hifi/math/concrete', { ns: 0.6, color: 0xb88868 }), 1 / 2), { gain: 1.15, through: 0.03 }),
    stoneU: liftMaterial(std({ map: limePT, roughness: 0.88, color: 0xefcda7 }), { gain: 1.3, through: 0.02 }),
    attic: flat(0xa7afb6, { roughness: 0.5, metalness: 0.35 }),
    rib: flat(0xd8dbdb, { roughness: 0.5, metalness: 0.2 }),
    alum: flat(0xe8e9e5, { roughness: 0.45, metalness: 0.15 }),
    glassS: parallaxGlass({ color: 0x3c4650, room: [2.4, 3.3, 4.0], lit: 0.2, blinds: 0.7, fresnel: 0.6, strength: 0.6, envMapIntensity: 0.7, wall: [0.4, 0.39, 0.37], seed: 71, name: 'math_strip' }),
    glassP: parallaxGlass({ color: 0x3c4650, room: [3.0, 3.3, 4.0], lit: 0.2, blinds: 0.7, fresnel: 0.6, strength: 0.6, envMapIntensity: 0.7, wall: [0.4, 0.39, 0.37], seed: 72, name: 'math_punch' }),
    paneL: flat(0xcfcbc0, { roughness: 0.7 }),
    glassD: glassMat({ color: 0x1b2026, roughness: 0.1, metalness: 0.6 }),
    // see-through glazing of the walk-in lobby / entrance (dark glassD whenever the interior is not shown)
    glassC: clearGlass({ tint: 0xb8c8cc, minAlpha: 0.12, maxAlpha: 0.8, name: 'math_clear_glass' }),
    bronze: flat(0x3d3128, { roughness: 0.45, metalness: 0.5 }),
    // R7: the lifted sky light under the canopy read mint / blue-grey; photo 05 shows a warm grey-brown soffit and warm columns
    soffit: liftMaterial(std({ map: soffitT, roughness: 0.9, color: 0xecc6a6 }), { gain: 1.5, through: 0 }),
    groove: flat(0x77736c, { roughness: 0.9 }),
    light: std({ color: 0xfff6e0, emissive: new Color(0x8f8670), roughness: 0.4 }),
    roof: flat(0x4f4f4d, { roughness: 0.95 }),
    roofD: flat(0x3a3b3c, { roughness: 0.9 }),
    louvre: std({ map: louvreTexture(), color: 0xffffff, roughness: 0.6, metalness: 0.3 }),
    ac: flat(0xd8d8d2, { roughness: 0.6 }),
    metal: flat(0x8d9091, { roughness: 0.55, metalness: 0.3 }),
    lamp: flat(0x2a2a28, { roughness: 0.5, metalness: 0.4 }),
    lampG: std({ color: 0xfff1d0, emissive: new Color(0x6a5a3a), roughness: 0.3 }),
    yellow: flat(0xd9b432, { roughness: 0.6 }),
    curb: flat(0xc4bfb4, { roughness: 0.9 }),
    mulch: std({ map: tex('hifi/walc/mulch.jpg'), roughness: 1, ...POFF }),
    shrub: flat(0x3d5a2a, { roughness: 0.9 }),
    far: std({ map: farAtlas(), roughness: 0.95 }),
    pave: std({ map: paveTexture(), color: 0xffffff, roughness: 0.95, ...POFF }),
    // R7: photo 05's shaded pavers are a mid red-brown, ours went near purple-black
    pavB: liftMaterial(std({ map: paverTexture(), color: 0xffe8dc, roughness: 0.95, ...POFF }), { gain: 1.5, through: 0 }),
    grass: std({ map: tex('walk/grass-albedo.jpg'), roughness: 1, ...POFF }),
  };
  const K = new Kit(M), F = new Kit(M), GK = new Kit(M);

  // ================= tower =================
  const strip = () => { // one op per angled notch face: the full-height strip, floor frames, a bottom lite, light panels behind some bottom lites
    const tran = [], overlay = [];
    for (let k = 0; k < NF; k++) {
      if (k) tran.push(k / NF); tran.push((k + 0.2) / NF);
      if (r() < 0.55) overlay.push({ mat: 'paneL', v0: F0 + k * FH + 0.03, v1: F0 + k * FH + 0.2 * FH, d: 0.012 });
    }
    return [{ u0: 0.13, u1: 1.05, v0: F0, v1: F1, depth: 0.1, glass: 'glassS', frame: 'alum', fw: 0.075, tran, overlay, recessMat: 'alum' }];
  };
  const punch = (c) => Array.from({ length: NF }, (_, k) => { const v0 = F0 + k * FH + 0.95; return { c0: c - 0.425, c1: c + 0.425, v0, v1: v0 + 1.35, depth: 0.18, glass: 'glassP', frame: 'alum', fw: 0.07, tran: [0.62], recessMat: 'conc', sill: { mat: 'conc', h: 0.08, out: 0.04, ext: 0.03 } }; });
  for (const s of towerSegs()) {
    if (s.kind === 'fill') {
      K.prism('conc', s.poly, FAS, F0, { top: 'conc' });
      K.prism('conc', s.poly, F1, s.core ? LED1 : LED0, { top: s.core ? false : 'conc', bottom: true });
      if (s.core) K.prism('brick', s.poly, LED1, ATT, { top: 'brick' });
      continue;
    }
    const n = nOf(s.a, s.b);
    if (s.kind === 'nA') { K.wall(s.a, s.b, { y0: F0, y1: F1, mat: 'brick', normal: n, ops: strip() }); continue; }
    if (s.kind === 'nB') { K.wall(s.a, s.b, { y0: F0, y1: F1, mat: 'brick', normal: n }); continue; }
    const P = (c) => (s.axis === 'x' ? [s.P, c] : [c, s.P]);
    const cuts = s.kind === 'long' ? [ZN + BOOK, ZS - BOOK].filter((c) => (c - s.c0) * s.d > 0.01 && (s.c1 - c) * s.d > 0.01).sort((p, q) => s.d * (p - q)) : [];
    const pts = [s.c0, ...cuts, s.c1];
    for (let i = 0; i + 1 < pts.length; i++) {
      const p = pts[i], q = pts[i + 1], mid = (p + q) / 2, lo = Math.min(p, q), hi = Math.max(p, q);
      const y1 = s.kind === 'long' && mid > ZN + BOOK && mid < ZS - BOOK ? LED0 : ATT;
      const marks = s.kind === 'long' ? PZ : s.kind === 'bay' ? EX : [];
      const ops = marks.filter((c) => c > lo + 0.5 && c < hi - 0.5).flatMap(punch);
      wallA(K, P(p), P(q), n, { y0: FAS, y1, mat: 'brick', ops, align: true });
    }
  }
  // long-face top: light ledge, grey attic panels proud of the brick, light ribs over the strips and at the pier centres
  for (const [sx, X] of [[-1, XW], [1, XE]]) {
    const xr = (a, b) => [Math.min(X + sx * a, X + sx * b), Math.max(X + sx * a, X + sx * b)];
    const [l0, l1] = xr(0.5, -0.85); K.box('conc', l0, LED0, ZN + BOOK, l1, LED1, ZS - BOOK);
    const [a0, a1] = xr(0.2, -0.34); K.box('attic', a0, LED1, ZN + BOOK, a1, ATT, ZS - BOOK, { skip: ['top', 'bottom'] });
    const [r0, r1] = xr(0.28, 0.2);
    for (const zc of NZ) for (const o of [-0.55, 0.55]) K.box('rib', r0, LED1, zc + o - 0.225, r1, ATT, zc + o + 0.225, { skip: ['top', 'bottom'] });
    for (const z of PIER) K.box('rib', r0, LED1, z - 0.06, r1, ATT, z + 0.06, { skip: ['top', 'bottom'] });
  }
  // coping, inner parapet, roof
  K.band('conc', R0, ATT, COP, 0.3);
  K.band('conc', R0, ATT, COP, -0.35, { bottom: false });
  const RI = offsetRing(R0, -0.35);
  K.ringWalls('brick', RI, ROOF, ATT); K.cap('roof', RI, ROOF);
  // penthouse: brick, light coping slab, louvres, rooftop unit strip, antennas
  K.box('brick', PH[0], ROOF, PH[1], PH[2], PT, PH[3], { skip: ['top', 'bottom'] });
  K.box('conc', PH[0] - 0.12, PT, PH[1] - 0.12, PH[2] + 0.12, PT + 0.3, PH[3] + 0.12, { skip: ['bottom', 'top'] });
  K.cap('roofD', rect(PH[0] - 0.12, PH[1] - 0.12, PH[2] + 0.12, PH[3] + 0.12), PT + 0.3);
  for (const z of [115.0, 121.85, 128.7]) K.box('conc', PH[0] + 0.3, PT + 0.3, z - 0.15, PH[2] - 0.3, PT + 0.36, z + 0.15, { skip: ['bottom'] });
  const LV = K.b('louvre'), uv1 = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (const [z0, z1] of [[112.0, 116.0], [130.6, 134.6]]) {
    const x = PH[0] - 0.02, x2 = PH[2] + 0.02, y0 = ROOF + 0.6, y1 = ROOF + 2.8;
    LV.q([x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1], 1, 1, uv1);
    LV.q([x2, y0, z0], [x2, y0, z1], [x2, y1, z1], [x2, y1, z0], 1, 1, uv1);
  }
  for (const z of [PH[1] - 0.02, PH[3] + 0.02]) LV.q([-146.0, ROOF + 0.6, z], [-141.6, ROOF + 0.6, z], [-141.6, ROOF + 2.8, z], [-146.0, ROOF + 2.8, z], 1, 1, uv1);
  K.box('metal', -146.6, PT + 0.3, 110.0, -142.6, PT + 0.5, 136.5, { skip: ['bottom'] });
  for (const z of [111.5, 117.5, 123.5, 129.5]) K.box('ac', -146.3, PT + 0.5, z, -142.9, PT + 1.15, z + 2.4, { skip: ['bottom'] });
  for (const z of [113.2, 119.2, 125.2, 131.2, 134.6]) K.box('ac', -151.2, PT + 0.3, z, -149.6, PT + 0.75, z + 1.2, { skip: ['bottom'] });
  for (const [x, z] of [[-150.5, 110.0], [-137.0, 136.5], [-144.6, 123.0]]) K.cyl('metal', x, z, 0.06, PT + 0.3, PT + 4.3, 6, { caps: false });

  // ================= ground floor =================
  K.ringWalls('conc', CAN, SOF, FAS - 0.04);
  K.band('alum', CAN, FAS - 0.04, FAS + 0.04, 0.03);
  K.band('groove', CAN, SOF + 0.55, SOF + 0.58, 0.004, { top: false, bottom: false });
  K.cap('conc', CAN, FAS + 0.04);
  K.cap('soffit', CAN, SOF, 1 / 6.1);
  const disc = (x, z) => {
    for (const [mat, rr, dy] of [['bronze', 0.25, 0.006], ['light', 0.2, 0.012]]) {
      const B = K.b(mat), p = (i) => [x + rr * Math.cos((i / 12) * Math.PI * 2), SOF - dy, z + rr * Math.sin((i / 12) * Math.PI * 2)];
      for (let i = 0; i < 12; i++) B.tri([x, SOF - dy, z], p(i + 1), p(i), [0.5, 0.5], [0, 0], [1, 0]);
    }
  };
  for (const x of [-151.55, -143.8, -136.05]) for (let k = 0; k < 8; k++) disc(x, 111.175 + 3.05 * k);
  for (const z of NZ) { disc(XE + 0.75, z); if (z < 129) disc(XW - 0.6, z); }
  for (const x of COLX) for (const z of PIER) K.box('col', x - 0.4, -0.8, z - 0.4, x + 0.4, SOF, z + 0.4, { skip: ['top', 'bottom'] });
  // stone lobbies at both ends of the undercroft: bronze storefronts toward it, a tall narrow window in the NE lobby's east wall (01)
  const store = (glass = 'glassD') => [[-149.5, -146.0, [0.5]], [-145.6, -142.0, [0.25, 0.5, 0.75]], [-141.6, -138.1, [0.5]]].map(([c0, c1, mull]) => ({ c0, c1, v0: 0, v1: 3.1, depth: 0.12, glass, frame: 'bronze', fw: 0.06, mull, tran: [0.75], recessMat: 'bronze' }));
  wallA(K, [LX0, PZ0], [LX1, PZ0], [0, 1], { y0: -0.8, y1: SOF, mat: 'stoneU', ops: store('glassC'), align: true });
  wallA(K, [LX1, 102.6], [LX1, PZ0], [1, 0], { y0: -0.8, y1: SOF, mat: 'stoneU', ops: [{ c0: 104.6, c1: 105.4, v0: 0.5, v1: 3.0, depth: 0.15, glass: 'glassC', frame: 'bronze', fw: 0.05 }], align: true });
  wallA(K, [LX0, 102.6], [LX0, PZ0], [-1, 0], { y0: -0.8, y1: SOF, mat: 'stoneU', align: true });
  wallA(K, [LX0, PZ1], [LX1, PZ1], [0, -1], { y0: -0.8, y1: SOF, mat: 'stoneU', ops: store(), align: true });
  wallA(K, [LX1, PZ1], [LX1, 141.1], [1, 0], { y0: -0.8, y1: SOF, mat: 'stoneU', align: true });
  wallA(K, [LX0, PZ1], [LX0, 141.1], [-1, 0], { y0: -0.8, y1: SOF, mat: 'stoneU', align: true });
  // the tower lobby's north face either side of the connector (the lobby is a walk-in room now)
  wallA(K, [LX0, 102.6], [CONN[0][0], 102.6], [0, -1], { y0: -0.8, y1: SOF, mat: 'stoneU', align: true });
  wallA(K, [CONN[1][0], 102.6], [LX1, 102.6], [0, -1], { y0: -0.8, y1: SOF, mat: 'stoneU', align: true });
  // connector with the glass east entrance (01) and a west door (OSM footway ends at it), light entrance canopy. Walk-in: the
  // east door is a hole between two sidelights (the interior lining draws the leaves), the hall doors (z 96.5, shared with
  // the wing's edge 9) and the passage into the lobby (z 102.6) are holes too (collider bake: these faces were solid before)
  const SL = { v0: 0, v1: 3.2, depth: 0.3, glass: 'glassC', frame: 'bronze', fw: 0.06, recessMat: 'bronze' };
  ringWallsA(K, CONN, -0.8, FAS - 0.35, 'stone', (_i, a, b) => {
    if (a[0] === -134.8 && b[0] === -134.8) return [...MI.ES.map(([c0, c1]) => ({ c0, c1, ...SL })), { c0: MI.ED[0], c1: MI.ED[1], v0: 0, v1: 3.2, depth: 0.3, glass: null, recessMat: 'bronze', noSillFace: true }];
    if (a[0] === -152.4 && b[0] === -152.4) return [{ c0: 97.8, c1: 99.8, v0: 0, v1: 2.5, depth: 0.15, glass: 'glassD', frame: 'bronze', fw: 0.06, mull: [0.5], tran: [0.85], recessMat: 'bronze' }];
    if (a[1] === 96.5 && b[1] === 96.5) return HALL_HOLES;
    if (a[1] === 102.6 && b[1] === 102.6) return [{ c0: MI.P[0], c1: MI.P[2], v0: 0, v1: MI.PY, depth: 0, glass: null }];
    return [];
  });
  K.band('conc', CONN, FAS - 0.35, FAS, 0.06); K.cap('roof', CONN, FAS - 0.02);
  K.box('conc', -134.8, 3.9, 96.0, -131.4, 4.6, 102.3);

  // ================= low buildings =================
  const low = (ring, h, { band = null, opsFor } = {}) => {
    ringWallsA(K, ring, -0.8, h - 0.3, 'brick', opsFor);
    K.band('conc', ring, h - 0.3, h, 0.08);
    K.band('conc', ring, h - 0.3, h, -0.3, { bottom: false });
    const inner = offsetRing(ring, -0.3); K.ringWalls('conc', inner, h - 0.15, h); K.cap('roof', inner, h - 0.15);
    if (band) K.band('stone', ring, band[0], band[1], 0.04);
  };
  low(NWING, 6.0, { band: [4.9, 5.25], opsFor: (i) => (i === 0 ? [{ c0: -144.6, c1: -142.4, v0: 0, v1: 2.4, depth: 0.15, glass: 'glassD', frame: 'bronze', fw: 0.06, mull: [0.5], recessMat: 'bronze' }] : i === 9 ? HALL_HOLES : []) });
  K.box('metal', -145.5, 5.85, 86.0, -143.5, 6.5, 88.0, { skip: ['bottom'] }); K.box('metal', -144.0, 5.85, 91.0, -142.4, 6.4, 92.6, { skip: ['bottom'] });
  low(WEST_A, 4.4);
  low(WEST_B, 4.6); low(WEST_BH, 5.9);
  low(ANNEX_A, 5.4);
  for (const x of [-145.6, -142.9, -140.2]) K.box('ac', x, 5.25, 144.5, x + 2.2, 6.6, 146.4, { skip: ['bottom'] });
  low(ANNEX_B, 4.2);

  // ================= site =================
  const WESTP = [[-168.4, 101.5], [-160.4, 101.5], [-160.4, 106.0], [-155.5, 106.0], [-155.5, PZ0], [-156.9, PZ0], [-156.9, PZ1], [-155.5, PZ1], [-155.5, 132.5], [-158.8, 132.5], [-158.8, 130.8], [-162.0, 130.8], [-162.0, 132.5], [-168.4, 132.5]];
  const EASTP = [[-131.0, 96.6], [-120.4, 96.6], [-120.4, 137.0], [-127.0, 141.6], [-131.0, 143.5]];
  const PAVE = [EASTP, rect(-134.8, 96.6, -131.0, 102.3), rect(-132.4, 102.3, -131.0, PZ0), rect(-132.4, PZ1, -131.0, 141.1), rect(-136.7, 141.1, -131.0, 145.0), rect(-157.5, 96.6, -152.4, 101.5), WESTP];
  for (const p of PAVE) fillPoly(GK.b('pave'), p, 0.03, 1 / 3);
  fillPoly(GK.b('pavB'), rect(-156.9, PZ0, -131.0, PZ1), 0.03, 0.5);
  for (const b of [BED1, BED2]) { fillPoly(GK.b('grass'), b, 0.1, 0.5); K.band('curb', b, -0.1, 0.14, 0.12); }
  fillPoly(K.b('mulch'), BED3, 0.1, 0.5); K.band('curb', BED3, -0.1, 0.14, 0.12);
  let seed = 3;
  for (const [x, z, rx] of [[-127.4, 111.6, 0.7], [-127.0, 114.8, 0.6], [-121.8, 110.6, 0.65], [-121.8, 118.6, 0.6], [-126.6, 129.4, 0.7], [-126.9, 134.4, 0.65], [-121.9, 128.6, 0.6], [-122.6, 135.6, 0.6], [-126.2, 105.6, 0.45], [-127.4, 104.8, 0.4]]) shrubCluster(K, 'shrub', x, z, 0.1, rx, 0.7, seed++);
  for (const [x0, z0, x1, z1] of BENCH) K.box('stone', x0, 0, z0, x1, 0.45, z1, { skip: ['bottom'] });
  for (const [x, z] of LAMPS) {
    K.cyl('lamp', x, z, 0.14, 0, 0.5, 8); K.cyl('lamp', x, z, 0.06, 0.5, 3.6, 8, { caps: false });
    K.box('lampG', x - 0.17, 3.6, z - 0.17, x + 0.17, 4.05, z + 0.17); K.cyl('lamp', x, z, 0.26, 4.05, 4.3, 8, { r1: 0.04 });
  }
  K.box('yellow', CALL[0] - 0.2, 0, CALL[1] - 0.2, CALL[0] + 0.2, 2.4, CALL[1] + 0.2, { skip: ['bottom'] }); K.box('lampG', CALL[0] - 0.12, 2.4, CALL[1] - 0.12, CALL[0] + 0.12, 2.6, CALL[1] + 0.12);
  for (let i = 0; i < 4; i++) { const x = -127.6 + i * 1.1, z0 = 100.4, z1 = 101.2; K.box('metal', x - 0.03, 0, z0 - 0.03, x + 0.03, 0.85, z0 + 0.03); K.box('metal', x - 0.03, 0, z1 - 0.03, x + 0.03, 0.85, z1 + 0.03); K.box('metal', x - 0.03, 0.82, z0 - 0.03, x + 0.03, 0.88, z1 + 0.03); }

  // ================= far LOD =================
  const FB = F.b('far'), U = (px, py) => [px / 2048, 1 - py / 1024];
  const fq = (a, b, y0, y1, px0, px1, py0, py1) => FB.q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], 1, 1, [U(px0, py1), U(px1, py1), U(px1, py0), U(px0, py0)]);
  const fcap = (ring, y, reg) => {
    const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), bb = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
    const uv = ([x, z]) => U(reg[0] + 2 + ((x - bb[0]) / (bb[2] - bb[0] || 1)) * (reg[2] - reg[0] - 4), reg[1] + 2 + ((z - bb[1]) / (bb[3] - bb[1] || 1)) * (reg[3] - reg[1] - 4));
    for (const [i, j, k] of ShapeUtils.triangulateShape(ring.map(([x, z]) => new Vector2(x, z)), [])) { const A = ring[i], B = ring[j], Cc = ring[k]; FB.tri([A[0], y, A[1]], [B[0], y, B[1]], [Cc[0], y, Cc[1]], uv(A), uv(B), uv(Cc)); }
  };
  const fwalls = (ring, y0, y1, reg, seg = 6) => {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / seg));
      for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, pa = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], pb = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1]; fq(pa, pb, y0, y1, reg[0], reg[0] + (reg[2] - reg[0]) * Math.min(1, (L / n) / seg), reg[1], reg[3]); }
    }
  };
  fq([XW, ZN], [XW, ZS], -0.8, COP, LZ(ZN), LZ(ZS), 0, 1024);
  fq([XE, ZS], [XE, ZN], -0.8, COP, LZ(ZS), LZ(ZN), 0, 1024);
  for (const [zb, zc] of [[ZN, ZNC], [ZS, ZSC]]) {
    fq([XW, zb], [CX0, zb], FAS, COP, EXP(XW), EXP(CX0), 0, LY(FAS));
    fq([CX0, zc], [CX1, zc], FAS, COP, EXP(CX0), EXP(CX1), 0, LY(FAS));
    fq([CX1, zb], [XE, zb], FAS, COP, EXP(CX1), EXP(XE), 0, LY(FAS));
    fq([CX0, zb], [CX0, zc], FAS, COP, 1028, 1040, 0, LY(FAS));
    fq([CX1, zb], [CX1, zc], FAS, COP, 1028, 1040, 0, LY(FAS));
  }
  fcap(R0, COP, REG.roof);
  fwalls(rect(PH[0], PH[1], PH[2], PH[3]), COP, PT + 0.3, REG.pent, 40);
  fcap(rect(PH[0], PH[1], PH[2], PH[3]), PT + 0.3, REG.roof);
  fcap(rect(-146.6, 110.0, -142.6, 136.5), PT + 0.9, REG.ac);
  fwalls(CONN, -0.8, FAS, REG.stone); fcap(CONN, FAS, REG.roof);
  for (const [ring, h] of [[NWING, 6.0], [WEST_A, 4.4], [WEST_B, 4.6], [ANNEX_A, 5.4], [ANNEX_B, 4.2]]) { fwalls(ring, -0.8, h, REG.wing); fcap(ring, h, REG.roof); }

  // ================= assemble =================
  packPlain(K, F, GK);
  const near = K.group(ID + ':near'), far = F.group(ID + ':far'), always = GK.group(ID + ':ground');
  for (const m of always.children) m.castShadow = false;
  const { root } = lodRoot(ID, near, far, C, FAR, always);
  const walkPts = [{ x: -124.6, z: 116.1, sp: 'maple', scale: 0.95 }, { x: -126.9, z: 105.3, sp: 'pear', scale: 0.45 }];
  const trees = buildWalkTrees({ trees: walkPts, species: {} });
  trees.name = 'trees';
  const pump = root.children.find((c) => c.name === ID + ':lod'), ob = pump.onBeforeRender;
  const IP = interiorParts();
  // clear glass only while the loader shows the interior behind it (otherwise the void would show through): one-frame lag
  const clearMeshes = [];
  near.traverse((o) => { if (o.isMesh && o.material === M.glassC) clearMeshes.push(o); });
  pump.onBeforeRender = (rr, sc, camera) => {
    ob(rr, sc, camera); trees.update(camera);
    const mat = IP.shown() ? M.glassC : M.glassD;
    for (const m of clearMeshes) m.material = mat;
  };
  const group = new Group(); group.name = ID; group.add(root, trees);

  // ================= solids / clear / view =================
  const sq = (x, z, h) => rect(x - h, z - h, x + h, z + h);
  const solids = [
    ...interiorSolids(), { poly: rect(LX0, PZ1, LX1, 141.1) },
    { poly: WEST_A }, { poly: WEST_B }, { poly: ANNEX_A }, { poly: ANNEX_B },
    ...COLX.flatMap((x) => PIER.map((z) => ({ poly: sq(x, z, 0.4), baseY: 0, topY: SOF, noNav: true }))),
    ...BENCH.map(([x0, z0, x1, z1]) => ({ poly: rect(x0, z0, x1, z1), baseY: 0, topY: 0.45 })),
    ...LAMPS.map(([x, z]) => ({ poly: sq(x, z, 0.15), baseY: 0, topY: 4.3, noNav: true })),
    { poly: sq(CALL[0], CALL[1], 0.2), baseY: 0, topY: 2.6, noNav: true },
  ];
  solids.push(...walkTreeSolids(walkPts)); // trunk colliders appended
  solids.push(...IP.solids);
  const boxes = [{ min: [XW - 1.4, SOF, PZ0], max: [XE + 1.5, COP, PZ1], noNav: true }, ...IP.boxes];
  const navOpen = [...NZ.slice(1, 4).map((z) => [-158, z, -129, z, 3.2]), ...IP.navOpen];
  const clear = [[[-157.5, 96.6], [-120.4, 96.6], [-120.4, 137.0], [-127.0, 141.6], [-131.0, 143.5], [-131.0, 145.0], [-136.7, 145.0], [-136.7, 141.1], [-155.5, 141.1], [-155.5, 132.5], [-157.5, 132.5]], rect(-168.4, 101.5, -155.0, 133.0)];
  if (zone && Array.isArray(zone.areas) && !zone.areas.some((a) => a && a.src === ID)) PAVE.forEach((poly, i) => zone.areas.push({ kind: 'plaza', id: `${ID}/pave-${i}`, src: ID, poly }));
  const vx = -123.5, vz = 100.0, tx = -134.8, tz = 98.9;
  const view = { x: vx, z: vz, yaw: Math.atan2(-(tx - vx), -(tz - vz)) };
  const stats = { tris: near.userData.tris + always.userData.tris, draws: near.userData.draws + always.userData.draws, trisFar: far.userData.tris + always.userData.tris, drawsFar: far.userData.draws + always.userData.draws };
  group.userData.stats = stats;
  return {
    id: ID, group, solids, clear, footprints: [FP], replaces: [OSM], boxes, navOpen, view, stats, noGrass: [...PAVE, rect(-156.9, PZ0, -131.0, PZ1)],
    lights: IP.lights, interiorBoxes: IP.interiorBoxes, hazeBoxes: IP.hazeBoxes, interior: IP.interior, interiorFog: 0.1,
  };
}
