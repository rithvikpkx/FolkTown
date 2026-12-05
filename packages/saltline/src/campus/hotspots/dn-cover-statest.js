// alt/dorms-north coverage: the State Street / Vine Street block east of the Union.
//   Hi Vine (302 Vine St, 2019): five storeys over shops; light fibre-cement panels with red-brick piers on the short jogs and a
//     brick base, big silver-framed windows, flat white membrane roof (aerial). Shops on the State St (south) and Vine (west) faces.
//   Granite Student Living (way/301838019): four storeys of tan siding on a two-storey brick base under a grey hip roof (aerial ridge).
//   Kappa Sigma (way/671108496): brick house, two hipped wings in grey shingle (aerial), white porch on the street.
// References: reference/alt/statest (aerial).
import { coverModule, FRAT } from './lib/alt-dorms-north-cover.js';

export const ID = 'dn-cover-statest';

const specs = [
  {
    id: 'way/860826644', name: 'Hi Vine', wall: 'panelWhite', alt: { mat: 'brickRed', maxL: 7.5 }, g: 4.6, storey: 3.1, ph: 1.0,
    lower: { mat: 'brickRed', h: 4.6, trim: 'stone' }, cornice: { h: 0.35, o: 0.2, mat: 'silver' }, base: 0.5,
    win: { w: 2.1, h: 2.0, bay: 3.3, sill: 0.6, frame: 'silver', cols: 2, edge: 0.9 },
    faces: (f) => ((f.n[1] > 0.8 || f.n[0] < -0.8) && f.L > 8 ? 'shop' : 'punch'),
    entries: [{ dir: 'S', at: 0.35, w: 2.4, h: 2.8, cdep: 1.6 }, { dir: 'W', at: 0.25, w: 2.2, h: 2.8, cdep: 1.4 }, { dir: 'E', at: 0.5, w: 2.0, h: 2.6 }],
  },
  {
    id: 'way/301838019', name: 'Granite Student Living', wall: 'sidingTan', roof: 'hip', roofMat: 'shingle', g: 3.8, storey: 3.1, floors: 5, rise: 4.0, ov: 0.6,
    lower: { mat: 'brickBrown', h: 6.9, trim: 'stone' }, base: 0.5,
    win: { w: 1.4, h: 1.6, bay: 3.2, sill: 0.9, frame: 'white', cols: 2, edge: 1.2 },
    entries: [{ dir: 'road', w: 2.2, h: 2.7, cdep: 1.6, cmat: 'fascia', posts: true }],
  },
  {
    ...FRAT, id: 'way/671108496', name: 'Kappa Sigma',
    parts: [{ rect: [384, 119, 407, 138.5] }, { rect: [405, 124, 425.5, 141], entries: [], rise: 2.8 }],
  },
];

const M = coverModule({
  ID, view: { x: 470, z: 200, yaw: 2.4 }, specs,
  site: ({ lamp }) => { for (let x = 515; x < 556; x += 14) lamp(x, 161.8); for (let z = 85; z < 150; z += 16) lamp(510.2, z); },
});
export const lod = M.lod;
export const build = M.build;
