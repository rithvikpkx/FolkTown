// alt/dorms-north Greek row (west of campus). Batch 1: Triangle Fraternity (way/159752228) on University St: a three-storey
// flat-roofed brick block (white roof in the aerial, reference/alt/greek/triangle-aerial-esri.jpg) with a two-storey hipped
// wing to the north-west and a two-storey link to the east, flat columned porch towards University St.
import { coverModule, FRAT, FRAT_BLOCK, FRAT_COLONIAL, FRAT_TUDOR } from './lib/alt-dorms-north-cover.js';

export const ID = 'dn-cover-greek-west';

const specs = [
  { ...FRAT_BLOCK, id: 'way/159752228', name: 'Triangle Fraternity',
    parts: [
      { rect: [-262.2, 192.3, -232.5, 206.9] },
      { ...FRAT, rect: [-268.0, 206.9, -248.6, 223.4], floors: 2, rise: 2.8, entries: [] },
      { rect: [-248.6, 206.9, -236.6, 214.5], floors: 2, entries: [], top: 7.6 },
    ] },
  // batch 3 (aerial reference/alt/greek/westc-aerial-esri.jpg)
  // Alpha Chi Rho, Russell St: dark gabled roofs over an L plan; half-timbered look
  { ...FRAT_TUDOR, id: 'way/301921258', name: 'Alpha Chi Rho', rise: 4.2,
    parts: [
      { rect: [-470.0, 237.7, -445.0, 254.0] },
      { rect: [-455.3, 254.0, -448.0, 265.2], entries: [] },
    ] },
  // Twin Pines Cooperative: tan brick under a light grey hip roof, small rear wing
  { ...FRAT, id: 'way/301934836', name: 'Twin Pines Cooperative', wall: 'brickTan',
    parts: [
      { rect: [-309.6, -89.1, -285.1, -78.1] },
      { rect: [-295.5, -91.6, -285.0, -89.1], entries: [], floors: 2 },
    ] },
  // unnamed chapter house by Russell St: three-storey flat-roofed red brick block
  { ...FRAT_BLOCK, id: 'way/301840873', wall: 'brickRed' },
  // tall cross-gabled house (16.5 m with roof): colonial brick, three floors, north wing and an east bay
  { ...FRAT_COLONIAL, id: 'way/301934833', floors: 3, rise: 5.0,
    parts: [
      { rect: [-307.5, -24.5, -288.8, -5.0] },
      { rect: [-302.4, -33.4, -294.3, -24.5], entries: [], roof: 'gable', top: 14.5 },
      { rect: [-288.8, -13.0, -285.7, -5.3], entries: [], roof: 'flat', floors: 1, g: 3.4, quoins: false, top: 4.2 },
    ] },
];

const M = coverModule({ ID, view: { x: -215, z: 200, yaw: 0 }, specs, clusterR: 170 });
export const lod = M.lod;
export const build = M.build;
