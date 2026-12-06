// Hotspot: Wiley Hall (1958, residence hall; H plan, the mirror twin of Tarkington Hall, which it joins at the west wing). alt/dorms-north.
// Footprint: Purdue GIS building 290 (alt-dorms-north.json, geo.ts projection) snapped to its wall lines; massing from the ESRI
// aerial (reference/alt/wiley/wiley-aerial-esri.jpg), detail from the Purdue Housing and Exponent photos (reference/alt/wiley/).
// The hall generator builds the hall (shared with Owen and Tarkington); this module adds the site: the parking court to the north
// shared with Tarkington, the lobby walks with their big spruces, the south court (arc walk and the X crossing toward Wiley
// Dining Court), the Jischke and east side walks, bike parking, lamps and signs. Wiley Dining Court is its own module
// (wiley-dining.js).
import data from './data/alt-dorms-north.json';
import { hall, rectRing, TW_PAD } from './lib/alt-dorms-north-hall.js';
import { wileyLobby } from './lib/wiley-lobby.js';
import { walkNoGrass } from './lib/alt-academic-core-nograss.js';

export const ID = 'wiley';
const VIEW = { x: -563, z: -177 };
const JOINT = -306.66; // shared wall plane with Tarkington Hall's west wing
const mz = (z) => -612.96 - z; // Tarkington -> Wiley mirror (site layout of the twin courts)

