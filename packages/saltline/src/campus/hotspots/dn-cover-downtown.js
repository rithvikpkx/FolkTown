// alt/dorms-north coverage: West Lafayette village (State Street between Chauncey and Grant, and the blocks north of it).
// Two- to four-storey brick commercial fronts with shopfronts on State Street (the south faces), flat roofs and cornices; six-storey
// mixed-use blocks east of Chauncey; and gabled apartment houses in grey shingle on the side streets. Massing and roofs are from
// the aerial (reference/alt/downtown); heights are from the lidar tops. None of these have free photos, so the walls are generic.
import { coverModule } from './lib/alt-dorms-north-cover.js';

export const ID = 'dn-cover-downtown';

const S = (f) => f.n[1] > 0.8, N = (f) => f.n[1] < -0.8, W = (f) => f.n[0] < -0.8;
// shop-front retail: brick, punched upper windows with stone lintels, cornice, storefront on the street face(s)
const RET = (wall, on = S, extra = {}) => ({
  wall, g: 4.4, storey: 3.4, ph: 1.1, base: 0.4, cornice: { h: 0.45, o: 0.25, mat: 'stone' },
  win: { w: 1.2, h: 1.9, bay: 3.0, sill: 0.9, frame: 'white', cols: 2, rows: [0.6], lintel: true, edge: 1.0 },
  faces: (f) => (on(f) && f.L > 6 ? 'shop' : 'punch'), entries: [{ dir: on === N ? 'N' : on === W ? 'W' : 'S', at: 0.5, w: 2.0, h: 2.7, cdep: 1.2, cmat: 'awning' }], ...extra,
});
// gabled apartment house (shingle roof, siding or brick, white sash)
const HOUSE = (wall, extra = {}) => ({
  wall, roof: 'gable', roofMat: 'shingle', g: 3.4, storey: 3.0, rise: 3.6, ov: 0.45, base: 0.5, solidParts: false,
  win: { w: 1.1, h: 1.5, bay: 3.0, sill: 0.9, frame: 'white', cols: 2, rows: [0.5], edge: 1.2 },
  entries: [{ dir: 'road', w: 1.6, h: 2.4, kind: 'door', leaf: 'door', surround: 'whiteFrame', cdep: 1.4, cmat: 'fascia', posts: true }], ...extra,
});
// mid-rise mixed use: brick base with shops, panel / brick bays above, flat roof
const MID = (wall, on, extra = {}) => ({
  wall, alt: { mat: 'brickRed', maxL: 8 }, g: 4.6, storey: 3.2, ph: 1.1, base: 0.5, lower: { mat: 'brickBrown', h: 4.6, trim: 'stone' },
  cornice: { h: 0.4, o: 0.2, mat: 'coping' }, win: { w: 1.6, h: 1.8, bay: 3.2, sill: 0.8, frame: 'bronze', cols: 2, edge: 1.0 },
  faces: (f) => (on && on(f) && f.L > 8 ? 'shop' : 'punch'), entries: [{ dir: on === W ? 'W' : 'S', at: 0.4, w: 2.4, h: 2.8, cdep: 1.6 }, { dir: 'N', at: 0.5, w: 2.0, h: 2.6 }], ...extra,
});

// a ring for buildings OSM lacks (coverModule reads DATA[id] ?? { p: ring, t: top }); the pave tool lists the same ring
export const MUINZER_RING = [[484.8, 314], [502.5, 314], [502.5, 352.5], [501.2, 355.8], [498.5, 358.3], [495, 359.2], [484.8, 359.2]];
const MUINZER = { name: 'The Muinzer Building', ring: MUINZER_RING, top: 15.3,
  ...MID('panelWhite', null, { floors: 4, lower: { mat: 'brickRed', h: 4.6, trim: 'stone' }, alt: undefined,
    faces: (f) => ((f.n[1] > 0.8 || f.n[0] > 0.8) && f.L > 8 ? 'shop' : 'punch'),
    entries: [{ dir: 'S', at: 0.5, w: 2.4, h: 2.8, canopy: false }, /* no canopy: the TARGET fascia sits over the door */ { dir: 'E', at: 0.85, w: 2.0, h: 2.6 }, { dir: 'N', at: 0.5, w: 2.0, h: 2.6 }] }) };

const specs = [
  // State Street, north side (west to east)
  { id: 'way/116427224', ...RET('brickBuff') },
  { id: 'way/116427226', ...RET('brickRed') },
  { id: 'way/116427249', ...RET('brickBrown', S, { storey: 3.2 }) },
  { id: 'way/71497514', ...RET('brickTan', S, { g: 4.8 }) },
  { id: 'way/116427239', ...RET('brickRed', S, { roof: 'hipish', roofMat: 'shingle', rise: 2.6, ov: 0.35, pitch: 0.55, cornice: false }) },
  { id: 'way/302408404', ...MID('panelTan', W) },
  { id: 'way/860916350', ...MID('panelGrey', S) },
  { id: 'way/955677965', ...MID('panelWhite', null, { lower: { mat: 'brickRed', h: 4.6, trim: 'stone' } }) },
  // State Street, south side
  { id: 'way/116427236', name: "Von's", ...RET('brickRed', N, { g: 4.6, storey: 3.6 }) },
  // side streets: apartment houses and small commercial
  { id: 'way/301838016', ...HOUSE('brickBrown') },
  { id: 'way/71497505', ...HOUSE('sidingTan') },
  { id: 'way/71497489', ...HOUSE('brickRed', { lower: { mat: 'brickRed', h: 3.4 }, wall: 'sidingGrey' }) },
  { id: 'way/301838021', ...RET('brickTan', W, { g: 4.2, floors: 1, ph: 0.8 }) },
  { id: 'way/955889856', ...HOUSE('sidingGrey') },
  { id: 'way/955889857', ...HOUSE('sidingBlue', { lower: { mat: 'brickBrown', h: 3.4 } }) },
  { id: 'way/764679346', ...HOUSE('sidingTan', { rise: 3.2 }) },
  { id: 'way/860910546', ...MID('brickBrown', null, { lower: undefined, alt: undefined, win: { w: 1.3, h: 1.6, bay: 3.0, sill: 0.9, frame: 'white', cols: 2, edge: 1.0 } }) },
  // The Muinzer Building, 300 W State St at Northwestern Ave (2018, four storeys, Target on the ground floor round the corner).
  // Not in OSM, so the footprint is traced from the Esri aerial (white roof between way/116427249 and Northwestern Ave).
  { id: 'dn/muinzer', ...MUINZER },
];

const M = coverModule({
  ID, view: { x: 560, z: 380, yaw: 3.1 }, specs, clusterR: 170, pave: true, /* hardscape from tools/alt-dorms-north-pave.py */
});
export const lod = M.lod;
export const build = M.build;
export const plans = M.plans; // dn-signage.js puts the shop signs on these faces
