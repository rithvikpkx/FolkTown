// alt/dorms-north coverage: the north row along Northwestern Ave / Fowler Ave (New Chauncey edge).
//   Delta Tau Delta (400 Northwestern Ave, way/860901808): Tudor Revival chapter house; brick ground storey, cream stucco above,
//     steep shingle gables, white sash windows, entry towards the street. Three stepped ranges follow the OSM footprint.
//   Our Saviour Lutheran Church (300 W Fowler Ave, way/860901797): steep gable nave (eave ~5 m, ridge 14.8 m from lidar), flat
//     one-storey wing on the south and a low angled narthex on the north-west corner; tan brick, tall narrow windows, a cross.
// No free photos on Commons; the aerial (reference/alt/northrow) is low resolution, so materials follow the style descriptions.
import { coverModule, FRAT } from './lib/alt-dorms-north-cover.js';

export const ID = 'dn-cover-northrow';

const TUDOR = { ...FRAT, wall: 'stucco', roof: 'gable', timber: true, lower: { mat: 'brickBrown', h: 3.6, trim: 'stone' }, rise: 5.2, ov: 0.45, base: 0.5,
  win: { ...FRAT.win, w: 1.1, h: 1.6, bay: 2.6, cols: 3, rows: [0.6], lintel: false },
  entries: [{ dir: 'road', w: 1.6, h: 2.4, kind: 'door', leaf: 'door', surround: 'stone', canopy: false }] };

const specs = [
  {
    ...TUDOR, id: 'way/860901808', name: 'Delta Tau Delta',
    parts: [
      { rect: [341.7, -114.6, 361.1, -97.9] },
      { rect: [344.1, -97.9, 363.8, -85.4], entries: [], rise: 4.6 },
      { rect: [345.7, -85.4, 359.9, -74.3], entries: [], floors: 2, rise: 4.2 },
    ],
  },
  {
    id: 'way/860901797', name: 'Our Saviour Lutheran Church', wall: 'brickTan', solidParts: true, base: 0.5,
    win: { w: 1.0, h: 3.4, bay: 3.2, sill: 0.9, frame: 'bronze', cols: 1, rows: [0.33, 0.66], edge: 2.0 },
    parts: [
      { rect: [461.2, -75.2, 484, -53.1], roof: 'gable', roofMat: 'shingle', floors: 1, g: 5.0, rise: 9.8, ov: 0.6 },
      { rect: [471.3, -53.1, 483.9, -46], floors: 1, g: 4.0, ph: 0.6, win: { w: 1.6, h: 1.5, bay: 3.0, sill: 1.0, frame: 'bronze', cols: 2 },
        entries: [{ dir: 'S', at: 0.5, w: 2.2, h: 2.6, cdep: 1.8 }] },
      { ring: [[461.2, -60.5], [456.9, -57.3], [462.1, -50.6], [465.6, -53.1]], floors: 1, g: 4.2, ph: 0.6, faces: () => 'blank',
        entries: [{ dir: 'W', at: 0.5, w: 2.0, h: 2.6, kind: 'door', leaf: 'door', surround: 'stone', canopy: false }] },
    ],
    extra: ({ K, B }) => { // slim steel cross on the north gable apex area, standing on the narthex corner
      const x = 459.3, z = -57.0; K.box(B.silver, x - 0.12, 4.8, z - 0.12, x + 0.12, 10.5, z + 0.12, 1); K.box(B.silver, x - 1.0, 8.6, z - 0.12, x + 1.0, 8.85, z + 0.12, 1);
    },
  },
];

const M = coverModule({ ID, view: { x: 410, z: -60, yaw: 0.6 }, specs });
export const lod = M.lod;
export const build = M.build;
