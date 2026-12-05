// alt/dorms-north Greek row, batch 1: Phi Delta Theta (way/117396592), on the south side of State St by Grant St.
// Two joined three-storey brick ranges under grey hip roofs (aerial, reference/alt/greek/pdt-aerial-esri.jpg), a small flat
// vestibule on the south. Colonial frat look: dark red-brown brick, stone quoins, two-storey white portico towards the street.
import { coverModule, FRAT_COLONIAL } from './lib/alt-dorms-north-cover.js';

export const ID = 'dn-cover-greek-pdt';

const specs = [
  { ...FRAT_COLONIAL, id: 'way/117396592', name: 'Phi Delta Theta',
    parts: [
      { rect: [121.2, 381.0, 141.7, 398.2], entries: [{ ...FRAT_COLONIAL.entries[0], dir: 'N' }] }, // front on State St
      { rect: [98.5, 386.4, 121.2, 400.6], entries: [] },
      { rect: [129.1, 398.2, 134.0, 405.7], roof: 'flat', floors: 1, g: 3.4, quoins: false, entries: [], top: 4.2 },
    ] },
];

const M = coverModule({ ID, view: { x: 124, z: 360, yaw: 0 }, specs });
export const lod = M.lod;
export const build = M.build;