export async function build(G = {}) {
  const ring = data.gis['290'].map(([x, z]) => [x, z < -306.5 ? JOINT : z]);
  const H = hall(G, {
    id: ID, name: 'Wiley Hall', seed: 290, brick: 0xeaa294, ring, spandrel: 0xe8806c, hopper: 0.4,
    xW: -593.3, xE: -531.85, block: [-581.1, -265.7, -544.05, -217.5],
    links: [{ z0: -258.4, z1: -252.4, lobby: true }, { z0: -228.0, z1: -223.4, lobby: false }],
    annex: [{ x0: -566.85, z0: -267.84, x1: -557.72, z1: -265.7, top: 4.2, out: -1, doors: 2 }, { x0: -557.72, z0: -269.65, x1: -552.55, z1: -265.7, top: 4.6, out: -1, doors: 1 }],
    lot: -1, sign: true, pad: TW_PAD, padKey: 'alt-dn-tw',
    // the upper lounge's block windows (N face x -581.1..-566.5, W face) are clear glass, so the lounge reads from outside
    blockClear: (f, a, b) => { const p = f.P(0, 0, 0), m = f.P((a + b) / 2, 0, 0); return (f.n[1] < -0.9 && Math.abs(p[2] + 265.7) < 0.05 && m[0] < -566.5) || (f.n[0] < -0.9 && Math.abs(p[0] + 581.1) < 0.05 && m[2] > -265.7 && m[2] < -242.9); },
    openLobby: (v) => v.wx === -593.3, // the west lobby's storefront is enterable (lib/wiley-lobby.js draws the rooms behind it)
    skipFace: (f) => f.n[1] < -0.9 && Math.abs(f.P(0, 0, 0)[2] - JOINT) < 0.05,
    stairAlong: (f) => (f.P(1, 0, 0)[2] - f.P(0, 0, 0)[2] > 0 ? 1 : -1), // mirrored: flights run south, away from the lot
    roofUnits: [[-575, -221.7, -550, -218.5, 1.6], [-566, -243, -560, -238, 1.2], [-552, -255.5, -548, -251, 1.4], [-574, -250, -571, -247, 0.9, 'stone']],
  });
  const { K, B, SITE } = H;
  // loader `noGrass`: every walk and pad this module lays, so the near-camera grass tufts stay off the paving
  const noGrass = [], walk0 = H.walk, plaza0 = H.plaza;
  H.walk = (pts, w = 2.0, buf) => { noGrass.push(...walkNoGrass([[w, pts]], 0.15)); return walk0(pts, w, buf); };
  H.plaza = (r, buf, y) => { noGrass.push(r.map((p) => [p[0], p[1]])); return plaza0(r, buf, y); };

  // ---------- parking court to the north (shared with Tarkington, whose half runs on to the Tarkington Drive exit) ----------
  const LOT = rectRing(-580.2, JOINT + 0.4, -549.0, -269.6);
  H.plaza(LOT, B.asph, 0.04);
  H.plaza(rectRing(-566.85, -269.6, -552.55, -267.8), B.asph, 0.04);
  for (let z = -272.6; z > -305; z -= 2.7) { K.ribbon(B.paint, [[-580, z], [-574.6, z]], 0.1, 0.052, 1); K.ribbon(B.paint, [[-554.4, z], [-549.2, z]], 0.1, 0.052, 1); }
  for (const x of [-580.4, -548.8]) H.walk([[x, -269.6], [x, JOINT + 0.4]], 0.25, B.conc);
  H.dumpsters(-561.0, -271.6, Math.PI, 2);
  // lobby walks into the lot (photo: chain posts either side, Purdue pole light, a trash can at the foot of the steps)
  for (const L of SITE.lobbyFeet) {
    const a = L.f.P(L.c, 0, L.out), b = L.f.P(L.c, 0, L.out + 7.2);
    H.walk([[a[0], a[2]], [b[0], b[2]]], 3.4);
    for (const sd of [-2.2, 2.2]) { const p = L.f.P(L.c + sd, 0, L.out + 0.8), q = L.f.P(L.c + sd, 0, L.out + 6.6); H.chainPosts([[p[0], p[2]], [(p[0] + q[0]) / 2, (p[2] + q[2]) / 2], [q[0], q[2]]]); }
    const l = L.f.P(L.c - 3.4, 0, L.out + 4.5); H.poleLight(l[0], l[2], 7.5, Math.atan2(L.f.n[1], L.f.n[0]) + Math.PI);
    const t = L.f.P(L.c + 2.9, 0, L.out + 1.2); H.trash(t[0], t[2]);
    // photo: clipped hedges either side of the steps, from the stair cheeks out to the storefront corners
    for (const sg of [-1, 1]) { const pts = []; for (let s = 2.3; s <= 4.75; s += 0.6) { const p = L.f.P(L.c + sg * s, 0, L.out - 1.1); pts.push([p[0], p[2]]); } H.shrubs(pts, 0.55, 0.95); }
    const lz = [L.f.P(L.c - 1.8, 0, 0), L.f.P(L.c + 1.8, 0, L.out + 0.2)]; // the stair + landing footprint
    noGrass.push(rectRing(Math.min(lz[0][0], lz[1][0]), Math.min(lz[0][2], lz[1][2]), Math.max(lz[0][0], lz[1][0]), Math.max(lz[0][2], lz[1][2])));
  }
  // ---------- stair-bay walks out to the side walks; the side walks ----------
  for (const S of SITE.bayFeet) {
    const a = S.f.P(S.c, 0, S.out), xEnd = Math.sign(S.f.n[0]) < 0 ? -612.5 : -511.0;
    H.walk([[a[0], a[2]], [xEnd, a[2]]], 2.0);
    const t = S.f.P(S.c + 0.6, 0, S.out + 1.4); H.trash(t[0], t[2]);
  }
  H.walk([[-612.5, -306], [-612.5, -168]], 2.4);
  H.walk([[-511, -306], [-511, -168]], 2.4);
  for (let z = -300; z < -172; z += 24) { H.lamp(-614.3, z + 12); H.lamp(-509.2, z); }
  H.plaza(rectRing(-629.6, -273, -626.0, -256), B.conc, 0.045); // bike parking on the Jischke Drive walk
  H.racks(-628.4, -272, -628.4, -257, 0.6);
  H.racks(-607.4, -217, -607.4, -209, 0.5);
  H.plaza(rectRing(-509.6, -264, -505.4, -248), B.conc, 0.045); H.racks(-507.5, -263, -507.5, -249, 0.7); // aerial: rows of bikes on the east lawn
  H.plaza(rectRing(-509.6, -230, -505.4, -214), B.conc, 0.045); H.racks(-507.5, -229, -507.5, -215, 0.65);
  // ---------- south court: walks from the court links, the arc, the X crossing toward the dining court; benches, lamps ----------
  H.walk([[-588.5, -223.4], [-588.5, -168]], 2.4); // aerial: the west link door walk runs straight to the dining court
  H.walk([[-538.5, -223.4], [-538.5, -200], [-534, -190], [-522, -176], [-516, -168]], 2.4);
  H.walk([[-588.5, -208], [-581, -197.5], [-571, -191.5], [-563, -190], [-555, -191.5], [-545, -197.5], [-538.5, -207]], 2.4);
  H.walk([[-600, -177], [-563, -190], [-526, -177]], 2.4); // the X: two diagonals crossing at the bottom of the arc
  H.walk([[-588.5, -184.5], [-563, -190], [-538, -184.5]], 2.0);
  for (const [x, z, a] of [[-568.2, -193.0, 0.2], [-586.3, -212, Math.PI / 2], [-540.7, -212, Math.PI / 2]]) H.bench(x, z, a, 1.8);
  for (const [x, z] of [[-590.8, -214], [-590.8, -190], [-536.3, -214], [-536.3, -192], [-563.5, -187.4]]) H.lamp(x, z);
  H.picnic(-575, mz(-409), 0.4); H.picnic(-552, -201, -0.3);
  H.callBox(-541, -220.6);
  for (const E of SITE.courtFeet) { const a = E.f.P(E.c, 0, E.out); H.walk([[a[0], a[2]], [a[0], -190.6]], 2.4); } // court entrance walk to the arc
  H.shrubs([[-592.3, -262.6], [-591.0, -263.6], [-534.0, -262.6], [-535.4, -263.5]], 0.7, 0.85);

  // ---------- trees: replant the campus trees the loader hides, plus the aerial's lot-strip and south-court canopy ----------
  const [x0, z0, x1, z1] = H.bboxOf(H.ring);
  const trees = data.trees.filter(([x, z]) => x > x0 - 1.5 && x < x1 + 1.5 && z > z0 - 1.5 && z < z1 + 1.5 && !H.inVol(x, z, 1.8) && !(x > -581 && x < -548 && z > -307 && z < -266));
  for (const [x, z, sp, s] of [[-575, -207, 'oak', 1.05], [-571.5, -211, 'maple', 1.0], [-553, -208, 'oak', 1.0], [-583, -201, 'maple', 0.9], [-546, -213, 'oak', 0.95],
    [-569, -200, 'locust', 0.85], [-586, -241, 'locust', 0.7], [-540, -241, 'locust', 0.7], [-586.5, -294, 'oak', 1.0], [-587, -279, 'maple', 0.95], [-542, -296, 'oak', 1.0],
    [-541, -281, 'maple', 0.9], [-598.6, -214, 'maple', 0.85], [-524.5, -262, 'oak', 0.9], [-524.5, -222, 'maple', 0.85], [-600, -182, 'oak', 1.0], [-528, -182, 'maple', 0.95]]) {
    if (!H.inVol(x, z, 1.2)) trees.push([x, z, sp, s]);
  }
  // photo: big spruces either side of the lobby walks, taller than Tarkington's
  for (const L of SITE.lobbyFeet) for (const sd of [-5.8, 5.8]) { let p = L.f.P(L.c + sd, 0, L.out - 0.4); if (p[0] > -585) p = L.f.P(L.c + sd * 0.72, 0, L.out - 0.4); trees.push([p[0], p[2], 'spruce', 0.85]); } // the block-side one kept clear of the lounge windows

  // ---------- the west lobby + upper lounge interior (lib/wiley-lobby.js); stand-in room faces behind the storefront for when the
  // interior is not shown (beyond `see`): back, side walls, floor and ceiling just outside the interior's own faces ----------
  { const q = (b, p) => b.q(p[0], p[1], p[2], p[3], 0.5, 0.5);
    q(H.B.vest, [[-581.2, 0.85, -252.61], [-593.0, 0.85, -252.61], [-593.0, 6.5, -252.61], [-581.2, 6.5, -252.61]]);
    q(H.B.vest, [[-593.05, 0.85, -258.1], [-593.05, 0.85, -252.61], [-593.05, 6.5, -252.61], [-593.05, 6.5, -258.1]]);
    for (const [z0, z1, y0, y1] of [[-258.1, -254.25, 0.85, 6.5], [-252.8, -252.61, 0.85, 6.5], [-254.25, -252.8, 0.85, 2.85], [-254.25, -252.8, 5.0, 6.5]]) q(H.B.vest, [[-581.15, y0, z1], [-581.15, y0, z0], [-581.15, y1, z0], [-581.15, y1, z1]]);
    q(H.B.vfloor, [[-593.0, 0.8, -252.61], [-581.2, 0.8, -252.61], [-581.2, 0.8, -258.1], [-593.0, 0.8, -258.1]]);
    q(H.B.vceil, [[-593.0, 6.55, -258.1], [-581.2, 6.55, -258.1], [-581.2, 6.55, -252.61], [-593.0, 6.55, -252.61]]);
    // the upper lounge behind its clear windows: back walls (E, S), floor and ceiling just outside the interior's faces
    q(H.B.vest, [[-566.45, 2.85, -265.3], [-566.45, 2.85, -243.25], [-566.45, 5.95, -243.25], [-566.45, 5.95, -265.3]]);
    q(H.B.vest, [[-566.45, 2.85, -243.25], [-580.7, 2.85, -243.25], [-580.7, 5.95, -243.25], [-566.45, 5.95, -243.25]]);
    q(H.B.vfloor, [[-580.7, 2.82, -243.25], [-566.45, 2.82, -243.25], [-566.45, 2.82, -265.3], [-580.7, 2.82, -265.3]]);
    q(H.B.vceil, [[-580.7, 5.95, -265.3], [-566.45, 5.95, -265.3], [-566.45, 5.95, -243.25], [-580.7, 5.95, -243.25]]);
  }
  const WL = wileyLobby(H.baseY, { btop: H.Y.BTOP, ltop: H.Y.LTOP });
  const res = H.finish({ trees, view: VIEW, clear: [LOT] });
  // collision: the west lobby link prism goes (the interior has its walls, floor and roof slab); the block prism loses the
  // lounge corner (x -581.1..-566.07, z -265.7..-242.9), replaced by two prisms round it
  const bb = (p) => { const xs = p.map((v) => v[0]), zs = p.map((v) => v[1]); return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]; };
  const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 0.05);
  const blk = res.solids.find((s) => near(bb(s.poly), [-581.1, -265.7, -544.05, -217.5]));
  res.solids = res.solids.filter((s) => s !== blk && !near(bb(s.poly), [-593.3, -258.4, -581.1, -252.4]));
  if (blk) for (const r of [[-566.07, -265.7, -544.05, -217.5], [-581.1, -242.9, -566.07, -217.5]]) res.solids.push({ ...blk, poly: rectRing(...r) });
  res.solids.push(...WL.solids); res.boxes.push(...WL.boxes);
  return { ...res, noGrass, navOpen: WL.navOpen, interiorBoxes: WL.interiorBoxes, lights: WL.lights, interior: WL.interior, update() { WL.update(); } };
}
