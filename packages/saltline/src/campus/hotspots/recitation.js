// Recitation Building (REC; OSM way/117147167, tagged "Schleman Hall"), generated in code at its true position (centre ~(-97, 165)).
// build(G, zone) -> { id: 'recitation', group, solids, stats }.
// Facts used (see docs/hifi/g3-southwest.md; photos in reference/hifi/recitation + tour-REC.jpg; Apple flyover e/n views; Google 3D-tiles heights):
//  - Plan (OSM): north pavilion z 137-151 and south pavilion z 178-192, both ~25.5 m wide and projecting ~3 m east of the centre range
//    (east wall x -86.8); small projections on the west side. 3 storeys on a limestone base, eave ~14.2 m.
//  - Dark red-brown brick; limestone base (~1.25 m), belt course under the 2nd-floor sills, limestone frieze with a dentil course and
//    corbels, deep dark eaves with copper gutters/downspouts; red clay-tile hip roofs (pavilions cross-hipped E-W, ridge ~20 m), the
//    centre range a hip with a flat grey deck (18.6 m) carrying skylights.
//  - Large multi-pane bronze-framed windows: 3 per floor on the pavilion east faces; 6 + porch bays on the centre east face.
//  - Two limestone entrance porches in the east re-entrant corners (2 columns, entablature, pediment, block above); the south one
//    carries "RECITATION BUILDING". West entrance: columned porch with a balustraded balcony and a tall arched window above.
// LOD: near (< FAR m) full detail; far = textured prisms + hip roofs (< 1k tris).
import { Group } from 'three';
import { Kit, pbr, flat, glassMat, wallEdges, lodRoot, cv, ctex, hasDOM, bayTexture } from './lib/g3-southwest-kit.js';

const ID = 'recitation', C = [-97, 165], FAR = 250;
const FP = [[-108.6, 192.1], [-83.2, 191.6], [-83.5, 178.4], [-86.2, 178.5], [-86.8, 150.4], [-84.0, 150.4], [-84.2, 137.0], [-109.9, 137.6], [-109.6, 151.0], [-108.2, 151.0], [-108.0, 157.7], [-106.3, 157.6], [-106.0, 172.4], [-107.4, 172.4], [-107.3, 177.9], [-107.3, 179.1], [-108.9, 179.1]];
const PAV_N = [-109.8, 137.3, -84.1, 150.9], PAV_S = [-108.8, 178.6, -83.4, 191.9], CEN = [-107.6, 150.4, -86.8, 178.5];
const XE = -86.8; // centre east wall
// vertical scheme (m)
const Y_BASE = 1.25, Y_BELT0 = 4.35, Y_BELT1 = 4.75, Y_FR0 = 12.7, Y_DEN0 = 13.55, Y_DEN1 = 13.8, Y_CR1 = 14.15, Y_EAVE = 14.4, SLOPE = 0.68, OH = 1.2, Y_DECK = 18.6;
const FLOORS = [[1.45, 3.95], [5.3, 8.1], [9.5, 12.2]];
const PORCH_E = [{ zc: 152.75, text: false }, { zc: 176.15, text: true }], PORCH_HW = 2.0, PORCH_D = 2.0;
const PORCH_W = { zc: 160.2 }; // west entrance (in the recess, x -106.15)

