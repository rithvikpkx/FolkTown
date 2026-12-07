// Hotspot: Tarkington Hall (1958, residence hall; H plan, the twin of Wiley Hall, which it joins at the west wing). alt/dorms-north.
// Footprint: Purdue GIS building 291 (alt-dorms-north.json, geo.ts projection) snapped to its wall lines; massing from the ESRI
// aerial (0.12 m/px), detail from the Purdue Housing photos (reference/alt/tarkington/, and the Owen and Wiley shots of the same
// 1957-58 design). The hall generator builds the hall; this module adds the site: the north court and its walks, the parking
// court shared with Wiley to the south, the Tarkington Drive side, bike parking on the Jischke side, lamps and signs.
import data from './data/alt-dorms-north.json';
import { walkNoGrass } from './lib/alt-academic-core-nograss.js';
import { hall, rectRing, TW_PAD } from './lib/alt-dorms-north-hall.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/tarkington.json';

export const ID = 'tarkington';
const VIEW = { x: -563, z: -455 };
const JOINT = -306.66; // shared wall plane with Wiley Hall's west wing

export async function build(G = {}) {
  const ring = data.gis['291'].map(([x, z]) => [x, z > -306.8 ? JOINT : z]);
  const H = hall(G, {
    id: ID, name: 'Tarkington Hall', seed: 291, brick: 0xeaa294, ring, spandrel: 0xe47c68, hopper: 0.4,
    xW: -593.1, xE: -531.66, block: [-580.9, -395.35, -543.8, -347.1],
    links: [{ z0: -360.5, z1: -354.5, lobby: true }, { z0: -389.4, z1: -384.9, lobby: false }],
    annex: [{ x0: -566.7, z0: -347.1, x1: -557.6, z1: -345.0, top: 4.2, out: 1, doors: 2 }, { x0: -557.6, z0: -347.1, x1: -552.4, z1: -343.1, top: 4.6, out: 1, doors: 1 }],
    lot: 1, sign: true, pad: TW_PAD, padKey: 'alt-dn-tw',
    skipFace: (f) => f.n[1] > 0.9 && Math.abs(f.P(0, 0, 0)[2] - JOINT) < 0.05,
    roofUnits: [[-575, -394.6, -550, -391.4, 1.6], [-566, -375, -560, -370, 1.2], [-552, -362, -548, -357.5, 1.4], [-574, -366, -571, -363, 0.9, 'stone']],
  });
  const { K, B, SITE } = H;
  // loader `noGrass`: every walk and pad this module lays, so the near-camera grass tufts stay off the paving
  const noGrass = [], walk0 = H.walk, plaza0 = H.plaza;
  H.walk = (pts, w = 2.0, buf) => { noGrass.push(...walkNoGrass([[w, pts]], 0.15)); return walk0(pts, w, buf); };
  H.plaza = (r, buf, y) => { noGrass.push(r.map((p) => [p[0], p[1]])); return plaza0(r, buf, y); };

  // ---------- parking court to the south (shared with Wiley; this half runs to the Tarkington Drive exit) ----------
  const LOT = rectRing(-580.2, -343.0, -549.0, JOINT + 0.4);
  H.plaza(LOT, B.asph, 0.04);
  H.plaza(rectRing(-566.7, -345.0, -552.4, -343.0), B.asph, 0.04);
  H.walk([[-549, -313.8], [-528, -313.8]], 7.0, B.asph); // drive out east between the two halls
  for (let z = -340.5; z < -309; z += 2.7) { K.ribbon(B.paint, [[-580, z], [-574.6, z]], 0.1, 0.052, 1); K.ribbon(B.paint, [[-554.4, z], [-549.2, z]], 0.1, 0.052, 1); }
  for (const x of [-580.4, -548.8]) H.walk([[x, -343], [x, JOINT + 0.4]], 0.25, B.conc);
  H.dumpsters(-563.5, -341.2, 0, 2);
  // lobby walks into the lot
  for (const L of SITE.lobbyFeet) {
    const a = L.f.P(L.c, 0, L.out), b = L.f.P(L.c, 0, L.out + 7.2);
    H.walk([[a[0], a[2]], [b[0], b[2]]], 3.4);
    for (const sd of [-2.2, 2.2]) { const p = L.f.P(L.c + sd, 0, L.out + 0.8), q = L.f.P(L.c + sd, 0, L.out + 6.6); H.chainPosts([[p[0], p[2]], [(p[0] + q[0]) / 2, (p[2] + q[2]) / 2], [q[0], q[2]]]); }
    const l = L.f.P(L.c - 3.4, 0, L.out + 4.5); H.poleLight(l[0], l[2], 7.5, Math.atan2(L.f.n[1], L.f.n[0]) + Math.PI);
    const t = L.f.P(L.c + 2.9, 0, L.out + 1.2); H.trash(t[0], t[2]);
  }
  // ---------- stair-bay walks out to the side walks; the side walks ----------
  for (const S of SITE.bayFeet) {
    const a = S.f.P(S.c, 0, S.out), xEnd = Math.sign(S.f.n[0]) < 0 ? -612.5 : -511.0;
    H.walk([[a[0], a[2]], [xEnd, a[2]]], 2.0);
    const t = S.f.P(S.c + 0.6, 0, S.out + 1.4); H.trash(t[0], t[2]);
  }
  H.walk([[-612.5, -440], [-612.5, -300]], 2.4);
  H.walk([[-511, -440], [-511, -300]], 2.4);
  for (let z = -432; z < -302; z += 24) { H.lamp(-614.3, z); H.lamp(-509.2, z + 12); }
  H.plaza(rectRing(-629.6, -357, -626.0, -340), B.conc, 0.045); // bike parking on the Jischke Drive walk
  H.racks(-628.4, -356, -628.4, -341, 0.65);
  H.racks(-607.4, -404, -607.4, -396, 0.5);
  H.racks(-516.4, -397, -516.4, -385, 0.55);
  // ---------- north court: walks from the court links, the arc and the diagonals; benches, lamps, picnic tables ----------
  H.walk([[-589, -389.4], [-589, -440]], 2.4);
  H.walk([[-538.5, -389.4], [-538.5, -440]], 2.4);
  H.walk([[-589, -417], [-581, -426.5], [-571, -430.5], [-556, -430.5], [-546, -426], [-538.5, -417]], 2.4);
  H.walk([[-571, -430.5], [-576, -440]], 2.2); H.walk([[-556, -430.5], [-551, -440]], 2.2);
  for (const [x, z, a] of [[-568.2, -429.2, -0.2], [-586.8, -405, Math.PI / 2], [-540.7, -405, Math.PI / 2]]) H.bench(x, z, a, 1.8);
  for (const [x, z] of [[-590.8, -398], [-590.8, -425], [-536.7, -398], [-536.7, -425], [-563.5, -432.4]]) H.lamp(x, z);
  H.picnic(-575, -409, 0.4); H.picnic(-555, -412, -0.3);
  H.callBox(-541, -392.5);
  for (const E of SITE.courtFeet) { const a = E.f.P(E.c, 0, E.out); H.walk([[a[0], a[2]], [a[0], -430.0]], 2.4); } // court entrance walk to the arc

  // ---------- trees: replant the campus trees the loader hides, plus the aerial's north-court and lot-island canopy ----------
  const [x0, z0, x1, z1] = H.bboxOf(H.ring);
  const trees = data.trees.filter(([x, z]) => x > x0 - 1.5 && x < x1 + 1.5 && z > z0 - 1.5 && z < z1 + 1.5 && !H.inVol(x, z, 1.8) && !(x > -581 && x < -548 && z > -347 && z < -300));
  for (const [x, z, sp, s] of [[-578, -418, 'oak', 1.05], [-566, -414, 'maple', 1.0], [-555, -419, 'oak', 0.95], [-583, -405, 'maple', 0.9], [-548.5, -402.6, 'spruce', 0.85],
    [-569, -403, 'locust', 0.85], [-586, -372, 'locust', 0.7], [-540, -372, 'locust', 0.7], [-586, -336, 'oak', 1.0], [-587, -318, 'maple', 0.95], [-543, -334, 'oak', 1.0],
    [-541, -322, 'maple', 0.9], [-598.6, -392, 'maple', 0.85], [-524.5, -350, 'oak', 0.9], [-524.5, -392, 'maple', 0.85]]) {
    if (!H.inVol(x, z, 1.2)) trees.push([x, z, sp, s]);
  }
  for (const L of SITE.lobbyFeet) for (const sd of [-5.6, 5.6]) { const p = L.f.P(L.c + sd, 0, L.out - 0.6); trees.push([p[0], p[2], 'spruce', 0.62]); }

  // room-kit ground floor from the plan (auto mode): the two south lobby doors open (the stair-bay doors stay shut: their
  // landings are reached by side flights); the hall's drawn steps keep their own boxes
  const h = { ...H.finish({ trees, view: VIEW, clear: [LOT] }), noGrass };
  return roomkit(null, LAYOUT, { baseY: H.baseY }).finish(h, { auto: true, stoops: false });
}
