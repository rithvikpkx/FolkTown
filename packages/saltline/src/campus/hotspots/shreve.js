// Shreve Hall (1965), corner of MacArthur Drive and Third Street, West Lafayette. alt/dorms-sw.
// Earhart's twin, mirrored: the front faces north (-z) onto a lawn between the two tower ends, the dock faces the shared
// parking lot to the south. Footprint: OSM way/128488704 (outline), towers relation/14480205 + /14480206, front/low block
// relation/14480207, penthouses way/1087770428 + /429, monitor way/1087770430. Heights from USGS 3DEP LiDAR: towers 20.7 m,
// penthouses 25.8, front wing 5.0-7.0, centre hall 7.9, side blocks 3.1-4.5, monitor 10.3-11.8, dock 4.3.
// Look from reference/alt/shreve (Purdue / Exponent photos): red-brown brick slabs (#8a3e30) with full-height window strips
// over pale mauve-grey spandrels, limestone base storey, pink-beige cast-stone front wing with glazed bays between piers,
// raised main entrance with wide stairs, rails, a flat canopy on square columns and raised planters of grasses, and
// "SHREVE HALL" in metal capitals on the blank brick end wall of the west tower, by the corner with the front wing (photos 01, 07).
import { makeKit, makeFace, rBox, tube, blob, fillPoly, ribbon, inPoly, fBox } from './lib/alt-dorms-sw-kit.js';
import { buildTwin, siteKit, SHARED_ES } from './lib/alt-dorms-sw-es.js';
import SITE from './lib/alt-dorms-sw-site-es.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/shreve.json';

const ID = 'shreve';
const C = [-922, 55];
// pad: the south half of the Earhart/Shreve rectangle (Earhart owns z >= 106)
const PAD = [[-981.5, -7], [-864.5, -7], [-864.5, 106], [-981.5, 106]]; // north edge takes in the Third Street sidewalk
const OUTLINE = [[-965.7, 18.8], [-965.5, 93.0], [-953.0, 93.0], [-953.0, 73.7], [-931.9, 73.6], [-931.9, 79.8], [-928.8, 79.8], [-928.8, 85.4], [-916.0, 85.3], [-916.1, 80.0], [-912.7, 80.0], [-912.7, 78.1], [-911.2, 78.1], [-911.2, 73.5], [-891.8, 73.4], [-891.8, 92.5], [-879.5, 92.5], [-879.7, 18.3], [-892.1, 18.3], [-892.0, 28.8], [-903.4, 28.8], [-903.4, 27.0], [-906.9, 27.0], [-906.9, 28.8], [-953.4, 28.8], [-953.4, 18.7]];
const FZ = 28.8; // front line (OSM has the ends 1 m back at 29.8; simplified to one plane)
const FRONT = [[-953.4, FZ], [-892.0, FZ], [-892.0, 53], [-953.3, 53]];
const PARTS = [
  { t: 'tower', ring: [[-953.4, 18.7], [-965.7, 18.8], [-965.5, 93.0], [-953.0, 93.0]] },
  { t: 'tower', ring: [[-892.1, 18.3], [-879.7, 18.3], [-879.5, 92.5], [-891.8, 92.5]] },
  { t: 'pent', ring: [[-961.6, 33.5], [-955.3, 33.4], [-955.1, 52.4], [-961.4, 52.4]] },
  { t: 'pent', ring: [[-890.1, 33.2], [-883.9, 33.2], [-883.8, 52.3], [-890.0, 52.3]] },
  { t: 'lantern', ring: [[-925.5, 69.0], [-925.8, 45.2], [-919.4, 45.1], [-919.0, 69.0]] },
  { t: 'front', ring: FRONT },
  { t: 'hall', ring: [[-933, 53], [-914, 53], [-914, 73.5], [-911.2, 73.5], [-911.2, 78.1], [-912.7, 78.1], [-912.7, 80.0], [-916.1, 80.0], [-928.8, 79.8], [-931.9, 79.8], [-931.9, 73.6], [-933, 73.6]], top: 8.0 },
  { t: 'dock', ring: [[-928.8, 79.8], [-916.1, 80.0], [-916.0, 85.3], [-928.8, 85.4]], top: 4.3 },
  { t: 'low', ring: [[-953.3, 53], [-946, 53], [-946, 73.7], [-953.0, 73.7]], top: 3.2 },
  { t: 'low', ring: [[-946, 53], [-933, 53], [-933, 73.6], [-946, 73.65]], top: 4.5 },
  { t: 'low', ring: [[-914, 53], [-900, 53], [-900, 73.45], [-914, 73.5]], top: 4.5 },
  { t: 'low', ring: [[-900, 53], [-892.0, 53], [-891.8, 73.4], [-900, 73.45]], top: 3.2 },
];
const VBOX = [[-906.9, FZ], [-903.4, FZ], [-903.4, 27.0], [-906.9, 27.0]];
const DOORS = [[-965.6, 28.6], [-965.5, 83.4], [-879.7, 27.8], [-879.5, 82.9]];
const MAIN = -947.4; // main entrance (OSM node 3061351037), raised on wide stairs

