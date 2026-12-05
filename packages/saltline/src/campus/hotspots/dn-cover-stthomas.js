// alt/dorms-north coverage: St. Thomas Aquinas Catholic Center (535 W State St): red brick, clay tile roofs, a tall nave with a grey
// metal roof, an angled chancel, the two-storey south wing and the brick bell tower (stone lattice window, tile pyramid, metal cross).
// Reference: reference/alt/st-thomas.
import { coverModule } from './lib/alt-dorms-north-cover.js';

export const ID = 'dn-cover-stthomas';
const STA = 'way/117396617';
const TOWER = [32.8, 368.8, 38.8, 374.8], TT = 15.6; // bell tower plan + brick top (local); roof to ~18.4, cross to ~21

function tower({ K, B, yLow }) {
  const [x0, z0, x1, z1] = TOWER, ring = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], F = K.F;
  const faces = K.ringFaces(ring);
  for (const f of faces) {
    const L = f.L, w0 = 0.9, w1 = 2.5, y0 = 6.5, y1 = TT - 1.0; // tall stone lattice opening
    K.wall(B.brickRed, f, 0, yLow, L, TT, [[w0, y0, w1, y1]], 1 / 2.4, 1 / 1.62);
    K.quad(B.dark, f, w0, y0, w1, y1, -0.35);
    const fr = (s0, a, s1, c) => K.blk(B.stone, f, s0, a, s1, c, -0.35, 0.06);
    fr(w0 - 0.2, y0 - 0.2, w0, y1 + 0.2); fr(w1, y0 - 0.2, w1 + 0.2, y1 + 0.2); fr(w0 - 0.2, y1, w1 + 0.2, y1 + 0.2); fr(w0 - 0.2, y0 - 0.2, w1 + 0.2, y0);
    for (const t of [0.18, 0.38, 0.58, 0.78]) { const y = y0 + (y1 - y0) * t; K.blk(B.stone, f, w0, y - 0.07, w1, y + 0.07, -0.3, -0.05); }
    K.blk(B.stone, f, w0 + (w1 - w0) * 0.45, y0, w0 + (w1 - w0) * 0.55, y1, -0.3, -0.05);
    for (let k = 0; k < 4; k++) { const y = y0 + (y1 - y0) * (0.1 + 0.2 * k); K.blk(B.stone, f, w0 + (k % 2 ? 0.2 : 1.0), y, w0 + (k % 2 ? 0.3 : 1.1), y + (y1 - y0) * 0.2, -0.3, -0.05); }
    K.wall(B.stone, f, L - 0.95, 8.5, L - 0.65, TT - 1.4, [], 1, 1, 0.04); // narrow slit window with stone frame
    K.quad(B.dark, f, L - 0.9, 8.6, L - 0.7, TT - 1.5, 0.05);
    K.blk(B.stone, f, -0.05, TT - 0.35, L + 0.05, TT, 0, 0.08);
    K.quad(F.brickRed, f, 0, yLow, L, TT);
  }
  // red tile pyramid with overhang, then the metal cross with its winged crossbar
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, h = (x1 - x0) / 2 + 0.6, yE = TT - 0.2, yR = TT + 2.8, tip = [cx, yR, cz];
  const c4 = [[cx - h, yE, cz - h], [cx + h, yE, cz - h], [cx + h, yE, cz + h], [cx - h, yE, cz + h]];
  for (let i = 0; i < 4; i++) { const a = c4[i], b = c4[(i + 1) % 4]; for (const buf of [B.tile, F.tile]) buf.tri(b, a, tip, [h, 0], [0, 0], [h / 2, 1.6]); B.soffit.tri(a, b, [cx, yE, cz], [0, 0], [1, 0], [0.5, 0.5]); }
  K.box(B.silver, cx - 0.12, yR - 0.1, cz - 0.12, cx + 0.12, yR + 3.4, cz + 0.12, 1);
  K.box(B.silver, cx - 1.3, yR + 2.3, cz - 0.06, cx + 1.3, yR + 2.5, cz + 0.06, 1);
  K.box(F.silver, cx - 0.12, yR - 0.1, cz - 0.12, cx + 0.12, yR + 3.4, cz + 0.12, 1);
}

const specs = [
  {
    id: STA, name: 'St. Thomas Aquinas', solidParts: true, wall: 'brickRed', roofMat: 'tile',
    win: { w: 1.3, h: 1.7, bay: 3.4, sill: 0.9, frame: 'white', cols: 2 },
    parts: [
      // west range (offices / hall) with a tile gable roof, ridge north-south
      { rect: [32.8, 374.8, 48, 406.1], roof: 'gable', floors: 2, g: 3.6, storey: 3.0, rise: 3.0, ov: 0.6 },
      // low narthex link on State St between the tower and the nave
      { rect: [38.8, 368.8, 48, 374.8], floors: 1, g: 4.6, ph: 0.6, plant: false, entries: [{ dir: 'N', at: 0.5, w: 2.4, h: 2.7, cmat: 'stone' }] },
      // the nave: tall brick walls with tall lattice windows, grey standing-seam gable
      { rect: [48, 369, 67.4, 406.5], roof: 'gable', roofMat: 'metalRoof', floors: 1, g: 8.2, rise: 4.0, ov: 0.5,
        win: { w: 1.5, h: 5.2, bay: 4.6, sill: 1.6, gsill: 1.6, gh: 5.2, cols: 2, rows: [0.33, 0.66], frame: 'white', edge: 2.0 },
        entries: [{ dir: 'N', at: 0.5, w: 3.6, h: 3.6, kind: 'door', leaf: 'wood', surround: 'stone', canopy: false }] },
      // angled chancel on the east end
      { ring: [[67.4, 371.4], [69.5, 379.3], [71.5, 379.3], [74.3, 388.3], [75.4, 388.3], [75.4, 390], [74.3, 390], [71.4, 399.2], [69, 399.2], [66.9, 406.6]],
        roof: 'hipish', floors: 1, g: 6.6, rise: 2.4, ov: 0.5, pitch: 0.6, win: { w: 1.2, h: 3.6, bay: 3.2, sill: 1.6, gsill: 1.6, gh: 3.6, frame: 'white', cols: 1, rows: [0.5] } },
      // two-storey south wing (parish offices / student centre), flat roof
      { ring: [[38.1, 406.1], [37.8, 433.6], [69.5, 433.9], [69.6, 416.1], [56.1, 415.9], [56.2, 406.5]], floors: 2, g: 3.8, storey: 3.2, ph: 0.6, cornice: { h: 0.3, o: 0.08 },
        entries: [{ dir: 'S', at: 0.4, w: 2.4, h: 2.7 }, { dir: 'E', at: 0.5, w: 2.0, h: 2.6 }] },
    ],
    extraSolids: [{ poly: [[TOWER[0], TOWER[1]], [TOWER[2], TOWER[1]], [TOWER[2], TOWER[3]], [TOWER[0], TOWER[3]]], topY: TT + 2.8 }],
    extra: tower,
  },
];

const M = coverModule({ ID, view: { x: 20, z: 345, yaw: -2.4 }, specs });
export const lod = M.lod;
export const build = M.build;
