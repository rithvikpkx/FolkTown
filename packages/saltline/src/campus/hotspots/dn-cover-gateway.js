// alt/dorms-north coverage: Dudley Hall (Gateway Complex, 2022) and Ralph & Bettye Bailey Hall (2014), north of State Street on the
// Northwestern Ave side. Built by the coverage kit from the OSM footprints (lidar tops); references in reference/alt/dudley, reference/alt/bailey.
import { coverModule } from './lib/alt-dorms-north-cover.js';
import { fillPoly } from './lib/common.js';

export const ID = 'dn-cover-gateway';
const DUD = 'way/1383852533', BAI = 'way/332361174';
// Dudley: the tall bar (x 187-286, z -1.4..21.8) and the low saw-tooth glass arcade along its south side (OSM vertices with z > 21.7)
const DUD_MAIN = [[187.1, 21.9], [285.8, 21.7], [285.6, 2.8], [216.2, 3.5], [216.7, 0], [215.5, -1.4], [193.4, -1.4], [192.2, -0.2], [192, 2.4], [192.6, 3.7], [186.9, 3.8]];
const DUD_SAW = [[187.1, 21.9], [190.3, 21.9], [189, 28.6], [195.5, 29.7], [195.4, 30.5], [196.6, 30.7], [196.9, 28.6], [202.4, 29.6], [202.3, 30.5], [203.4, 30.7], [203.8, 28.6], [209.3, 29.7], [209.2, 30.6], [210.4, 30.8], [210.8, 28.5], [216.3, 29.6], [216.1, 30.5], [217.3, 30.8], [217.8, 28.4], [223.3, 29.5], [223.1, 30.4], [224.3, 30.6], [224.7, 28.4], [230.3, 29.5], [230.1, 30.3], [231.2, 30.5], [231.6, 28.5], [237.2, 29.6], [237, 30.3], [238.2, 30.5], [238.6, 28.4], [244.1, 29.6], [243.9, 30.3], [245.1, 30.6], [245.7, 28.2], [251.1, 29.4], [250.9, 30.3], [252, 30.5], [252.5, 28.1], [257.9, 29.4], [257.7, 30.3], [258.9, 30.6], [259.4, 27.9], [264.9, 29.2], [264.7, 30.4], [265.9, 30.6], [266.4, 28], [274.1, 30], [274.8, 27.6], [276.1, 27.9], [277.2, 23.3], [275.8, 23], [276.1, 21.7]];

const specs = [
  {
    id: DUD, name: 'Dudley Hall', solidParts: true,
    parts: [
      { ring: DUD_MAIN, wall: 'brickRed', floors: 4, g: 5.2, storey: 4.4, ph: 1.2, base: 0.7, cornice: { h: 0.5, o: 0.1, mat: 'silver' },
        win: { w: 2.6, h: 2.7, bay: 3.6, sill: 0.8, edge: 1.4, cols: 2, frame: 'silver', gh: 3.4, gsill: 0.6, sillMat: 'silver' },
        faces: (f) => (f.n[1] > 0.6 && f.L > 30 ? 'curtain' : 'punch'), cbay: 1.8, cframe: 'silver',
        entries: [{ dir: 'N', at: 0.45, w: 3.2, h: 3.2 }, { dir: 'W', at: 0.5, w: 2.4 }] },
      { ring: DUD_SAW, wall: 'brickRed', floors: 1, g: 5.6, ph: 0.6, plant: false,
        faces: (f) => (f.L > 4 && f.n[1] > 0.3 ? 'curtain' : 'blank'), cbay: 1.4, cframe: 'silver', entries: [{ dir: 'S', at: 0.5, w: 2.4, h: 3.0, canopy: false }] },
    ],
    extra: ({ K, B, parts }) => { // rooftop mechanical penthouse (grey panel screen) where the aerial shows the plant
      const Hw = parts[0].b.Hw, r = [[204, 5], [231, 5], [231, 17], [204, 17]];
      K.prism(B.panelGrey, r, Hw, Hw + 4.2, 1 / 2.4, 1 / 2.4, { top: false }); fillPoly(B.membrane, r, Hw + 4.2, 0.5); fillPoly(K.F.membrane, r, Hw + 4.2, 0.5);
      K.prism(K.F.panelGrey, r, Hw, Hw + 4.2, 1, 1, { top: false });
    },
  },
  {
    id: BAI, name: 'Ralph & Bettye Bailey Hall', solidParts: true,
    wall: 'brickRed', base: 0.9, win: { w: 1.8, h: 2.5, bay: 3.6, sill: 0.9, lintel: true, frame: 'bronze', cols: 2 },
    parts: [
      { rect: [326.1, -8.3, 346.6, 27.1], roof: 'hip', roofMat: 'metalRoof', floors: 2, g: 4.2, storey: 3.6, rise: 3.0, ov: 0.6, belts: [4.0] },
      { rect: [346.6, 4.2, 352.8, 27.2], floors: 2, g: 3.6, storey: 3.0, ph: 0.6, cornice: true, plant: false },
      { rect: [335, 27.1, 343.8, 32.4], floors: 2, g: 3.6, storey: 3.0, ph: 0.8, cornice: true, plant: false, win: { w: 1.6, h: 2.3, bay: 3.0, sill: 0.9, lintel: true, frame: 'bronze', cols: 2 },
        entries: [{ dir: 'S', at: 0.5, w: 2.4, h: 2.8, surround: 'stone', cmat: 'stone' }] },
    ],
  },
];

const M = coverModule({ ID, view: { x: 300, z: 60, yaw: 2.6 }, specs });
export const lod = M.lod;
export const build = M.build;