const clipZ = (ring, z1) => { // Sutherland-Hodgman against z <= z1
  const out = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], ia = a[1] <= z1, ib = b[1] <= z1;
    if (ia) out.push(a);
    if (ia !== ib) { const t = (z1 - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, z1]); }
  }
  return out;
};

export async function build(G = {}, zone = {}) {
  void zone;
  const K = makeKit(1965), { B, R } = K;
  K.M.brick.color.setRGB(0.6, 0.37, 0.32); // red-brown slab brick (#8a3e30 in sun)
  K.M.spandrel.color.set('#c2babd'); // paler mauve-grey than Earhart
  const baseY = K.base(G, SHARED_ES);

  // =========================================================== building (shared twin builder, mirrored)
  const frontFace = makeFace([-892.0, FZ], [-953.4, FZ], FRONT);
  // room-kit ground floor from the plan (tools/plans): the shared twin builder is wrapped, not edited. Its ground-storey
  // glass is veiled, its fake lobbies / vestibule floors and ceilings show only while the interior is hidden, and the
  // four raised tower-end doors are the entrances (buildings/shreve.json exits; finish(auto) cuts them open)
  const RK = roomkit(K, LAYOUT, { baseY });
  const { solids: twinSolids } = RK.veil(() => RK.hide(() => buildTwin(K, {
    parts: PARTS, cx: -922, lantTop: 11.4, spandrel: '#c2babd', endStripW: 1.45, endStripIn: 3.4, endStripLime: 0.22, farBrick: '#86402f', inter: B.lobby,
    dockFace: [[-916.0, 85.3], [-928.8, 85.4]], sideDoors: DOORS, frontFace,
    towerSign: { a: [-953.4, 18.7], b: [-965.7, 18.8], at: [-958.6, 18.74], y: 7.0, text: 'SHREVE HALL', h: 0.36, color: '#e4e4e2' },
    // grey metal panel wing with tall upper ribbon glazing (photo 09), not Earhart's pink-beige cast stone
    wing: { tint: [0.4, 0.41, 0.43], pier: [0.37, 0.38, 0.4], fas: [0.3, 0.31, 0.33], dk: 1, win: [3.7, 6.1], nm: 1, far: '#6c6e71', fr: 'frame' }, // darker grey precast, dark-framed glazing (photo 01)
    front: {
      edge: [[-892.0, FZ], [-953.4, FZ]],
      segs: [
        [-953.4, -941.6, 'hall', { door: MAIN, n: 7, stairW: 6.2, land: 1.8, cdep: 3.2 }],
        [-941.6, -940.6, 'pier'],
        [-940.6, -907.6, 'store', { doors: [-910.4] }],
        [-907.6, -906.9, 'pier'],
        [-906.9, -903.4, 'vbox', { door: -905.15, dep: 1.8 }],
        [-903.4, -892.0, 'gdoor', { door: -897.6, cdep: 2.4 }],
      ],
    },
  }), ['lobby', 'ifloor', 'ceil']));
  // colliders for the tower-door flights the twin builder draws (3 risers of 0.16 up to the 0.48 floor)
  for (const d of DOORS) {
    const t = PARTS[d[0] < -922 ? 0 : 1].ring, f = makeFace(t[1], t[2], t), s = (d[0] - f.A[0]) * f.u[0] + (d[1] - f.A[1]) * f.u[1];
    RK.steps(f, s - 1.4, s + 1.4, 1.3, 3, 0.16, 0.32);
  }

  // =========================================================== site
  const rings = [OUTLINE];
  const S = siteKit(K, { PAD, SITE, rings });
  // no own lawn plane: the shared terrain grass shows through so the site blends into the campus (coordinator, 2 Dec)
  // shared parking lot (south half belongs to Earhart), service drive from the dock
  const LOT = clipZ(SITE.parking[0], 106);
  fillPoly(B.asph, LOT, 0.04, 0.25);
  for (const s of SITE.service) { const pts = s.pts.filter(([x, z]) => z <= 106.5 && x > -981 && x < -865); if (pts.length >= 2) ribbon(B.asph, pts, 6.2, 0.045, 0.25); }
  const curbPts = LOT.filter(([, z]) => z < 105.95); if (curbPts.length > 1) K.curb(curbPts);
  K.stalls([-941.5, 104.5], [-941.5, 89.5], 5.4, 0.8);
  K.stalls([-903.5, 89.5], [-903.5, 99.4], 5.4, 0.75);
  K.stalls([-901.5, 100.2], [-868, 100.2], 5.4, 0.7);
  K.car(-926.9, 95.2, -Math.PI / 2, [0.9, 0.9, 0.88]); // box truck at the dock apron
  K.dumpster(-931.0, 86.9, 0); K.dumpster(-913.6, 86.9, 0, [0.25, 0.3, 0.45]);
  K.pole(-922.6, 99.5, 9, 0, 2); K.pole(-886, 103.5, 9, Math.PI / 2); K.pole(-948, 92, 9, Math.PI / 2);
  K.bikeRack([-942.6, 81.8], [-942.6, 87.6], 0.7, false);

  // front lawn: the OSM X of wide walks between the tower ends, plus the curving corner walks (ortho, photo 01)
  const WIDE = new Set(['way/301956798', 'way/301956799', 'way/301956800', 'way/301956801', 'way/301956805', 'way/481892256', 'way/481892257', 'way/936973420']);
  S.walks((w) => WIDE.has(w.id));
  // the wide walks swing across the lawn in gentle S-curves (photo 01); the strip each straight OSM line leaves is lawn
  for (const w of SITE.paths) if (WIDE.has(w.id)) {
    const p0 = S.clip(w.pts); if (p0.length < 2) continue;
    K.walk(sBend(smoothPts(p0)), 2.9, B.conc, 0.07);
    for (let i = 0; i + 1 < p0.length; i++) { const [ax, az] = p0[i], [bx, bz] = p0[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 0.5) continue;
      const nx = (-(bz - az) / L) * 1.5, nz = ((bx - ax) / L) * 1.5; K.lawnPoly([[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]], { y: 0.009 }); }
  }
  // entry court: concrete apron under the main stair, raised planters of ornamental grass either side (photo 06)
  fillPoly(B.conc, [[-953.2, FZ - 0.1], [-941.6, FZ - 0.1], [-941.6, 22.4], [-953.2, 22.4]], 0.06, 0.33);
  const tw = (x, z) => { for (let q = 0; q < 6; q++) tube(B.straw, [x, 0.95, z], [x + (R() - 0.5) * 0.5, 1.8 + R() * 0.55, z + (R() - 0.5) * 0.5], 0.03, 3); };
  const planterBox = (x0, x1, z0, z1, h = 0.95) => {
    K.lowWall([[x0, z0], [x0, z1], [x1, z1], [x1, z0], [x0, z0]], h, 0.3, B.conc, B.conc);
    fillPoly(B.mulch, [[x0 + 0.15, z0 + 0.15], [x1 - 0.15, z0 + 0.15], [x1 - 0.15, z1 - 0.15], [x0 + 0.15, z1 - 0.15]], h - 0.12, 0.3);
    for (let x = x0 + 0.5; x < x1 - 0.3; x += 0.7) for (let z = z0 + 0.5; z < z1 - 0.3; z += 0.75) {
      const k = R(); if (k < 0.55) tw(x + (R() - 0.5) * 0.3, z + (R() - 0.5) * 0.3); else blob(k < 0.8 ? B.shrub : B.shrub2, [x, h + 0.2, z], 0.4, 0.35, 0.4, R);
    }
  };
  planterBox(-953.1, -950.6, FZ - 4.6, FZ - 0.05);
  planterBox(-944.2, -941.7, FZ - 4.6, FZ - 0.05);
  // bike racks along the front walk in front of the glazed wing (photo 09)
  K.bikeRack([-938, 24.4], [-926, 24.4], 0.75);
  K.bikeRack([-901.5, 24.6], [-893.5, 24.6], 0.6);
  K.bench(-920.5, 24.2, 0); K.bench(-917.0, 24.2, 0); K.trash(-922.3, 24.2);
  // foundation beds along the glazed front, clear of the doors
  // dense mixed shrub beds against the glazed wing (photo 09), clear of the ramp, stair and doors
  shrubBed(K, -940.4, -922.4, FZ, 2.6); shrubBed(K, -921.6, -914.2, FZ - 2.05, 1.9); shrubBed(K, -903.1, -899.6, FZ - 1.9, 1.6); shrubBed(K, -895.6, -892.4, FZ, 2.2);
  // store-door terrace: concrete platform, galvanised steel stair with rails, and a concrete ramp along the glazing (photo 09)
  terrace(K, FZ);
  S.hedgeAlong([-965.7, 18.8], [-953.4, 18.7], 1.2, DOORS);
  S.hedgeAlong([-892.1, 18.3], [-879.7, 18.3], 1.2, DOORS);
  S.hedgeAlong([-965.5, 91.5], [-965.7, 20], 1.3, DOORS);
  S.hedgeAlong([-879.7, 20], [-879.5, 91], 1.3, DOORS);
  // rear courtyards between the side blocks and the lot: lawn, a curving walk and redbuds (photo 08)
  for (const [x, z] of [[-948.5, 79.5], [-899, 79.3], [-946, 88]]) { vRedbud(B, x, z, R); }
  const lamps = S.lamps([[-951.8, 21.6], [-905.0, 22.8], [-935.5, 22.5]]);
  // the row in front of the connector is young ornamentals in photo 01 (the connector glazing shows over them)
  // front-lawn trees near the axis: tall, open, high-crowned locusts (photo 01: sparse, open crowns, the towers show through)
  const trees = S.trees((x, z) => !(z > 74 && z < 92 && ((x > -950 && x < -944) || (x > -902 && x < -896))) && !(Math.abs(x + 941) < 0.5 && Math.abs(z - 10.1) < 0.5) &&
    (z > 18 && z < 26 && x > -930 && x < -916 ? ['pear', 0.55] : z < 16 && x > -962 && x < -882 ? ['locust', 0.52] : true));
  S.lawns(); // after trees: shade patches under the crowns


  // the shell-covered parts leave the solids (the interior replaces them); the dock and the east vestibule stay
  const SHELL = new Set(['tower', 'front', 'hall', 'low', 'lantern']);
  const covers = PARTS.filter((p) => SHELL.has(p.t) && p.t !== 'lantern').map((p) => p.ring);
  const solids = [
    ...twinSolids.filter((s) => !SHELL.has(PARTS.find((p) => p.ring === s.poly)?.t)),
    { poly: VBOX, top: 3.5 },
  ];
  const view = { x: -925, z: 2, yaw: Math.PI };
  const out = K.finish({
    id: ID, G, baseY, pad: PAD, C, FAR: 280, trees, solids, clear: [PAD], view,
    replaces: ['way/128488704', 'relation/14480205', 'relation/14480206', 'relation/14480207', 'way/1087770428', 'way/1087770429', 'way/1087770430'],
    extra: { lamps: lamps.length },
  });
  // raised volumes above the interior's storeys: the penthouses on the towers, the monitor over the hall
  for (const p of PARTS.filter((q) => q.t === 'pent')) out.solids.push({ poly: p.ring, baseY: baseY + 20.5, topY: baseY + 25.8, surface: 'concrete' });
  { const p = PARTS.find((q) => q.t === 'lantern'); out.solids.push({ poly: p.ring, baseY: baseY + 7.0, topY: baseY + 11.4, surface: 'concrete' }); }
  return RK.finish(out, { auto: true, stoops: false, covers });
}

