// Earhart Hall + Earhart Dining Court (1964), 1275 First Street, West Lafayette. alt/dorms-sw.
// Footprint: OSM way/128488694 (outline), towers relation/14480208 + /14480209, penthouses way/1087770431 + /434, dining
// monitor way/1087770433. Heights from USGS 3DEP LiDAR: towers 20.8 m, penthouses 25.8, front wing 7.0, centre hall 8.0,
// side blocks 3.4-4.6, monitor 10.5. Look from reference/alt/earhart (Purdue / Exponent / Flickr photos): red-brown brick
// slabs with narrow full-height window strips over mauve spandrels, limestone base storey, pink-beige cast-stone front with
// piers and a continuous canopy, glass dining vestibule under a deep canopy with bronze "EARHART DINING COURT" letters, and
// the 2009 bronze Amelia Earhart statue (propeller at her right side) on a round limestone plinth in a brick-paver circle.
import { makeKit, makeFace, fBox, rBox, vCyl, tube, blob, fillPoly, ribbon, inPoly } from './lib/alt-dorms-sw-kit.js';
import { buildTwin, siteKit, SHARED_ES } from './lib/alt-dorms-sw-es.js';
import SITE from './lib/alt-dorms-sw-site-es.js';
import { earhartInterior } from './lib/earhart-interior.js'; // interior: the dining court room (lib/earhart-interior.js)

const ID = 'earhart';
const C = [-922, 162];
// pad: the north half of the Earhart/Shreve rectangle (Shreve owns z < 106)
const PAD = [[-981.5, 106], [-864.5, 106], [-864.5, 208.6], [-981.5, 208.6]];
const OUTLINE = [[-965.1, 127.1], [-964.9, 197.6], [-952.4, 197.6], [-952.5, 186.1], [-941.2, 186.1], [-941.2, 187.2], [-941.7, 187.2], [-940.5, 192.3], [-933.3, 192.3], [-932.5, 187.2], [-902.6, 187.1], [-902.6, 185.7], [-891.0, 185.7], [-891.0, 197.1], [-878.9, 197.1], [-879.2, 126.8], [-891.4, 126.8], [-891.3, 142.0], [-912.3, 142.1], [-912.3, 135.8], [-915.5, 135.8], [-915.5, 130.3], [-928.9, 130.4], [-928.8, 135.8], [-931.1, 135.8], [-931.1, 130.4], [-942.0, 130.4], [-941.9, 142.8], [-952.9, 142.8], [-953.0, 127.1]];
const FRONT = [[-952.5, 161], [-891.1, 161], [-891.0, 187.1], [-952.5, 187.1]];
const PARTS = [
  { t: 'tower', ring: [[-953.0, 127.1], [-952.4, 197.6], [-964.9, 197.6], [-965.1, 127.1]] },
  { t: 'tower', ring: [[-891.4, 126.8], [-879.2, 126.8], [-878.9, 197.1], [-891.0, 197.1]] },
  { t: 'pent', ring: [[-960.8, 182.4], [-960.9, 164.2], [-954.7, 164.1], [-954.6, 182.4]] },
  { t: 'pent', ring: [[-883.0, 182.4], [-883.2, 163.7], [-889.3, 163.8], [-889.1, 182.4]] },
  { t: 'lantern', ring: [[-925.3, 145.6], [-918.9, 145.5], [-918.9, 170.5], [-925.3, 170.6]] },
  { t: 'front', ring: FRONT },
  { t: 'hall', ring: [[-931.1, 135.8], [-915.5, 135.8], [-915.5, 161], [-931.1, 161]], top: 8.0 },
  { t: 'low', ring: [[-942, 130.4], [-931.1, 130.4], [-931.1, 161], [-942, 161]], top: 4.5 },
  { t: 'dock', ring: [[-928.9, 130.4], [-915.5, 130.3], [-915.5, 135.8], [-928.8, 135.8]], top: 4.2 },
  { t: 'low', ring: [[-952.9, 142.8], [-942, 142.8], [-942, 161], [-952.6, 161]], top: 3.6 },
  { t: 'low', ring: [[-915.5, 135.8], [-912.3, 135.8], [-912.3, 142.1], [-903, 142.1], [-903, 161], [-915.5, 161]], top: 4.6 },
  { t: 'low', ring: [[-903, 142.1], [-891.3, 142.0], [-891.1, 161], [-903, 161]], top: 3.4 },
];
const VEST = [[-941.7, 187.1], [-932.5, 187.1], [-933.3, 192.3], [-940.5, 192.3]];
const STATUE = [-937, 197.6]; // centre of the paver circle (ortho) in front of the dining doors
const DOORS = [[-965.0, 187.8], [-965.1, 136.5], [-878.9, 187.4], [-879.2, 136.1]];

