// Windsor Halls, north group: Everett B. Vawter Hall (1951, apex north on 3rd Street), Martha E. and Eugene K. Warren Hall (1951, apex south on the
// circle drive) and Windsor Dining Court (2005) between them, with its entry pavilion, the "WINDSOR DINING" iron arch and ramped walk, the loading
// dock and the east courtyard. Wood, Shealy and Duhme are their own modules (wood.js, shealy.js, duhme.js); this module replaces the OSM
// "Windsor Halls" massing way/128488698 and carries solids for Vawter, Warren and the dining court only.
// build(G, zone) -> contract object. Shared Tudor kit: lib/alt-dorms-w-tudor.js; site kit: lib/alt-dorms-w-site.js (team dorms-w).
// Read from reference/alt/windsor/ (street-pavilion-oriel-broad-steps-*, warren-south-apex-*, warren-apex-pavilion-and-wing-dormers-*,
// windsor-dining-arch-*, windsor-dining-entrance-arch-walk, windsor-dining-court-roof-parapet-night, probably-vawter-NW-wing-*), Purdue GIS
// footprints (gis.vawt, gis.warn, gis.wdc) and USGS 3DEP LiDAR:
//  - Vawter: eave 12.3 / ridge 18.3 m, pavilion gable top 19.2 m; apex pavilion with three louvred lights in the gable, the limestone oriel on a
//    deep corbel and a broad two-flight stair with concrete cheeks down to 3rd Street (OSM steps z 1-4 and 9-12).
//  - Warren: eave 11.7 / ridge 17.6 m, top 18.5 m; two louvres and a carved niche in the gable, a copper-roofed ground bay on the west wing.
//  - Dining court: one storey, flat roof (LiDAR 2.6-2.9 m; 4.0 m parapet along the east courtyard), limestone band and coping, brick piers.
//    A pitched dining hall (x -596..-566, z 49.8..61.1; eave ~5.0, ridge 10.4 m) shows its coped gable to the east courtyard; its middle
//    (x -588..-580) is cut down to a flat glazed skylight at 7.4 m (LiDAR). The west face has the recessed loading dock (GIS) on the service
//    drive. Glazing pattern, dock doors and the courtyard entrance are not photographed (gap): designed to match the 2005 parapet photo.
//  - Main entrance: the brick entry pavilion on Vawter's west wing (GIS protrusion, 5.5 x 4.7 m), hipped shingle roof, open porch with a brick
//    Tudor arch, reached by a ramped walk between the wing and a brick parapet with stone-capped piers, under the iron arch on brick piers.
// Interior (dorms-north, 2026-12-06): the dining court's ground floor is enterable through the open courtyard door (lib/windsor-interior.js:
//   entrance lobby, nave, aisles, servery). Edits here are marked "interior:": the windows on the dining faces are recorded (`wins`) so the
//   interior walls are cut to match, the courtyard door is open, the flat roof membrane is notched out over the nave (the hall's own
//   ceiling shows instead) with a stone cap on the frontispiece box, the inner skylight gables stop at the skylight (they hung into the
//   nave), and the dining court's single solid (dRing) is replaced by the unmodelled kitchen / back-of-house volumes, roof volumes and the
//   interior's colliders (dRing stays as a cover).
//   Also (2026-12-06): Vawter's apex lobby behind the open 3rd Street entry and courtyard doors (hall openDoors) and a vestibule
//   behind the entry pavilion's porch (its glazed leaves open, the arched transom kept); vRing and PAV are replaced by vawterShell.
import { DoubleSide, Vector3 } from 'three';
import { std } from './lib/common.js';
import { canvasTex } from './lib/g7-extras-kit.js';
import { kit, pbr } from './lib/g5-farwest-kit.js';
import { tudor, tudorMats, brickTex, slate } from './lib/alt-dorms-w-tudor.js';
import { windsorSite, siteMats } from './lib/alt-dorms-w-site.js';
import data from './data/alt-dorms-w.json';
import { leafyShrubs } from './lib/alt-dorms-w-fh.js';
import { windsorInterior, vawterShell } from './lib/windsor-interior.js';

function archTex() { // cut-iron arch band: inner and outer flat bars, serif capitals between them, transparent elsewhere (windsor-dining-arch-sign-lantern)
  return canvasTex(2048, 160, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = '#fff';
    g.fillRect(0, 0, w, 18); g.fillRect(0, h - 18, w, 18);
    g.font = 'bold 104px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const t = 'WINDSOR DINING', u0 = 0.17, u1 = 0.83;
    for (let i = 0; i < t.length; i++) { if (t[i] === ' ') continue; g.fillText(t[i], w * (u0 + ((u1 - u0) * i) / (t.length - 1)), h / 2 + 6); }
    for (let i = 0; i <= 24; i++) g.fillRect(w * (i / 24) - 3, 0, 6, 26); // rivets/ties along the inner bar
  }, { repeat: false });
}

