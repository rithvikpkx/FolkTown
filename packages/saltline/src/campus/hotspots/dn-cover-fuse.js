// alt/dorms-north coverage: FUSE apartments (720 Northwestern Ave, 2014): five storeys of red brick with grey fibre-cement bays every
// 15-20 m, ground-floor retail (CVS, Subway) on the Northwestern Ave (west) side, flat roof with condensers. The two inner courtyards
// are not in the OSM footprint and are left out. Reference: reference/alt/fuse (aerial).
import { coverModule } from './lib/alt-dorms-north-cover.js';

export const ID = 'dn-cover-fuse';

const specs = [
  {
    id: 'way/256639574', name: 'FUSE', wall: 'brickRed', alt: { mat: 'panelGrey', maxL: 5 }, floors: 5, g: 4.8, storey: 3.2, ph: 1.2,
    base: 0.6, cornice: { h: 0.4, o: 0.1, mat: 'coping' }, belts: [4.6],
    win: { w: 1.5, h: 1.8, bay: 3.0, sill: 0.8, frame: 'bronze', cols: 2, edge: 0.8, gh: 2.6, gsill: 0.6, gw: 2.2 },
    faces: (f) => (f.n[0] < -0.8 && f.L > 8 ? 'shop' : 'punch'),
    entries: [{ dir: 'W', at: 0.55, w: 2.4, h: 2.8, cdep: 1.8 }, { dir: 'E', at: 0.5, w: 2.2, h: 2.7 }, { dir: 'N', at: 0.3, w: 2.2, h: 2.7 }],
  },
];

const M = coverModule({
  ID, view: { x: -110, z: -560, yaw: -2.5 }, specs,
  site: ({ lamp }) => { for (let z = -650; z < -575; z += 16) lamp(-80.5, z); },
});
export const lod = M.lod;
export const build = M.build;
