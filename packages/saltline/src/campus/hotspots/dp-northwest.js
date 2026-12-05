// Hotspot: northwest campus utilities and services, coverage batch 4 (alt/academic-eng): Northwest Chiller Plant, its cooling
// tower, the long service shed west of it, Purdue Fire Department. Fire station read against Flickr RickM2007 / danonbike photos
// (reference/alt/dp); the plant from the ESRI aerial. One round each, coverage bar only.
import { dpModule, dpLod } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'dp-northwest';
const NONE = { t: 'none' };

// overhead door on face f centred at s: white sectional panel with a glazed band, steel jamb trim
function ohd(K, B, f, s, w, h, o = {}) {
  K.blk(B.ohd, f, s - w / 2, 0, s + w / 2, h, -0.02, 0.05);
  if (o.band !== false) K.blk(B.dpanel, f, s - w / 2 + 0.25, h * 0.55, s + w / 2 - 0.25, h * 0.55 + 0.45, 0.05, 0.07);
  for (let y = 0.6; y < h - 0.2; y += 0.6) K.blk(B.frame, f, s - w / 2, y - 0.02, s + w / 2, y + 0.02, 0.05, 0.065);
  K.blk(B[o.trim ?? 'steel'], f, s - w / 2 - 0.15, 0, s - w / 2, h + 0.15, -0.02, 0.1); K.blk(B[o.trim ?? 'steel'], f, s + w / 2, 0, s + w / 2 + 0.15, h + 0.15, -0.02, 0.1);
  K.blk(B[o.trim ?? 'steel'], f, s - w / 2 - 0.15, h, s + w / 2 + 0.15, h + 0.15, -0.02, 0.1);
}

const SPECS = [
  { // Northwest Chiller Plant: tall single volume, brick base, ribbed metal upper walls with big louvre panels, roll-up doors
    id: 'way/283275006', storey: 10.9, ground: 10.9, wall: 'corr', ph: 0.6, tint: [0.16, 0.18, 0.2],
    win: NONE,
    faces: () => ({ strata: [{ y1: 4.2, wall: 'brick', win: NONE }, { wall: 'corr', win: NONE }] }),
    doors: [{ at: [-972, -194.1], w: 1.8, h: 2.6, canopy: false, shrubs: false }],
    aprons: [[[-958, -194.3], [-946, -194.3], [-946, -184], [-958, -184]]],
    signs: [{ text: 'NORTHWEST CHILLER PLANT', at: [-966, -194.1], y: 4.8, h: 0.45 }],
    plinth: { mat: 'precast', h: 0.4 }, cornice: { mat: 'steel', h: 0.4, o: 0.08 }, rtu: 3,
    extra: ({ K, B, face }) => {
      const s = face(5); ohd(K, B, s, s.at(-952, -194.1), 4.6, 5.0, { band: false });
      for (const [i, n] of [[6, 4], [5, 3], [1, 2]]) { const f = face(i); for (let k = 0; k < n; k++) { const c = (f.L * (k + 0.5)) / n; if (i === 5 && Math.abs(c - f.at(-952, -194.1)) < 5) continue; K.blk(B.dpanel, f, c - 2.2, 5.6, c + 2.2, 8.6, 0, 0.08); for (let y = 5.8; y < 8.5; y += 0.25) K.blk(B.steel, f, c - 2.1, y, c + 2.1, y + 0.05, 0.08, 0.14); } }
    },
  },
  { // cooling tower: four fan cells in a row on a concrete basin, ribbed FRP casing, louvred air inlets, fan stacks on top
    id: 'way/1196645144', top: 7.4, ph: 0.0, storey: 7.4, wall: 'corr', win: NONE, roof: { t: 'flat' },
    faces: () => ({ strata: [{ y1: 0.8, wall: 'precast', win: NONE }, { wall: 'corr', win: NONE }] }),
    extra: ({ K, B, F, top, face }) => {
      for (const i of [1, 3]) { const f = face(i); K.blk(B.dpanel, f, 0.6, 1.0, f.L - 0.6, 4.2, 0, 0.06); for (let y = 1.15; y < 4.1; y += 0.22) K.blk(B.steel, f, 0.6, y, f.L - 0.6, y + 0.05, 0.06, 0.16); }
      for (let k = 0; k < 4; k++) { const x = -933.5 + 37.3 * (k + 0.5) / 4, z = -203; K.cyl(B.corr, x, z, 3.7, top, top + 2.3, 20); K.cyl(F.corr, x, z, 3.7, top, top + 2.3, 10); K.cyl(B.iron, x, z, 3.3, top + 2.25, top + 2.3, 20); }
      for (const z of [-212.4, -193.6]) K.box(B.steel, -933.5, top, z - 0.03, -896.2, top + 1.1, z + 0.03); // handrails
    },
  },
  { // long service shed: ribbed metal walls, low flat roof, roll-up doors on the east side
    id: 'way/301911802', storey: 5.6, ground: 5.6, wall: 'corr', ph: 0.3, win: NONE,
    faces: (e) => (e.i === 0 ? { win: { t: 'punched', bay: 9.0, w: 1.2, h: 1.0, sill: 3.4, reveal: 'corr' } } : null),
    doors: [{ at: [-1008.8, -340], w: 1.0, h: 2.2, canopy: false, shrubs: false }],
    aprons: [[[-1008.6, -336], [-1008.7, -306], [-998, -306], [-998, -336]]],
    extra: ({ K, B, face }) => { const f = face(0); for (const z of [-331, -321, -311]) ohd(K, B, f, f.at(-1008.8, z), 3.6, 4.0, { band: false }); },
  },
  { // Purdue Fire Department: low red-brown brick station, deep red metal fascia, three white sectional apparatus doors on the
    // south, a lower office wing with a picture window and the station sign, flagpole on the lawn
    id: 'way/158620152', storey: 4.9, ground: 4.9, wall: 'brickD', ph: 0.3, tint: [0.15, 0.17, 0.2],
    win: { t: 'punched', bay: 4.5, w: 1.4, h: 1.3, sill: 1.1, reveal: 'precast' },
    faces: (e) => (e.i === 5 ? { win: NONE } : null),
    doors: [{ at: [-825.8, -53], w: 1.8, h: 2.6, cmat: 'red', cd: 1.8 }],
    aprons: [[[-837.2, -32.1], [-824.6, -31.8], [-824.6, -16], [-837.2, -16]]],
    signs: [{ text: 'PURDUE FIRE DEPARTMENT', at: [-844.5, -35.4], y: 1.6, h: 0.35, o: 0.05 }],
    cornice: { mat: 'red', h: 0.85, o: 0.45 }, rtu: 2,
    extra: ({ K, B, face }) => {
      const f = face(5); for (const d of [-4.25, 0, 4.25]) ohd(K, B, f, f.L / 2 + d, 3.5, 3.9, { trim: 'red' });
      K.cyl(B.steel, -846, -24, 0.07, 0, 10.5, 8);
    },
  },
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: -880, z: -120, yaw: 0 }, lod });
}