const clipZ = (ring, z0) => { // Sutherland-Hodgman against z >= z0
  const out = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], ia = a[1] >= z0, ib = b[1] >= z0;
    if (ia) out.push(a);
    if (ia !== ib) { const t = (z0 - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, z0]); }
  }
  return out;
};
const clipZmax = (ring, z1) => clipZ(ring.map(([x, z]) => [x, -z]), -z1).map(([x, z]) => [x, -z]); // interior: keep z <= z1
// interior: the dining room behind the storefront (lib/earhart-interior.js owns its walls, colliders and contents)
const RING = [[-942.2, 161.3], [-904.8, 161.3], [-904.8, 186.74], [-942.2, 186.74]];

export async function build(G = {}, zone = {}) {
  void zone;
  const K = makeKit(1275), { B, R } = K;
  K.M.brick.color.setRGB(0.6, 0.37, 0.32); // red-brown slab brick (#8b3f2f in sun)
  K.M.spandrel.color.set('#9e9097'); // mauve enamel spandrels
  const baseY = K.base(G, SHARED_ES);

  // =========================================================== building (shared twin builder)
  const frontFace = makeFace([-952.5, 187.1], [-891.0, 187.1], FRONT);
  const { solids: twinSolids } = buildTwin(K, {
    parts: PARTS, cx: -922, lantTop: 10.5, spandrel: '#9e9097', farBrick: '#86402f', inter: B.dining,
    open: { store: true }, // interior: no painted room behind the storefront glass (the real room is built behind it)
    dockFace: [[-915.5, 130.3], [-928.9, 130.4]], sideDoors: DOORS, frontFace,
    front: {
      edge: [[-952.5, 187.1], [-891.0, 187.1]],
      segs: [
        [-952.5, -943.5, 'hall', { door: -946.8, n: 4 }],
        [-943.5, -942.5, 'pier'],
        [-942.5, -904.5, 'store', { vest: [-941.7, -932.5] }],
        [-904.5, -903.5, 'pier'],
        [-903.5, -891.0, 'hall', { door: -897.2, n: 3 }],
      ],
      canopy: [-932.5, -904.5, 2.0],
    },
    vest: { ring: VEST, back: [[-941.7, 187.1], [-932.5, 187.1]], dI: 6, canopy: [-943.2, -931.0, 6.4], sign: 'EARHART DINING COURT', open: true }, // interior: open: door leaves ajar
  });
  // interior: eager stand-ins until the interior builds (floor, ceiling, back and end walls of the room, all in the shell)
  {
    fillPoly(B.ifloor, RING, 0.012, 0.5);
    const [x0, x1, z0, z1] = [-942.2, -904.8, 161.3, 186.74], L = x1 - x0, D = z1 - z0;
    B.ceil.q([x0, 3.44, z0], [x1, 3.44, z0], [x1, 3.44, z1], [x0, 3.44, z1], 0.3, 0.3); // faces down
    B.dining.q([x0, 0.012, 161.28], [x1, 0.012, 161.28], [x1, 3.44, 161.28], [x0, 3.44, 161.28], 1, 1, [[0, 0], [L / 12, 0], [L / 12, 0.82], [0, 0.82]]);
    B.dining.q([-942.22, 0.012, z1], [-942.22, 0.012, z0], [-942.22, 3.44, z0], [-942.22, 3.44, z1], 1, 1, [[0, 0], [D / 12, 0], [D / 12, 0.82], [0, 0.82]]);
    B.dining.q([-904.78, 0.012, z0], [-904.78, 0.012, z1], [-904.78, 3.44, z1], [-904.78, 3.44, z0], 1, 1, [[0, 0], [D / 12, 0], [D / 12, 0.82], [0, 0.82]]);
  }

  // =========================================================== site
  const rings = [OUTLINE];
  const S = siteKit(K, { PAD, SITE, rings });
  // no own lawn plane: the shared terrain grass shows through so the site blends into the campus (coordinator, 2 Dec)
  // parking between Earhart and Shreve (OSM lot, north half), service drive to the dock
  const LOT = clipZ(SITE.parking[0], 106);
  fillPoly(B.asph, LOT, 0.04, 0.25);
  for (const s of SITE.service) { const pts = s.pts.filter(([x, z]) => z >= 106 && x > -981 && x < -865); if (pts.length >= 2) ribbon(B.asph, pts, 6.2, 0.045, 0.25); }
  const curbPts = LOT.filter(([, z]) => z > 106.05); if (curbPts.length > 1) K.curb(curbPts);
  K.stalls([-941.5, 129], [-941.5, 108], 5.4, 0.75);
  K.stalls([-903.5, 108], [-903.5, 129], 5.4, 0.8);
  K.stalls([-868, 118.9], [-902, 118.9], 5.4, 0.85);
  K.car(-917.6, 121.5, Math.PI / 2, [0.92, 0.92, 0.9]); // delivery van at the dock
  K.dumpster(-933.2, 128.6, 0); K.dumpster(-910.8, 128.6, 0, [0.25, 0.3, 0.45]);
  K.pole(-922.6, 115, 9, 0, 2); K.pole(-886, 112.6, 9, Math.PI / 2);
  // walks (OSM), skipping the little ring path round the statue (drawn as pavers below)
  S.walks((w) => w.pts.length > 12 && w.pts.every(([x, z]) => x > -941 && x < -933 && z > 193 && z < 200));
  // dining plaza: warm brick pavers in concentric courses round the statue (photos 02-05), apron up to the vestibule
  const oc = B.cpav.col; B.cpav.col = [1.0, 0.8, 0.68];
  fillPoly(B.cpav, [[-945.2, 187.2], [-928.8, 187.2], [-928.8, 196], [-945.2, 196]], 0.06, 1.25);
  B.cpav.col = oc;
  // the plaza is paved right up to the doors (photo 02): concrete apron round the paver circle, low limestone planter walls
  fillPoly(B.conc, [[-947.6, 187.2], [-926.4, 187.2], [-926.4, 203.4], [-947.6, 203.4]], 0.055, 0.33);
  for (const [x0, x1] of [[-950.6, -947.6], [-926.4, -923.4]]) {
    const ring = [[x0, 189.0], [x1, 189.0], [x1, 202.4], [x0, 202.4]];
    { const lc = B.lime.col; B.lime.col = [1.25, 1.22, 1.15]; K.lowWall([...ring, ring[0]], 0.55, 0.32, B.lime, B.lime); B.lime.col = lc; }
    fillPoly(B.mulch, ring.map(([x, z], i) => [x + (i === 0 || i === 3 ? 0.2 : -0.2), z + (i < 2 ? 0.2 : -0.2)]), 0.45, 0.3);
    for (let z = 189.8; z < 202; z += 0.9) for (let x = x0 + 0.6; x < x1 - 0.3; x += 0.9) { const r = 0.32 + R() * 0.25; blob(R() < 0.6 ? B.shrub : B.shrub2, [x + (R() - 0.5) * 0.3, 0.5 + r * 0.55, z + (R() - 0.5) * 0.3], r, r * 0.75, r, R); }
  }
  B.cpav.col = [1.0, 0.8, 0.68];
  K.ringPlaza(STATUE[0], STATUE[1], 0.75, 5.2, 0.068, 56);
  B.cpav.col = oc;
  // statue: limestone drum plinth with a bronze base, figure facing the street, propeller standing at her right (-x)
  const [sx, sz] = STATUE, Y0 = 1.2;
  { // rounded limestone drum, ~1.6 m across and 1 m tall, with the bronze inscription plaque facing the doors' approach
    const lc = B.lime.col; B.lime.col = [1.3, 1.27, 1.2];
    vCyl(B.lime, sx, sz, 0.82, 0, 0.94, 32); vCyl(B.lime, sx, sz, 0.82, 0.94, 1.0, 32, undefined, 0.76); vCyl(B.lime, sx, sz, 0.84, 0.0, 0.06, 32);
    B.lime.col = lc;
    const pf = makeFace([sx + 0.32, sz + 0.775], [sx - 0.32, sz + 0.775]);
    fBox(B.bronze, pf, 0.0, 0.64, -0.03, 0.015, 0.36, 0.72, 1);
    K.sign(pf, 0.32, 0.6, 'AMELIA EARHART', 0.055, { o: 0.02, color: '#d8c49a', font: 'Georgia, serif', weight: '600', spacing: 0.12 });
    K.sign(pf, 0.32, 0.46, '1897 - 1937', 0.045, { o: 0.02, color: '#d8c49a', font: 'Georgia, serif', weight: '500', spacing: 0.12 });
  }
  rBox(B.bronze, sx - 0.1, sz, 0.55, 0.42, 0, 1.0, Y0, 1);
  statue(B, sx, sz, Y0, R);
  // raised concrete planters either side of the vestibule, flowers (photos 02-05)
  const planter = (pts, fill) => { K.lowWall(pts, 0.55, 0.3, B.pre, B.pre); fillPoly(B.mulch, fill, 0.5, 0.3);
    const xs = fill.map((q) => q[0]), zs = fill.map((q) => q[1]);
    for (let i = 0; i < 30; i++) { const x = Math.min(...xs) + R() * (Math.max(...xs) - Math.min(...xs)), z = Math.min(...zs) + R() * (Math.max(...zs) - Math.min(...zs)); if (!inPoly(x, z, fill)) continue; const r = 0.22 + R() * 0.25; const k = R(); if (k < 0.35) blob(B.paint, [x, 0.62 + r * 0.4, z], r * 0.7, r * 0.45, r * 0.7, R, k < 0.2 ? [0.85, 0.18, 0.22] : [0.95, 0.8, 0.3]); else blob(k < 0.7 ? B.shrub : B.shrub2, [x, 0.55 + r * 0.6, z], r, r * 0.7, r, R); } };
  planter([[-942.0, 187.2], [-942.0, 191.4], [-943.6, 191.4], [-943.6, 189.6]], [[-942.15, 187.3], [-942.15, 191.25], [-943.45, 191.25], [-943.45, 189.7]]);
  planter([[-932.2, 192.0], [-927.0, 190.6], [-927.0, 187.2]], [[-932.0, 191.8], [-927.15, 190.5], [-927.15, 187.3], [-932.0, 187.3]]);
  // plaza furniture + lamps
  K.bench(-943.6, 199.2, -Math.PI / 2); K.bench(-930.4, 199.2, Math.PI / 2);
  K.trash(-943.4, 196.4); K.trash(-930.6, 196.4);
  const lamps = S.lamps([[-945.0, 193.6], [-929.2, 194.2], [-948.6, 205.5], [-899.5, 190.6]]);
  // foundation hedges + beds: tower south ends and long outer faces, east front; OSM scrub beds
  S.hedgeAlong([-952.4, 197.6], [-964.9, 197.6], 1.2, DOORS);
  S.hedgeAlong([-878.9, 197.1], [-891.0, 197.1], 1.2, DOORS);
  S.hedgeAlong([-964.9, 196], [-965.1, 129], 1.3, DOORS);
  S.hedgeAlong([-879.2, 129], [-878.9, 195], 1.3, DOORS);
  S.hedgeAlong([-952.5, 188.2], [-952.4, 196.5], 1.0, [], 0.75);
  for (const g of SITE.misc) {
    if (!g.kind || !g.pts.some(([x, z]) => inPoly(x, z, PAD))) continue;
    const pts = g.pts.filter(([x, z]) => inPoly(x, z, PAD)); if (pts.length < 3) continue;
    fillPoly(B.mulch, pts, 0.06, 0.3);
    const xs = pts.map((q) => q[0]), zs = pts.map((q) => q[1]);
    for (let i = 0; i < 50; i++) { const x = Math.min(...xs) + R() * (Math.max(...xs) - Math.min(...xs)), z = Math.min(...zs) + R() * (Math.max(...zs) - Math.min(...zs)); if (!inPoly(x, z, pts) || S.inBldg(x, z, 0.6) || (x < -926.5 && z < 196.5)) continue; const r = 0.4 + R() * 0.45; blob(R() < 0.6 ? B.shrub : B.shrub2, [x, r * 0.6, z], r, r * 0.75, r, R); }
  }
  // bike parking (OSM amenity=bicycle_parking, SE corner)
  K.bikeRack([-874, 206.4], [-866.5, 206.4], 0.65);
  K.bikeRack([-865.8, 199.8], [-865.8, 204.6], 0.5, false);
  // trees (OSM natural=tree)
  const trees = S.trees((x, z) => Math.hypot(x - sx, z - sz) > 6);

  // =========================================================== far LOD ground

  // interior: FRONT and VEST are no longer solid (the interior's shell colliders replace them); the lantern stops at the
  // room's back wall (z 161) so its foot over the room comes from the interior shell instead
  const statueSq = [[sx - 0.85, sz - 0.85], [sx + 0.85, sz - 0.85], [sx + 0.85, sz + 0.85], [sx - 0.85, sz + 0.85]];
  const solids = [
    ...twinSolids.filter((s) => s.poly !== FRONT).map((s) => (s.poly === PARTS[4].ring ? { ...s, poly: clipZmax(s.poly, 161) } : s)),
    { poly: statueSq, top: 3.3 },
  ];
  const view = { x: -937, z: 211, yaw: 0 };
  const h = K.finish({
    id: ID, G, baseY, pad: PAD, C, FAR: 280, trees, solids, clear: [PAD], view,
    replaces: ['way/128488694', 'relation/14480208', 'relation/14480209', 'way/1087770431', 'way/1087770432', 'way/1087770433', 'way/1087770434'],
    extra: { lamps: lamps.length },
  });
  // interior: the dining court (colliders, nav, lights now; meshes on approach via interior.warm + a sliced build)
  const I = earhartInterior(baseY);
  h.solids.push(...I.solids);
  h.boxes = I.boxes; h.interiorBoxes = I.interiorBoxes; h.navOpen = I.navOpen; h.lights = I.lights; h.interior = I.interior;
  h.covers = [...PARTS.filter((p) => p.t !== 'pent').map((p) => p.ring), VEST, statueSq]; // hotspot covers: full footprint
  return h;
}