function inscription() {
  if (!hasDOM) return null;
  const c = cv(512, 64), g = c.getContext('2d');
  g.fillStyle = '#e4dccb'; g.fillRect(0, 0, 512, 64);
  g.fillStyle = '#7d766a'; g.font = '600 34px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('RECITATION  BVILDING', 256, 34);
  g.strokeStyle = '#b5ac9b'; g.lineWidth = 3; g.beginPath(); g.arc(28, 32, 18, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(484, 32, 18, 0, Math.PI * 2); g.stroke();
  return ctex(c);
}

function mats() {
  const stone = pbr('hifi/math/concrete', { color: 0xeee5d2, ns: 0.35 });
  return {
    brick: pbr('hifi/math/brick-dark', { color: 0x7a4038, ns: 0.9 }),
    rough: pbr('hifi/math/concrete', { color: 0xd6ccb8, ns: 0.75 }), // rough-cut limestone base course
    walk: pbr('hifi/math/concrete', { color: 0xc4c1ba, ns: 0.25 }), rack: flat(0x2b2d30, { roughness: 0.45, metalness: 0.6 }),
    stone,
    tile: pbr('hifi/recitation/clay-tile', { color: 0xf2a184, ns: 0.9 }),
    glass: glassMat({ color: 0x55636d, roughness: 0.08, metalness: 0.6 }),
    frame: flat(0x5c5444, { roughness: 0.55, metalness: 0.2 }),
    soffit: flat(0x2f2925, { roughness: 0.9 }),
    copper: flat(0x463a32, { roughness: 0.55, metalness: 0.3 }),
    deck: flat(0xa9aaa6, { roughness: 0.95 }), sky: flat(0xd4d6d3, { roughness: 0.6, metalness: 0.2 }),
    door: flat(0x8d8268, { roughness: 0.5, metalness: 0.3 }), dark: flat(0x1d2024, { roughness: 0.7 }),
    shrub: flat(0x37502a, { roughness: 1 }), mulch: flat(0x4a3428, { roughness: 1 }),
    inscr: hasDOM ? new (stone.constructor)({ map: inscription(), roughness: 0.9 }) : stone,
    far: hasDOM ? new (stone.constructor)({ map: bayTexture({ wall: '#6a3a30', win: '#3a4048', frame: '#7a705c', wx: [0.22, 0.78], wy: [0.2, 0.82], mull: 2, band: { color: '#d8d0bf', y0: 0.0, y1: 0.06 } }), roughness: 0.9 }) : flat(0x6a3a30),
    farRoof: flat(0x70362a, { roughness: 0.9 }), farStone: flat(0xd8d0bf),
  };
}

// windows of one bay column (3 floors) centred at uc with width w; GF windows a bit wider
function bayOps(uc, w) {
  const ops = [];
  for (let f = 0; f < 3; f++) {
    const [v0, v1] = FLOORS[f];
    ops.push({ u0: uc - w / 2, u1: uc + w / 2, v0, v1, depth: 0.22, glass: 'glass', frame: 'frame', fw: 0.05, mull: [0.25, 0.5, 0.75], tran: [0.36, 0.42, 0.71], sill: { mat: 'stone', h: 0.12, out: 0.06, ext: 0.08 }, recessMat: 'brick' });
  }
  return ops;
}
const evenly = (L, n, margin) => Array.from({ length: n }, (_, k) => (n === 1 ? L / 2 : margin + ((L - 2 * margin) * k) / (n - 1)));

// classify an FP edge and return { ops, piers:[u...] }
function facade(e) {
  const [nx, nz] = e.n, L = e.L, ax = (e.a[0] + e.b[0]) / 2, az = (e.a[1] + e.b[1]) / 2;
  let cs = [], w = 1.9;
  if (nx > 0.9 && ax > -85) { cs = evenly(L, 3, L / 2 - 3.3); w = 2.05; } // pavilion east faces
  else if (nx > 0.9 && Math.abs(ax - XE) < 0.6) { // centre east face: porch bays at both ends + 6 bays between
    const zOf = (u) => e.a[1] + (e.b[1] - e.a[1]) * (u / L), uOf = (z) => ((z - e.a[1]) / (e.b[1] - e.a[1])) * L;
    void zOf; const u0 = uOf(PORCH_E[0].zc), u1 = uOf(PORCH_E[1].zc), lo = Math.min(u0, u1) + PORCH_HW + 1.6, hi = Math.max(u0, u1) - PORCH_HW - 1.6;
    cs = evenly(hi - lo, 6, 0).map((u) => u + lo); w = 1.95;
    const ops = []; for (const u of cs) ops.push(...bayOps(u, w));
    for (const u of [u0, u1]) for (let f = 1; f < 3; f++) { const [v0, v1] = FLOORS[f]; ops.push({ u0: u - 0.85, u1: u + 0.85, v0: f === 1 ? v0 + 0.9 : v0, v1, depth: 0.22, glass: 'glass', frame: 'frame', fw: 0.05, mull: [0.5], tran: [0.33, 0.66], sill: f === 2 ? { mat: 'stone', h: 0.12 } : null, recessMat: 'brick' }); }
    for (const u of [u0, u1]) ops.push({ u0: u - 0.8, u1: u + 0.8, v0: 0.15, v1: 3.35, depth: 0.45, glass: 'door', frame: 'frame', fw: 0.06, mull: [0.5], tran: [0.68], recessMat: 'stone' });
    return { ops, cs: [...cs, u0, u1] };
  } else if (Math.abs(nz) > 0.9 && L > 20) { cs = evenly(L, 7, 2.6); w = 1.55; } // pavilion N and S faces
  else if (nx < -0.9 && L > 4) { // west faces
    const n = Math.max(1, Math.floor((L - 1.0) / 3.3)); cs = evenly(L, n, (L - (n - 1) * 3.3) / 2);
    if (Math.abs(ax + 106.15) < 0.3) { const uw = ((PORCH_W.zc - e.a[1]) / (e.b[1] - e.a[1])) * L; cs = cs.filter((u) => Math.abs(u - uw) > 2.4); const ops = []; for (const u of cs) ops.push(...bayOps(u, w)); ops.push({ u0: uw - 0.8, u1: uw + 0.8, v0: 0.15, v1: 3.35, depth: 0.45, glass: 'door', frame: 'frame', fw: 0.06, mull: [0.5], tran: [0.68], recessMat: 'stone' }, { u0: uw - 1.0, u1: uw + 1.0, v0: 5.3, v1: 9.6, depth: 0.3, glass: 'glass', frame: 'frame', fw: 0.06, mull: [0.25, 0.5, 0.75], tran: [0.25, 0.5, 0.75], recessMat: 'stone' }); return { ops, cs, west: uw }; }
  } else if (L > 2.2 && L < 8 && Math.abs(nz) > 0.9) { cs = []; } // pavilion return walls: plain
  void az;
  const ops = []; for (const u of cs) ops.push(...bayOps(u, w));
  return { ops, cs };
}

// dentils / corbels along an edge: small oriented boxes projecting outward
function along(K, e, mat, u, len, y0, y1, out0, out1) {
  const t = [(e.b[0] - e.a[0]) / e.L, (e.b[1] - e.a[1]) / e.L], P = (uu) => [e.a[0] + t[0] * uu, e.a[1] + t[1] * uu];
  const a = P(u - len / 2), b = P(u + len / 2), dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), sg = ((-dz / L) * e.n[0] + (dx / L) * e.n[1]) >= 0 ? 1 : -1;
  K.obox(mat, a, b, out1 - out0, y0, y1, { off: sg * (out0 + out1) / 2 });
}