// Chaikin-smoothed polyline (rounds the corners where the OSM walks kink)
// S-curve a walk: resample at 1 m and push it sideways by one full sine period over its length (ends stay put)
function sBend(pts, maxAmp = 2.2) {
  const P = [pts[0]];
  for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L)); for (let k = 1; k <= n; k++) P.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]); }
  const acc = [0]; for (let i = 1; i < P.length; i++) acc.push(acc[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const L = acc[acc.length - 1]; if (L < 14) return pts;
  const amp = Math.min(maxAmp, L * 0.06);
  return P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, o = amp * Math.sin((2 * Math.PI * acc[i]) / L);
    return [p[0] - ((b[1] - a[1]) / d) * o, p[1] + ((b[0] - a[0]) / d) * o]; });
}
function smoothPts(pts, it = 2) {
  let p = pts;
  for (let k = 0; k < it; k++) {
    if (p.length < 3) return p;
    const o = [p[0]];
    for (let i = 0; i + 1 < p.length; i++) { const a = p[i], b = p[i + 1]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); }
    o.push(p[p.length - 1]); p = o;
  }
  return p;
}

// deep mulch bed of mixed shrubs and ornamental grasses along the front from x0 to x1, back edge at zb, dep m deep
function shrubBed(K, x0, x1, zb, dep) {
  const { B, R } = K;
  fillPoly(B.mulch, [[x0, zb - dep], [x1, zb - dep], [x1, zb - 0.05], [x0, zb - 0.05]], 0.05, 0.3);
  for (let x = x0 + 0.4; x < x1 - 0.3; x += 0.55 + R() * 0.3) for (let z = zb - dep + 0.45; z < zb - 0.3; z += 0.6 + R() * 0.25) {
    const k = R(), back = (zb - z) / dep, r = 0.38 + R() * 0.32 + (1 - back) * 0.25;
    if (k < 0.15) { for (let q = 0; q < 5; q++) tube(B.straw, [x, 0.05, z], [x + (R() - 0.5) * 0.5, 0.9 + R() * 0.5, z + (R() - 0.5) * 0.5], 0.025, 3); }
    else blob(k < 0.6 ? B.shrub : B.shrub2, [x + (R() - 0.5) * 0.3, r * 0.7, z + (R() - 0.5) * 0.3], r, r * 0.85, r, R);
  }
}

