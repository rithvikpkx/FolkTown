// Hotspot: Owen Hall (1958, men's residence hall; H plan). alt/dorms-north hero build.
// Footprint: Purdue GIS building 38 (alt-dorms-north.json, geo.ts projection) snapped to its wall lines; massing, section and
// detail from the ESRI aerial (0.12 m/px) and the Purdue Housing photos (reference/alt/owen/). The hall generator
// (lib/alt-dorms-north-hall.js) builds the wings, stair bays, lobbies, commons block and dock; this module adds Owen's site:
// the north parking court and dock yard, the south lawn with its walks, bike parking on the west walk, lamps, signs.
import data from './data/alt-dorms-north.json';
import { walkNoGrass } from './lib/alt-academic-core-nograss.js';
import { hall, rectRing } from './lib/alt-dorms-north-hall.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/owen.json';

export const ID = 'owen';
const VIEW = { x: -560, z: -470 };

export async function build(G = {}) {
  // GIS draws the east wing's inner face at x -529.96; the aerial and the matching west wing put it at -531.6
  const ring = data.gis['38'].map(([x, z]) => [x > -530.3 && x < -529.6 ? -531.6 : x, z]);
  const H = hall(G, {
    id: ID, name: 'Owen Hall', seed: 38, brick: 0xf4aa9c, ring, spandrel: 0x7cc4c0, hopper: 0.35,
    xW: -591.74, xE: -531.6, block: [-580.34, -577.0, -543.6, -529.1],
    links: [{ z0: -569.75, z1: -564.0, lobby: true }, { z0: -539.5, z1: -535.1, lobby: false }],
    annex: [{ x0: -571, z0: -583, x1: -557, z1: -577.0, top: 4.2, out: -1, doors: 2 }, { x0: -543.6, z0: -535.1, x1: -531.6, z1: -527.3, top: 3.9, out: 1, style: 'glass', canopy: 2.2 }],
    lot: -1, sign: true,
    pad: rectRing(-618, -615, -505, -492),
    roofUnits: [[-577, -534.6, -547, -531.2, 1.6], [-569, -549, -563, -545, 1.2], [-552, -571, -548.5, -567.5, 1.4], [-575, -562, -572, -559, 0.9, 'stone']],
  });
  const { K, B, yAt, SITE } = H;
  // loader `noGrass`: every walk and pad this module lays, so the near-camera grass tufts stay off the paving
  const noGrass = [], walk0 = H.walk, plaza0 = H.plaza;
  H.walk = (pts, w = 2.0, buf) => { noGrass.push(...walkNoGrass([[w, pts]], 0.15)); return walk0(pts, w, buf); };
  H.plaza = (r, buf, y) => { noGrass.push(r.map((p) => [p[0], p[1]])); return plaza0(r, buf, y); };

  // ---------- north parking court (between the wings, off the drive on the north edge) ----------
  H.plaza(rectRing(-588.5, -612, -537.5, -583.6), B.asph, 0.04);
  for (const [x0, x1] of [[-586.5, -581.7], [-544.3, -539.5]]) for (let z = -611; z < -586; z += 2.7) K.ribbon(B.paint, [[x0, z], [x1, z]], 0.1, 0.052, 1);
  for (const x of [-581.4, -544.6]) H.walk([[x, -611.5], [x, -586]], 0.25, B.conc); // curbs
  // dock yard: dumpsters and a grease bin east of the doors
  H.dumpsters(-554.5, -586.2, 0, 2);
  // lobby walks: from the steps north into the lot, with chain posts and Purdue lamps
  for (const L of SITE.lobbyFeet) {
    const a = L.f.P(L.c, 0, L.out), b = L.f.P(L.c, 0, L.out + 9);
    H.walk([[a[0], a[2]], [b[0], b[2]]], 3.4);
    for (const sd of [-2.2, 2.2]) { const p = L.f.P(L.c + sd, 0, L.out + 0.8), q = L.f.P(L.c + sd, 0, L.out + 8); H.chainPosts([[p[0], p[2]], [(p[0] + q[0]) / 2, (p[2] + q[2]) / 2], [q[0], q[2]]]); }
    const l = L.f.P(L.c - 3.4, 0, L.out + 5); H.poleLight(l[0], l[2], 7.5, Math.atan2(L.f.n[1], L.f.n[0]) + Math.PI);
    const t = L.f.P(L.c + 2.9, 0, L.out + 1.2); H.trash(t[0], t[2]);
  }
  // ---------- stair-bay walks out to the side walks ----------
  for (const S of SITE.bayFeet) {
    const a = S.f.P(S.c, 0, S.out), side = Math.sign(S.f.n[0]), xEnd = side < 0 ? -612.5 : -512.5;
    H.walk([[a[0], a[2]], [xEnd, a[2]]], 2.0);
    const t = S.f.P(S.c - 2.2, 0, S.out - 0.4); H.trash(t[0], t[2]);
  }
  // west walk (Jischke side) and east walk (Ford side), with lamps
  H.walk([[-612.5, -614], [-612.5, -494]], 2.4);
  H.walk([[-512.5, -614], [-512.5, -494]], 2.4);
  for (let z = -606; z < -495; z += 24) { H.lamp(-614.3, z); H.lamp(-510.7, z + 12); }
  // bike parking on the west walk (aerial: the paved bay at x -617..-607, z -523..-506)
  H.plaza(rectRing(-617.5, -524, -613.6, -505), B.conc, 0.045);
  H.racks(-616.2, -523, -616.2, -506, 0.6);
  H.racks(-607.5, -588, -607.5, -580, 0.5);
  H.racks(-516.6, -560, -516.6, -546, 0.5);
  // ---------- south lawn (aerial): court-link doors, the lounge east of the block, curving walks out to Stadium Avenue ----------
  H.plaza(rectRing(-543.4, -527.3, -531.6, -524.6), B.conc, 0.045);
  const arc = [[-588, -534.6], [-588, -516], [-583, -510.5], [-574, -505], [-563, -502.5], [-552, -504.5], [-543.5, -509], [-538.5, -515], [-538.5, -524.6]];
  H.walk(arc, 2.4);
  H.walk([[-538.5, -509], [-537.5, -488]], 2.4);
  H.walk([[-563, -502.5], [-571, -494], [-582, -488]], 2.2);
  H.walk([[-563, -502.5], [-555, -494], [-548, -488]], 2.2);
  H.walk([[-616, -492.5], [-507, -492.5]], 2.6);
  for (const [x, z, a] of [[-575.5, -503.6, 0.45], [-551, -502.6, -0.3], [-590, -520, Math.PI / 2], [-536.4, -518, Math.PI / 2]]) H.bench(x, z, a, 1.8);
  for (const [x, z] of [[-590.2, -527], [-585.5, -512], [-566, -500.6], [-547, -505], [-536.3, -500], [-600, -490.8], [-523, -490.8]]) H.lamp(x, z);
  H.callBox(-541, -511.6);
  H.picnic(-571, -518, 0.3); H.picnic(-556, -515, -0.2); H.picnic(-598.4, -525, 1.57);
  for (const E of SITE.courtFeet) { const a = E.f.P(E.c, 0, E.out); H.walk([[a[0], a[2]], [a[0], -503.0]], 2.4); } // court entrance walk to the arc
  // foundation shrubs at the wing ends (the block's court beds come from the hall generator)
  H.shrubs([[-603.5, -497.5], [-596, -497.5], [-529, -497.5], [-521, -497.5]], 0.65, 0.8);

  // ---------- trees: replant the campus trees the loader hides around the footprint, plus the aerial's south-court canopy ----------
  const [x0, z0, x1, z1] = H.bboxOf(H.ring);
  const trees = data.trees.filter(([x, z]) => x > x0 - 1.5 && x < x1 + 1.5 && z > z0 - 1.5 && z < z1 + 1.5 && !H.inVol(x, z, 1.8) && !(x > -589 && x < -537 && z > -612 && z < -583));
  for (const [x, z, sp, s] of [[-584, -522, 'oak', 1.05], [-576, -526, 'maple', 0.95], [-566, -521.5, 'oak', 1.1], [-556, -519.5, 'maple', 1.0], [-547, -522.5, 'oak', 0.9],
    [-579, -513, 'maple', 0.9], [-568, -510.5, 'locust', 0.95], [-552, -510, 'oak', 1.0], [-596.6, -520, 'maple', 0.85], [-596.4, -541, 'locust', 0.8],
    [-586, -554, 'locust', 0.75], [-538, -556, 'locust', 0.75], [-524, -521, 'oak', 0.9], [-526, -539, 'maple', 0.8], [-597, -584, 'spruce', 0.8], [-526, -592, 'spruce', 0.75]]) {
    if (!H.inVol(x, z, 1.2)) trees.push([x, z, sp, s]);
  }
  // blue spruces flanking the lobby steps (housing photos)
  // (east one sat 0.4 m off the east wing's inner face, its crown through the brick: step in until clear of every volume, else skip)
  for (const L of SITE.lobbyFeet) for (const sd of [-1, 1]) {
    for (const off of [5.6, 4.8, 4.0]) { const p = L.f.P(L.c + sd * off, 0, L.out - 0.6); if (!H.inVol(p[0], p[2], 2.0)) { trees.push([p[0], p[2], 'spruce', 0.62]); break; } }
  }

  // room-kit ground floor from the plan (auto mode): the two north lobby doors open (the stair-bay
  // doors stay shut: their landings are reached by side flights); the hall's drawn steps keep their own boxes
  const h = { ...H.finish({ trees, view: VIEW, replaces: [], clear: [rectRing(-588.5, -612, -537.5, -583.6)] }), noGrass };
  return roomkit(null, LAYOUT, { baseY: H.baseY }).finish(h, { auto: true, stoops: false });
}