// porch on the east wall (outward +x) at zc
function porchEast(K, zc, text) {
  const xw = XE, xf = XE + PORCH_D, hw = PORCH_HW;
  K.box('stone', xw, 0, zc - hw - 0.3, xf + 0.6, 0.15, zc + hw + 0.3, { s: 0.5 });
  K.box('stone', xw, 0.15, zc - hw - 0.15, xf + 0.15, 0.3, zc + hw + 0.15, { s: 0.5 });
  for (const s of [-1, 1]) {
    const z = zc + s * (hw - 0.45), x = xf - 0.4;
    K.box('stone', x - 0.36, 0.3, z - 0.36, x + 0.36, 0.6, z + 0.36, { s: 0.5 }); K.cyl('stone', x, z, 0.29, 0.6, 3.75, 14, { r1: 0.25 }); K.box('stone', x - 0.36, 3.75, z - 0.36, x + 0.36, 4.0, z + 0.36, { s: 0.5 });
    K.box('stone', xw, 0.3, zc + s * hw - (s > 0 ? 0.55 : 0), xw + 0.55, 4.0, zc + s * hw + (s < 0 ? 0.55 : 0), { s: 0.5 }); // antae at the wall
  }
  K.box('stone', xw, 0.15, zc - 1.35, xw + 0.12, 3.75, zc + 1.35, { s: 0.5 }); // door surround slab (the door op is cut in the wall behind)
  // entablature (frieze with inscription), pediment, block above
  K.box('stone', xw, 4.0, zc - hw, xf, 4.85, zc + hw, { s: 0.5 });
  if (text) { const B = K.b('inscr'); B.q([xf + 0.01, 4.15, zc + hw - 0.3], [xf + 0.01, 4.15, zc - hw + 0.3], [xf + 0.01, 4.72, zc - hw + 0.3], [xf + 0.01, 4.72, zc + hw - 0.3], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  K.box('stone', xw, 4.85, zc - hw - 0.12, xf + 0.12, 5.05, zc + hw + 0.12, { s: 0.5 }); // cornice
  const B = K.b('stone'), yA = 5.05, yT = 6.0, z0 = zc - hw - 0.12, z1 = zc + hw + 0.12, X1 = xf + 0.12;
  B.tri([X1, yA, z0], [X1, yA, z1], [X1, yT, zc], [0, 0], [1, 0], [0.5, 0.5]);
  B.q([xw, yA, z0], [X1, yA, z0], [X1, yT, zc], [xw, yT, zc]); B.q([X1, yA, z1], [xw, yA, z1], [xw, yT, zc], [X1, yT, zc]);
  K.box('stone', xw, 5.05, zc - hw + 0.15, xw + 1.0, 6.75, zc + hw - 0.15, { s: 0.5 }); // block above the pediment (balcony base)
}

// west porch: columns, entablature, balustraded balcony; tall arched window above (op cut by facade())
function porchWest(K, zc) {
  const xw = -106.15, xf = xw - 1.6, hw = 1.9;
  K.box('stone', xf - 0.5, 0, zc - hw - 0.3, xw, 0.15, zc + hw + 0.3, { s: 0.5 });
  for (const s of [-1, 1]) { const z = zc + s * (hw - 0.4), x = xf + 0.35; K.box('stone', x - 0.33, 0.15, z - 0.33, x + 0.33, 0.45, z + 0.33); K.cyl('stone', x, z, 0.26, 0.45, 3.7, 14, { r1: 0.23 }); K.box('stone', x - 0.33, 3.7, z - 0.33, x + 0.33, 3.95, z + 0.33); }
  K.box('stone', xf, 3.95, zc - hw, xw, 4.6, zc + hw, { s: 0.5 });
  K.box('stone', xf - 0.12, 4.6, zc - hw - 0.12, xw, 4.8, zc + hw + 0.12, { s: 0.5 });
  // balcony: plinth, balusters, rail
  K.box('stone', xf, 4.8, zc - hw, xf + 0.2, 4.95, zc + hw);
  for (let z = zc - hw + 0.2; z <= zc + hw - 0.2; z += 0.28) K.cyl('stone', xf + 0.1, z, 0.07, 4.95, 5.65, 6, { caps: false });
  K.box('stone', xf - 0.03, 5.65, zc - hw, xf + 0.23, 5.8, zc + hw);
  for (const z of [zc - hw, zc + hw]) K.box('stone', xf, 4.8, z - (z > zc ? 0.2 : 0), xw, 5.8, z + (z > zc ? 0 : 0.2));
  // arched head over the tall window: stone arch ring + glass fan (semicircle r 1.0 springing at 9.6)
  const r = 1.0, yS = 9.6, n = 10, xg = xw - 0.02, G = K.b('glass');
  for (let i = 0; i < n; i++) {
    const a0 = (Math.PI * i) / n, a1 = (Math.PI * (i + 1)) / n, p = (a, rr) => [zc + Math.cos(a) * rr, yS + Math.sin(a) * rr];
    const [z0, y0] = p(a0, r), [z1, y1] = p(a1, r), [z2, y2] = p(a1, r + 0.35), [z3, y3] = p(a0, r + 0.35);
    G.tri([xg + 0.25, yS, zc], [xg + 0.25, y0, z0], [xg + 0.25, y1, z1], [0, 0], [0, 0], [0, 0]);
    K.b('stone').q([xg - 0.04, y0, z0], [xg - 0.04, y1, z1], [xg - 0.04, y2, z2], [xg - 0.04, y3, z3]);
  }
  K.box('brick', xg - 0.0, yS, zc - r, xg + 0.25, yS + r, zc + r, { skip: ['nx'] }); // backing behind the fan (glass sits 0.25 in)
  K.box('stone', xg - 0.12, yS + r + 0.05, zc - 0.22, xg + 0.02, yS + r + 0.6, zc + 0.22); // keystone
  for (const s of [-1, 1]) K.box('stone', xg - 0.06, 5.3, zc + s * 1.0 - (s > 0 ? 0 : 0.35), xg + 0.02, yS, zc + s * 1.0 + (s > 0 ? 0.35 : 0)); // jamb surround
}

function nearKit(M) {
  const K = new Kit(M), SB = 1 / 1.74, SVB = 1 / 0.87;
  const E = wallEdges(FP);
  for (const e of E) {
    const f = facade(e);
    K.wall(e.a, e.b, { y0: 0, y1: Y_CR1, ops: f.ops, mat: 'brick', su: SB, sv: SVB, normal: e.n });
    // 2-storey limestone pilasters at the pavilion corners (belt course to frieze), wrapping the corner
    const [nx, nz] = e.n, ax = (e.a[0] + e.b[0]) / 2;
    if ((nx > 0.9 && ax > -85) || (Math.abs(nz) > 0.9 && e.L > 20)) for (const u of [0.4, e.L - 0.4]) along(K, e, 'stone', u, 1.0, Y_BELT1, Y_FR0, 0, 0.12);
    // corbels (stone brackets under the frieze) on the piers between windows, dentils all along
    const cs = [...f.cs].sort((a, b) => a - b);
    for (let i = 0; i + 1 < cs.length; i++) { const u = (cs[i] + cs[i + 1]) / 2; along(K, e, 'stone', u, 0.5, Y_FR0 - 0.45, Y_FR0 + 0.3, 0, 0.16); }
    if (e.L > 1.2) for (let u = 0.25; u < e.L - 0.15; u += 0.32) along(K, e, 'stone', u, 0.13, Y_DEN0, Y_DEN1, 0.05, 0.17);
  }
  // limestone base, belt course, frieze, crown moulding
  K.band('rough', FP, 0, Y_BASE, 0.09, { s: 0.6, bottom: false });
  K.band('stone', FP, Y_BASE - 0.12, Y_BASE + 0.02, 0.13, { s: 0.5 });
  K.band('stone', FP, Y_BELT0, Y_BELT1, 0.1, { s: 0.5 });
  K.band('stone', FP, Y_FR0, Y_DEN0, 0.05, { s: 0.5 });
  K.band('stone', FP, Y_DEN1, Y_DEN1 + 0.14, 0.22, { s: 0.5 });
  K.band('stone', FP, Y_DEN1 + 0.14, Y_CR1, 0.32, { s: 0.5 });
  // roofs: pavilion hips (E-W ridges), centre hip with a flat deck
  const ro = { oh: OH, fascia: 'soffit', fh: 0.25, soffit: 'soffit', s: 1 / 2.4 };
  for (const [x0, z0, x1, z1] of [PAV_N, PAV_S]) K.hipRect('tile', x0, z0, x1, z1, Y_EAVE, SLOPE, ro);
  K.hipRect('tile', CEN[0], CEN[1] - 2.0, CEN[2], CEN[3] + 2.0, Y_EAVE, SLOPE, { ...ro, ridgeMax: Y_DECK });
  const run = (Y_DECK - Y_EAVE) / SLOPE, DX0 = CEN[0] - OH + run, DX1 = CEN[2] + OH - run, DZ0 = CEN[1] - 2.0 - OH + run, DZ1 = CEN[3] + 2.0 + OH - run;
  K.box('deck', DX0 - 0.05, Y_DECK - 0.02, DZ0 - 0.05, DX1 + 0.05, Y_DECK + 0.04, DZ1 + 0.05, { skip: ['bottom'] });
  K.band('copper', [[DX0, DZ0], [DX1, DZ0], [DX1, DZ1], [DX0, DZ1]], Y_DECK - 0.05, Y_DECK + 0.15, 0.08, { bottom: false });
  for (const z of [152.5, 160.5, 168.5]) K.box('sky', (DX0 + DX1) / 2 - 1.6, Y_DECK, z, (DX0 + DX1) / 2 + 1.6, Y_DECK + 0.55, z + 4.4);
  for (const [x, z] of [[-95.5, 157.8], [-98.5, 165.2], [-94.5, 173.0], [-99.6, 174.4]]) K.cyl('dark', x, z, 0.22, Y_DECK, Y_DECK + 0.9, 8);
  // copper gutters along every eave (at the fascia) and downspouts at the re-entrant and pavilion corners
  for (const [x0, z0, x1, z1] of [PAV_N, PAV_S, [CEN[0], CEN[1] - 2.0, CEN[2], CEN[3] + 2.0]]) K.band('copper', [[x0 - OH, z0 - OH], [x1 + OH, z0 - OH], [x1 + OH, z1 + OH], [x0 - OH, z1 + OH]], Y_EAVE - 0.38, Y_EAVE - 0.18, 0.12, { s: 1 });
  for (const [x, z] of [[-86.55, 150.85], [-86.0, 178.25], [-83.75, 137.45], [-83.1, 191.4], [-110.15, 137.85], [-108.95, 191.9], [-108.45, 151.25], [-107.65, 172.6]]) K.cyl('copper', x, z, 0.09, 0.2, Y_EAVE - 0.25, 8, { caps: false });
  // porches
  for (const p of PORCH_E) porchEast(K, p.zc, p.text);
  porchWest(K, PORCH_W.zc);
  // foundation planting along the east side (mulch bed + low shrubs), as in the photos
  for (const [z0, z1] of [[155.0, 173.9]]) { K.box('mulch', XE, 0, z0, XE + 1.6, 0.06, z1, { skip: ['bottom'] }); for (let z = z0 + 0.6; z < z1; z += 1.25) K.cyl('shrub', XE + 0.8, z, 0.55, 0.05, 0.95, 8, { r1: 0.3 }); }
  for (const [x0, z0, x1, z1] of [[-83.5, 179.5, -81.9, 190.8], [-84.1, 138.0, -82.5, 149.6]]) { K.box('mulch', x0, 0, z0, x1, 0.06, z1, { skip: ['bottom'] }); for (let z = z0 + 0.6; z < z1; z += 1.3) K.cyl('shrub', (x0 + x1) / 2, z, 0.5, 0.05, 0.85, 8, { r1: 0.28 }); }
  // street-front sidewalk (east) and paving across the centre recess, with a row of inverted-U bike racks
  K.box('walk', -81.9, 0, 135.0, -78.6, 0.07, 194.0, { skip: ['bottom'], s: 0.4 });
  K.box('walk', XE + 1.6, 0, 150.9, -81.9, 0.07, 178.4, { skip: ['bottom'], s: 0.4 });
  for (let z = 158.0; z <= 171.0; z += 1.0) {
    for (const x of [-83.45, -82.55]) K.cyl('rack', x, z, 0.03, 0.07, 0.84, 6, { caps: false });
    K.box('rack', -83.48, 0.82, z - 0.03, -82.52, 0.88, z + 0.03);
  }
  return K;
}

function farKit(M) {
  const K = new Kit(M), s = 1 / 3.4;
  K.ringWalls('far', FP, 0, Y_CR1, s);
  K.band('farStone', FP, 0, Y_BASE, 0.05, { top: false, bottom: false });
  K.band('farStone', FP, Y_FR0, Y_CR1, 0.2, { top: false, bottom: false });
  for (const [x0, z0, x1, z1] of [PAV_N, PAV_S]) K.hipRect('farRoof', x0, z0, x1, z1, Y_EAVE, SLOPE, { oh: OH });
  K.hipRect('farRoof', CEN[0], CEN[1] - 2.0, CEN[2], CEN[3] + 2.0, Y_EAVE, SLOPE, { oh: OH, ridgeMax: Y_DECK });
  return K;
}

function solids() {
  const S = [FP.map((p) => [...p])];
  for (const p of PORCH_E) for (const s of [-1, 1]) { const z = p.zc + s * (PORCH_HW - 0.45), x = XE + PORCH_D - 0.4; S.push([[x - 0.36, z - 0.36], [x + 0.36, z - 0.36], [x + 0.36, z + 0.36], [x - 0.36, z + 0.36]]); }
  for (const s of [-1, 1]) { const z = PORCH_W.zc + s * 1.5, x = -106.15 - 1.6 + 0.35; S.push([[x - 0.33, z - 0.33], [x + 0.33, z - 0.33], [x + 0.33, z + 0.33], [x - 0.33, z + 0.33]]); }
  return S;
}

export async function build(G = {}, zone) {
  void G; void zone;
  const M = mats();
  const near = nearKit(M).group('recitation-near'), far = farKit(M).group('recitation-far');
  const { root } = lodRoot(ID, near, far, C, FAR);
  const group = new Group(); group.name = ID; group.add(root);
  const stats = { tris: near.userData.tris, draws: near.userData.draws, trisFar: far.userData.tris, drawsFar: far.userData.draws };
  group.userData.stats = stats;
  return { id: ID, group, solids: solids(), stats, update() {} };
}
