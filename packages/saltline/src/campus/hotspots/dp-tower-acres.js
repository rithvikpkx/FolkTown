// Hotspot: Tower Acres fraternity and cooperative houses, coverage batch 5 (alt/academic-eng): the fourteen unnamed OSM house
// footprints between the airport road and the golf course, plus Fairway Cooperative. One parametric spec per footprint: red or
// brown brick, two to four storeys (lidar ridge minus the roof rise), white-trimmed punched windows, a hipped shingle roof over
// the whole ring (lib hipRoof), and a white-columned entrance porch on the longest street-facing side. Coverage bar only.
import { dpModule, dpLod, hipRoof, DATA, ccw } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'dp-tower-acres';
const IDS = ['way/301841609', 'way/301841333', 'way/301841601', 'way/301841608', 'way/301841328', 'way/301841602', 'way/301841607', 'way/301841603', 'way/301841331', 'way/301841330', 'way/301841329', 'way/301841256', 'way/301841332', 'way/301841257', 'way/220568267'];
const WALLS = ['brick', 'brickD', 'brickO', 'brick', 'brickD', 'buff'];

function house(id, k) {
  const d = DATA[id], ring = ccw(d.ring);
  // longest edge = front; narrowest width ~ smallest bbox side in the edge frame (for the roof inset)
  let best = null; for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!best || L > best.L) best = { i, a, b, L }; }
  const e = [(best.b[0] - best.a[0]) / best.L, (best.b[1] - best.a[1]) / best.L]; let w = 0;
  for (const p of ring) w = Math.max(w, Math.abs((p[0] - best.a[0]) * e[1] - (p[1] - best.a[1]) * e[0]));
  const rise = d.hsrc === 'lidar' ? Math.min(4.5, Math.max(2.6, w * 0.22)) : 2.8;
  const eave = d.hsrc === 'lidar' ? Math.max(6.2, d.top - rise) : 6.4, storey = eave / Math.max(2, Math.round(eave / 3.2));
  const inset = Math.min(w * 0.3, 5.5, rise / 0.45);
  const mid = [(best.a[0] + best.b[0]) / 2, (best.a[1] + best.b[1]) / 2], wall = WALLS[k % WALLS.length];
  return {
    id, top: eave, ph: 0, storey, ground: storey, wall, roof: { t: 'none' }, tint: [0.15, 0.17, 0.2], seed: k * 13 + 3,
    win: { t: 'punched', bay: 3.0, w: 1.2, h: Math.min(1.7, storey - 1.3), sill: 0.9, cols: 2, reveal: 'white', frame: 'white', sillBuf: 'precast' },
    doors: [{ at: mid, w: 2.0, h: 2.6, cmat: 'white', cd: 2.8, cw: 6.5, posts: true, pr: 0.2, pmat: 'white', pd: 6, walk: [[mid[0] + (best.b[1] - best.a[1]) / best.L * 14, mid[1] - (best.b[0] - best.a[0]) / best.L * 14]] }],
    plinth: { mat: 'precast', h: 0.5 }, cornice: { mat: 'white', h: 0.3, o: 0.08 },
    extra: (c) => hipRoof(c, c.top, rise, inset, { mat: k % 3 === 1 ? 'shingleG' : 'shingle' }),
  };
}
const SPECS = IDS.map(house);

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: -940, z: -560, yaw: Math.PI }, lod });
}