// smooth generalized cylinder: path of [x, y, z, rx, rz] (elliptical sections, rx along world x projected off the path),
// optional twist per point; per-vertex normals so cast bronze reads smooth. Radii ~0 at the ends close the shape.
function sweep(buf, path, seg = 12, twist = null) {
  const nrm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const rings = path.map((p, i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
    const t = nrm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    let s0 = Math.abs(t[0]) > 0.9 ? [0, 0, -Math.sign(t[0])] : [1, 0, 0];
    const d = s0[0] * t[0] + s0[1] * t[1] + s0[2] * t[2];
    let sv = nrm([s0[0] - t[0] * d, s0[1] - t[1] * d, s0[2] - t[2] * d]), uv = cr(t, sv);
    if (twist) { const c = Math.cos(twist[i]), q = Math.sin(twist[i]); [sv, uv] = [[sv[0] * c + uv[0] * q, sv[1] * c + uv[1] * q, sv[2] * c + uv[2] * q], [uv[0] * c - sv[0] * q, uv[1] * c - sv[1] * q, uv[2] * c - sv[2] * q]]; }
    const end = i === 0 ? -1 : i === path.length - 1 ? 1 : 0;
    return Array.from({ length: seg }, (_, k) => {
      const g = (k / seg) * Math.PI * 2, cx = Math.cos(g), cz = Math.sin(g), rx = p[3], rz = p[4];
      const pos = [p[0] + sv[0] * cx * rx + uv[0] * cz * rz, p[1] + sv[1] * cx * rx + uv[1] * cz * rz, p[2] + sv[2] * cx * rx + uv[2] * cz * rz];
      let n = nrm([sv[0] * cx / Math.max(rx, 1e-3) + uv[0] * cz / Math.max(rz, 1e-3), sv[1] * cx / Math.max(rx, 1e-3) + uv[1] * cz / Math.max(rz, 1e-3), sv[2] * cx / Math.max(rx, 1e-3) + uv[2] * cz / Math.max(rz, 1e-3)]);
      if (rx < 0.004 && end) n = [t[0] * end, t[1] * end, t[2] * end];
      return [pos, n];
    });
  });
  const col = buf.col || [1, 1, 1];
  const V = (v) => { buf.p.push(...v[0]); buf.n.push(...v[1]); buf.uv.push(0, 0); if (buf.c) buf.c.push(...col); };
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < seg; k++) {
    const a = rings[i][k], b = rings[i][(k + 1) % seg], c = rings[i + 1][(k + 1) % seg], d = rings[i + 1][k];
    V(a); V(b); V(c); V(a); V(c); V(d); buf.tris += 2;
  }
}