const PAV = [[-588.59, 28.82], [-591.92, 25.51], [-595.77, 29.41], [-592.45, 32.72]]; // GIS: entry pavilion on Vawter's west wing
// The graded pad the halls stand on (terrain within 0.15 m of the module lift; probed 2026-12-06). Off it the ground falls 0.5-1.4 m to
// 3rd Street and the Krach plaza (north, west) and rises 0.2-0.3 m east of x -527, so site work drawn flat at the lift would float or sink:
// OSM walks off the pad are left to roads.js (on the terrain), the 3rd Street lamps and rack and the off-pad trees are set on the terrain in afterLift.
const ON_PAD = (x, z) => x > -612 && x < -527 && z > 8 && z < 100;
const DROP = new Set([PAV[1].join(','), PAV[2].join(',')]);
const YARD = [[-631, 46], [-611.3, 46], [-611.3, 61], [-631, 57]], DUMP = [[-625.6, 47.4], [-629.4, 47.4]];
const inYard = (x, z) => x >= -631.01 && x <= -611.29 && z >= 45.99 && z <= 57.01 + ((x + 631) * 4) / 19.7;
// fill a polygon as grid cells (cell x cell m, each clipped to the ring) so a vertex-by-vertex drape can follow the terrain; world UVs
// (fillPoly), so the cells tile seamlessly
const clipBox = (ring, x0, z0, x1, z1) => {
  let P = ring;
  for (const [ax, lim, lo] of [[0, x0, true], [0, x1, false], [1, z0, true], [1, z1, false]]) {
    const out = [], ins = (p) => (lo ? p[ax] >= lim : p[ax] <= lim);
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], ia = ins(a); if (ia) out.push(a); if (ia !== ins(b)) { const t = (lim - a[ax]) / (b[ax] - a[ax]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
    if ((P = out).length < 3) return null;
  }
  return P;
};
const gridFill = (K, buf, ring, y, s, c) => {
  const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), X0 = Math.min(...xs), X1 = Math.max(...xs), Z0 = Math.min(...zs), Z1 = Math.max(...zs);
  for (let x = X0; x < X1 - 1e-6; x += c) for (let z = Z0; z < Z1 - 1e-6; z += c) { const p = clipBox(ring, x, z, Math.min(x + c, X1), Math.min(z + c, Z1)); if (p) K.fillPoly(buf, p, y, s); }
};

