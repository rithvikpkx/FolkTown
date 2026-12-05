// Hotspot: north service cluster off Cherry Lane (alt/academic-eng, coverage list 4), from the ESRI aerial and OSM names:
// Physical Facilities Service Building (two-storey curved brick bar under a red standing-seam roof), Materials Management and
// Distribution Center (white-panel warehouse, docks), Printing Services (flat-roofed buff block), ADM Agricultural Innovation
// Center (brick under a red metal roof), Grounds Maintenance and Materials Management Storage (metal sheds, roll-up doors).
// No exterior photos used; coverage bar only.
import { dpModule, dpLod, hipRoof } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-north-svc';
const NONE = { t: 'none' };
const ROLL = (at, w = 4.5) => ({ at, w, h: 4.2, cmat: 'corr', cd: 0.5, shrubs: false });
const MAN = (at) => ({ at, w: 1.1, h: 2.3, cmat: 'dpanel', cd: 1.2, shrubs: false });
const shed = (id, top, doors, seed, wall = 'corr') => ({
  id, top, ph: 0.4, storey: top, ground: top, wall, tint: [0.12, 0.15, 0.18], seed, win: NONE, doors,
  plinth: { mat: 'precast', h: 0.3 }, cornice: { mat: 'white', h: 0.3, o: 0.06 }, rtu: 1,
});

const SPECS = [
  { // Physical Facilities Service Building: curved two-storey bar, red metal hip roof
    id: 'way/945408779', top: 7.6, ph: 0, storey: 3.8, ground: 3.8, wall: 'brick', roof: NONE, tint: [0.12, 0.16, 0.2], seed: 71,
    win: { t: 'punched', bay: 3.4, w: 1.8, h: 1.6, sill: 0.9, reveal: 'precast', sillBuf: 'precast' },
    doors: [{ at: [-198.1, 1398.8], w: 3.2, h: 3.0, cmat: 'silver', cd: 3.5, cw: 8, posts: true, pmat: 'white', walk: [[-198, 1386]] }, MAN([-266.5, 1531.9])],
    plinth: { mat: 'precast', h: 0.5 }, cornice: { mat: 'white', h: 0.3, o: 0.08 },
    signs: [{ text: 'PHYSICAL FACILITIES', at: [-210, 1394.5], y: 3.6, h: 0.5, o: 0.05 }],
    extra: (c) => hipRoof(c, c.top, 3.0, 6.0, { mat: 'red', ov: 0.7 }),
  },
  { // Materials Management and Distribution Center: white panel warehouse, office front north, docks east
    id: 'way/945429103', top: 8.5, ph: 0.6, storey: 4.2, ground: 4.2, wall: 'wpanel', tint: [0.12, 0.15, 0.18], seed: 72,
    win: NONE, faces: (e) => (e.n[1] < -0.7 && e.mid[1] < 1315 ? { win: { t: 'ribbon', h: 1.5, sill: 1.0, m: 1.5, mull: 3.0 } } : null),
    doors: [{ at: [-307.8, 1310.6], w: 2.4, h: 2.8, cmat: 'silver', cd: 2.5, cw: 6, walk: [[-308, 1300]] }, ROLL([-306.5, 1370]), ROLL([-306.5, 1380]), ROLL([-306.5, 1390])],
    plinth: { mat: 'precast', h: 0.3 }, cornice: { mat: 'silver', h: 0.4, o: 0.06 }, rtu: 4,
  },
  { // Printing Services Facility: one-storey buff block, ribbon windows on the north
    id: 'way/945429104', top: 6.2, ph: 0.6, storey: 6.2, ground: 6.2, wall: 'buff', tint: [0.12, 0.15, 0.18], seed: 73,
    win: NONE, faces: (e) => (e.n[1] < -0.7 ? { win: { t: 'ribbon', h: 1.4, sill: 1.1, m: 2.0, mull: 2.4 } } : null),
    doors: [{ at: [-256.9, 1305.1], w: 2.4, h: 2.7, cmat: 'silver', cd: 2.4, cw: 6, walk: [[-257, 1296]] }, ROLL([-266, 1350.4])],
    plinth: { mat: 'precast', h: 0.3 }, cornice: { mat: 'precast', h: 0.35, o: 0.06 }, rtu: 3,
  },
  { // ADM Agricultural Innovation Center: brick, red metal hip roof, entry on the road (north)
    id: 'way/945408781', top: 6.4, ph: 0, storey: 6.4, ground: 6.4, wall: 'brick', roof: NONE, tint: [0.12, 0.16, 0.2], seed: 74,
    win: { t: 'punched', bay: 4.0, w: 2.0, h: 2.6, sill: 0.8, reveal: 'precast' },
    doors: [{ at: [-470, 1203.9], w: 3.0, h: 3.0, cmat: 'silver', cd: 3.0, cw: 7, posts: true, pmat: 'white', walk: [[-470, 1194]] }, ROLL([-506, 1228.6], 5)],
    plinth: { mat: 'precast', h: 0.4 }, cornice: { mat: 'white', h: 0.3, o: 0.08 },
    signs: [{ text: 'ADM AGRICULTURAL INNOVATION CENTER', at: [-492, 1203.9], y: 3.4, h: 0.45, o: 0.05 }],
    extra: (c) => hipRoof(c, c.top, 3.6, 7.0, { mat: 'red', ov: 0.7 }),
  },
  shed('way/945408783', 6.5, [ROLL([-446, 1300]), ROLL([-446, 1312]), ROLL([-446, 1324]), ROLL([-446, 1336]), MAN([-430.5, 1291])], 75), // Grounds Maintenance
  shed('way/945408784', 6.0, [ROLL([-413.3, 1360.3]), MAN([-404.4, 1390])], 76, 'silver'), // Materials Management Storage
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: -300, z: 1290, yaw: 0 }, lod });
}