// bronze Amelia Earhart (2009): ~1.95 m figure in a blousy hip-length flight jacket and wide 1930s trousers, left arm down,
// right hand gripping an upright two-blade propeller (~2.3 m) that stands on the base at her right. Smooth swept forms.
function statue(B, x, z, y0, R) {
  void R;
  const M = B.bronze, P = (pts) => pts.map(([dx, dy, dz, rx, rz]) => [x + dx, y0 + dy, z + dz, rx, rz ?? rx]);
  const E = 0.002;
  // shoes
  for (const s of [-1, 1]) sweep(M, P([[s * 0.13 + 0.01 * s, 0.06, -0.06, E], [s * 0.13, 0.06, -0.04, 0.055, 0.045], [s * 0.13, 0.06, 0.08, 0.055, 0.045], [s * 0.13, 0.05, 0.14, 0.04, 0.03], [s * 0.13, 0.05, 0.155, E]]), 10);
  // trouser legs: right (-x) straight, left (+x) relaxed with the knee a touch forward; wide flared hems
  sweep(M, P([[-0.11, 1.02, 0, E], [-0.11, 1.0, 0, 0.115, 0.12], [-0.12, 0.76, 0.01, 0.11, 0.11], [-0.125, 0.5, 0.02, 0.098, 0.1], [-0.13, 0.25, 0.015, 0.1, 0.105], [-0.13, 0.1, 0.02, 0.105, 0.11], [-0.13, 0.085, 0.02, E]]), 12);
  sweep(M, P([[0.11, 1.02, 0, E], [0.11, 1.0, 0, 0.115, 0.12], [0.125, 0.76, 0.03, 0.11, 0.11], [0.135, 0.52, 0.05, 0.098, 0.1], [0.14, 0.27, 0.04, 0.1, 0.105], [0.14, 0.1, 0.03, 0.105, 0.11], [0.14, 0.085, 0.03, E]]), 12);
  // torso (jacket hem, waistband, bloused body, shoulders), neck and head as one swept profile
  sweep(M, P([[0, 0.9, 0, E], [0, 0.92, 0, 0.19, 0.13], [0, 1.0, 0.005, 0.225, 0.155], [0, 1.05, 0.005, 0.205, 0.14], [0, 1.1, 0.005, 0.2, 0.135],
    [0, 1.22, 0.01, 0.222, 0.155], [0, 1.36, 0.01, 0.228, 0.145], [0, 1.47, 0.005, 0.232, 0.128], [0, 1.53, 0, 0.19, 0.105], [0, 1.575, 0, 0.09, 0.075],
    [0, 1.62, 0.005, 0.052, 0.052], [0, 1.67, 0.01, 0.055, 0.058], [0, 1.71, 0.02, 0.085, 0.095], [0, 1.77, 0.02, 0.097, 0.108], [0, 1.83, 0.015, 0.1, 0.112],
    [0, 1.885, 0.01, 0.085, 0.095], [0, 1.925, 0.005, 0.05, 0.06], [0, 1.94, 0, E]]), 14);
  // short wavy hair cap, jacket collar
  sweep(M, P([[0, 1.79, -0.03, E], [0, 1.8, -0.025, 0.1, 0.1], [0, 1.86, -0.02, 0.112, 0.118], [0, 1.92, -0.005, 0.085, 0.095], [0, 1.955, 0, E]]), 12);
  sweep(M, P([[0, 1.5, -0.01, E], [0, 1.51, -0.01, 0.13, 0.1], [0, 1.6, -0.02, 0.09, 0.075], [0, 1.605, -0.02, E]]), 12);
  // left arm (+x) hanging, hand by the thigh; right arm (-x) out and up to the propeller tip
  sweep(M, P([[0.2, 1.52, 0, E], [0.205, 1.5, 0, 0.07, 0.07], [0.26, 1.34, 0, 0.065, 0.065], [0.285, 1.2, 0.01, 0.055, 0.055], [0.3, 1.02, 0.04, 0.045, 0.045], [0.305, 0.94, 0.05, 0.035, 0.03], [0.305, 0.86, 0.055, 0.04, 0.025], [0.3, 0.82, 0.055, E]]), 10);
  sweep(M, P([[-0.2, 1.52, 0, E], [-0.205, 1.5, 0, 0.07, 0.07], [-0.29, 1.36, 0.02, 0.064, 0.064], [-0.37, 1.28, 0.03, 0.055, 0.055], [-0.44, 1.42, 0.03, 0.046, 0.046], [-0.5, 1.55, 0.03, 0.036, 0.036], [-0.53, 1.63, 0.03, 0.045, 0.04], [-0.545, 1.69, 0.03, E]]), 10);
  // propeller: twisted, tapered blades either side of a hub at mid height
  const px = x - 0.6, pz = z + 0.03, H = 2.3, N = 18, path = [], tw = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, d = Math.abs(t - 0.5) * 2, w = i === 0 || i === N ? E : 0.035 + 0.08 * Math.sin(Math.PI * Math.min(1, d * 1.15)) ** 0.7 * (d > 0.12 ? 1 : 0.6) + (d < 0.12 ? 0.03 : 0);
    path.push([px, y0 + 0.02 + t * (H - 0.04), pz, Math.max(E, w), Math.max(E, Math.min(0.026, w * 0.5))]); tw.push((t - 0.5) * 0.9);
  }
  sweep(M, path, 10, tw);
  sweep(M, [[px, y0 + H / 2, pz - 0.11, E, E], [px, y0 + H / 2, pz - 0.1, 0.08, 0.08], [px, y0 + H / 2, pz + 0.08, 0.1, 0.1], [px, y0 + H / 2, pz + 0.11, 0.05, 0.05], [px, y0 + H / 2, pz + 0.12, E, E]], 12);
}
