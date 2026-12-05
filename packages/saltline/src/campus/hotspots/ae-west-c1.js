// Hotspot: west of US-231, coverage batch C1 (alt/academic-eng, far-west list), from the ESRI aerial and OSM tags:
// Schweitzer Engineering Laboratories (rotated square, brick, two storeys, brown hipped ring round a flat membrane top),
// Purdue Technology and Aerospace (flat-roofed two-storey panel office with a high-bay south wing and a glass corner entry),
// First United Methodist Church (brick under green standing-seam hips), the Purdue Early Care and Education Center (one-storey
// brick under brown shingle hips), and the four-building commercial row at x -1360..-1275 (flat white roofs, storefront glass,
// the north one with a brown mansard band and a gabled entry). No exterior photos used; coverage bar only.
import { dpModule, dpLod, hipRoof } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-west-c1';
const NONE = { t: 'none' };
const SHOP = { t: 'ribbon', h: 2.3, sill: 0.5, m: 1.0, mull: 2.4 };
const facing = (dx, dz) => (e) => (e.n[0] * dx + e.n[1] * dz > 0.7 ? { win: SHOP } : null);
const shopDoor = (at) => ({ at, w: 2.0, h: 2.5, cmat: 'dpanel', cd: 1.4 });

const SPECS = [
  { // Schweitzer Engineering Laboratories (SEL)
    id: 'way/874229043', top: 8.4, ph: 0, storey: 4.2, ground: 4.2, wall: 'brick', tint: [0.14, 0.17, 0.2], seed: 31,
    win: { t: 'punched', bay: 3.4, w: 2.2, h: 2.0, sill: 0.9, reveal: 'precast', frame: 'frame' },
    doors: [{ at: [-2274.5, 45.5], w: 3.2, h: 3.0, cmat: 'white', cd: 4.0, cw: 9, posts: true, pmat: 'white', walk: [[-2264, 56]] }],
    plinth: { mat: 'precast', h: 0.5 }, roof: { t: 'none' }, cornice: { mat: 'precast', h: 0.4, o: 0.1 },
    signs: [{ text: 'SEL', at: [-2263, 33.5], y: 5.2, h: 1.0, o: 0.06, color: '#c8102e' }],
    extra: (c) => hipRoof(c, c.top, 2.6, 7.5, { mat: 'shingle', ov: 0.6, cap: 'membrane' }),
  },
  { // Purdue Technology and Aerospace: light panel office bar, high-bay wing to the south
    id: 'way/676161130', top: 8.0, ph: 0.8, storey: 4.0, ground: 4.0, wall: 'wpanel', tint: [0.12, 0.16, 0.2], seed: 32,
    win: { t: 'ribbon', h: 1.6, sill: 1.0, m: 1.2, mull: 3.0 },
    faces: (e) => (e.mid[1] > 425 ? { win: NONE, wall: 'silver' } : null),
    doors: [{ at: [-2207, 418], w: 3.0, h: 3.0, cmat: 'dpanel', cd: 3.0, cw: 7, posts: true, pmat: 'dpanel', walk: [[-2212, 428]] }],
    plinth: { mat: 'precast', h: 0.4 }, cornice: { mat: 'dpanel', h: 0.5, o: 0.1 }, rtu: 4,
    signs: [{ text: 'PURDUE TECHNOLOGY AND AEROSPACE', at: [-2230, 415], y: 5.0, h: 0.5, o: 0.05, color: '#2a2e33' }],
  },
  { // First United Methodist Church: brick, tall windows, green metal hips
    id: 'way/301913300', top: 5.4, ph: 0, storey: 5.4, ground: 5.4, wall: 'brick', tint: [0.15, 0.17, 0.2], seed: 33,
    win: { t: 'punched', bay: 3.6, w: 1.2, h: 3.0, sill: 1.0, reveal: 'precast', frame: 'white' },
    doors: [{ at: [-1908, 214.5], w: 2.6, h: 2.8, cmat: 'white', cd: 3.0, cw: 7, posts: true, pmat: 'white', walk: [[-1908, 224]] }],
    plinth: { mat: 'precast', h: 0.5 }, roof: { t: 'none' }, cornice: { mat: 'white', h: 0.3, o: 0.08 },
    signs: [{ text: 'FIRST UNITED METHODIST CHURCH', at: [-1950, 201], y: 3.2, h: 0.4, o: 0.05 }],
    extra: (c) => hipRoof(c, c.top, 4.6, 8.5, { mat: 'metalG', ov: 0.7 }),
  },
  { // Early Care and Education Center: one storey, brick, brown shingle hips, entry vestibule on the west
    id: 'way/874208040', top: 3.8, ph: 0, storey: 3.8, ground: 3.8, wall: 'brickO', tint: [0.15, 0.17, 0.2], seed: 34,
    win: { t: 'punched', bay: 3.2, w: 1.6, h: 1.6, sill: 0.8, reveal: 'white', frame: 'white' },
    doors: [{ at: [-1629, 278.5], w: 2.2, h: 2.5, cmat: 'white', cd: 2.6, cw: 6, posts: true, pmat: 'white', walk: [[-1640, 278.5]] }],
    plinth: { mat: 'precast', h: 0.4 }, roof: { t: 'none' }, cornice: { mat: 'white', h: 0.25, o: 0.06 },
    signs: [{ text: 'EARLY CARE AND EDUCATION CENTER', at: [-1624, 255], y: 2.7, h: 0.35, o: 0.05 }],
    extra: (c) => hipRoof(c, c.top, 2.6, 5.0, { mat: 'shingle', ov: 0.7 }),
  },
  { // commercial row, north: brick with a brown mansard band, gabled entry facing south
    id: 'way/283526731', top: 4.6, ph: 0, storey: 4.6, ground: 4.6, wall: 'brick', tint: [0.12, 0.15, 0.18], seed: 35,
    win: { t: 'punched', bay: 3.4, w: 1.8, h: 2.0, sill: 0.8, reveal: 'precast' }, faces: facing(0, 1),
    doors: [shopDoor([-1303, 166.5])], plinth: { mat: 'precast', h: 0.3 }, roof: { t: 'none' },
    extra: (c) => hipRoof(c, c.top, 1.6, 1.6, { mat: 'shingle', ov: 0.5, cap: 'membrane' }),
  },
  { // commercial row, middle west: flat, storefront on the walkway (east)
    id: 'way/283526729', top: 5.0, ph: 0.8, storey: 5.0, ground: 5.0, wall: 'buff', tint: [0.12, 0.15, 0.18], seed: 36,
    win: NONE, faces: facing(1, 0), doors: [shopDoor([-1329, 210]), shopDoor([-1329, 236])],
    plinth: { mat: 'precast', h: 0.3 }, cornice: { mat: 'precast', h: 0.4, o: 0.08 }, rtu: 3,
  },
  { // commercial row, middle east: flat, storefront on the walkway (west)
    id: 'way/256639576', top: 5.0, ph: 0.8, storey: 5.0, ground: 5.0, wall: 'brickD', tint: [0.12, 0.15, 0.18], seed: 37,
    win: NONE, faces: facing(-1, 0), doors: [shopDoor([-1313, 200]), shopDoor([-1313, 222])],
    plinth: { mat: 'precast', h: 0.3 }, cornice: { mat: 'precast', h: 0.4, o: 0.08 }, rtu: 2,
  },
  { // commercial row, south: big flat block, storefronts and gabled entries on the south (car park)
    id: 'way/283526730', top: 5.6, ph: 0.8, storey: 5.6, ground: 5.6, wall: 'buff', tint: [0.12, 0.15, 0.18], seed: 38,
    win: NONE, faces: facing(0, 1), doors: [shopDoor([-1326, 297]), shopDoor([-1307, 304.5]), shopDoor([-1347, 305])],
    plinth: { mat: 'precast', h: 0.3 }, cornice: { mat: 'precast', h: 0.45, o: 0.08 }, rtu: 5,
  },
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: -1800, z: 250, yaw: 0 }, lod });
}
