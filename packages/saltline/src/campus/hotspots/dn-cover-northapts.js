// alt/dorms-north coverage, batch 4: the apartment and house blocks between Northwestern Ave and Vine St, north of State Street
// (the New Chauncey edge, x 365..670, z -120..100). Two- and three-storey houses with brown or grey gable roofs, flat-roofed
// brick apartment blocks, and one tile-roofed hall. Massing and roof colour are from the aerial (reference/alt/northapts, Esri);
// heights are from the lidar tops. None of these has a free photo, so the walls are generic choices for the area.
// The aerial is newer than the OSM / lidar data around Vine St (it shows a large new block where way/860901803 is); the
// footprints and heights follow the collider data, which is what the game uses.
import { coverModule, FRAT } from './lib/alt-dorms-north-cover.js';

export const ID = 'dn-cover-northapts';

// gabled house (shingle roof, siding or brick, white sash, entry facing the road)
const HOUSE = (wall, extra = {}) => ({
  wall, roof: 'gable', roofMat: 'shingle', g: 3.4, storey: 3.0, rise: 3.4, ov: 0.45, base: 0.5,
  win: { w: 1.1, h: 1.5, bay: 3.0, sill: 0.9, frame: 'white', cols: 2, rows: [0.5], edge: 1.2 },
  entries: [{ dir: 'road', w: 1.6, h: 2.4, kind: 'door', leaf: 'door', surround: 'whiteFrame', cdep: 1.4, cmat: 'fascia', posts: true }], ...extra,
});
// flat-roofed walk-up apartments (brick, bronze windows, a coping, a canopied entry)
const APT = (wall, extra = {}) => ({
  wall, g: 3.5, storey: 3.0, ph: 0.9, base: 0.5, cornice: { h: 0.35, o: 0.18, mat: 'coping' },
  win: { w: 1.4, h: 1.5, bay: 3.2, sill: 0.9, frame: 'bronze', cols: 2, edge: 1.2 },
  entries: [{ dir: 'road', w: 2.0, h: 2.6, cdep: 1.6 }], ...extra,
});

const specs = [
  // north of Fowler Ave: two gabled houses on an L lot, and a long one-storey house to the west
  { id: 'way/860901807', ...HOUSE('sidingGrey', { solidParts: false, parts: [
    { rect: [448, -104.3, 470, -91] },
    { rect: [461, -118.4, 483, -104.3], wall: 'brickRed', entries: [] },
  ] }) },
  { id: 'way/860901804', ...HOUSE('brickBrown', { floors: 1, rise: 2.8, solidParts: false, parts: [
    { rect: [400.5, -105, 439, -94.3] },
    { rect: [428, -116, 439, -105], entries: [] },
  ] }) },
  // Fowler Ave, north side: U-shaped four-storey block (white flat roof in the aerial), a grey three-storey block, a tile-roofed hall
  { id: 'way/970736949', ...APT('brickBrown', { alt: { mat: 'panelTan', maxL: 9 }, entries: [{ dir: 'S', at: 0.5, w: 2.4, h: 2.8, cdep: 1.8 }] }) },
  { id: 'way/860901802', ...APT('brickRed', { win: { w: 1.4, h: 1.5, bay: 3.0, sill: 0.9, frame: 'white', cols: 2, edge: 1.2 } }) },
  { id: 'way/860901801', wall: 'brickTan', roof: 'hip', roofMat: 'tile', g: 3.8, storey: 3.2, rise: 2.6, ov: 0.6, base: 0.5,
    win: { w: 1.3, h: 1.8, bay: 3.4, sill: 0.9, frame: 'white', cols: 2, rows: [0.55], lintel: true, edge: 1.4 },
    entries: [{ dir: 'S', at: 0.5, w: 2.2, h: 2.7, kind: 'door', leaf: 'door', surround: 'stone', cdep: 1.6 }] },
  // south of Fowler Ave
  { id: 'way/860901803', ...APT('brickRed', { floors: 2, alt: { mat: 'sidingGrey', maxL: 12 } }) },
  { id: 'way/860903232', ...APT('panelGrey', { alt: { mat: 'brickBrown', maxL: 14 }, lower: { mat: 'brickBrown', h: 3.5, trim: 'stone' } }) },
  { id: 'way/970736973', ...APT('brickTan', { floors: 2, win: { w: 1.6, h: 1.4, bay: 3.4, sill: 1.0, frame: 'white', cols: 2, edge: 1.2 } }) },
  // next to Bailey Hall: a chevron-plan house block with hipped brown roofs
  { id: 'way/860826641', ...HOUSE('sidingTan', { roof: 'hipish', rise: 2.6, pitch: 0.5, lower: { mat: 'brickBrown', h: 3.4 } }) },
  // south of the Hi Vine block: grey-roofed brick house (FRAT spec, entry towards the street)
  { id: 'way/860910542', ...FRAT, wall: 'brickBrown' },
];

const M = coverModule({ ID, view: { x: 520, z: -20, yaw: 0 }, specs, clusterR: 170 });
export const lod = M.lod;
export const build = M.build;
