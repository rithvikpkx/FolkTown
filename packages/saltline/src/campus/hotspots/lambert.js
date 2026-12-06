// Lambert (Ward L.) Fieldhouse and Gymnasium (1937) — alt/athletics.
// build(G, zone) -> { id, group, terrainAware, solids, clear, replaces, footprints, view, stats, update }.
// Red brick on a white limestone base, three storeys of steel-sash windows in continuous white sill / head bands, stepped
// limestone pilaster towers at the entrances, and the fieldhouse hall behind under a big gabled roof (ridge east-west) whose
// end walls rise into stepped Art Deco gables with tall limestone fins and glass slots between (Tichnor postcard 77515).
// Footprint: OSM way 128488701 (world metres, data/athletics-bldgs.json). Built in world axes (frame yaw 0 at C).
// Interior (alt/context, interiors phase): the fieldhouse hall and the west-tower vestibule live in lib/lambert-interior.js
// (lazy meshes, eager colliders). Edits here for it: the west tower face opens on the storefront (a dark void quad stands in
// while the interior is hidden), the flat H3 cap only covers the front block (the hall is hollow under the gable roof), and
// the OSM-ring / hall-rect solids became a shell (north strip, west / east walls around the vestibule, front block, gable
// tops, stepped roof bands) around the interior's own colliders; the terrain is sunk under the floors.
import { DoubleSide, Group, MeshStandardMaterial } from 'three';
import { Buf, std } from './lib/common.js';
import { lambertInterior, LAMBERT_INT as LI } from './lib/lambert-interior.js';
import { canvasTex, lodPump, sumTris } from './lib/g7-extras-kit.js';
import { boxL, brickTex, concreteTex, fillRing, frame, hex, panelTex, prismL, qn, ringArea, wall } from './lib/alt-athletics-kit.js';
import data from './data/athletics-bldgs.json';

const ID = 'lambert';
const RAW = data.polys['way/128488701'];
const C = [-156.0, -544.5];
const F = frame(C, 0);
const RING = RAW.map(([x, z]) => F.l(x, z)); // local = world - C
const H3 = 14.5; // three-storey eave / parapet
const BASE = 2.6; // limestone base
const FLOORS = [[3.5, 5.9], [7.3, 9.7], [11.1, 13.2]];
// hall (gabled fieldhouse roof, ridge along x) over the north block
const HX0 = -204.6 - C[0], HX1 = -112.2 - C[0], HZ0 = -591.3 - C[1], HZ1 = -539.2 - C[1], RIDGE = 23.1;
const HZM = (HZ0 + HZ1) / 2;
// limestone pilaster entrance towers (OSM bumps): west, east, south
const TOWERS = [
  { x0: -208.3 - C[0], x1: -204.1 - C[0], z0: -579.6 - C[1], z1: -551.5 - C[1], n: [-1, 0] },
  { x0: -112.4 - C[0], x1: -108.3 - C[0], z0: -578.7 - C[1], z1: -554.0 - C[1], n: [1, 0] },
  { x0: -165.9 - C[0], x1: -151.6 - C[0], z0: -505.2 - C[1], z1: -497.9 - C[1], n: [0, 1] },
];
const inTower = (x, z, m = 0.3) => TOWERS.find((t) => x >= t.x0 - m && x <= t.x1 + m && z >= t.z0 - m && z <= t.z1 + m);

function sashTex() { // steel-sash window: dark glass, 6 horizontal lights, centre mullion, white frame
  return canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#e9e6dc'; g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3a4652'); gr.addColorStop(1, '#1d252d');
    g.fillStyle = gr; g.fillRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#d8d6ce';
    for (let i = 1; i < 6; i++) g.fillRect(8, 8 + ((h - 16) * i) / 6 - 2, w - 16, 4);
    g.fillRect(w / 2 - 3, 8, 6, h - 16);
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(12, 12, w / 2 - 18, (h - 16) / 6 - 6);
  }, { repeat: false });
}