export async function build() {
  const K = kit('windsor', tudorMats({
    ...siteMats(),
    roof: slate({ color: 0xc6baa8, rough: 0.88, ns: 0.7 }), // 1951 halls: darker grey (street-pavilion, warren-south-apex photos)
    shingle: pbr('roofingtiles003', { color: 0xb4a898, rough: 0.9, ns: 0.6 }), // weathered cedar-look shingles on the entry pavilion
    brick2: std({ map: brickTex(61, [148, 86, 56]), roughness: 0.92 }), // 2005 dining court: lighter, more orange variegated brick
    copper: std({ color: 0x6f8f72, roughness: 0.6, metalness: 0.35 }),
    arch: std({ map: archTex(), color: 0x1d1e20, alphaTest: 0.5, side: DoubleSide, roughness: 0.5, metalness: 0.6 }),
    skylight: std({ color: 0x5c6d78, roughness: 0.15, metalness: 0.6 }),
  }, { brick: [118, 54, 40], seed: 51 }), { FAR: 250 }); leafyShrubs(K);
  const T = tudor(K), { B, F } = K, { SU, SV } = T;

  // ---------------------------------------------------------------- the two halls
  const vRing = data.gis.vawt.ring.filter((p) => !DROP.has(p.join(',')));
  const wRing = data.gis.warn.ring, dRing = data.gis.wdc.ring;
  const hv = T.hall({
    ring: vRing, pts: [[-593.67, 43.64], [-569.77, 19.68], [-558.38, 19.62], [-534.09, 43.8]], w: [12.41, 13.35, 12.99],
    eave: 12.3, ridge: 18.3, seed: 51, backDoor: true, openDoors: true, // interior: apex lobby behind the entry and courtyard doors
    entry: { side: 'convex', style: 'oriel', gable: 'louvre3', top: 19.2, steps: 'broad', dy: 1.35, n1: 5, t1: 0.42, landing: 0.6, landLen: 6.5, n2: 4, t2: 0.42, foot: 3, footRise: 0.2 }, // interior: foot treads (street falls ~0.7 m below the lift)
    chims: [[-584.0, 32.6], [-541.6, 31.0], [-557.7, 16.1, 0, 1.3]],
  });
  const hw = T.hall({
    ring: wRing, pts: [[-593.14, 66.97], [-568.84, 91.12], [-558.03, 91.06], [-533.99, 66.64]], w: [13, 13.33, 12.99],
    eave: 11.7, ridge: 17.6, seed: 52, backDoor: true,
    entry: { side: 'convex', style: 'oriel', gable: 'pairHigh', tiers: 3, shoulders: true, shrubs: true, top: 18.5 },
    chims: [[-542.2, 79.8], [-584.2, 79.1], [-556.5, 94.6, 0, 1.3]],
    bays: [{ seg: 0, d: 6, roof: 'copper' }],
  });

  // ---------------------------------------------------------------- dining court
  const ringD = (x, z, rg) => { let m = 1e9; for (let i = 0; i < rg.length; i++) { const a = rg[i], b = rg[(i + 1) % rg.length], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return m; };
  const shared = (f) => { const m = f.P(f.L / 2, 0, 0); return ringD(m[0], m[2], vRing) < 0.4 || ringD(m[0], m[2], wRing) < 0.4 || ringD(m[0], m[2], data.gis.wood.ring) < 0.9; };
  const RY = 2.5, PT = 3.05, PE = 4.0; // roof, parapet top, east-court parapet top (LiDAR)
  const HE = 5.0, HR = 10.4, HZ0 = 49.76, HZ1 = 61.05, HX0 = -596, HX1 = -566.2, SKY = [-588, -580], SKYY = 7.4; // dining hall (LiDAR)
  const band = (f, s0, s1, top) => { K.blk(B.stone, f, s0 - 0.02, top - 0.95, s1 + 0.02, top - 0.75, 0, 0.05); K.blk(B.stone, f, s0 - 0.04, top - 0.02, s1 + 0.04, top + 0.12, -0.32, 0.07); K.blk(B.stone, f, s0 - 0.02, -0.3, s1 + 0.02, 0.35, 0, 0.05); };
  const pier = (f, s, top) => { K.blk(B.brick2, f, s - 0.3, -0.3, s + 0.3, top + 0.35, 0, 0.2, SU, SV); K.blk(B.stone, f, s - 0.36, top + 0.35, s + 0.36, top + 0.5, -0.04, 0.26); };
  const wins = []; // interior: every dining-face window, for windsor-interior.js
  const dwin = (f, fk, c, y0, w, h) => { wins.push({ f, c, y0, w, h }); return fk.win(c, y0, w, h, 2, { tr: 0.78, blinds: 0.15 }); };
  let dock = null, front = null;
  for (const f of K.ringFaces(dRing, 0.05)) {
    if (shared(f)) continue;
    const m = f.P(f.L / 2, 0, 0), L = f.L, east = m[0] > -568, inGable = east && m[2] > HZ0 - 0.3 && m[2] < HZ1 + 0.3;
    if (Math.abs(m[0] + 609.5) < 0.2 && L > 8) { dock = f; continue; }
    F.farW && K.quad(F.farW, f, 0, -0.5, L, inGable ? 4.3 : east ? PE : PT, 0, 1 / 3.3, 1 / 3.4);
    if (inGable) { // under the hall gable: frontispiece with the courtyard door; flanking walls with one tall window each
      if (m[0] > -565.6 && L > 2) { front = f; continue; }
      const fk = T.faceKit(f); if (L > 3) dwin(f, fk, L / 2, 0.6, 1.45, 2.45); fk.done(-0.3, 4.3); if (L > 2) band(f, 0, L, 4.3); continue;
    }
    const top = east ? PE : PT, fk = T.faceKit(f);
    if (east || m[0] > -606) { // dining room / servery faces: tall stone-dressed windows
      const h = east ? 2.45 : 1.8, n = Math.max(0, Math.floor((L - 1.0) / 2.7)), st = L / 2 - ((n - 1) * 2.7) / 2;
      for (let i = 0; i < n; i++) dwin(f, fk, st + i * 2.7, 0.6, 1.45, h);
    } else if (L > 4) fk.holes.push([L / 2 - 0.55, 0, L / 2 + 0.55, 2.2]); // kitchen service door
    fk.done(-0.3, top);
    if (!east && m[0] <= -606 && L > 4) { K.win(f, L / 2 - 0.55, 0, L / 2 + 0.55, 2.2, { dep: 0.12, reveal: B.stone, frame: B.frame, fw: 0, tint: [0.3, 0.32, 0.33], blinds: 0 }); K.quad(B.white, f, L / 2 - 0.5, 0, L / 2 + 0.5, 2.15, -0.1); K.blk(B.steel, f, L / 2 - 0.8, 2.35, L / 2 + 0.8, 2.45, 0, 0.9); }
    band(f, 0, L, top);
    if (L > 7) for (const s of [0.3, L - 0.3]) pier(f, s, top);
    if (east) { K.quad(B.brick2, f, L, PT, 0, top, -0.3, SU, SV); } // back of the raised east parapet, seen from the roof
  }
  // interior: the membrane is notched out over the nave (ring vertices 20..27, the hall's east end and frontispiece, become the hall's
  // west corners), so it no longer lies across the hall at 2.5 m; the frontispiece box gets its own stone cap
  const mRing = [...dRing.slice(0, 20), [-596, 61.05], [-596, 49.76], ...dRing.slice(28)];
  K.flatRoof(mRing, RY, { ph: PT - RY, t: 0.3, cop: 'stone' });
  K.fillPoly(B.stone, [[-566.2, 53.51], [-565.25, 53.51], [-565.25, 57.29], [-566.2, 57.29]], 4.3, 0.5);

  // courtyard frontispiece: limestone bay under the hall gable with a Tudor door, carved panel and crested parapet
  if (front) {
    const f = front, L = f.L, c = L / 2, holes = [[c - 0.8, 0, c + 0.8, 2.6]];
    K.wall(B.stone, f, 0, -0.3, L, 4.3, holes, 0.5, 0.5);
    T.tudorDoor(f, c, 0, 1.6, 2.6, { panel: true, dep: 0.5, open: true }); // interior: open (the vestibule is behind it)
    K.blk(B.stone, f, -0.05, 4.3, L + 0.05, 4.45, -0.4, 0.1); for (let j = 0; j < 4; j++) { const s = 0.15 + j * (L - 0.5) / 3; K.blk(B.stone, f, s, 4.45, s + 0.2, 4.8, -0.35, 0.02); }
    K.blk(B.bronze, f, c - 0.9, 3.05, c + 0.9, 3.5, 0, 0.04); // "WINDSOR DINING COURT" plaque (g: text unreadable at play distance)
    T.lantern(f, c - 1.15, 1.9); T.lantern(f, c + 1.15, 1.9);
  }
  // pitched dining hall: side clerestories over the flat roof, coped east gable with a big traceried window, flat skylight cut in the middle
  const hall = (x0, x1, ends) => K.bar([[x0, (HZ0 + HZ1) / 2], [x1, (HZ0 + HZ1) / 2]], HZ1 - HZ0, HE, HR, { ends: ['none', 'none'], ov: 0.3, roof: 'roof', farWall: 'farW', fsu: 1 / 3.3, fsv: 1 / 3.4, wallFn: (f, y0, y1, inf) => {
    if (inf.side === undefined) return;
    const fk = T.faceKit(f), n = Math.floor((f.L - 0.8) / 2.6), st = f.L / 2 - ((n - 1) * 2.6) / 2;
    for (let i = 0; i < n; i++) fk.win(st + i * 2.6, RY + 0.85, 1.3, 1.15, 2, { transom: false, blinds: 0.05 });
    fk.done(RY, HE); K.blk(B.stone, f, -0.02, HE - 0.25, f.L + 0.02, HE, 0, 0.08);
  } });
  hall(HX0, SKY[0]); hall(SKY[1], HX1);
  // gables: east (courtyard) face and the two inner gables over the skylight; the west end gable over the kitchen roof
  const gFace = (x, nx) => K.face([x, HZ0], [x, HZ1], [nx, 0]);
  { const f = gFace(HX1, 1); T.gable(f, 0, f.L, HE, HR, { finH: 1.3, hp: 0.4 }); K.wall(B.brick2, f, 0, 4.3, f.L, HE, [], SU, SV); // wall between the frontispiece crest and the eave
    const c = f.L / 2; T.flatWin(f, c, 4.85, 3.0, 3.4, 4); for (const y of [6.0, 7.2]) K.blk(B.stone, f, c - 1.5, y - 0.06, c + 1.5, y + 0.06, -0.02, 0.08);
    for (const s of [0.3, f.L - 0.3]) { K.blk(B.brick2, f, s - 0.35, -0.3, s + 0.35, HE + 0.2, 0, 0.3, SU, SV); K.blk(B.stone, f, s - 0.4, HE + 0.2, s + 0.4, HE + 0.4, -0.05, 0.35); } }
  { const f = gFace(HX0, -1); T.gable(f, 0, f.L, HE, HR, { finH: 1.0 }); K.wall(B.brick2, f, 0, RY, f.L, HE, [], SU, SV); T.flatWin(f, f.L / 2, HE + 0.6, 1.6, 2.0, 2); }
  // interior: the inner gables span only the skylight's flat top (half-width 3.136 m at SKYY), not down to the eaves inside the hall
  for (const [x, nx] of [[SKY[0], 1], [SKY[1], -1]]) { const f = gFace(x, nx); T.gable(f, f.L / 2 - 3.136, f.L / 2 + 3.136, SKYY, HR, { finH: 0.8, kneel: false }); }
  { // skylight bay: short pitched planes from the eaves up to 7.4 m, glazed flat top, side walls carry on the clerestory
    const z0 = HZ0, z1 = HZ1, zm = (z0 + z1) / 2, hwid = (z1 - z0) / 2, k = (HR - HE) / hwid, zs = (SKYY - HE) / k, x0 = SKY[0], x1 = SKY[1];
    for (const sd of [-1, 1]) { const ze = zm + sd * (hwid + 0.3), zt = zm + sd * (hwid - zs), ye = HE - 0.3 * k; T.qUp(B.roof, [x0, ye, ze], [x1, ye, ze], [x1, SKYY, zt], [x0, SKYY, zt]); T.qUp(F.roof, [x0, ye, ze], [x1, ye, ze], [x1, SKYY, zt], [x0, SKYY, zt]); }
    const zt0 = zm - (hwid - zs), zt1 = zm + (hwid - zs);
    K.fillPoly(B.skylight, [[x0, zt0], [x1, zt0], [x1, zt1], [x0, zt1]], SKYY, 0.5); K.fillPoly(F.roof, [[x0, zt0], [x1, zt0], [x1, zt1], [x0, zt1]], SKYY, 0.5);
    for (let i = 0; i <= 6; i++) { const x = x0 + ((x1 - x0) * i) / 6; K.box(B.iron, x - 0.04, SKYY, zt0, x + 0.04, SKYY + 0.08, zt1); }
    for (const z of [z0, z1]) { const f = K.face([x0, z], [x1, z], [0, z > zm ? 1 : -1]), fk = T.faceKit(f); for (const s of [2, 4, 6]) fk.win(s, RY + 0.85, 1.3, 1.15, 2, { transom: false, blinds: 0.05 }); fk.done(RY, HE); K.blk(B.stone, f, -0.02, HE - 0.25, f.L + 0.02, HE, 0, 0.08); }
  }

  // ---------------------------------------------------------------- loading dock (west face, GIS recess) and service yard
  if (dock) {
    const f = dock, L = f.L, doors = [[2.2, 5.2], [6.0, 9.0]];
    K.wall(B.brick2, f, 0, -0.3, L, PT, doors.map(([a, b]) => [a, 0, b, 2.9]), SU, SV); band(f, 0, L, PT);
    for (const [a, b] of doors) {
      K.win(f, a, 0, b, 2.9, { dep: 0.2, reveal: B.conc, fw: 0, blinds: 0, tint: [0.4, 0.4, 0.4] });
      for (let y = 0; y < 2.9; y += 0.3) K.quad(B.white, f, a, y, b, y + 0.27, -0.17); // ribbed overhead door
      for (const s of [a + 0.3, b - 0.3]) K.blk(B.dark, f, s - 0.15, 0.15, s + 0.15, 0.6, 0, 0.12); // rubber bumpers
      K.blk(B.yel, f, a - 0.25, 0, a - 0.1, 2.9, 0, 0.12); K.blk(B.yel, f, b + 0.1, 0, b + 0.25, 2.9, 0, 0.12); // bollard guards
      const p = f.P((a + b) / 2, 0, 0.25); K.cyl(B.iron, p[0], p[2], 0.05, 2.95, 3.0, 6); // dock light
    }
    // steel canopy over the dock apron (cantilevered, tie rods), concrete apron with yellow edge
    const cv = [f.P(-0.2, 0, 0), f.P(L + 0.2, 0, 0), f.P(L + 0.2, 0, 6.0), f.P(-0.2, 0, 6.0)].map((p) => [p[0], p[2]]);
    K.prism(B.coping, cv, 3.05, 3.3, 1, 1, { bottom: true });
    for (const s of [0.4, L / 2, L - 0.4]) { const a = f.P(s, 0, 0), b = f.P(s, 0, 5.8); K.obox(B.iron, (a[0] + b[0]) / 2, (a[2] + b[2]) / 2, Math.atan2(b[2] - a[2], b[0] - a[0]), 2.9, 0.02, 3.3 + 0.0, 3.36); }
    K.fillPoly(B.conc, [f.P(0, 0, 0), f.P(L, 0, 0), f.P(L, 0, 4), f.P(0, 0, 4)].map((p) => [p[0], p[2]]), 0.06, 0.3);
  }
  // service yard: west of x -617 the terrain falls 1.3 m off the pad to the service drive (probed -1.0..-1.3), so the yard is laid as
  // a 1 m grid and draped onto the terrain in afterLift; the dumpsters stand on the low, level part (they were at -622 / -626.2, on the slope)
  gridFill(K, B.asph, YARD, 0.045, 0.3, 1);
  for (const [x, z, a] of DUMP.map(([x, z]) => [x, z, 0])) { K.obox(B.copper, x, z, a, 0.95, 0.75, 0.15, 1.45); K.obox(B.dark, x, z, a, 1.0, 0.8, 1.45, 1.55); for (const u of [-0.7, 0.7]) K.cyl(B.dark, x + u, z + 0.6, 0.08, 0, 0.15, 6); } // dumpsters
  { // self-contained trash compactor against the SW face: green body on skids, dark hopper and ram housing, ribs
    K.box(B.dark, -619.6, 0, 60.4, -614.4, 0.15, 62.5, 0.5); K.box(B.copper, -619.4, 0.15, 60.5, -615.2, 2.0, 62.4, 0.5); K.box(B.dark, -615.2, 0.15, 60.7, -614.0, 1.6, 62.2, 0.5);
    for (let x = -619.0; x < -615.4; x += 0.9) K.box(B.copper, x, 0.15, 60.42, x + 0.12, 2.0, 62.48, 0.5);
    K.box(B.steel, -615.0, 1.6, 60.9, -613.9, 2.4, 62.0, 0.5); }

  // ---------------------------------------------------------------- entry pavilion, ramped walk and the "WINDSOR DINING" arch
  const [A, Bp, , D] = PAV, nrm = (v) => { const l = Math.hypot(v[0], v[1]); return [v[0] / l, v[1] / l]; };
  const n = nrm([Bp[0] - A[0], Bp[1] - A[1]]), u = nrm([A[0] - D[0], A[1] - D[1]]); // n: out from the wing (NW); u: along the wing toward 3rd St (NE)
  const Wp = (U, o) => [A[0] + u[0] * U + n[0] * o, A[1] + u[1] * U + n[1] * o];
  const PW = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]), PL = Math.hypot(D[0] - A[0], D[1] - A[1]), PE2 = 3.2, PR = 5.5;
  { // hipped pavilion, ridge along the wing; NE end = open porch facing the walk, NW side and SW end = leaded windows, SE side against the hall
    const oOf = (p) => (p[0] - A[0]) * n[0] + (p[2] - A[1]) * n[1];
    const side = (f) => { const fk = T.faceKit(f); fk.win(f.L / 2, 0.9, 1.5, 1.7, 2); fk.done(-0.3, PE2); K.blk(B.stone, f, -0.02, PE2 - 0.25, f.L + 0.02, PE2, 0, 0.08); K.blk(B.stone, f, -0.02, 0.0, f.L + 0.02, 0.4, 0, 0.05); };
    K.bar([Wp(0, PW / 2), Wp(-PL, PW / 2)], PW, PE2, PR, { ends: ['hip', 'hip'], ov: 0.45, roof: 'shingle', farWall: 'farW', fsu: 1 / 3.3, fsv: 1 / 3.4, wallFn: (f, y0, y1, inf) => {
      if (inf.end === 1) return side(f);
      if (inf.side !== undefined) { if (oOf(f.P(f.L / 2, 0, 0)) < 0.5) return; return side(f); }
      // NE end: open porch, brick Tudor arch and glazed doors at the back
      const L = f.L, s0 = 0.75, s1 = L - 0.75, dep = 1.1;
      K.wall(B.brick, f, 0, -0.3, L, PE2, [[s0, 0, s1, 2.55]], SU, SV);
      K.win(f, s0, 0, s1, 2.55, { dep, reveal: B.brick, fw: 0, cols: 0, blinds: 0, tint: [0.05, 0.05, 0.05] }); // interior: cols 0 (its back pane hid the doorway)
      K.blk(B.stone, f, s0 - 0.1, 2.55, s1 + 0.1, 2.8, -0.02, 0.1); K.blk(B.stone, f, -0.02, PE2 - 0.25, L + 0.02, PE2, 0, 0.08);
      const g = K.face((([x, , z]) => [x, z])(f.P(s1, 0, -dep)), (([x, , z]) => [x, z])(f.P(s0, 0, -dep)), f.n), c = g.L / 2, w = 2.0, ys = 2.0;
      K.wall(B.brick, g, 0, 0, g.L, 2.55, [[c - w / 2, 0, c + w / 2, 2.4]], SU, SV);
      // interior: the glazed leaves are open (drawn swung back in windsor-interior.js); the fixed arched transom stays glazed
      K.win(g, c - w / 2, ys, c + w / 2, 2.4, { dep: 0.08, reveal: B.brick, frame: B.frame, fw: 0.06, cols: 2, tint: [0.22, 0.25, 0.27], blinds: 0 });
      K.win(g, c - w / 2, 0, c + w / 2, ys, { dep: 0.08, reveal: B.brick, fw: 0, cols: 0, blinds: 0 });
      for (let i = 0; i < 7; i++) { const t0 = (i / 7) * Math.PI, t1 = ((i + 1) / 7) * Math.PI; T.triS(B.brick, g, [c + (w / 2 + 0.25) * Math.cos(t0), ys + 0.55 * Math.sin(t0)], [c + (w / 2) * Math.cos(t0), ys + 0.4 * Math.sin(t0)], [c + (w / 2) * Math.cos(t1), ys + 0.4 * Math.sin(t1)], 0.01, SU, SV); }
      K.fillPoly(B.conc, [f.P(s0, 0, 0), f.P(s1, 0, 0), f.P(s1, 0, -dep), f.P(s0, 0, -dep)].map((p) => [p[0], p[2]]), 0.03, 0.3);
      T.lantern(f, s0 - 0.35, 2.0);
    } });
  }
  { // ramped walk U 0..13 between the wing and a low brick parapet (o 3.3-3.6) with stone-capped piers and iron panels
    const U0 = 0, U1 = 13.5, o0 = 0.5, o1 = 3.3, o2 = 3.65, wq = (p) => [p[0], p[1]];
    K.fillPoly(B.conc, [Wp(U0, o0), Wp(U1, o0), Wp(U1, o1), Wp(U0, o1)].map(wq), 0.07, 0.3);
    K.fillPoly(B.mulch, [Wp(U0, 0), Wp(U1, 0), Wp(U1, o0), Wp(U0, o0)].map(wq), 0.05, 0.5);
    for (let i = 0; i < 6; i++) { const p = Wp(1.5 + i * 2.1, 0.3); K.shrubs([p], 0.32, 0.7); }
    const pf = K.face(Wp(U0, o2), Wp(11.2, o2), n), pb = K.face(Wp(U0, o1), Wp(11.2, o1), [-n[0], -n[1]]);
    for (const f of [pf, pb]) K.wall(B.brick2, f, 0, -0.2, f.L, 0.55, [], SU, SV);
    const cap = [Wp(U0, o1 - 0.05), Wp(11.2, o1 - 0.05), Wp(11.2, o2 + 0.05), Wp(U0, o2 + 0.05)].map(wq); K.prism(B.stone, cap, 0.55, 0.67, 1, 1, { bottom: true });
    const ang = Math.atan2(u[1], u[0]);
    for (let U = 0.3; U <= 11.0; U += 2.2) {
      const p = Wp(U, (o1 + o2) / 2); K.obox(B.stone, p[0], p[1], ang, 0.24, 0.24, 0.55, 1.0); K.obox(B.stone, p[0], p[1], ang, 0.3, 0.3, 1.0, 1.12); // cast-stone post
      K.cyl(B.stone, p[0], p[1], 0.4, 1.12, 1.5, 4, 0.03); // pyramidal finial cap (windsor-dining-arch)
      if (U + 2.2 <= 11.1) { const a = Wp(U + 0.3, (o1 + o2) / 2), b = Wp(U + 1.9, (o1 + o2) / 2); T.handrail([[a[0], 0.67, a[1]], [b[0], 0.67, b[1]]], 0.32); }
    }
    // the arch: brick piers with limestone caps and lanterns either side of the walk at U = 12, semicircular lettered iron band
    const UA = 12.0, pierAt = [0.15, 3.65], R0 = 1.75, yS = 3.05;
    for (const o of pierAt) {
      const p = Wp(UA, o); K.obox(B.brick2, p[0], p[1], ang, 0.36, 0.36, 0, 1.95); K.obox(B.stone, p[0], p[1], ang, 0.41, 0.41, 1.95, 2.07); K.obox(B.stone, p[0], p[1], ang, 0.38, 0.38, 2.07, 2.8); // limestone cap block
      K.obox(B.stone, p[0], p[1], ang, 0.43, 0.43, 2.8, 2.9); K.obox(B.stone, p[0], p[1], ang, 0.33, 0.33, 2.9, 3.0); K.obox(B.iron, p[0], p[1], ang, 0.12, 0.2, 3.0, 3.38); // iron springing shoe
      const q = Wp(UA + 0.48, o); K.obox(B.iron, q[0], q[1], ang, 0.13, 0.17, 1.55, 2.25); K.obox(B.lampglass, q[0], q[1], ang, 0.14, 0.14, 1.65, 2.15); K.cyl(B.iron, q[0], q[1], 0.2, 2.25, 2.4, 4, 0.04); // green-black lantern
    }
    const cU = UA, co = (pierAt[0] + pierAt[1]) / 2, r = (pierAt[1] - pierAt[0]) / 2, NS = 28;
    const P = (t, rr) => { const p = Wp(cU, co - Math.cos(t) * rr); return [p[0], yS + Math.sin(t) * rr * (R0 / r), p[1]]; };
    for (let i = 0; i < NS; i++) {
      const t0 = (i / NS) * Math.PI, t1 = ((i + 1) / NS) * Math.PI, ri = r - 0.08, ro = r + 0.38;
      B.arch.q(P(t0, ri), P(t1, ri), P(t1, ro), P(t0, ro), 1, 1, [[i / NS, 0], [(i + 1) / NS, 0], [(i + 1) / NS, 1], [i / NS, 1]]);
    }
    for (const o of pierAt) { const p = Wp(cU, o); K.cyl(B.iron, p[0], p[1], 0.07, 3.0, yS + 0.1, 6); }
    { const p = Wp(cU, co), top = yS + (r + 0.38) * (R0 / r); K.cyl(B.iron, p[0], p[1], 0.06, top - 0.08, top + 0.3, 4, 0.01); } // iron spike on the crown
  }

  // ---------------------------------------------------------------- east courtyard and the 3rd Street frontage
  const site = windsorSite(K, T, {
    id: 'windsor', centre: [-570, 50], r: 62, ring: vRing, avoid: [vRing, wRing, dRing, PAV], keepSeg: (a, b) => ON_PAD(a[0], a[1]) && ON_PAD(b[0], b[1]),
    lamps: [[-590, 7], [-575, 5.5], [-551, 5.5], [-536, 7], [-546, 50], [-553, 66], [-553, 36], [-600, 38], [-540, 96]],
    racks: [[-548, 7.5, 0, 6], [-583, 97.5, 0, 5]],
    benches: [[-549, 53, -Math.PI / 2], [-549, 59, -Math.PI / 2], [-561, 45, Math.PI / 2], [-561, 66, Math.PI / 2]],
    halls: [hv, hw], noShrub: [[-563.8, 13, 4.5], [-563.8, 26.5, 3], [-563.4, 97.6, 4.5], [-563.4, 84.4, 3], [-588, 22, 9], [-566, 55.4, 3]],
    noTree: [[-583, 22, 8], [-563.8, 6, 6]],
  });
  for (const [x, z] of [[-565.6, 52.6], [-565.6, 58.2]]) K.bollard(x + 1.6, z); // courtyard door forecourt
  K.fillPoly(B.conc, [[-565.3, 53.3], [-560.5, 53.3], [-560.5, 57.5], [-565.3, 57.5]], 0.055, 0.3);
  for (const [x0, z0, x1, z1] of [[-564.8, 40, -562.6, 49.2], [-564.8, 61.8, -562.6, 71]]) { K.fillPoly(B.mulch, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 0.04, 0.5); const pts = []; for (let z = z0 + 0.6; z < z1; z += 1.3) pts.push([(x0 + x1) / 2, z]); K.shrubs(pts, 0.5, 0.8); }

  const offTrees = site.trees.filter(([x, z]) => !ON_PAD(x, z)), padTrees = site.trees.filter(([x, z]) => ON_PAD(x, z));
  // interior: dRing's single solid is replaced by the parts of the dining court that stay solid (kitchen U1, the back-of-house wedges U2/U3
  // between the servery and the aisles), roof volumes over the enterable rooms (proxyFrom 0 keeps the far proxy from the ground) and the
  // interior's own colliders; dRing stays as the court's cover
  const WI = windsorInterior(wins), RV = { baseY: 2.45, topY: 3.1, noNav: true, proxyFrom: 0 };
  const dSolids = [
    [[-605.4, 40.115], [-606.29, 40.12], [-611.28, 45.18], [-611.26, 49.68], [-609.53, 49.68], [-609.48, 60.27], [-611.61, 60.26], [-617.98, 66.74], [-616.01, 68.7], [-615.9, 68.59], [-605.98, 78.44], [-606.21, 78.67], [-605.4, 79.48]],
    [[-605.4, 40.115], [-597.25, 40.07], [-589.26, 48.02], [-589.51, 49.76], [-589.51, 50.05], [-595.7, 50.05], [-595.7, 44.8], [-605.4, 44.8]],
    [[-605.4, 66.0], [-595.7, 66.0], [-595.7, 60.75], [-589.66, 60.75], [-589.66, 61.05], [-589.18, 62.99], [-597.09, 71.03], [-596.87, 71.25], [-605.19, 79.69], [-605.4, 79.48]],
  ].map((poly) => ({ poly, baseY: -2, topY: PT, surface: 'brick' }));
  const roofVols = [
    [[-605.4, 44.8], [-595.7, 44.8], [-595.7, 66.0], [-605.4, 66.0]],
    [[-589.51, 49.76], [-572.44, 33.75], [-566.97, 38.76], [-566.51, 49.76]], [[-589.66, 61.05], [-566.45, 61.05], [-566.8, 72.03], [-572.22, 77.1]],
  ].map((poly) => ({ poly, ...RV }));
  roofVols.push({ poly: [[-596, 49.76], [-566.2, 49.76], [-566.2, 61.05], [-596, 61.05]], baseY: 7.3, topY: HR, noNav: true, proxyFrom: 0 });
  // interior: Vawter's single solid (vRing) and the entry pavilion's (PAV) become the shell around the apex lobby and the pavilion
  // vestibule (vawterShell: wings, walls split at the doors, lintels, the volumes above the ceilings); both stay as covers
  const h = K.finish({ solids: [...vawterShell(vRing), wRing, ...dSolids, ...roofVols, ...WI.solids], centre: [-570, 50], trees: padTrees, stats: {} });
  // lift: near and the trees ride with far (the halls, lifted onto the pad), so the near LOD no longer sits 5 cm under the far one and
  // the loader does not flatten the terrain under the (now pad-sized) near box
  const kid = (n) => h.group.children.find((c) => c.name === n), near = kid('windsor-near'), far = kid('windsor-far'), props = kid('props');
  if (far) for (const c of [near, props]) if (c) c.userData.liftWith = far;
  // afterLift: off-pad furniture onto the terrain. Each item moves as a whole by the terrain at its centre (posts stay plumb).
  const items = [[-590, 7, 0.35, 0.35], [-575, 5.5, 0.35, 0.35], [-551, 5.5, 0.35, 0.35], [-536, 7, 0.35, 0.35], [-548, 7.5, 3.2, 0.8], ...DUMP.map(([x, z]) => [x, z, 1.05, 0.9])]; // [x, z, half-x, half-z]: 3rd St lamps, bike rack, dumpsters
  // everything else inside the yard (the gridded asphalt) is draped vertex by vertex; on the pad (x > -617) that is a no-op
  const afterLift = ({ terrain: Tr }) => {
    const w = new Vector3(), base = new Vector3();
    if (near) {
      near.updateMatrixWorld(true); near.getWorldPosition(base);
      near.traverse((m) => {
        if (!m.isMesh || m.isInstancedMesh || !m.geometry?.attributes?.position) return;
        const g = m.geometry.clone(), P = g.attributes.position, inv = m.matrixWorld.clone().invert(); let n = 0;
        for (let i = 0; i < P.count; i++) {
          w.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld);
          const it = items.find(([x, z, hx, hz]) => Math.abs(w.x - x) <= hx && Math.abs(w.z - z) <= hz);
          if (it) w.y += Tr.heightAt(it[0], it[1]) - base.y; else if (inYard(w.x, w.z)) { const t = Tr.heightAt(w.x, w.z); w.y += t - base.y + 0.08 * Math.min(1, Math.max(0, (base.y - t) / 0.5)); } else continue; // + up to 0.08 off the pad: grade.js re-beds the service drive after this hook (terrain up to 0.075 higher at -629..-630, probed)
          w.applyMatrix4(inv); P.setXYZ(i, w.x, w.y, w.z); n++;
        }
        if (n) { g.computeBoundingSphere(); g.computeBoundingBox(); m.geometry = g; } else g.dispose();
      });
    }
    if (props?.addTrees && offTrees.length) {
      props.updateMatrixWorld(true); props.getWorldPosition(base);
      props.addTrees(offTrees.map(([x, z, sp, scale]) => ({ x, z, y: Tr.heightAt(x, z) - base.y, ...(sp ? { sp } : {}), ...(scale ? { scale } : {}) })));
    }
  };
  return {
    ...h, afterLift, view: { x: -563, z: -12 }, replaces: ['way/128488698'],
    // interior: colliders, the court's cover, interiorBoxes, nav openings, lights and the lazy interior
    boxes: WI.boxes, covers: [vRing, PAV, wRing, dRing], interiorBoxes: WI.interiorBoxes, navOpen: WI.navOpen, lights: WI.lights, interior: WI.interior,
    update() { h.update?.(); WI.update(); },
  };
}