// orient a planar quad so its normal points along nrm, then add it
function q4(buf, a, b, c, d, nrm, s = 0.33) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  if (n[0] * nrm[0] + n[1] * nrm[1] + n[2] * nrm[2] < 0) [b, d] = [d, b];
  buf.q(a, b, c, d, s, s);
}

// store-door terrace on the glazed wing (front line zF, facing -z; OSM ways 936973454/936973421 + steps): concrete platform
// x -911.7..-907.6 out to z 22.6, 0.75 m high, with steel guard rails; a galvanised steel stair parallel to the front rising
// east onto it from the walk; and a 10 m concrete ramp west along the glazing with a steel rail (photo 09)
function terrace(K, zF) {
  const { B } = K, H = 0.75, zN = 22.6, xp0 = -911.7, xp1 = -907.6;
  // platform: concrete block with a precast cap
  rBox(B.conc, (xp0 + xp1) / 2, (zN + zF) / 2, (xp1 - xp0) / 2, (zF - zN) / 2, 0, -0.3, H, 1 / 3);
  rBox(B.pre, (xp0 + xp1) / 2, zN + 0.12, (xp1 - xp0) / 2 + 0.05, 0.17, 0, H - 0.02, H + 0.06, 1);
  // stair: 5 risers of 0.15, open steel stringers, plate treads, rising east (x) onto the platform; z 22.7..24.5
  const sx0 = xp0 - 5 * 0.3, z0 = zN + 0.1, z1 = zN + 1.9;
  for (let i = 0; i < 5; i++) { const xa = sx0 + i * 0.3; rBox(B.steel, xa + 0.15, (z0 + z1) / 2, 0.16, (z1 - z0) / 2, 0, 0.15 * (i + 1) - 0.04, 0.15 * (i + 1), 1); }
  for (const z of [z0, z1]) tube(B.steel, [sx0 - 0.1, 0, z], [xp0, H, z], 0.05, 4);
  for (const z of [z0 - 0.05, (z0 + z1) / 2, z1 + 0.05]) for (const y of [0.92, 0.5]) {
    tube(B.steel, [sx0 - 0.5, y + 0.02, z], [sx0, y + 0.08, z], y > 0.8 ? 0.025 : 0.015, 6);
    tube(B.steel, [sx0, y + 0.08, z], [xp0 + 0.2, H + y, z], y > 0.8 ? 0.025 : 0.015, 6);
    if (y > 0.8) for (const [x, yy] of [[sx0 - 0.5, 0], [sx0, 0.08], [xp0 - 0.4, H - 0.15]]) tube(B.steel, [x, yy, z], [x, yy + y + (x === sx0 - 0.5 ? 0.02 : 0), z], 0.022, 5);
  }
  // guard rails round the open platform edges (north edge east of the stair, east edge), two rails on posts
  const run = [[xp0 + 0.05, zN + 0.06], [xp1 - 0.06, zN + 0.06], [xp1 - 0.06, zF - 0.2]];
  for (let i = 0; i + 1 < run.length; i++) for (const y of [1.0, 0.55]) tube(B.steel, [run[i][0], H + y, run[i][1]], [run[i + 1][0], H + y, run[i + 1][1]], y > 0.9 ? 0.025 : 0.015, 6);
  for (const p of [...run, [(xp0 + xp1) / 2, zN + 0.06], [xp1 - 0.06, (zN + zF) / 2]]) tube(B.steel, [p[0], H, p[1]], [p[0], H + 1.0, p[1]], 0.022, 5);
  // ramp along the glazing: sloped slab, solid outer wall, steel rail on the outer edge
  const zo = zF - 1.95, zi = zF - 0.15, xa = xp0 - 10, xb = xp0, Y = (x) => H * (x - xa) / (xb - xa);
  q4(B.conc, [xa, 0.03, zo], [xb, H, zo], [xb, H, zi], [xa, 0.03, zi], [0, 1, 0]);
  q4(B.conc, [xa, 0, zo], [xb, 0, zo], [xb, H + 0.12, zo], [xa, 0.15, zo], [0, 0, -1]);
  q4(B.conc, [xa, 0.03, zo], [xa, 0.03, zi], [xa, 0.15, zi], [xa, 0.15, zo], [-1, 0, 0]);
  for (const y of [0.92, 0.5]) tube(B.steel, [xa + 0.2, Y(xa + 0.2) + y, zo + 0.08], [xb, H + y, zo + 0.08], y > 0.8 ? 0.025 : 0.015, 6);
  for (let x = xa + 0.2; x < xb; x += 1.65) tube(B.steel, [x, Y(x), zo + 0.08], [x, Y(x) + 0.92, zo + 0.08], 0.022, 5);
}

// small multi-stem redbud in pink bloom (photo 08), built from tubes and blobs
function vRedbud(B, x, z, R) {
  const top = [];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + R(), dx = Math.cos(a) * 0.9, dz = Math.sin(a) * 0.9, t = [x + dx, 2.4 + R() * 0.5, z + dz];
    tube(B.wood, [x + dx * 0.1, 0, z + dz * 0.1], t, 0.07, 5); top.push(t);
  }
  for (const t of top) for (let k = 0; k < 3; k++) blob(B.paint, [t[0] + (R() - 0.5) * 1.4, t[1] + 0.4 + R() * 0.6, t[2] + (R() - 0.5) * 1.4], 0.9, 0.6, 0.9, R, [0.86, 0.45, 0.72]);
  void rBox; void inPoly;
}