export async function build(G = {}) {
  const T = G.terrain && !G.terrain.flat ? G.terrain : null;
  const Y0 = T ? T.footprintBaseY(RAW) : 2.4;
  const ter = (x, z) => { if (!T) return -0.4; const [X, Z] = F.w(x, z); return T.heightAt(X, Z) - Y0; };
  const int = lambertInterior(Y0);
  if (T && T.flattenPoly) { // terrain sunk under the hall / vestibule floors, the west apron levelled to the door sill
    for (const p of int.pads) {
      let lo = Infinity; const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]);
      for (let x = Math.min(...xs); x <= Math.max(...xs); x += 1) for (let z = Math.min(...zs); z <= Math.max(...zs); z += 1) lo = Math.min(lo, T.heightAt(x, z));
      T.flattenPoly(p, Math.min(lo, Y0) - 0.6, 0.25);
    }
    T.flattenPoly(int.apron, Y0 - 0.02, 4, { paved: true });
  }

  const M = {
    brick: std({ map: brickTex(21, [166, 64, 46]), vertexColors: true, roughness: 0.9 }),
    stone: std({ map: concreteTex(7, '#e8e3d6'), vertexColors: true, roughness: 0.85 }),
    sash: std({ map: sashTex(), roughness: 0.25, metalness: 0.3 }),
    roof: std({ map: panelTex('#e2ddd6', 0.6), vertexColors: true, roughness: 0.7, metalness: 0.1, side: DoubleSide }),
    glass: std({ color: 0x1f2830, roughness: 0.15, metalness: 0.5 }),
  };
  M.sash.map.anisotropy = 8;
  const NB = { brick: new Buf(M.brick, true), stone: new Buf(M.stone, true), sash: new Buf(M.sash), roof: new Buf(M.roof, true), glass: new Buf(M.glass) };
  const FB = { brick: new Buf(M.brick, true), roof: new Buf(M.roof, true), stone: new Buf(M.stone, true) };
  const c = { brick: hex('#ffffff'), brickD: hex('#d8cfc8'), stone: hex('#ffffff'), stoneD: hex('#cfcabd'), roof: hex('#a85a42'), flat: hex('#9a9893'), cope: hex('#f2efe6') };
  const cw = ringArea(RING) < 0;
  const out = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); return cw ? [-dz / L, dx / L] : [dz / L, -dx / L]; };
  const solids = [];
  const W = (p) => F.w(p[0], p[1]);

  // ---- three-storey shell on the OSM ring: plinth down to the terrain, limestone base, brick, coping
  const yLow = Math.min(-0.6, ...RING.map(([x, z]) => ter(x, z) - 0.3));
  for (let i = 0; i < RING.length; i++) {
    const a = RING[i], b = RING[(i + 1) % RING.length], n = out(a, b), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.2) continue;
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], tw = inTower(mid[0], mid[1]);
    const top = tw ? H3 + 2.2 : H3;
    // the west tower face opens on the interior's storefront (z SF0..SF1, up to its head TRH)
    const door = tw === TOWERS[0] && n[0] < -0.9;
    const tz = (zw) => (zw - C[1] - a[1]) / (b[1] - a[1]);
    const t0 = door ? Math.min(tz(LI.SF0), tz(LI.SF1)) : 0, t1 = door ? Math.max(tz(LI.SF0), tz(LI.SF1)) : 0;
    const at = (tt) => [a[0] + (b[0] - a[0]) * tt, a[1] + (b[1] - a[1]) * tt];
    if (door) {
      for (const [p, q, u] of [[a, at(t0), 0], [at(t1), b, t1 * L]]) {
        wall(NB.stone, p, q, yLow, BASE, n, 0.5, c.stone, u);
        wall(NB.stone, p, q, BASE, top, n, 0.5, c.stone, u);
      }
      wall(NB.stone, at(t0), at(t1), LI.TRH, top, n, 0.5, c.stone, t0 * L);
    } else {
      wall(NB.stone, a, b, yLow, BASE, n, 0.5, c.stone);
      wall(tw ? NB.stone : NB.brick, a, b, BASE, top, n, 0.5, tw ? c.stone : c.brick);
    }
    wall(FB.brick, a, b, yLow, H3, n, 0.5, tw ? c.stone : c.brick);
    // coping (white, protruding) and base course
    const o = (p, d) => [p[0] + n[0] * d, p[1] + n[1] * d];
    const t = [n[1], -n[0]];
    const ea = [a[0] - t[0] * 0.12, a[1] - t[1] * 0.12], eb = [b[0] + t[0] * 0.12, b[1] + t[1] * 0.12];
    wall(NB.stone, o(ea, 0.14), o(eb, 0.14), top - 0.55, top, n, 0.5, c.cope);
    qn(NB.stone, [o(ea, 0.14)[0], top, o(ea, 0.14)[1]], [o(eb, 0.14)[0], top, o(eb, 0.14)[1]], [eb[0], top, eb[1]], [ea[0], top, ea[1]], [0, 1, 0], undefined, c.cope);
    if (door) {
      wall(NB.stone, o(ea, 0.1), o(at(t0), 0.1), BASE - 0.25, BASE + 0.05, n, 0.5, c.stoneD);
      wall(NB.stone, o(at(t1), 0.1), o(eb, 0.1), BASE - 0.25, BASE + 0.05, n, 0.5, c.stoneD);
    } else wall(NB.stone, o(ea, 0.1), o(eb, 0.1), BASE - 0.25, BASE + 0.05, n, 0.5, c.stoneD);
    if (tw) continue;
    // windows: groups of five wide steel sashes (2.75 m bays, slim mullions) between 3.3 m brick piers, as the postcard;
    // continuous white sill and head bands per floor
    const BAY = 2.75, GP = 3.3, nb = Math.floor((L - 1.2) / BAY);
    const slots = []; // [s, e] along the wall
    {
      const per = 5 * BAY + GP, ng = Math.max(1, Math.floor((L - 2 + GP) / per));
      const used = ng * per - GP, rest = L - 2 - used;
      let s = 1 + rest / 2;
      if (ng * per - GP > L - 2) { // short wall: plain bays
        const n = Math.floor((L - 1.2) / BAY), s1 = (L - n * BAY) / 2;
        for (let k = 0; k < n; k++) slots.push([s1 + k * BAY + 0.12, s1 + (k + 1) * BAY - 0.12]);
      } else for (let gI = 0; gI < ng; gI++) {
        for (let k = 0; k < 5; k++) slots.push([s + k * BAY + 0.12, s + (k + 1) * BAY - 0.12]);
        s += per;
      }
    }
    if (nb >= 1) {
      for (const [y0, y1] of FLOORS) {
        wall(NB.stone, o(ea, 0.09), o(eb, 0.09), y0 - 0.32, y0, n, 0.5, c.cope);
        wall(NB.stone, o(ea, 0.09), o(eb, 0.09), y1, y1 + 0.3, n, 0.5, c.cope);
        for (const yy of [y0, y1 + 0.3]) qn(NB.stone, [o(ea, 0.09)[0], yy, o(ea, 0.09)[1]], [o(eb, 0.09)[0], yy, o(eb, 0.09)[1]], [eb[0], yy, eb[1]], [ea[0], yy, ea[1]], [0, yy === y0 ? 1 : 1, 0], undefined, c.cope);
        for (const [s, e] of slots) {
          const pa = o([a[0] + (t[0] * s), a[1] + (t[1] * s)], 0.03), pb = o([a[0] + (t[0] * e), a[1] + (t[1] * e)], 0.03);
          qn(NB.sash, [pa[0], y0, pa[1]], [pb[0], y0, pb[1]], [pb[0], y1, pb[1]], [pa[0], y1, pa[1]], [n[0], 0, n[1]], [[0, 0], [1, 0], [1, 1], [0, 1]]);
        }
      }
      // basement lights in the limestone base (3.3 m rhythm, kept inside the wall: nb counts 2.75 m sash bays)
      const nl = Math.floor((L - 1.2) / 3.3), sl = (L - nl * 3.3) / 2;
      for (let k = 0; k < nl; k++) {
        const s = sl + k * 3.3 + 0.9, e = s + 1.5;
        const pa = o([a[0] + t[0] * s, a[1] + t[1] * s], 0.03), pb = o([a[0] + t[0] * e, a[1] + t[1] * e], 0.03);
        if (Math.min(ter(...pa), ter(...pb)) > 0.9) continue;
        qn(NB.glass, [pa[0], 1.0, pa[1]], [pb[0], 1.0, pb[1]], [pb[0], 1.9, pb[1]], [pa[0], 1.9, pa[1]], [n[0], 0, n[1]]);
      }
    }
  }
  // flat cap over the front block only (the hall under the gable roof is hollow now), and the slit east of the east gable
  const SZ = LI.SZ, FRONT = [[-204.666, SZ], ...RAW.slice(5, 19), [-112.548, SZ]];
  fillRing(NB.brick, FRONT.map(([x, z]) => F.l(x, z)), H3 - 0.05, c.flat);
  fillRing(NB.brick, [[-112.3, -590.8], [-111.95, -590.8], [-111.95, -578.6], [-112.3, -578.6]].map(([x, z]) => F.l(x, z)), H3 - 0.05, c.flat);
  fillRing(FB.roof, RING, H3, c.flat);

  // ---- pilaster towers: vertical limestone fins with dark glass slots, stepped tops
  for (const tw of TOWERS) {
    const along = tw.n[0] === 0 ? 'x' : 'z';
    const s0 = along === 'x' ? tw.x0 : tw.z0, s1 = along === 'x' ? tw.x1 : tw.z1, Ls = s1 - s0;
    const face = tw.n[0] === -1 ? tw.x0 : tw.n[0] === 1 ? tw.x1 : tw.z1;
    const P = (s, d) => (along === 'x' ? [s, face + tw.n[1] * d] : [face + tw.n[0] * d, s]);
    const nf = Math.max(5, Math.round(Ls / 2.4)), mid = (nf - 1) / 2;
    for (let k = 0; k < nf; k++) {
      const s = s0 + ((k + 0.5) * Ls) / nf, hw = 0.45, h = H3 + 2.2 + Math.max(0, 3.6 - Math.abs(k - mid) * 1.2);
      const [ax, az] = P(s - hw, 0), [bx, bz] = P(s + hw, 0.55);
      boxL(NB.stone, Math.min(ax, bx), Math.max(ax, bx), BASE, h, Math.min(az, bz), Math.max(az, bz), k % 2 ? c.stone : c.stoneD, 0.5);
      if (k < nf - 1) { // glass slot between fins
        const ga = P(s + hw, 0.04), gb = P(s0 + ((k + 1.5) * Ls) / nf - hw, 0.04);
        qn(NB.glass, [ga[0], BASE + 1.2, ga[1]], [gb[0], BASE + 1.2, gb[1]], [gb[0], H3 - 0.8, gb[1]], [ga[0], H3 - 0.8, ga[1]], [tw.n[0], 0, tw.n[1]]);
      }
    }
    // entrance doors at the base (south tower) / stone steps; the west tower's are the interior's storefront
    const da = P(s0 + Ls * 0.3, 0.05), db = P(s0 + Ls * 0.7, 0.05);
    if (tw !== TOWERS[0]) qn(NB.glass, [da[0], 0, da[1]], [db[0], 0, db[1]], [db[0], BASE + 0.4, db[1]], [da[0], BASE + 0.4, da[1]], [tw.n[0], 0, tw.n[1]]);
    fillRing(NB.stone, [[tw.x0, tw.z0], [tw.x1, tw.z0], [tw.x1, tw.z1], [tw.x0, tw.z1]], H3 + 2.2, c.cope);
  }

  // ---- fieldhouse hall: gabled roof (ridge along x) with stepped Art Deco gable walls at both ends
  const roofY = (z) => H3 + (RIDGE - H3) * (1 - Math.abs(z - HZM) / ((HZ1 - HZ0) / 2));
  for (const B of [NB.roof, FB.roof]) for (const [za, zb] of [[HZ0 - 0.6, HZM], [HZM, HZ1 + 0.6]]) {
    const ya = za < HZM ? H3 - 0.25 : RIDGE, yb = zb > HZM ? H3 - 0.25 : RIDGE;
    qn(B, [HX0 + 0.3, ya, za], [HX1 - 0.3, ya, za], [HX1 - 0.3, yb, zb], [HX0 + 0.3, yb, zb], [0, 1, za < HZM ? -0.4 : 0.4], [[0, 0], [(HX1 - HX0) / 4, 0], [(HX1 - HX0) / 4, 7], [0, 7]], c.roof);
  }
  const NS = 7; // steps per side
  for (const [xg, nx] of [[HX0, -1], [HX1, 1]]) {
    const xi = xg + (nx < 0 ? 0.0 : -0.8), xo = xi + 0.8;
    for (let k = 0; k < NS * 2; k++) {
      const za = HZ0 + ((HZ1 - HZ0) * k) / (NS * 2), zb = HZ0 + ((HZ1 - HZ0) * (k + 1)) / (NS * 2);
      const h = Math.max(roofY(za), roofY(zb)) + 1.0;
      boxL(NB.brick, xi, xo, H3 - 0.2, h, za, zb, c.brick, 0.5, { sides: nx < 0 ? 'wns' : 'ens' });
      boxL(NB.stone, xi - 0.05, xo + 0.05, h, h + 0.35, za - 0.05, zb + 0.05, c.cope, 0.5);
      boxL(FB.brick, xi, xo, H3 - 0.2, h, za, zb, c.brick, 0.5, { sides: nx < 0 ? 'wns' : 'ens' });
    }
    // tall limestone fins with glass slots across the gable centre, from the base course to above the stepped parapet
    const nf = 9, span = 22, zc = HZM;
    for (let k = 0; k < nf; k++) {
      const z = zc - span / 2 + (k * span) / (nf - 1), h = roofY(z) + 2.6;
      const x0 = nx < 0 ? HX0 - 0.7 : HX1 + 0.1, x1 = nx < 0 ? HX0 - 0.1 : HX1 + 0.7;
      // only where the gable face is the outer wall (the pilaster towers stand in front of the lower part)
      boxL(NB.stone, Math.min(x0, x1), Math.max(x0, x1), H3 - 0.6, h, z - 0.38, z + 0.38, k % 2 ? c.stone : c.stoneD, 0.5);
      boxL(FB.stone, Math.min(x0, x1), Math.max(x0, x1), H3 - 0.6, h, z - 0.5, z + 0.5, c.stone, 0.5, { sides: nx < 0 ? 'wns' : 'ens' });
      if (k < nf - 1) {
        const zA = z + 0.38, zB = z + span / (nf - 1) - 0.38, xs = nx < 0 ? HX0 - 0.05 : HX1 + 0.05;
        qn(NB.glass, [xs, H3, zA], [xs, H3, zB], [xs, Math.min(roofY(zA), roofY(zB)) + 0.4, zB], [xs, Math.min(roofY(zA), roofY(zB)) + 0.4, zA], [nx, 0, 0]);
      }
    }
  }
  // ---- shell colliders around the interior (world): its own colliders carry the floors, balconies, storefront and vestibule
  {
    const { WX, EX, NZ, VX1, VZ0, VZ1, VH, OZ0, OZ1, OH, roofY: rY, DECK } = LI, TT = Y0 + H3 + 2.2, GT = Y0 + RIDGE + 1.1;
    const fx0 = LI.faceX(VZ0), fx1 = LI.faceX(VZ1);
    const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    solids.push(
      { poly: [[-204.0, -591.55], [-111.97, -590.74], [-111.975, NZ], [-204.012, NZ]], topY: Y0 + H3 },
      { poly: [[-204.012, NZ], [WX, NZ], [WX, OZ0], [VX1, OZ0], [VX1, VZ0], [fx0, VZ0], [-208.09, -579.56], [-204.1, -579.53]], topY: TT },
      { poly: [[VX1, OZ1], [WX, OZ1], [WX, SZ], [-204.666, SZ], [-204.56, -551.53], [-208.33, -551.57], [fx1, VZ1], [VX1, VZ1]], topY: TT },
      { poly: FRONT.map((p) => p.slice()), topY: Y0 + H3 },
      { poly: [[EX, NZ], [-111.975, NZ], [-112.07, -578.66], [-108.33, -578.63], [-108.54, -554.03], [-112.43, -554.07], [-112.548, SZ], [EX, SZ]], topY: TT },
      { poly: rect(-204.6, NZ, WX, SZ), baseY: Y0 + VH, topY: GT, proxyFrom: Y0 },
      { poly: rect(VX1, OZ0, WX, OZ1), baseY: Y0 + OH, topY: Y0 + VH, noProxy: true },
      { poly: [[fx0, VZ0], [VX1, VZ0], [VX1, VZ1], [fx1, VZ1]], baseY: Y0 + VH, topY: TT, proxyFrom: Y0 },
      { poly: rect(EX, NZ, -112.2, SZ), baseY: Y0 + H3, topY: GT, proxyFrom: Y0 },
    );
    // the gable roof as 12 stepped bands per slope (top at the band's mid roof height, base above the deck)
    const NBND = 12;
    for (const [zo, zr] of [[NZ, HZM + C[1]], [SZ, HZM + C[1]]]) for (let k = 0; k < NBND; k++) {
      const za = zo + ((zr - zo) * k) / NBND, zb = zo + ((zr - zo) * (k + 1)) / NBND;
      solids.push({ poly: rect(-204.6, Math.min(za, zb), -112.2, Math.max(za, zb)), baseY: Y0 + DECK(zb) + 0.05, topY: Y0 + rY((za + zb) / 2) + 0.1, proxyFrom: Y0 });
    }
    solids.push(...int.solids);
  }

  // ---- assemble
  const near = new Group(), far = new Group();
  for (const b of Object.values(NB)) if (b.tris) near.add(b.mesh());
  // dark void over the storefront while the interior is not shown (the loader owns its visibility)
  const VB = new Buf(M.glass), vx = LI.SFX - 0.03 - C[0], vz0 = LI.SF0 - C[1], vz1 = LI.SF1 - C[1];
  qn(VB, [vx, 0, vz0], [vx, 0, vz1], [vx, LI.TRH, vz1], [vx, LI.TRH, vz0], [-1, 0, 0]);
  const voidMesh = VB.mesh(); near.add(voidMesh);
  for (const b of Object.values(FB)) if (b.tris) { const m = b.mesh(); m.castShadow = false; far.add(m); }
  far.visible = false;
  const group = new Group(); group.name = ID;
  const inner = new Group(); inner.position.set(C[0], Y0, C[1]);
  inner.add(near, far); group.add(inner);
  group.add(lodPump(near, far, C, 300));
  const vwx = -236, vwz = -466, tx = -160, tz = -548;
  return {
    id: ID, group, terrainAware: true, solids,
    boxes: int.boxes, interiorBoxes: int.interiorBoxes, lights: int.lights, navOpen: int.navOpen, interior: int.interior, noGrass: int.noGrass,
    clear: [RAW], footprints: [RAW], replaces: ['way/128488701'],
    view: { x: vwx, z: vwz, yaw: Math.atan2(-(tx - vwx), -(tz - vwz)) },
    update() { int.update(); voidMesh.visible = !int.isShown(); },
    stats: { tris: sumTris(NB), trisFar: sumTris(FB), draws: near.children.length, drawsFar: far.children.length, solids: solids.length, Y0, centre: C },
  };
}
